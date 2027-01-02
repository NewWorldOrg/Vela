import { runsShort, unseenByCarina } from '@/lib/storage'
import { TRY_AGAIN_LATER } from '@/lib/try-again'
import { unstable_rethrow } from 'next/navigation'

import { carinaClient } from '@/repository/client/carina'
import type { components } from '@/repository/client/schema'

type CarinaClient = ReturnType<typeof carinaClient>
type DriverStatusResponder = components['schemas']['DriverStatusResponder']

export type DriverConnection = 'notConnected' | 'connected' | 'draining'

export interface DriverHello {
  protocolVersion: string
  instanceId: string | null
  draining: boolean
  version?: string
}

export interface DriverStatus {
  connection: DriverConnection
  hello: DriverHello | null
  appProtocolVersion: string
  missingCapabilities: string[]
  driverUpdateRequired: boolean
  observedAt: string
}

export type ApiHealthResult =
  | { state: 'ok'; status: string; degraded: string[] }
  | { state: 'unconfigured' }
  | { state: 'unreachable' }
  | { state: 'failed'; httpStatus: number }

export type DriverStatusResult =
  | { state: 'ok'; status: DriverStatus }
  | { state: 'unauthenticated' }
  | { state: 'unavailable'; message: string }
  | { state: 'unconfigured' }
  | { state: 'unreachable' }
  | { state: 'failed'; httpStatus: number }

export type Reading<T> =
  | { state: 'ok'; value: T }
  | { state: 'unauthenticated' }
  | { state: 'unavailable' }

export interface TunerCensus {
  total: number
  busy: number
  disabled: number
  faulted: number
  drifted: boolean
}

export interface StorageCensus {
  disks: number
  troubled: number
  unseen: number
  freeBytes: number
  totalBytes: number
  inFlight: number
  short: boolean
}

export interface CollectionCensus {
  streams: number
  troubled: number
}

export interface LiveCensus {
  sessions: number
  viewers: number
}

export interface SystemStatus {
  api: ApiHealthResult
  driver: DriverStatusResult
  carinaVersion: string | null
  tuners: Reading<TunerCensus>
  storage: Reading<StorageCensus>
  collection: Reading<CollectionCensus>
  live: Reading<LiveCensus>
}

export async function getSystemStatus(): Promise<SystemStatus> {
  let client: CarinaClient

  try {
    client = carinaClient()
  } catch {
    return {
      api: { state: 'unconfigured' },
      driver: { state: 'unconfigured' },
      ...UNREADABLE,
    }
  }

  const [api, driver, carinaVersion, tuners, storage, collection, live] =
    await Promise.all([
      readHealth(client),
      readDriverStatus(client),
      readVersion(client),
      readTuners(client),
      readStorage(client),
      readCollection(client),
      readLive(client),
    ])

  return { api, driver, carinaVersion, tuners, storage, collection, live }
}

const UNREADABLE = {
  carinaVersion: null,
  tuners: { state: 'unavailable' },
  storage: { state: 'unavailable' },
  collection: { state: 'unavailable' },
  live: { state: 'unavailable' },
} as const

async function census<T>(take: () => Promise<Reading<T>>): Promise<Reading<T>> {
  try {
    return await take()
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'unavailable' }
  }
}

async function readVersion(client: CarinaClient): Promise<string | null> {
  try {
    const { data } = await client.GET('/api/version')

    return data?.data?.version ?? null
  } catch (error) {
    unstable_rethrow(error)

    return null
  }
}

async function readTuners(client: CarinaClient): Promise<Reading<TunerCensus>> {
  return census<TunerCensus>(async () => {
    const { data, response } = await client.GET('/api/tuners')

    if (response.status === 401) {
      return { state: 'unauthenticated' }
    }

    const ledger = data?.data

    if (!ledger) {
      return { state: 'unavailable' }
    }

    const observed = ledger.observed ?? []

    return {
      state: 'ok',
      value: {
        total: ledger.desired.length,
        busy: observed.filter((row) => row.state === 'busy').length,
        disabled: ledger.desired.filter((row) => row.disabled).length,
        faulted: observed.filter(
          (row) => row.state === 'faulted' || row.health === 'faulted',
        ).length,
        drifted: ledger.drifted,
      },
    }
  })
}

type DiskResponder = components['schemas']['StorageDiskResponder']

function sumOf(
  disks: readonly DiskResponder[],
  of: (disk: DiskResponder) => number | string,
): number {
  return disks.reduce((sum, disk) => sum + Number(of(disk)), 0)
}

async function readStorage(
  client: CarinaClient,
): Promise<Reading<StorageCensus>> {
  return census<StorageCensus>(async () => {
    const { data, response } = await client.GET('/api/storage/disks')

    if (response.status === 401) {
      return { state: 'unauthenticated' }
    }

    const found = data?.data?.disks

    if (!found) {
      return { state: 'unavailable' }
    }

    const disks = found.filter((disk) => disk.inUse)
    const taking = disks.filter((disk) => disk.state === 'inUse')
    const freeBytes = sumOf(taking, (disk) => disk.freeBytes)
    const totalBytes = sumOf(disks, (disk) => disk.totalBytes)

    return {
      state: 'ok',
      value: {
        disks: disks.length,
        troubled: disks.length - taking.length,
        unseen: taking.filter(unseenByCarina).length,
        freeBytes,
        totalBytes,
        inFlight: sumOf(found, (disk) => disk.recordingsInFlight),
        short: runsShort({ freeBytes, totalBytes }),
      },
    }
  })
}

const INCOMPLETE_VISIT: ReadonlySet<string> = new Set([
  'neverVisited',
  'incomplete',
  'interrupted',
  'noLock',
  'noBytes',
])

async function readCollection(
  client: CarinaClient,
): Promise<Reading<CollectionCensus>> {
  return census<CollectionCensus>(async () => {
    const { data, response } = await client.GET('/api/epg/collection-status')

    if (response.status === 401) {
      return { state: 'unauthenticated' }
    }

    const streams = data?.data?.streams

    if (!streams) {
      return { state: 'unavailable' }
    }

    return {
      state: 'ok',
      value: {
        streams: streams.length,
        troubled: streams.filter((stream) =>
          INCOMPLETE_VISIT.has(stream.outcome),
        ).length,
      },
    }
  })
}

async function readLive(client: CarinaClient): Promise<Reading<LiveCensus>> {
  return census<LiveCensus>(async () => {
    const { data, response } = await client.GET('/api/live/sessions')

    if (response.status === 401) {
      return { state: 'unauthenticated' }
    }

    const sessions = data?.data

    if (!sessions) {
      return { state: 'unavailable' }
    }

    return {
      state: 'ok',
      value: {
        sessions: sessions.length,
        viewers: sessions.reduce(
          (sum, session) => sum + Number(session.viewers),
          0,
        ),
      },
    }
  })
}

async function readHealth(client: CarinaClient): Promise<ApiHealthResult> {
  try {
    const { data, response } = await client.GET('/api/health')

    if (data === undefined) {
      return { state: 'failed', httpStatus: response.status }
    }

    return { state: 'ok', status: data.status, degraded: data.degraded }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'unreachable' }
  }
}

async function readDriverStatus(
  client: CarinaClient,
): Promise<DriverStatusResult> {
  try {
    const { data, error, response } = await client.GET('/api/driver/status')

    if (response.status === 401) {
      return { state: 'unauthenticated' }
    }

    const body = data ?? error

    if (body === undefined) {
      return { state: 'failed', httpStatus: response.status }
    }

    if (body.data === null) {
      return {
        state: 'unavailable',
        message: TRY_AGAIN_LATER,
      }
    }

    return { state: 'ok', status: toDriverStatus(body.data) }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'unreachable' }
  }
}

function toDriverStatus(responder: DriverStatusResponder): DriverStatus {
  const { hello } = responder

  return {
    connection: responder.connection,
    hello: hello && {
      protocolVersion: String(hello.protocolVersion),
      instanceId: hello.instanceId,
      draining: hello.draining,
      ...(hello.version ? { version: hello.version } : {}),
    },
    appProtocolVersion: String(responder.appProtocolVersion),
    missingCapabilities: responder.missingCapabilities,
    driverUpdateRequired: responder.driverUpdateRequired,
    observedAt: responder.observedAt,
  }
}

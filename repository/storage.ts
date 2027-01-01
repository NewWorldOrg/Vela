import { unstable_rethrow } from 'next/navigation'

import { EMPTY_VALUE } from '@/lib/empty-value'
import { shapeFor } from '@/lib/not-yet-in-this-build'
import { couldNot } from '@/lib/try-again'
import { carinaClient } from '@/repository/client/carina'
import type { components } from '@/repository/client/schema'
import { toInt } from '@/repository/programmes'

type DiskResponder = components['schemas']['StorageDiskResponder']

type DisksResponder = components['schemas']['StorageDisksResponder']

type PlanResponder = components['schemas']['RecordingMovePlanResponder']

type Refusal = components['schemas']['StorageRefusal']

type Refused = components['schemas']['BaseResponderOfStorageRefusedResponder']

export type DiskState = components['schemas']['DiskState']

export type DiskReason = NonNullable<components['schemas']['DiskReason']>

export type DiskMoveState = components['schemas']['DiskMoveState']

export interface DiskMove {
  to: string
  total: number
  done: number
  failed: number
  state: DiskMoveState
}

export interface RecordingDisk {
  name?: string
  folder?: string
  label: string
  inUse: boolean
  state: DiskState
  reason?: DiskReason
  freeBytes?: number
  totalBytes?: number
  recordings: number
  recordingBytes: number
  move?: DiskMove
}

export type DiskAsked = Pick<RecordingDisk, 'name' | 'folder'>

export type Placement = { mode: 'auto' } | { mode: 'fixed'; disk: string }

export interface RecordingStorage {
  disks: RecordingDisk[]
  placement: Placement
  next?: string
  choosable: boolean
}

export type StorageRead =
  | { state: 'ok'; storage: RecordingStorage }
  | { state: 'unauthenticated' }
  | { state: 'unavailable'; message: string }

export type Moved = { from: string } | { ids: string[] }

export interface MoveTarget {
  name: string
  label: string
  freeBytes: number
  recordings: number
  bytes: number
  shortBytes: number
}

export interface MovePlan {
  asked: number
  targets: MoveTarget[]
}

type StorageRefused =
  { state: 'unauthenticated' } | { state: 'rejected'; message: string }

export type StorageWrite = { state: 'ok' } | StorageRefused

export type MovePlanned = { state: 'ok'; plan: MovePlan } | StorageRefused

export type MoveStarted = { state: 'ok'; recordings: number } | StorageRefused

interface Answered {
  error?: unknown
  response: Response
}

interface Attempt {
  could: string
  because?: Partial<Record<Refusal, string>>
}

const BECAUSE: Record<Refusal, string> = {
  noSuchDisk: 'ディスクが見つからないため',
  noSuchRecording: '録画が見つからないため',
  cannotBeUsed: 'ディスクが使えないため',
  lastOne: '録画に使うディスクが 1 つも残らないため',
  noRoom: '移動先の空きが足りないため',
  anotherTarget: 'ほかのディスクへ移動中の録画があるため',
  notSupported: 'driver が古いため',
  driverRefused: 'driver に断られたため',
  driverUnreachable: 'driver に接続できないため',
  beingDiscarded: '削除中の録画があるため',
}

const READING: Attempt = { could: 'ディスクを確認できませんでした' }

const PLACING: Attempt = { could: '変更できませんでした' }

const SWITCHING: Attempt = { could: '切り替えられませんでした' }

const MOVING: Attempt = {
  could: '移動できませんでした',
  because: { cannotBeUsed: '移動先のディスクが使えないため' },
}

const CALLING_OFF: Attempt = { could: '中止できませんでした' }

function refusalSaid({ could, because }: Attempt, error: unknown): string {
  const refusal = (error as Refused | undefined)?.data?.refusal
  const why =
    refusal && shapeFor({ ...BECAUSE, ...because }, refusal, undefined)

  return why ? `${why}、${could}。` : couldNot(could)
}

function refusedBy(
  attempt: Attempt,
  { error, response }: Answered,
): StorageRefused {
  return response.status === 401
    ? { state: 'unauthenticated' }
    : { state: 'rejected', message: refusalSaid(attempt, error) }
}

async function write(
  attempt: Attempt,
  ask: () => Promise<Answered>,
): Promise<StorageWrite> {
  try {
    const answered = await ask()

    return answered.response.ok ? { state: 'ok' } : refusedBy(attempt, answered)
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'rejected', message: couldNot(attempt.could) }
  }
}

async function moving<Done>(
  ask: () => Promise<Done | StorageRefused>,
): Promise<Done | StorageRefused> {
  try {
    return await ask()
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'rejected', message: couldNot(MOVING.could) }
  }
}

function labelOf({ name, folder }: Pick<DiskResponder, 'name' | 'folder'>) {
  return folder ?? name ?? EMPTY_VALUE
}

function toMove(
  move: NonNullable<DiskResponder['move']>,
  called: (name: string) => string,
): DiskMove {
  return {
    to: called(move.to),
    total: toInt(move.total),
    done: toInt(move.done),
    failed: toInt(move.failed),
    state: move.state,
  }
}

function toDisk(
  disk: DiskResponder,
  called: (name: string) => string,
): RecordingDisk {
  const measured = toInt(disk.totalBytes) > 0

  return {
    name: disk.name ?? undefined,
    folder: disk.folder ?? undefined,
    label: labelOf(disk),
    inUse: disk.inUse,
    state: disk.state,
    reason: disk.reason ?? undefined,
    freeBytes: measured ? toInt(disk.freeBytes) : undefined,
    totalBytes: measured ? toInt(disk.totalBytes) : undefined,
    recordings: toInt(disk.recordings),
    recordingBytes: toInt(disk.recordingBytes),
    move: disk.move ? toMove(disk.move, called) : undefined,
  }
}

function toStorage(answer: DisksResponder): RecordingStorage {
  const labels = new Map(answer.disks.map((one) => [one.name, labelOf(one)]))
  const called = (name: string) => labels.get(name) ?? name

  return {
    choosable: answer.canFind,
    placement:
      answer.fixed === null
        ? { mode: 'auto' }
        : { mode: 'fixed', disk: answer.fixed },
    next: answer.next === null ? undefined : called(answer.next),
    disks: answer.disks.map((one) => toDisk(one, called)),
  }
}

export async function getRecordingStorage(
  signal?: AbortSignal,
): Promise<StorageRead> {
  try {
    const { data, error, response } = await carinaClient().GET(
      '/api/storage/disks',
      { signal },
    )

    if (data?.data) {
      return { state: 'ok', storage: toStorage(data.data) }
    }

    return response.status === 401
      ? { state: 'unauthenticated' }
      : { state: 'unavailable', message: refusalSaid(READING, error) }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'unavailable', message: couldNot(READING.could) }
  }
}

const GIVEN_UP_AFTER_MS = 2_000

export async function getStorageInTime(): Promise<
  RecordingStorage | undefined
> {
  const read = await getRecordingStorage(AbortSignal.timeout(GIVEN_UP_AFTER_MS))

  return read.state === 'ok' ? read.storage : undefined
}

export async function placeRecordings(
  placement: Placement,
): Promise<StorageWrite> {
  return write(PLACING, () =>
    carinaClient().PUT('/api/storage/destination', {
      body: { fixed: placement.mode === 'fixed' ? placement.disk : null },
    }),
  )
}

export async function switchDisk(
  { name, folder }: DiskAsked,
  inUse: boolean,
): Promise<StorageWrite> {
  if (inUse && folder !== undefined) {
    return write(SWITCHING, () =>
      carinaClient().POST('/api/storage/disks', { body: { folder } }),
    )
  }

  if (name === undefined) {
    return {
      state: 'rejected',
      message: `${BECAUSE.noSuchDisk}、${SWITCHING.could}。`,
    }
  }

  return write(SWITCHING, () =>
    carinaClient().PUT('/api/storage/disks/{name}', {
      params: { path: { name } },
      body: { inUse },
    }),
  )
}

function toPlan({ asked, targets }: PlanResponder): MovePlan {
  return {
    asked: toInt(asked),
    targets: targets.map((one) => ({
      name: one.name,
      label: labelOf(one),
      freeBytes: toInt(one.freeBytes),
      recordings: toInt(one.count),
      bytes: toInt(one.bytes),
      shortBytes: toInt(one.shortBytes),
    })),
  }
}

export async function planMove(moved: Moved): Promise<MovePlanned> {
  return moving(async () => {
    const answered = await carinaClient().POST('/api/storage/moves/plan', {
      body: moved,
    })
    const plan = answered.data?.data

    return plan
      ? { state: 'ok', plan: toPlan(plan) }
      : refusedBy(MOVING, answered)
  })
}

export async function askMove(moved: Moved, to: string): Promise<MoveStarted> {
  return moving(async () => {
    const answered = await carinaClient().POST('/api/storage/moves', {
      body: { ...moved, to },
    })
    const asked = answered.data?.data

    return asked
      ? { state: 'ok', recordings: toInt(asked.total) }
      : refusedBy(MOVING, answered)
  })
}

export async function callOffMove(from: string): Promise<StorageWrite> {
  return write(CALLING_OFF, () =>
    carinaClient().POST('/api/storage/moves/stop', { body: { from } }),
  )
}

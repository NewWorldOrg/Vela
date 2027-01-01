import { couldNot } from '@/lib/try-again'
import { cache } from 'react'

import { EMPTY_VALUE } from '@/lib/empty-value'
import {
  formatBytes,
  formatClock,
  formatLength,
  formatMoment,
  formatMomentSpan,
  formatMomentUntil,
  formatPlayhead,
} from '@/lib/format'
import { WHEN_MARKS } from '@/lib/when-terms'
import { castInExtended, leadOfExtended } from '@/lib/programme-extended'
import {
  diskNotMovedFrom,
  inProgressFirst,
  minutesMovedLater,
  narrowsToAState,
} from '@/lib/recordings'
import { genreLabelOfKind } from '@/lib/search-condition'
import { NOT_YET_IN_THIS_BUILD, shapeFor } from '@/lib/not-yet-in-this-build'
import { SCRAMBLING_UNRESOLVED } from '@/lib/state-terms'
import {
  INCOMPLETE_TABLES,
  LOCKED_WITHOUT_DATA,
  NO_LOCK,
  numbered,
  UNEXPECTED_STREAM,
  type FailureClass,
} from '@/repository/scan-failures'
import type { StationLogo } from '@/repository/channels'
import type { EncodeStanding } from '@/repository/encode-terms'
import { carinaClient } from '@/repository/client/carina'
import type { components } from '@/repository/client/schema'
import { toInt } from '@/repository/programmes'
import { fetchServiceChannels } from '@/repository/programs'
import { videoThumbnailHref } from '@/repository/video-paths'
import type { GuideChannel } from '@/repository/programs'
import { whatItSaid } from '@/repository/said'

type RecordingResponder = components['schemas']['RecordingResponder']
type DetailResponder = components['schemas']['RecordingDetailResponder']
type FaultResponder = components['schemas']['RecordingFaultResponder']
type Fault = components['schemas']['RecordingFault']
type TuneFailure = NonNullable<components['schemas']['TuneFailureKind']>
type DropBucket = components['schemas']['DropBucketResponder']
type GapResponder = components['schemas']['RecordingGapResponder']
type Counted = number | string
type Countable = Counted | null

export type RecordingOutcome = 'recording' | 'complete' | 'truncated' | 'failed'

export type QualityLevel = Exclude<
  components['schemas']['QualityLevel'],
  'unmeasured'
>
export type ThumbnailState = 'shot' | 'pending' | 'none' | 'error'

export interface FailureReason {
  title: string
  body?: string
  noticedAt?: string
}

export interface RecordingQuality {
  measured: boolean
  level?: QualityLevel
  detail?: string
}

export interface UnfinishedDeletion {
  filesLeft?: number
}

export interface BroadcastService {
  networkId: number
  serviceId: number
}

export interface Recording {
  id: string
  reservationId?: string
  title: string
  note?: string
  description?: string
  cast?: string[]
  segments?: number
  gap?: { label: string; detail: string }
  channel: string
  channelNo?: string
  channelLogo?: StationLogo
  genre?: string
  year: number
  startedAt: string
  service?: BroadcastService
  recordedAtLabel: string
  recordedAtNote?: string
  recordedRange: string
  lengthSec?: number
  expectedLengthSec?: number
  expectedEndAt?: string
  sizeBytes?: number
  sizeObservedAt?: string
  disk: string
  fileName: string
  fileMissing?: boolean
  unfinishedDeletion?: UnfinishedDeletion
  outcome: RecordingOutcome
  outcomeDetail?: string
  leftScrambled?: boolean
  quality: RecordingQuality
  scrambleQuality?: components['schemas']['QualityLevel']
  scrambledShare?: number
  encode: EncodeStanding
  encodeWhenRecorded: boolean
  move?: RecordingMoveMark
  thumbnail: ThumbnailState
  thumbnailLabel?: string
  thumbnailHref?: string
  watchedSec?: number
}

export interface RecordingsFilter {
  q?: string
  year?: string
  genre?: string
  state?: string
  ch?: string
  disk?: string
}

function matchesState(r: Recording, state: string) {
  switch (state) {
    case '問題のある録画':
      return (
        r.quality.level === 'warning' || r.quality.level === 'mayNotBeWatchable'
      )
    case '尻切れ・失敗':
      return r.outcome === 'truncated' || r.outcome === 'failed'
    case '未計測':
      return !r.quality.measured
    default:
      return true
  }
}

function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase()
}

function matchesQuery(r: Recording, tokens: string[]) {
  const fields = [r.title, r.note, r.description, ...(r.cast ?? [])]
    .filter((f): f is string => Boolean(f))
    .map(normalize)
  return tokens.every((token) => fields.some((f) => f.includes(token)))
}

async function diskItsMoveLeft({
  id,
  disk,
  move,
}: Recording): Promise<string | undefined> {
  if (disk !== move?.to) {
    return disk
  }

  const { data } = await carinaClient().GET('/api/recordings/{id}', {
    params: { path: { id } },
  })

  return data?.data?.move?.from
}

const ASKED_TOGETHER = 20

async function notMovedOff(
  disk: string,
  recordings: readonly Recording[],
): Promise<ReadonlySet<string>> {
  const failed = recordings.filter(({ move }) => move?.state === 'failed')
  const left = new Set<string>()

  for (let at = 0; at < failed.length; at += ASKED_TOGETHER) {
    const some = failed.slice(at, at + ASKED_TOGETHER)
    const leaving = await Promise.all(some.map(diskItsMoveLeft))

    some
      .filter((_, nth) => leaving[nth] === disk)
      .forEach(({ id }) => left.add(id))
  }

  return left
}

export interface RecordingsResult {
  items: Recording[]
  total: number
  channels: string[]
  years: number[]
  genres: string[]
  filter: RecordingsFilter
}

export async function listRecordings(
  raw: RecordingsFilter,
): Promise<RecordingsResult> {
  const [carried, known] = await Promise.all([
    fetchEveryRecording(),
    fetchServiceChannels(),
  ])
  const now = new Date()
  const grouped = broadcastGroupSizes(carried.items)
  const all = carried.items.map((one) =>
    toRecording(one, known, now, segmentsOf(one, grouped)),
  )
  const channels = [...new Set(all.map((r) => r.channel))]
  const years = [...new Set(all.map((r) => r.year))].sort((a, b) => b - a)
  const genres = [
    ...new Set(all.map((r) => r.genre).filter((g): g is string => Boolean(g))),
  ]
  const filter: RecordingsFilter = {
    q: raw.q?.trim() || undefined,
    year: raw.year && years.includes(Number(raw.year)) ? raw.year : undefined,
    genre: raw.genre && genres.includes(raw.genre) ? raw.genre : undefined,
    state: raw.state && narrowsToAState(raw.state) ? raw.state : undefined,
    ch: raw.ch && channels.includes(raw.ch) ? raw.ch : undefined,
    disk: raw.disk || undefined,
  }
  const tokens = filter.q
    ? normalize(filter.q).split(/\s+/).filter(Boolean)
    : []
  const leftOn = diskNotMovedFrom(filter.state)
  const left = leftOn === undefined ? undefined : await notMovedOff(leftOn, all)
  const items = inProgressFirst(
    all.filter((r) => {
      if (left && !left.has(r.id)) {
        return false
      }
      if (tokens.length > 0 && !matchesQuery(r, tokens)) {
        return false
      }
      if (filter.year && String(r.year) !== filter.year) {
        return false
      }
      if (filter.genre && r.genre !== filter.genre) {
        return false
      }
      if (filter.state && !matchesState(r, filter.state)) {
        return false
      }
      if (filter.ch && r.channel !== filter.ch) {
        return false
      }
      if (filter.disk && r.disk !== filter.disk) {
        return false
      }
      return true
    }),
  )
  return { items, total: carried.total, channels, years, genres, filter }
}
export async function readEveryRecording(
  now: Date = new Date(),
): Promise<Recording[]> {
  const [carried, known] = await Promise.all([
    fetchEveryRecording(),
    fetchServiceChannels(),
  ])
  const grouped = broadcastGroupSizes(carried.items)

  return inProgressFirst(
    carried.items.map((one) =>
      toRecording(one, known, now, segmentsOf(one, grouped)),
    ),
  )
}

export function byReservationOf(
  recordings: readonly Recording[],
): Map<string, Recording> {
  return new Map(
    recordings.flatMap((one): [string, Recording][] =>
      one.reservationId ? [[one.reservationId, one]] : [],
    ),
  )
}

export interface RecordingName {
  title: string
  startedAt: string
  outputRoot: string
}

export async function listRecordingNames(): Promise<
  Map<string, RecordingName>
> {
  const carried = await fetchEveryRecording()
  const names = new Map<string, RecordingName>()

  for (const one of carried.items) {
    names.set(one.id, {
      title: one.programme.name,
      startedAt: one.startedAt,
      outputRoot: one.outputRoot,
    })
  }

  return names
}

export type RecordingMoveState = components['schemas']['RecordingMoveState']

export type RecordingMoveFailure = NonNullable<
  components['schemas']['RecordingMoveFailure']
>

export interface RecordingMoveMark {
  to: string
  state: RecordingMoveState
}

export interface RecordingMove extends RecordingMoveMark {
  reason?: RecordingMoveFailure
  stopping: boolean
}

export interface QualitySpot {
  at: string
  packets: string
  second: number
}

export interface RecordingDetail extends Recording {
  genres?: string[]
  synopsis?: string
  outcomeBody?: string
  reconcile?: { size: string; written: string; planned: string }
  interruptions?: { main: string; sub?: string }
  tunerUnit?: { main: string }
  eoverflow?: string
  scramble?: { main: string }
  stopReason?: string
  failureReason?: FailureReason
  otherDiskReason?: string
  move?: RecordingMove
  thumbnailState?: { main: string; sub?: string }
  qualityRatio?: string
  qualityTotal?: string
  qualitySpots?: QualitySpot[]
  live?: {
    elapsed: string
    written: string
    drops: string
    rest: string
    updatedAt: string
  }
}

export const getRecording = cache(
  async (id: string): Promise<RecordingDetail | undefined> => {
    const { data, error, response } = await carinaClient().GET(
      '/api/recordings/{id}',
      {
        params: { path: { id } },
      },
    )

    if (response.status === 404 || response.status === 400) {
      return undefined
    }

    if (!data?.data) {
      throw new Error(whatItSaid(error, data) || '録画を読めませんでした')
    }

    const known = await fetchServiceChannels()

    return toDetail(data.data, known, new Date())
  },
)

export type ThumbnailRemake = components['schemas']['ThumbnailRemake']

export type ThumbnailWrite =
  | { state: 'ok'; remake: ThumbnailRemake }
  | { state: 'rejected'; message: string }

const THUMBNAIL_REFUSAL: Partial<Record<number, string>> = {
  400: 'この録画の指定が正しくないため、サムネイルを再生成できませんでした。',
  404: 'この録画は残っていないため、サムネイルを再生成できませんでした。',
  409: '録画中のため、サムネイルを再生成できませんでした。',
  503: '録画ファイルかサムネイルの保存先に到達できないため、サムネイルを再生成できませんでした。',
}

export async function remakeThumbnail(id: string): Promise<ThumbnailWrite> {
  const { data, response } = await carinaClient().POST(
    '/api/recordings/{id}/thumbnail',
    { params: { path: { id } } },
  )

  if (response.ok && data?.data) {
    return { state: 'ok', remake: data.data.remake }
  }

  return {
    state: 'rejected',
    message:
      THUMBNAIL_REFUSAL[response.status] ??
      couldNot('サムネイルを再生成できませんでした'),
  }
}

export type ThumbnailRemakeOutcome =
  components['schemas']['ThumbnailRemakeOutcome']

export interface ThumbnailRemakeRow {
  id: string
  outcome: ThumbnailRemakeOutcome
  reason?: string
}

export type ThumbnailRemakes =
  | { state: 'ok'; items: ThumbnailRemakeRow[] }
  | { state: 'unauthenticated' }
  | { state: 'rejected'; message: string }

const CANNOT_REMAKE = 'サムネイルを再生成できませんでした'

const REMAKE_REASONS: Record<
  Exclude<ThumbnailRemakeOutcome, 'queued'>,
  string
> = {
  noSuchRecording: `この録画は残っていないため、${CANNOT_REMAKE}。`,
  stillRecording: `録画中のため、${CANNOT_REMAKE}。`,
  refused: couldNot(CANNOT_REMAKE),
}

export function whyItWasNotRemade(
  outcome: ThumbnailRemakeOutcome,
): string | undefined {
  return outcome === 'queued'
    ? undefined
    : shapeFor(REMAKE_REASONS, outcome, couldNot(CANNOT_REMAKE))
}

export async function remakeThumbnails(
  ids: readonly string[],
): Promise<ThumbnailRemakes> {
  const { data, response } = await carinaClient().POST(
    '/api/recordings/thumbnails/remake',
    { body: { ids: [...ids] } },
  )

  if (response.status === 401) {
    return { state: 'unauthenticated' }
  }

  const items = data?.data?.items

  if (!response.ok || items === undefined) {
    return { state: 'rejected', message: couldNot(CANNOT_REMAKE) }
  }

  return {
    state: 'ok',
    items: items.map((one) => ({
      id: one.id,
      outcome: one.outcome,
      reason: whyItWasNotRemade(one.outcome),
    })),
  }
}

type RecordingRefusal = components['schemas']['RecordingFailure']

type RecordingDiscardRefused =
  components['schemas']['RecordingDiscardRefusedResponder']

export type RecordingDiscarded =
  | { state: 'ok'; filesRemoved: number }
  | { state: 'unauthenticated' }
  | { state: 'rejected'; message: string }

const DISCARD_REFUSAL: Record<RecordingRefusal, string> = {
  noSuchRecording: 'この録画は残っていないため、削除できませんでした。',
  stillRecording:
    'この録画はまだ書き込み中のため、削除できませんでした。録画を止めてから削除してください。',
  beingEncoded:
    'この録画はエンコードの待機中か実行中のため、削除できませんでした。エンコードを中止するか、終わってから削除してください。',
  beingMoved:
    'この録画は別のディスクへ移動中のため、削除できませんでした。録画の画面の「中止」を押すか、移動が終わってから削除してください。',
  oneIsAlreadyBeingDiscarded:
    '別の録画の削除が進行中のため、削除できませんでした。削除は同時に 1 件までです。終わってからもう一度お試しください。',
  rootOutOfReach:
    '録画ファイルの保存先に到達できないため、削除できませんでした。録画ファイルは残っています。',
  fileOutOfReach:
    '録画ファイルに到達できないため、削除できませんでした。録画ファイルは残っています。',
  driverUnreachable:
    '保存先の一覧を確認できないため、削除できませんでした。録画ファイルは残っています。',
  driverRefused:
    '保存先の一覧の確認を断られたため、削除できませんでした。録画ファイルは残っています。',
  filesLeftBehind:
    '一部の録画ファイルを削除できませんでした。録画の記録が残っているのは削除が終わっていないためで、もう一度削除すると残りから続きます。',
  alreadyEnded: 'この録画はすでに終わっているため、削除できませんでした。',
  notBeingWritten:
    'この録画は書き込み中ではないため、削除できませんでした。最新の状態を読み直してください。',
  nowhereToPutPictures:
    'サムネイルの保存先に到達できないため、削除できませんでした。録画ファイルは残っています。',
  tookTooLong:
    '保存先の確認に時間がかかりすぎたため、削除できませんでした。録画ファイルは残っています。',
}

const CANNOT_DISCARD = '録画を削除できませんでした'

export type RecordingBatch =
  | { state: 'ok'; done: number }
  | { state: 'unauthenticated'; done: number }
  | { state: 'rejected'; done: number; message: string }

export async function discardRecordings(
  ids: readonly string[],
): Promise<RecordingBatch> {
  let done = 0

  for (const id of ids) {
    const result = await discardRecording(id)

    if (result.state === 'unauthenticated') {
      return { state: 'unauthenticated', done }
    }

    if (result.state === 'rejected') {
      return { state: 'rejected', done, message: result.message }
    }

    done += 1
  }

  return { state: 'ok', done }
}

export async function discardRecording(
  id: string,
): Promise<RecordingDiscarded> {
  const { data, error, response } = await carinaClient().DELETE(
    '/api/recordings/{id}',
    { params: { path: { id } } },
  )

  if (response.status === 401) {
    return { state: 'unauthenticated' }
  }

  if (response.ok && data?.data) {
    return {
      state: 'ok',
      filesRemoved: toInt(
        (data.data as { filesRemoved: Counted }).filesRemoved,
      ),
    }
  }

  const refused = error?.data as RecordingDiscardRefused | null | undefined
  const refusal = refused
    ? shapeFor(DISCARD_REFUSAL, refused.refusal, undefined)
    : undefined

  return {
    state: 'rejected',
    message: refusal ?? couldNot(CANNOT_DISCARD),
  }
}

export type RecordingStopped =
  | { state: 'ok' }
  | { state: 'unauthenticated' }
  | { state: 'rejected'; message: string }

const STOPPED_FROM_THE_SCREEN = '画面から停止'

const CANNOT_STOP = '録画を停止できませんでした'

const ALREADY_ENDED =
  'この録画はすでに終わっているため、停止できませんでした。最新の状態を読み直してください。'

const STOP_REFUSAL: Partial<Record<number, string>> = {
  404: 'この録画は残っていないため、停止できませんでした。',
  409: ALREADY_ENDED,
  502: 'driver に断られたため、停止できませんでした。録画は続いています。',
  503: 'driver に接続できないため、停止できませんでした。接続が戻ってからもう一度お試しください。',
}

export async function stopRecording(id: string): Promise<RecordingStopped> {
  const { response } = await carinaClient().POST('/api/recordings/{id}/stop', {
    params: { path: { id } },
    body: { reason: STOPPED_FROM_THE_SCREEN },
  })

  if (response.status === 401) {
    return { state: 'unauthenticated' }
  }

  return response.ok
    ? { state: 'ok' }
    : {
        state: 'rejected',
        message: STOP_REFUSAL[response.status] ?? couldNot(CANNOT_STOP),
      }
}

export async function stopRecordingOf(
  reservationId: string,
): Promise<RecordingStopped> {
  const { data, response } = await carinaClient().GET('/api/recordings', {
    params: { query: { standing: 'inFlight', perPage: MOST_PER_PAGE } },
  })

  if (response.status === 401) {
    return { state: 'unauthenticated' }
  }

  if (!data?.data) {
    return { state: 'rejected', message: couldNot(CANNOT_STOP) }
  }

  const writing = data.data.items.find(
    (one) => one.reservationId === reservationId,
  )

  return writing
    ? stopRecording(writing.id)
    : { state: 'rejected', message: ALREADY_ENDED }
}

const MOST_PER_PAGE = 200

interface EveryRecording {
  items: RecordingResponder[]
  total: number
}

interface ListingPlace {
  page?: number
  after?: string
}

function placeAfter(
  next: string | null | undefined,
  lastPage: Counted,
  asked: ListingPlace,
): ListingPlace | undefined {
  if (next !== undefined) {
    return next === null ? undefined : { after: next }
  }

  const page = (asked.page ?? 1) + 1

  return page <= toInt(lastPage) ? { page } : undefined
}

async function fetchEveryRecording(): Promise<EveryRecording> {
  const items: RecordingResponder[] = []
  let total = 0
  let place: ListingPlace | undefined = {}

  while (place) {
    const { data, error } = await carinaClient().GET('/api/recordings', {
      params: {
        query: {
          sort: 'startedAt',
          descending: true,
          perPage: MOST_PER_PAGE,
          ...place,
        },
      },
    })

    if (error || !data?.data) {
      throw new Error(whatItSaid(error, data) || '録画を読めませんでした')
    }

    items.push(...data.data.items)
    total = toInt(data.data.total)
    place = placeAfter(data.data.next, data.data.lastPage, place)
  }

  return { items, total }
}

export function toRecording(
  r: RecordingResponder,
  known: GuideChannel[],
  now: Date,
  segments?: number,
): Recording {
  const channel = channelOf(r, known)
  const outcome = outcomeOf(r)
  const startedAt = new Date(r.startedAt)
  const sizeBytes = counted(r.fileSizeBytes)
  const writtenMs = toInt(r.writtenDurationMs)
  const quality = qualityOf(r, outcome)
  const thumbnail = thumbnailOf(r)
  const totalPackets = counted(r.drops.ccTotalPackets) ?? 0
  const scrambled = counted(r.drops.scrambledPackets)
  const cast = castInExtended(r.programme.extended)

  return {
    id: r.id,
    reservationId: r.reservationId ?? undefined,
    title: r.programme.name,
    note: leadOfExtended(r.programme.extended),
    description: r.programme.summary || undefined,
    cast: cast.length > 0 ? cast : undefined,
    segments,
    gap: gapOf(r),
    genre: genresOf(r)[0],
    channel: channel?.name || serviceKeyOf(r),
    channelNo: channel?.no,
    channelLogo: channel?.logo,
    year: Number(jst(startedAt).year),
    startedAt: r.startedAt,
    service: {
      networkId: toInt(r.programme.networkId),
      serviceId: toInt(r.programme.serviceId),
    },
    recordedAtLabel: formatMoment(startedAt, now),
    recordedAtNote: outcome === 'recording' ? 'いま' : undefined,
    recordedRange: recordedRangeOf(r, outcome),
    lengthSec:
      outcome === 'recording' ? undefined : Math.round(writtenMs / 1000),
    expectedLengthSec:
      outcome === 'truncated'
        ? Math.round(toInt(r.expectedWindow.durationMs) / 1000)
        : undefined,
    expectedEndAt: outcome === 'recording' ? r.expectedWindow.end : undefined,
    sizeBytes,
    sizeObservedAt: observedLabelOf(r.observedAt),
    disk: r.outputRoot,
    fileName: r.fileName,
    unfinishedDeletion: r.unfinishedDeletion
      ? { filesLeft: counted(r.unfinishedDeletion.filesLeft) }
      : undefined,
    outcome,
    outcomeDetail: faultTitleOf(faultsStandingOn(r)),
    leftScrambled: r.leftScrambled,
    quality,
    encode: r.encode.standing,
    encodeWhenRecorded: r.encode.whenRecorded,
    move: r.move ? { to: r.move.to, state: r.move.state } : undefined,
    scrambleQuality: r.drops.scrambleQuality,
    scrambledShare:
      scrambled == null || totalPackets === 0
        ? undefined
        : scrambled / totalPackets,
    thumbnail: thumbnail.state,
    thumbnailLabel: thumbnail.label,
    thumbnailHref:
      thumbnail.state === 'shot' ? videoThumbnailHref(r.id) : undefined,
    ...watchedOf(r),
  }
}

function watchedOf(r: RecordingResponder): { watchedSec?: number } {
  const at = r.watchedPositionSec

  if (at === null || at === undefined) {
    return {}
  }

  const sec = Number(at)

  return Number.isFinite(sec) ? { watchedSec: sec } : {}
}

function toDetail(
  d: DetailResponder,
  known: GuideChannel[],
  now: Date,
): RecordingDetail {
  const r = d.recording
  const base = toRecording(r, known, now)
  const standing = faultsStandingOn(r)
  const measured = r.drops.ccMeasured
  const dropped = counted(r.drops.ccDroppedPackets) ?? 0
  const totalPackets = counted(r.drops.ccTotalPackets) ?? 0
  const scrambled = scrambledPacketsOf(r)
  const overflows = counted(r.drops.eovfCount)
  const genres = genresOf(r)

  return {
    ...base,
    genres: genres.length > 0 ? genres : undefined,
    sizeObservedAt:
      observedLabelOf(d.reconciliation.observedAt) ?? base.sizeObservedAt,
    synopsis: r.programme.summary || undefined,
    outcomeBody: outcomeBodyOf(r, base),
    reconcile: reconcileOf(d, base),
    interruptions: {
      main: `中断 ${d.interruptions.length} 回 / 再開 ${toInt(r.resumeCount)} 回`,
      sub: gapsSaidOf(gapsOf(r)),
    },
    tunerUnit: r.tunerDeviceId ? { main: r.tunerDeviceId } : undefined,
    eoverflow: overflows == null ? undefined : `${grouped(overflows)} 回`,
    scramble:
      scrambled == null
        ? undefined
        : { main: `${grouped(scrambled)} パケット` },
    stopReason: stopReasonOf(d),
    failureReason: failureReasonOf(base.outcome, standing),
    otherDiskReason: otherDiskReasonOf(standing),
    move: d.move
      ? {
          to: d.move.to,
          state: d.move.state,
          reason: d.move.reason ?? undefined,
          stopping: d.move.stopping,
        }
      : undefined,
    thumbnailState: shapeFor(
      THUMBNAIL_ROWS,
      r.thumbnail.state,
      THUMBNAIL_ROW_NOT_YET_KNOWN,
    ),
    qualityTotal: measured ? grouped(dropped) : undefined,
    qualityRatio: measured
      ? ratioOf(dropped, totalPackets).toFixed(4)
      : undefined,
    qualitySpots: [
      ...spotsOf(d.positions.buckets),
      ...gapSpotsOf(gapsOf(r)),
    ].sort((left, right) => left.second - right.second),
    live: base.outcome === 'recording' ? liveOf(d, base, now) : undefined,
  }
}

function genresOf(r: RecordingResponder): string[] {
  const named: string[] = []

  for (const genre of r.programme.genres) {
    const label = genreLabelOfKind(toInt(genre.kind))

    if (!named.includes(label)) {
      named.push(label)
    }
  }

  return named
}

function broadcastGroupSizes(items: RecordingResponder[]): Map<string, number> {
  const sizes = new Map<string, number>()

  for (const one of items) {
    const key = one.broadcastGroup.key

    if (key) {
      sizes.set(key, (sizes.get(key) ?? 0) + 1)
    }
  }

  return sizes
}

function segmentsOf(
  r: RecordingResponder,
  sizes: Map<string, number>,
): number | undefined {
  const key = r.broadcastGroup.key
  const size = key ? sizes.get(key) : undefined

  return size !== undefined && size > 1 ? size : undefined
}

function serviceKeyOf(r: RecordingResponder): string {
  return `${toInt(r.programme.networkId)}-${toInt(r.programme.serviceId)}`
}

function channelOf(
  r: RecordingResponder,
  known: GuideChannel[],
): GuideChannel | undefined {
  const key = serviceKeyOf(r)

  return known.find((one) => one.id === key)
}

function outcomeOf(r: RecordingResponder): RecordingOutcome {
  return r.outcome ?? 'recording'
}

function qualityOf(
  r: RecordingResponder,
  outcome: RecordingOutcome,
): RecordingQuality {
  if (r.drops.quality === 'unmeasured') {
    return {
      measured: false,
      detail: outcome === 'recording' ? '録画の完了時に確定します' : undefined,
    }
  }

  const dropped = counted(r.drops.ccDroppedPackets) ?? 0
  const scrambled = scrambledPacketsOf(r)

  return {
    measured: true,
    level: r.drops.quality,
    detail: [
      `ドロップ ${grouped(dropped)}`,
      scrambled ? `スクランブル残存 ${grouped(scrambled)}` : undefined,
      missedOf(r),
    ]
      .filter((one): one is string => one !== undefined)
      .join(' / '),
  }
}

function secondsOf(seconds: Counted): string {
  return `${Number(seconds).toFixed(1)} 秒`
}

function missedOf(r: RecordingResponder): string | undefined {
  const missed = toInt(r.missedMs ?? 0)

  return missed > 0 ? `欠け ${secondsOf(missed / 1000)}` : undefined
}

function gapOf(r: RecordingResponder): Recording['gap'] {
  const label = missedOf(r)
  const detail = gapsSaidOf(gapsOf(r))

  return label && detail ? { label, detail } : undefined
}

function gapsOf(r: RecordingResponder): GapResponder[] {
  return r.gaps ?? []
}

function gapsSaidOf(gaps: GapResponder[]): string | undefined {
  return gaps.length === 0
    ? undefined
    : `欠け ${gaps
        .map(
          (gap) =>
            `${formatClock(Date.parse(gap.from))} から ${secondsOf(gap.seconds)}`,
        )
        .join('・')}`
}

export function gapSpotsOf(gaps: GapResponder[]): QualitySpot[] {
  return gaps.map((gap) => {
    const second = Math.max(0, Math.floor(Number(gap.atSecond)))

    return {
      at: formatPlayhead(second),
      packets: `欠け ${secondsOf(gap.seconds)}`,
      second,
    }
  })
}

function ratioOf(dropped: number, total: number): number {
  return total === 0 ? 0 : (dropped / total) * 100
}

const THUMBNAILS: Record<
  components['schemas']['ThumbnailState'],
  { state: ThumbnailState; label?: string }
> = {
  ready: { state: 'shot' },
  pending: { state: 'pending', label: '未生成' },
  failed: { state: 'error', label: '生成失敗' },
  skipped: { state: 'none', label: '生成対象外' },
}

const THUMBNAIL_NOT_YET_KNOWN: { state: ThumbnailState; label?: string } = {
  state: 'none',
  label: NOT_YET_IN_THIS_BUILD,
}

function thumbnailOf(r: RecordingResponder) {
  return shapeFor(THUMBNAILS, r.thumbnail.state, THUMBNAIL_NOT_YET_KNOWN)
}

const THUMBNAIL_ROWS: Record<
  components['schemas']['ThumbnailState'],
  { main: string; sub?: string }
> = {
  ready: { main: '生成済み' },
  pending: { main: '未生成' },
  failed: { main: '生成失敗' },
  skipped: { main: '録画が失敗したため作成されません' },
}

const THUMBNAIL_ROW_NOT_YET_KNOWN: { main: string; sub?: string } = {
  main: NOT_YET_IN_THIS_BUILD,
}

type FaultKind = 'failure' | 'stop' | 'interruption' | 'otherDisk'

interface FaultWords {
  kind: FaultKind
  title: string
  body?: string
}

const FAULTS: Record<Fault, FaultWords> = {
  stoppedByHand: { kind: 'stop', title: '手動停止' },
  tunerContended: { kind: 'stop', title: '競合により落とされた' },
  drainGraceExpired: { kind: 'stop', title: '終了処理が時間切れ' },
  driverLost: { kind: 'stop', title: 'チューナーとの接続が切れた' },
  stoppedUnasked: { kind: 'stop', title: '予期しない停止' },
  leftRunningUnwatched: {
    kind: 'interruption',
    title: '録画の監視が途切れた',
  },
  driverReplaced: {
    kind: 'interruption',
    title: 'チューナーの制御が入れ替わった',
  },
  fixedDiskNotFound: {
    kind: 'otherDisk',
    title: '固定したディスクが見つからず、ほかのディスクに録った',
  },
  fixedDiskUnmeasured: {
    kind: 'otherDisk',
    title: '固定したディスクの空きを測れず、ほかのディスクに録った',
  },
  fixedDiskNotWritable: {
    kind: 'otherDisk',
    title: '固定したディスクに書けず、ほかのディスクに録った',
  },
  fixedDiskShortOfRoom: {
    kind: 'otherDisk',
    title: '固定したディスクの空きが足りず、ほかのディスクに録った',
  },
  fixedDiskStartUnanswered: {
    kind: 'otherDisk',
    title: '固定したディスクでの開始に応答が無く、ほかのディスクに録った',
  },
  tuneFailed: { kind: 'failure', title: '選局失敗' },
  diskExhausted: {
    kind: 'failure',
    title: '書き込み中にディスクが尽きた',
    body: 'その時点までの実績を録画の記録に残して停止しました。',
  },
  refusedByDiskPrecheck: {
    kind: 'failure',
    title: 'ディスクの空き不足',
    body: '開始前の事前チェックで不足を検出しました。',
  },
  unconfirmedByDiskPrecheck: {
    kind: 'failure',
    title: '開始前にディスクへ書けることを確かめられなかった',
  },
  storageUnavailable: {
    kind: 'failure',
    title: '録画の保存先に書けなくなった',
  },
  scramblingUnresolved: {
    kind: 'failure',
    title: SCRAMBLING_UNRESOLVED,
    body: '閾値を超えた残存パケットを検出しました。',
  },
  nothingLanded: {
    kind: 'failure',
    title: '0 バイトで終わった',
    body: '録画ファイルは残っていますが、中身がありません。',
  },
  sizeUnobserved: {
    kind: 'failure',
    title: 'ファイルの大きさを観測できなかった',
    body: '録画ファイルの大きさを確かめられないまま終わりました。',
  },
  shortOfTheWindow: {
    kind: 'failure',
    title: '書けた尺が予定に届かなかった',
  },
  lighterThanTheStream: {
    kind: 'failure',
    title: 'ファイルが尺のわりに小さい',
    body: '書けた尺から見込まれる大きさに届きません。',
  },
  heavierThanTheStream: {
    kind: 'failure',
    title: 'ファイルが尺のわりに大きい',
    body: '書けた尺から見込まれる大きさを超えています。',
  },
  endStillUndecided: {
    kind: 'failure',
    title: '終わりが決まらないまま時間切れになった',
    body: '番組表が終わりを決めないまま、待てる時間を過ぎました。',
  },
}

function wordsOf(fault: Fault): FaultWords | undefined {
  return shapeFor(FAULTS, fault, undefined)
}

export function faultSaid(fault: Fault): string {
  return wordsOf(fault)?.title ?? NOT_YET_IN_THIS_BUILD
}

function firstOf(
  kind: FaultKind,
  detail: FaultResponder[],
): FaultResponder | undefined {
  return detail.find((one) => wordsOf(one.fault)?.kind === kind)
}

const TUNE_FAILURES: Record<TuneFailure, FailureClass> = {
  noLock: NO_LOCK,
  noData: LOCKED_WITHOUT_DATA,
  incompletePsi: INCOMPLETE_TABLES,
  streamMismatch: UNEXPECTED_STREAM,
}

function scrambledPacketsOf(r: RecordingResponder): number | undefined {
  return r.descrambledAt ? undefined : counted(r.drops.scrambledPackets)
}

function faultsStandingOn(r: RecordingResponder): FaultResponder[] {
  return r.descrambledAt
    ? r.outcomeDetail.filter((one) => one.fault !== 'scramblingUnresolved')
    : r.outcomeDetail
}

function faultTitleOf(detail: FaultResponder[]): string | undefined {
  const named = firstOf('failure', detail)

  return named && faultSaid(named.fault)
}

function otherDiskReasonOf(detail: FaultResponder[]): string | undefined {
  const named = firstOf('otherDisk', detail)

  return named && faultSaid(named.fault)
}

function failureBodyOf(named: FaultResponder): string | undefined {
  if (named.fault !== 'tuneFailed') {
    return wordsOf(named.fault)?.body
  }

  if (!named.tuneFailure) {
    return undefined
  }

  const classed = shapeFor(TUNE_FAILURES, named.tuneFailure, undefined)

  return classed ? numbered(classed) : NOT_YET_IN_THIS_BUILD
}

function failureReasonOf(
  outcome: RecordingOutcome,
  detail: FaultResponder[],
): FailureReason | undefined {
  if (outcome !== 'failed') {
    return undefined
  }

  const named =
    firstOf('failure', detail) ??
    firstOf('stop', detail) ??
    detail.find((one) => wordsOf(one.fault)?.kind !== 'otherDisk')

  if (!named) {
    return undefined
  }

  const body = failureBodyOf(named)

  return {
    title: faultSaid(named.fault),
    ...(body === undefined ? {} : { body }),
    noticedAt: formatMoment(named.noticedAt),
  }
}

function stopReasonOf(d: DetailResponder): string | undefined {
  const named = firstOf('stop', d.recording.outcomeDetail)

  if (named) {
    return faultSaid(named.fault)
  }

  return d.recording.abortedAt ? '終了時刻に到達' : undefined
}

function outcomeBodyOf(
  r: RecordingResponder,
  base: Recording,
): string | undefined {
  if (base.outcome === 'recording' || base.sizeBytes == null) {
    return undefined
  }

  const planned = formatLength(
    Math.round(toInt(r.expectedWindow.durationMs) / 1000),
  )
  const written = formatLength(Math.round(toInt(r.writtenDurationMs) / 1000))
  const missed = missedLengthOf(r)

  return [
    `書けた尺 ${written} / 予定 ${planned}`,
    missed,
    formatBytes(base.sizeBytes),
  ]
    .filter((one): one is string => one !== undefined)
    .join(' · ')
}

function missedLengthOf(r: RecordingResponder): string | undefined {
  const seconds = toInt(r.missedMs ?? 0) / 1000

  if (seconds <= 0) {
    return undefined
  }

  return seconds < 60
    ? `欠け ${secondsOf(seconds)}`
    : `欠け ${formatLength(Math.round(seconds))}`
}

function reconcileOf(
  d: DetailResponder,
  base: Recording,
): { size: string; written: string; planned: string } | undefined {
  if (!d.reconciliation.sizeObserved || base.sizeBytes == null) {
    return undefined
  }

  return {
    size: formatBytes(base.sizeBytes),
    written: formatLength(
      Math.round(toInt(d.reconciliation.writtenDurationMs) / 1000),
    ),
    planned: formatLength(
      Math.round(toInt(d.reconciliation.expectedWindow.durationMs) / 1000),
    ),
  }
}

function liveOf(d: DetailResponder, base: Recording, now: Date) {
  const r = d.recording
  const started = new Date(r.startedAt).getTime()
  const ends = new Date(r.expectedWindow.end).getTime()
  const measured = r.drops.ccMeasured
  const updatedAt = r.drops.measuredUpdatedAt ?? d.reconciliation.observedAt

  return {
    elapsed: formatLength(secondsBetween(started, now.getTime())),
    written: base.sizeBytes == null ? EMPTY_VALUE : formatBytes(base.sizeBytes),
    drops: measured
      ? `${grouped(counted(r.drops.ccDroppedPackets) ?? 0)} パケット`
      : '未計測',
    rest: formatLength(secondsBetween(now.getTime(), ends)),
    updatedAt: updatedAt ? clockWithSeconds(new Date(updatedAt)) : EMPTY_VALUE,
  }
}

function secondsBetween(from: number, to: number): number {
  return Math.max(0, Math.floor((to - from) / 1000))
}

export function spotsOf(buckets: DropBucket[]): QualitySpot[] {
  const byMinute = new Map<number, number>()

  for (const bucket of buckets) {
    const packets = toInt(bucket.continuity)

    if (packets === 0) {
      continue
    }

    const minute = Math.floor(toInt(bucket.second) / 60)

    byMinute.set(minute, (byMinute.get(minute) ?? 0) + packets)
  }

  return [...byMinute.entries()]
    .sort(([left], [right]) => left - right)
    .map(([minute, packets]) => ({
      at: `${formatPlayhead(minute * 60)} 付近`,
      packets: `${grouped(packets)} パケット`,
      second: minute * 60,
    }))
}

function counted(value: Countable): number | undefined {
  return value == null ? undefined : toInt(value)
}

export function grouped(value: number): string {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function spanLabel(ms: number): string {
  const minutes = Math.round(ms / 60_000)
  const hours = Math.floor(minutes / 60)

  return hours > 0 ? `${hours}時間${minutes % 60}分` : `${minutes}分`
}

const JST = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Tokyo',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

interface Spelled {
  year: string
  month: string
  day: string
  hour: string
  minute: string
  second: string
}

function jst(at: Date): Spelled {
  const parts = JST.formatToParts(at)
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ''

  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  }
}

export function clockWithSeconds(at: Date): string {
  const spelled = jst(at)

  return `${spelled.hour}:${spelled.minute}:${spelled.second}`
}

const STILL_RUNNING = '進行中'

function recordedRangeOf(
  r: RecordingResponder,
  outcome: RecordingOutcome,
): string {
  const moved = minutesMovedLater(r.promisedWindowEnd, r.expectedWindow.end)
  const extended = moved === undefined ? '' : `(延長 +${moved} 分)`

  if (outcome === 'recording') {
    return moved === undefined
      ? formatMomentUntil(r.startedAt, STILL_RUNNING)
      : `${formatMomentSpan(r.startedAt, r.expectedWindow.end)} まで${extended}`
  }

  const ended = r.stoppedAt ?? r.expectedWindow.end

  return `${formatMomentSpan(r.startedAt, ended)}${extended}`
}

function observedLabelOf(
  observedAt: string | null | undefined,
): string | undefined {
  return observedAt
    ? `${WHEN_MARKS.taken} ${formatMoment(observedAt)}`
    : undefined
}

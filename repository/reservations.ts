import { couldNot } from '@/lib/try-again'
import { EMPTY_VALUE } from '@/lib/empty-value'
import type { StationLogo } from '@/repository/channels'
import type { OriginLabel } from '@/lib/format'
import {
  formatClockSpan,
  formatMoment,
  formatMomentSpan,
  formatReservationOrigin,
} from '@/lib/format'
import { isDiscardable, isRestorable } from '@/lib/reservations'
import { waitsForEveryOne } from '@/lib/reservation-timeline'
import { wordFor } from '@/lib/not-yet-in-this-build'
import { carinaClient } from '@/repository/client/carina'
import type { components } from '@/repository/client/schema'
import type { ChannelKind } from '@/repository/channels'
import { fetchProgramme, toInt } from '@/repository/programmes'
import type { Recording } from '@/repository/recordings'
import { byReservationOf, readEveryRecording } from '@/repository/recordings'
import type { Genre, GuideChannel, ProgramBooking } from '@/repository/programs'
import {
  fetchServiceChannels,
  genreDisplayOf,
  kindOfNetwork,
} from '@/repository/programs'
import { ruleNames } from '@/repository/rules'
import { whatItSaid } from '@/repository/said'

type ReservationResponder = components['schemas']['ReservationResponder']
type SettlementResponder =
  components['schemas']['ReservationSettlementResponder']
type DivergenceResponder =
  components['schemas']['ReservationDivergenceResponder']
type DivergedField = components['schemas']['DivergedField']

export type ReservationStanding = components['schemas']['ReservationStanding']
export type AllocationVerdict = NonNullable<
  components['schemas']['AllocationVerdict']
>

export interface ConflictEntry {
  title: string
  meta: string
  origin: string
  ruleName?: string
  span?: { startAt: string; endAt: string }
  genre?: Genre
}

export interface ReservationConflict {
  headline: string
  body: string
  entries: ConflictEntry[]
  raiseTo: number
}

export interface EpgChange {
  field: string
  before: string
  after: string
}

export interface EpgDrift {
  diverged: boolean
  programmeMissing: boolean
  changes: EpgChange[]
  noticedAt?: string
}

export interface RelaySegment {
  key: string
  nth: number
  of: number
  wholeStartAt: string
  wholeEndAt: string
}

export type ReservationEndingKind =
  components['schemas']['ReservationEndingKind']

export type ReservationTuneFailure = NonNullable<
  components['schemas']['TuneFailureKind']
>

export type ReservationGiveUp = NonNullable<
  components['schemas']['RetryGiveUp']
>

export interface ReservationEnding {
  kind: ReservationEndingKind
  tuneFailure?: ReservationTuneFailure
  gaveUpBecause?: ReservationGiveUp
  recordedInstead?: { id: string; title: string }
  at: string
}

export interface Reservation {
  id: string
  title: string
  note?: string
  genre?: Genre
  channelName: string
  channelNo?: string
  channelLogo?: StationLogo
  whenLabel: string
  span?: { startAt: string; endAt: string }
  origin: OriginLabel
  ruleId?: string
  ruleName?: string
  standing: ReservationStanding
  endAtConfirmed: boolean
  receptionUnavailable: boolean
  epg?: EpgDrift
  priority: number
  marginBeforeSeconds: number
  marginAfterSeconds: number
  encodeWhenRecorded: boolean
  conflict?: ReservationConflict
  recordingId?: string
  discardable: boolean
  restorable: boolean
  relay?: RelaySegment
  sameBroadcast?: boolean
  endedWithout?: ReservationEnding
}

export interface ReservationRevision {
  priority?: number
  marginBeforeSeconds?: number
  marginAfterSeconds?: number
  encodeWhenRecorded?: boolean
}

export type ReservationWrite =
  | {
      state: 'ok'
      verdict?: AllocationVerdict
      displaced?: ConflictEntry[]
      reservationId?: string
    }
  | { state: 'unauthenticated' }
  | { state: 'rejected'; message: string; movedTo?: string }

type ReservationRefusal = components['schemas']['ReservationFailure']

type ReservationDiscardRefused =
  components['schemas']['ReservationDiscardRefusedResponder']

type ReservationRefused = components['schemas']['ReservationRefusedResponder']

const MOVED_ELSEWHERE = 'programmeIsAMovedDuplicate'

const DISCARD_REFUSAL: Partial<Record<ReservationRefusal, string>> = {
  noSuchReservation: 'この予約は残っていないため、削除できませんでした。',
  stillToBeRecorded:
    'この予約はこれから録画される見込みがあるため、削除できませんでした。先に取り消してください。',
  turningIntoARecording:
    'この予約は録画に切り替わる途中のため、削除できませんでした。録画の記録が現れてから、その録画を先に削除してください。',
  recordingCameOfIt:
    'この予約からは録画ができているため、削除できませんでした。先にその録画を削除してください。',
}

const CANNOT_DISCARD = '予約を削除できませんでした'

export interface ReservationsFilter {
  show?: 'all'
}

export interface ReservationsResult {
  items: Reservation[]
  total: number
  filter: ReservationsFilter
}

export interface ReservationsListing extends ReservationsResult {
  recordings: Recording[]
  everyRecording: Recording[]
}

const MOST_PER_PAGE = 200

const UNREADABLE = '予約を読めませんでした'

const KIND_LABEL: Record<ChannelKind, string> = {
  terrestrial: '地上波',
  bs: 'BS',
  cs110: 'CS110',
}

const HOLDS_A_SEAT: ReservationStanding[] = ['scheduled', 'recording']

export const CONFLICT_HEADLINE = '録画が重なっています'

const STILL_AHEAD: ReservationStanding[] = [
  'scheduled',
  'conflict',
  'recording',
]

export async function countAheadByRule(): Promise<Map<string, number>> {
  const carried = await fetchEveryReservation()
  const counted = new Map<string, number>()

  for (const one of carried.items) {
    if (!one.ruleId || !STILL_AHEAD.includes(one.standing)) {
      continue
    }

    counted.set(one.ruleId, (counted.get(one.ruleId) ?? 0) + 1)
  }

  return counted
}

export async function listReservations(
  filter: ReservationsFilter = {},
  now: Date = new Date(),
): Promise<ReservationsListing> {
  const [carried, known, everyRecording, rules] = await Promise.all([
    fetchEveryReservation(),
    fetchServiceChannels(),
    readEveryRecording(now),
    ruleNames(),
  ])
  const kept = byReservationOf(everyRecording)
  const recordingIds = new Map(
    [...kept].map(([reservationId, recording]) => [
      reservationId,
      recording.id,
    ]),
  )
  const shaped = carried.items.map((one) =>
    toReservation(one, carried.items, known, recordingIds, rules, now),
  )
  const items =
    filter.show === 'all'
      ? shaped
      : shaped.filter((one) => !waitsForEveryOne(one))

  return {
    items,
    total: carried.total,
    filter,
    recordings: items.flatMap((one) => {
      const recording = kept.get(one.id)

      return recording ? [recording] : []
    }),
    everyRecording,
  }
}

export async function countConflicts(now: Date = new Date()): Promise<number> {
  const { data, error } = await carinaClient().GET('/api/reservations', {
    params: {
      query: {
        standing: ['conflict'],
        sort: 'startAt',
        descending: false,
        page: 1,
        perPage: MOST_PER_PAGE,
      },
    },
  })

  if (error || !data?.data) {
    throw new Error(whatItSaid(error, data) || UNREADABLE)
  }

  return data.data.items.filter(
    (one) =>
      one.standing === 'conflict' &&
      new Date(one.window.endAt).getTime() > now.getTime(),
  ).length
}

export async function listBookings(): Promise<Map<string, ProgramBooking>> {
  const carried = await fetchEveryReservation()
  const bookings = new Map<string, ProgramBooking>()

  for (const one of carried.items) {
    if (one.standing !== 'scheduled' && one.standing !== 'recording') {
      continue
    }

    bookings.set(one.programme.id, {
      id: one.id,
      standing: one.standing,
      priority: toInt(one.priority),
      marginBeforeSeconds: toInt(one.window.marginBeforeSeconds),
      marginAfterSeconds: toInt(one.window.marginAfterSeconds),
      encodeWhenRecorded: one.encodeWhenRecorded,
    })
  }

  return bookings
}

export async function createReservation(
  programmeId: string,
): Promise<ReservationWrite> {
  const programme = await fetchProgramme(programmeId)

  if (!programme) {
    return {
      state: 'rejected',
      message:
        'この番組は番組表にもうないため、予約できませんでした。番組表を読み直してください。',
    }
  }

  const { data, error, response } = await carinaClient().POST(
    '/api/reservations',
    {
      body: {
        programme: programmeId,
        programmeStartsAt: programme.startsAt,
      },
    },
  )
  const refused = error?.data as ReservationRefused | null | undefined

  if (response.status === 409 && refused?.refusal === MOVED_ELSEWHERE) {
    return movedElsewhere(refused.primary)
  }

  const written = await toWrite(
    response,
    data?.data,
    {
      404: 'この番組は番組表にもうないため、予約できませんでした。番組表を読み直してください。',
      409: 'この番組はすでに予約されているため、予約できませんでした。取り消した予約は予約一覧から復元してください。',
      503: '録画の準備ができていないため、予約できませんでした。時間をおいてからもう一度お試しください。',
    },
    '予約できませんでした。',
  )
  const made = data?.data?.reservation?.id

  return written.state === 'ok' && made
    ? { ...written, reservationId: made }
    : written
}

async function movedElsewhere(
  primary: ReservationRefused['primary'],
): Promise<ReservationWrite> {
  if (!primary) {
    return {
      state: 'rejected',
      message: 'この番組の放送枠は移動しているため、予約できませんでした。',
    }
  }

  const services = await fetchServiceChannels()
  const key = primary.programme.split('-').slice(0, 2).join('-')
  const channel = services.find((one) => one.id === key)?.name || key

  return {
    state: 'rejected',
    message: `この番組の放送枠は ${channel} の ${formatMoment(primary.startsAt)} からに移動しているため、予約できませんでした。移動先の番組を予約してください。`,
    movedTo: primary.programme,
  }
}

export async function cancelReservation(id: string): Promise<ReservationWrite> {
  const { data, response } = await carinaClient().POST(
    '/api/reservations/{id}/cancel',
    { params: { path: { id } } },
  )

  return toWrite(
    response,
    data?.data,
    {
      404: 'この予約は残っていないため、取り消せませんでした。',
      409: 'この予約はいま録画中か、すでに終わっているため、取り消せませんでした。最新の状態を読み直してください。',
    },
    '予約を取り消せませんでした。',
  )
}

export async function restoreReservation(
  id: string,
): Promise<ReservationWrite> {
  const { data, response } = await carinaClient().POST(
    '/api/reservations/{id}/restore',
    { params: { path: { id } } },
  )

  return toWrite(
    response,
    data?.data,
    {
      404: 'この予約は残っていないため、復元できませんでした。',
      409: 'この予約は取り消されていないため、復元できませんでした。最新の状態を読み直してください。',
    },
    '予約を復元できませんでした。',
  )
}

export async function setReservationPriority(
  id: string,
  priority: number,
): Promise<ReservationWrite> {
  const { data, response } = await carinaClient().PATCH(
    '/api/reservations/{id}',
    { params: { path: { id } }, body: { priority } },
  )

  return toWrite(
    response,
    data?.data,
    {
      404: 'この予約は残っていないため、優先度を変えられませんでした。',
      409: 'この予約はいま録画中か、すでに終わっているため、優先度を変えられませんでした。最新の状態を読み直してください。',
    },
    '優先度を変えられませんでした。',
  )
}

export async function reviseReservation(
  id: string,
  revision: ReservationRevision,
): Promise<ReservationWrite> {
  const { data, response } = await carinaClient().PATCH(
    '/api/reservations/{id}',
    { params: { path: { id } }, body: revision },
  )

  return toWrite(
    response,
    data?.data,
    {
      400: '入力された値がこの予約に使える範囲を外れているため、変えられませんでした。',
      404: 'この予約は残っていないため、変えられませんでした。',
      409: 'この予約はいま録画中か、すでに終わっているため、変えられませんでした。最新の状態を読み直してください。',
      503: 'チューナーの空きを数えられないため、変えられませんでした。時間をおいてからもう一度お試しください。',
    },
    '予約を変えられませんでした。',
  )
}

export async function discardReservation(
  id: string,
): Promise<ReservationWrite> {
  const { error, response } = await carinaClient().DELETE(
    '/api/reservations/{id}',
    { params: { path: { id } } },
  )

  if (response.status === 401) {
    return { state: 'unauthenticated' }
  }

  if (response.ok) {
    return { state: 'ok' }
  }

  const refused = error?.data as ReservationDiscardRefused | null | undefined
  const refusal = refused ? DISCARD_REFUSAL[refused.refusal] : undefined

  return {
    state: 'rejected',
    message: refusal ?? couldNot(CANNOT_DISCARD),
  }
}

export type ReservationBatch =
  | { state: 'ok'; done: number }
  | { state: 'unauthenticated'; done: number }
  | { state: 'rejected'; done: number; message: string }

export function cancelReservations(
  ids: readonly string[],
): Promise<ReservationBatch> {
  return overEach(ids, cancelReservation)
}

export function discardReservations(
  ids: readonly string[],
): Promise<ReservationBatch> {
  return overEach(ids, discardReservation)
}

async function overEach(
  ids: readonly string[],
  write: (id: string) => Promise<ReservationWrite>,
): Promise<ReservationBatch> {
  let done = 0

  for (const id of ids) {
    const result = await write(id)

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

async function toWrite(
  response: Response,
  settled: SettlementResponder | null | undefined,
  refusals: Partial<Record<number, string>>,
  fallback: string,
): Promise<ReservationWrite> {
  if (response.status === 401) {
    return { state: 'unauthenticated' }
  }

  const refusal = refusals[response.status]

  if (refusal !== undefined) {
    return { state: 'rejected', message: refusal }
  }

  if (!response.ok) {
    return { state: 'rejected', message: couldNot(fallback) }
  }

  const verdict = settled?.verdict ?? undefined
  const displaced = await displacedOf(settled?.displaced ?? [])
  return displaced
    ? { state: 'ok', verdict, displaced }
    : { state: 'ok', verdict }
}

async function displacedOf(
  displaced: ReservationResponder[],
): Promise<ConflictEntry[] | undefined> {
  if (displaced.length === 0) {
    return undefined
  }

  const [known, rules] = await Promise.all([
    fetchServiceChannels().catch(() => []),
    ruleNames().catch(() => new Map<string, string>()),
  ])

  return displaced.map((one) => toConflictEntry(one, known, rules))
}

async function fetchEveryReservation(): Promise<{
  items: ReservationResponder[]
  total: number
}> {
  const items: ReservationResponder[] = []
  let page = 1
  let lastPage = 1
  let total = 0

  do {
    const { data, error } = await carinaClient().GET('/api/reservations', {
      params: {
        query: {
          sort: 'startAt',
          descending: false,
          page,
          perPage: MOST_PER_PAGE,
        },
      },
    })

    if (error || !data?.data) {
      throw new Error(whatItSaid(error, data) || UNREADABLE)
    }

    items.push(...data.data.items)
    lastPage = toInt(data.data.lastPage)
    total = toInt(data.data.total)
    page += 1
  } while (page <= lastPage)

  return { items, total }
}

export function toReservation(
  r: ReservationResponder,
  all: ReservationResponder[],
  known: GuideChannel[],
  recordings: Map<string, string>,
  rules: ReadonlyMap<string, string>,
  now: Date,
): Reservation {
  const channel = channelOf(r, known)
  const endAtConfirmed = r.window.endAtConfirmed
  const recordingId = recordings.get(r.id)
  const stands = {
    standing: r.standing,
    recorded: recordingId !== undefined,
    windowClosed: new Date(r.window.effectiveEndAt).getTime() <= now.getTime(),
  }

  return {
    id: r.id,
    title: r.programme.name,
    note: r.programme.summary || undefined,
    genre: genreDisplayOf(r.programme).slug,
    channelName: channel?.name || serviceKeyOf(r),
    channelNo: channel?.no,
    channelLogo: channel?.logo,
    whenLabel: formatMomentSpan(r.window.startAt, r.window.endAt),
    span: { startAt: r.window.startAt, endAt: r.window.endAt },
    origin: formatReservationOrigin(r.origin),
    ruleId: r.ruleId ?? undefined,
    ruleName: ruleNameOf(r.ruleId, rules),
    standing: r.standing,
    endAtConfirmed,
    receptionUnavailable: r.reception.unavailable,
    epg: toEpgDrift(r.epg),
    endedWithout: toEnding(r.endedWithout),
    priority: toInt(r.priority),
    marginBeforeSeconds: toInt(r.window.marginBeforeSeconds),
    marginAfterSeconds: toInt(r.window.marginAfterSeconds),
    encodeWhenRecorded: r.encodeWhenRecorded,
    conflict: conflictOf(r, all, known, rules),
    recordingId,
    discardable: isDiscardable(stands),
    restorable: isRestorable(stands),
    relay: relayOf(r, all),
    sameBroadcast:
      r.standing === 'cancelled' && r.cancellation === 'sameBroadcast'
        ? true
        : undefined,
  }
}

function relayOf(
  r: ReservationResponder,
  all: ReservationResponder[],
): RelaySegment | undefined {
  const key = relayKeyOf(r)

  if (key === undefined) {
    return undefined
  }

  const at = (moment: string) => Date.parse(moment)
  const members = all
    .filter((one) => relayKeyOf(one) === key)
    .sort((left, right) => at(left.window.startAt) - at(right.window.startAt))
  const latest = members.reduce((last, one) =>
    at(one.window.endAt) > at(last.window.endAt) ? one : last,
  )

  return {
    key,
    nth: members.findIndex((one) => one.id === r.id) + 1,
    of: members.length,
    wholeStartAt: members[0].window.startAt,
    wholeEndAt: latest.window.endAt,
  }
}

function relayKeyOf(r: ReservationResponder): string | undefined {
  const group = r.broadcastGroup

  return group.role === 'relaySegment' && group.key ? group.key : undefined
}

function serviceKeyOf(r: ReservationResponder): string {
  return `${toInt(r.programme.networkId)}-${toInt(r.programme.serviceId)}`
}

function channelOf(
  r: ReservationResponder,
  known: GuideChannel[],
): GuideChannel | undefined {
  const key = serviceKeyOf(r)

  return known.find((one) => one.id === key)
}

function ruleNameOf(
  ruleId: string | null,
  rules: ReadonlyMap<string, string>,
): string | undefined {
  return ruleId ? rules.get(ruleId) : undefined
}

function conflictOf(
  r: ReservationResponder,
  all: ReservationResponder[],
  known: GuideChannel[],
  rules: ReadonlyMap<string, string>,
): ReservationConflict | undefined {
  if (r.standing !== 'conflict') {
    return undefined
  }

  const rivals = all.filter((one) => takesTheSeatFrom(one, r))

  if (rivals.length === 0) {
    return undefined
  }

  const seats = new Set(rivals.map((one) => toInt(one.programme.networkId)))
  const kind =
    channelOf(r, known)?.kind ?? kindOfNetwork(toInt(r.programme.networkId))

  return {
    headline: CONFLICT_HEADLINE,
    body: `${KIND_LABEL[kind]}のチューナー ${seats.size} 本に ${rivals.length + 1} 番組`,
    entries: rivals.map((one) => ({
      ...toConflictEntry(one, known, rules),
      span: { startAt: one.window.startAt, endAt: one.window.endAt },
      genre: genreDisplayOf(one.programme).slug,
    })),
    raiseTo: Math.max(...rivals.map((one) => toInt(one.priority))) + 1,
  }
}

function takesTheSeatFrom(
  one: ReservationResponder,
  r: ReservationResponder,
): boolean {
  return (
    one.id !== r.id &&
    HOLDS_A_SEAT.includes(one.standing) &&
    toInt(one.programme.networkId) !== toInt(r.programme.networkId) &&
    overlaps(one, r)
  )
}

function overlaps(one: ReservationResponder, other: ReservationResponder) {
  const from = (at: string) => new Date(at).getTime()

  return (
    from(one.window.effectiveStartAt) < from(other.window.effectiveEndAt) &&
    from(other.window.effectiveStartAt) < from(one.window.effectiveEndAt)
  )
}

function toConflictEntry(
  one: ReservationResponder,
  known: GuideChannel[],
  rules: ReadonlyMap<string, string>,
): ConflictEntry {
  const channel = channelOf(one, known)
  const span = formatClockSpan(one.window.startAt, one.window.endAt)

  return {
    title: one.programme.name,
    meta: `${channel?.name || serviceKeyOf(one)} · ${span}`,
    origin: formatReservationOrigin(one.origin),
    ruleName: ruleNameOf(one.ruleId, rules),
  }
}

const DIVERGED_FIELD: Record<DivergedField, string> = {
  name: '番組名',
  startAt: '開始',
  endAt: '終了',
  service: 'チャンネル',
}

const MOVES_A_CLOCK: DivergedField[] = ['startAt', 'endAt']

function toEnding(
  ending: ReservationResponder['endedWithout'],
): ReservationEnding | undefined {
  if (!ending) {
    return undefined
  }

  return {
    kind: ending.kind,
    ...(ending.tuneFailure && { tuneFailure: ending.tuneFailure }),
    ...(ending.gaveUpBecause && { gaveUpBecause: ending.gaveUpBecause }),
    ...(ending.recordedInstead && {
      recordedInstead: {
        id: ending.recordedInstead.id,
        title: ending.recordedInstead.title,
      },
    }),
    at: ending.at,
  }
}

function toEpgDrift(epg: DivergenceResponder): EpgDrift | undefined {
  if (!epg.diverged && !epg.programmeMissing) {
    return undefined
  }

  const noticed = epg.detail
    .map((one) => one.detectedAt)
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .at(-1)

  return {
    diverged: epg.diverged,
    programmeMissing: epg.programmeMissing,
    changes: epg.detail.map((one) => ({
      field: wordFor(DIVERGED_FIELD, one.field),
      before: asSaid(one.field, one.before),
      after: asSaid(one.field, one.after),
    })),
    noticedAt: noticed === undefined ? undefined : formatMoment(noticed),
  }
}

function asSaid(field: DivergedField, said: string | null): string {
  if (!said) {
    return EMPTY_VALUE
  }

  return MOVES_A_CLOCK.includes(field) ? formatMoment(said) : said
}

import { whatIsLost } from '@/lib/conflict-line'
import { formatClock } from '@/lib/format'
import { wordFor } from '@/lib/not-yet-in-this-build'
import { calendarDayOf } from '@/lib/library-days'
import { seriesNameOf } from '@/lib/library-series'
import type { Series } from '@/lib/library-series'
import {
  RESERVATION_EPG_DIVERGED_TERM,
  RESERVATION_EPG_MISSING_TERM,
} from '@/lib/state-terms'
import type { Recording } from '@/repository/recordings'
import type {
  Reservation,
  ReservationEnding,
  ReservationEndingKind,
  ReservationGiveUp,
  ReservationStanding,
  ReservationTuneFailure,
} from '@/repository/reservations'
import {
  INCOMPLETE_TABLES,
  LOCKED_WITHOUT_DATA,
  NO_LOCK,
  UNEXPECTED_STREAM,
} from '@/repository/scan-failures'

export type LibraryEntry =
  | { kind: 'reservation'; at: string; reservation: Reservation }
  | { kind: 'recording'; at: string; recording: Recording }

export interface LibraryTimeline {
  ahead: LibraryEntry[]
  behind: LibraryEntry[]
}

export type LibraryProblem =
  | 'conflict'
  | 'failed'
  | 'missed'
  | 'diverged'
  | 'gone'
  | 'truncated'
  | 'scrambled'
  | 'fileMissing'

export const LIBRARY_PROBLEMS: readonly {
  problem: LibraryProblem
  label: string
}[] = [
  { problem: 'conflict', label: '競合' },
  { problem: 'failed', label: '失敗' },
  { problem: 'missed', label: '録り逃し' },
  { problem: 'diverged', label: RESERVATION_EPG_DIVERGED_TERM.label },
  { problem: 'gone', label: RESERVATION_EPG_MISSING_TERM.label },
  { problem: 'truncated', label: '尻切れ' },
  { problem: 'scrambled', label: 'スクランブル残存' },
  { problem: 'fileMissing', label: 'ファイル不在' },
]

const STILL_AHEAD: readonly ReservationStanding[] = ['scheduled', 'conflict']

const ENDING_HEAD: Record<ReservationEndingKind, string> = {
  competing: '録り逃し',
  missed: '録り逃し',
  tuneFailure: '選局失敗',
  recordingFailure: '録画失敗',
}

const ENDING_WHY: Partial<Record<ReservationEndingKind, string>> = {
  competing: 'チューナーが足りませんでした',
  missed: '時刻を過ぎても始まりませんでした',
}

const TUNE_FAILURE_WORDS: Record<ReservationTuneFailure, string> = {
  noLock: NO_LOCK.label,
  noData: LOCKED_WITHOUT_DATA.label,
  incompletePsi: INCOMPLETE_TABLES.label,
  streamMismatch: UNEXPECTED_STREAM.label,
}

const GIVE_UP_WORDS: Record<ReservationGiveUp, string> = {
  notTransient: '一時的な失敗ではない',
  precheckFailed: '事前の確認で不可',
  candidateNeedsAttention: '選局先に対処が必要',
  broadcastOver: '放送が終了',
  attemptsSpent: '試行の上限',
}

const MINUTE = 60 * 1000

const HOUR = 60 * MINUTE

const DAY = 24 * HOUR

function msOf(at: string | undefined): number {
  return at ? new Date(at).getTime() : Number.NaN
}

function newestFirst(a: LibraryEntry, b: LibraryEntry): number {
  return msOf(b.at) - msOf(a.at)
}

export function endingOf(
  reservation: Reservation,
): ReservationEnding | undefined {
  if (reservation.endedWithout) {
    return reservation.endedWithout
  }

  const at = reservation.span?.startAt ?? ''

  if (reservation.standing === 'missed') {
    return { kind: 'missed', at }
  }

  if (reservation.standing === 'failed') {
    return { kind: 'recordingFailure', at }
  }

  return undefined
}

function reservationEntry(reservation: Reservation): LibraryEntry {
  return {
    kind: 'reservation',
    at: reservation.span?.startAt ?? '',
    reservation,
  }
}

function recordingEntry(recording: Recording): LibraryEntry {
  return { kind: 'recording', at: recording.startedAt, recording }
}

function stillAhead(
  reservation: Reservation,
  now: Date,
  cancelled: boolean,
): boolean {
  const waits =
    STILL_AHEAD.includes(reservation.standing) ||
    (cancelled && reservation.standing === 'cancelled')

  return waits && msOf(reservation.span?.startAt) > now.getTime()
}

export function timelineOf(
  recordings: readonly Recording[],
  reservations: readonly Reservation[],
  now: Date,
  { cancelled = false }: { cancelled?: boolean } = {},
): LibraryTimeline {
  const kept = new Set(recordings.map((one) => one.id))
  const keptFor = new Set(
    recordings.flatMap((one) => (one.reservationId ? [one.reservationId] : [])),
  )
  const own = reservations.filter(
    (one) =>
      !keptFor.has(one.id) &&
      !(one.recordingId !== undefined && kept.has(one.recordingId)),
  )
  const ahead = own
    .filter((one) => stillAhead(one, now, cancelled))
    .map(reservationEntry)
    .sort(newestFirst)
  const ended = own
    .filter((one) => endingOf(one) !== undefined)
    .map(reservationEntry)
  const going = recordings
    .filter((one) => one.outcome === 'recording')
    .map(recordingEntry)
    .sort(newestFirst)
  const done = [
    ...recordings
      .filter((one) => one.outcome !== 'recording')
      .map(recordingEntry),
    ...ended,
  ].sort(newestFirst)

  return { ahead, behind: [...going, ...done] }
}

function reservationProblems(reservation: Reservation): LibraryProblem[] {
  const ending = endingOf(reservation)
  const failed =
    ending?.kind === 'tuneFailure' || ending?.kind === 'recordingFailure'

  return [
    reservation.standing === 'conflict' && 'conflict',
    failed && 'failed',
    ending !== undefined && !failed && 'missed',
    reservation.epg?.diverged && 'diverged',
    reservation.epg?.programmeMissing && 'gone',
  ].filter((one): one is LibraryProblem => typeof one === 'string')
}

function recordingProblems(recording: Recording): LibraryProblem[] {
  return [
    recording.outcome === 'failed' && 'failed',
    recording.outcome === 'truncated' && 'truncated',
    recording.leftScrambled && 'scrambled',
    recording.fileMissing && 'fileMissing',
  ].filter((one): one is LibraryProblem => typeof one === 'string')
}

export function libraryProblemsOf(entry: LibraryEntry): LibraryProblem[] {
  return entry.kind === 'reservation'
    ? reservationProblems(entry.reservation)
    : recordingProblems(entry.recording)
}

export function problemTallyOf(
  entries: readonly LibraryEntry[],
): { problem: LibraryProblem; label: string; count: number }[] {
  const found = entries.flatMap(libraryProblemsOf)

  return LIBRARY_PROBLEMS.map((one) => ({
    ...one,
    count: found.filter((problem) => problem === one.problem).length,
  })).filter((one) => one.count > 0)
}

function overlaps(a: Reservation, b: Reservation): boolean {
  return (
    msOf(a.span?.startAt) < msOf(b.span?.endAt) &&
    msOf(b.span?.startAt) < msOf(a.span?.endAt)
  )
}

export function contendersOf(
  conflict: Reservation,
  reservations: readonly Reservation[],
): Reservation[] {
  return reservations.filter(
    (one) =>
      one.id !== conflict.id &&
      one.standing === 'scheduled' &&
      overlaps(one, conflict),
  )
}

function withContenders(ahead: readonly LibraryEntry[]): LibraryEntry[] {
  const reservations = ahead.flatMap((one) =>
    one.kind === 'reservation' ? [one.reservation] : [],
  )
  const clashing = reservations.filter((one) => one.standing === 'conflict')
  const shown = new Set([
    ...clashing.map((one) => one.id),
    ...clashing.flatMap((one) =>
      contendersOf(one, reservations).map((rival) => rival.id),
    ),
  ])

  return ahead.filter(
    (one) => one.kind === 'reservation' && shown.has(one.reservation.id),
  )
}

export function narrowedTimeline(
  timeline: LibraryTimeline,
  problem: LibraryProblem | undefined,
): LibraryTimeline {
  if (!problem) {
    return timeline
  }

  const has = (entry: LibraryEntry) =>
    libraryProblemsOf(entry).includes(problem)

  return {
    ahead:
      problem === 'conflict'
        ? withContenders(timeline.ahead)
        : timeline.ahead.filter(has),
    behind: timeline.behind.filter(has),
  }
}

function whyOf(ending: ReservationEnding): string | undefined {
  if (ending.kind === 'tuneFailure') {
    return ending.tuneFailure && wordFor(TUNE_FAILURE_WORDS, ending.tuneFailure)
  }

  if (ending.kind === 'recordingFailure') {
    return ending.gaveUpBecause && wordFor(GIVE_UP_WORDS, ending.gaveUpBecause)
  }

  return ENDING_WHY[ending.kind]
}

function insteadOf(
  ending: ReservationEnding,
  reservations: readonly Reservation[],
): string {
  const instead = ending.recordedInstead

  if (!instead) {
    return ''
  }

  const startAt = reservations.find((one) => one.id === instead.id)?.span
    ?.startAt
  const clock = startAt ? `${formatClock(msOf(startAt))} ` : ''

  return `(代わりに ${clock}${instead.title} を録りました)`
}

export function endingLineOf(
  reservation: Reservation,
  reservations: readonly Reservation[],
): string | undefined {
  const ending = endingOf(reservation)

  if (!ending) {
    return undefined
  }

  const why = whyOf(ending)

  return `${ENDING_HEAD[ending.kind]}${why ? `・${why}` : ''}${insteadOf(ending, reservations)}`
}

export function untilLabelOf(startAt: string, now: Date): string {
  const left = Math.max(0, msOf(startAt) - now.getTime())

  if (left < HOUR) {
    return `あと ${Math.max(1, Math.round(left / MINUTE))} 分`
  }

  if (left < DAY) {
    return `あと ${Math.floor(left / HOUR)} 時間`
  }

  return `あと ${Math.floor(left / DAY)} 日`
}

export function saidOf(
  reservation: Reservation,
  reservations: readonly Reservation[],
): string | undefined {
  const ending = endingLineOf(reservation, reservations)

  if (ending || reservation.standing !== 'conflict') {
    return ending
  }

  const kept = (reservation.conflict?.entries ?? []).flatMap((entry) =>
    entry.span ? [entry.span] : [],
  )
  const lost =
    reservation.span && kept.length > 0
      ? whatIsLost(kept, reservation.span)
      : undefined

  return lost ? `競合・${lost}` : '競合'
}

export interface SeriesWithReservations extends Series<Recording> {
  reservations: Reservation[]
}

export function seriesWithReservations(
  series: readonly Series<Recording>[],
  reservations: readonly Reservation[],
): SeriesWithReservations[] {
  const theirs = (name: string) =>
    reservations.filter((one) => seriesNameOf(one.title) === name)
  const known = new Set(series.map((one) => one.name))
  const ahead = [
    ...new Set(
      reservations
        .map((one) => seriesNameOf(one.title))
        .filter((name) => !known.has(name)),
    ),
  ].map((name) => ({ key: name, name, items: [], reservations: theirs(name) }))

  return [
    ...ahead,
    ...series.map((one) => ({ ...one, reservations: theirs(one.name) })),
  ]
}

export function runsByDay(
  entries: readonly LibraryEntry[],
): { day: string; entries: LibraryEntry[] }[] {
  const runs: { day: string; entries: LibraryEntry[] }[] = []

  for (const entry of entries) {
    const day = entry.at ? calendarDayOf(entry.at) : ''
    const last = runs.at(-1)

    if (last && last.day === day) {
      last.entries.push(entry)
    } else {
      runs.push({ day, entries: [entry] })
    }
  }

  return runs
}

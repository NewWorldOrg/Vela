import { formatClock } from '@/lib/format'
import { wordFor } from '@/lib/not-yet-in-this-build'
import { calendarDayOf } from '@/lib/library-days'
import type { WatchedProgramme } from '@/lib/notifications'
import { linesOf, type ReservationLine } from '@/lib/reservations'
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

export type TimelineRow =
  | { kind: 'line'; at: string; line: ReservationLine }
  | {
      kind: 'recording'
      at: string
      recording: Recording
      reservation?: Reservation
    }
  | { kind: 'watch'; at: string; watch: WatchedProgramme }

export interface Timeline {
  ahead: TimelineRow[]
  behind: TimelineRow[]
}

export type ReservationProblem =
  'conflict' | 'failed' | 'missed' | 'diverged' | 'gone'

export const RESERVATION_PROBLEMS: readonly {
  problem: ReservationProblem
  label: string
}[] = [
  { problem: 'conflict', label: '競合' },
  { problem: 'failed', label: '失敗' },
  { problem: 'missed', label: '録り逃し' },
  { problem: 'diverged', label: RESERVATION_EPG_DIVERGED_TERM.label },
  { problem: 'gone', label: RESERVATION_EPG_MISSING_TERM.label },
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

function msOf(at: string | undefined): number {
  return at ? new Date(at).getTime() : Number.NaN
}

function farFirst(a: TimelineRow, b: TimelineRow): number {
  const left = msOf(a.at)
  const right = msOf(b.at)

  if (Number.isNaN(left) || Number.isNaN(right)) {
    return Number(Number.isNaN(left)) - Number(Number.isNaN(right))
  }

  return right - left
}

export function lineStartOf(line: ReservationLine): string | undefined {
  return line.kind === 'one'
    ? line.reservation.span?.startAt
    : (line.segments[0].relay?.wholeStartAt ?? line.segments[0].span?.startAt)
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

function waitsAhead(reservation: Reservation): boolean {
  return (
    STILL_AHEAD.includes(reservation.standing) ||
    (reservation.standing === 'cancelled' && reservation.restorable)
  )
}

function lineRows(reservations: readonly Reservation[]): TimelineRow[] {
  return linesOf(reservations).map((line) => ({
    kind: 'line',
    at: lineStartOf(line) ?? '',
    line,
  }))
}

function recordingRow(
  recording: Recording,
  reservations: readonly Reservation[],
): TimelineRow {
  const reservation = reservations.find(
    (one) =>
      one.id === recording.reservationId || one.recordingId === recording.id,
  )

  return {
    kind: 'recording',
    at: reservation?.span?.startAt ?? recording.startedAt,
    recording,
    reservation,
  }
}

export function timelineOf(
  reservations: readonly Reservation[],
  recordings: readonly Recording[],
  watches: readonly WatchedProgramme[] = [],
): Timeline {
  const kept = new Set(recordings.map((one) => one.id))
  const keptFor = new Set(
    recordings.flatMap((one) => (one.reservationId ? [one.reservationId] : [])),
  )
  const own = reservations.filter(
    (one) =>
      !keptFor.has(one.id) &&
      !(one.recordingId !== undefined && kept.has(one.recordingId)),
  )
  const ahead = [
    ...lineRows(own.filter(waitsAhead)),
    ...watches.map((watch): TimelineRow => ({
      kind: 'watch',
      at: watch.startAt,
      watch,
    })),
  ].sort(farFirst)
  const going = [
    ...recordings
      .filter((one) => one.outcome === 'recording')
      .map((one) => recordingRow(one, reservations)),
    ...lineRows(own.filter((one) => one.standing === 'recording')),
  ].sort(farFirst)
  const done = [
    ...recordings
      .filter((one) => one.outcome !== 'recording')
      .map((one) => recordingRow(one, reservations)),
    ...lineRows(
      own.filter((one) => !waitsAhead(one) && one.standing !== 'recording'),
    ),
  ].sort(farFirst)

  return { ahead, behind: [...going, ...done] }
}

export function reservationsOf(row: TimelineRow): Reservation[] {
  if (row.kind === 'watch') {
    return []
  }

  if (row.kind === 'recording') {
    return row.reservation ? [row.reservation] : []
  }

  return row.line.kind === 'one' ? [row.line.reservation] : row.line.segments
}

function reservationProblems(reservation: Reservation): ReservationProblem[] {
  const ending = endingOf(reservation)
  const failed =
    ending?.kind === 'tuneFailure' || ending?.kind === 'recordingFailure'

  return [
    reservation.standing === 'conflict' && 'conflict',
    failed && 'failed',
    ending !== undefined && !failed && 'missed',
    reservation.epg?.diverged && 'diverged',
    reservation.epg?.programmeMissing && 'gone',
  ].filter((one): one is ReservationProblem => typeof one === 'string')
}

function problemsByOne(row: TimelineRow): ReservationProblem[][] {
  if (row.kind !== 'recording') {
    return reservationsOf(row).map(reservationProblems)
  }

  return [
    [
      ...new Set([
        ...(row.recording.outcome === 'failed' ? ['failed' as const] : []),
        ...reservationsOf(row).flatMap(reservationProblems),
      ]),
    ],
  ]
}

export function problemsOf(row: TimelineRow): ReservationProblem[] {
  return [...new Set(problemsByOne(row).flat())]
}

export function problemTallyOf(
  timeline: Timeline,
): { problem: ReservationProblem; label: string; count: number }[] {
  const found = [...timeline.ahead, ...timeline.behind].flatMap((row) =>
    problemsByOne(row).flat(),
  )

  return RESERVATION_PROBLEMS.map((one) => ({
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

function withContenders(ahead: readonly TimelineRow[]): TimelineRow[] {
  const reservations = ahead.flatMap(reservationsOf)
  const clashing = reservations.filter((one) => one.standing === 'conflict')
  const shown = new Set([
    ...clashing.map((one) => one.id),
    ...clashing.flatMap((one) =>
      contendersOf(one, reservations).map((rival) => rival.id),
    ),
  ])

  return ahead.filter((row) =>
    reservationsOf(row).some((one) => shown.has(one.id)),
  )
}

export function narrowedTimeline(
  timeline: Timeline,
  problem: ReservationProblem | undefined,
): Timeline {
  if (!problem) {
    return timeline
  }

  const has = (row: TimelineRow) => problemsOf(row).includes(problem)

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

export function runsByDay(
  rows: readonly TimelineRow[],
): { day: string; rows: TimelineRow[] }[] {
  const runs: { day: string; rows: TimelineRow[] }[] = []

  for (const row of rows) {
    const day = row.at ? calendarDayOf(row.at) : ''
    const last = runs.at(-1)

    if (last && last.day === day) {
      last.rows.push(row)
    } else {
      runs.push({ day, rows: [row] })
    }
  }

  return runs
}

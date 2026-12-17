import { type MinuteRange, WINDOW_HOURS } from '@/lib/guide'
import type { SeenMinutes } from '@/lib/guide-scroll'
import { addressWith } from '@/lib/path'

export const DAY_MIN = WINDOW_HOURS * 60

export interface NamedDay {
  date: string
  isToday: boolean
}

export interface DayCell {
  id: string
  channelId: string
  startMin: number
  durationMin: number
  endUndecided?: boolean
}

export interface HeldDay<P> {
  programs?: readonly P[]
  turn: number
  failed?: string
}

export interface HeldDays<P> {
  kind: string
  answer: object
  turn: number
  whole: boolean
  opened: readonly P[]
  days: Readonly<Record<string, HeldDay<P>>>
}

export interface GuideAnswer<P> {
  kind: string
  days: object
  day: { date: string }
  programs: readonly P[]
}

export interface DayAsked {
  kind: string
  date: string
  turn: number
}

export type DayStanding = 'waiting' | 'failed' | 'empty' | 'held'

export interface GuideMover {
  toDay: (date: string) => void
}

export interface GuideDaysBeside {
  turn: number
  standingOf: (date: string) => { standing: DayStanding; failed?: string }
  onSeen: (seen: SeenMinutes) => void
  onNear: (near: MinuteRange) => void
  onReadAgain: (date: string) => void
}

export function dayNumberOf(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) / (DAY_MIN * 60_000)
}

export function dayAt(minute: number, days: number): number {
  return Math.min(Math.max(0, Math.floor(minute / DAY_MIN)), days - 1)
}

const NOW_COVERS_THE_DATE = { from: 5, to: 30 }

export function dayUnderNow(nowMin: number | undefined): number | undefined {
  if (nowMin === undefined) {
    return undefined
  }

  const into = nowMin % DAY_MIN

  return into >= NOW_COVERS_THE_DATE.from && into < NOW_COVERS_THE_DATE.to
    ? Math.floor(nowMin / DAY_MIN)
    : undefined
}

export function daysOver(range: MinuteRange, days: number): number[] {
  const first = dayAt(range.from, days)
  const last = dayAt(Math.max(range.from, Math.ceil(range.to) - 1), days)

  return Array.from({ length: last - first + 1 }, (_, nth) => first + nth)
}

export function dayNamed<D extends NamedDay>(
  days: readonly D[],
  named: string | null,
): D | undefined {
  return (
    days.find((day) => day.date === named) ?? days.find((day) => day.isToday)
  )
}

export function addressOfDay(href: string, day: NamedDay): string {
  const { pathname, search } = new URL(href)

  return addressWith(pathname, search, { date: day.isToday ? null : day.date })
}

const laidAt = new WeakMap<
  readonly object[],
  { at: number; laid: readonly object[] }
>()

function laidFrom<P extends DayCell>(
  programs: readonly P[],
  at: number,
): readonly P[] {
  const known = laidAt.get(programs)

  if (known?.at === at) {
    return known.laid as readonly P[]
  }

  const laid =
    at === 0
      ? programs
      : programs.map((program) => ({
          ...program,
          startMin: program.startMin + at,
        }))

  laidAt.set(programs, { at, laid })

  return laid
}

interface Laid<P> {
  turn: number
  programs: P[]
}

function endOf(cell: DayCell): number {
  return cell.startMin + cell.durationMin
}

function cellKeyOf(cell: DayCell): string {
  return `${cell.channelId}|${cell.id}`
}

function joinedAcross<P extends DayCell>(
  before: Laid<P>,
  day: Laid<P>,
  seam: number,
): P[] {
  const running = new Map<string, number>()

  before.programs.forEach((program, nth) => {
    if (program.endUndecided || endOf(program) >= seam) {
      running.set(cellKeyOf(program), nth)
    }
  })

  return day.programs.filter((program) => {
    const nth =
      program.startMin === seam ? running.get(cellKeyOf(program)) : undefined

    if (nth === undefined) {
      return true
    }

    const begun = before.programs[nth]

    if (endOf(begun) >= seam) {
      before.programs[nth] = {
        ...(day.turn > before.turn ? program : begun),
        startMin: begun.startMin,
        durationMin: endOf(program) - begun.startMin,
      }
    }

    return false
  })
}

export function joinedDaysOf<P extends DayCell>(
  days: readonly ({ programs?: readonly P[]; turn: number } | undefined)[],
): P[] {
  const joined: Laid<P> = { turn: 0, programs: [] }
  let reached = -1

  days.forEach((day, nth) => {
    if (day?.programs === undefined) {
      return
    }

    const laid = {
      turn: day.turn,
      programs: [...laidFrom(day.programs, nth * DAY_MIN)],
    }

    joined.programs.push(
      ...(reached === nth - 1 && nth > 0
        ? joinedAcross(joined, laid, nth * DAY_MIN)
        : laid.programs),
    )
    joined.turn = day.turn
    reached = nth
  })

  return joined.programs
}

export function standingOf(day: HeldDay<unknown> | undefined): DayStanding {
  if (day?.programs !== undefined) {
    return day.programs.length === 0 ? 'empty' : 'held'
  }

  return day?.failed === undefined ? 'waiting' : 'failed'
}

export function heldDaysOf<P>(
  guide: GuideAnswer<P>,
  partial: boolean,
  turn = 1,
): HeldDays<P> {
  return {
    kind: guide.kind,
    answer: guide.days,
    turn,
    whole: !partial,
    opened: guide.programs,
    days: { [guide.day.date]: { programs: guide.programs, turn } },
  }
}

export function withGuideRead<P>(
  held: HeldDays<P>,
  guide: GuideAnswer<P>,
  partial: boolean,
): HeldDays<P> {
  if (held.kind !== guide.kind) {
    return heldDaysOf(guide, partial, held.turn + 1)
  }

  const answeredAgain = held.answer !== guide.days

  if (
    !answeredAgain &&
    held.opened === guide.programs &&
    held.whole === !partial
  ) {
    return held
  }

  const turn = answeredAgain ? held.turn + 1 : held.turn
  const known = held.days[guide.day.date]?.programs

  return {
    kind: held.kind,
    answer: guide.days,
    turn,
    whole: !partial,
    opened: guide.programs,
    days: {
      ...held.days,
      [guide.day.date]: {
        programs: partial && known !== undefined ? known : guide.programs,
        turn,
      },
    },
  }
}

function isOutdated<P>(held: HeldDays<P>, asked: DayAsked): boolean {
  return (
    held.kind !== asked.kind || (held.days[asked.date]?.turn ?? 0) > asked.turn
  )
}

export function withDayRead<P>(
  held: HeldDays<P>,
  asked: DayAsked,
  programs: readonly P[],
): HeldDays<P> {
  if (isOutdated(held, asked)) {
    return held
  }

  return {
    ...held,
    days: { ...held.days, [asked.date]: { programs, turn: asked.turn } },
  }
}

export function withDayUnread<P>(
  held: HeldDays<P>,
  asked: DayAsked,
  failed: string,
): HeldDays<P> {
  if (isOutdated(held, asked)) {
    return held
  }

  return {
    ...held,
    days: {
      ...held.days,
      [asked.date]: {
        programs: held.days[asked.date]?.programs,
        turn: asked.turn,
        failed,
      },
    },
  }
}

export function withDayAskedAgain<P>(
  held: HeldDays<P>,
  date: string,
): HeldDays<P> {
  return {
    ...held,
    days: {
      ...held.days,
      [date]: { programs: held.days[date]?.programs, turn: 0 },
    },
  }
}

export function unreadDaysOf<P>(
  held: HeldDays<P>,
  dates: readonly string[],
): string[] {
  return dates.filter((date) => (held.days[date]?.turn ?? 0) < held.turn)
}

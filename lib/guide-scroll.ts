import { GUTTER_PX, type MinuteRange } from '@/lib/guide'

export interface SeenMinutes extends MinuteRange {
  middle: number
}

export function seenMinutesOf(
  view: { scrollTop: number; clientHeight: number; headingPx: number },
  hourPx: number,
): SeenMinutes {
  const from = (view.scrollTop / hourPx) * 60
  const to = from + ((view.clientHeight - view.headingPx) / hourPx) * 60

  return { from, to, middle: (from + to) / 2 }
}

const DRAWN_AROUND_MIN = 8 * 60

const DRAWN_STEP_MIN = 60

export function drawnMinutesOf(
  seen: MinuteRange,
  windowMin: number,
): MinuteRange {
  const from =
    Math.floor((seen.from - DRAWN_AROUND_MIN) / DRAWN_STEP_MIN) * DRAWN_STEP_MIN
  const steps =
    Math.ceil((seen.to - seen.from + 2 * DRAWN_AROUND_MIN) / DRAWN_STEP_MIN) + 1
  const to = from + steps * DRAWN_STEP_MIN

  return { from: Math.max(0, from), to: Math.min(windowMin, to) }
}

const READ_AHEAD_MIN = 6 * 60

export function nearMinutesOf(seen: MinuteRange): MinuteRange {
  return { from: seen.from - READ_AHEAD_MIN, to: seen.to + READ_AHEAD_MIN }
}

const PACE_OVER_MS = 100

const VIEWS_READ_AT_A_PACE = 0.5

export class ScrollPace {
  private from: { top: number; at: number } | undefined

  private isSlow = false

  slow(top: number, at: number, viewPx: number): boolean {
    if (this.from === undefined) {
      this.from = { top, at }

      return false
    }

    const took = at - this.from.at

    if (took >= PACE_OVER_MS) {
      const moved = Math.abs(top - this.from.top) / viewPx

      this.isSlow = moved < (VIEWS_READ_AT_A_PACE * took) / PACE_OVER_MS
      this.from = { top, at }
    }

    return this.isSlow
  }

  rested(): void {
    this.from = undefined
    this.isSlow = false
  }
}

export function keptLeftOf({
  before,
  after,
  scrollLeft,
  clientWidth,
  columnMinPx,
}: {
  before: readonly string[]
  after: readonly string[]
  scrollLeft: number
  clientWidth: number
  columnMinPx: number
}): number {
  const widthOf = (columns: readonly string[]) =>
    Math.max(columnMinPx, (clientWidth - GUTTER_PX) / columns.length)
  const width = widthOf(before)
  const first = Math.min(before.length - 1, Math.floor(scrollLeft / width))
  const into = scrollLeft - first * width

  for (let nth = first; nth >= 0; nth--) {
    const now = after.indexOf(before[nth])

    if (now !== -1) {
      return now * widthOf(after) + into
    }
  }

  return scrollLeft
}

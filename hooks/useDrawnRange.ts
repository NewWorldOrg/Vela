'use client'

import { type RefObject, startTransition, useEffect, useState } from 'react'

import {
  type ColumnRange,
  type MinuteRange,
  columnsBeforeMeasuringOf,
  drawnColumnsOf,
  grownColumnsOf,
  holdsEveryColumn,
  joinedColumnsOf,
} from '@/lib/guide'
import { hourPxIn } from '@/lib/guide-metrics'
import { drawnMinutesOf, seenMinutesOf } from '@/lib/guide-scroll'
import { headingPxIn } from '@/hooks/useSeenMinutes'

export interface DrawnRange {
  columns: ColumnRange
  minutes: MinuteRange
  measured: boolean
}

interface KeptRange extends DrawnRange {
  around: boolean
}

const IDLE_WAIT_MS = 500

const BETWEEN_COLUMNS_MS = 100

function sameRange(
  one: { from: number; to: number },
  other: { from: number; to: number },
): boolean {
  return one.from === other.from && one.to === other.to
}

function movedBy(range: MinuteRange, minutes: number): MinuteRange {
  return { from: range.from + minutes, to: range.to + minutes }
}

function whenIdle(run: () => void): () => void {
  if (typeof requestIdleCallback === 'function') {
    const asked = requestIdleCallback(run, { timeout: IDLE_WAIT_MS })

    return () => cancelIdleCallback(asked)
  }

  const timer = setTimeout(run, BETWEEN_COLUMNS_MS)

  return () => clearTimeout(timer)
}

export function useDrawnRange(
  scroller: RefObject<HTMLElement | null>,
  {
    columns,
    windowMin,
    startsAt,
    around,
    opening,
    filled,
    settled,
    day,
  }: {
    columns: number
    windowMin: number
    startsAt: number
    around: boolean
    opening: MinuteRange
    filled: boolean
    settled: boolean
    day: string
  },
): DrawnRange {
  const beforeMeasuring = (): KeptRange => ({
    columns: columnsBeforeMeasuringOf(columns),
    minutes: movedBy(opening, startsAt),
    measured: false,
    around,
  })
  const [kept, setRange] = useState<KeptRange>(beforeMeasuring)
  const range = kept.around === around ? kept : beforeMeasuring()

  if (range !== kept) {
    setRange(range)
  }

  useEffect(() => {
    const node = scroller.current

    if (node === null || !filled) {
      return
    }

    const minutesNow = (): MinuteRange =>
      around
        ? drawnMinutesOf(
            seenMinutesOf(
              {
                scrollTop: node.scrollTop,
                clientHeight: node.clientHeight,
                headingPx: headingPxIn(node),
              },
              hourPxIn(node.ownerDocument),
            ),
            windowMin,
          )
        : { from: 0, to: windowMin }
    let built: ColumnRange | null = null
    let frame: number | null = null
    let stopGrowing: (() => void) | null = null

    const show = (next: ColumnRange): void => {
      built = next

      const minutes = movedBy(minutesNow(), startsAt)

      startTransition(() =>
        setRange((was) =>
          was.measured &&
          was.around === around &&
          sameRange(was.columns, next) &&
          sameRange(was.minutes, minutes)
            ? was
            : { columns: next, minutes, measured: true, around },
        ),
      )
    }

    const measure = (): void => {
      frame = null

      const seen = drawnColumnsOf(node, columns)

      show(built === null ? seen : joinedColumnsOf(built, seen))
    }

    const soon = (): void => {
      if (frame === null) {
        frame = requestAnimationFrame(measure)
      }
    }

    const grow = (): void => {
      stopGrowing = null

      if (built === null || holdsEveryColumn(built, columns)) {
        return
      }

      show(grownColumnsOf(built, columns))
      stopGrowing = whenIdle(grow)
    }

    const resizing = new ResizeObserver(soon)
    if (settled) {
      stopGrowing = whenIdle(grow)
    }

    node.addEventListener('scroll', soon, { passive: true })
    resizing.observe(node)
    soon()

    return () => {
      node.removeEventListener('scroll', soon)
      resizing.disconnect()
      stopGrowing?.()

      if (frame !== null) {
        cancelAnimationFrame(frame)
      }
    }
  }, [scroller, columns, windowMin, startsAt, around, filled, settled, day])

  return {
    columns: range.columns,
    minutes: movedBy(range.minutes, -startsAt),
    measured: range.measured,
  }
}

'use client'

import { type RefObject, useEffect, useEffectEvent } from 'react'

import type { MinuteRange } from '@/lib/guide'
import { hourPxIn } from '@/lib/guide-metrics'
import {
  ScrollPace,
  nearMinutesOf,
  seenMinutesOf,
  type SeenMinutes,
} from '@/lib/guide-scroll'

const RESTS_AFTER_MS = 150

export function headingPxIn(scroller: HTMLElement): number {
  return (
    scroller.querySelector<HTMLElement>('[data-guide-heading]')?.parentElement
      ?.offsetHeight ?? 0
  )
}

export function useSeenMinutes(
  scroller: RefObject<HTMLElement | null>,
  {
    watching,
    turn,
    origin,
    onSeen,
    onNear,
  }: {
    watching: boolean
    turn: number
    origin: string
    onSeen: (seen: SeenMinutes) => void
    onNear: (near: MinuteRange) => void
  },
): void {
  const tellSeen = useEffectEvent(onSeen)
  const tellNear = useEffectEvent(onNear)

  useEffect(() => {
    const node = scroller.current

    if (node === null || !watching) {
      return
    }

    const pace = new ScrollPace()
    let frame: number | null = null
    let resting: ReturnType<typeof setTimeout> | undefined

    const look = (): SeenMinutes =>
      seenMinutesOf(
        {
          scrollTop: node.scrollTop,
          clientHeight: node.clientHeight,
          headingPx: headingPxIn(node),
        },
        hourPxIn(node.ownerDocument),
      )

    const rest = (): void => {
      clearTimeout(resting)

      const seen = look()

      pace.rested()
      tellSeen(seen)
      tellNear(nearMinutesOf(seen))
    }

    const move = (at: number): void => {
      frame = null

      const seen = look()

      tellSeen(seen)

      if (pace.slow(node.scrollTop, at, node.clientHeight)) {
        tellNear(nearMinutesOf(seen))
      }
    }

    const moved = (): void => {
      clearTimeout(resting)
      resting = setTimeout(rest, RESTS_AFTER_MS)
      frame ??= requestAnimationFrame(move)
    }

    const resizing = new ResizeObserver(rest)

    node.addEventListener('scroll', moved, { passive: true })
    node.addEventListener('scrollend', rest)
    resizing.observe(node)

    return () => {
      node.removeEventListener('scroll', moved)
      node.removeEventListener('scrollend', rest)
      resizing.disconnect()
      clearTimeout(resting)

      if (frame !== null) {
        cancelAnimationFrame(frame)
      }
    }
  }, [scroller, watching, turn, origin])
}

'use client'

import { useEffect, useEffectEvent, useRef } from 'react'

import { addressOfDay } from '@/lib/guide-days'
import type { GuideDay } from '@/repository/programs'

const NAMED_AFTER_MS = 150

const LEAVING_TAKES_MS = 5000

export function useDayInTheAddress({
  day,
  named,
  naming,
  onNamedElsewhere,
}: {
  day: GuideDay
  named: string | null
  naming: boolean
  onNamedElsewhere: () => void
}): void {
  const written = useRef(named)
  const leavingUntil = useRef(0)

  useEffect(() => {
    const leave = (event: Event): void => {
      const pressed = event.target

      if (
        event.type === 'submit' ||
        (pressed instanceof Element && pressed.closest('a[href]') !== null)
      ) {
        leavingUntil.current = performance.now() + LEAVING_TAKES_MS
      }
    }

    window.addEventListener('click', leave, { capture: true })
    window.addEventListener('submit', leave, { capture: true })

    return () => {
      window.removeEventListener('click', leave, { capture: true })
      window.removeEventListener('submit', leave, { capture: true })
    }
  }, [])

  const nameTheDay = useEffectEvent(() => {
    const { pathname, search } = window.location
    const address = addressOfDay(window.location.href, day)

    written.current = day.isToday ? null : day.date

    if (address !== `${pathname}${search}`) {
      window.history.replaceState(null, '', address)
    }
  })

  useEffect(() => {
    if (!naming) {
      return
    }

    let waiting: ReturnType<typeof setTimeout>

    const name = (): void => {
      const leaving = leavingUntil.current - performance.now()

      if (leaving > 0) {
        waiting = setTimeout(name, leaving)
      } else {
        nameTheDay()
      }
    }

    waiting = setTimeout(name, NAMED_AFTER_MS)

    return () => clearTimeout(waiting)
  }, [naming, day.date, day.isToday])

  const followTheAddress = useEffectEvent(onNamedElsewhere)

  useEffect(() => {
    if (written.current !== named) {
      written.current = named
      followTheAddress()
    }
  }, [named])
}

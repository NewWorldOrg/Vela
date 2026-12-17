'use client'

import { startTransition, useEffect, useRef, useState } from 'react'

import {
  type HeldDays,
  heldDaysOf,
  unreadDaysOf,
  withDayAskedAgain,
  withDayRead,
  withDayUnread,
  withGuideRead,
} from '@/lib/guide-days'
import { GUIDE_DAY_UNREAD, type ReadGuideDay } from '@/lib/guide-day-read'
import { couldNot } from '@/lib/try-again'
import type { GuideResult, Program } from '@/repository/programs'

export function useGuideDays(
  guide: GuideResult,
  partial: boolean,
  onReadDay: ReadGuideDay,
): {
  held: HeldDays<Program>
  readDays: (dates: readonly string[]) => void
  readAgain: (date: string) => void
} {
  const [kept, setKept] = useState(() =>
    heldDaysOf<Program>(guide, partial),
  )
  const held = withGuideRead(kept, guide, partial)
  const asking = useRef(
    new Map<string, { turn: number; abort: AbortController }>(),
  )

  if (held !== kept) {
    setKept(held)
  }

  useEffect(() => {
    const asked = asking.current

    return () => {
      for (const { abort } of asked.values()) {
        abort.abort()
      }

      asked.clear()
    }
  }, [])

  const ask = (date: string): void => {
    const asked = { kind: held.kind, date, turn: held.turn }
    const abort = new AbortController()

    asking.current.get(date)?.abort.abort()
    asking.current.set(date, { turn: held.turn, abort })

    void onReadDay(held.kind, date, abort.signal)
      .catch(() => ({
        state: 'unread' as const,
        message: couldNot(GUIDE_DAY_UNREAD),
      }))
      .then((answer) => {
        if (abort.signal.aborted) {
          return
        }

        startTransition(() =>
          setKept((now) =>
            answer.state === 'ok'
              ? withDayRead(now, asked, answer.programs)
              : withDayUnread(now, asked, answer.message),
          ),
        )
      })
  }

  return {
    held,
    readDays: (dates) => {
      for (const date of unreadDaysOf(held, dates)) {
        if ((asking.current.get(date)?.turn ?? 0) < held.turn) {
          ask(date)
        }
      }
    },
    readAgain: (date) => {
      setKept((now) => withDayAskedAgain(now, date))
      ask(date)
    },
  }
}

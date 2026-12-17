'use client'

import {
  type RefObject,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

import type { GuideOpensAt } from '@/lib/guide'
import {
  DAY_MIN,
  type GuideDaysBeside,
  type GuideMover,
  addressOfDay,
  dayAt,
  dayNamed,
  dayNumberOf,
  daysOver,
  joinedDaysOf,
  standingOf,
} from '@/lib/guide-days'
import type { ReadGuideDay } from '@/lib/guide-day-read'
import { useGuideDays } from '@/hooks/useGuideDays'
import { useOnAPhone } from '@/hooks/usePhone'
import type { GuideDay, GuideResult, Program } from '@/repository/programs'

const NAMED_AFTER_MS = 150

export interface LaidGuide {
  continuous: boolean
  days: readonly GuideDay[]
  day: GuideDay
  programs: readonly Program[]
  dayPrograms: readonly (readonly Program[])[]
  nowMin?: number
  nowLabel?: string
  opensAt: GuideOpensAt
  beside?: GuideDaysBeside
  dayOf: (program: Program) => GuideDay
}

function nowWithin(
  guide: GuideResult,
): { min: number; label?: string } | undefined {
  const today = guide.days.findIndex((day) => day.isToday)
  const now =
    guide.nowMin === undefined
      ? guide.nowToday
      : { min: guide.nowMin, label: guide.nowLabel }

  return today === -1 || now === undefined
    ? undefined
    : { ...now, min: today * DAY_MIN + now.min }
}

export function useLaidGuide({
  guide,
  partial,
  waiting,
  onReadDay,
  moverRef,
  lookedAtRef,
}: {
  guide: GuideResult
  partial: boolean
  waiting: boolean
  onReadDay: ReadGuideDay
  moverRef: RefObject<GuideMover | null>
  lookedAtRef: RefObject<number | null>
}): LaidGuide {
  const router = useRouter()
  const named = useSearchParams().get('date')
  const continuous = !useOnAPhone()
  const { held, readDays, readAgain } = useGuideDays(guide, partial, onReadDay)
  const [seenDate, setSeenDate] = useState(
    () => (dayNamed(guide.days, named) ?? guide.day).date,
  )
  const writtenDate = useRef(named)
  const { days } = guide

  if (!continuous && seenDate !== guide.day.date) {
    setSeenDate(guide.day.date)
  }

  const day = continuous
    ? (days.find((one) => one.date === seenDate) ?? guide.day)
    : guide.day

  const nameTheDay = useEffectEvent(() => {
    const { pathname, search } = window.location
    const address = addressOfDay(window.location.href, day)

    writtenDate.current = day.isToday ? null : day.date

    if (address !== `${pathname}${search}`) {
      window.history.replaceState(null, '', address)
    }
  })

  useEffect(() => {
    if (!continuous || waiting) {
      return
    }

    const naming = setTimeout(nameTheDay, NAMED_AFTER_MS)

    return () => clearTimeout(naming)
  }, [continuous, waiting, day.date, day.isToday])

  const goToTheDayNamed = useEffectEvent(() => {
    const asked = dayNamed(days, named)

    if (continuous && asked !== undefined && asked.date !== day.date) {
      moverRef.current?.toDay(asked.date)
    }
  })

  useEffect(() => {
    if (writtenDate.current !== named) {
      writtenDate.current = named
      goToTheDayNamed()
    }
  }, [named])

  const readTheDayNamed = useEffectEvent(() => {
    lookedAtRef.current = null

    if ((dayNamed(days, named) ?? guide.day).date !== guide.day.date) {
      router.refresh()
    }
  })

  useEffect(() => {
    if (!continuous) {
      readTheDayNamed()
    }
  }, [continuous])

  const programs = useMemo(
    () =>
      continuous
        ? joinedDaysOf(days.map((one) => held.days[one.date]))
        : guide.programs,
    [continuous, days, held.days, guide.programs],
  )

  const dayPrograms = useMemo(
    () =>
      continuous
        ? Object.values(held.days).flatMap((one) =>
            one.programs === undefined ? [] : [one.programs],
          )
        : [guide.programs],
    [continuous, held.days, guide.programs],
  )
  const dayOf = useCallback(
    (program: Program) =>
      continuous ? days[dayAt(program.startMin, days.length)] : guide.day,
    [continuous, days, guide.day],
  )

  if (!continuous) {
    return {
      continuous,
      days: [guide.day],
      day,
      programs,
      dayPrograms,
      nowMin: guide.nowMin,
      nowLabel: guide.nowLabel,
      opensAt: {
        minute: guide.nowMin ?? 0,
        centred: guide.nowMin !== undefined,
      },
      dayOf,
    }
  }

  const now = nowWithin(guide)
  const datesOver = (range: { from: number; to: number }) =>
    daysOver(range, days.length).map((nth) => days[nth].date)

  return {
    continuous,
    days,
    day,
    programs,
    dayPrograms,
    nowMin: now?.min,
    nowLabel: now?.label,
    opensAt:
      day.isToday && now !== undefined
        ? { minute: now.min, centred: true }
        : { minute: days.indexOf(day) * DAY_MIN, centred: false },
    beside: {
      turn: held.turn,
      standingOf: (date) => ({
        standing: standingOf(held.days[date]),
        failed: held.days[date]?.failed,
      }),
      onSeen: (seen) => {
        lookedAtRef.current = dayNumberOf(days[0].date) * DAY_MIN + seen.middle
        setSeenDate(days[dayAt(seen.middle, days.length)].date)
      },
      onNear: (near) => readDays(datesOver(near)),
      onReadAgain: readAgain,
    },
    dayOf,
  }
}

'use client'

import { memo } from 'react'

import { remOfMinutes } from '@/lib/guide-metrics'
import type { GuideDay } from '@/repository/programs'

const HOURS_A_DAY = 24

function monthAndWeekday(label: string): string[] {
  return label.split(/(?=\()/)
}

export const GuideHours = memo(function GuideHours({
  from,
  to,
  startHour,
  days,
  undated,
}: {
  from: number
  to: number
  startHour: number
  days?: readonly GuideDay[]
  undated?: number
}) {
  const first = Math.floor(from / 60)
  const hours = Array.from(
    { length: Math.ceil(to / 60) - first },
    (_, nth) => first + nth,
  )

  return hours.map((hour) => {
    const day = hour / HOURS_A_DAY
    const starts = day === undated ? undefined : days?.[day]

    return (
      <div
        key={hour}
        className="absolute left-0 pt-1 pl-1 font-code text-title font-bold text-ink-2"
        style={{ top: remOfMinutes(hour * 60) }}
      >
        {(startHour + hour) % HOURS_A_DAY}
        <span className="sr-only">時</span>
        {starts && (
          <time
            dateTime={starts.date}
            data-guide-day-starts
            className="block text-micro text-ink"
          >
            {monthAndWeekday(starts.label).map((part) => (
              <span key={part} className="block">
                {part}
              </span>
            ))}
          </time>
        )}
      </div>
    )
  })
})

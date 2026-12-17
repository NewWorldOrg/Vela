'use client'

import { GUTTER_WIDTH } from '@/lib/guide'
import { DAY_MIN, type DayStanding } from '@/lib/guide-days'
import { remOfMinutes } from '@/lib/guide-metrics'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/vela/empty-state'
import { Spinner } from '@/components/vela/spinner'
import { WAITING_LABEL } from '@/components/vela/waiting-rows'

export function GuideDayNote({
  day,
  label,
  standing,
  failed,
  onReadAgain,
}: {
  day: number
  label: string
  standing: DayStanding
  failed?: string
  onReadAgain: () => void
}) {
  if (standing === 'held') {
    return null
  }

  return (
    <div
      role="group"
      aria-label={label}
      data-guide-day-note={standing}
      className="pointer-events-none absolute inset-x-0 z-[2]"
      style={{
        top: remOfMinutes(day * DAY_MIN),
        height: remOfMinutes(DAY_MIN),
      }}
    >
      <div
        className="sticky top-1/3 left-0 flex w-[100cqw] max-w-full justify-center px-6 py-16"
        style={{ paddingLeft: `calc(${GUTTER_WIDTH} + 1.5rem)` }}
      >
        {standing === 'waiting' ? (
          <p
            role="status"
            className="flex items-center gap-2.5 rounded-lg bg-surface px-5 py-3 text-ui text-ink-2"
          >
            <Spinner />
            {WAITING_LABEL}
          </p>
        ) : (
          <EmptyState
            titleLevel={2}
            title={
              standing === 'failed' ? failed : 'この日の番組情報がありません'
            }
            className="pointer-events-auto max-w-[calc(560rem/16)]"
            action={
              standing === 'failed' && (
                <Button variant="tone" size="sm" onClick={onReadAgain}>
                  再読み込み
                </Button>
              )
            }
          />
        )}
      </div>
    </div>
  )
}

'use client'

import { useEffect, useEffectEvent, useRef } from 'react'

import { cn } from '@/lib/utils'
import {
  deliveryClock,
  deliveryMoment,
  deliverySaid,
  eventLabelOf,
  type NotificationDelivery,
  type NotificationDestination,
  type Verdict,
} from '@/lib/notifications'
import type { DeliveryReading } from '@/hooks/useDeliveryLog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ChipDot } from '@/components/vela/chip-dot'
import { Spinner } from '@/components/vela/spinner'
import { WAITING_LABEL } from '@/components/vela/waiting-rows'

const CHIP_OF: Record<Verdict, 'ok' | 'warn' | 'err' | 'mute'> = {
  ok: 'ok',
  warn: 'warn',
  err: 'err',
  calm: 'mute',
}

const DOT_OF: Record<Verdict, string> = {
  ok: 'bg-accent',
  warn: 'bg-warn',
  err: 'bg-rec',
  calm: 'bg-ink-3',
}

const ROW_AREAS = cn(
  'grid grid-cols-[calc(150rem/16)_minmax(0,1fr)_calc(190rem/16)_calc(230rem/16)] items-center gap-x-4 px-4',
  "[grid-template-areas:'tm_ev_to_st']",
  "upright:grid-cols-[minmax(0,1fr)_auto] upright:gap-x-2.5 upright:gap-y-1 upright:px-3.5 upright:py-2.5 upright:[grid-template-areas:'meta_st'_'ev_st']",
)

const IDLE: DeliveryReading = { state: 'idle' }

const AHEAD = '0px 0px 120px 0px'

const UNDER_THE_SETTINGS_HEADING =
  'max-h-[calc(100dvh-var(--top-bar)-var(--tab-bar)-var(--safe-bottom)-114rem/16)]'

export function DeliveryLog({
  deliveries,
  destinations,
  now,
  more = false,
  reading = IDLE,
  onReadMore,
}: {
  deliveries: NotificationDelivery[]
  destinations: Pick<NotificationDestination, 'id' | 'name'>[]
  now?: number
  more?: boolean
  reading?: DeliveryReading
  onReadMore?: () => void
}) {
  const names = new Map(destinations.map(({ id, name }) => [id, name]))
  const frame = useRef<HTMLDivElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const watching = more && reading.state === 'idle'
  const seen = useEffectEvent(() => onReadMore?.())

  useEffect(() => {
    if (!watching || !end.current) {
      return
    }

    const watcher = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          seen()
        }
      },
      { root: frame.current, rootMargin: AHEAD },
    )

    watcher.observe(end.current)

    return () => watcher.disconnect()
  }, [watching])

  return (
    <div
      ref={frame}
      data-slot="delivery-frame"
      role="region"
      aria-label="通知の履歴"
      tabIndex={0}
      className={cn(
        UNDER_THE_SETTINGS_HEADING,
        'mt-1 overflow-y-auto overscroll-contain outline-none [scrollbar-gutter:stable] focus-visible:shadow-ring upright:rounded-lg upright:bg-surface',
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          ROW_AREAS,
          'sticky top-0 z-10 h-[calc(34rem/16)] bg-bg text-note font-semibold text-ink-2 upright:hidden',
        )}
      >
        <span className="[grid-area:tm]">時刻</span>
        <span className="[grid-area:ev]">イベント</span>
        <span className="[grid-area:to]">送り先</span>
        <span className="[grid-area:st]">状態</span>
      </div>
      <ul aria-label="通知の履歴" aria-busy={reading.state === 'reading'}>
        {deliveries.map((delivery) => (
          <DeliveryRow
            key={delivery.id}
            delivery={delivery}
            sentTo={names.get(delivery.destinationId)}
            now={now}
          />
        ))}
      </ul>
      {more && <div ref={end} data-slot="delivery-log-end" className="h-px" />}
      {reading.state === 'reading' && (
        <p className="flex min-h-[calc(46rem/16)] items-center justify-center gap-2 text-note text-ink-2">
          <Spinner size="control" />
          {WAITING_LABEL}
        </p>
      )}
      <div aria-live="polite">
        {reading.state === 'failed' && (
          <p className="flex min-h-[calc(46rem/16)] items-center justify-center gap-3 px-4 text-note text-ink-2">
            {reading.message}
            <Button variant="tone" size="sm" onClick={() => onReadMore?.()}>
              もう一度
            </Button>
          </p>
        )}
      </div>
    </div>
  )
}

function DeliveryRow({
  delivery,
  sentTo,
  now,
}: {
  delivery: NotificationDelivery
  sentTo?: string
  now?: number
}) {
  const said = deliverySaid(delivery)

  return (
    <li
      data-delivery={delivery.id}
      className={cn(
        ROW_AREAS,
        'relative min-h-[calc(46rem/16)] text-ui before:absolute before:top-0 before:right-4 before:left-4 before:h-px before:bg-hair first:before:hidden upright:min-h-14 upright:before:right-0 upright:before:left-3.5',
      )}
    >
      <span className="contents upright:flex upright:min-w-0 upright:items-center upright:gap-1 upright:text-note upright:text-ink-2 upright:[grid-area:meta]">
        <span className="text-ink-2 tabular-nums [grid-area:tm]">
          <span className="upright:hidden">
            {deliveryMoment(delivery.occurredAt, now)}
          </span>
          <span className="hidden upright:inline">
            {deliveryClock(delivery.occurredAt)}
          </span>
        </span>
        <span aria-hidden="true" className="hidden upright:inline">
          ·
        </span>
        <span className="min-w-0 truncate text-ink-2 [grid-area:to]">
          {sentTo}
        </span>
      </span>
      <b className="min-w-0 truncate font-semibold text-ink [grid-area:ev]">
        {eventLabelOf(delivery.kind)}
      </b>
      <span className="[grid-area:st] upright:self-center">
        <Badge variant={CHIP_OF[said.verdict]}>
          <ChipDot className={DOT_OF[said.verdict]} />
          {said.words}
          {said.why && <span className="font-medium">· {said.why}</span>}
        </Badge>
      </span>
    </li>
  )
}

'use client'

import { useState } from 'react'

import { formatClock } from '@/lib/format'
import { endingOf } from '@/lib/library-timeline'
import { cn } from '@/lib/utils'
import type { Reservation } from '@/repository/reservations'
import type { ReservationKeeping } from '@/hooks/useReservationKeeping'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/vela/icon-button'
import { TrashIcon } from '@/components/vela/icons'
import { GenreDot } from '@/components/reservations/genre-dot'
import { ReservationPlate } from '@/components/library/reservation-plate'
import { ReservationSaid } from '@/components/library/reservation-said'
import { ReservationChoice } from '@/components/library/reservation-choice'

export function PhoneReservationRow({
  reservation,
  said,
  now,
  keeping,
}: {
  reservation: Reservation
  said?: string
  now: Date
  keeping: ReservationKeeping
}) {
  const [open, setOpen] = useState(false)
  const ended = endingOf(reservation) !== undefined
  const choosable =
    reservation.standing === 'scheduled' || reservation.standing === 'conflict'
  const startAt = reservation.span?.startAt

  const face = (
    <>
      <ReservationPlate
        reservation={reservation}
        now={now}
        ended={ended}
        className="h-[calc(67.5rem/16)] w-[calc(120rem/16)]"
      />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'line-clamp-2 text-ui leading-normal font-bold',
            reservation.standing === 'cancelled' && 'text-ink-2',
          )}
        >
          <GenreDot genre={reservation.genre} className="mr-1.5 mb-[0.12em]" />
          {reservation.title}
        </span>
        <span className="mt-0.5 block text-sub text-ink-2">
          {reservation.channelName}
          {startAt && (
            <>
              {' · '}
              <span className="font-code">
                {formatClock(new Date(startAt).getTime())}
              </span>
            </>
          )}
        </span>
        <ReservationSaid said={said} ended={ended} />
      </span>
    </>
  )

  return (
    <li
      data-reservation={reservation.id}
      data-standing={reservation.standing}
      className="min-w-0"
    >
      <div className="flex items-start">
        {choosable ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-3 pr-1 pl-4 text-left text-ink outline-none focus-visible:shadow-ring"
          >
            {face}
          </button>
        ) : (
          <span className="flex min-w-0 flex-1 items-start gap-3 py-3 pr-1 pl-4 text-ink">
            {face}
          </span>
        )}
        <span className="mt-3 mr-3 shrink-0">
          {choosable && (
            <Button
              variant="tone"
              size="sm"
              disabled={keeping.pending}
              onClick={() => keeping.cancel(reservation)}
            >
              取消
            </Button>
          )}
          {reservation.standing === 'cancelled' && reservation.restorable && (
            <Button
              variant="tone"
              size="sm"
              disabled={keeping.pending}
              onClick={() => keeping.restore(reservation)}
            >
              戻す
            </Button>
          )}
          {ended && reservation.discardable && (
            <IconButton
              variant="quiet"
              aria-label="削除"
              disabled={keeping.pending}
              onClick={() => keeping.discard(reservation)}
            >
              <TrashIcon />
            </IconButton>
          )}
        </span>
      </div>
      {open && choosable && (
        <div className="mx-4 mb-2 rounded-md bg-surface px-3 py-3">
          <ReservationChoice reservation={reservation} keeping={keeping} />
        </div>
      )}
    </li>
  )
}

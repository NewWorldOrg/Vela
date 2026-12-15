'use client'

import { useId } from 'react'

import { delayOf, rowArrivesIn, rowDelayMs } from '@/lib/arrival'
import { formatLength } from '@/lib/format'
import { endingOf } from '@/lib/library-timeline'
import { cn } from '@/lib/utils'
import type { Reservation } from '@/repository/reservations'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/vela/icon-button'
import { TrashIcon } from '@/components/vela/icons'
import { InFull } from '@/components/vela/in-full'
import { EMPTY_VALUE } from '@/lib/empty-value'
import { GenreDot } from '@/components/reservations/genre-dot'
import { ReservationAttention } from '@/components/reservations/reservation-attention'
import { whereFrom } from '@/components/reservations/reservation-row'
import { CELL, STATE_CELL } from '@/components/library/recording-row'
import { ReservationPlate } from '@/components/library/reservation-plate'
import { ReservationSaid } from '@/components/library/reservation-said'
import type { ReservationKeeping } from '@/hooks/useReservationKeeping'
import { ReservationChoice } from '@/components/library/reservation-choice'

function lengthOf(reservation: Reservation): string {
  const span = reservation.span

  if (!span) {
    return EMPTY_VALUE
  }

  return formatLength(
    (new Date(span.endAt).getTime() - new Date(span.startAt).getTime()) / 1000,
  )
}

export function ReservationLineRow({
  reservation,
  said,
  now,
  nth,
  open,
  onToggle,
  keeping,
}: {
  reservation: Reservation
  said?: string
  now: Date
  nth: number
  open: boolean
  onToggle: () => void
  keeping: ReservationKeeping
}) {
  const panel = useId()
  const ended = endingOf(reservation) !== undefined
  const choosable =
    reservation.standing === 'scheduled' || reservation.standing === 'conflict'

  return (
    <>
      <tr
        role="row"
        data-reservation={reservation.id}
        data-standing={reservation.standing}
        data-open={open || undefined}
        onClick={choosable ? onToggle : undefined}
        style={delayOf(rowDelayMs(nth))}
        className={cn(
          rowArrivesIn(nth),
          'group',
          choosable && 'cursor-pointer',
        )}
      >
        <td role="cell" className={cn(CELL, 'rounded-l-md pr-1 pl-2.5')}>
          <ReservationPlate reservation={reservation} now={now} ended={ended} />
        </td>
        <td role="cell" className={CELL}>
          <span className="block min-w-0">
            {choosable ? (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={open ? panel : undefined}
                onClick={(event) => {
                  event.stopPropagation()
                  onToggle()
                }}
                className="tap-target flex max-w-full min-w-0 cursor-pointer items-center gap-1.5 text-left text-[calc(14.5rem/16)] leading-5 font-semibold tracking-[-0.008em] text-ink outline-none focus-visible:shadow-ring"
              >
                <GenreDot genre={reservation.genre} />
                <InFull says={reservation.title}>
                  <span className="truncate">{reservation.title}</span>
                </InFull>
              </button>
            ) : (
              <span
                className={cn(
                  'flex min-w-0 items-center gap-1.5 text-[calc(14.5rem/16)] leading-5 font-semibold tracking-[-0.008em]',
                  reservation.standing === 'cancelled'
                    ? 'text-ink-2'
                    : 'text-ink',
                )}
              >
                <GenreDot genre={reservation.genre} />
                <InFull says={reservation.title}>
                  <span className="truncate">{reservation.title}</span>
                </InFull>
              </span>
            )}
            <span className="mt-0.5 block truncate text-sub text-ink-2">
              {whereFrom(reservation)}
            </span>
            <ReservationSaid said={said} ended={ended} />
            {!ended && reservation.standing !== 'conflict' && (
              <span className="flex flex-wrap gap-1.5 min-[1366px]:hidden group-data-[beside]/columns:min-[1366px]:flex [&:not(:empty)]:mt-1">
                <ReservationAttention reservation={reservation} />
              </span>
            )}
          </span>
        </td>
        <td role="cell" className={cn(CELL, 'truncate')}>
          {reservation.channelName}
        </td>
        <td
          role="cell"
          className={cn(CELL, 'font-code whitespace-nowrap text-ink-2')}
        >
          {reservation.whenLabel}
        </td>
        <td role="cell" className={cn(CELL, 'font-code whitespace-nowrap')}>
          {lengthOf(reservation)}
        </td>
        <td role="cell" className={CELL} />
        <td role="cell" className={cn(CELL, STATE_CELL)}>
          {!ended && (
            <span className="flex flex-wrap gap-1.5">
              <ReservationAttention reservation={reservation} />
            </span>
          )}
        </td>
        <td
          role="cell"
          className={cn(CELL, 'rounded-r-md pr-2 pl-0 text-right')}
          onClick={(event) => event.stopPropagation()}
        >
          <RowAction reservation={reservation} keeping={keeping} />
        </td>
      </tr>
      {open && choosable && (
        <tr role="row" data-choice-for={reservation.id}>
          <td role="cell" className="border-b border-hair" />
          <td
            role="cell"
            id={panel}
            colSpan={5}
            className="border-b border-hair px-[calc(13rem/16)] pt-1 pb-3.5"
          >
            <ReservationChoice reservation={reservation} keeping={keeping} />
          </td>
          <td role="cell" className={cn(STATE_CELL, 'border-b border-hair')} />
          <td role="cell" className="border-b border-hair" />
        </tr>
      )}
    </>
  )
}

function RowAction({
  reservation,
  keeping,
}: {
  reservation: Reservation
  keeping: ReservationKeeping
}) {
  if (reservation.standing === 'cancelled') {
    return reservation.restorable ? (
      <Button
        variant="tone"
        size="sm"
        disabled={keeping.pending}
        onClick={() => keeping.restore(reservation)}
      >
        戻す
      </Button>
    ) : null
  }

  if (
    reservation.standing === 'scheduled' ||
    reservation.standing === 'conflict'
  ) {
    return (
      <Button
        variant="tone"
        size="sm"
        disabled={keeping.pending}
        onClick={() => keeping.cancel(reservation)}
      >
        取消
      </Button>
    )
  }

  return reservation.discardable ? (
    <IconButton
      variant="quiet"
      aria-label="削除"
      disabled={keeping.pending}
      onClick={() => keeping.discard(reservation)}
    >
      <TrashIcon />
    </IconButton>
  ) : null
}

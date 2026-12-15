'use client'

import type { ReservationKeeping } from '@/hooks/useReservationKeeping'
import type { Reservation } from '@/repository/reservations'
import { Button } from '@/components/ui/button'
import { InlineAlert } from '@/components/vela/inline-alert'
import { DisplacedNotice } from '@/components/reservations/displaced-notice'

export function ReservationChoice({
  reservation,
  keeping,
}: {
  reservation: Reservation
  keeping: ReservationKeeping
}) {
  const mine = keeping.about === reservation.id

  return (
    <div className="flex flex-col gap-2.5">
      {reservation.conflict && (
        <p className="text-sub text-ink-2">{reservation.conflict.body}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {reservation.standing === 'conflict' && (
          <Button
            size="sm"
            disabled={keeping.pending}
            onClick={() => keeping.raise(reservation)}
          >
            この予約を優先
          </Button>
        )}
        <Button
          variant="tone"
          size="sm"
          disabled={keeping.pending}
          onClick={() => keeping.cancel(reservation)}
        >
          この予約を取り消し
        </Button>
      </div>
      <span aria-live="polite">
        {mine && keeping.refusal && (
          <InlineAlert tone="warn">{keeping.refusal}</InlineAlert>
        )}
        {mine && keeping.displaced && (
          <DisplacedNotice entries={keeping.displaced} />
        )}
      </span>
    </div>
  )
}

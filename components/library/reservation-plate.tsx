import { GENRE_PLATE_CLASS } from '@/lib/guide-metrics'
import { untilLabelOf } from '@/lib/library-timeline'
import { cn } from '@/lib/utils'
import type { Reservation } from '@/repository/reservations'
import { CloseIcon } from '@/components/vela/icons'

export function ReservationPlate({
  reservation,
  now,
  ended,
  className,
}: {
  reservation: Reservation
  now: Date
  ended: boolean
  className?: string
}) {
  const startAt = reservation.span?.startAt

  return (
    <span
      data-slot="reservation-plate"
      className={cn(
        'flex h-[calc(54rem/16)] w-[calc(96rem/16)] shrink-0 items-center justify-center rounded-sm text-sub font-semibold',
        GENRE_PLATE_CLASS[reservation.genre ?? 'other'],
        reservation.standing === 'cancelled' && 'opacity-60',
        className,
      )}
    >
      {ended ? (
        <CloseIcon aria-hidden="true" className="size-5" strokeWidth={2.5} />
      ) : (
        startAt && untilLabelOf(startAt, now)
      )}
    </span>
  )
}

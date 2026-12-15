'use client'

import type { Reservation } from '@/repository/reservations'
import { ReservationStateChip } from '@/components/reservations/reservation-state-chip'
import type { ReservationActions } from '@/components/reservations/reservation-row'
import { whereFrom } from '@/components/reservations/reservation-row'
import {
  spanOf,
  clockOf,
} from '@/components/reservations/phone-reservation-rows'
import {
  ReservationChange,
  useTakeBack,
} from '@/components/reservations/reservation-change'
import {
  ReservationSettled,
  settlesHere,
} from '@/components/reservations/reservation-settled'

export function ReservationBeside({
  reservation,
  actions,
  onDone,
  instead,
}: {
  reservation: Reservation
  actions: ReservationActions
  onDone: () => void
  instead?: string
}) {
  const span = spanOf(reservation)
  const takeBack = useTakeBack(actions)
  const changeable =
    reservation.standing === 'scheduled' || reservation.standing === 'conflict'

  return (
    <div data-slot="reservation-beside">
      <h2 className="text-section font-bold text-ink">{reservation.title}</h2>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sub text-ink-2">
        {span && (
          <span className="font-code tabular-nums">
            {clockOf(span.startAt)} – {clockOf(span.endAt)}
          </span>
        )}
        <span>{reservation.channelName}</span>
        <span>{whereFrom(reservation)}</span>
      </p>
      {reservation.standing !== 'scheduled' && (
        <p className="mt-2 flex">
          <ReservationStateChip reservation={reservation} />
        </p>
      )}
      {changeable ? (
        <div className="mt-4 border-t border-hair pt-4">
          <ReservationChange
            reservation={reservation}
            actions={actions}
            onDone={onDone}
            onTakeBack={() => {
              takeBack(reservation)
              onDone()
            }}
          />
        </div>
      ) : (
        settlesHere(reservation, instead) && (
          <div className="mt-4 border-t border-hair pt-4">
            <ReservationSettled
              key={reservation.id}
              reservation={reservation}
              instead={instead}
              actions={actions}
            />
          </div>
        )
      )}
    </div>
  )
}

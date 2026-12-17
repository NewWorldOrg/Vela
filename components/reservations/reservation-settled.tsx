'use client'

import { useState, useTransition } from 'react'

import { signedOut } from '@/lib/signed-out'
import type { Reservation, ReservationWrite } from '@/repository/reservations'
import { Button } from '@/components/ui/button'
import { InlineAlert } from '@/components/vela/inline-alert'
import { TrashIcon } from '@/components/vela/icons'
import type { ReservationActions } from '@/components/reservations/reservation-row'
import { DiscardReservationDialog } from '@/components/reservations/discard-reservation-dialog'

const SIGNED_OUT = signedOut('操作')

export function settlesHere(reservation: Reservation, instead?: string) {
  return (
    instead !== undefined || reservation.restorable || reservation.discardable
  )
}

export function ReservationSettled({
  reservation,
  instead,
  actions,
}: {
  reservation: Reservation
  instead?: string
  actions: ReservationActions
}) {
  const [pending, startTransition] = useTransition()
  const [refusal, setRefusal] = useState<string>()
  const [removing, setRemoving] = useState(false)

  const run = (write: () => Promise<ReservationWrite>) =>
    startTransition(async () => {
      setRefusal(undefined)

      const result = await write()

      setRefusal(
        result.state === 'unauthenticated'
          ? SIGNED_OUT
          : result.state === 'rejected'
            ? result.message
            : undefined,
      )
    })

  return (
    <div
      data-slot="reservation-settled"
      className="flex flex-col items-start gap-3"
    >
      {instead && (
        <p data-slot="recorded-instead" className="text-sub text-ink-2">
          {instead}
        </p>
      )}
      {(reservation.restorable || reservation.discardable) && (
        <div className="flex flex-wrap gap-2">
          {reservation.restorable && (
            <Button
              variant="redo"
              size="sm"
              disabled={pending}
              onClick={() => run(() => actions.onRestore(reservation.id))}
            >
              復元
            </Button>
          )}
          {reservation.discardable && (
            <Button
              variant="danger"
              size="sm"
              disabled={pending}
              onClick={() => setRemoving(true)}
            >
              <TrashIcon />
              削除
            </Button>
          )}
        </div>
      )}
      {refusal && <InlineAlert tone="warn">{refusal}</InlineAlert>}
      <DiscardReservationDialog
        reservation={reservation}
        open={removing}
        onOpenChange={setRemoving}
        pending={pending}
        onDiscard={() => run(() => actions.onDiscard(reservation.id))}
      />
    </div>
  )
}

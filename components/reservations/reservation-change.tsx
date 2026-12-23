'use client'

import { useTransition } from 'react'

import type { Reservation, ReservationWrite } from '@/repository/reservations'
import { useToast } from '@/components/vela/toasts'
import { Button } from '@/components/ui/button'
import { CloseIcon } from '@/components/vela/icons'
import { EditReservationDialog } from '@/components/reservations/edit-reservation-dialog'
import type { ReservationActions } from '@/components/reservations/reservation-row'

function said(written: ReservationWrite): string | undefined {
  if (written.state === 'ok') {
    return undefined
  }

  return written.state === 'rejected'
    ? written.message
    : 'サインインし直してください'
}

export function useTakeBack(actions: ReservationActions) {
  const say = useToast()
  const [, start] = useTransition()

  return (reservation: Reservation) =>
    start(async () => {
      const problem = said(await actions.onCancel(reservation.id))

      if (problem) {
        say({ text: problem })

        return
      }

      say({
        text: '予約を取り消しました',
        title: reservation.title,
        action: {
          label: '元に戻す',
          onPress: () => void actions.onRestore(reservation.id),
        },
      })
    })
}

export function ReservationChange({
  reservation,
  actions,
  onDone,
  onTakeBack,
}: {
  reservation: Reservation
  actions: ReservationActions
  onDone: () => void
  onTakeBack?: () => void
}) {
  return (
    <EditReservationDialog
      key={reservation.id}
      layout="stack"
      open
      onOpenChange={(next) => !next && onDone()}
      onRevise={actions.onRevise}
      aside={
        onTakeBack && (
          <Button variant="danger" onClick={onTakeBack}>
            <CloseIcon />
            取り消す
          </Button>
        )
      }
      booking={{
        id: reservation.id,
        title: reservation.title,
        priority: reservation.priority,
        marginBeforeSeconds: reservation.marginBeforeSeconds,
        marginAfterSeconds: reservation.marginAfterSeconds,
        encodeWhenRecorded: reservation.encodeWhenRecorded,
      }}
    />
  )
}

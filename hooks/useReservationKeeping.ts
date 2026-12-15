'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import { signedOut } from '@/lib/signed-out'
import type {
  ConflictEntry,
  Reservation,
  ReservationWrite,
} from '@/repository/reservations'
import type { ReservationActions } from '@/components/reservations/reservation-row'
import { useToast } from '@/components/vela/toasts'

const SIGNED_OUT = signedOut('操作')

export interface ReservationKeeping {
  pending: boolean
  about?: string
  refusal?: string
  displaced?: ConflictEntry[]
  cancel: (reservation: Reservation) => void
  restore: (reservation: Reservation) => void
  discard: (reservation: Reservation) => void
  raise: (reservation: Reservation) => void
}

function refusalOf(result: ReservationWrite): string | undefined {
  if (result.state === 'unauthenticated') {
    return SIGNED_OUT
  }

  return result.state === 'rejected' ? result.message : undefined
}

export function useReservationKeeping(
  actions: ReservationActions | undefined,
): ReservationKeeping {
  const [pending, startTransition] = useTransition()
  const [about, setAbout] = useState<string>()
  const [refusal, setRefusal] = useState<string>()
  const [displaced, setDisplaced] = useState<ConflictEntry[]>()
  const say = useToast()
  const router = useRouter()

  const run = (
    reservation: Reservation,
    write: (keep: ReservationActions) => Promise<ReservationWrite>,
    done?: () => void,
  ): void => {
    if (!actions) {
      return
    }

    startTransition(async () => {
      setAbout(reservation.id)
      setRefusal(undefined)
      setDisplaced(undefined)

      const result = await write(actions)

      setRefusal(refusalOf(result))

      if (result.state === 'ok') {
        setDisplaced(result.displaced)
        done?.()
        router.refresh()
      }
    })
  }

  return {
    pending,
    about,
    refusal,
    displaced,
    cancel: (reservation) =>
      run(
        reservation,
        (keep) => keep.onCancel(reservation.id),
        () =>
          say({
            text: '予約を取り消しました',
            action: {
              label: '元に戻す',
              onPress: () => void actions?.onRestore(reservation.id),
            },
          }),
      ),
    restore: (reservation) =>
      run(reservation, (keep) => keep.onRestore(reservation.id)),
    discard: (reservation) =>
      run(reservation, (keep) => keep.onDiscard(reservation.id)),
    raise: (reservation) =>
      run(reservation, (keep) =>
        keep.onRaise(
          reservation.id,
          reservation.conflict?.raiseTo ?? reservation.priority + 1,
        ),
      ),
  }
}

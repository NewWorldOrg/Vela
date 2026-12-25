'use client'

import type { Reservation } from '@/repository/reservations'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { TrashIcon, WarningIcon } from '@/components/vela/icons'
import { WHEN_LABELS } from '@/lib/when-terms'
import { Sentences } from '@/components/vela/sentences'

export function DiscardReservationDialog({
  reservation,
  open,
  onOpenChange,
  pending,
  onDiscard,
}: {
  reservation: Reservation
  open: boolean
  onOpenChange: (open: boolean) => void
  pending: boolean
  onDiscard: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>この予約を削除します</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-left text-ui">
              <dt className="text-ink-2">番組</dt>
              <dd className="font-bold text-ink">{reservation.title}</dd>
              <dt className="text-ink-2">チャンネル</dt>
              <dd className="text-ink-2">{reservation.channelName}</dd>
              <dt className="text-ink-2">{WHEN_LABELS.broadcast}</dt>
              <dd className="font-code text-ink-2">{reservation.whenLabel}</dd>
            </dl>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <p className="flex items-start gap-2 rounded-md bg-rec-soft px-3.5 py-2.5 text-ui font-medium text-rec-text">
          <WarningIcon className="mt-0.5 size-4 shrink-0" />
          <Sentences>
            予約の記録が消えます。元に戻せません。
            {reservation.standing === 'cancelled' &&
              '取り消した記録もなくなるため、この番組はふたたびルールの対象になります。'}
          </Sentences>
        </p>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>キャンセル</AlertDialogCancel>
          <AlertDialogAction
            variant="danger"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault()
              onOpenChange(false)
              onDiscard()
            }}
          >
            <TrashIcon />
            削除する
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

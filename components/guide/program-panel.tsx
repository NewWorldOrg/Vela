'use client'

import type { Channel } from '@/repository/channels'
import type { Program } from '@/repository/programs'
import type { ReservationWrite } from '@/repository/reservations'
import type { Noticing } from '@/lib/notifications'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { ProgramBookingActions } from '@/components/guide/program-booking'
import { ProgramBooking } from '@/components/guide/program-booking'
import { ProgramDetailBody } from '@/components/guide/program-detail-body'

export function ProgramPanel({
  program,
  channel,
  dayLabel,
  onAir,
  ahead,
  noticing,
  open,
  onClose,
  onReserve,
  onCancel,
  onRevise,
  onStop,
  extras,
}: {
  program: Program
  extras?: 'waiting' | 'failed'
  channel?: Channel
  dayLabel: string
  onAir?: boolean
  ahead?: boolean
  noticing?: Noticing
  open: boolean
  onClose: () => void
  onReserve: (programmeId: string) => Promise<ReservationWrite>
} & ProgramBookingActions) {
  const booking = program.booking

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose()
        }
      }}
    >
      <DialogContent size="reading" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle className="pr-[calc(30rem/16)]">
            {program.title}
          </DialogTitle>
        </DialogHeader>
        <div
          data-slot="dialog-body"
          className="-mx-1 min-h-0 overflow-y-auto px-1 pb-2.5"
        >
          <ProgramDetailBody
            program={program}
            extras={extras ?? 'ready'}
            channel={channel}
            dayLabel={dayLabel}
            onAir={onAir}
            ahead={ahead}
            noticing={noticing}
            onReserve={onReserve}
            reservation={
              booking && (
                <ProgramBooking
                  booking={booking}
                  title={program.title}
                  channel={channel}
                  onCancel={onCancel}
                  onRevise={onRevise}
                  onStop={onStop}
                />
              )
            }
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

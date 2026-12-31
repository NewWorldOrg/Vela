'use client'

import { useState, useTransition } from 'react'

import { signedOut } from '@/lib/signed-out'
import {
  RECORDING_IN_PROGRESS_TERM,
  RESERVATION_STANDING_TERMS,
} from '@/lib/state-terms'
import type { Channel } from '@/repository/channels'
import { CHANNEL_KIND_LABEL } from '@/repository/channels'
import type {
  BookingStanding,
  ProgramBooking as Booking,
} from '@/repository/programs'
import type { RecordingStopped } from '@/repository/recordings'
import type {
  ReservationRevision,
  ReservationWrite,
} from '@/repository/reservations'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { CloseIcon, EditIcon } from '@/components/vela/icons'
import { ActionRow } from '@/components/vela/action-row'
import { ChipDot } from '@/components/vela/chip-dot'
import { InlineAlert } from '@/components/vela/inline-alert'
import { StopRecording } from '@/components/recordings/stop-recording'
import { EditReservationDialog } from '@/components/reservations/edit-reservation-dialog'
import { useTellDisplaced } from '@/components/guide/reservation-area'

const SIGNED_OUT = signedOut('操作')

export interface ProgramBookingActions {
  onCancel: (id: string) => Promise<ReservationWrite>
  onRevise: (
    id: string,
    revision: ReservationRevision,
  ) => Promise<ReservationWrite>
  onStop: (id: string) => Promise<RecordingStopped>
}

export function ProgramBooking({
  booking,
  title,
  channel,
  onCancel,
  onRevise,
  onStop,
}: {
  booking: Booking
  title: string
  channel?: Channel
} & ProgramBookingActions) {
  const [pending, startTransition] = useTransition()
  const [refusal, setRefusal] = useState<string>()
  const tellDisplaced = useTellDisplaced()
  const [editing, setEditing] = useState(false)

  const drop = () => {
    startTransition(async () => {
      setRefusal(undefined)
      tellDisplaced(undefined)

      const result = await onCancel(booking.id)

      setRefusal(
        result.state === 'unauthenticated'
          ? SIGNED_OUT
          : result.state === 'rejected'
            ? result.message
            : undefined,
      )
      tellDisplaced(result.state === 'ok' ? result.displaced : undefined)
    })
  }

  const revise = async (id: string, revision: ReservationRevision) => {
    tellDisplaced(undefined)

    const result = await onRevise(id, revision)

    if (result.state === 'ok') {
      setRefusal(undefined)
      tellDisplaced(result.displaced)
    }

    return result
  }

  if (booking.standing === 'recording') {
    return (
      <div data-booking="recording">
        <Standing standing="recording" channel={channel} />
        <ActionRow className="mt-3">
          <StopRecording title={title} onStop={() => onStop(booking.id)} />
        </ActionRow>
      </div>
    )
  }

  return (
    <div data-booking="scheduled">
      <Standing standing={booking.standing} channel={channel} />
      <ActionRow className="mt-3">
        <Button variant="tone" onClick={() => setEditing(true)}>
          <EditIcon />
          予約を変更
        </Button>
        <Button variant="danger" disabled={pending} onClick={drop}>
          <CloseIcon />
          予約を取り消し
        </Button>
      </ActionRow>
      {refusal && (
        <div aria-live="polite" className="mt-2">
          <InlineAlert tone="warn">{refusal}</InlineAlert>
        </div>
      )}
      {editing && (
        <EditReservationDialog
          booking={{ ...booking, title }}
          open
          onOpenChange={setEditing}
          onRevise={revise}
        />
      )}
    </div>
  )
}

const TONE_OF: Record<BookingStanding, 'ok' | 'warn' | 'recording'> = {
  scheduled: 'ok',
  conflict: 'warn',
  recording: 'recording',
}

const WORD_OF: Record<BookingStanding, string> = {
  scheduled: RESERVATION_STANDING_TERMS.scheduled.label,
  conflict: RESERVATION_STANDING_TERMS.conflict.label,
  recording: RECORDING_IN_PROGRESS_TERM.label,
}

function Standing({
  standing,
  channel,
}: {
  standing: BookingStanding
  channel?: Channel
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <Badge variant={TONE_OF[standing]} className="font-bold">
        <ChipDot
          className={standing === 'recording' ? 'breathes' : undefined}
        />
        {WORD_OF[standing]}
      </Badge>
      {channel && standing !== 'conflict' && (
        <span className="text-sub text-ink-2">
          {CHANNEL_KIND_LABEL[channel.kind]}のチューナー 1 本
        </span>
      )}
    </div>
  )
}

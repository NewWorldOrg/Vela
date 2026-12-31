'use client'

import { useState, useTransition, type ReactNode } from 'react'

import { cn } from '@/lib/utils'
import type { ProgramBooking } from '@/repository/programs'
import type { ReservationWrite } from '@/repository/reservations'
import type { RecordingStopped } from '@/repository/recordings'
import { StopRecordingDialog } from '@/components/recordings/stop-recording'
import { CloseIcon } from '@/components/vela/icons'
import { useToast } from '@/components/vela/toasts'
import { pressable } from '@/lib/tactile'

export type CircleMark = 'none' | 'booked' | 'recording' | 'conflict'

export function markOf(booking: ProgramBooking | undefined): CircleMark {
  if (!booking) {
    return 'none'
  }

  if (booking.standing === 'recording' || booking.standing === 'conflict') {
    return booking.standing
  }

  return 'booked'
}

const RING: Record<CircleMark, string> = {
  none: 'bg-black/6 dark:bg-white/10',
  booked: 'bg-black/6 dark:bg-white/10',
  recording: 'bg-black/6 dark:bg-white/10',
  conflict: 'bg-black/6 dark:bg-white/10',
}

const DOT: Record<Exclude<CircleMark, 'conflict'>, string> = {
  none: 'border-[1.5px] border-ink-2',
  booked: 'border-[1.5px] border-accent bg-accent bg-clip-content p-[2px]',
  recording: 'border-[1.5px] border-rec bg-rec bg-clip-content p-[2px]',
}

function said(written: ReservationWrite): string {
  return written.state === 'rejected'
    ? written.message
    : 'サインインし直してください'
}

export function useOneTapReserve({
  programmeId,
  title,
  booking,
  onReserve,
  onCancel,
  onRestore,
  onStop,
}: {
  programmeId: string
  title: string
  booking?: ProgramBooking
  onReserve: (programmeId: string) => Promise<ReservationWrite>
  onCancel: (id: string) => Promise<ReservationWrite>
  onRestore?: (id: string) => Promise<ReservationWrite>
  onStop?: (id: string) => Promise<RecordingStopped>
}): { mark: CircleMark; press: () => void; stopping: ReactNode } {
  const say = useToast()
  const [, start] = useTransition()
  const told = markOf(booking)
  const [pressed, setPressed] = useState<{ from: CircleMark; to: CircleMark }>()
  const mark = pressed && pressed.from === told ? pressed.to : told
  const [asksToStop, setAsksToStop] = useState(false)

  const reserve = () => {
    setPressed({ from: told, to: 'booked' })
    start(async () => {
      const written = await onReserve(programmeId)

      if (written.state !== 'ok') {
        setPressed(undefined)
        say({ text: said(written) })

        return
      }

      const made = written.reservationId

      say({
        text: '予約しました',
        title,
        action: made
          ? { label: '取り消す', onPress: () => void onCancel(made) }
          : undefined,
      })
    })
  }

  const takeBack = (id: string) => {
    setPressed({ from: told, to: 'none' })
    start(async () => {
      const written = await onCancel(id)

      if (written.state !== 'ok') {
        setPressed(undefined)
        say({ text: said(written) })

        return
      }

      say({
        text: '予約を取り消しました',
        title,
        action: onRestore
          ? { label: '元に戻す', onPress: () => void onRestore(id) }
          : undefined,
      })
    })
  }

  return {
    mark,
    press: () => {
      if (mark === 'none') {
        reserve()
      } else if (mark === 'recording') {
        setAsksToStop(true)
      } else if (booking) {
        takeBack(booking.id)
      }
    },
    stopping: booking && onStop && (
      <StopRecordingDialog
        title={title}
        open={asksToStop}
        onOpenChange={setAsksToStop}
        onStop={() => onStop(booking.id)}
      />
    ),
  }
}

export function ReserveCircle({
  className,
  ...reserving
}: Parameters<typeof useOneTapReserve>[0] & { className?: string }) {
  const { mark, press, stopping } = useOneTapReserve(reserving)
  const goesOut = mark === 'recording'

  return (
    <>
      <button
        type="button"
        data-slot="reserve-circle"
        data-mark={mark}
        aria-label={goesOut ? '録画を停止' : '録画予約'}
        aria-pressed={goesOut ? undefined : mark !== 'none'}
        onClick={press}
        className={cn(
          'flex size-11 shrink-0 items-center justify-center self-center rounded-full outline-none focus-visible:shadow-ring',
          pressable,
          className,
        )}
      >
        <span
          className={cn(
            'flex size-9 items-center justify-center rounded-full',
            RING[mark],
          )}
        >
          {mark === 'conflict' ? (
            <CloseIcon
              aria-hidden="true"
              strokeWidth={3}
              className="size-3.5 text-warn"
            />
          ) : (
            <i
              aria-hidden="true"
              className={cn('size-3.5 rounded-full', DOT[mark])}
            />
          )}
        </span>
      </button>
      {stopping}
    </>
  )
}

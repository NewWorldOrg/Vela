import type { BookingMark } from '@/lib/guide'
import {
  RECORDING_IN_PROGRESS_TERM,
  RESERVATION_STANDING_TERMS,
} from '@/lib/state-terms'
import { cn } from '@/lib/utils'
import { CloseIcon } from '@/components/vela/icons'

export const BOOKING_MARK_SAYS: Record<BookingMark, string> = {
  booked: RESERVATION_STANDING_TERMS.scheduled.label,
  recording: RECORDING_IN_PROGRESS_TERM.label,
  conflict: RESERVATION_STANDING_TERMS.conflict.label,
}

const WORD_OF: Record<BookingMark, string> = {
  booked: '予約',
  recording: RECORDING_IN_PROGRESS_TERM.label,
  conflict: RESERVATION_STANDING_TERMS.conflict.label,
}

const TONE_OF: Record<BookingMark, string> = {
  booked: 'text-acc-text',
  recording: 'text-rec-text',
  conflict: 'text-warn-text',
}

function Glyph({ mark }: { mark: BookingMark }) {
  if (mark === 'recording') {
    return <span className="size-2 shrink-0 rounded-full bg-rec" />
  }

  if (mark === 'conflict') {
    return <CloseIcon strokeWidth={3} className="size-2.5 shrink-0 text-warn" />
  }

  return (
    <span className="size-2.5 shrink-0 rounded-full border-[1.5px] border-accent" />
  )
}

export function BookingMarkOf({
  mark,
  wordClassName,
  className,
}: {
  mark: BookingMark
  wordClassName?: string
  className?: string
}) {
  return (
    <span
      data-booking-mark={mark}
      aria-hidden="true"
      className={cn(
        'inline-flex items-center gap-1 font-bold whitespace-nowrap',
        TONE_OF[mark],
        className,
      )}
    >
      <Glyph mark={mark} />
      <span data-booking-word="" className={wordClassName}>
        {WORD_OF[mark]}
      </span>
    </span>
  )
}

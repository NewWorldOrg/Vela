'use client'

import { cn } from '@/lib/utils'
import { pressable } from '@/lib/tactile'
import { CloseIcon } from '@/components/vela/icons'
import type { CircleMark } from '@/components/guide/reserve-circle'

export const PILL_WORDS: Record<CircleMark, string> = {
  none: '予約',
  booked: '予約済み',
  recording: '録画中',
  conflict: '競合',
}

const FACE: Record<CircleMark, string> = {
  none: 'bg-surface text-ink-2 group-hover/hit:bg-surface-2 group-hover/hit:text-ink hover:text-ink',
  booked: 'bg-warn-soft text-warn-text hover:bg-warn/20',
  recording: 'bg-rec-soft text-rec-text hover:bg-rec/20',
  conflict: 'bg-warn-soft text-warn-text hover:bg-warn/20',
}

function Glyph({ mark }: { mark: CircleMark }) {
  if (mark === 'recording') {
    return (
      <i aria-hidden="true" className="size-2 shrink-0 rounded-full bg-rec" />
    )
  }

  if (mark === 'conflict') {
    return (
      <CloseIcon
        aria-hidden="true"
        strokeWidth={3}
        className="size-2.5 shrink-0 text-warn"
      />
    )
  }

  return (
    <i
      aria-hidden="true"
      className={cn(
        'size-2.5 shrink-0 rounded-full border-[1.5px]',
        mark === 'booked' ? 'border-warn' : 'border-current',
      )}
    />
  )
}

export function BookingPill({
  mark,
  onPress,
  pending,
  stays,
  className,
}: {
  mark: CircleMark
  onPress?: () => void
  pending?: boolean
  stays?: boolean
  className?: string
}) {
  const held = mark !== 'none'
  const word = held ? (
    <span>{PILL_WORDS[mark]}</span>
  ) : (
    <span
      className={cn(
        'grid transition-[grid-template-columns] duration-[160ms] ease-toy still:transition-none',
        stays
          ? 'grid-cols-[0fr]'
          : 'grid-cols-[0fr] group-focus-visible/pill:grid-cols-[1fr] group-hover/hit:grid-cols-[1fr] group-hover/pill:grid-cols-[1fr]',
      )}
    >
      <span className="overflow-hidden whitespace-nowrap">
        <span className="pl-1.5">{PILL_WORDS[mark]}</span>
      </span>
    </span>
  )
  const face = cn(
    'group/pill inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full text-sub font-semibold whitespace-nowrap',
    held ? 'gap-1.5 px-3' : 'px-[calc(11rem/16)]',
    FACE[mark],
    className,
  )

  if (!onPress) {
    return (
      <span data-slot="booking-pill" data-mark={mark} className={face}>
        <Glyph mark={mark} />
        {word}
      </span>
    )
  }

  return (
    <button
      type="button"
      data-slot="booking-pill"
      data-mark={mark}
      aria-pressed={held}
      disabled={pending}
      onClick={onPress}
      className={cn(
        'tap-target relative z-[1] cursor-pointer outline-none focus-visible:shadow-ring',
        'transition-[background-color,color] duration-[140ms] ease-toy',
        pressable,
        face,
      )}
    >
      <Glyph mark={mark} />
      {word}
    </button>
  )
}

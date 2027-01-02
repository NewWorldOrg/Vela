'use client'

import { cn } from '@/lib/utils'
import { MARK_PLACE, MARK_SIZE, PickMark } from '@/components/library/pick-mark'

export const SHOWN_AT_REST =
  'opacity-0 transition-opacity duration-[140ms] ease-toy group-data-resting/pick:opacity-100 [[data-picks]:has([data-slot=pick-start]:focus-visible)_&]:opacity-100'

export const ASIDE_AT_REST =
  'transition-transform duration-[140ms] ease-toy group-data-resting/pick:translate-x-[calc(31rem/16)] group-data-resting/pick:translate-y-[calc(4rem/16)] [[data-picks]:has([data-slot=pick-start]:focus-visible)_&]:translate-x-[calc(31rem/16)] [[data-picks]:has([data-slot=pick-start]:focus-visible)_&]:translate-y-[calc(4rem/16)]'

export function PickStart({
  title,
  size,
  onStart,
}: {
  title: string
  size: 'tile' | 'row'
  onStart: () => void
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={false}
      aria-label={`${title} を選択`}
      data-slot="pick-start"
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onStart()
      }}
      className={cn(
        'tap-target absolute z-[3] grid cursor-pointer place-items-center outline-none focus-visible:shadow-ring',
        MARK_PLACE[size],
        MARK_SIZE[size],
        SHOWN_AT_REST,
        'focus-visible:opacity-100',
      )}
    >
      <PickMark taken={false} size={size} className="static" />
    </button>
  )
}

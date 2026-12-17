import type { Ref } from 'react'

import { formatClock } from '@/lib/format'
import { cn } from '@/lib/utils'

export function NowLine({
  now,
  ref,
  className,
}: {
  now: Date
  ref?: Ref<HTMLDivElement>
  className?: string
}) {
  return (
    <div
      ref={ref}
      role="separator"
      aria-label="いま"
      data-slot="now-line"
      className={cn('[scroll-initial-target:nearest] py-2', className)}
    >
      <span className="flex items-center gap-2.5">
        <span className="flex items-center gap-1.5 text-sub font-bold whitespace-nowrap text-rec-text">
          いま
          <span className="font-code font-medium">
            {formatClock(now.getTime())}
          </span>
        </span>
        <span aria-hidden="true" className="h-0.5 flex-1 rounded-full bg-rec" />
      </span>
    </div>
  )
}

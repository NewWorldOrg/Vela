import { formatClock } from '@/lib/format'
import { cn } from '@/lib/utils'
import { STATE_CELL } from '@/components/library/recording-row'

const NOW_FIRST = '[scroll-initial-target:nearest]'

const RULE = <span aria-hidden="true" className="block h-0.5 bg-rec" />

function Said({ now }: { now: Date }) {
  return (
    <span className="flex items-center gap-1.5 text-sub font-bold whitespace-nowrap text-rec-text">
      いま
      <span className="font-code font-medium">
        {formatClock(now.getTime())}
      </span>
    </span>
  )
}

export function NowLine({
  now,
  inTable,
  className,
}: {
  now: Date
  inTable?: boolean
  className?: string
}) {
  if (inTable) {
    return (
      <tr role="row" data-slot="now-line" className={cn(NOW_FIRST, className)}>
        <td role="cell" className="py-2 pr-2.5 pl-2.5">
          <span className="flex items-center gap-2.5">
            <Said now={now} />
            <span aria-hidden="true" className="h-0.5 flex-1 bg-rec" />
          </span>
        </td>
        <td role="cell" colSpan={5} className="py-2">
          {RULE}
        </td>
        <td role="cell" className={cn(STATE_CELL, 'py-2')}>
          {RULE}
        </td>
        <td role="cell" className="py-2">
          {RULE}
        </td>
      </tr>
    )
  }

  return (
    <div
      role="separator"
      aria-label="いま"
      data-slot="now-line"
      className={cn(NOW_FIRST, 'px-4 py-2', className)}
    >
      <span className="flex items-center gap-2.5">
        <Said now={now} />
        <span aria-hidden="true" className="h-0.5 flex-1 rounded-full bg-rec" />
      </span>
    </div>
  )
}

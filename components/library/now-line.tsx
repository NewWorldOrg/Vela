import { formatClock } from '@/lib/format'
import { cn } from '@/lib/utils'

const NOW_FIRST = '[scroll-initial-target:nearest]'

function Line({ now }: { now: Date }) {
  return (
    <span className="flex items-center gap-2.5 text-sub font-bold text-rec-text">
      <span className="flex items-center gap-1.5 whitespace-nowrap">
        いま
        <span className="font-code font-medium">
          {formatClock(now.getTime())}
        </span>
      </span>
      <span aria-hidden="true" className="h-0.5 flex-1 rounded-full bg-rec" />
    </span>
  )
}

export function NowLine({
  now,
  columns,
  className,
}: {
  now: Date
  columns?: number
  className?: string
}) {
  if (columns !== undefined) {
    return (
      <tr role="row" data-slot="now-line" className={cn(NOW_FIRST, className)}>
        <td role="cell" colSpan={columns} className="px-2.5 py-2">
          <Line now={now} />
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
      <Line now={now} />
    </div>
  )
}

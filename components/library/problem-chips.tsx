'use client'

import type { LibraryProblem } from '@/lib/library-timeline'
import { cn } from '@/lib/utils'

export function ProblemChips({
  tally,
  value,
  onChange,
  className,
}: {
  tally: readonly { problem: LibraryProblem; label: string; count: number }[]
  value?: LibraryProblem
  onChange: (next: LibraryProblem | undefined) => void
  className?: string
}) {
  if (tally.length === 0) {
    return null
  }

  return (
    <div
      role="group"
      aria-label="問題"
      data-slot="problem-chips"
      className={cn('flex min-w-0 flex-wrap gap-x-2 gap-y-3', className)}
    >
      {tally.map(({ problem, label, count }) => {
        const chosen = problem === value

        return (
          <button
            key={problem}
            type="button"
            aria-pressed={chosen}
            data-problem={problem}
            onClick={() => onChange(chosen ? undefined : problem)}
            className={cn(
              'tap-target inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-[calc(13rem/16)] text-ui font-medium whitespace-nowrap outline-none transition-[background-color,color,transform] duration-[140ms] ease-toy active:scale-[0.98] focus-visible:shadow-ring',
              chosen
                ? 'bg-warn-fill font-semibold text-on-warn'
                : 'bg-warn-soft text-warn-text hover:bg-warn/25',
            )}
          >
            {label}
            <b className="font-code font-semibold tabular-nums">{count}</b>
          </button>
        )
      })}
    </div>
  )
}

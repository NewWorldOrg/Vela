'use client'

import type { ReservationProblem } from '@/lib/reservation-timeline'
import { cn } from '@/lib/utils'

export function ProblemChips({
  tally,
  value,
  onChange,
}: {
  tally: readonly {
    problem: ReservationProblem
    label: string
    count: number
  }[]
  value?: ReservationProblem
  onChange: (next: ReservationProblem | undefined) => void
}) {
  return tally.map(({ problem, label, count }) => {
    const chosen = problem === value

    return (
      <button
        key={problem}
        type="button"
        aria-pressed={chosen}
        data-problem={problem}
        onClick={() => onChange(chosen ? undefined : problem)}
        className={cn(
          'tap-target inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3.5 text-ui font-medium whitespace-nowrap outline-none',
          'transition-[background-color,color] duration-[140ms] ease-toy focus-visible:shadow-ring active:scale-[0.98]',
          chosen
            ? 'bg-warn-fill font-semibold text-on-warn'
            : 'bg-warn-soft text-warn-text hover:bg-warn/25',
        )}
      >
        {label} <b className="font-code font-semibold tabular-nums">{count}</b>{' '}
        件
      </button>
    )
  })
}

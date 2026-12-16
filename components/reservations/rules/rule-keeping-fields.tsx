'use client'

import { useId } from 'react'

import { MARGIN_RANGE, PRIORITY_RANGE } from '@/lib/reservations'
import type {
  RuleEntryField,
  RuleEntryProblem,
  RuleKeepingEntry,
} from '@/lib/rule-entry'
import { cn } from '@/lib/utils'
import { Switch } from '@/components/ui/switch'
import { FieldError, FieldLabel } from '@/components/vela/field'
import { Stepper } from '@/components/reservations/stepper'

const ROW =
  'flex min-h-12 items-center justify-between gap-3 border-t border-hair py-1.5'

export function RuleKeepingFields({
  entry,
  amend,
  problem,
  onSheet,
  className,
}: {
  entry: RuleKeepingEntry
  amend: (part: Partial<RuleKeepingEntry>) => void
  problem?: RuleEntryProblem
  onSheet?: boolean
  className?: string
}) {
  const id = useId()

  return (
    <div data-slot="rule-keeping-fields" className={cn('grid', className)}>
      <RuleNumber
        field="priority"
        id={`${id}-priority`}
        label="優先度"
        value={entry.priority}
        onChange={(priority) => amend({ priority })}
        range={PRIORITY_RANGE}
        step={1}
        problem={problem}
        onSheet={onSheet}
      />
      <RuleNumber
        field="before"
        id={`${id}-margin-before`}
        label="前マージン(秒)"
        value={entry.before}
        onChange={(before) => amend({ before })}
        range={MARGIN_RANGE}
        step={10}
        problem={problem}
        onSheet={onSheet}
      />
      <RuleNumber
        field="after"
        id={`${id}-margin-after`}
        label="後マージン(秒)"
        value={entry.after}
        onChange={(after) => amend({ after })}
        range={MARGIN_RANGE}
        step={10}
        problem={problem}
        onSheet={onSheet}
      />
      <div className={ROW}>
        <FieldLabel htmlFor={`${id}-encode`} className="text-ui font-semibold">
          自動エンコード
        </FieldLabel>
        <Switch
          id={`${id}-encode`}
          checked={entry.encodeWhenRecorded}
          onCheckedChange={(next) => amend({ encodeWhenRecorded: next })}
        />
      </div>
      <div className={ROW}>
        <FieldLabel htmlFor={`${id}-enabled`} className="text-ui font-semibold">
          有効
        </FieldLabel>
        <Switch
          id={`${id}-enabled`}
          checked={entry.enabled}
          onCheckedChange={(next) => amend({ enabled: next })}
        />
      </div>
    </div>
  )
}

function RuleNumber({
  field,
  id,
  label,
  value,
  onChange,
  range,
  step,
  problem,
  onSheet,
}: {
  field: RuleEntryField
  id: string
  label: string
  value: string
  onChange: (next: string) => void
  range: { least: number; most: number }
  step: number
  problem?: RuleEntryProblem
  onSheet?: boolean
}) {
  const wrong = problem?.field === field

  return (
    <div className="border-t border-hair first:border-t-0">
      <div className={cn(ROW, 'border-t-0')}>
        <FieldLabel htmlFor={id} className="text-ui font-semibold">
          {label}
        </FieldLabel>
        <Stepper
          id={id}
          value={value}
          onChange={onChange}
          range={range}
          step={step}
          invalid={wrong}
          describedBy={wrong ? `${id}-error` : undefined}
          className={onSheet ? undefined : 'bg-bg'}
        />
      </div>
      <span aria-live="polite" className="block has-[*]:pb-2">
        {wrong && <FieldError id={`${id}-error`}>{problem.text}</FieldError>}
      </span>
    </div>
  )
}

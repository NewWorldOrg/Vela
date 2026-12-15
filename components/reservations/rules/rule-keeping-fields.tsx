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
import {
  Field,
  FieldError,
  FieldLabel,
  RequiredMark,
} from '@/components/vela/field'
import { Stepper } from '@/components/reservations/stepper'
import { RuleLabel } from '@/components/reservations/rules/rule-label'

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
    <div
      className={cn(
        'flex flex-wrap items-start gap-x-[calc(22rem/16)] gap-y-4',
        className,
      )}
    >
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
      <div className="flex h-9 items-center gap-2.5 self-end">
        <Switch
          id={`${id}-encode`}
          checked={entry.encodeWhenRecorded}
          onCheckedChange={(next) => amend({ encodeWhenRecorded: next })}
        />
        <FieldLabel htmlFor={`${id}-encode`} className="text-ui font-semibold">
          自動エンコード
        </FieldLabel>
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
    <Field className="gap-2">
      <RuleLabel htmlFor={id}>
        {label}
        <RequiredMark />
      </RuleLabel>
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
      <span aria-live="polite" className="-mt-2 has-[*]:mt-0">
        {wrong && <FieldError id={`${id}-error`}>{problem.text}</FieldError>}
      </span>
    </Field>
  )
}

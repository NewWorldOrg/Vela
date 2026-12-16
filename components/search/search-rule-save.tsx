'use client'

import { useId } from 'react'

import type { RuleKeeping } from '@/hooks/useRuleKeeping'
import { NOTHING_NARROWS } from '@/lib/rule-entry'
import type { RuleEntryProblem, RuleKeepingEntry } from '@/lib/rule-entry'
import { cn } from '@/lib/utils'
import type { Rule } from '@/repository/rules'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import {
  Field,
  FieldError,
  FieldLabel,
  RequiredMark,
} from '@/components/vela/field'
import { TrashIcon } from '@/components/vela/icons'
import { InlineAlert } from '@/components/vela/inline-alert'
import { RuleLabel } from '@/components/reservations/rules/rule-label'
import { RuleKeepingFields } from '@/components/reservations/rules/rule-keeping-fields'
import { ON_THE_PANEL } from '@/components/reservations/rules/rule-terms-fields'

const PINNED_TO_THE_FOOT =
  'sticky bottom-0 z-[1] -mx-5 -mb-5 mt-5 rounded-b-xl border-t border-hair bg-surface px-5 pt-4 pb-5'

export function SearchRuleSave({
  rule,
  keep,
  amend,
  problem,
  narrowing,
  matched,
  keeping,
  onSheet,
  actionsApart = false,
  className,
}: {
  rule?: Rule
  keep: RuleKeepingEntry
  amend: (part: Partial<RuleKeepingEntry>) => void
  problem?: RuleEntryProblem
  narrowing: boolean
  matched: number
  keeping: RuleKeeping
  onSheet?: boolean
  actionsApart?: boolean
  className?: string
}) {
  const id = useId()
  const wrongName = problem?.field === 'name'

  return (
    <div data-slot="search-rule-save" className={cn('grid gap-4', className)}>
      <Field>
        <RuleLabel htmlFor={`${id}-name`}>
          ルール名
          <RequiredMark />
        </RuleLabel>
        <Input
          id={`${id}-name`}
          value={keep.name}
          aria-invalid={wrongName || undefined}
          aria-describedby={wrongName ? `${id}-name-error` : undefined}
          onChange={(event) => amend({ name: event.target.value })}
          className={onSheet ? undefined : ON_THE_PANEL}
        />
        <span aria-live="polite">
          {wrongName && (
            <FieldError id={`${id}-name-error`}>{problem.text}</FieldError>
          )}
        </span>
      </Field>
      <RuleKeepingFields
        entry={keep}
        amend={amend}
        problem={problem}
        onSheet={onSheet}
      />
      <span className="flex items-center gap-2.5">
        <Switch
          id={`${id}-enabled`}
          checked={keep.enabled}
          onCheckedChange={(next) => amend({ enabled: next })}
        />
        <FieldLabel htmlFor={`${id}-enabled`} className="text-ui font-semibold">
          有効
        </FieldLabel>
      </span>
      {!actionsApart && (
        <RuleSaveActions
          rule={rule}
          narrowing={narrowing}
          matched={matched}
          keeping={keeping}
        />
      )}
    </div>
  )
}

export function RuleSaveActions({
  rule,
  narrowing,
  matched,
  keeping,
  pinned = false,
}: {
  rule?: Rule
  narrowing: boolean
  matched: number
  keeping: RuleKeeping
  pinned?: boolean
}) {
  const id = useId()

  return (
    <div
      data-slot="rule-save-actions"
      data-pinned={pinned ? 'foot' : undefined}
      className={cn('grid gap-4', pinned && PINNED_TO_THE_FOOT)}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        {rule ? (
          <>
            <Button
              disabled={keeping.pending || !narrowing}
              aria-describedby={narrowing ? undefined : `${id}-why`}
              onClick={keeping.weigh}
            >
              更新
            </Button>
            <Button
              variant="danger"
              disabled={keeping.pending}
              onClick={keeping.retire}
            >
              <TrashIcon />
              削除
            </Button>
          </>
        ) : (
          <Button
            disabled={keeping.pending || !narrowing}
            aria-describedby={narrowing ? undefined : `${id}-why`}
            onClick={keeping.weigh}
          >
            {matched} 件を録るルールを保存
          </Button>
        )}
      </div>
      {!narrowing && (
        <p id={`${id}-why`} className="text-sub text-ink-2">
          {NOTHING_NARROWS}
        </p>
      )}
      <span aria-live="polite" className="empty:hidden">
        {keeping.refusal && (
          <InlineAlert tone="warn">{keeping.refusal}</InlineAlert>
        )}
      </span>
    </div>
  )
}

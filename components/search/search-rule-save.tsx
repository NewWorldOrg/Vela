'use client'

import { useId } from 'react'

import type { RuleKeeping } from '@/hooks/useRuleKeeping'
import { NOTHING_NARROWS } from '@/lib/rule-entry'
import type { RuleEntryProblem, RuleKeepingEntry } from '@/lib/rule-entry'
import { cn } from '@/lib/utils'
import type { Rule } from '@/repository/rules'
import { Button } from '@/components/ui/button'
import { TrashIcon } from '@/components/vela/icons'
import { InlineAlert } from '@/components/vela/inline-alert'
import { WAITING_LABEL } from '@/components/vela/waiting-rows'
import { WaitingWord } from '@/components/vela/waiting-word'
import { RuleNameField } from '@/components/reservations/rules/rule-name-field'
import { RuleKeepingFields } from '@/components/reservations/rules/rule-keeping-fields'
import { Sentences } from '@/components/vela/sentences'

const PINNED_TO_THE_FOOT =
  'sticky bottom-0 z-[1] -mx-5 -mb-5 mt-5 rounded-b-xl border-t border-hair bg-surface px-5 pt-4 pb-5'

export interface RuleWeighing {
  still: boolean
  unread?: string
}

export function SearchRuleSave({
  rule,
  keep,
  keyword,
  amend,
  problem,
  narrowing,
  matched,
  weighing,
  keeping,
  onSheet,
  actionsApart = false,
  className,
}: {
  rule?: Rule
  keep: RuleKeepingEntry
  keyword: string
  amend: (part: Partial<RuleKeepingEntry>) => void
  problem?: RuleEntryProblem
  narrowing: boolean
  matched: number
  weighing: RuleWeighing
  keeping: RuleKeeping
  onSheet?: boolean
  actionsApart?: boolean
  className?: string
}) {
  return (
    <div data-slot="search-rule-save" className={cn('grid gap-4', className)}>
      <RuleNameField
        name={keep.name}
        keyword={keyword}
        onName={(name) => amend({ name })}
        problem={problem}
        onSheet={onSheet}
      />
      <RuleKeepingFields
        entry={keep}
        amend={amend}
        problem={problem}
        onSheet={onSheet}
      />
      {!actionsApart && (
        <RuleSaveActions
          rule={rule}
          narrowing={narrowing}
          matched={matched}
          weighing={weighing}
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
  weighing,
  keeping,
  pinned = false,
}: {
  rule?: Rule
  narrowing: boolean
  matched: number
  weighing: RuleWeighing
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
              disabled={keeping.pending || !narrowing || weighing.still}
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
            data-slot="rule-save"
            disabled={keeping.pending || !narrowing || weighing.still}
            aria-describedby={narrowing ? undefined : `${id}-why`}
            onClick={keeping.weigh}
          >
            {weighing.still ? (
              <>
                <WaitingWord className="w-[2ch]" />
                <span className="sr-only">{WAITING_LABEL}</span>
              </>
            ) : (
              matched
            )}{' '}
            件を録るルールを保存
          </Button>
        )}
      </div>
      {!narrowing && (
        <p id={`${id}-why`} className="text-sub text-ink-2">
          <Sentences>{NOTHING_NARROWS}</Sentences>
        </p>
      )}
      <span aria-live="polite" className="empty:hidden">
        {keeping.refusal && (
          <InlineAlert tone="warn">{keeping.refusal}</InlineAlert>
        )}
        {weighing.unread && !weighing.still && (
          <InlineAlert tone="warn">{weighing.unread}</InlineAlert>
        )}
      </span>
    </div>
  )
}

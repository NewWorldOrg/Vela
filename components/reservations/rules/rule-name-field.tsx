'use client'

import { useId } from 'react'
import type { KeyboardEvent } from 'react'

import { suggestedRuleName } from '@/lib/rule-entry'
import type { RuleEntryProblem } from '@/lib/rule-entry'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Field, FieldError, RequiredMark } from '@/components/vela/field'
import { RuleLabel } from '@/components/reservations/rules/rule-label'
import { ON_THE_PANEL } from '@/components/reservations/rules/rule-terms-fields'

export function RuleNameField({
  name,
  keyword,
  onName,
  problem,
  onSheet = false,
}: {
  name: string
  keyword: string
  onName: (name: string) => void
  problem?: RuleEntryProblem
  onSheet?: boolean
}) {
  const id = useId()
  const wrong = problem?.field === 'name'
  const suggested = name === '' ? suggestedRuleName(keyword) : ''
  const said = [
    wrong ? `${id}-error` : '',
    suggested ? `${id}-suggested` : '',
  ].filter((one) => one !== '')

  const takeOnTab = (event: KeyboardEvent<HTMLInputElement>): void => {
    const plainTab =
      event.key === 'Tab' &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey

    if (!plainTab || !suggested || event.nativeEvent.isComposing) {
      return
    }

    event.preventDefault()
    onName(suggested)
  }

  return (
    <Field>
      <RuleLabel htmlFor={`${id}-name`}>
        ルール名
        <RequiredMark />
      </RuleLabel>
      <div className="group/name relative">
        <Input
          id={`${id}-name`}
          value={name}
          placeholder={suggested || undefined}
          aria-invalid={wrong || undefined}
          aria-describedby={said.length > 0 ? said.join(' ') : undefined}
          onKeyDown={takeOnTab}
          onChange={(event) => onName(event.target.value)}
          className={cn(
            !onSheet && ON_THE_PANEL,
            suggested && 'text-ellipsis mouse:pr-14',
          )}
        />
        {suggested && (
          <>
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded-sm bg-surface-2 px-2 py-0.5 font-sans text-note font-semibold text-ink-2 mouse:group-focus-within/name:block"
            >
              Tab
            </kbd>
            <span id={`${id}-suggested`} className="sr-only">
              Tab で「{suggested}」を入れる
            </span>
          </>
        )}
      </div>
      <span aria-live="polite">
        {wrong && <FieldError id={`${id}-error`}>{problem.text}</FieldError>}
      </span>
    </Field>
  )
}

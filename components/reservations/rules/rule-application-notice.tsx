import type { ReactNode } from 'react'

import { signedOut } from '@/lib/signed-out'
import { ruleApplicationFellShort, ruleApplicationPartsOf } from '@/lib/rules'
import { cn } from '@/lib/utils'
import type { RuleApplication, RuleWrite } from '@/repository/rules'
import { SuccessIcon, WarningIcon } from '@/components/vela/icons'
import { Count } from '@/components/reservations/rules/count'
import { Excluded } from '@/components/reservations/rules/excluded'

export const NOTHING_TO_APPLY = '有効なルールがないため、適用できません。'

export function RuleApplicationNotice({
  outcome,
}: {
  outcome: RuleWrite<RuleApplication>
}) {
  if (outcome.state !== 'ok') {
    return (
      <AppliedLine fellShort>
        {outcome.state === 'unauthenticated'
          ? signedOut('適用')
          : outcome.message}
      </AppliedLine>
    )
  }

  return (
    <AppliedLine fellShort={ruleApplicationFellShort(outcome.data)}>
      <span className="block">
        ルールを適用しました(
        {ruleApplicationPartsOf(outcome.data).map((part, at) => (
          <span key={part.label}>
            {at > 0 && '、'}
            {part.label} <Count value={part.count} /> 件
          </span>
        ))}
        )。
      </span>
      <Excluded
        excluded={{ shadows: 0, moved: outcome.data.excludedAsMoved }}
        as="span"
      />
    </AppliedLine>
  )
}

function AppliedLine({
  fellShort,
  children,
}: {
  fellShort: boolean
  children: ReactNode
}) {
  const Icon = fellShort ? WarningIcon : SuccessIcon

  return (
    <div
      data-slot="rule-application"
      className={cn(
        'mt-4 flex items-start gap-2 rounded-lg px-4 py-3 text-sub leading-[1.7]',
        fellShort ? 'bg-warn-soft text-warn-text' : 'bg-surface text-ink',
      )}
    >
      <Icon className="mt-[calc(3rem/16)] size-[calc(15rem/16)] shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

import type { ReactNode } from 'react'

import { signedOut } from '@/lib/signed-out'
import { ruleApplicationFellShort, ruleApplicationPartsOf } from '@/lib/rules'
import { cn } from '@/lib/utils'
import type { RuleApplication, RuleWrite } from '@/repository/rules'
import { SuccessIcon, WarningIcon } from '@/components/vela/icons'
import { Count } from '@/components/reservations/rules/count'
import { Excluded } from '@/components/reservations/rules/excluded'
import { Sentences } from '@/components/vela/sentences'

export const NOTHING_TO_APPLY = '有効なルールがないため、適用できません。'

export function RuleApplicationNotice({
  outcome,
}: {
  outcome: RuleWrite<RuleApplication>
}) {
  if (outcome.state !== 'ok') {
    return (
      <AppliedLine fellShort>
        <Sentences>
          {outcome.state === 'unauthenticated'
            ? signedOut('適用')
            : outcome.message}
        </Sentences>
      </AppliedLine>
    )
  }

  return (
    <AppliedLine fellShort={ruleApplicationFellShort(outcome.data)}>
      <span className="block">
        <Sentences>
          ルールを適用しました(
          {ruleApplicationPartsOf(outcome.data).flatMap((part, at) => [
            `${at > 0 ? '、' : ''}${part.label} `,
            <Count key={part.label} value={part.count} />,
            ' 件',
          ])}
          )。
        </Sentences>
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

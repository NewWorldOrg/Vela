'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'

import { cn } from '@/lib/utils'
import { ruleConditionParts, ruleSearchHref } from '@/lib/rules'
import type { GuideChannel } from '@/repository/programs'
import type { Rule, RuleApplication, RuleWrite } from '@/repository/rules'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { RebuildIcon } from '@/components/vela/icons'
import { InFull } from '@/components/vela/in-full'
import {
  NOTHING_TO_APPLY,
  RuleApplicationNotice,
} from '@/components/reservations/rules/rule-application-notice'
import { marked } from '@/components/search/hit-parts'
import {
  COVERS,
  DIVIDED,
  Listed,
  ROW,
  SearchSection,
  TITLE,
} from '@/components/search/search-sections'

export function RulesSection({
  rules,
  words,
  channels,
  onApply,
  alone,
}: {
  rules: readonly Rule[]
  words: readonly string[]
  channels: readonly GuideChannel[]
  onApply?: (id: string) => Promise<RuleWrite<RuleApplication>>
  alone?: boolean
}) {
  const [applied, setApplied] = useState<RuleWrite<RuleApplication>>()
  const [applying, startApplying] = useTransition()
  const anEnabledRule = rules.find((rule) => rule.enabled)
  const channelNameOf = (id: string): string =>
    channels.find((channel) => channel.id === id)?.name || id
  const conditionsOf = (rule: Rule): string =>
    ruleConditionParts(rule.terms, channelNameOf).join(' · ')
  const wholeOf = (rule: Rule): string => `${rule.name}\n${conditionsOf(rule)}`

  const apply = () => {
    if (!onApply || !anEnabledRule) {
      return
    }

    setApplied(undefined)
    startApplying(async () => setApplied(await onApply(anEnabledRule.id)))
  }

  return (
    <SearchSection
      name="rules"
      title="ルール"
      count={rules.length}
      alone={alone}
      above={
        onApply && (
          <div className="mx-2.5 mt-3">
            <Button
              variant="tone"
              size="sm"
              disabled={applying || !anEnabledRule}
              title={anEnabledRule ? undefined : NOTHING_TO_APPLY}
              onClick={apply}
            >
              <RebuildIcon />
              ルールを即時適用
            </Button>
            <div aria-live="polite">
              {applied && <RuleApplicationNotice outcome={applied} />}
            </div>
          </div>
        )
      }
    >
      {(all) => (
        <Listed
          items={rules}
          all={all}
          row={(rule) => (
            <li key={rule.id} data-rule={rule.id} className={DIVIDED}>
              <div className={ROW}>
                <span className="min-w-0 flex-1">
                  <InFull says={wholeOf(rule)} asWritten alreadyFocusable>
                    <Link
                      href={ruleSearchHref(rule.id)}
                      data-as-written
                      className={cn(TITLE, COVERS, 'no-underline')}
                    >
                      {marked(rule.name, words)}
                    </Link>
                  </InFull>
                  <span className="mt-0.5 block truncate text-sub text-ink-2">
                    {conditionsOf(rule)}
                  </span>
                </span>
                {!rule.enabled && <Badge variant="mute">無効</Badge>}
              </div>
            </li>
          )}
        />
      )}
    </SearchSection>
  )
}

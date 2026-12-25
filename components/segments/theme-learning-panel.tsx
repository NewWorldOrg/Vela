'use client'

import { useId, useOptimistic, useState, useTransition } from 'react'

import {
  learnedOf,
  pausedOf,
  showsTheUnsure,
  skipThresholdFor,
  skipThresholdRefusalOf,
  themesInUse,
  type Theme,
} from '@/lib/segment-detection'
import { THEME_LEARNING_SLOT } from '@/lib/segments-wording'
import type { LearnedTheme, ThemeLearning } from '@/repository/segment-status'
import type { SkipThresholdWrite } from '@/repository/segments'
import { StateSay } from '@/components/recordings/state-say'
import {
  VALUE_FACE,
  ValueRow,
  ValueRows,
} from '@/components/segments/value-rows'
import { Switch } from '@/components/ui/switch'
import { InlineAlert } from '@/components/vela/inline-alert'
import { RowTip } from '@/components/vela/row-tip'
import { Phrases } from '@/components/vela/sentences'
import { SettingsGroup } from '@/components/vela/settings-group'

export type SettleSkipThreshold = (
  threshold: number,
) => Promise<SkipThresholdWrite>

export function ThemeLearningPanel({
  learning,
  skipThreshold,
  onSettleSkipThreshold,
}: {
  learning: ThemeLearning
  skipThreshold: number
  onSettleSkipThreshold: SettleSkipThreshold
}) {
  const [theUnsure, showAsIf] = useOptimistic(showsTheUnsure(skipThreshold))
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()
  const inUse = themesInUse(learning)

  const turn = (next: boolean) => {
    if (pending) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      showAsIf(next)

      const result = await onSettleSkipThreshold(skipThresholdFor(next))

      if (result.state !== 'ok') {
        setRefusal(skipThresholdRefusalOf(result.state))
      }
    })
  }

  return (
    <div aria-busy={pending}>
      <SettingsGroup data-slot={THEME_LEARNING_SLOT} className={VALUE_FACE}>
        <ValueRows>
          <LearnedRow theme="OP" learned={learning.opening} />
          <LearnedRow theme="ED" learned={learning.ending} />
          {inUse && (
            <UnsureRow
              themes={inUse}
              checked={theUnsure}
              pending={pending}
              onTurn={turn}
            />
          )}
        </ValueRows>
      </SettingsGroup>

      <span aria-live="polite">
        {refusal && (
          <InlineAlert tone="warn" className="mt-3">
            {refusal}
          </InlineAlert>
        )}
      </span>
    </div>
  )
}

function LearnedRow({
  theme,
  learned,
}: {
  theme: Theme
  learned: LearnedTheme
}) {
  const inUse = learned.use === 'inUse'

  return (
    <ValueRow name={theme} beneath={pausedOf(learned)}>
      <StateSay tone={inUse ? 'ok' : 'info'} bold={inUse} className="flex">
        {learnedOf(learned)}
      </StateSay>
    </ValueRow>
  )
}

function UnsureRow({
  themes,
  checked,
  pending,
  onTurn,
}: {
  themes: string
  checked: boolean
  pending: boolean
  onTurn: (next: boolean) => void
}) {
  const id = useId()
  const name = `${themes} かどうか不確かな所にもボタンを出す`

  return (
    <ValueRow
      name={
        <span className="block text-balance">
          <label htmlFor={id}>
            <Phrases>{name}</Phrases>
          </label>
          <span className="ml-1.5 inline-flex align-middle">
            <RowTip name={name} side="bottom">
              {`オンにすると、${themes} を飛ばせるアニメが増えます。間違った所にボタンが出ることも増えます。`}
            </RowTip>
          </span>
        </span>
      }
    >
      <Switch
        id={id}
        checked={checked}
        aria-disabled={pending}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-45"
        onCheckedChange={onTurn}
      />
    </ValueRow>
  )
}

'use client'

import { useState } from 'react'

import type { RuleKeepingActions } from '@/hooks/useRuleKeeping'
import type { Noticing } from '@/lib/notifications'
import type { Rule, RulePreview } from '@/repository/rules'
import type { SearchResult } from '@/repository/search'
import { searchTermsQueryOf } from '@/repository/search-options'
import type { ReservationWrite } from '@/repository/reservations'
import { SearchScreen } from '@/components/search/search-screen'

export interface Reserving {
  onReserve?: (programmeId: string) => Promise<ReservationWrite>
  onCancel?: (id: string) => Promise<ReservationWrite>
  onRestore?: (id: string) => Promise<ReservationWrite>
  noticing?: Noticing
}

export interface RuleSaving {
  rule?: Rule
  preview?: RulePreview
  shadows?: readonly string[]
  actions: RuleKeepingActions
}

interface Shown {
  key: string
  turn: number
  asked: readonly string[]
}

export function SearchView({
  result,
  saving,
  ...reserving
}: Reserving & { result: SearchResult; saving?: RuleSaving }) {
  const key = searchTermsQueryOf(result.condition)
  const [shown, setShown] = useState<Shown>({ key, turn: 0, asked: [] })

  if (shown.key !== key) {
    const ours = shown.asked.includes(key)

    setShown({
      key,
      turn: ours ? shown.turn : shown.turn + 1,
      asked: ours ? shown.asked : [],
    })
  }

  return (
    <SearchScreen
      key={`${shown.turn}:${saving?.rule?.id ?? ''}`}
      result={result}
      saving={saving}
      onAsk={(asked) =>
        setShown((previous) => ({
          ...previous,
          asked: [...previous.asked, asked],
        }))
      }
      {...reserving}
    />
  )
}

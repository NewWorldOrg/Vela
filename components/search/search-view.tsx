'use client'

import { useState } from 'react'

import type { RuleKeepingActions } from '@/hooks/useRuleKeeping'
import type { Noticing } from '@/lib/notifications'
import {
  readSearchPreviewFromHere,
  type ReadSearchPreview,
  type SearchWeighing,
} from '@/lib/search-preview'
import type { Rule, RuleApplication, RuleWrite } from '@/repository/rules'
import type { Recording, RecordingStopped } from '@/repository/recordings'
import type { SearchResult } from '@/repository/search'
import { searchTermsQueryOf } from '@/repository/search-options'
import type { Reservation, ReservationWrite } from '@/repository/reservations'
import { SearchScreen } from '@/components/search/search-screen'

export interface Reserving {
  onReserve?: (programmeId: string) => Promise<ReservationWrite>
  onCancel?: (id: string) => Promise<ReservationWrite>
  onRestore?: (id: string) => Promise<ReservationWrite>
  onStop?: (id: string) => Promise<RecordingStopped>
  noticing?: Noticing
}

export interface SearchBesides {
  reservations: Reservation[]
  recordings: Recording[]
  rules: Rule[]
  onApply?: (id: string) => Promise<RuleWrite<RuleApplication>>
}

export interface RuleSaving {
  rule?: Rule
  weighing?: SearchWeighing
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
  refusal,
  besides,
  onReadPreview = readSearchPreviewFromHere,
  ...reserving
}: Reserving & {
  result: SearchResult
  saving?: RuleSaving
  refusal?: string
  besides?: SearchBesides
  onReadPreview?: ReadSearchPreview
}) {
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
      refusal={refusal}
      besides={besides}
      onReadPreview={onReadPreview}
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

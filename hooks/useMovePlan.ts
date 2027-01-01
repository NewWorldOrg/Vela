'use client'

import { useState, useTransition } from 'react'

import {
  MOVE,
  notMovedBecause,
  storageWriteRefusalOf,
  targetsOf,
} from '@/lib/storage'
import type { MovePlanned, MoveTarget } from '@/repository/storage'

export interface MovePlanning<Asked> {
  asked?: Asked
  targets?: MoveTarget[]
  pending: boolean
  ask: (asked: Asked) => void
  close: () => void
}

export function useMovePlan<Asked>(
  onPlan: ((asked: Asked) => Promise<MovePlanned>) | undefined,
  onRefused: (refusal: string) => void,
): MovePlanning<Asked> {
  const [planned, setPlanned] = useState<{
    asked: Asked
    targets: MoveTarget[]
  }>()
  const [pending, startTransition] = useTransition()

  const ask = (asked: Asked) => {
    if (pending || onPlan === undefined) {
      return
    }

    startTransition(async () => {
      const answer = await onPlan(asked)

      if (answer.state !== 'ok') {
        onRefused(storageWriteRefusalOf(answer, MOVE))

        return
      }

      const targets = targetsOf(answer.plan)

      if (targets.length === 0) {
        onRefused(notMovedBecause(answer.plan))

        return
      }

      setPlanned({ asked, targets })
    })
  }

  return { ...planned, pending, ask, close: () => setPlanned(undefined) }
}

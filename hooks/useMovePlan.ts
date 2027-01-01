'use client'

import { useState, useTransition } from 'react'

import {
  MOVE,
  NO_DESTINATION,
  storageWriteRefusalOf,
  targetsOf,
} from '@/lib/storage'
import type { MovePlanned, MoveTarget } from '@/repository/storage'

export interface MovePlanning<Asked> {
  targets?: MoveTarget[]
  refusal?: string
  pending: boolean
  ask: (asked: Asked) => void
  close: () => void
}

export function useMovePlan<Asked>(
  onPlan: (asked: Asked) => Promise<MovePlanned>,
): MovePlanning<Asked> {
  const [targets, setTargets] = useState<MoveTarget[]>()
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()

  const close = () => {
    setTargets(undefined)
    setRefusal(undefined)
  }

  const ask = (asked: Asked) => {
    if (pending) {
      return
    }

    close()

    startTransition(async () => {
      const answer = await onPlan(asked)

      if (answer.state !== 'ok') {
        setRefusal(storageWriteRefusalOf(answer, MOVE))

        return
      }

      const found = targetsOf(answer.plan)

      if (found.length === 0) {
        setRefusal(NO_DESTINATION)

        return
      }

      setTargets(found)
    })
  }

  return { targets, refusal, pending, ask, close }
}

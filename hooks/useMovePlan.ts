'use client'

import { useState, useTransition } from 'react'

import {
  MOVE,
  notMovedBecause,
  storageWriteRefusalOf,
  targetsOf,
} from '@/lib/storage'
import type {
  MovePlanned,
  MoveStarted,
  MoveTarget,
  RecordingDisk,
} from '@/repository/storage'

export interface WaysToMove<Asked> {
  onPlan: (asked: Asked) => Promise<MovePlanned>
  onMove: (asked: Asked, to: string) => Promise<MoveStarted>
}

export interface OpenPlan<Asked> {
  asked: Asked
  targets: MoveTarget[]
  onMove: (to: string) => Promise<MoveStarted>
}

export interface MovePlanning<Asked> {
  open?: OpenPlan<Asked>
  pending: boolean
  ask: (asked: Asked) => void
  close: () => void
}

export function useMovePlan<Asked>(
  ways: WaysToMove<Asked> | undefined,
  disks: readonly RecordingDisk[] | undefined,
  onRefused: (refusal: string) => void,
): MovePlanning<Asked> {
  const [open, setOpen] = useState<OpenPlan<Asked>>()
  const [pending, startTransition] = useTransition()

  const ask = (asked: Asked) => {
    if (pending || ways === undefined) {
      return
    }

    startTransition(async () => {
      const answer = await ways.onPlan(asked)

      if (answer.state !== 'ok') {
        onRefused(storageWriteRefusalOf(answer, MOVE))

        return
      }

      const targets = targetsOf(answer.plan, disks)

      if (targets.length === 0) {
        onRefused(notMovedBecause(answer.plan))

        return
      }

      setOpen({ asked, targets, onMove: (to) => ways.onMove(asked, to) })
    })
  }

  return { open, pending, ask, close: () => setOpen(undefined) }
}

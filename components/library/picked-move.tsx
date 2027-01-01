'use client'

import { useRouter } from 'next/navigation'
import type { ReactNode } from 'react'

import {
  MOST_MOVED_AT_ONCE,
  MOVE,
  STORAGE_HREF,
  TOO_MANY_TO_MOVE,
  WATCH_THE_MOVE,
  diskSaid,
  moveStartedSaid,
  notMovableBecause,
  sortsByDisk,
  type Placed,
  type RecordingMoves,
} from '@/lib/storage'
import type { Recording } from '@/repository/recordings'
import type { MoveStarted, RecordingDisk } from '@/repository/storage'
import { useMovePlan, type OpenPlan } from '@/hooks/useMovePlan'
import { RelayIcon } from '@/components/vela/icons'
import { useToast } from '@/components/vela/toasts'
import type { PickedAction } from '@/components/library/picked-actions'
import { MoveDialog } from '@/components/storage/move-dialog'

export interface PickedMove {
  offered: boolean
  reason?: string
  enabled: boolean
  pending: boolean
  ask: () => void
  dialog: ReactNode
}

function placed(recordings: readonly Recording[]): Placed[] {
  return recordings.map(({ disk, sizeBytes }) => ({ disk, bytes: sizeBytes }))
}

function idsOf(recordings: readonly Recording[]): string[] {
  return recordings.map(({ id }) => id)
}

function whyNot(
  chosen: readonly Recording[],
  disks: readonly RecordingDisk[],
): string | undefined {
  return notMovableBecause(
    chosen.map(({ disk, outcome }) => ({
      disk,
      recording: outcome === 'recording',
    })),
    disks,
  )
}

export function usePickedMove(
  chosen: Recording[],
  disks: readonly RecordingDisk[] | undefined,
  moves: RecordingMoves | undefined,
  onDone: () => void,
): PickedMove {
  const say = useToast()
  const router = useRouter()
  const plan = useMovePlan(
    moves && {
      onPlan: (asked: Recording[]) => moves.onPlan(idsOf(asked)),
      onMove: (asked: Recording[], to: string) =>
        moves.onMove(idsOf(asked.filter(({ disk }) => disk !== to)), to),
    },
    disks,
    (refusal) => say({ text: refusal }),
  )
  const offered = sortsByDisk(disks) && moves !== undefined

  const ask = (): void => {
    if (chosen.length > MOST_MOVED_AT_ONCE) {
      say({ text: TOO_MANY_TO_MOVE })

      return
    }

    plan.ask(chosen)
  }

  const move = async (
    { onMove, targets }: OpenPlan<Recording[]>,
    to: string,
  ): Promise<MoveStarted> => {
    const result = await onMove(to)

    if (result.state === 'ok' && result.recordings > 0) {
      const label = targets.find(({ name }) => name === to)?.label

      say({
        text: moveStartedSaid(result.recordings, label ?? diskSaid(to, disks)),
        action: {
          label: WATCH_THE_MOVE,
          onPress: () => router.push(STORAGE_HREF),
        },
      })
      onDone()
    }

    return result
  }

  const { open } = plan

  return {
    offered,
    reason: offered ? whyNot(chosen, disks) : undefined,
    enabled: offered && chosen.length > 0,
    pending: plan.pending,
    ask,
    dialog: open && (
      <MoveDialog
        subject={{ chosen: placed(open.asked) }}
        targets={open.targets}
        open
        onOpenChange={plan.close}
        onMove={(to) => move(open, to)}
      />
    ),
  }
}

export function moveAction(move: PickedMove): PickedAction {
  return {
    label: MOVE,
    icon: <RelayIcon />,
    variant: 'process',
    pending: move.pending,
    enabled: move.enabled,
    reason: move.reason,
    onPress: move.ask,
  }
}

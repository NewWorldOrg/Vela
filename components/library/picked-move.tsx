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
  movesChosen,
  sortsByDisk,
  type Placed,
  type RecordingMoves,
} from '@/lib/storage'
import type { Recording } from '@/repository/recordings'
import type { MoveStarted, RecordingDisk } from '@/repository/storage'
import { useMovePlan } from '@/hooks/useMovePlan'
import { RelayIcon } from '@/components/vela/icons'
import { useToast } from '@/components/vela/toasts'
import type { PickedAction } from '@/components/library/picked-actions'
import { MoveDialog } from '@/components/storage/move-dialog'

export interface PickedMove {
  offered: boolean
  movable: boolean
  pending: boolean
  ask: () => void
  dialog: ReactNode
}

const NOT_OFFERED: PickedMove = {
  offered: false,
  movable: false,
  pending: false,
  ask: () => {},
  dialog: null,
}

function placed(recordings: readonly Recording[]): Placed[] {
  return recordings.map(({ disk, sizeBytes }) => ({ disk, bytes: sizeBytes }))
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
    moves && ((asked: Recording[]) => moves.onPlan(asked.map((one) => one.id))),
    (refusal) => say({ text: refusal }),
  )

  if (!sortsByDisk(disks) || moves === undefined) {
    return NOT_OFFERED
  }

  const going = plan.asked ?? []
  const movable =
    chosen.every((one) => one.outcome !== 'recording') &&
    movesChosen(placed(chosen), disks)

  const ask = (): void => {
    if (chosen.length > MOST_MOVED_AT_ONCE) {
      say({ text: TOO_MANY_TO_MOVE })

      return
    }

    plan.ask(chosen)
  }

  const move = async (to: string): Promise<MoveStarted> => {
    const result = await moves.onMove(
      going.filter((one) => one.disk !== to).map((one) => one.id),
      to,
    )

    if (result.state === 'ok') {
      say({
        text: moveStartedSaid(result.recordings, diskSaid(to, disks)),
        action: {
          label: WATCH_THE_MOVE,
          onPress: () => router.push(STORAGE_HREF),
        },
      })
      onDone()
    }

    return result
  }

  return {
    offered: true,
    movable,
    pending: plan.pending,
    ask,
    dialog: plan.targets && (
      <MoveDialog
        subject={{ chosen: placed(going) }}
        targets={plan.targets}
        open
        onOpenChange={plan.close}
        onMove={move}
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
    enabled: move.movable,
    onPress: move.ask,
  }
}

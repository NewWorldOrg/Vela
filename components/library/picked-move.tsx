'use client'

import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'

import {
  MOVE,
  STORAGE_HREF,
  WATCH_THE_MOVE,
  destinationsOf,
  moveStartedSaid,
  movesChosen,
  onlyDiskOf,
  sortsByDisk,
  targetsAmong,
  type Placed,
} from '@/lib/storage'
import type { Recording } from '@/repository/recordings'
import type { LibraryPlaces, StorageWrite } from '@/repository/storage'
import { RelayIcon } from '@/components/vela/icons'
import { useToast } from '@/components/vela/toasts'
import type { PickedAction } from '@/components/library/picked-actions'
import { MoveDialog } from '@/components/storage/move-dialog'

export type MoveRecordings = (
  ids: string[],
  to: string,
) => Promise<StorageWrite>

export interface PickedMove {
  offered: boolean
  movable: boolean
  ask: () => void
  dialog: ReactNode
}

const NOT_OFFERED: PickedMove = {
  offered: false,
  movable: false,
  ask: () => {},
  dialog: null,
}

export function usePickedMove(
  chosen: Recording[],
  places: LibraryPlaces | undefined,
  onMoveAll: MoveRecordings | undefined,
  onDone: () => void,
): PickedMove {
  const [asking, setAsking] = useState(false)
  const say = useToast()
  const router = useRouter()

  if (!sortsByDisk(places) || onMoveAll === undefined) {
    return NOT_OFFERED
  }

  const placed: Placed[] = chosen.map((one) => ({
    disk: places.places[one.id],
    bytes: one.sizeBytes ?? 0,
  }))
  const movable =
    chosen.every((one) => one.outcome !== 'recording') &&
    movesChosen(placed, places.disks)

  const move = async (to: string): Promise<StorageWrite> => {
    const going = chosen.filter((one) => places.places[one.id] !== to)
    const result = await onMoveAll(
      going.map((one) => one.id),
      to,
    )

    if (result.state === 'ok') {
      say({
        text: moveStartedSaid(going.length, to),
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
    ask: () => setAsking(true),
    dialog: asking && movable && (
      <MoveDialog
        subject={{ chosen: placed }}
        targets={targetsAmong(
          { chosen: placed },
          destinationsOf(onlyDiskOf(placed), places.disks),
        )}
        open
        onOpenChange={setAsking}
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
    pending: false,
    enabled: move.movable,
    onPress: move.ask,
  }
}

'use client'

import { useId, useState, type ReactNode } from 'react'

import {
  MOVE_RECORDINGS,
  movesChosen,
  recordingMoveSaid,
  recordingMoveToneOf,
  type RecordingMoves,
} from '@/lib/storage'
import type { RecordingDetail } from '@/repository/recordings'
import type { RecordingDisk } from '@/repository/storage'
import { useMovePlan } from '@/hooks/useMovePlan'
import { Button } from '@/components/ui/button'
import { RelayIcon } from '@/components/vela/icons'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Spinner } from '@/components/vela/spinner'
import { MoveDialog } from '@/components/storage/move-dialog'
import { MoveWords } from '@/components/storage/move-words'

const NOT_DELETED_MEANWHILE = '（終わるまで削除できません）'

export interface RecordingMoveParts {
  moving: boolean
  underWay: boolean
  button: ReactNode
  words: ReactNode
  dialog: ReactNode
}

export function useRecordingMove(
  { id, disk, sizeBytes, outcome, move }: RecordingDetail,
  disks: readonly RecordingDisk[] = [],
  moves: RecordingMoves | undefined,
): RecordingMoveParts {
  const saidId = useId()
  const [refusal, setRefusal] = useState<string>()
  const plan = useMovePlan(moves?.onPlan, setRefusal)
  const tone = move && recordingMoveToneOf(move)
  const moving = tone === 'working'
  const underWay = moving || tone === 'waiting'
  const held = underWay || plan.pending
  const offered =
    moves !== undefined &&
    outcome !== 'recording' &&
    movesChosen([{ disk }], disks)

  const ask = () => {
    if (held) {
      return
    }

    setRefusal(undefined)
    plan.ask([id])
  }

  return {
    moving,
    underWay,
    button: offered && (
      <Button
        variant="process"
        aria-disabled={held}
        aria-describedby={move ? saidId : undefined}
        onClick={ask}
      >
        {plan.pending ? <Spinner size="control" /> : <RelayIcon />}
        {MOVE_RECORDINGS}
      </Button>
    ),
    words: (
      <div aria-live="polite" data-slot="recording-move">
        {move && tone && (
          <MoveWords id={saidId} tone={tone} className="mt-2.5">
            {`${recordingMoveSaid(move, disks)}${moving ? NOT_DELETED_MEANWHILE : ''}`}
          </MoveWords>
        )}
        {refusal && (
          <InlineAlert tone="warn" className="mt-2.5 w-fit">
            {refusal}
          </InlineAlert>
        )}
      </div>
    ),
    dialog: moves && plan.targets && (
      <MoveDialog
        subject={{ bytes: sizeBytes }}
        targets={plan.targets}
        open
        onOpenChange={plan.close}
        onMove={(to) => moves.onMove([id], to)}
      />
    ),
  }
}

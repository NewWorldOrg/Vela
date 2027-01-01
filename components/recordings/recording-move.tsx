'use client'

import { useId, useState, useTransition, type ReactNode } from 'react'

import {
  CALL_OFF,
  MOVE_RECORDINGS,
  STORAGE_HREF,
  WATCH_THE_MOVE,
  movesChosen,
  recordingMoveSaid,
  storageWriteRefusalOf,
  strandedOn,
  type MovesOfOneRecording,
} from '@/lib/storage'
import { cn } from '@/lib/utils'
import type { RecordingDetail } from '@/repository/recordings'
import type { RecordingDisk } from '@/repository/storage'
import { useMovePlan } from '@/hooks/useMovePlan'
import { Button } from '@/components/ui/button'
import { RelayIcon } from '@/components/vela/icons'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Spinner } from '@/components/vela/spinner'
import { MoveDialog } from '@/components/storage/move-dialog'
import { MoveLink, MoveWords } from '@/components/storage/move-words'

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
  disks: readonly RecordingDisk[] | undefined,
  moves: MovesOfOneRecording | undefined,
): RecordingMoveParts {
  const saidId = useId()
  const [refusal, setRefusal] = useState<string>()
  const [stopping, startStopping] = useTransition()
  const plan = useMovePlan(moves, disks, setRefusal)
  const said = move && recordingMoveSaid({ disk, move }, disks)
  const stranded = move && strandedOn({ disk, move }, disks)
  const underWay = move !== undefined && move.state !== 'failed'
  const moving = underWay && move.state !== 'waiting'
  const held = underWay || plan.pending
  const offered =
    moves !== undefined &&
    outcome !== 'recording' &&
    movesChosen([{ disk }], disks ?? [])

  const ask = () => {
    if (held) {
      return
    }

    setRefusal(undefined)
    plan.ask([id])
  }

  const callOff = (ways: MovesOfOneRecording, from: string) => {
    if (stopping) {
      return
    }

    setRefusal(undefined)

    startStopping(async () => {
      const result = await ways.onCallOff(id, from)

      if (result.state !== 'ok') {
        setRefusal(storageWriteRefusalOf(result, CALL_OFF))
      }
    })
  }

  const wayOn =
    stranded !== undefined && moves ? (
      <Button
        variant="danger"
        size="sm"
        aria-disabled={stopping}
        aria-describedby={saidId}
        onClick={() => callOff(moves, stranded)}
      >
        {stopping && <Spinner size="control" />}
        {CALL_OFF}
      </Button>
    ) : (
      underWay && <MoveLink href={STORAGE_HREF}>{WATCH_THE_MOVE}</MoveLink>
    )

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
      <div data-slot="recording-move">
        <div
          className={cn(
            'flex flex-wrap items-center gap-x-3 gap-y-2',
            said && 'mt-2.5',
          )}
        >
          <div aria-live="polite" className="min-w-0">
            {said && (
              <MoveWords id={saidId} tone={said.tone}>
                {`${said.text}${moving ? NOT_DELETED_MEANWHILE : ''}`}
              </MoveWords>
            )}
          </div>
          {wayOn}
        </div>
        <div aria-live="polite">
          {refusal && (
            <InlineAlert tone="warn" className="mt-2.5 w-fit">
              {refusal}
            </InlineAlert>
          )}
        </div>
      </div>
    ),
    dialog: plan.open && (
      <MoveDialog
        subject={{ bytes: sizeBytes }}
        targets={plan.open.targets}
        open
        onOpenChange={plan.close}
        onMove={plan.open.onMove}
      />
    ),
  }
}

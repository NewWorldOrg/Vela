'use client'

import {
  useCallback,
  useContext,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react'

import {
  CALL_OFF,
  INTEGRITY_HREF,
  MOVE_RECORDINGS,
  SEE_THE_CHECK,
  STORAGE_HREF,
  WATCH_THE_MOVE,
  arrivalSaid,
  blockedByAFileOfNoRecording,
  movesChosen,
  recordingMoveSaid,
  storageWriteRefusalOf,
  type RecordingMoves,
} from '@/lib/storage'
import { cn } from '@/lib/utils'
import type { RecordingDetail } from '@/repository/recordings'
import type { RecordingDisk, StorageWrite } from '@/repository/storage'
import { useMovePlan } from '@/hooks/useMovePlan'
import { Button } from '@/components/ui/button'
import { RelayIcon } from '@/components/vela/icons'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Spinner } from '@/components/vela/spinner'
import { ShownMove } from '@/components/recordings/keeps-the-shown-move'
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
  moves: RecordingMoves | undefined,
  onCallOff: (id: string) => Promise<StorageWrite>,
): RecordingMoveParts {
  const saidId = useId()
  const askRef = useRef<HTMLButtonElement>(null)
  const wordsRef = useRef<HTMLDivElement>(null)
  const callOffRef = useCallback(
    (pressed: HTMLButtonElement) => () => {
      if (pressed === pressed.ownerDocument.activeElement) {
        const into = askRef.current ?? wordsRef.current

        into?.focus({ preventScroll: true })
      }
    },
    [],
  )
  const [refusal, setRefusal] = useState<string>()
  const [callingOff, startCallingOff] = useTransition()
  const plan = useMovePlan(moves, disks, setRefusal)
  const shown = useContext(ShownMove)
  const said = move
    ? recordingMoveSaid(move, disk, disks)
    : arrivalSaid(shown, disk, disks)
  const underWay = move !== undefined && move.state !== 'failed'
  const moving = underWay && move.state !== 'waiting'
  const stopping = callingOff || move?.stopping === true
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

  const callOff = () => {
    if (stopping) {
      return
    }

    setRefusal(undefined)

    startCallingOff(async () => {
      const result = await onCallOff(id)

      if (result.state !== 'ok') {
        setRefusal(storageWriteRefusalOf(result, CALL_OFF))
      }
    })
  }

  return {
    moving,
    underWay,
    button: offered && (
      <Button
        ref={askRef}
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
      <div
        ref={wordsRef}
        data-slot="recording-move"
        tabIndex={-1}
        className="outline-none"
      >
        <div
          className={cn(
            'flex flex-wrap items-center gap-x-3 gap-y-2',
            said && 'mt-2.5',
          )}
        >
          <div aria-live="polite" className="min-w-0 phone:w-full">
            {said && (
              <MoveWords id={saidId} tone={said.tone}>
                {`${said.text}${moving ? NOT_DELETED_MEANWHILE : ''}`}
              </MoveWords>
            )}
          </div>
          {blockedByAFileOfNoRecording(move, disk) && (
            <MoveLink href={INTEGRITY_HREF}>{SEE_THE_CHECK}</MoveLink>
          )}
          {underWay && (
            <span className="flex items-center gap-3">
              <MoveLink href={STORAGE_HREF}>{WATCH_THE_MOVE}</MoveLink>
              <Button
                ref={callOffRef}
                variant="danger"
                size="sm"
                aria-disabled={stopping}
                aria-describedby={saidId}
                onClick={callOff}
              >
                {callingOff && <Spinner size="control" />}
                {CALL_OFF}
              </Button>
            </span>
          )}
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

'use client'

import { useId, useState, useTransition } from 'react'

import { notMovedHref } from '@/lib/recordings'
import {
  CALL_OFF,
  CLOSE,
  SEE_THE_RECORDINGS,
  moveSaid,
  storageWriteRefusalOf,
} from '@/lib/storage'
import type {
  DiskMove,
  RecordingDisk,
  StorageWrite,
} from '@/repository/storage'
import { useFocusLeftInTheRow } from '@/hooks/useFocusLeftInTheRow'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/vela/icon-button'
import { CloseIcon } from '@/components/vela/icons'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Spinner } from '@/components/vela/spinner'
import { MoveLink, MoveWords } from '@/components/storage/move-words'

type Asking = (from: string) => Promise<StorageWrite>

export function MoveLine({
  disk,
  disks,
  move,
  onCallOff,
  onClose,
  className,
}: {
  disk: RecordingDisk
  disks: readonly RecordingDisk[]
  move: DiskMove
  onCallOff: Asking
  onClose: Asking
  className?: string
}) {
  const saidId = useId()
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()
  const { name: from } = disk
  const pressRef = useFocusLeftInTheRow()
  const { text, tone } = moveSaid(move, disk, disks)

  const press = (ask: Asking, source: string, word: string) => {
    if (pending || move.stopping) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      const result = await ask(source)

      if (result.state !== 'ok') {
        setRefusal(storageWriteRefusalOf(result, word))
      }
    })
  }

  return (
    <div data-slot="disk-move" data-tone={tone} className={className}>
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
        <MoveWords id={saidId} tone={tone} className="flex-auto">
          {text}
        </MoveWords>
        {from !== undefined && tone === 'failed' && (
          <span className="flex items-center gap-3">
            <MoveLink href={notMovedHref(from)}>{SEE_THE_RECORDINGS}</MoveLink>
            <IconButton
              ref={pressRef}
              variant="quiet"
              size="sm"
              className="bg-warn-soft text-warn-text not-disabled:hover:bg-warn/20 not-disabled:hover:text-warn-text aria-disabled:opacity-40"
              aria-label={CLOSE}
              aria-disabled={pending}
              aria-describedby={saidId}
              onClick={() => press(onClose, from, CLOSE)}
            >
              {pending ? <Spinner size="control" /> : <CloseIcon />}
            </IconButton>
          </span>
        )}
        {from !== undefined && tone !== 'failed' && (
          <Button
            ref={pressRef}
            variant="danger"
            size="sm"
            aria-disabled={pending || move.stopping}
            aria-describedby={saidId}
            onClick={() => press(onCallOff, from, CALL_OFF)}
          >
            {pending && <Spinner size="control" />}
            {CALL_OFF}
          </Button>
        )}
      </div>
      <span aria-live="polite">
        {refusal && (
          <InlineAlert tone="warn" className="mt-2">
            {refusal}
          </InlineAlert>
        )}
      </span>
    </div>
  )
}

'use client'

import { useState, useTransition } from 'react'

import {
  CALL_OFF,
  SEE_THE_RECORDINGS,
  moveSaid,
  recordingsOn,
  stoppingSaid,
  storageWriteRefusalOf,
} from '@/lib/storage'
import type {
  DiskMove,
  RecordingDisk,
  StorageWrite,
} from '@/repository/storage'
import { useFocusLeftInTheRow } from '@/hooks/useFocusLeftInTheRow'
import { Button } from '@/components/ui/button'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Spinner } from '@/components/vela/spinner'
import { MoveLink, MoveWords } from '@/components/storage/move-words'

export function MoveLine({
  disk,
  disks,
  move,
  onCallOff,
  className,
}: {
  disk: RecordingDisk
  disks: readonly RecordingDisk[]
  move: DiskMove
  onCallOff: (from: string) => Promise<StorageWrite>
  className?: string
}) {
  const [refusal, setRefusal] = useState<string>()
  const [stoppingAt, setStoppingAt] = useState<number>()
  const [pending, startTransition] = useTransition()
  const { name: from } = disk
  const pressRef = useFocusLeftInTheRow()
  const said = moveSaid(move, disk, disks)
  const left = move.total - move.done - move.failed
  const stopping = stoppingAt !== undefined && said.tone !== 'failed'
  const { text, tone } = stopping ? stoppingSaid(move) : said

  if (stoppingAt !== undefined && left > stoppingAt) {
    setStoppingAt(undefined)
  } else if (stoppingAt !== undefined && left < stoppingAt) {
    setStoppingAt(left)
  }

  const callOff = (source: string) => {
    if (pending || stopping) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      const result = await onCallOff(source)

      if (result.state === 'ok') {
        setStoppingAt(left)
      } else {
        setRefusal(storageWriteRefusalOf(result, CALL_OFF))
      }
    })
  }

  return (
    <div data-slot="disk-move" data-tone={tone} className={className}>
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
        <MoveWords tone={tone} className="flex-auto">
          {text}
        </MoveWords>
        {from !== undefined && tone === 'failed' && (
          <MoveLink href={recordingsOn(from)}>{SEE_THE_RECORDINGS}</MoveLink>
        )}
        {from !== undefined && tone !== 'failed' && (
          <Button
            ref={pressRef}
            variant="danger"
            size="sm"
            aria-disabled={pending || stopping}
            onClick={() => callOff(from)}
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

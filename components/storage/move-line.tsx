'use client'

import { useState, useTransition } from 'react'

import {
  CALL_OFF,
  moveSaid,
  moveToneOf,
  storageWriteRefusalOf,
} from '@/lib/storage'
import type { DiskMove, StorageWrite } from '@/repository/storage'
import { Button } from '@/components/ui/button'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Spinner } from '@/components/vela/spinner'
import { MoveWords } from '@/components/storage/move-words'

export function MoveLine({
  from,
  move,
  onCallOff,
  className,
}: {
  from?: string
  move: DiskMove
  onCallOff: (from: string) => Promise<StorageWrite>
  className?: string
}) {
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()
  const tone = moveToneOf(move)

  const callOff = (source: string) => {
    if (pending) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      const result = await onCallOff(source)

      if (result.state !== 'ok') {
        setRefusal(storageWriteRefusalOf(result, CALL_OFF))
      }
    })
  }

  return (
    <div data-slot="disk-move" data-tone={tone} className={className}>
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
        <MoveWords tone={tone} className="flex-auto">
          {moveSaid(move)}
        </MoveWords>
        {from !== undefined && tone !== 'failed' && (
          <Button
            variant="danger"
            size="sm"
            aria-disabled={pending}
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

'use client'

import { useState, useTransition } from 'react'

import { CALL_OFF, moveSaid, storageWriteRefusalOf } from '@/lib/storage'
import type { DiskMove, StorageWrite } from '@/repository/storage'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Phrases } from '@/components/vela/sentences'
import { Spinner } from '@/components/vela/spinner'

export function MoveLine({
  from,
  move,
  onCallOff,
  className,
}: {
  from: string
  move: DiskMove
  onCallOff: (from: string) => Promise<StorageWrite>
  className?: string
}) {
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()

  const callOff = () => {
    if (pending) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      const result = await onCallOff(from)

      if (result.state !== 'ok') {
        setRefusal(storageWriteRefusalOf(result, CALL_OFF))
      }
    })
  }

  return (
    <div
      data-slot="disk-move"
      data-waiting={move.waiting ? '' : undefined}
      className={className}
    >
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
        <p
          role="status"
          className={cn(
            'flex min-w-0 flex-auto items-center gap-2 text-sub leading-[1.45] tabular-nums',
            move.waiting ? 'text-ink-2' : 'text-sky-text',
          )}
        >
          {!move.waiting && <Spinner size="control" />}
          <span className="min-w-0">
            <Phrases>{moveSaid(move)}</Phrases>
          </span>
        </p>
        <Button
          variant="danger"
          size="sm"
          aria-disabled={pending}
          onClick={callOff}
        >
          {pending && <Spinner size="control" />}
          {CALL_OFF}
        </Button>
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

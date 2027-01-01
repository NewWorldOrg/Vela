'use client'

import { useState, useTransition } from 'react'

import {
  CALL_OFF,
  moveSaid,
  moveToneOf,
  storageWriteRefusalOf,
  type MoveTone,
} from '@/lib/storage'
import type { DiskMove, StorageWrite } from '@/repository/storage'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Phrases } from '@/components/vela/sentences'
import { Spinner } from '@/components/vela/spinner'

const WORDS: Record<MoveTone, string> = {
  working: 'text-sky-text',
  waiting: 'text-ink-2',
  failed: 'text-warn-text',
}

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
        <p
          role="status"
          className={cn(
            'flex min-w-0 flex-auto items-center gap-2 text-sub leading-[1.45] tabular-nums',
            WORDS[tone],
          )}
        >
          {tone === 'working' && <Spinner size="control" />}
          <span className="min-w-0">
            <Phrases>{moveSaid(move)}</Phrases>
          </span>
        </p>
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

'use client'

import {
  useId,
  useOptimistic,
  useState,
  useTransition,
  type ReactNode,
} from 'react'

import { USED_FOR_RECORDING, storageWriteRefusalOf } from '@/lib/storage'
import type { StorageWrite } from '@/repository/storage'
import { Switch } from '@/components/ui/switch'
import { InlineAlert } from '@/components/vela/inline-alert'

const SWITCHING = '切り替え'

export function DiskUseSwitch({
  nameId,
  disk,
  checked,
  onUse,
  className,
  children,
}: {
  nameId: string
  disk: string
  checked: boolean
  onUse: (disk: string, use: boolean) => Promise<StorageWrite>
  className?: string
  children?: ReactNode
}) {
  const id = useId()
  const labelId = `${id}-label`
  const [shown, showAsIf] = useOptimistic(checked)
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()

  const turn = (next: boolean) => {
    if (pending) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      showAsIf(next)

      const result = await onUse(disk, next)

      if (result.state !== 'ok') {
        setRefusal(storageWriteRefusalOf(result, SWITCHING))
      }
    })
  }

  return (
    <>
      <div className={className}>
        {children}
        <span className="flex items-center gap-2">
          <label
            id={labelId}
            htmlFor={id}
            className="cursor-pointer text-cap whitespace-nowrap text-ink-2"
          >
            {USED_FOR_RECORDING}
          </label>
          <Switch
            id={id}
            size="sm"
            checked={shown}
            aria-disabled={pending}
            aria-labelledby={`${nameId} ${labelId}`}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-45"
            onCheckedChange={turn}
          />
        </span>
      </div>
      <span
        aria-live="polite"
        data-slot="disk-use-refusal"
        className={refusal ? 'col-span-full block' : 'sr-only'}
      >
        {refusal && <InlineAlert tone="warn">{refusal}</InlineAlert>}
      </span>
    </>
  )
}

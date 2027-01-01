'use client'

import { useId, useOptimistic, useState, useTransition } from 'react'

import {
  MOVE,
  USED_FOR_RECORDING,
  storageWriteRefusalOf,
  switchable,
} from '@/lib/storage'
import type {
  DiskAsked,
  MovePlanned,
  RecordingDisk,
  StorageWrite,
} from '@/repository/storage'
import { useMovePlan } from '@/hooks/useMovePlan'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Spinner } from '@/components/vela/spinner'
import { MoveDialog } from '@/components/storage/move-dialog'

const SWITCHING = '切り替え'

export interface DiskActions {
  onUse: (disk: DiskAsked, use: boolean) => Promise<StorageWrite>
  onPlan: (from: string) => Promise<MovePlanned>
  onMove: (from: string, to: string) => Promise<StorageWrite>
}

export function DiskControls({
  nameId,
  reasonId,
  disk,
  from,
  actions,
  className,
}: {
  nameId: string
  reasonId?: string
  disk: RecordingDisk
  from?: string
  actions: DiskActions
  className?: string
}) {
  const id = useId()
  const labelId = `${id}-label`
  const [shown, showAsIf] = useOptimistic(disk.inUse)
  const [notSwitched, setNotSwitched] = useState<string>()
  const [switching, startTransition] = useTransition()
  const plan = useMovePlan(actions.onPlan)
  const stuck = !switchable(disk)
  const refusal = notSwitched ?? plan.refusal

  const turn = (next: boolean) => {
    if (switching || stuck) {
      return
    }

    plan.close()
    setNotSwitched(undefined)

    startTransition(async () => {
      showAsIf(next)

      const result = await actions.onUse(
        { name: disk.name, folder: disk.folder },
        next,
      )

      if (result.state !== 'ok') {
        setNotSwitched(storageWriteRefusalOf(result, SWITCHING))
      }
    })
  }

  const askToMove = (source: string) => {
    setNotSwitched(undefined)
    plan.ask(source)
  }

  return (
    <>
      <div className={className}>
        {from !== undefined && (
          <Button
            variant="process"
            size="sm"
            aria-describedby={nameId}
            aria-disabled={plan.pending}
            onClick={() => askToMove(from)}
          >
            {plan.pending && <Spinner size="control" />}
            {MOVE}
          </Button>
        )}
        <span className="flex items-center gap-2">
          <label
            id={labelId}
            htmlFor={id}
            data-stuck={stuck ? '' : undefined}
            className="cursor-pointer text-cap whitespace-nowrap text-ink-2 data-stuck:cursor-not-allowed"
          >
            {USED_FOR_RECORDING}
          </label>
          <Switch
            id={id}
            size="sm"
            checked={shown}
            aria-disabled={switching || stuck}
            aria-labelledby={`${nameId} ${labelId}`}
            aria-describedby={reasonId}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-45"
            onCheckedChange={turn}
          />
        </span>
      </div>
      <span
        aria-live="polite"
        data-slot="disk-refusal"
        className={refusal ? 'col-span-full block' : 'sr-only'}
      >
        {refusal && <InlineAlert tone="warn">{refusal}</InlineAlert>}
      </span>
      {from !== undefined && plan.targets && (
        <MoveDialog
          subject={{ from: disk.label }}
          targets={plan.targets}
          open
          onOpenChange={plan.close}
          onMove={(to) => actions.onMove(from, to)}
        />
      )}
    </>
  )
}

'use client'

import { useId, useOptimistic, useState, useTransition } from 'react'

import {
  MOVE_RECORDINGS,
  USED_FOR_RECORDING,
  diskSaid,
  leavesTheList,
  leftTheListSaid,
  movesFrom,
  storageWriteRefusalOf,
  switchable,
} from '@/lib/storage'
import type {
  DiskAsked,
  MovePlanned,
  MoveStarted,
  RecordingDisk,
  StorageWrite,
} from '@/repository/storage'
import { useFocusLeftInTheRow } from '@/hooks/useFocusLeftInTheRow'
import { useMovePlan } from '@/hooks/useMovePlan'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Spinner } from '@/components/vela/spinner'
import { useToast } from '@/components/vela/toasts'
import { MoveDialog } from '@/components/storage/move-dialog'

const SWITCHING = '切り替え'

export interface DiskActions {
  onUse: (disk: DiskAsked, use: boolean) => Promise<StorageWrite>
  onPlan: (from: string) => Promise<MovePlanned>
  onMove: (from: string, to: string) => Promise<MoveStarted>
}

export function DiskControls({
  nameId,
  reasonId,
  disk,
  disks,
  actions,
  className,
}: {
  nameId: string
  reasonId?: string
  disk: RecordingDisk
  disks: readonly RecordingDisk[]
  actions: DiskActions
  className?: string
}) {
  const id = useId()
  const labelId = `${id}-label`
  const [shown, showAsIf] = useOptimistic(disk.inUse)
  const [refusal, setRefusal] = useState<string>()
  const [switching, startTransition] = useTransition()
  const say = useToast()
  const plan = useMovePlan(actions, disks, setRefusal)
  const pressRef = useFocusLeftInTheRow()
  const from = movesFrom(disk, disks) ? disk.name : undefined
  const stuck = !switchable(disk)

  const turn = (next: boolean) => {
    if (switching || stuck) {
      return
    }

    plan.close()
    setRefusal(undefined)

    startTransition(async () => {
      showAsIf(next)

      const result = await actions.onUse(
        { name: disk.name, folder: disk.folder },
        next,
      )

      if (result.state !== 'ok') {
        setRefusal(storageWriteRefusalOf(result, SWITCHING))
      } else if (!next && leavesTheList(disk, disks)) {
        say({ text: leftTheListSaid(disk.label) })
      }
    })
  }

  const leaveFocusInTheRow = (event: Event) => {
    if (document.getElementById(`${id}-move`) === null) {
      event.preventDefault()
      document.getElementById(nameId)?.focus({ preventScroll: true })
    }
  }

  const askToMove = (source: string) => {
    setRefusal(undefined)
    plan.ask(source)
  }

  return (
    <>
      <div className={className}>
        {from !== undefined && (
          <Button
            ref={pressRef}
            id={`${id}-move`}
            variant="process"
            size="sm"
            aria-describedby={nameId}
            aria-disabled={plan.pending}
            onClick={() => askToMove(from)}
          >
            {plan.pending && <Spinner size="control" />}
            {MOVE_RECORDINGS}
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
      {plan.open && (
        <MoveDialog
          subject={{
            from: diskSaid(plan.open.asked, disks),
            bytes: disk.recordingBytes,
          }}
          targets={plan.open.targets}
          open
          onOpenChange={plan.close}
          onMove={plan.open.onMove}
          onCloseAutoFocus={leaveFocusInTheRow}
        />
      )}
    </>
  )
}

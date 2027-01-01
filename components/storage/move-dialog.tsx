'use client'

import { useState, useTransition } from 'react'

import {
  DESTINATION,
  MOVE,
  MOVE_CONFIRMED,
  MOVE_RECORDINGS,
  WAITS_FOR_RECORDINGS,
  destinationSaid,
  moveAsked,
  shortageSaid,
  stayingOf,
  stayingSaid,
  storageWriteRefusalOf,
  type MoveSubject,
} from '@/lib/storage'
import type { MoveTarget, StorageWrite } from '@/repository/storage'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Field, FieldHint, FieldLabel } from '@/components/vela/field'
import { InlineAlert } from '@/components/vela/inline-alert'

const DESTINATION_ID = 'move-destination'

const SHORTAGE_ID = 'move-shortage'

const STAYING_ID = 'move-staying'

export function MoveDialog({
  subject,
  targets,
  open,
  onOpenChange,
  onMove,
}: {
  subject: MoveSubject
  targets: readonly MoveTarget[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onMove: (to: string) => Promise<StorageWrite>
}) {
  const [to, setTo] = useState(targets.at(0)?.name)
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()
  const target = targets.find(({ name }) => name === to) ?? targets.at(0)

  if (target === undefined) {
    return null
  }

  const asked = moveAsked(subject, target)
  const staying = stayingOf(subject, target)
  const fits = target.shortBytes <= 0
  const described = [staying > 0 && STAYING_ID, !fits && SHORTAGE_ID].filter(
    (id) => id !== false,
  )

  const move = () => {
    if (pending || !fits) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      const result = await onMove(target.name)

      if (result.state === 'ok') {
        onOpenChange(false)

        return
      }

      setRefusal(storageWriteRefusalOf(result, MOVE))
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{MOVE_RECORDINGS}</DialogTitle>
          <DialogDescription>
            {asked.name !== undefined && (
              <b data-as-written className="font-bold text-ink">
                {asked.name}
              </b>
            )}
            {asked.rest}
            {WAITS_FOR_RECORDINGS}
          </DialogDescription>
        </DialogHeader>

        <Field>
          <FieldLabel htmlFor={DESTINATION_ID}>{DESTINATION}</FieldLabel>
          <Select value={target.name} onValueChange={setTo}>
            <SelectTrigger
              id={DESTINATION_ID}
              aria-describedby={described.join(' ') || undefined}
              className="tabular-nums"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {targets.map((one) => (
                <SelectItem
                  key={one.name}
                  value={one.name}
                  className="tabular-nums"
                >
                  {destinationSaid(one)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {staying > 0 && (
            <FieldHint id={STAYING_ID} className="tabular-nums">
              {stayingSaid(staying, target)}
            </FieldHint>
          )}
        </Field>

        <span
          aria-live="polite"
          className={!fits || refusal ? 'flex flex-col gap-2' : 'sr-only'}
        >
          {!fits && (
            <InlineAlert id={SHORTAGE_ID} tone="warn">
              {shortageSaid(target.shortBytes)}
            </InlineAlert>
          )}
          {refusal && <InlineAlert tone="warn">{refusal}</InlineAlert>}
        </span>

        <DialogFooter>
          <Button variant="tone" onClick={() => onOpenChange(false)}>
            キャンセル
          </Button>
          <Button
            aria-disabled={!fits || pending}
            aria-describedby={fits ? undefined : SHORTAGE_ID}
            onClick={move}
          >
            {MOVE_CONFIRMED}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

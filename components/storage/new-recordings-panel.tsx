'use client'

import { useOptimistic, useState, useTransition } from 'react'

import {
  NEW_RECORDINGS_SLOT,
  STORAGE,
  nextSaid,
  oldDriverSaid,
  placementChoices,
  placementOf,
  placementValueOf,
  storageWriteRefusalOf,
} from '@/lib/storage'
import type {
  Placement,
  RecordingStorage,
  StorageWrite,
} from '@/repository/storage'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { InlineAlert } from '@/components/vela/inline-alert'
import { Phrases } from '@/components/vela/sentences'
import { SettingsGroup, SettingsRow } from '@/components/vela/settings-group'

const PLACEMENT_ID = 'storage-placement'

const SAVING = '保存'

export function NewRecordingsPanel({
  storage,
  onPlace,
}: {
  storage: RecordingStorage
  onPlace: (placement: Placement) => Promise<StorageWrite>
}) {
  const [shown, showAsIf] = useOptimistic(placementValueOf(storage.placement))
  const [refusal, setRefusal] = useState<string>()
  const [pending, startTransition] = useTransition()
  const only = storage.disks.at(0)?.name

  const place = (next: string) => {
    if (pending) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      showAsIf(next)

      const result = await onPlace(placementOf(next))

      if (result.state !== 'ok') {
        setRefusal(storageWriteRefusalOf(result, SAVING))
      }
    })
  }

  if (!storage.choosable) {
    return (
      <SettingsGroup data-slot={NEW_RECORDINGS_SLOT}>
        {only !== undefined && (
          <SettingsRow name={<Phrases>{oldDriverSaid(only)}</Phrases>} />
        )}
      </SettingsGroup>
    )
  }

  return (
    <div aria-busy={pending}>
      <SettingsGroup data-slot={NEW_RECORDINGS_SLOT}>
        <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
          <label
            htmlFor={PLACEMENT_ID}
            className="flex-1 text-[calc(14.5rem/16)] leading-5 font-medium whitespace-nowrap text-ink"
          >
            {STORAGE}
          </label>
          <Select value={shown} onValueChange={place}>
            <SelectTrigger
              id={PLACEMENT_ID}
              size="sm"
              aria-disabled={pending}
              className="ml-auto w-fit max-w-full min-w-[calc(96rem/16)] aria-disabled:cursor-not-allowed aria-disabled:opacity-45 aria-disabled:hover:bg-surface"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {placementChoices(storage.disks, storage.placement).map(
                (choice) => (
                  <SelectItem key={choice.value} value={choice.value}>
                    {choice.label}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </div>
        {storage.next !== undefined && (
          <SettingsRow
            data-slot="next-recording"
            name={<Phrases>{nextSaid(storage.next)}</Phrases>}
          />
        )}
      </SettingsGroup>

      <span aria-live="polite">
        {refusal && (
          <InlineAlert tone="warn" className="mt-3">
            {refusal}
          </InlineAlert>
        )}
      </span>
    </div>
  )
}

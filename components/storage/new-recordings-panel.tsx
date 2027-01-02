'use client'

import { useOptimistic, useState, useTransition } from 'react'

import {
  NEW_RECORDINGS_SLOT,
  STORAGE,
  diskSaid,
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

const CHANGING = '変更'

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
  const next = nextSaid(storage)
  const only = storage.next ?? storage.disks.at(0)?.name

  const place = (next: string) => {
    if (pending) {
      return
    }

    setRefusal(undefined)

    startTransition(async () => {
      showAsIf(next)

      const result = await onPlace(placementOf(next))

      if (result.state !== 'ok') {
        setRefusal(storageWriteRefusalOf(result, CHANGING))
      }
    })
  }

  if (!storage.choosable) {
    return (
      <SettingsGroup data-slot={NEW_RECORDINGS_SLOT}>
        {only !== undefined && (
          <SettingsRow
            name={
              <Phrases>{oldDriverSaid(diskSaid(only, storage.disks))}</Phrases>
            }
          />
        )}
      </SettingsGroup>
    )
  }

  return (
    <div aria-busy={pending}>
      <SettingsGroup data-slot={NEW_RECORDINGS_SLOT}>
        <div className="flex min-h-14 items-center gap-4 px-4 py-2 phone:flex-col phone:items-stretch phone:gap-2 phone:py-3">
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
              className="w-fit max-w-full min-w-[calc(96rem/16)] phone:-mx-3 phone:w-auto phone:max-w-none aria-disabled:cursor-not-allowed aria-disabled:opacity-45 aria-disabled:hover:bg-surface"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-w-(--radix-select-content-available-width)">
              {placementChoices(storage.disks, storage.placement).map(
                (choice) => (
                  <SelectItem
                    key={choice.value}
                    value={choice.value}
                    className="[overflow-wrap:anywhere]"
                  >
                    {choice.label}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </div>
        {next && (
          <SettingsRow
            data-slot="next-recording"
            name={
              <span className={next.recordable ? undefined : 'text-rec-text'}>
                <Phrases>{next.text}</Phrases>
              </span>
            }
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

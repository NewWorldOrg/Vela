'use client'

import { useState, useTransition } from 'react'

import type { TunerToggleResult } from '@/repository/tuners'
import { signedOut } from '@/lib/signed-out'
import { cn } from '@/lib/utils'
import { Switch } from '@/components/ui/switch'
import { Sentences } from '@/components/vela/sentences'

interface Outcome {
  failed: boolean
  text: string
}

function toOutcome(
  deviceId: string,
  enabled: boolean,
  result: TunerToggleResult,
): Outcome {
  const asked = `${deviceId} を${enabled ? '有効' : '無効'}に`

  switch (result.state) {
    case 'ok':
      return { failed: false, text: `${asked}しました。` }
    case 'unauthenticated':
      return {
        failed: true,
        text: signedOut(asked),
      }
    case 'unavailable':
      return {
        failed: true,
        text: `${asked}できませんでした。${result.message}`,
      }
  }
}

export function TunerEnableSwitch({
  deviceId,
  checked,
  onToggle,
}: {
  deviceId: string
  checked: boolean
  onToggle: (deviceId: string, enabled: boolean) => Promise<TunerToggleResult>
}) {
  const [pending, startTransition] = useTransition()
  const [outcome, setOutcome] = useState<Outcome>()

  return (
    <>
      <Switch
        size="sm"
        checked={checked}
        aria-disabled={pending}
        aria-label={`${deviceId} を有効にする`}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-45"
        onCheckedChange={(next) => {
          if (pending) {
            return
          }

          setOutcome(undefined)

          startTransition(async () => {
            setOutcome(
              toOutcome(deviceId, next, await onToggle(deviceId, next)),
            )
          })
        }}
      />
      <span
        aria-live="polite"
        className={cn(
          'block text-cap leading-[1.5]',
          outcome?.failed
            ? 'mt-1 max-w-[calc(180rem/16)] whitespace-normal text-rec-text'
            : 'sr-only',
        )}
      >
        <Sentences>{outcome?.text}</Sentences>
      </span>
    </>
  )
}

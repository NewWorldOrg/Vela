'use client'

import {
  useOptimistic,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react'

import {
  AUTO_OPEN_LABEL,
  HYBRIDCAST_LABEL,
  LINE_LABEL,
  RECEIVER_ID_LABEL,
  SOUNDS_LABEL,
  lineTurnedTo,
  viewingRefusalOf,
  type ViewingSettings,
  type ViewingSwitch,
  type ViewingWrite,
} from '@/lib/viewing'
import { Switch } from '@/components/ui/switch'
import { InlineAlert } from '@/components/vela/inline-alert'
import { SettingsGroup, SettingsRow } from '@/components/vela/settings-group'

export const VIEWING_SWITCHES_SLOT = 'viewing-switches'

const AUTO_OPEN_ID = 'viewing-data-broadcast-auto-open'

const LINE_ID = 'viewing-data-broadcast-line'

const RECEIVER_ID_ID = 'viewing-data-broadcast-receiver-id'

const HYBRIDCAST_ID = 'viewing-data-broadcast-hybridcast'

const SOUNDS_ID = 'viewing-data-broadcast-sounds'

export type SwitchViewing = (change: ViewingSwitch) => Promise<ViewingWrite>

function Row({
  id,
  label,
  children,
}: {
  id: string
  label: string
  children: ReactNode
}) {
  return (
    <SettingsRow name={<label htmlFor={id}>{label}</label>}>
      {children}
    </SettingsRow>
  )
}

export function ViewingSwitches({
  settings,
  onSwitch,
  className,
}: {
  settings: ViewingSettings
  onSwitch: SwitchViewing
  className?: string
}) {
  const [shown, showAsIf] = useOptimistic(
    settings,
    (standing: ViewingSettings, change: ViewingSwitch) => ({
      ...standing,
      ...change,
    }),
  )
  const [refusal, setRefusal] = useState<string>()
  const [, startTransition] = useTransition()
  const latest = useRef(0)
  const lastChanged = useRef(new Map<keyof ViewingSettings, number>())

  const turn = (change: ViewingSwitch) => {
    const asked = latest.current + 1
    const keys = Object.keys(change) as (keyof ViewingSettings)[]

    latest.current = asked
    keys.forEach((key) => lastChanged.current.set(key, asked))
    setRefusal(undefined)

    startTransition(async () => {
      showAsIf(change)

      const result = await onSwitch(change)

      if (result.state === 'ok') {
        return
      }

      if (keys.every((key) => lastChanged.current.get(key) !== asked)) {
        return
      }

      setRefusal(viewingRefusalOf(result.state))
    })
  }

  return (
    <div data-slot={VIEWING_SWITCHES_SLOT} className={className}>
      <SettingsGroup>
        <Row id={AUTO_OPEN_ID} label={AUTO_OPEN_LABEL}>
          <Switch
            id={AUTO_OPEN_ID}
            checked={shown.autoOpensDataBroadcast}
            onCheckedChange={(next) => turn({ autoOpensDataBroadcast: next })}
          />
        </Row>
        <Row id={LINE_ID} label={LINE_LABEL}>
          <Switch
            id={LINE_ID}
            checked={shown.allowsTheLine}
            onCheckedChange={(next) => turn(lineTurnedTo(next, shown))}
          />
        </Row>
        <Row id={RECEIVER_ID_ID} label={RECEIVER_ID_LABEL}>
          <Switch
            id={RECEIVER_ID_ID}
            checked={shown.allowsTheLine && shown.handsTheReceiverId}
            disabled={!shown.allowsTheLine}
            onCheckedChange={(next) => turn({ handsTheReceiverId: next })}
          />
        </Row>
        <Row id={HYBRIDCAST_ID} label={HYBRIDCAST_LABEL}>
          <Switch
            id={HYBRIDCAST_ID}
            checked={shown.allowsTheLine && shown.allowsHybridcast}
            disabled={!shown.allowsTheLine}
            onCheckedChange={(next) => turn({ allowsHybridcast: next })}
          />
        </Row>
        <Row id={SOUNDS_ID} label={SOUNDS_LABEL}>
          <Switch
            id={SOUNDS_ID}
            checked={shown.playsSounds}
            onCheckedChange={(next) => turn({ playsSounds: next })}
          />
        </Row>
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

import { signedOut } from '@/lib/signed-out'
import { couldNot } from '@/lib/try-again'
import type { Reading } from '@/repository/system'

export const AUTO_OPEN_LABEL = 'データ放送を自動で開く'

export const LINE_LABEL = 'データ放送の通信を許可する'

export const RECEIVER_ID_LABEL = '受信機の識別子を放送局に渡す'

export const HYBRIDCAST_LABEL = 'Hybridcast を許可する'

export const SOUNDS_LABEL = 'データ放送の効果音'

export interface ViewingSettings {
  autoOpensDataBroadcast: boolean
  allowsTheLine: boolean
  handsTheReceiverId: boolean
  allowsHybridcast: boolean
  playsSounds: boolean
}

export type ViewingSwitch = Partial<ViewingSettings>

export type ViewingRefusal = 'unauthenticated' | 'notSaved'

export type ViewingWrite = { state: 'ok' } | { state: ViewingRefusal }

export interface ViewingSwitchesSent {
  opensAutomatically?: boolean
  allowsCommunication?: boolean
  handsTheReceiverId?: boolean
  allowsHybridcast?: boolean
  playsSounds?: boolean
}

export const VIEWING_DEFAULTS: ViewingSettings = {
  autoOpensDataBroadcast: false,
  allowsTheLine: false,
  handsTheReceiverId: false,
  allowsHybridcast: false,
  playsSounds: true,
}

export const VIEWING_UNREAD: ViewingSettings = {
  autoOpensDataBroadcast: false,
  allowsTheLine: false,
  handsTheReceiverId: false,
  allowsHybridcast: false,
  playsSounds: false,
}

const SENT_AS: Record<keyof ViewingSettings, keyof ViewingSwitchesSent> = {
  autoOpensDataBroadcast: 'opensAutomatically',
  allowsTheLine: 'allowsCommunication',
  handsTheReceiverId: 'handsTheReceiverId',
  allowsHybridcast: 'allowsHybridcast',
  playsSounds: 'playsSounds',
}

const SETTINGS = Object.keys(SENT_AS) as (keyof ViewingSettings)[]

export function viewingSettingsOf(value: unknown): ViewingSettings | null {
  if (typeof value !== 'object' || value === null) {
    return null
  }

  const said = value as Record<string, unknown>

  if (SETTINGS.some((setting) => typeof said[SENT_AS[setting]] !== 'boolean')) {
    return null
  }

  return Object.fromEntries(
    SETTINGS.map((setting) => [setting, said[SENT_AS[setting]]]),
  ) as unknown as ViewingSettings
}

export function viewingSwitchSent(change: ViewingSwitch): ViewingSwitchesSent {
  return Object.fromEntries(
    SETTINGS.filter((setting) => change[setting] !== undefined).map(
      (setting) => [SENT_AS[setting], change[setting]],
    ),
  )
}

export function viewingSettingsIn(
  reading: Reading<ViewingSettings>,
): ViewingSettings {
  return reading.state === 'ok' ? reading.value : VIEWING_UNREAD
}

export function lineTurnedTo(
  allows: boolean,
  settings: ViewingSettings,
): ViewingSwitch {
  if (allows) {
    return { allowsTheLine: true }
  }

  return {
    allowsTheLine: false,
    ...(settings.handsTheReceiverId && { handsTheReceiverId: false }),
    ...(settings.allowsHybridcast && { allowsHybridcast: false }),
  }
}

export function viewingRefusalOf(refusal: ViewingRefusal): string {
  return refusal === 'unauthenticated'
    ? signedOut('保存')
    : couldNot('保存できませんでした')
}

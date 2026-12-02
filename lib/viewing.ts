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

export type ViewingCarry =
  'nothingHeld' | 'carried' | 'alreadySwitched' | 'failed'

export interface ViewingHeld {
  names: string[]
  settings: ViewingSwitch
}

export interface ViewingStanding {
  settings: ViewingSettings
  switchedAt: string | null
}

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

export const OLD_VIEWING_COOKIES: Record<
  string,
  { setting: keyof ViewingSettings; yes: string; no: string }
> = {
  'vela-data-broadcast-auto-open': {
    setting: 'autoOpensDataBroadcast',
    yes: 'opens',
    no: 'waits',
  },
  'vela-data-broadcast-network': {
    setting: 'allowsTheLine',
    yes: 'allows',
    no: 'refuses',
  },
  'vela-data-broadcast-receiver-id': {
    setting: 'handsTheReceiverId',
    yes: 'hands',
    no: 'keeps',
  },
  'vela-data-broadcast-hybridcast': {
    setting: 'allowsHybridcast',
    yes: 'allows',
    no: 'refuses',
  },
  'vela-data-broadcast-sounds': {
    setting: 'playsSounds',
    yes: 'plays',
    no: 'silent',
  },
}

const OLD_NAMES = Object.keys(OLD_VIEWING_COOKIES)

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

export function viewingStandingOf(value: unknown): ViewingStanding | null {
  const settings = viewingSettingsOf(value)

  if (settings === null) {
    return null
  }

  const { switchesChangedAt } = value as Record<string, unknown>

  if (switchesChangedAt !== null && typeof switchesChangedAt !== 'string') {
    return null
  }

  return { settings, switchedAt: switchesChangedAt }
}

export function viewingHeldIn(
  said: (name: string) => string | undefined,
): ViewingHeld {
  const names = OLD_NAMES.filter((name) => said(name) !== undefined)
  const settings: ViewingSwitch = {}

  for (const name of names) {
    const { setting, yes, no } = OLD_VIEWING_COOKIES[name]
    const value = said(name)

    if (value === yes || value === no) {
      settings[setting] = value === yes
    }
  }

  return { names, settings }
}

export function holdsOldViewingCookies(jar: string): boolean {
  return jar
    .split(';')
    .some((pair) => OLD_NAMES.includes(pair.split('=')[0].trim()))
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

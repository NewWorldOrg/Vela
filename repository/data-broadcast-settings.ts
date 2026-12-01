import { cache } from 'react'
import { unstable_rethrow } from 'next/navigation'

import { residenceOf, type Residence } from '@/lib/bml/receiver-info'
import {
  viewingSettingsOf,
  viewingStandingOf,
  viewingSwitchSent,
  type ViewingCarry,
  type ViewingSettings,
  type ViewingSwitch,
  type ViewingWrite,
} from '@/lib/viewing'
import { carinaClient } from '@/repository/client/carina'
import { RESIDENCE_PATH } from '@/repository/residence'
import type { Reading } from '@/repository/system'

export type ResidenceRefusal = 'invalid' | 'unauthenticated' | 'notSaved'

export type ResidenceWrite = { state: 'ok' } | { state: ResidenceRefusal }

const REFUSALS: Partial<Record<number, ResidenceRefusal>> = {
  400: 'invalid',
  401: 'unauthenticated',
}

const readTheSettings = cache(async (): Promise<Reading<unknown>> => {
  try {
    const { data, response } = await carinaClient().GET(RESIDENCE_PATH)

    if (response.status === 401) {
      return { state: 'unauthenticated' }
    }

    return response.ok
      ? { state: 'ok', value: data?.data }
      : { state: 'unavailable' }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'unavailable' }
  }
})

async function readingOf<T>(
  read: (value: unknown) => T | null,
): Promise<Reading<T>> {
  const settings = await readTheSettings()

  if (settings.state !== 'ok') {
    return settings
  }

  const value = read(settings.value)

  return value ? { state: 'ok', value } : { state: 'unavailable' }
}

export async function getResidence(): Promise<Reading<Residence>> {
  return readingOf(residenceOf)
}

export async function getViewingSettings(): Promise<Reading<ViewingSettings>> {
  return readingOf(viewingSettingsOf)
}

export async function settleResidence(
  residence: Residence,
): Promise<ResidenceWrite> {
  try {
    const { response } = await carinaClient().PUT(RESIDENCE_PATH, {
      body: {
        postalCode: residence.postalCode,
        prefecture: residence.prefecture,
      },
    })

    if (response.ok) {
      return { state: 'ok' }
    }

    return { state: REFUSALS[response.status] ?? 'notSaved' }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'notSaved' }
  }
}

export async function switchViewing(
  change: ViewingSwitch,
): Promise<ViewingWrite> {
  try {
    const { response } = await carinaClient().PATCH(RESIDENCE_PATH, {
      body: viewingSwitchSent(change),
    })

    if (response.ok) {
      return { state: 'ok' }
    }

    return {
      state: response.status === 401 ? 'unauthenticated' : 'notSaved',
    }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'notSaved' }
  }
}

export async function carryOverViewing(
  held: ViewingSwitch,
): Promise<ViewingCarry> {
  const standing = await readingOf(viewingStandingOf)

  if (standing.state !== 'ok') {
    return 'failed'
  }

  if (standing.value.switchedAt !== null) {
    return 'alreadySwitched'
  }

  const written = await switchViewing(held)

  return written.state === 'ok' ? 'carried' : 'failed'
}

'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'

import type { Residence } from '@/lib/bml/receiver-info'
import {
  viewingHeldIn,
  type ViewingCarry,
  type ViewingSwitch,
  type ViewingWrite,
} from '@/lib/viewing'
import type { ResidenceWrite } from '@/repository/data-broadcast-settings'
import {
  carryOverViewing,
  settleResidence,
  switchViewing,
} from '@/repository/data-broadcast-settings'

const VIEWING = '/settings/viewing'

const SETTINGS = '/settings'

export async function settleTheResidence(
  residence: Residence,
): Promise<ResidenceWrite> {
  const result = await settleResidence(residence)

  if (result.state === 'ok') {
    revalidatePath(VIEWING)
  }

  return result
}

export async function switchTheViewing(
  change: ViewingSwitch,
): Promise<ViewingWrite> {
  const result = await switchViewing(change)

  if (result.state === 'ok') {
    revalidatePath(SETTINGS, 'layout')
  }

  return result
}

export async function carryOverViewingCookies(): Promise<ViewingCarry> {
  const jar = await cookies()
  const held = viewingHeldIn((name) => jar.get(name)?.value)

  if (held.names.length === 0) {
    return 'nothingHeld'
  }

  const carried =
    Object.keys(held.settings).length === 0
      ? 'nothingHeld'
      : await carryOverViewing(held.settings)

  if (carried === 'failed') {
    return carried
  }

  held.names.forEach((name) => jar.delete(name))

  if (carried === 'carried') {
    revalidatePath('/', 'layout')
  }

  return carried
}

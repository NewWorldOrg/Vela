'use server'

import { revalidatePath } from 'next/cache'

import type { Residence } from '@/lib/bml/receiver-info'
import type { ViewingSwitch, ViewingWrite } from '@/lib/viewing'
import type { ResidenceWrite } from '@/repository/data-broadcast-settings'
import {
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

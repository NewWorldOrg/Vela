'use server'

import { revalidatePath } from 'next/cache'

import type {
  EncodeRerun,
  EncodeSettingsDraft,
  EncodeWrite,
} from '@/repository/encode'
import {
  askEncodeMeasurement,
  callOffEncode,
  rerunEncodes,
  settleEncodeSettings,
} from '@/repository/encode'

const ENCODE = '/settings/encode'

export async function callOffJob(id: string): Promise<EncodeWrite> {
  const result = await callOffEncode(id)

  revalidatePath(ENCODE)

  return result
}

export async function rerunJobs(ids: string[]): Promise<EncodeRerun> {
  const result = await rerunEncodes(ids)

  revalidatePath(ENCODE)

  return result
}

export async function settleTheSettings(
  draft: EncodeSettingsDraft,
): Promise<EncodeWrite> {
  const result = await settleEncodeSettings(draft)

  revalidatePath(ENCODE)

  return result
}

export async function measureAgain(): Promise<EncodeWrite> {
  const result = await askEncodeMeasurement()

  revalidatePath(ENCODE)

  return result
}

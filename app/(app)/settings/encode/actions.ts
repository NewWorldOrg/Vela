'use server'

import { revalidatePath } from 'next/cache'

import type { EncodeSettingsDraft } from '@/lib/encode-settings'
import type {
  EncodeRemoval,
  EncodeRerun,
  EncodeWrite,
} from '@/repository/encode'
import {
  callOffEncode,
  defineDestination,
  defineProfile,
  removeDestination,
  removeProfile,
  rerunEncodes,
  reviseDestination,
  reviseProfile,
  settleAutoRun,
} from '@/repository/encode'
import type {
  EncodeDestinationDraft,
  EncodeProfileDraft,
} from '@/repository/encode-terms'

const ENCODE = '/settings/encode'

export async function addProfile(
  draft: EncodeProfileDraft,
): Promise<EncodeWrite> {
  const result = await defineProfile(draft)

  revalidatePath(ENCODE)

  return result
}

export async function addDestination(
  draft: EncodeDestinationDraft,
): Promise<EncodeWrite> {
  const result = await defineDestination(draft)

  revalidatePath(ENCODE)

  return result
}

export async function changeProfile(
  id: string,
  draft: EncodeProfileDraft,
): Promise<EncodeWrite> {
  const result = await reviseProfile(id, draft)

  revalidatePath(ENCODE)

  return result
}

export async function dropProfile(id: string): Promise<EncodeRemoval> {
  const result = await removeProfile(id)

  revalidatePath(ENCODE)

  return result
}

export async function changeDestination(
  id: string,
  draft: EncodeDestinationDraft,
): Promise<EncodeWrite> {
  const result = await reviseDestination(id, draft)

  revalidatePath(ENCODE)

  return result
}

export async function dropDestination(id: string): Promise<EncodeRemoval> {
  const result = await removeDestination(id)

  revalidatePath(ENCODE)

  return result
}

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

export async function settleTheAutoRun(
  automatically: boolean,
  mostCores: number,
): Promise<EncodeWrite> {
  const result = await settleAutoRun(automatically, mostCores)

  revalidatePath(ENCODE)

  return result
}

export async function settleTheSettings(
  draft: EncodeSettingsDraft,
): Promise<EncodeWrite> {
  return settleTheAutoRun(draft.automatically, draft.mostCores)
}

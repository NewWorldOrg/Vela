'use server'

import { revalidatePath } from 'next/cache'

import type { SkipThresholdWrite } from '@/repository/segments'
import { settleSkipThreshold } from '@/repository/segments'
import type {
  SpeechModelId,
  SpeechModelWrite,
} from '@/repository/speech-models'
import { chooseSpeechModel } from '@/repository/speech-models'

const SEGMENTS = '/settings/segments'

export async function settleTheSkipThreshold(
  threshold: number,
): Promise<SkipThresholdWrite> {
  const result = await settleSkipThreshold(threshold)

  if (result.state === 'ok') {
    revalidatePath(SEGMENTS)
  }

  return result
}

export async function chooseTheSpeechModel(
  id: SpeechModelId,
): Promise<SpeechModelWrite> {
  const result = await chooseSpeechModel(id)

  if (result.state === 'ok') {
    revalidatePath(SEGMENTS)
  }

  return result
}

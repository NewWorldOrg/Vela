'use server'

import { revalidatePath } from 'next/cache'

import type { SkipThresholdWrite } from '@/repository/segments'
import { settleSkipThreshold } from '@/repository/segments'
import type {
  SpeechModelId,
  SpeechModelWrite,
} from '@/repository/speech-models'
import {
  callOffSpeechModel,
  chooseSpeechModel,
  downloadSpeechModel,
  removeSpeechModel,
} from '@/repository/speech-models'

const SEGMENTS = '/settings/segments'

const ANSWERED_BY_CARINA: readonly SpeechModelWrite['state'][] = [
  'ok',
  'notFound',
  'conflict',
  'notDeleted',
]

export async function settleTheSkipThreshold(
  threshold: number,
): Promise<SkipThresholdWrite> {
  const result = await settleSkipThreshold(threshold)

  if (result.state === 'ok') {
    revalidatePath(SEGMENTS)
  }

  return result
}

async function readAgainOnceAnswered(
  write: Promise<SpeechModelWrite>,
): Promise<SpeechModelWrite> {
  const result = await write

  if (ANSWERED_BY_CARINA.includes(result.state)) {
    revalidatePath(SEGMENTS)
  }

  return result
}

export async function chooseTheSpeechModel(
  id: SpeechModelId,
): Promise<SpeechModelWrite> {
  return readAgainOnceAnswered(chooseSpeechModel(id))
}

export async function downloadTheSpeechModel(
  id: SpeechModelId,
): Promise<SpeechModelWrite> {
  return readAgainOnceAnswered(downloadSpeechModel(id))
}

export async function callOffTheSpeechModel(
  id: SpeechModelId,
): Promise<SpeechModelWrite> {
  return readAgainOnceAnswered(callOffSpeechModel(id))
}

export async function removeTheSpeechModel(
  id: SpeechModelId,
): Promise<SpeechModelWrite> {
  return readAgainOnceAnswered(removeSpeechModel(id))
}

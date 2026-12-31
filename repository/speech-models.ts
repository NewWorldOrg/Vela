import { unstable_rethrow } from 'next/navigation'

import { carinaClient } from '@/repository/client/carina'
import type { components } from '@/repository/client/schema'

type SpeechResponder = components['schemas']['SpeechResponder']
type SpeechModelResponder = components['schemas']['SpeechModelResponder']

const KNOWN = [
  'whisperLargeV3Turbo',
  'kanaria',
  'parakeetJa',
  'chibiAsr',
] as const

export type SpeechModelId = (typeof KNOWN)[number]

export type SpeechModelStanding =
  | { state: 'idle' }
  | { state: 'inUse'; recordings: number; heard: number }
  | { state: 'downloading'; received: number }
  | { state: 'failed'; reason: 'noSpace'; short: number }
  | { state: 'failed'; reason: 'unreachable' | 'notWritable' | 'damaged' }

export interface SpeechModel {
  id: SpeechModelId
  bytes: number
  standing: SpeechModelStanding
}

export interface SpeechModels {
  chosen: string
  models: SpeechModel[]
}

export type SpeechModelRefusal = 'unauthenticated' | 'notSaved'

export type SpeechModelWrite = { state: 'ok' } | { state: SpeechModelRefusal }

function isKnown(id: string): id is SpeechModelId {
  return (KNOWN as readonly string[]).includes(id)
}

function standingOf(
  model: SpeechModelResponder,
  speech: SpeechResponder,
): SpeechModelStanding {
  switch (model.state) {
    case 'inUse':
      return {
        state: 'inUse',
        recordings: Number(speech.recordings),
        heard: Number(speech.heard),
      }
    case 'downloading':
      return { state: 'downloading', received: Number(model.received ?? 0) }
    case 'failed':
      return model.failure === 'noSpace'
        ? { state: 'failed', reason: 'noSpace', short: Number(model.short) }
        : { state: 'failed', reason: model.failure ?? 'unreachable' }
    default:
      return { state: 'idle' }
  }
}

export function speechModelsOf(
  speech: SpeechResponder,
): SpeechModels | undefined {
  const models = speech.models.flatMap((model): SpeechModel[] =>
    isKnown(model.id)
      ? [
          {
            id: model.id,
            bytes: Number(model.bytes),
            standing: standingOf(model, speech),
          },
        ]
      : [],
  )

  return models.length > 0 ? { chosen: speech.chosen, models } : undefined
}

export async function chooseSpeechModel(
  speechModel: SpeechModelId,
): Promise<SpeechModelWrite> {
  try {
    const { response } = await carinaClient().PATCH('/api/segments/settings', {
      body: { speechModel },
    })

    if (response.ok) {
      return { state: 'ok' }
    }

    return { state: response.status === 401 ? 'unauthenticated' : 'notSaved' }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'notSaved' }
  }
}

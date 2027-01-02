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
  | { state: 'missing' | 'waiting' | 'checking' | 'ready' }
  | { state: 'downloading'; received: number }
  | { state: 'failed'; reason: 'noSpace'; short: number }
  | { state: 'failed'; reason: 'unreachable' | 'notWritable' | 'damaged' }
  | { state: 'inUse'; recordings: number; heard: number }

export interface SpeechModel {
  id: SpeechModelId
  bytes: number
  standing: SpeechModelStanding
}

export interface SpeechModels {
  chosen: string
  models: SpeechModel[]
}

export type SpeechModelRefusal =
  'unauthenticated' | 'notFound' | 'conflict' | 'notDeleted' | 'notSaved'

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
    case 'waiting':
    case 'checking':
    case 'ready':
      return { state: model.state }
    default:
      return { state: 'missing' }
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

type Refused =
  components['schemas']['BaseResponderOfSpeechModelRefusedResponder']

interface Answered {
  error?: unknown
  response: Response
}

function heldBackBy(error: unknown): SpeechModelRefusal {
  const refusal = (error as Refused | undefined)?.data?.refusal

  return refusal === 'notDeleted' ? 'notDeleted' : 'conflict'
}

function refusalOf({ error, response }: Answered): SpeechModelRefusal {
  switch (response.status) {
    case 401:
      return 'unauthenticated'
    case 404:
      return 'notFound'
    case 409:
      return heldBackBy(error)
    default:
      return 'notSaved'
  }
}

async function write(ask: () => Promise<Answered>): Promise<SpeechModelWrite> {
  try {
    const answered = await ask()

    return { state: answered.response.ok ? 'ok' : refusalOf(answered) }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'notSaved' }
  }
}

export async function chooseSpeechModel(
  speechModel: SpeechModelId,
): Promise<SpeechModelWrite> {
  return write(() =>
    carinaClient().PATCH('/api/segments/settings', { body: { speechModel } }),
  )
}

export async function downloadSpeechModel(
  id: SpeechModelId,
): Promise<SpeechModelWrite> {
  return write(() =>
    carinaClient().POST('/api/segments/speech-models/{id}/download', {
      params: { path: { id } },
    }),
  )
}

export async function callOffSpeechModel(
  id: SpeechModelId,
): Promise<SpeechModelWrite> {
  return write(() =>
    carinaClient().DELETE('/api/segments/speech-models/{id}/download', {
      params: { path: { id } },
    }),
  )
}

export async function removeSpeechModel(
  id: SpeechModelId,
): Promise<SpeechModelWrite> {
  return write(() =>
    carinaClient().DELETE('/api/segments/speech-models/{id}', {
      params: { path: { id } },
    }),
  )
}

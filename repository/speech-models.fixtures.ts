import type {
  SpeechModel,
  SpeechModelId,
  SpeechModelStanding,
  SpeechModels,
} from '@/repository/speech-models'

const BYTES: Record<SpeechModelId, number> = {
  whisperLargeV3Turbo: 574_041_195,
  kanaria: 286_500_000,
  parakeetJa: 433_000_000,
  chibiAsr: 30_000_000,
}

const ORDER: SpeechModelId[] = [
  'whisperLargeV3Turbo',
  'kanaria',
  'parakeetJa',
  'chibiAsr',
]

const EVERY_RECORDING: SpeechModelStanding = {
  state: 'inUse',
  recordings: 40,
  heard: 40,
}

function speechModels(
  chosen: SpeechModelId,
  standing: Partial<Record<SpeechModelId, SpeechModelStanding>>,
): SpeechModels {
  return {
    chosen,
    models: ORDER.map((id): SpeechModel => ({
      id,
      bytes: BYTES[id],
      standing: standing[id] ?? { state: 'idle' },
    })),
  }
}

export const WHISPER_IN_USE = speechModels('whisperLargeV3Turbo', {
  whisperLargeV3Turbo: EVERY_RECORDING,
})

export const KANARIA_DOWNLOADING = speechModels('kanaria', {
  whisperLargeV3Turbo: EVERY_RECORDING,
  kanaria: { state: 'downloading', received: 120_330_000 },
})

export const KANARIA_HEARING_AGAIN = speechModels('kanaria', {
  kanaria: { state: 'inUse', recordings: 40, heard: 12 },
})

export const KANARIA_WITHOUT_ROOM = speechModels('kanaria', {
  whisperLargeV3Turbo: EVERY_RECORDING,
  kanaria: { state: 'failed', reason: 'noSpace', short: 125_829_120 },
})

export const KANARIA_OUT_OF_REACH = speechModels('kanaria', {
  whisperLargeV3Turbo: EVERY_RECORDING,
  kanaria: { state: 'failed', reason: 'unreachable' },
})

export const KANARIA_DAMAGED = speechModels('kanaria', {
  whisperLargeV3Turbo: EVERY_RECORDING,
  kanaria: { state: 'failed', reason: 'damaged' },
})

export const KANARIA_NOT_WRITTEN = speechModels('kanaria', {
  whisperLargeV3Turbo: EVERY_RECORDING,
  kanaria: { state: 'failed', reason: 'notWritable' },
})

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
      standing: standing[id] ?? { state: 'missing' },
    })),
  }
}

const WAITING: SpeechModelStanding = { state: 'waiting' }

const READY: SpeechModelStanding = { state: 'ready' }

const KANARIA_ON_ITS_WAY: SpeechModelStanding = {
  state: 'downloading',
  received: 120_330_000,
}

const OUT_OF_REACH: SpeechModelStanding = {
  state: 'failed',
  reason: 'unreachable',
}

function besideWhisper(
  standing: Partial<Record<SpeechModelId, SpeechModelStanding>> = {},
): SpeechModels {
  return speechModels('whisperLargeV3Turbo', {
    whisperLargeV3Turbo: EVERY_RECORDING,
    ...standing,
  })
}

export const WHISPER_IN_USE = besideWhisper()

export const KANARIA_DOWNLOADING = besideWhisper({
  kanaria: KANARIA_ON_ITS_WAY,
  parakeetJa: WAITING,
})

export const KANARIA_ALMOST_DOWNLOADED = besideWhisper({
  kanaria: { state: 'downloading', received: BYTES.kanaria - 1 },
  parakeetJa: WAITING,
})

export const KANARIA_BEING_CHECKED_ALONE = besideWhisper({
  kanaria: { state: 'checking' },
})

export const KANARIA_BEING_CHECKED = besideWhisper({
  kanaria: { state: 'checking' },
  parakeetJa: { state: 'downloading', received: 0 },
})

export const KANARIA_READY = besideWhisper({ kanaria: READY })

export const KANARIA_WITHOUT_ROOM = besideWhisper({
  kanaria: { state: 'failed', reason: 'noSpace', short: 125_829_120 },
})

export const KANARIA_OUT_OF_REACH = besideWhisper({ kanaria: OUT_OF_REACH })

export const KANARIA_DAMAGED = besideWhisper({
  kanaria: { state: 'failed', reason: 'damaged' },
})

export const KANARIA_NOT_WRITTEN = besideWhisper({
  kanaria: { state: 'failed', reason: 'notWritable' },
})

const TWELVE_OF_FORTY: SpeechModelStanding = {
  state: 'inUse',
  recordings: 40,
  heard: 12,
}

export const KANARIA_HEARING_AGAIN = speechModels('kanaria', {
  whisperLargeV3Turbo: READY,
  kanaria: TWELVE_OF_FORTY,
  chibiAsr: READY,
})

export const KANARIA_HEARING_AGAIN_WHILE_ANOTHER_DOWNLOADS = speechModels(
  'kanaria',
  {
    whisperLargeV3Turbo: READY,
    kanaria: TWELVE_OF_FORTY,
    parakeetJa: { state: 'downloading', received: 0 },
  },
)

export const CHOSEN_MISSING = speechModels('whisperLargeV3Turbo', {})

export const CHOSEN_READY = speechModels('whisperLargeV3Turbo', {
  whisperLargeV3Turbo: READY,
})

export const CHOSEN_OUT_OF_REACH = speechModels('kanaria', {
  whisperLargeV3Turbo: EVERY_RECORDING,
  kanaria: OUT_OF_REACH,
})

export const CHOSEN_OUT_OF_REACH_WHILE_ANOTHER_DOWNLOADS = speechModels(
  'kanaria',
  {
    whisperLargeV3Turbo: EVERY_RECORDING,
    kanaria: OUT_OF_REACH,
    parakeetJa: { state: 'downloading', received: 0 },
  },
)

export const THE_LONGEST_NAME_IN_EVERY_STATE: SpeechModels[] = (
  [
    { state: 'missing' },
    WAITING,
    { state: 'downloading', received: BYTES.whisperLargeV3Turbo },
    { state: 'checking' },
    READY,
    EVERY_RECORDING,
    OUT_OF_REACH,
  ] satisfies SpeechModelStanding[]
).map((whisperLargeV3Turbo) =>
  speechModels('kanaria', { whisperLargeV3Turbo, kanaria: READY }),
)

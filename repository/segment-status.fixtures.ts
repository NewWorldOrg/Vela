import type {
  LearnedTheme,
  SegmentStatus,
  SkippableRecordings,
  SkippableThemes,
} from '@/repository/segment-status'
import type { SpeechModels } from '@/repository/speech-models'
import { WHISPER_IN_USE } from '@/repository/speech-models.fixtures'
import type { Reading } from '@/repository/system'

function preparing(progress: number): LearnedTheme {
  return { use: 'preparing', progress }
}

const IN_USE: LearnedTheme = { use: 'inUse', progress: 1 }

const PAUSED: LearnedTheme = { use: 'paused', progress: 0.95 }

const SKIPPABLE: SkippableRecordings = {
  recordings: 40,
  cm: 38,
  opening: { recordings: 14, byLearning: 0 },
  ending: { recordings: 17, byLearning: 0 },
}

const STATUS: SegmentStatus = {
  skippable: SKIPPABLE,
  learning: { opening: preparing(0.4), ending: preparing(0.93) },
  skipThreshold: 0.7,
  speech: WHISPER_IN_USE,
}

function read(changed: Partial<SegmentStatus> = {}): Reading<SegmentStatus> {
  return { state: 'ok', value: { ...STATUS, ...changed } }
}

function withLearned(
  { recordings }: SkippableThemes,
  byLearning: number,
): SkippableThemes {
  return { recordings: recordings + byLearning, byLearning }
}

function learnedPlaces(
  opening: number,
  ending: number,
): Pick<SegmentStatus, 'skippable'> {
  return {
    skippable: {
      ...SKIPPABLE,
      opening: withLearned(SKIPPABLE.opening, opening),
      ending: withLearned(SKIPPABLE.ending, ending),
    },
  }
}

export const LEARNING_UNDER_WAY = read()

export const NOTHING_CAN_LISTEN = read({ speech: undefined })

export function speechAs(speech: SpeechModels): Reading<SegmentStatus> {
  return read({ speech })
}

export const LEARNING_NOT_BEGUN = read({
  learning: { opening: preparing(0), ending: preparing(0) },
})

export const LEARNED_ENDING_IN_USE = read({
  ...learnedPlaces(0, 7),
  learning: { opening: preparing(0.6), ending: IN_USE },
})

export const LEARNED_ENDING_WITH_THE_UNSURE = read({
  ...learnedPlaces(0, 7),
  learning: { opening: preparing(0.6), ending: IN_USE },
  skipThreshold: 0.5,
})

export const LEARNED_BOTH_IN_USE = read({
  ...learnedPlaces(3, 7),
  learning: { opening: IN_USE, ending: IN_USE },
})

export const LEARNED_ENDING_PAUSED = read({
  learning: { opening: preparing(0.7), ending: PAUSED },
})

export const NOTHING_RECORDED = read({
  skippable: {
    recordings: 0,
    cm: 0,
    opening: { recordings: 0, byLearning: 0 },
    ending: { recordings: 0, byLearning: 0 },
  },
  learning: { opening: preparing(0), ending: preparing(0) },
})

export const SEGMENT_STATUS_UNREAD: Reading<SegmentStatus> = {
  state: 'unavailable',
}

export const SEGMENT_STATUS_SIGNED_OUT: Reading<SegmentStatus> = {
  state: 'unauthenticated',
}

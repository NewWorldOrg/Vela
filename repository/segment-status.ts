import { unstable_rethrow } from 'next/navigation'

import { carinaClient } from '@/repository/client/carina'
import type { components } from '@/repository/client/schema'
import { speechModelsOf, type SpeechModels } from '@/repository/speech-models'
import type { Reading } from '@/repository/system'

type SegmentStatusResponder = components['schemas']['SegmentStatusResponder']
type SkippableResponder = components['schemas']['SkippableResponder']
type SkippableThemeResponder = components['schemas']['SkippableThemeResponder']
type LearnedThemeResponder = components['schemas']['LearnedThemeResponder']

export interface SkippableThemes {
  recordings: number
  byLearning: number
}

export interface SkippableRecordings {
  recordings: number
  cm: number
  opening: SkippableThemes
  ending: SkippableThemes
}

export interface LearnedTheme {
  use: components['schemas']['LearnedUse']
  progress: number
}

export interface ThemeLearning {
  opening: LearnedTheme
  ending: LearnedTheme
}

export interface SegmentStatus {
  skippable: SkippableRecordings
  learning: ThemeLearning
  skipThreshold: number
  speech?: SpeechModels
}

function themesOf(themes: SkippableThemeResponder): SkippableThemes {
  return {
    recordings: Number(themes.recordings),
    byLearning: Number(themes.byLearning),
  }
}

function skippableOf(skippable: SkippableResponder): SkippableRecordings {
  return {
    recordings: Number(skippable.recordings),
    cm: Number(skippable.cm),
    opening: themesOf(skippable.opening),
    ending: themesOf(skippable.ending),
  }
}

function learnedOf(theme: LearnedThemeResponder): LearnedTheme {
  return { use: theme.use, progress: Number(theme.progress) }
}

function statusOf(status: SegmentStatusResponder): SegmentStatus {
  const { learning } = status

  return {
    skippable: skippableOf(status.skippable),
    learning: {
      opening: learnedOf(learning.opening),
      ending: learnedOf(learning.ending),
    },
    skipThreshold: Number(status.skipThreshold.current),
    speech: speechModelsOf(status.speech),
  }
}

export async function getSegmentStatus(): Promise<Reading<SegmentStatus>> {
  try {
    const { data, response } = await carinaClient().GET('/api/segments/status')

    if (response.status === 401) {
      return { state: 'unauthenticated' }
    }

    const status = data?.data

    if (!status) {
      return { state: 'unavailable' }
    }

    return { state: 'ok', value: statusOf(status) }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'unavailable' }
  }
}

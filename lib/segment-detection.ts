import { NOT_YET_IN_THIS_BUILD } from '@/lib/not-yet-in-this-build'
import { signedOut } from '@/lib/signed-out'
import { couldNot } from '@/lib/try-again'
import type {
  LearnedTheme,
  SkippableThemes,
  ThemeLearning,
} from '@/repository/segment-status'
import type { SkipThresholdRefusal } from '@/repository/segments'

export type Theme = 'OP' | 'ED'

const NO_RECORDINGS = '録画なし'

export const SKIPPABLE_EXPLAINED =
  'CM や OP・ED が無い番組もあります。2 話録って OP・ED の映像が同じなら、2 話ともボタンが出ます。アニメは、OP・ED が 90 秒なら 1 話だけでも出ます。'

export const LEARNING_EXPLAINED =
  '録画したアニメから、OP・ED の見分け方を学習しています。アニメを録画するほど進みます。100% になると、OP・ED のボタンが出るアニメが増えます。そこまで数か月かかることがあります。'

const THRESHOLD_WITHOUT_THE_UNSURE = 0.7

const THRESHOLD_WITH_THE_UNSURE = 0.5

export function skippableRecordingsOf(
  recordings: number,
  skippable: number,
): string {
  return recordings === 0
    ? NO_RECORDINGS
    : `全 ${recordings} 件中 ${skippable} 件`
}

export function foundByLearningOf({
  byLearning,
}: SkippableThemes): string | undefined {
  return byLearning === 0
    ? undefined
    : `うち ${byLearning} 件は学習で見つけた分`
}

function percentReached(progress: number): string {
  return `${Math.floor(Number((progress * 100).toFixed(6)))}%`
}

export function learnedOf({ use, progress }: LearnedTheme): string {
  switch (use) {
    case 'inUse':
      return '学習の結果を使用中'
    case 'preparing':
    case 'paused':
      return `学習中 ${percentReached(progress)}`
    default:
      return NOT_YET_IN_THIS_BUILD
  }
}

export function pausedOf({ use }: LearnedTheme): string | undefined {
  return use === 'paused'
    ? '間違った所に出ないように、学習で見つけた分のボタンは止めています。100% になると、自動でまた出ます。'
    : undefined
}

export function themesInUse({ opening, ending }: ThemeLearning): string {
  const themes: [Theme, LearnedTheme][] = [
    ['OP', opening],
    ['ED', ending],
  ]

  return themes
    .filter(([, { use }]) => use === 'inUse')
    .map(([theme]) => theme)
    .join('・')
}

export function showsTheUnsure(skipThreshold: number): boolean {
  return skipThreshold < THRESHOLD_WITHOUT_THE_UNSURE
}

export function skipThresholdFor(showTheUnsure: boolean): number {
  return showTheUnsure
    ? THRESHOLD_WITH_THE_UNSURE
    : THRESHOLD_WITHOUT_THE_UNSURE
}

export function skipThresholdRefusalOf(refusal: SkipThresholdRefusal): string {
  return refusal === 'unauthenticated'
    ? signedOut('保存')
    : couldNot('保存できませんでした')
}

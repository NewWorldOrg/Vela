import { NOT_YET_IN_THIS_BUILD, shapeFor } from '@/lib/not-yet-in-this-build'
import { QUALITY_LEVEL_LABEL, QUALITY_PILL_LABEL } from '@/lib/quality'
import { diskSaid } from '@/lib/storage'
import type {
  QualityLevel,
  Recording,
  RecordingDetail,
} from '@/repository/recordings'
import type { RecordingDisk } from '@/repository/storage'

const RECORDING_ID = /^[0-9a-f]{32}$/i

const NO_RECORDING = /^0{32}$/

export function isRecordingId(text: string): boolean {
  return RECORDING_ID.test(text) && !NO_RECORDING.test(text)
}

export const RECORDING_STATE_FILTERS = [
  '問題のある録画',
  '尻切れ・失敗',
  '未計測',
] as const

const NOT_MOVED_FROM = '移動できなかった録画:'

export function notMovedFrom(disk: string): string {
  return `${NOT_MOVED_FROM}${disk}`
}

export function diskNotMovedFrom(
  state: string | undefined,
): string | undefined {
  return state?.startsWith(NOT_MOVED_FROM)
    ? state.slice(NOT_MOVED_FROM.length) || undefined
    : undefined
}

export function notMovedHref(disk: string): string {
  return `/library?state=${encodeURIComponent(notMovedFrom(disk))}`
}

export function narrowsToAState(state: string): boolean {
  return (
    (RECORDING_STATE_FILTERS as readonly string[]).includes(state) ||
    diskNotMovedFrom(state) !== undefined
  )
}

export function recordingStateChoices(
  state: string | undefined,
  disks?: readonly RecordingDisk[],
): { value: string; label: string }[] {
  const plain = RECORDING_STATE_FILTERS.map((one) => ({
    value: one,
    label: one,
  }))
  const disk = diskNotMovedFrom(state)

  return disk === undefined
    ? plain
    : [
        ...plain,
        {
          value: notMovedFrom(disk),
          label: `${diskSaid(disk, disks)} から移動できなかった録画`,
        },
      ]
}

export interface RecordingQualityShape {
  variant: 'ok' | 'warn' | 'err' | 'mute'
  label: string
  saying?: string
}

export const RECORDING_QUALITY_SHAPES: Record<
  QualityLevel,
  RecordingQualityShape
> = {
  good: { variant: 'ok', label: QUALITY_LEVEL_LABEL.good },
  warning: { variant: 'warn', label: QUALITY_LEVEL_LABEL.warn },
  mayNotBeWatchable: {
    variant: 'err',
    label: QUALITY_PILL_LABEL.bad,
    saying: QUALITY_LEVEL_LABEL.bad,
  },
}

const RECORDING_QUALITY_NOT_YET_KNOWN: RecordingQualityShape = {
  variant: 'mute',
  label: NOT_YET_IN_THIS_BUILD,
}

export function recordingQualityShapeOf(
  level: QualityLevel | undefined,
): RecordingQualityShape {
  return level === undefined
    ? RECORDING_QUALITY_NOT_YET_KNOWN
    : shapeFor(RECORDING_QUALITY_SHAPES, level, RECORDING_QUALITY_NOT_YET_KNOWN)
}

export interface UnfinishedDeletionShape {
  label: string
  detail?: string
}

export function unfinishedDeletionShapeOf(
  recording: Pick<Recording, 'unfinishedDeletion'>,
): UnfinishedDeletionShape | undefined {
  const left = recording.unfinishedDeletion

  if (left === undefined) {
    return undefined
  }

  return {
    label: '削除未完了',
    detail:
      left.filesLeft === undefined
        ? undefined
        : `残り ${left.filesLeft} ファイル`,
  }
}

export function inProgressFirst<T extends Pick<Recording, 'outcome'>>(
  recordings: readonly T[],
): T[] {
  return [
    ...recordings.filter((one) => one.outcome === 'recording'),
    ...recordings.filter((one) => one.outcome !== 'recording'),
  ]
}

export function isLeftScrambled(recording: Pick<Recording, 'leftScrambled'>) {
  return recording.leftScrambled === true
}

export function playsInBrowser(
  recording: Pick<
    Recording,
    'outcome' | 'fileMissing' | 'leftScrambled' | 'sizeBytes'
  >,
) {
  return (
    (recording.outcome !== 'failed' || (recording.sizeBytes ?? 0) > 0) &&
    recording.outcome !== 'recording' &&
    !recording.fileMissing &&
    !isLeftScrambled(recording)
  )
}

export function minutesMovedLater(
  promisedEnd: string,
  currentEnd: string,
): number | undefined {
  const moved = new Date(currentEnd).getTime() - new Date(promisedEnd).getTime()

  return moved > 0 ? Math.ceil(moved / 60_000) : undefined
}

export function scrambledPercent(detail: RecordingDetail) {
  return ((detail.scrambledShare ?? 0) * 100).toFixed(1)
}

export function thumbnailRemakeSaying(queued: number, left: number): string {
  if (left === 0) {
    return `${queued} 件のサムネイルを作り直します。`
  }

  if (queued === 0) {
    return `${left} 件のサムネイルを再生成できませんでした。`
  }

  return `${queued} 件のサムネイルを作り直します、${left} 件はできませんでした。`
}

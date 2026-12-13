import type { components } from '@/repository/client/schema'
import type { StateTerm } from '@/lib/state-terms'

export type EncodeJobStatus = components['schemas']['EncodeJobStatus']
export type EncodeStanding = components['schemas']['EncodeStanding']
export type EncodeCodec = components['schemas']['EncodeCodec']
export type EncodeResolution = components['schemas']['EncodeResolution']
export type Deinterlace = components['schemas']['Deinterlace']
export type EncodeEncoder = components['schemas']['EncodeEncoder']
export type EncodeSwerve = NonNullable<components['schemas']['EncodeSwerve']>
export type EncodeRemake = NonNullable<components['schemas']['EncodeRemake']>
export type EncodeFailure = components['schemas']['EncodeFailure']
export type EncodeRemoved = components['schemas']['EncodeRemoval']
export type EncodeRerunOutcome = components['schemas']['EncodeRerunOutcome']
export type EncodeSubject = NonNullable<
  components['schemas']['RecordingOutcome']
>
export type WhereArtefactsGo = components['schemas']['EncodeUnaskedStanding']

export const ENCODE_JOB_STATUSES: EncodeJobStatus[] = [
  'queued',
  'running',
  'completed',
  'failed',
  'cancelled',
]

export const STATUS_LABEL: Record<EncodeJobStatus, string> = {
  queued: '待機中',
  running: '実行中',
  completed: '完了',
  failed: '失敗',
  cancelled: '中止',
}

export const STANDING_LABEL: Record<EncodeStanding, string> = {
  notEncoded: '未実施',
  queued: STATUS_LABEL.queued,
  running: STATUS_LABEL.running,
  completed: STATUS_LABEL.completed,
  failed: STATUS_LABEL.failed,
}

export const CODEC_LABEL: Record<EncodeCodec, string> = {
  h264: 'H.264',
  h265: 'H.265',
}

export function codecThisBuildKnows(
  said: string | null | undefined,
): EncodeCodec | undefined {
  return (Object.keys(CODEC_LABEL) as EncodeCodec[]).find((one) => one === said)
}

export const RESOLUTION_LABEL: Record<EncodeResolution, string> = {
  asSource: 'ソースのまま',
  fullHd: '1920×1080(フル HD)',
  hd: '1280×720(HD)',
}

export const DEINTERLACE_LABEL: Record<Deinterlace, string> = {
  leave: '解除しない',
  everyFrame: '30p',
  everyField: '60p',
}

export const ENCODER_LABEL: Record<EncodeEncoder, string> = {
  software: 'ソフトウェア',
  vaapi: 'VAAPI',
  nvenc: 'NVENC',
}

export const SWERVE_LABEL: Record<EncodeSwerve, string> = {
  theCardIsOutOfReach: 'GPU に到達できない',
  theCardCannotDoThisCodec: 'GPU がこのコーデックに非対応',
  theProcessorCannotDoThisCodec: 'CPU がこのコーデックに非対応',
}

export const REMAKE_LABEL: Record<EncodeRemake, string> = {
  largerThanTheSource: '元より大きいため作り直し',
  stillLargerThanTheSource: '作り直しても元より大きい',
  noSmallerTheSecondTime: '作り直しても元より大きい',
}

export const FAILURE_LABEL: Record<EncodeFailure, string> = {
  ffmpegExitedNonZero: 'ffmpeg 非0終了',
  notEnoughRoom: '容量不足',
  sourceMissing: '元ファイル不在',
  capabilityUnavailable: '機能不足',
  timedOut: 'タイムアウト',
  destinationCollision: '出力先の衝突',
  headTooFar: '頭出しが遠すぎる',
  endingNotKept: '結果を記録できず',
  interrupted: '中断',
}

export const STALLED_LABEL = '停滞'

export const REPLACED_LABEL = '置換済み'

export const REPLACED_IN_FULL = '置き換え済み'

export const RETIRED_LABEL = '退役'

export const NOWHERE_SETTLED_TERMS: Record<
  Exclude<WhereArtefactsGo, 'settled'>,
  StateTerm
> = {
  nothingIsDefined: {
    label: '未定義',
    explanation: '保存先が 1 つもなく、自動実行がジョブを登録しない状態。',
  },
  moreThanOneIsOffered: {
    label: '複数あり',
    explanation: '保存先が 2 つ以上あり、自動実行がジョブを登録しない状態。',
  },
  theProfileIsNotOffered: {
    label: '退役済み',
    explanation:
      '保存先の既定のプロファイルが退役していて、自動実行がジョブを登録しない状態。',
  },
}

export const NOT_ASKED_FOR_LABEL = '対象外'

export const NOT_ASKED_FOR_SAYING = '自動実行の対象外'

export const NOT_ENCODED_SAYING = 'まだエンコードしていません'

export const REMOVAL_LABEL: Record<EncodeRemoved, string> = {
  deleted: '削除しました',
  retired: '退役させました',
}

export const RECORDING_REMOVED_LABEL = '録画削除済み'

export const LABEL_LONGEST = 64

export const RATE_CONTROL_FINEST = 0

export const RATE_CONTROL_COARSEST = 51

export const FEWEST_CORES = 1

function options<K extends string>(
  labels: Record<K, string>,
): { value: K; label: string }[] {
  return (Object.keys(labels) as K[]).map((value) => ({
    value,
    label: labels[value],
  }))
}

export const CODEC_OPTIONS = options(CODEC_LABEL)

export const RESOLUTION_OPTIONS = options(RESOLUTION_LABEL)

export const DEINTERLACE_OPTIONS = options(DEINTERLACE_LABEL)

export const STATUS_OPTIONS = options(STATUS_LABEL)

export interface EncodeProfileDraft {
  label: string
  codec: EncodeCodec
  resolution: EncodeResolution
  deinterlace: Deinterlace
  rateFactor: number
  quantiser: number
}

export interface EncodeDestinationDraft {
  label: string
  outputRoot: string
  defaultProfileId: string
}

export type EncodeProfileDefaults = Omit<EncodeProfileDraft, 'label'>

export const PROFILE_DRAFT_DEFAULTS: EncodeProfileDefaults = {
  codec: 'h264',
  resolution: 'asSource',
  deinterlace: 'everyField',
  rateFactor: 20,
  quantiser: 26,
}

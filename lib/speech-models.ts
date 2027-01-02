import { signedOut } from '@/lib/signed-out'
import { couldNot } from '@/lib/try-again'
import type {
  SpeechModel,
  SpeechModelId,
  SpeechModelRefusal,
  SpeechModelStanding,
  SpeechModels,
} from '@/repository/speech-models'

interface Introduction {
  name: string
  maker: string
  accuracy: '高い' | 'ふつう' | '低い'
  time: '短い' | '長い'
}

export const SPEECH_MODEL: Record<SpeechModelId, Introduction> = {
  whisperLargeV3Turbo: {
    name: 'Whisper large-v3-turbo',
    maker: 'OpenAI（米国）',
    accuracy: 'ふつう',
    time: '長い',
  },
  kanaria: {
    name: 'Kanaria',
    maker: '株式会社 Parakeet（日本）',
    accuracy: '高い',
    time: '短い',
  },
  parakeetJa: {
    name: 'Parakeet 日本語版',
    maker: 'NVIDIA（米国）',
    accuracy: 'ふつう',
    time: '短い',
  },
  chibiAsr: {
    name: 'chibi-asr',
    maker: 'Simulacra（日本）',
    accuracy: '低い',
    time: '短い',
  },
}

export const SPEECH_MODELS_EXPLAINED =
  'CM の前後の話し声を文字にして、CM かどうかを見分けています。ダウンロードしたモデルから選べます。替えると、これまでの録画も聞き取り直します。まだ聞き取り直していない録画では、前のモデルの結果を使います。音声をサーバーの外へ送ることはありません。'

const BYTES_IN_AN_MB = 1024 ** 2

export function megabytesOf(bytes: number): string {
  return `${Math.ceil(bytes / BYTES_IN_AN_MB)} MB`
}

export function percentDownloaded(received: number, bytes: number): number {
  return Math.min(100, Math.floor((received / bytes) * 100))
}

export function heardSoFarOf(
  { id, standing }: SpeechModel,
  chosen: string,
): string | undefined {
  return id === chosen &&
    standing.state === 'inUse' &&
    standing.heard < standing.recordings
    ? `録画を聞き取り中（${standing.recordings} 件中 ${standing.heard} 件が済み）`
    : undefined
}

export type SpeechModelPress = 'download' | 'callOff' | 'tryAgain' | 'remove'

export function pressOf(
  { id, standing }: SpeechModel,
  chosen: string,
): SpeechModelPress | undefined {
  switch (standing.state) {
    case 'missing':
      return 'download'
    case 'waiting':
    case 'downloading':
      return 'callOff'
    case 'failed':
      return 'tryAgain'
    case 'ready':
      return id === chosen ? undefined : 'remove'
    default:
      return undefined
  }
}

export function canBeChosen(
  { id, standing }: SpeechModel,
  chosen: string,
): boolean {
  return (
    id === chosen || standing.state === 'ready' || standing.state === 'inUse'
  )
}

export function tabStopOf({
  chosen,
  models,
}: SpeechModels): SpeechModelId | undefined {
  const stop =
    models.find(({ id }) => id === chosen) ??
    models.find((model) => canBeChosen(model, chosen))

  return stop?.id
}

const ON_ITS_WAY: readonly SpeechModelStanding['state'][] = [
  'waiting',
  'downloading',
  'checking',
]

export function isStillMoving({ chosen, models }: SpeechModels): boolean {
  return models.some(
    ({ id, standing }) =>
      ON_ITS_WAY.includes(standing.state) ||
      (id === chosen && standing.state === 'missing'),
  )
}

export function hasFailed({ chosen, models }: SpeechModels): boolean {
  return models.some(
    ({ id, standing }) => id === chosen && standing.state === 'failed',
  )
}

export function isStillHearing({ chosen, models }: SpeechModels): boolean {
  return models.some((model) => heardSoFarOf(model, chosen) !== undefined)
}

export function whyNotDownloaded(
  standing: Extract<SpeechModelStanding, { state: 'failed' }>,
): string {
  switch (standing.reason) {
    case 'noSpace':
      return `サーバーの空きが ${megabytesOf(standing.short)} 足りません。`
    case 'unreachable':
      return 'ダウンロード元につながりませんでした。'
    case 'notWritable':
      return 'サーバーに保存できませんでした。'
    case 'damaged':
      return 'ダウンロードしたファイルが壊れていました。'
  }
}

export type SpeechModelAsked = '保存' | 'ダウンロード' | '中止' | '削除'

function heldBack(asked: SpeechModelAsked): string {
  switch (asked) {
    case '保存':
      return '選んだモデルがまだ使えないため、保存できませんでした。'
    case '削除':
      return '削除できませんでした。使用中かダウンロード中になっていないかを確認してください。'
    default:
      return couldNot(`${asked}できませんでした`)
  }
}

export function speechModelRefusalOf(
  refusal: SpeechModelRefusal,
  asked: SpeechModelAsked,
): string {
  switch (refusal) {
    case 'unauthenticated':
      return signedOut(asked)
    case 'notFound':
      return `このモデルが見つからないため、${asked}できませんでした。`
    case 'conflict':
      return heldBack(asked)
    case 'notDeleted':
      return couldNot('サーバーのファイルを削除できませんでした')
    case 'notSaved':
      return couldNot(`${asked}できませんでした`)
  }
}

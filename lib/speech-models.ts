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
  'CM の前後の話し声を文字にして、CM かどうかを見分けています。替えると、ダウンロードが終わってから切り替わります。これまでの録画も聞き取り直します。まだ聞き取り直していない録画では、前のモデルの結果を使います。音声をサーバーの外へ送ることはありません。'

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

export function isStillMoving({ chosen, models }: SpeechModels): boolean {
  return models.some(
    (model) =>
      model.id === chosen &&
      (model.standing.state === 'idle' ||
        model.standing.state === 'downloading' ||
        heardSoFarOf(model, chosen) !== undefined),
  )
}

export function hasFailed({ chosen, models }: SpeechModels): boolean {
  return models.some(
    ({ id, standing }) => id === chosen && standing.state === 'failed',
  )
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

export function speechModelRefusalOf(refusal: SpeechModelRefusal): string {
  return refusal === 'unauthenticated'
    ? signedOut('保存')
    : couldNot('保存できませんでした')
}

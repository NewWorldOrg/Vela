import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  canBeChosen,
  hasFailed,
  heardSoFarOf,
  isStillHearing,
  isStillMoving,
  megabytesOf,
  percentDownloaded,
  pressOf,
  speechModelRefusalOf,
  tabStopOf,
  whyNotDownloaded,
} from '@/lib/speech-models'
import type {
  SpeechModels,
  SpeechModelStanding,
} from '@/repository/speech-models'

const MB = 1024 ** 2

function whisper(standing: SpeechModelStanding, chosen = true) {
  return {
    chosen: chosen ? 'whisperLargeV3Turbo' : 'kanaria',
    models: [{ id: 'whisperLargeV3Turbo' as const, bytes: 100, standing }],
  }
}

function heardByWhisper(standing: SpeechModelStanding): string | undefined {
  const { chosen, models } = whisper(standing)

  return heardSoFarOf(models[0], chosen)
}

const FAILED: SpeechModelStanding = { state: 'failed', reason: 'unreachable' }

const IN_USE: SpeechModelStanding = {
  state: 'inUse',
  recordings: 40,
  heard: 40,
}

const EVERY_STANDING: SpeechModelStanding[] = [
  { state: 'missing' },
  { state: 'waiting' },
  { state: 'downloading', received: 1 },
  FAILED,
  { state: 'checking' },
  { state: 'ready' },
  IN_USE,
]

function forEveryStanding<T>(
  ask: (model: SpeechModels['models'][number], chosen: string) => T,
  chosen: boolean,
): Record<string, T> {
  return Object.fromEntries(
    EVERY_STANDING.map((standing) => {
      const speech = whisper(standing, chosen)

      return [standing.state, ask(speech.models[0], speech.chosen)]
    }),
  )
}

const KANARIA_FAILED_WHILE_WHISPER_IS_IN_USE: SpeechModels = {
  chosen: 'kanaria',
  models: [
    {
      id: 'whisperLargeV3Turbo',
      bytes: 100,
      standing: { state: 'inUse', recordings: 40, heard: 12 },
    },
    { id: 'kanaria', bytes: 100, standing: FAILED },
  ],
}

test('a size is rounded up to the megabyte', () => {
  assert.equal(megabytesOf(574_041_195), '548 MB')
  assert.equal(megabytesOf(1), '1 MB')
  assert.equal(megabytesOf(120 * MB), '120 MB')
})

test('a download that has not ended never reads 100%', () => {
  assert.equal(percentDownloaded(0, 1000), 0)
  assert.equal(percentDownloaded(999, 1000), 99)
  assert.equal(percentDownloaded(1000, 1000), 100)
})

test('how far it has heard is told only until every recording is done', () => {
  assert.equal(
    heardByWhisper({ state: 'inUse', recordings: 40, heard: 12 }),
    '録画を聞き取り中（40 件中 12 件が済み）',
  )
  assert.equal(
    heardByWhisper({ state: 'inUse', recordings: 40, heard: 40 }),
    undefined,
  )
  assert.equal(heardByWhisper({ state: 'ready' }), undefined)
})

test('a model in use that is not the chosen one hears no recording again, so it tells nothing and does not move', () => {
  const { chosen, models } = KANARIA_FAILED_WHILE_WHISPER_IS_IN_USE

  assert.equal(heardSoFarOf(models[0], chosen), undefined)
  assert.equal(isStillMoving(KANARIA_FAILED_WHILE_WHISPER_IS_IN_USE), false)
  assert.equal(isStillHearing(KANARIA_FAILED_WHILE_WHISPER_IS_IN_USE), false)
})

test('the screen reads again while any model is on its way', () => {
  for (const chosen of [true, false]) {
    assert.equal(isStillMoving(whisper({ state: 'waiting' }, chosen)), true)
    assert.equal(
      isStillMoving(whisper({ state: 'downloading', received: 1 }, chosen)),
      true,
    )
    assert.equal(isStillMoving(whisper({ state: 'checking' }, chosen)), true)
  }
})

test('a missing model is on its way only when it is the chosen one, which Carina downloads by itself', () => {
  assert.equal(isStillMoving(whisper({ state: 'missing' })), true)
  assert.equal(isStillMoving(whisper({ state: 'missing' }, false)), false)
})

const HEARING: SpeechModelStanding = {
  state: 'inUse',
  recordings: 40,
  heard: 12,
}

test('the chosen model is still hearing until every recording is done', () => {
  assert.equal(isStillHearing(whisper(HEARING)), true)
  assert.equal(isStillHearing(whisper(HEARING, false)), false)
  assert.equal(isStillHearing(whisper(IN_USE)), false)
  assert.equal(isStillHearing(whisper({ state: 'ready' })), false)
})

test('hearing recordings again is told apart from a model on its way, which is read again sooner', () => {
  assert.equal(isStillMoving(whisper(HEARING)), false)
  assert.equal(hasFailed(whisper(HEARING)), false)
})

test('the screen rests once no model is on its way and every recording is heard', () => {
  for (const standing of [
    IN_USE,
    { state: 'ready' },
  ] satisfies SpeechModelStanding[]) {
    assert.equal(isStillMoving(whisper(standing)), false)
    assert.equal(hasFailed(whisper(standing)), false)
    assert.equal(isStillHearing(whisper(standing)), false)
  }
})

test('a failed download is not moving, but Carina tries it again by itself, so it is told apart from rest', () => {
  assert.equal(isStillMoving(whisper(FAILED)), false)
  assert.equal(hasFailed(whisper(FAILED)), true)
  assert.equal(hasFailed(KANARIA_FAILED_WHILE_WHISPER_IS_IN_USE), true)
})

test('a failed download that is not the chosen one waits for a person, so nothing is read again', () => {
  assert.equal(isStillMoving(whisper(FAILED, false)), false)
  assert.equal(hasFailed(whisper(FAILED, false)), false)
})

test('a model can be chosen once it is downloaded and verified, and the chosen one always', () => {
  assert.deepEqual(forEveryStanding(canBeChosen, false), {
    missing: false,
    waiting: false,
    downloading: false,
    failed: false,
    checking: false,
    ready: true,
    inUse: true,
  })
  assert.ok(Object.values(forEveryStanding(canBeChosen, true)).every(Boolean))
})

test('each state offers the one press that answers it', () => {
  assert.deepEqual(forEveryStanding(pressOf, false), {
    missing: 'download',
    waiting: 'callOff',
    downloading: 'callOff',
    failed: 'tryAgain',
    checking: undefined,
    ready: 'remove',
    inUse: undefined,
  })
})

test('the chosen model is never offered for removal', () => {
  const offered = forEveryStanding(pressOf, true)

  assert.equal(offered.ready, undefined)
  assert.equal(offered.inUse, undefined)
  assert.equal(offered.downloading, 'callOff')
})

test('the keyboard enters the list at the chosen model, or at the first that can be chosen', () => {
  const two = (chosen: string): SpeechModels => ({
    chosen,
    models: [
      { id: 'whisperLargeV3Turbo', bytes: 100, standing: { state: 'missing' } },
      { id: 'kanaria', bytes: 100, standing: { state: 'ready' } },
    ],
  })

  assert.equal(tabStopOf(two('whisperLargeV3Turbo')), 'whisperLargeV3Turbo')
  assert.equal(tabStopOf(two('kanaria')), 'kanaria')
  assert.equal(tabStopOf(two('laterModel')), 'kanaria')
})

test('a press that did not work says what was not done', () => {
  assert.equal(
    speechModelRefusalOf('notSaved', '保存'),
    '保存できませんでした。時間をおいてからもう一度お試しください。',
  )
  assert.equal(
    speechModelRefusalOf('notSaved', 'ダウンロード'),
    'ダウンロードできませんでした。時間をおいてからもう一度お試しください。',
  )
  assert.equal(
    speechModelRefusalOf('unauthenticated', '中止'),
    'サインインが切れているため、中止できませんでした。',
  )
  assert.equal(
    speechModelRefusalOf('notFound', '削除'),
    'このモデルが見つからないため、削除できませんでした。',
  )
})

test('a model whose state moved meanwhile says why it could not be chosen or removed', () => {
  assert.equal(
    speechModelRefusalOf('conflict', '保存'),
    '選んだモデルがまだ使えないため、保存できませんでした。',
  )
  assert.equal(
    speechModelRefusalOf('conflict', '削除'),
    '削除できませんでした。使用中かダウンロード中になっていないかを確認してください。',
  )
  assert.equal(
    speechModelRefusalOf('notDeleted', '削除'),
    'サーバーのファイルを削除できませんでした。時間をおいてからもう一度お試しください。',
  )
})

test('why it was not downloaded is said in one sentence', () => {
  assert.equal(
    whyNotDownloaded({ state: 'failed', reason: 'noSpace', short: 120 * MB }),
    'サーバーの空きが 120 MB 足りません。',
  )
  assert.equal(
    whyNotDownloaded({ state: 'failed', reason: 'unreachable' }),
    'ダウンロード元につながりませんでした。',
  )
  assert.equal(
    whyNotDownloaded({ state: 'failed', reason: 'notWritable' }),
    'サーバーに保存できませんでした。',
  )
  assert.equal(
    whyNotDownloaded({ state: 'failed', reason: 'damaged' }),
    'ダウンロードしたファイルが壊れていました。',
  )
})

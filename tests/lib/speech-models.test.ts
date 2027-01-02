import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  hasFailed,
  heardSoFarOf,
  isStillMoving,
  megabytesOf,
  percentDownloaded,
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
  assert.equal(heardByWhisper({ state: 'idle' }), undefined)
})

test('a model in use that is not the chosen one hears no recording again, so it tells nothing and does not move', () => {
  const { chosen, models } = KANARIA_FAILED_WHILE_WHISPER_IS_IN_USE

  assert.equal(heardSoFarOf(models[0], chosen), undefined)
  assert.equal(isStillMoving(KANARIA_FAILED_WHILE_WHISPER_IS_IN_USE), false)
})

test('the screen reads again while a model is on its way or recordings are left', () => {
  assert.equal(
    isStillMoving(whisper({ state: 'downloading', received: 1 })),
    true,
  )
  assert.equal(isStillMoving(whisper({ state: 'idle' })), true)
  assert.equal(
    isStillMoving(whisper({ state: 'inUse', recordings: 40, heard: 12 })),
    true,
  )
})

test('a download that Carina has not stopped yet is read again after the choice goes back', () => {
  assert.equal(
    isStillMoving(whisper({ state: 'downloading', received: 1 }, false)),
    true,
  )
})

test('the screen rests when nothing is going to change by itself', () => {
  assert.equal(
    isStillMoving(whisper({ state: 'inUse', recordings: 40, heard: 40 })),
    false,
  )
  assert.equal(isStillMoving(whisper({ state: 'idle' }, false)), false)
  assert.equal(hasFailed(whisper({ state: 'idle' }, false)), false)
  assert.equal(
    hasFailed(whisper({ state: 'inUse', recordings: 40, heard: 40 })),
    false,
  )
})

test('a failed download is not moving, but Carina tries it again by itself, so it is told apart from rest', () => {
  assert.equal(isStillMoving(whisper(FAILED)), false)
  assert.equal(hasFailed(whisper(FAILED)), true)
  assert.equal(hasFailed(KANARIA_FAILED_WHILE_WHISPER_IS_IN_USE), true)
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

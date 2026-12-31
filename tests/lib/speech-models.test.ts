import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  heardSoFarOf,
  isStillMoving,
  megabytesOf,
  percentDownloaded,
  whyNotDownloaded,
} from '@/lib/speech-models'
import type { SpeechModelStanding } from '@/repository/speech-models'

const MB = 1024 ** 2

function whisper(standing: SpeechModelStanding, chosen = true) {
  return {
    chosen: chosen ? 'whisperLargeV3Turbo' : 'kanaria',
    models: [{ id: 'whisperLargeV3Turbo' as const, bytes: 100, standing }],
  }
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
    heardSoFarOf({ state: 'inUse', recordings: 40, heard: 12 }),
    '録画を聞き取り直し中（40 件中 12 件が済み）',
  )
  assert.equal(
    heardSoFarOf({ state: 'inUse', recordings: 40, heard: 40 }),
    undefined,
  )
  assert.equal(heardSoFarOf({ state: 'idle' }), undefined)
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

test('the screen rests when nothing is going to change by itself', () => {
  assert.equal(
    isStillMoving(whisper({ state: 'inUse', recordings: 40, heard: 40 })),
    false,
  )
  assert.equal(isStillMoving(whisper({ state: 'idle' }, false)), false)
  assert.equal(
    isStillMoving(whisper({ state: 'failed', reason: 'unreachable' })),
    false,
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

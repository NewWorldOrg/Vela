import assert from 'node:assert/strict'
import { test } from 'node:test'

import { NOT_YET_IN_THIS_BUILD } from '@/lib/not-yet-in-this-build'
import type { LearnedTheme } from '@/repository/segment-status'
import {
  foundByLearningOf,
  learnedOf,
  pausedOf,
  showsTheUnsure,
  skipThresholdFor,
  skipThresholdRefusalOf,
  skippableRecordingsOf,
  themesInUse,
} from '@/lib/segment-detection'

const IN_USE: LearnedTheme = { use: 'inUse', progress: 1 }

const PREPARING: LearnedTheme = { use: 'preparing', progress: 0.4 }

const PAUSED: LearnedTheme = { use: 'paused', progress: 0.95 }

const UNKNOWN = { use: 'retired', progress: 1 } as unknown as LearnedTheme

test('the recordings with a skip button are said beside those there are', () => {
  assert.equal(skippableRecordingsOf(26, 25), '全 26 件中 25 件')
  assert.equal(skippableRecordingsOf(26, 0), '全 26 件中 0 件')
})

test('with nothing recorded there is nothing to count', () => {
  assert.equal(skippableRecordingsOf(0, 0), '録画なし')
})

test('what was found by learning is said only once there is any', () => {
  assert.equal(foundByLearningOf({ recordings: 11, byLearning: 0 }), undefined)
  assert.equal(
    foundByLearningOf({ recordings: 11, byLearning: 7 }),
    'うち 7 件は学習で見つけた分',
  )
})

test('what is learned is said as in use, or by how far it has come', () => {
  assert.equal(learnedOf(IN_USE), '学習の結果を使用中')
  assert.equal(learnedOf(PREPARING), '学習中 40%')
  assert.equal(learnedOf(PAUSED), '学習中 95%')
})

test('a use this build does not know says so', () => {
  assert.equal(learnedOf(UNKNOWN), NOT_YET_IN_THIS_BUILD)
})

test('what is short of enough is never rounded up to it', () => {
  const said = [0, 0.29, 0.6666666666666666, 0.7, 0.9999, 1].map((progress) =>
    learnedOf({ use: 'preparing', progress }),
  )

  assert.deepEqual(said, [
    '学習中 0%',
    '学習中 29%',
    '学習中 66%',
    '学習中 70%',
    '学習中 99%',
    '学習中 100%',
  ])
})

test('only a kind that is out of use again says what is held back, and until when', () => {
  assert.equal(
    pausedOf(PAUSED),
    '間違った所に出ないように、学習で見つけた分のボタンは止めています。100% になると、自動でまた出ます。',
  )
  assert.equal(pausedOf(PREPARING), undefined)
  assert.equal(pausedOf(IN_USE), undefined)
})

test('the kinds in use are named together', () => {
  assert.equal(themesInUse({ opening: IN_USE, ending: IN_USE }), 'OP・ED')
  assert.equal(themesInUse({ opening: IN_USE, ending: PAUSED }), 'OP')
  assert.equal(themesInUse({ opening: PREPARING, ending: IN_USE }), 'ED')
  assert.equal(themesInUse({ opening: PREPARING, ending: PAUSED }), '')
})

test('the places it is unsure of are shown from any threshold under the default', () => {
  assert.equal(showsTheUnsure(0.5), true)
  assert.equal(showsTheUnsure(0.69), true)
  assert.equal(showsTheUnsure(0.7), false)
  assert.equal(showsTheUnsure(0.99), false)
})

test('the threshold sent for either choice is read back as that choice', () => {
  assert.equal(skipThresholdFor(true), 0.5)
  assert.equal(skipThresholdFor(false), 0.7)
  assert.equal(showsTheUnsure(skipThresholdFor(true)), true)
  assert.equal(showsTheUnsure(skipThresholdFor(false)), false)
})

test('each refusal says why it could not be done', () => {
  assert.equal(
    skipThresholdRefusalOf('unauthenticated'),
    'サインインが切れているため、保存できませんでした。',
  )
  assert.equal(
    skipThresholdRefusalOf('notSaved'),
    '保存できませんでした。時間をおいてからもう一度お試しください。',
  )
})

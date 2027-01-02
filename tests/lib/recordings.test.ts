import assert from 'node:assert/strict'
import { test } from 'node:test'

import type {
  QualityLevel,
  Recording,
  RecordingDetail,
} from '@/repository/recordings'
import { NOT_YET_IN_THIS_BUILD } from '@/lib/not-yet-in-this-build'
import {
  RECORDING_STATE_FILTERS,
  diskNotMovedFrom,
  narrowsToAState,
  notMovedFrom,
  notMovedHref,
  recordingStateChoices,
  inProgressFirst,
  isLeftScrambled,
  isRecordingId,
  minutesMovedLater,
  playsInBrowser,
  thumbnailRemakeSaying,
  recordingQualityShapeOf,
  scrambledPercent,
  unfinishedDeletionShapeOf,
} from '@/lib/recordings'

test('each level the API grades a recording at has its own badge', () => {
  assert.deepEqual(recordingQualityShapeOf('good'), {
    variant: 'ok',
    label: '良好',
  })
  assert.deepEqual(recordingQualityShapeOf('warning'), {
    variant: 'warn',
    label: '警告水準',
  })
  assert.deepEqual(recordingQualityShapeOf('mayNotBeWatchable'), {
    variant: 'err',
    label: '視聴不可',
    saying: '視聴不可の恐れ',
  })
})

test('a level this build has no name for is not read as the worst one', () => {
  for (const level of ['unreachable' as QualityLevel, undefined]) {
    assert.deepEqual(recordingQualityShapeOf(level), {
      variant: 'mute',
      label: NOT_YET_IN_THIS_BUILD,
    })
  }
})

function listed(id: string, outcome: Recording['outcome']) {
  return { id, outcome }
}

test('recordings still being written come first, and each side keeps the order it came in', () => {
  const rows = [
    listed('a1', 'complete'),
    listed('a2', 'recording'),
    listed('a3', 'failed'),
    listed('a4', 'truncated'),
    listed('a5', 'recording'),
  ]

  assert.deepEqual(
    inProgressFirst(rows).map((one) => one.id),
    ['a2', 'a5', 'a1', 'a3', 'a4'],
  )
  assert.deepEqual(
    rows.map((one) => one.id),
    ['a1', 'a2', 'a3', 'a4', 'a5'],
  )
})

test('a list with nothing being written keeps its order', () => {
  const rows = [listed('a1', 'complete'), listed('a2', 'failed')]

  assert.deepEqual(
    inProgressFirst(rows).map((one) => one.id),
    ['a1', 'a2'],
  )
  assert.deepEqual(inProgressFirst([]), [])
})

test('an end the follower moved later is counted in whole minutes, rounded up', () => {
  assert.equal(
    minutesMovedLater('2026-08-09T14:30:00Z', '2026-08-09T14:40:00Z'),
    10,
  )
  assert.equal(
    minutesMovedLater('2026-08-09T14:30:00Z', '2026-08-09T14:30:20Z'),
    1,
  )
})

test('an end that did not move, or moved earlier, has moved nowhere', () => {
  assert.equal(
    minutesMovedLater('2026-08-09T14:30:00Z', '2026-08-09T14:30:00Z'),
    undefined,
  )
  assert.equal(
    minutesMovedLater('2026-08-09T14:30:00Z', '2026-08-09T14:20:00Z'),
    undefined,
  )
})

function detail(over: Partial<RecordingDetail> = {}) {
  return over as RecordingDetail
}

test('a recording the API says is left scrambled is one that will not play', () => {
  assert.equal(isLeftScrambled(detail({ leftScrambled: true })), true)
})

test('a recording descrambled since is not scrambled, however its scramble was graded', () => {
  assert.equal(
    isLeftScrambled(
      detail({ leftScrambled: false, scrambleQuality: 'mayNotBeWatchable' }),
    ),
    false,
  )
})

test('a recording the API says nothing about is not one of them', () => {
  assert.equal(isLeftScrambled(detail({})), false)
})

test('the share of scrambled packets is never the judge, however large it is', () => {
  assert.equal(
    isLeftScrambled(
      detail({
        scrambledShare: 5_042_768 / 5_302_549,
        leftScrambled: false,
      }),
    ),
    false,
  )
})

test('the share is spelled to one place, as the notice reads it', () => {
  assert.equal(
    scrambledPercent(detail({ scrambledShare: 5_042_768 / 5_302_549 })),
    '95.1',
  )
  assert.equal(scrambledPercent(detail({ scrambledShare: 0 })), '0.0')
})

function row(over: Partial<Recording>) {
  return { outcome: 'complete', ...over } as Recording
}

test('a whole or cut-short recording with a file plays in the browser', () => {
  assert.equal(playsInBrowser(row({ outcome: 'complete' })), true)
  assert.equal(playsInBrowser(row({ outcome: 'truncated' })), true)
  assert.equal(
    playsInBrowser(row({ outcome: 'complete', scrambleQuality: 'good' })),
    true,
  )
})

test('a recording still being written, one that failed with nothing in it, or one whose file is gone does not', () => {
  assert.equal(playsInBrowser(row({ outcome: 'recording' })), false)
  assert.equal(playsInBrowser(row({ outcome: 'failed' })), false)
  assert.equal(playsInBrowser(row({ outcome: 'failed', sizeBytes: 0 })), false)
  assert.equal(playsInBrowser(row({ fileMissing: true })), false)
})

test('a recording that failed with something written in it plays in the browser', () => {
  assert.equal(
    playsInBrowser(row({ outcome: 'failed', sizeBytes: 3_400_000_000 })),
    true,
  )
})

test('a recording left scrambled does not, whatever its outcome says', () => {
  assert.equal(
    playsInBrowser(
      row({
        leftScrambled: true,
        quality: { measured: true, level: 'mayNotBeWatchable' },
      }),
    ),
    false,
  )
})

test('a recording descrambled since plays, though its scramble was graded unwatchable', () => {
  assert.equal(
    playsInBrowser(
      row({ leftScrambled: false, scrambleQuality: 'mayNotBeWatchable' }),
    ),
    true,
  )
})

test('a recording graded unwatchable by its drops alone still plays', () => {
  assert.equal(
    playsInBrowser(
      row({
        scrambleQuality: 'good',
        quality: { measured: true, level: 'mayNotBeWatchable' },
        scrambledShare: 0,
      }),
    ),
    true,
  )
})

test('a scramble level not measured, or one this build has no name for, does not stop playback', () => {
  assert.equal(playsInBrowser(row({ scrambleQuality: 'unmeasured' })), true)
  assert.equal(
    playsInBrowser(
      row({
        scrambleQuality: 'unreachable' as Recording['scrambleQuality'],
        scrambledShare: 5_042_768 / 5_302_549,
      }),
    ),
    true,
  )
  assert.equal(playsInBrowser(row({})), true)
})

test('a recording no deletion has stopped short on carries no badge for it', () => {
  assert.equal(unfinishedDeletionShapeOf({}), undefined)
  assert.equal(
    unfinishedDeletionShapeOf({ unfinishedDeletion: undefined }),
    undefined,
  )
})

test('a deletion that left files behind says so, without a count it was not given', () => {
  assert.deepEqual(unfinishedDeletionShapeOf({ unfinishedDeletion: {} }), {
    label: '削除未完了',
    detail: undefined,
  })
})

test('a deletion that left a known number of files behind names how many', () => {
  assert.deepEqual(
    unfinishedDeletionShapeOf({ unfinishedDeletion: { filesLeft: 2 } }),
    { label: '削除未完了', detail: '残り 2 ファイル' },
  )
})

test('a recording is named by 32 hexadecimal digits and nothing else', () => {
  assert.equal(isRecordingId('16d40bca0e3d4e0f9a1b2c3d4e5f6a7b'), true)
  assert.equal(isRecordingId('16D40BCA0E3D4E0F9A1B2C3D4E5F6A7B'), true)
  assert.equal(isRecordingId('16d40bca-0e3d-4e0f-9a1b-2c3d4e5f6a7b'), false)
  assert.equal(isRecordingId('00000000000000000000000000000000'), false)
  assert.equal(isRecordingId('16d40bca0e3d4e0f9a1b2c3d4e5f6a7'), false)
  assert.equal(isRecordingId('16d40bca0e3d4e0f9a1b2c3d4e5f6a7g'), false)
  assert.equal(isRecordingId(''), false)
})

test('the toast after making thumbnails again counts what was queued and what was not', () => {
  assert.equal(thumbnailRemakeSaying(2, 0), '2 件のサムネイルを作り直します。')
  assert.equal(
    thumbnailRemakeSaying(0, 1),
    '1 件のサムネイルを再生成できませんでした。',
  )
  assert.equal(
    thumbnailRemakeSaying(1, 2),
    '1 件のサムネイルを作り直します、2 件はできませんでした。',
  )
})

test('the recordings that could not be moved from a disk are one of the states the library narrows to', () => {
  const state = notMovedFrom('shelf-00000001')

  assert.equal(
    notMovedHref('shelf-00000001'),
    `/library?state=${encodeURIComponent(state)}`,
  )
  assert.equal(narrowsToAState(state), true)
  assert.equal(diskNotMovedFrom(state), 'shelf-00000001')
  assert.equal(diskNotMovedFrom(RECORDING_STATE_FILTERS[0]), undefined)
  assert.equal(diskNotMovedFrom(undefined), undefined)
  assert.equal(narrowsToAState(notMovedFrom('')), false)
  assert.equal(narrowsToAState('壊れた録画'), false)
  assert.ok(RECORDING_STATE_FILTERS.every(narrowsToAState))
})

test('the state of the recordings left on a disk is offered only while it narrows, and names the disk', () => {
  const plain = RECORDING_STATE_FILTERS.map((one) => ({
    value: one,
    label: one,
  }))
  const state = notMovedFrom('shelf-00000001')

  assert.deepEqual(recordingStateChoices(undefined), plain)
  assert.deepEqual(recordingStateChoices('未計測'), plain)
  assert.deepEqual(recordingStateChoices(state), [
    ...plain,
    { value: state, label: 'shelf から移動できなかった録画' },
  ])
})

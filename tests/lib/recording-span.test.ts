import assert from 'node:assert/strict'
import { test } from 'node:test'

import { recordingSpanOf } from '@/lib/recording-span'
import type { Recording } from '@/repository/recordings'

const ENDED = {
  id: '1',
  title: '録画',
  channel: '中央テレビ1',
  year: 2026,
  startedAt: '2026-08-09T14:00:00Z',
  recordedAtLabel: '',
  recordedRange: '',
  disk: 'primary',
  fileName: 'a1.ts',
  outcome: 'complete',
  quality: { measured: false },
  encode: 'notEncoded',
  encodeWhenRecorded: true,
  thumbnail: 'shot',
} as Recording

const GOING: Recording = {
  ...ENDED,
  outcome: 'recording',
  startedAt: '2026-08-09T13:40:00Z',
  lengthSec: undefined,
  expectedEndAt: '2026-08-09T14:30:00Z',
}

test('a recording still being written spans from its start to when it is expected to end', () => {
  assert.deepEqual(recordingSpanOf(GOING), {
    startAt: '2026-08-09T13:40:00Z',
    endAt: '2026-08-09T14:30:00Z',
  })
})

test('a recording that ended spans as long as what was written', () => {
  assert.deepEqual(
    recordingSpanOf({
      ...ENDED,
      startedAt: '2026-08-09T14:00:00Z',
      lengthSec: 1800,
    }),
    { startAt: '2026-08-09T14:00:00Z', endAt: '2026-08-09T14:30:00.000Z' },
  )
})

test('the span of the reservation a recording came from wins', () => {
  const span = {
    startAt: '2026-08-09T13:30:00Z',
    endAt: '2026-08-09T14:30:00Z',
  }

  assert.deepEqual(
    recordingSpanOf(GOING, {
      id: 'r-1',
      title: GOING.title,
      channelName: GOING.channel,
      whenLabel: '',
      span,
      origin: '手動',
      standing: 'recording',
      endAtConfirmed: true,
      receptionUnavailable: false,
      priority: 10,
      marginBeforeSeconds: 0,
      marginAfterSeconds: 0,
      encodeWhenRecorded: true,
      discardable: false,
      restorable: false,
    }),
    span,
  )
})

import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  EVERY_LEVEL,
  LEVEL_WORD,
  RETENTION_DAYS,
  errorsSaid,
  levelsSaid,
  linkedSubjectOf,
  logClock,
  logMoment,
  logStamp,
  narrowedCount,
  recordingLogsHref,
  retentionLabel,
  subjectHref,
  withLevel,
  type LogLevel,
} from '@/lib/logs'

test('a level is said as INFO, WARN or ERROR, and Critical as ERROR', () => {
  const said: Record<LogLevel, string> = {
    Information: 'INFO',
    Warning: 'WARN',
    Error: 'ERROR',
    Critical: 'ERROR',
  }

  assert.deepEqual(LEVEL_WORD, said)
})

test('the level menu says すべて when every level is chosen', () => {
  assert.equal(levelsSaid(EVERY_LEVEL), 'すべて')
  assert.equal(levelsSaid(['Error', 'Information', 'Warning']), 'すべて')
})

test('the level menu says the chosen levels in their order', () => {
  assert.equal(levelsSaid(['Error', 'Warning']), 'WARN・ERROR')
  assert.equal(levelsSaid(['Warning']), 'WARN')
  assert.equal(levelsSaid(['Error', 'Information']), 'INFO・ERROR')
})

test('choosing a level adds it in order, and leaving one takes it out', () => {
  assert.deepEqual(withLevel(['Error'], 'Information', true), [
    'Information',
    'Error',
  ])
  assert.deepEqual(withLevel(EVERY_LEVEL, 'Information', false), [
    'Warning',
    'Error',
  ])
})

test('the last chosen level stays chosen', () => {
  assert.deepEqual(withLevel(['Warning'], 'Warning', false), ['Warning'])
})

test('the retention is chosen from 7, 30, 90, 180 days, a year and no limit', () => {
  assert.deepEqual(RETENTION_DAYS, [7, 30, 90, 180, 365, null])
  assert.deepEqual(RETENTION_DAYS.map(retentionLabel), [
    '7 日',
    '30 日',
    '90 日',
    '180 日',
    '1 年',
    '無期限',
  ])
})

test('the entrance says the errors of the last 24 hours, and nothing at none', () => {
  assert.equal(errorsSaid(3), 'ERROR 3 件')
  assert.equal(errorsSaid(0), undefined)
})

test('a line is timed in Tokyo, to the second in the list', () => {
  assert.equal(logMoment('2026-12-04T10:20:31.402Z'), '12/04 19:20:31')
  assert.equal(logClock('2026-12-04T10:20:31.402Z'), '19:20:31')
  assert.equal(logMoment('2026-12-31T15:00:00.000Z'), '01/01 00:00:00')
})

test('an opened line is timed to the millisecond', () => {
  assert.equal(logStamp('2026-12-04T10:14:59.402Z'), '19:14:59.402')
  assert.equal(logStamp('2026-12-04T10:14:59.007Z'), '19:14:59.007')
})

test('a recording on a line opens that recording', () => {
  assert.equal(
    subjectHref({ kind: 'recording', id: 'rec-7', label: '夜のニュース' }),
    '/recordings/rec-7',
  )
})

test('a reservation on a line opens its row in the reservations', () => {
  assert.equal(
    subjectHref({ kind: 'reservation', id: 'res-3', label: '旅の番組' }),
    '/reservations?show=all#reservation-res-3',
  )
})

test('a recording whose programme is gone opens nothing', () => {
  assert.equal(
    subjectHref({ kind: 'recording', id: 'rec-7', label: null }),
    undefined,
  )
})

test('the narrowing counts the levels and the service apart from everything', () => {
  assert.equal(narrowedCount({ levels: EVERY_LEVEL }), 0)
  assert.equal(narrowedCount({ levels: ['Error'] }), 1)
  assert.equal(narrowedCount({ levels: ['Error'], source: 'Driver' }), 2)
  assert.equal(narrowedCount({ levels: EVERY_LEVEL, q: 'tuner' }), 0)
})

test('a line links the first recording that still has its programme', () => {
  const line = {
    id: 1,
    at: '2026-12-04T10:20:31.402Z',
    source: 'Api' as const,
    level: 'Error' as const,
    category: 'Example.Recordings',
    message: 'Recording stopped.',
    exception: null,
    subjects: [
      { kind: 'recording' as const, id: 'rec-1', label: null },
      { kind: 'recording' as const, id: 'rec-2', label: '週末ドラマ 第5話' },
    ],
  }

  assert.deepEqual(linkedSubjectOf(line), {
    kind: 'recording',
    label: '週末ドラマ 第5話',
    href: '/recordings/rec-2',
  })
  assert.equal(linkedSubjectOf({ ...line, subjects: null }), undefined)
})

test('the logs of a recording are the logs narrowed to its number', () => {
  assert.equal(recordingLogsHref('rec-7'), '/settings/logs?recording=rec-7')
})

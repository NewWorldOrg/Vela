import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  contendersOf,
  endingLineOf,
  libraryProblemsOf,
  narrowedTimeline,
  problemTallyOf,
  runsByDay,
  saidOf,
  seriesWithReservations,
  timelineOf,
  untilLabelOf,
} from '@/lib/library-timeline'
import type { Recording } from '@/repository/recordings'
import type { Reservation } from '@/repository/reservations'

const NOW = new Date('2026-08-09T12:00:00Z')

function hoursFromNow(hours: number): string {
  return new Date(NOW.getTime() + hours * 60 * 60 * 1000).toISOString()
}

function reservation(
  id: string,
  startHours: number,
  more: Partial<Reservation> = {},
): Reservation {
  return {
    id,
    title: `番組 ${id}`,
    channelName: '中央テレビ1',
    whenLabel: '',
    span: {
      startAt: hoursFromNow(startHours),
      endAt: hoursFromNow(startHours + 1),
    },
    origin: '手動',
    standing: 'scheduled',
    endAtConfirmed: true,
    receptionUnavailable: false,
    priority: 10,
    marginBeforeSeconds: 0,
    marginAfterSeconds: 0,
    encodeWhenRecorded: true,
    discardable: false,
    restorable: false,
    ...more,
  }
}

function recording(
  id: string,
  startHours: number,
  more: Partial<Recording> = {},
): Recording {
  return {
    id,
    title: `録画 ${id}`,
    channel: '中央テレビ1',
    year: 2026,
    startedAt: hoursFromNow(startHours),
    recordedAtLabel: '',
    recordedRange: '',
    filePath: '',
    outcome: 'complete',
    quality: { measured: false },
    encode: 'none',
    encodeWhenRecorded: true,
    thumbnail: 'shot',
    ...more,
  } as Recording
}

function idsOf(
  entries: { kind: string; reservation?: Reservation; recording?: Recording }[],
): string[] {
  return entries.map((one) =>
    one.kind === 'reservation' ? one.reservation!.id : one.recording!.id,
  )
}

test('これからの予約は遠い順、いまより前は録画中を先に新しい順で並ぶ', () => {
  const timeline = timelineOf(
    [
      recording('rec-old', -30),
      recording('rec-now', -0.5, { outcome: 'recording' }),
      recording('rec-new', -2),
    ],
    [
      reservation('soon', 2),
      reservation('later', 30),
      reservation('lost', -5, {
        standing: 'missed',
        endedWithout: { kind: 'competing', at: hoursFromNow(-5) },
      }),
    ],
    NOW,
  )

  assert.deepEqual(idsOf(timeline.ahead), ['later', 'soon'])
  assert.deepEqual(idsOf(timeline.behind), [
    'rec-now',
    'rec-new',
    'lost',
    'rec-old',
  ])
})

test('録画が残っている予約は、録画の行 1 本にまとまる', () => {
  const timeline = timelineOf(
    [recording('rec-1', -3, { reservationId: 'kept' })],
    [
      reservation('kept', -3, { standing: 'complete', recordingId: 'rec-1' }),
      reservation('running', -0.2, { standing: 'recording' }),
    ],
    NOW,
  )

  assert.deepEqual(idsOf(timeline.ahead), [])
  assert.deepEqual(idsOf(timeline.behind), ['rec-1'])
})

test('取り消した予約は、すべてを出すときだけ並ぶ', () => {
  const reservations = [reservation('taken-back', 5, { standing: 'cancelled' })]

  assert.deepEqual(idsOf(timelineOf([], reservations, NOW).ahead), [])
  assert.deepEqual(
    idsOf(timelineOf([], reservations, NOW, { cancelled: true }).ahead),
    ['taken-back'],
  )
})

test('録れなかった回の理由は、種類と理由と代わりに録った番組を 1 行で言う', () => {
  const instead = reservation('movie', -6, { title: '土曜シネマ' })
  const lost = reservation('lost', -6, {
    standing: 'missed',
    endedWithout: {
      kind: 'competing',
      recordedInstead: { id: 'movie', title: '土曜シネマ' },
      at: hoursFromNow(-6),
    },
  })

  assert.equal(
    endingLineOf(lost, [instead, lost]),
    '録り逃し・チューナーが足りませんでした(代わりに 15:00 土曜シネマ を録りました)',
  )
  assert.equal(
    endingLineOf(
      reservation('tune', -8, {
        standing: 'failed',
        endedWithout: {
          kind: 'tuneFailure',
          tuneFailure: 'noLock',
          at: hoursFromNow(-8),
        },
      }),
      [],
    ),
    '選局失敗・信号を掴めない',
  )
  assert.equal(
    endingLineOf(
      reservation('gave-up', -9, {
        standing: 'failed',
        endedWithout: {
          kind: 'recordingFailure',
          gaveUpBecause: 'attemptsSpent',
          at: hoursFromNow(-9),
        },
      }),
      [],
    ),
    '録画失敗・試行の上限',
  )
  assert.equal(endingLineOf(reservation('fine', 3), []), undefined)
})

test('問題の札は、予約と録画の問題を種類ごとに数え、件数のあるものだけを出す', () => {
  const entries = timelineOf(
    [
      recording('cut', -4, { outcome: 'truncated' }),
      recording('lost-file', -5, { fileMissing: true }),
    ],
    [
      reservation('clash', 4, { standing: 'conflict' }),
      reservation('moved', 6, {
        epg: { diverged: true, programmeMissing: false, changes: [] },
      }),
      reservation('lost', -3, {
        standing: 'missed',
        endedWithout: { kind: 'missed', at: hoursFromNow(-3) },
      }),
      reservation('broke', -7, {
        standing: 'failed',
        endedWithout: { kind: 'recordingFailure', at: hoursFromNow(-7) },
      }),
    ],
    NOW,
  )

  assert.deepEqual(problemTallyOf([...entries.ahead, ...entries.behind]), [
    { problem: 'conflict', label: '競合', count: 1 },
    { problem: 'failed', label: '失敗', count: 1 },
    { problem: 'missed', label: '録り逃し', count: 1 },
    { problem: 'diverged', label: '番組変更', count: 1 },
    { problem: 'truncated', label: '尻切れ', count: 1 },
    { problem: 'fileMissing', label: 'ファイル不在', count: 1 },
  ])
  assert.deepEqual(
    libraryProblemsOf({
      kind: 'reservation',
      at: hoursFromNow(4),
      reservation: reservation('clash', 4, { standing: 'conflict' }),
    }),
    ['conflict'],
  )
})

test('競合で絞ると、同じ時間にチューナーを取り合っている予約も並ぶ', () => {
  const clash = reservation('clash', 4, { standing: 'conflict' })
  const rival = reservation('rival', 3.5)
  const apart = reservation('apart', 10)
  const timeline = timelineOf([], [clash, rival, apart], NOW)

  assert.deepEqual(
    contendersOf(clash, [clash, rival, apart]).map((one) => one.id),
    ['rival'],
  )
  assert.deepEqual(idsOf(narrowedTimeline(timeline, 'conflict').ahead), [
    'clash',
    'rival',
  ])
  assert.deepEqual(idsOf(narrowedTimeline(timeline, 'conflict').behind), [])
})

test('開始までの時間は、分・時間・日で言う', () => {
  assert.equal(untilLabelOf(hoursFromNow(0.4), NOW), 'あと 24 分')
  assert.equal(untilLabelOf(hoursFromNow(5.5), NOW), 'あと 5 時間')
  assert.equal(untilLabelOf(hoursFromNow(50), NOW), 'あと 2 日')
})

test('競合の予約の 3 段目は、欠ける分を言う', () => {
  const kept = reservation('kept', 4)
  const clash = reservation('clash', 4.5, {
    standing: 'conflict',
    conflict: {
      headline: '',
      body: '',
      raiseTo: 11,
      entries: [
        { title: kept.title, meta: '', origin: '手動', span: kept.span },
      ],
    },
  })

  assert.equal(saidOf(clash, [kept, clash]), '競合・頭 30 分が欠ける')
  assert.equal(saidOf(kept, [kept, clash]), undefined)
})

test('シリーズには、録画のある回とこれからの予約をまとめ、予約だけのシリーズは先に置く', () => {
  const groups = seriesWithReservations(
    [
      {
        key: '星の旅',
        name: '星の旅',
        items: [recording('star-1', -24, { title: '星の旅 #1' })],
      },
    ],
    [
      reservation('star-2', 24, { title: '星の旅 #2' }),
      reservation('sea-1', 48, { title: '海の話 #1' }),
    ],
  )

  assert.deepEqual(
    groups.map((one) => [
      one.name,
      one.items.length,
      one.reservations.map((r) => r.id),
    ]),
    [
      ['海の話', 0, ['sea-1']],
      ['星の旅', 1, ['star-2']],
    ],
  )
})

test('一覧の行は、続いている同じ日ごとにまとまる', () => {
  const entries = timelineOf(
    [recording('a', -1), recording('b', -2), recording('c', -30)],
    [],
    NOW,
  ).behind

  assert.deepEqual(
    runsByDay(entries).map((run) => run.entries.length),
    [2, 1],
  )
})

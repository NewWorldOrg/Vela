import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  contendersOf,
  endingLineOf,
  insteadLineOf,
  narrowedTimeline,
  problemsOf,
  problemTallyOf,
  runsByDay,
  timelineOf,
  waitsForEveryOne,
  type TimelineRow,
} from '@/lib/reservation-timeline'
import type { WatchedProgramme } from '@/lib/notifications'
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
    disk: 'primary',
    fileName: 'a1.ts',
    outcome: 'complete',
    quality: { measured: false },
    encode: 'none',
    encodeWhenRecorded: true,
    thumbnail: 'shot',
    ...more,
  } as Recording
}

function watch(id: string, startHours: number): WatchedProgramme {
  return {
    id,
    title: `視聴 ${id}`,
    channelName: '中央テレビ1',
    startAt: hoursFromNow(startHours),
    endAt: hoursFromNow(startHours + 1),
    destinationNames: [],
  } as unknown as WatchedProgramme
}

function idsOf(rows: readonly TimelineRow[]): string[] {
  return rows.map((row) => {
    if (row.kind === 'recording') {
      return row.recording.id
    }

    if (row.kind === 'watch') {
      return row.watch.id
    }

    return row.line.kind === 'one' ? row.line.reservation.id : row.line.key
  })
}

test('これからの予約は遠い順、いまの後は録画中を先に、録れた結果を新しい順で並べる', () => {
  const timeline = timelineOf(
    [
      reservation('soon', 2),
      reservation('later', 30),
      reservation('lost', -5, {
        standing: 'missed',
        endedWithout: { kind: 'competing', at: hoursFromNow(-5) },
      }),
    ],
    [
      recording('rec-old', -30),
      recording('rec-now', -0.5, { outcome: 'recording' }),
      recording('rec-new', -2),
    ],
  )

  assert.deepEqual(idsOf(timeline.ahead), ['later', 'soon'])
  assert.deepEqual(idsOf(timeline.behind), [
    'rec-now',
    'rec-new',
    'lost',
    'rec-old',
  ])
})

test('録画が残っている予約は、録画の行 1 本にまとまり、予約の由来を持つ', () => {
  const kept = reservation('kept', -3, {
    standing: 'complete',
    recordingId: 'rec-1',
  })
  const timeline = timelineOf(
    [kept, reservation('running', -0.2, { standing: 'recording' })],
    [recording('rec-1', -3, { reservationId: 'kept' })],
  )

  assert.deepEqual(idsOf(timeline.ahead), [])
  assert.deepEqual(idsOf(timeline.behind), ['running', 'rec-1'])
  assert.equal(
    timeline.behind[1].kind === 'recording' && timeline.behind[1].reservation,
    kept,
  )
})

test('取り消した予約は、戻せるものはこれからの予約に、戻せないものは録れた結果の側に並ぶ', () => {
  const timeline = timelineOf(
    [
      reservation('back', 5, { standing: 'cancelled', restorable: true }),
      reservation('gone', -5, { standing: 'cancelled' }),
    ],
    [],
  )

  assert.deepEqual(idsOf(timeline.ahead), ['back'])
  assert.deepEqual(idsOf(timeline.behind), ['gone'])
})

test('視聴予約は、これからの予約のあいだに開始の順で入る', () => {
  const timeline = timelineOf(
    [reservation('soon', 2), reservation('later', 30)],
    [],
    [watch('w-1', 10)],
  )

  assert.deepEqual(idsOf(timeline.ahead), ['later', 'w-1', 'soon'])
})

test('中継で分かれた放送は 1 行にまとまる', () => {
  const relay = {
    key: 'relay-1',
    of: 2,
    wholeStartAt: hoursFromNow(2),
    wholeEndAt: hoursFromNow(4),
  }
  const timeline = timelineOf(
    [
      reservation('part-1', 2, { relay: { ...relay, nth: 1 } }),
      reservation('part-2', 3, { relay: { ...relay, nth: 2 } }),
    ],
    [],
  )

  assert.deepEqual(idsOf(timeline.ahead), ['relay-1'])
})

test('録れなかった回の理由は、種類と理由をふつうの文で 1 行に言う', () => {
  const instead = reservation('movie', -6, { title: '土曜シネマ' })
  const lost = reservation('lost', -6, {
    standing: 'missed',
    endedWithout: {
      kind: 'competing',
      recordedInstead: { id: 'movie', title: '土曜シネマ' },
      at: hoursFromNow(-6),
    },
  })

  assert.equal(endingLineOf(lost), '録り逃し・チューナーが足りませんでした')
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
    ),
    '録画失敗・やり直しても録れませんでした',
  )
  assert.equal(endingLineOf(reservation('fine', 3)), undefined)
})

test('選局失敗の 4 つの分類は、何が起きたかを文で言う', () => {
  const said = (
    [
      ['noLock', '選局失敗・電波を受信できませんでした'],
      ['noData', '選局失敗・受信したデータが届きませんでした'],
      ['incompletePsi', '選局失敗・番組の情報を読めませんでした'],
      ['streamMismatch', '選局失敗・別の局の電波を受信しました'],
    ] as const
  ).map(([tuneFailure, words]) => [
    endingLineOf(
      reservation(tuneFailure, -8, {
        standing: 'failed',
        endedWithout: {
          kind: 'tuneFailure',
          tuneFailure,
          at: hoursFromNow(-8),
        },
      }),
    ),
    words,
  ])

  for (const [line, words] of said) {
    assert.equal(line, words)
  }
})

test('代わりに録った番組は、開いた行に出す 1 行として時刻と番組名で言う', () => {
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
    insteadLineOf(lost, [instead, lost]),
    '代わりに録った番組: 15:00 土曜シネマ',
  )
  assert.equal(insteadLineOf(lost, [lost]), '代わりに録った番組: 土曜シネマ')
  assert.equal(insteadLineOf(instead, [instead, lost]), undefined)
})

test('札は、競合・失敗・録り逃し・番組変更・番組消失のうち件数のあるものだけを数える', () => {
  const timeline = timelineOf(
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
        recordingId: 'rec-broke',
      }),
    ],
    [
      recording('cut', -4, { outcome: 'truncated' }),
      recording('lost-file', -5, { fileMissing: true }),
      recording('rec-broke', -7, {
        outcome: 'failed',
        reservationId: 'broke',
      }),
    ],
  )

  assert.deepEqual(problemTallyOf(timeline), [
    { problem: 'conflict', label: '競合', count: 1 },
    { problem: 'failed', label: '失敗', count: 1 },
    { problem: 'missed', label: '録り逃し', count: 1 },
    { problem: 'diverged', label: '番組変更', count: 1 },
  ])
  assert.deepEqual(problemsOf(timeline.ahead[1]), ['conflict'])
})

test('札の件数は行の数で数え、中継で分かれた放送の区切りを別々に数えない', () => {
  const relay = {
    key: 'relay-1',
    of: 3,
    wholeStartAt: hoursFromNow(2),
    wholeEndAt: hoursFromNow(5),
  }
  const timeline = timelineOf(
    [
      reservation('part-1', 2, {
        standing: 'conflict',
        relay: { ...relay, nth: 1 },
      }),
      reservation('part-2', 3, {
        standing: 'conflict',
        relay: { ...relay, nth: 2 },
      }),
      reservation('part-3', 4, {
        standing: 'conflict',
        relay: { ...relay, nth: 3 },
      }),
    ],
    [],
  )

  assert.deepEqual(problemTallyOf(timeline), [
    { problem: 'conflict', label: '競合', count: 1 },
  ])
})

test('札で絞ると、その問題のある行だけが残り、視聴予約は出ない', () => {
  const timeline = timelineOf(
    [
      reservation('fine', 2),
      reservation('lost', -3, {
        standing: 'missed',
        endedWithout: { kind: 'missed', at: hoursFromNow(-3) },
      }),
    ],
    [recording('rec-1', -1)],
    [watch('w-1', 4)],
  )
  const narrowed = narrowedTimeline(timeline, 'missed')

  assert.deepEqual(idsOf(narrowed.ahead), [])
  assert.deepEqual(idsOf(narrowed.behind), ['lost'])
  assert.equal(narrowedTimeline(timeline, undefined), timeline)
})

test('競合で絞ると、同じ時間にチューナーを取り合っている予約も並ぶ', () => {
  const clash = reservation('clash', 4, { standing: 'conflict' })
  const rival = reservation('rival', 3.5)
  const apart = reservation('apart', 10)
  const timeline = timelineOf([clash, rival, apart], [])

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

test('一覧の行は、続いている同じ日ごとにまとまる', () => {
  const rows = timelineOf(
    [],
    [recording('a', -1), recording('b', -2), recording('c', -30)],
  ).behind

  assert.deepEqual(
    runsByDay(rows).map((run) => run.rows.length),
    [2, 1],
  )
})

test('未完了で隠すのは、取り消した予約と「削除済み」と出る予約だけ', () => {
  assert.equal(
    waitsForEveryOne(reservation('gone', -6, { standing: 'cancelled' })),
    true,
  )

  for (const standing of ['complete', 'truncated'] as const) {
    assert.equal(
      waitsForEveryOne(reservation('removed', -6, { standing })),
      true,
      standing,
    )
    assert.equal(
      waitsForEveryOne(
        reservation('kept', -6, { standing, recordingId: 'rec-1' }),
      ),
      false,
      standing,
    )
  }
})

test('録画失敗・録り逃しの予約は、録画が無くても理由の行で言うので未完了に残す', () => {
  for (const standing of ['failed', 'missed'] as const) {
    assert.equal(
      waitsForEveryOne(reservation('lost', -6, { standing })),
      false,
      standing,
    )
  }

  assert.equal(
    waitsForEveryOne(
      reservation('cut', -6, {
        standing: 'truncated',
        endedWithout: { kind: 'recordingFailure', at: hoursFromNow(-6) },
      }),
    ),
    false,
  )
})

test('予約を待っている行と録画中の行は未完了に出す', () => {
  for (const standing of ['scheduled', 'conflict', 'recording'] as const) {
    assert.equal(
      waitsForEveryOne(reservation('ahead', 2, { standing })),
      false,
      standing,
    )
  }
})

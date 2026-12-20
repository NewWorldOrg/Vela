import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  asksBeforeCallingOff,
  callsOff,
  encodeRowOf,
  headwayPercent,
  isBeingMeasured,
  jobStatusIn,
  pageIn,
  fallingBehindSaying,
  qualityReasonSaying,
  rerunSaying,
  secondsBetween,
} from '@/lib/encode'
import type { EncodeJob } from '@/repository/encode'

type Standing = Pick<
  EncodeJob,
  'status' | 'failure' | 'stalled' | 'waitingForAViewer'
>

const job = (over: Partial<Standing> = {}): Standing => ({
  status: 'queued',
  stalled: false,
  waitingForAViewer: false,
  ...over,
})

test('a recording with no job says the one word the API folded', () => {
  assert.deepEqual(encodeRowOf(undefined, 'notEncoded', true), {
    main: '未実施',
    cancels: false,
  })
  assert.deepEqual(encodeRowOf(undefined, 'completed', true), {
    main: '完了',
    cancels: false,
  })
})

test('a recording the automatic run was told to leave alone says that, not that it is waiting', () => {
  assert.deepEqual(encodeRowOf(undefined, 'notEncoded', false), {
    main: '対象外',
    cancels: false,
  })
})

test('every standing but unencoded is said the same whether it was to be encoded or not', () => {
  for (const standing of [
    'queued',
    'running',
    'completed',
    'failed',
  ] as const) {
    assert.deepEqual(
      encodeRowOf(undefined, standing, false),
      encodeRowOf(undefined, standing, true),
    )
  }
})

test('the latest job says where it stands, and why when it is held', () => {
  assert.deepEqual(encodeRowOf(job(), 'queued', true), {
    main: '待機中',
    cancels: true,
  })
  assert.deepEqual(
    encodeRowOf(job({ waitingForAViewer: true }), 'queued', true),
    {
      main: '待機中',
      sub: '視聴者待ち',
      cancels: true,
    },
  )
  assert.deepEqual(
    encodeRowOf(job({ status: 'running', stalled: true }), 'running', true),
    { main: '実行中', sub: '停滞', cancels: true },
  )
})

test('a job called off on a recording nothing was encoded for says so', () => {
  assert.deepEqual(
    encodeRowOf(job({ status: 'cancelled' }), 'notEncoded', true),
    {
      main: '中止',
      cancels: false,
    },
  )
})

test('a job called off on a recording the automatic run left alone still says so', () => {
  assert.deepEqual(
    encodeRowOf(job({ status: 'cancelled' }), 'notEncoded', false),
    {
      main: '中止',
      cancels: false,
    },
  )
})

test('a job called off after one that finished does not unsay the finished one', () => {
  assert.deepEqual(
    encodeRowOf(job({ status: 'cancelled' }), 'completed', true),
    {
      main: '完了',
      cancels: false,
    },
  )
})

test('a job that is not the one the standing was folded from adds nothing', () => {
  assert.deepEqual(
    encodeRowOf(
      job({ status: 'queued', waitingForAViewer: true }),
      'running',
      true,
    ),
    { main: '実行中', cancels: false },
  )
})

test('a failed job names the class it failed in', () => {
  assert.deepEqual(
    encodeRowOf(
      job({
        status: 'failed',
        failure: {
          failure: 'notEnoughRoom',
          noticedAt: '2026/08/07 23:13',
        },
      }),
      'failed',
      true,
    ),
    { main: '失敗', sub: '容量不足', cancels: false },
  )
})

test('a failure class this build does not know is still said', () => {
  assert.deepEqual(
    encodeRowOf(
      job({
        status: 'failed',
        failure: {
          failure: 'aNewWayToFail' as NonNullable<
            EncodeJob['failure']
          >['failure'],
          noticedAt: '2026/08/07 23:13',
        },
      }),
      'failed',
      true,
    ),
    { main: '失敗', sub: '未知の値', cancels: false },
  )
})

test('a status or a standing this build does not know is still said', () => {
  assert.deepEqual(
    encodeRowOf(
      job({ status: 'somewhereNew' as EncodeJob['status'] }),
      'failed',
      true,
    ),
    { main: '失敗', cancels: false },
  )
  assert.deepEqual(
    encodeRowOf(
      undefined,
      'somethingNew' as Parameters<typeof encodeRowOf>[1],
      true,
    ),
    { main: '未知の値', cancels: false },
  )
})

test('a status in the address is one of the five, or nothing', () => {
  assert.equal(jobStatusIn('queued'), 'queued')
  assert.equal(jobStatusIn(['failed', 'queued']), 'failed')
  assert.equal(jobStatusIn('all'), undefined)
  assert.equal(jobStatusIn(''), undefined)
  assert.equal(jobStatusIn(undefined), undefined)
})

test('a page in the address is a positive whole number, else the first', () => {
  assert.equal(pageIn('3'), 3)
  assert.equal(pageIn(['2']), 2)
  assert.equal(pageIn('0'), 1)
  assert.equal(pageIn('-1'), 1)
  assert.equal(pageIn('02'), 1)
  assert.equal(pageIn('two'), 1)
  assert.equal(pageIn(undefined), 1)
})

test('headway is a whole percentage, wherever the API wrote the portion', () => {
  assert.equal(headwayPercent(0.4249), 42)
  assert.equal(headwayPercent('0.5'), 50)
  assert.equal(headwayPercent(1), 100)
  assert.equal(headwayPercent(null), undefined)
  assert.equal(headwayPercent(undefined), undefined)
})

test('seconds between two instants never runs backwards', () => {
  assert.equal(
    secondsBetween('2026-09-05T11:33:19Z', new Date('2026-09-05T11:41:00Z')),
    461,
  )
  assert.equal(
    secondsBetween('2026-09-05T11:41:00Z', new Date('2026-09-05T11:33:19Z')),
    0,
  )
})

test('a job still waiting or still running can be called off from the screen', () => {
  assert.equal(callsOff('queued'), true)
  assert.equal(callsOff('running'), true)
  assert.equal(callsOff('completed'), false)
  assert.equal(callsOff('failed'), false)
  assert.equal(callsOff('cancelled'), false)
})

test('only calling off a running job, which throws work away, asks first', () => {
  assert.equal(asksBeforeCallingOff('running'), true)
  assert.equal(asksBeforeCallingOff('queued'), false)
  assert.equal(asksBeforeCallingOff('completed'), false)
  assert.equal(asksBeforeCallingOff('failed'), false)
  assert.equal(asksBeforeCallingOff('cancelled'), false)
})

test('the toast after running failed jobs again counts what was queued and what was not', () => {
  assert.equal(rerunSaying(3, 0), '3 件を再実行しました。')
  assert.equal(rerunSaying(0, 2), '2 件を再実行できませんでした。')
  assert.equal(
    rerunSaying(1, 2),
    '1 件を再実行、2 件は再実行できませんでした。',
  )
})

test('every reason a measurement gives is one Japanese sentence', () => {
  const said: [Parameters<typeof qualityReasonSaying>[0], string, string][] = [
    [
      'waiting',
      'programmeVersionUnread',
      'ffmpeg のバージョンを読み取れないため、画質を測定できません。',
    ],
    [
      'waiting',
      'outputRootNotHeld',
      '保存先がこの機械に無いため、画質を測定できません。',
    ],
    [
      'measured',
      'belowTheBaseline',
      '最も高画質の値でも、基準の画質に届きませんでした。',
    ],
    [
      'failed',
      'programmeFailed',
      'ffmpeg が失敗したため、画質を測定できませんでした。',
    ],
    [
      'failed',
      'nothingMade',
      'ffmpeg の出力が空だったため、画質を測定できませんでした。',
    ],
    [
      'failed',
      'noReading',
      '比較の結果を読み取れなかったため、画質を測定できませんでした。',
    ],
    [
      'failed',
      'noWorkPlace',
      '作業用の場所が決まらなかったため、画質を測定できませんでした。',
    ],
  ]

  for (const [state, reason, sentence] of said) {
    assert.equal(qualityReasonSaying(state, reason as never), sentence)
  }
})

test('a measurement with no reason says nothing, and a reason this build has never seen falls to a plain sentence', () => {
  assert.equal(qualityReasonSaying('failed', undefined), undefined)
  assert.equal(qualityReasonSaying('waiting', undefined), undefined)
  assert.equal(
    qualityReasonSaying('failed', 'somethingLater' as never),
    '画質を測定できませんでした。',
  )
  assert.equal(
    qualityReasonSaying('waiting', 'somethingLater' as never),
    '画質を測定できません。',
  )
  assert.equal(
    qualityReasonSaying('measured', 'somethingLater' as never),
    '画質の測定で問題がありました。',
  )
})

test('settings that keep up say nothing about falling behind', () => {
  assert.equal(fallingBehindSaying(undefined), undefined)
})

test('settings slower than the recording say so in one sentence', () => {
  assert.equal(
    fallingBehindSaying({ reason: 'slowerThanRealTime' }),
    'エンコードが録画の長さより時間がかかっています。',
  )
})

test('a backlog says how many whole hours the waiting encodes would take', () => {
  assert.equal(
    fallingBehindSaying({ reason: 'backlog', backlogHours: 30.4 }),
    '待っているエンコードが終わるまで、約 30 時間かかる見込みです。',
  )
  assert.equal(
    fallingBehindSaying({ reason: 'backlog', backlogHours: 24.5 }),
    '待っているエンコードが終わるまで、約 25 時間かかる見込みです。',
  )
})

test('a backlog without hours, or a reason this build does not know, still says it falls behind', () => {
  assert.equal(
    fallingBehindSaying({ reason: 'backlog' }),
    'エンコードが録画に追いついていません。',
  )
  assert.equal(
    fallingBehindSaying({ reason: 'somethingLater' as never }),
    'エンコードが録画に追いついていません。',
  )
})

test('the quality waiting or being measured is being measured, and one waiting with a reason it cannot be measured is not', () => {
  assert.equal(isBeingMeasured({ state: 'waiting' }), true)
  assert.equal(isBeingMeasured({ state: 'measuring' }), true)
  assert.equal(
    isBeingMeasured({ state: 'waiting', reason: 'outputRootNotHeld' }),
    false,
  )
  assert.equal(isBeingMeasured({ state: 'measured' }), false)
  assert.equal(
    isBeingMeasured({ state: 'failed', reason: 'nothingMade' }),
    false,
  )
})

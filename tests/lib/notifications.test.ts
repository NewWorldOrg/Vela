import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  UNREAD_LOG,
  amongWatches,
  deliveryLogOf,
  deliverySaid,
  destinationKindOf,
  destinationsByDefault,
  eventLabelOf,
  eventsSummary,
  failureWord,
  goingToo,
  isLead,
  lastResultSaid,
  leadChipWords,
  leadLabel,
  leadToastWords,
  narrowedTo,
  nameFits,
  readAddress,
  registeringAs,
  ruleSetsFull,
  ruleSetsGoingWith,
  saidOfTheGone,
  testSaid,
  toggled,
  watchLine,
  webhookKindOf,
  withDeliveryPage,
  withFirstPageAgain,
  withWhy,
  yetToStart,
  type CarinaDestinationKind,
  type DeliveryFailure,
  type DestinationKind,
  type NotificationDelivery,
  type NotificationEvent,
} from '@/lib/notifications'

test('a Slack address is Slack, and both Discord hosts are Discord under their webhook path', () => {
  assert.equal(
    webhookKindOf('https://hooks.slack.com/services/T000/B000/XXXX'),
    'slack',
  )
  assert.equal(
    webhookKindOf('https://discord.com/api/webhooks/1234/abcd'),
    'discord',
  )
  assert.equal(
    webhookKindOf('https://discordapp.com/api/webhooks/1234/abcd'),
    'discord',
  )
  assert.equal(
    webhookKindOf('  https://HOOKS.SLACK.COM:443/services/T000  '),
    'slack',
  )
})

test('an address Carina refuses has no kind', () => {
  for (const refused of [
    '',
    'hooks.slack.com/services/T000',
    'http://hooks.slack.com/services/T000',
    'https://hooks.slack.com:8443/services/T000',
    'https://hooks.slack.com.evil.example/services/T000',
    'https://user:secret@hooks.slack.com/services/T000',
    'https://127.0.0.1/services/T000',
    'https://[::ffff:10.1.2.3]/api/webhooks/1',
    'https://discord.com/channels/1234',
    'https://hook.example.jp/carina',
  ]) {
    assert.equal(webhookKindOf(refused), undefined, refused)
  }
})

test('an empty address says nothing, a refused one says so, and a good one names its kind', () => {
  assert.deepEqual(readAddress('  '), { refused: false })
  assert.deepEqual(readAddress('https://hook.example.jp/carina'), {
    kind: undefined,
    refused: true,
  })
  assert.deepEqual(readAddress('https://hooks.slack.com/services/T0'), {
    kind: 'slack',
    refused: false,
  })
})

test('the line under the address names the service it will be kept as', () => {
  assert.equal(registeringAs('slack'), 'Slack として登録します')
  assert.equal(registeringAs('discord'), 'Discord として登録します')
})

test('a rule set says its events group by group, each group after its prefix', () => {
  assert.equal(
    eventsSummary([
      'recordingTruncated',
      'recordingFailed',
      'encodeFailed',
      'reservationCompeting',
      'reservationMissed',
      'qualityIncidentDetected',
      'deviceDisconnected',
    ]),
    '録画の欠け・失敗 · エンコードの失敗 · 競合・取り逃し · 異常の発生 · 切断',
  )
  assert.equal(
    eventsSummary([
      'encodeCompleted',
      'recordingCompleted',
      'recordingStarted',
    ]),
    '録画の開始・完了 · エンコードの完了',
  )
  assert.equal(eventsSummary([]), 'なし')
})

test('every event has a label, and one this build does not know is said as such', () => {
  assert.equal(eventLabelOf('qualityIncidentDetected'), '品質の異常の発生')
  assert.equal(eventLabelOf('qualityIncidentResolved'), '品質の異常の解消')
  assert.equal(eventLabelOf('somethingNew' as NotificationEvent), '未知の値')
})

test('the lead is said as the start itself or minutes before it', () => {
  assert.equal(leadLabel(0), '開始時')
  assert.equal(leadLabel(3), '3 分前')
  assert.equal(leadChipWords(0), '開始時に通知')
  assert.equal(leadChipWords(10), '開始 10 分前に通知')
  assert.equal(leadToastWords(0), '開始時に通知します')
  assert.equal(leadToastWords(3), '開始の 3 分前に通知します')
  assert.ok(isLead(5))
  assert.ok(!isLead(2))
})

test('each of the nine failures Carina names has a word of its own', () => {
  const words = [
    'timedOut',
    'rateLimited',
    'serverFailed',
    'unreachable',
    'rejected',
    'destinationDisabled',
    'unreadable',
    'tooOld',
    'tlsFailed',
  ].map((failure) => failureWord(failure as DeliveryFailure))

  assert.deepEqual(words, [
    '時間切れ',
    '回数の上限',
    '送り先の障害',
    'つながらない',
    '断られた',
    '送り先が無効',
    '開けない',
    '古くなった',
    '暗号化の失敗',
  ])
  assert.equal(failureWord('somethingNew' as DeliveryFailure), '未知の値')
  assert.equal(failureWord(undefined), undefined)
})

test('a destination nothing was sent to yet says nothing', () => {
  assert.equal(lastResultSaid({ readable: true }), undefined)
})

test('the last result of a destination is good, worth another try or over', () => {
  const now = Date.parse('2026-11-09T12:30:00Z')
  const lastResultAt = '2026-11-09T12:03:00Z'

  assert.deepEqual(lastResultSaid({ readable: true, lastResultAt }, now), {
    verdict: 'ok',
    words: '送信済み 21:03',
  })

  for (const lastFailure of [
    'timedOut',
    'rateLimited',
    'serverFailed',
    'unreachable',
    'tlsFailed',
  ] as const) {
    assert.deepEqual(
      lastResultSaid({ readable: true, lastResultAt, lastFailure }, now),
      {
        verdict: 'warn',
        words: '届いていない',
        why: failureWord(lastFailure),
      },
      lastFailure,
    )
  }

  for (const lastFailure of [
    'rejected',
    'destinationDisabled',
    'unreadable',
    'tooOld',
  ] as const) {
    assert.deepEqual(
      lastResultSaid({ readable: true, lastResultAt, lastFailure }, now),
      {
        verdict: 'err',
        words: '届かなかった',
        why: failureWord(lastFailure),
      },
      lastFailure,
    )
  }
})

test('a destination whose address cannot be opened says so before anything else', () => {
  assert.deepEqual(
    lastResultSaid({
      readable: false,
      lastResultAt: '2026-11-09T12:03:00Z',
    }),
    { verdict: 'err', words: '開けない' },
  )
})

test('a delivery wears its reason only while it has not arrived', () => {
  const delivery: NotificationDelivery = {
    id: 'd',
    kind: 'recordingTruncated',
    occurredAt: '2026-11-09T12:03:00Z',
    destinationId: 'a',
    state: 'sent',
  }

  assert.deepEqual(deliverySaid(delivery), { verdict: 'ok', words: '送信済み' })
  assert.equal(
    withWhy(
      deliverySaid({ ...delivery, state: 'failed', failure: 'timedOut' }),
    ),
    '送り直し中 · 時間切れ',
  )
  assert.equal(
    withWhy(
      deliverySaid({ ...delivery, state: 'givenUp', failure: 'rejected' }),
    ),
    '届かなかった · 断られた',
  )
  assert.equal(
    withWhy(deliverySaid({ ...delivery, state: 'queued' })),
    '送信待ち',
  )
  assert.deepEqual(
    deliverySaid({
      ...delivery,
      state: 'bounced' as NotificationDelivery['state'],
    }),
    { verdict: 'calm', words: '未知の値' },
  )
})

test('a test send says whether it arrived, and why not when it did not', () => {
  assert.equal(withWhy(testSaid({ state: 'ok', delivered: true })), '送信済み')
  assert.equal(
    withWhy(testSaid({ state: 'ok', delivered: false, failure: 'timedOut' })),
    '届かなかった · 時間切れ',
  )
  assert.equal(
    withWhy(testSaid({ state: 'ok', delivered: false })),
    '届かなかった',
  )
})

test('the rule sets that send to one destination alone go with it', () => {
  const ruleSets = [
    { name: '困ったときだけ', destinations: ['a', 'b'] },
    { name: '録画の記録', destinations: ['b'] },
    { name: '留守の週', destinations: ['b'] },
    { name: '機器だけ', destinations: ['a'] },
  ]

  assert.deepEqual(
    ruleSetsGoingWith('b', ruleSets).map(({ name }) => name),
    ['録画の記録', '留守の週'],
  )
  assert.deepEqual(ruleSetsGoingWith('c', ruleSets), [])
  assert.equal(
    goingToo(['録画の記録', '留守の週']),
    '通知ルール「録画の記録」「留守の週」も削除します。',
  )
  assert.equal(goingToo([]), undefined)
})

function sentAt(
  id: string,
  occurredAt: string,
  destinationId: string,
): NotificationDelivery {
  return {
    id,
    kind: 'recordingStarted',
    occurredAt,
    destinationId,
    state: 'sent',
  }
}

test('the log is narrowed to a destination only while that destination is held', () => {
  const destinations = [{ id: 'a' }, { id: 'b' }]

  assert.equal(narrowedTo(destinations, 'b'), 'b')
  assert.equal(narrowedTo(destinations, undefined), undefined)
  assert.equal(narrowedTo(destinations, 'gone'), undefined)
})

const ids = (rows: readonly NotificationDelivery[]) => rows.map(({ id }) => id)

test('the log of every destination starts from the page the screen was drawn with, and ends there when that page named no next', () => {
  const rows = [
    sentAt('a1', '2026-11-09T12:00:00Z', 'a'),
    sentAt('b1', '2026-11-09T11:00:00Z', 'b'),
  ]

  assert.deepEqual(
    deliveryLogOf({ deliveries: rows, deliveriesNext: 'after-b1' }),
    {
      rows,
      after: 'after-b1',
      ended: false,
    },
  )
  assert.deepEqual(deliveryLogOf({ deliveries: rows }), {
    rows,
    after: undefined,
    ended: true,
  })
})

test('a log not read yet has no rows and asks for its first page', () => {
  assert.deepEqual(
    { rows: UNREAD_LOG.rows, after: UNREAD_LOG.after, ended: UNREAD_LOG.ended },
    { rows: [], after: undefined, ended: false },
  )
})

test('a page read goes after the rows already read in the order it came, keeps no row twice, and the log ends when the page names no next', () => {
  const log = deliveryLogOf({
    deliveries: [sentAt('a1', '2026-11-09T12:00:00Z', 'a')],
    deliveriesNext: 'after-a1',
  })

  const read = withDeliveryPage(log, {
    deliveries: [
      sentAt('a1', '2026-11-09T12:00:00Z', 'a'),
      sentAt('b1', '2026-11-09T12:00:00Z', 'b'),
      sentAt('a2', '2026-11-09T11:00:00Z', 'a'),
    ],
    next: 'after-a2',
  })
  const ended = withDeliveryPage(read, {
    deliveries: [sentAt('b2', '2026-11-09T10:00:00Z', 'b')],
  })

  assert.deepEqual(ids(read.rows), ['a1', 'b1', 'a2'])
  assert.equal(read.after, 'after-a2')
  assert.equal(read.ended, false)
  assert.deepEqual(ids(ended.rows), ['a1', 'b1', 'a2', 'b2'])
  assert.equal(ended.after, undefined)
  assert.equal(ended.ended, true)
  assert.deepEqual(ids(log.rows), ['a1'])
})

test('a first page read again goes on top of what was read, each row once in its fresh state, and keeps everything below', () => {
  const log = withDeliveryPage(
    deliveryLogOf({
      deliveries: [
        sentAt('a2', '2026-11-09T12:00:00Z', 'a'),
        sentAt('b1', '2026-11-09T11:00:00Z', 'b'),
      ],
      deliveriesNext: 'after-b1',
    }),
    {
      deliveries: [
        sentAt('a1', '2026-11-09T10:00:00Z', 'a'),
        sentAt('b0', '2026-11-09T09:00:00Z', 'b'),
      ],
      next: 'after-b0',
    },
  )
  const fresh = {
    ...sentAt('a2', '2026-11-09T12:00:00Z', 'a'),
    state: 'failed' as const,
  }

  const again = withFirstPageAgain(
    log,
    [sentAt('a3', '2026-11-09T12:30:00Z', 'a'), fresh],
    new Set(['a', 'b']),
  )

  assert.deepEqual(ids(again.rows), ['a3', 'a2', 'b1', 'a1', 'b0'])
  assert.equal(again.rows[1].state, 'failed')
  assert.equal(again.after, 'after-b0')
  assert.equal(again.ended, false)
})

test('a first page read again leaves out the rows of a destination that is gone', () => {
  const log = deliveryLogOf({
    deliveries: [
      sentAt('a1', '2026-11-09T12:00:00Z', 'a'),
      sentAt('b1', '2026-11-09T11:00:00Z', 'b'),
      sentAt('a0', '2026-11-09T10:00:00Z', 'a'),
    ],
  })

  const again = withFirstPageAgain(
    log,
    [sentAt('a1', '2026-11-09T12:00:00Z', 'a')],
    new Set(['a']),
  )

  assert.deepEqual(ids(again.rows), ['a1', 'a0'])
  assert.equal(again.ended, true)
})

test('rule sets stop at twenty', () => {
  assert.ok(!ruleSetsFull(19))
  assert.ok(ruleSetsFull(20))
})

test('a name is one to sixty-four characters once trimmed', () => {
  assert.ok(!nameFits('   '))
  assert.ok(nameFits(' 家の Slack '))
  assert.ok(nameFits('あ'.repeat(64)))
  assert.ok(!nameFits('あ'.repeat(65)))
})

test('a new single notice goes to every destination that is on', () => {
  assert.deepEqual(
    destinationsByDefault([
      { id: 'a', enabled: true },
      { id: 'b', enabled: false },
      { id: 'c', enabled: true },
    ]),
    ['a', 'c'],
  )
})

test('a choice toggles in and out', () => {
  assert.deepEqual(toggled(['a', 'b'], 'a'), ['b'])
  assert.deepEqual(toggled(['b'], 'a'), ['b', 'a'])
})

test('a single notice says its station, how early and where it goes', () => {
  assert.equal(
    watchLine({
      channelName: '見本テレビ',
      leadMinutes: 3,
      destinationNames: ['見本の Slack', '見本の Discord'],
    }),
    '見本テレビ · 3 分前 · 見本の Slack・見本の Discord',
  )
  assert.equal(
    watchLine({ channelName: '', leadMinutes: 0, destinationNames: [] }),
    '開始時',
  )
})

test('a programme on the day shown has yet to start while the clock is before it', () => {
  assert.ok(yetToStart({ startMin: 601 }, 600, '2030-01-02', '2030-01-02'))
  assert.ok(!yetToStart({ startMin: 600 }, 600, '2030-01-02', '2030-01-02'))
  assert.ok(!yetToStart({ startMin: 599 }, 600, '2030-01-02', '2030-01-02'))
})

test('a programme on another day has yet to start only when that day is after today', () => {
  assert.ok(yetToStart({ startMin: 0 }, undefined, '2030-01-03', '2030-01-02'))
  assert.ok(!yetToStart({ startMin: 0 }, undefined, '2030-01-01', '2030-01-02'))
  assert.ok(!yetToStart({ startMin: 0 }, undefined, '2030-01-02', '2030-01-02'))
  assert.ok(!yetToStart({ startMin: 0 }, undefined, '2030-01-03', undefined))
})

function watchAt(id: string, startAt: string) {
  return {
    id,
    leadMinutes: 3 as const,
    title: id,
    channelName: 'みなと総合1',
    startAt,
    endAt: startAt,
    destinationNames: [],
  }
}

test('a notice stands before the first entry that starts after it', () => {
  const own = [
    { id: 'a', startAt: '2030-01-02T10:00:00Z' },
    { id: 'b', startAt: '2030-01-02T12:00:00Z' },
  ]
  const among = amongWatches(own, (one) => one.startAt, [
    watchAt('w2', '2030-01-02T13:00:00Z'),
    watchAt('w1', '2030-01-02T11:00:00Z'),
  ])

  assert.deepEqual(
    among.map((one) => one.watch?.id ?? one.own?.id),
    ['a', 'w1', 'b', 'w2'],
  )
})

test('a notice starting with an entry stands after it, and an entry of no start keeps its place', () => {
  const own: { id: string; startAt?: string }[] = [
    { id: 'a', startAt: '2030-01-02T10:00:00Z' },
    { id: 'none' },
    { id: 'b', startAt: '2030-01-02T12:00:00Z' },
  ]
  const among = amongWatches(own, (one) => one.startAt, [
    watchAt('w', '2030-01-02T10:00:00Z'),
  ])

  assert.deepEqual(
    among.map((one) => one.watch?.id ?? one.own?.id),
    ['a', 'none', 'w', 'b'],
  )
})

test('notices alone make a list of their own', () => {
  const among = amongWatches(
    [] as { startAt: string }[],
    (one) => one.startAt,
    [watchAt('w', '2030-01-02T10:00:00Z')],
  )

  assert.equal(among.length, 1)
  assert.equal(among[0].watch?.id, 'w')
})

test('what a single notice tells has words of its own in the record of what was sent', () => {
  assert.equal(eventLabelOf('programmeStarting'), '放送開始')
  assert.equal(eventLabelOf('watchedProgrammeMoved'), '放送時刻の変更')
  assert.equal(eventLabelOf('watchedProgrammeGone'), '放送の取り消し')
})

test('a refusal for what is no longer there is said where it outlives the row, any other stays where it was asked', () => {
  assert.equal(
    saidOfTheGone({ state: 'rejected', message: '残っていない', gone: true }),
    '残っていない',
  )
  assert.equal(
    saidOfTheGone({ state: 'rejected', message: '受け付けられない' }),
    undefined,
  )
  assert.equal(saidOfTheGone({ state: 'unauthenticated' }), undefined)
  assert.equal(saidOfTheGone({ state: 'ok' }), undefined)
})

test('the kind Carina calls push is the browser kind the screen draws, and the webhooks keep theirs', () => {
  assert.equal(destinationKindOf('push'), 'webPush')
  assert.equal(destinationKindOf('slack'), 'slack')
  assert.equal(destinationKindOf('discord'), 'discord')
  assert.equal(
    destinationKindOf('email' as CarinaDestinationKind),
    'email' as DestinationKind,
  )
})

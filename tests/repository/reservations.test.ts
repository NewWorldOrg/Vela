import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { formatClockSpan, formatMoment, formatMomentSpan } from '@/lib/format'

interface Sent {
  method: string
  path: string
  query: Record<string, unknown>
  id?: string
  body?: Record<string, unknown>
}

const sent: Sent[] = []

const store: {
  services: unknown[]
  pages: unknown[]
  recordings: unknown[]
  rules: unknown[]
  programme: unknown
  programmeStatus: number
  writeStatus: number
  settlement: unknown
  refused: unknown
  discardStatus: number
  discarded: unknown
  listingStatus: number
  listingMessage: string
} = {
  services: [],
  pages: [],
  recordings: [],
  rules: [],
  programme: undefined,
  programmeStatus: 200,
  writeStatus: 200,
  settlement: undefined,
  refused: null,
  discardStatus: 200,
  discarded: { reservationId: 'a1' },
  listingStatus: 200,
  listingMessage: '',
}

interface Over {
  [key: string]: unknown
}

const service = (networkId: number, serviceId: number, name: string) => ({
  networkId,
  serviceId,
  name,
  category: 'television',
  remoteControlKeyId: null,
  selectedChannel: { system: 'isdbT' },
  candidates: [],
})

const window = (startAt: string, endAt: string, over: Over = {}) => ({
  startAt,
  endAt,
  endAtConfirmed: true,
  marginBeforeSeconds: 0,
  marginAfterSeconds: 0,
  effectiveStartAt: startAt,
  effectiveEndAt: endAt,
  ...over,
})

const reservation = (over: Over = {}) => ({
  id: 'a1',
  programme: {
    id: '131-1310-40001',
    networkId: 131,
    serviceId: 1310,
    eventId: 40001,
    startsAt: '2026-08-08T12:10:00Z',
    name: '週末キッチンの手帖',
    summary: '旬の野菜だけで組み立てる仕込みと保存',
    extended: '',
    genres: [],
    capturedAt: '2026-08-08T10:00:00Z',
  },
  origin: 'byHand',
  ruleId: null,
  priority: 10,
  encodeWhenRecorded: true,
  window: window('2026-08-08T12:10:00Z', '2026-08-08T13:40:00Z'),
  standing: 'scheduled',
  startedAt: null,
  recordingOutcome: null,
  reception: { unavailable: false, since: null },
  epg: {
    diverged: false,
    detail: [],
    programmeMissing: false,
    acknowledgedAt: null,
  },
  broadcastGroup: { key: null, role: 'standalone' },
  cancellation: null,
  endedWithout: null,
  createdAt: '2026-08-08T10:00:00Z',
  ...over,
})

const onNetwork = (
  id: string,
  networkId: number,
  name: string,
  over: Over = {},
) =>
  reservation({
    id,
    programme: {
      ...reservation().programme,
      id: `${networkId}-${networkId * 10}-1`,
      networkId,
      serviceId: networkId * 10,
      name,
    },
    ...over,
  })

const page = (items: unknown[], over: Over = {}) => ({
  items,
  total: items.length,
  currentPage: 1,
  lastPage: 1,
  perPage: 200,
  ...over,
})

const answered = (status: number) => ({ status, ok: status < 400 })

const settlementOf = (verdict: string | null) => ({
  reservation: reservation(),
  verdict,
  instead: [],
  seatsLeftOut: 0,
})

interface Asking {
  params?: {
    query?: Record<string, unknown>
    path?: { id: string }
  }
  body?: Record<string, unknown>
}

const write = (method: string) => async (path: string, init?: Asking) => {
  sent.push({
    method,
    path,
    query: init?.params?.query ?? {},
    id: init?.params?.path?.id,
    body: init?.body,
  })

  return store.writeStatus < 400
    ? {
        data: { status: true, message: '', data: store.settlement },
        response: answered(store.writeStatus),
      }
    : {
        error: { status: false, message: '', data: store.refused },
        response: answered(store.writeStatus),
      }
}

mock.module('@/repository/client/carina', {
  namedExports: {
    carinaClient: () => ({
      GET: async (path: string, init?: Asking) => {
        sent.push({ method: 'GET', path, query: init?.params?.query ?? {} })

        if (path === '/api/services') {
          return { data: { data: store.services }, response: answered(200) }
        }

        if (path === '/api/rules') {
          return {
            data: { data: { rules: store.rules, total: store.rules.length } },
            response: answered(200),
          }
        }

        if (path === '/api/recordings') {
          return {
            data: { data: page(store.recordings) },
            response: answered(200),
          }
        }

        if (path === '/api/programs/{id}') {
          return store.programmeStatus === 200
            ? { data: { data: store.programme }, response: answered(200) }
            : { data: undefined, response: answered(store.programmeStatus) }
        }

        if (store.listingStatus !== 200) {
          return {
            data: undefined,
            error: {
              status: false,
              message: store.listingMessage,
              data: null,
            },
            response: answered(store.listingStatus),
          }
        }

        const wanted = Number(init?.params?.query?.page ?? 1)

        return {
          data: { data: store.pages[wanted - 1] },
          response: answered(200),
        }
      },
      POST: write('POST'),
      PATCH: write('PATCH'),
      DELETE: async (path: string, init?: Asking) => {
        sent.push({
          method: 'DELETE',
          path,
          query: {},
          id: init?.params?.path?.id,
        })

        const ok = store.discardStatus < 400
        const body = { status: ok, message: '', data: store.discarded }

        return {
          ...(ok ? { data: body } : { error: body }),
          response: answered(store.discardStatus),
        }
      },
    }),
    revalidatingCarinaClient: () => {
      throw new Error('reservations do not revalidate')
    },
  },
})

const {
  cancelReservation,
  cancelReservations,
  countAheadByRule,
  countConflicts,
  createReservation,
  discardReservation,
  discardReservations,
  listBookings,
  listReservations,
  restoreReservation,
  reviseReservation,
  setReservationPriority,
} = await import('@/repository/reservations')

function standing(items: unknown[] = [reservation()]): void {
  sent.length = 0
  store.listingStatus = 200
  store.listingMessage = ''
  store.services = [
    service(131, 1310, '中央テレビ1'),
    service(132, 1320, '湾岸放送1'),
    service(133, 1330, 'みなと教育1'),
  ]
  store.pages = [page(items)]
  store.recordings = []
  store.rules = []
  store.programme = {
    id: '131-1310-40001',
    networkId: 131,
    serviceId: 1310,
    eventId: 40001,
    startsAt: '2026-08-08T12:10:00Z',
    name: '週末キッチンの手帖',
    summary: '',
    isShadow: false,
    hasSubtitles: false,
    isArchived: false,
    genres: [],
    items: [],
    related: [],
  }
  store.programmeStatus = 200
  store.writeStatus = 200
  store.settlement = settlementOf('secured')
  store.refused = null
}

const BEFORE_THEM_ALL = new Date('2026-08-08T00:00:00Z')

const listed = async (at: Date = BEFORE_THEM_ALL) =>
  (await listReservations({}, at)).items

const only = async (over: Over = {}) => {
  standing([reservation(over)])

  const rows = await listed()

  assert.equal(rows.length, 1)

  return rows[0]
}

const madeFor = (id: string, reservationId: string | null) => ({
  id,
  reservationId,
  programme: {
    networkId: 131,
    serviceId: 1310,
    eventId: 40001,
    startsAt: '2026-08-08T12:10:00Z',
    name: '週末キッチンの手帖',
    summary: '',
    extended: '',
    genres: [],
    capturedAt: '2026-08-08T10:00:00Z',
  },
  standing: 'ended',
  outcome: 'complete',
  outcomeDetail: [],
  startedAt: '2026-08-08T12:10:00Z',
  stoppedAt: '2026-08-08T13:40:00Z',
  abortedAt: null,
  expectedWindow: {
    start: '2026-08-08T12:10:00Z',
    end: '2026-08-08T13:40:00Z',
    durationMs: 5_400_000,
  },
  writtenDurationMs: 5_400_000,
  resumeCount: 0,
  fileSizeBytes: 1,
  outputRoot: 'primary',
  fileName: `${id}.ts`,
  tunerDeviceId: null,
  drops: {
    ccMeasured: false,
    ccDroppedPackets: null,
    ccTotalPackets: null,
    scrambledPackets: null,
    eovfCount: 0,
    measuredUpdatedAt: null,
  },
  thumbnail: { state: 'ready', fault: null, showsAnUnfinishedRecording: false },
  broadcastGroup: { key: null, role: 'standalone' },
  promisedWindowEnd: '2026-08-08T13:40:00Z',
  observedAt: '2026-08-08T13:41:00Z',
  encode: { standing: 'notEncoded', whenRecorded: true },
  unfinishedDeletion: null,
  leftScrambled: false,
  descrambledAt: null,
  gaps: [],
  missedMs: 0,
})

test('a reservation that ended without its recording says how, with what was recorded instead', async () => {
  const one = await only({
    standing: 'missed',
    endedWithout: {
      kind: 'competing',
      tuneFailure: null,
      gaveUpBecause: null,
      recordedInstead: { id: 'b2', title: '湾岸の朝' },
      at: '2026-08-08T12:10:00Z',
    },
  })

  assert.deepEqual(one.endedWithout, {
    kind: 'competing',
    recordedInstead: { id: 'b2', title: '湾岸の朝' },
    at: '2026-08-08T12:10:00Z',
  })
})

test('a tuner that failed says why, and a recording given up says what made it stop', async () => {
  const one = await only({
    standing: 'missed',
    endedWithout: {
      kind: 'tuneFailure',
      tuneFailure: 'noLock',
      gaveUpBecause: 'broadcastOver',
      recordedInstead: null,
      at: '2026-08-08T12:10:05Z',
    },
  })

  assert.deepEqual(one.endedWithout, {
    kind: 'tuneFailure',
    tuneFailure: 'noLock',
    gaveUpBecause: 'broadcastOver',
    at: '2026-08-08T12:10:05Z',
  })
})

test('a reservation that has not ended without its recording carries no ending', async () => {
  assert.equal((await only()).endedWithout, undefined)
})

test('one read of the recordings hands back every recording beside the reservations, so a search reads them once', async () => {
  standing([reservation({ id: 'a1', standing: 'complete' })])
  store.recordings = [madeFor('rec-1', 'a1'), madeFor('rec-2', null)]

  const listing = await listReservations({ show: 'all' }, BEFORE_THEM_ALL)

  assert.deepEqual(
    listing.everyRecording.map((one) => one.id),
    ['rec-1', 'rec-2'],
  )
  assert.deepEqual(
    listing.recordings.map((one) => one.id),
    ['rec-1'],
  )
  assert.equal(sent.filter((one) => one.path === '/api/recordings').length, 1)
})

test('a reservation names the recording it came to', async () => {
  standing([reservation({ id: 'a1', standing: 'complete' })])
  store.recordings = [madeFor('rec-1', 'a1')]

  const rows = await listed()

  assert.equal(rows[0].recordingId, 'rec-1')
})

test('a reservation that came to no recording still stands, naming none', async () => {
  standing([reservation({ id: 'a1' })])
  store.recordings = [madeFor('rec-1', 'other')]

  const rows = await listed()

  assert.equal(rows.length, 1)
  assert.equal(rows[0].id, 'a1')
  assert.equal(rows[0].standing, 'scheduled')
  assert.equal(rows[0].recordingId, undefined)
})

test('a recording no reservation asked for reaches no reservation', async () => {
  standing([reservation({ id: 'a1' })])
  store.recordings = [madeFor('rec-1', null)]

  const rows = await listed()

  assert.equal(rows[0].recordingId, undefined)
})

test('two reservations read the recordings that name them', async () => {
  standing([
    reservation({ id: 'a1', standing: 'complete' }),
    onNetwork('a2', 132, '湾岸の朝', { standing: 'failed' }),
  ])
  store.recordings = [madeFor('rec-2', 'a2'), madeFor('rec-1', 'a1')]

  const rows = await listed()

  assert.deepEqual(
    rows.map((one) => [one.id, one.recordingId]),
    [
      ['a1', 'rec-1'],
      ['a2', 'rec-2'],
    ],
  )
})

test('a reservation is named by the channel the services call it', async () => {
  const one = await only()

  assert.equal(one.channelName, '中央テレビ1')
})

test('a channel the services no longer name is still named', async () => {
  standing()
  store.services = []

  const rows = await listed()

  assert.equal(rows[0].channelName, '131-1310')
})

test('the window is spelled in the zone broadcasting runs on', async () => {
  const one = await only()

  assert.equal(
    one.whenLabel,
    formatMomentSpan('2026-08-08T12:10:00Z', '2026-08-08T13:40:00Z'),
  )
})

test('a recording under way is read as the standing', async () => {
  const one = await only({
    standing: 'recording',
    startedAt: '2026-08-08T12:10:00Z',
  })

  assert.equal(one.standing, 'recording')
})

test('an unsettled end holds beside a conflict rather than instead of it', async () => {
  const one = await only({
    standing: 'conflict',
    window: window('2026-08-08T12:10:00Z', '2026-08-08T13:40:00Z', {
      endAtConfirmed: false,
    }),
  })

  assert.equal(one.standing, 'conflict')
  assert.equal(one.endAtConfirmed, false)
})

test('a settled end says so', async () => {
  const one = await only()

  assert.equal(one.endAtConfirmed, true)
})

test('a service that cannot be received is marked', async () => {
  const one = await only({
    reception: { unavailable: true, since: '2026-08-07T00:00:00Z' },
  })

  assert.equal(one.standing, 'scheduled')
  assert.equal(one.receptionUnavailable, true)
})

test('a service that can be received is not marked', async () => {
  const one = await only()

  assert.equal(one.receptionUnavailable, false)
})

const DIVERGED = {
  diverged: true,
  detail: [
    {
      field: 'startAt',
      before: '2026-08-08T12:10:00Z',
      after: '2026-08-08T12:40:00Z',
      detectedAt: '2026-08-07T22:05:00Z',
    },
    {
      field: 'name',
      before: '週末キッチンの手帖',
      after: '週末キッチンの手帖 特別編',
      detectedAt: '2026-08-07T23:15:00Z',
    },
  ],
  programmeMissing: false,
  acknowledgedAt: null,
}

const GONE = {
  diverged: false,
  detail: [],
  programmeMissing: true,
  acknowledgedAt: null,
}

test('a programme the guide has moved is marked, and says what moved', async () => {
  const one = await only({ epg: DIVERGED })

  assert.equal(one.epg?.diverged, true)
  assert.equal(one.epg?.programmeMissing, false)
  assert.deepEqual(one.epg?.changes, [
    {
      field: '開始',
      before: formatMoment('2026-08-08T12:10:00Z'),
      after: formatMoment('2026-08-08T12:40:00Z'),
    },
    {
      field: '番組名',
      before: '週末キッチンの手帖',
      after: '週末キッチンの手帖 特別編',
    },
  ])
  assert.equal(one.epg?.noticedAt, formatMoment('2026-08-07T23:15:00Z'))
})

test('a programme the guide has dropped is marked as gone, not as moved', async () => {
  const one = await only({ epg: GONE })

  assert.equal(one.epg?.programmeMissing, true)
  assert.equal(one.epg?.diverged, false)
  assert.deepEqual(one.epg?.changes, [])
  assert.equal(one.epg?.noticedAt, undefined)
})

test('a programme the guide still agrees with carries no mark at all', async () => {
  assert.equal((await only()).epg, undefined)
})

test('a field the guide moved that this build cannot name is still said out loud', async () => {
  const one = await only({
    epg: {
      diverged: true,
      detail: [
        {
          field: 'somethingElseEntirely',
          before: null,
          after: 'あとの値',
          detectedAt: '2026-08-07T22:05:00Z',
        },
      ],
      programmeMissing: false,
      acknowledgedAt: null,
    },
  })

  assert.deepEqual(one.epg?.changes, [
    { field: '未知の値', before: '—', after: 'あとの値' },
  ])
})

test('the priority the API carries reaches the screen', async () => {
  const one = await only({ priority: 25 })

  assert.equal(one.priority, 25)
})

test('the origin is spelled the way the screen names it', async () => {
  assert.equal((await only()).origin, '手動')
  assert.equal((await only({ origin: 'byRule' })).origin, 'ルール')
})

const CONTENDED = [
  onNetwork('a1', 131, '週末キッチンの手帖'),
  onNetwork('b2', 132, '金曜シネマ', {
    standing: 'conflict',
    window: window('2026-08-08T13:00:00Z', '2026-08-08T15:00:00Z'),
  }),
  onNetwork('c3', 133, '深夜アニメ劇場', {
    priority: 18,
    window: window('2026-08-08T13:10:00Z', '2026-08-08T14:00:00Z'),
  }),
  onNetwork('d4', 132, '同じ流れの裏番組', {
    window: window('2026-08-08T13:00:00Z', '2026-08-08T15:00:00Z'),
  }),
  onNetwork('e5', 134, '取り消された予約', {
    standing: 'cancelled',
    window: window('2026-08-08T13:00:00Z', '2026-08-08T14:00:00Z'),
  }),
  onNetwork('f6', 135, '重ならない予約', {
    window: window('2026-08-08T16:00:00Z', '2026-08-08T17:00:00Z'),
  }),
]

const contended = async () => {
  standing(CONTENDED)

  const rows = await listed()
  const one = rows.find((row) => row.id === 'b2')

  assert.ok(one?.conflict)

  return one.conflict
}

test('the counterparts are the overlapping seats on another stream', async () => {
  const conflict = await contended()

  assert.deepEqual(
    conflict.entries.map((entry) => entry.title),
    ['週末キッチンの手帖', '深夜アニメ劇場'],
  )
})

test('a counterpart is spelled by its channel and its clock', async () => {
  const conflict = await contended()

  assert.equal(
    conflict.entries[0].meta,
    `中央テレビ1 · ${formatClockSpan(
      '2026-08-08T12:10:00Z',
      '2026-08-08T13:40:00Z',
    )}`,
  )
})

test('the line under the headline counts the streams and the programmes on them', async () => {
  const conflict = await contended()

  assert.equal(conflict.headline, '録画が重なっています')
  assert.equal(conflict.body, '地上波のチューナー 2 本に 3 番組')
})

test('raising the priority asks for one above the highest counterpart', async () => {
  const conflict = await contended()

  assert.equal(conflict.raiseTo, 19)
})

test('a reservation holding its seat is offered no counterparts', async () => {
  standing(CONTENDED)

  const rows = await listed()

  assert.equal(rows.find((row) => row.id === 'a1')?.conflict, undefined)
})

test('every page the store names is walked', async () => {
  sent.length = 0
  store.services = []
  store.pages = [
    page([onNetwork('a1', 131, '一枚目')], { lastPage: 2, total: 2 }),
    page([onNetwork('b2', 132, '二枚目')], {
      currentPage: 2,
      lastPage: 2,
      total: 2,
    }),
  ]

  const rows = await listed()

  assert.deepEqual(
    rows.map((row) => row.title),
    ['一枚目', '二枚目'],
  )
})

const CANCELLED_EARLY = onNetwork('x1', 141, '取り消した昼の番組', {
  standing: 'cancelled',
  window: window('2026-08-08T02:00:00Z', '2026-08-08T03:00:00Z'),
})

const MIXED = [
  CANCELLED_EARLY,
  onNetwork('x2', 142, '取り消した夜の番組', {
    standing: 'cancelled',
    window: window('2026-08-08T12:00:00Z', '2026-08-08T13:00:00Z'),
  }),
  onNetwork('x3', 143, '撮り逃した番組', {
    standing: 'missed',
    window: window('2026-08-08T01:00:00Z', '2026-08-08T02:00:00Z'),
  }),
  onNetwork('x4', 144, '録り終えた番組', {
    standing: 'complete',
    startedAt: '2026-08-08T01:00:00Z',
    recordingOutcome: 'complete',
    window: window('2026-08-08T01:00:00Z', '2026-08-08T02:00:00Z'),
  }),
  onNetwork('x5', 145, '録画に失敗した番組', {
    standing: 'failed',
    startedAt: '2026-08-08T01:00:00Z',
    recordingOutcome: 'failed',
    window: window('2026-08-08T01:00:00Z', '2026-08-08T02:00:00Z'),
  }),
  onNetwork('x6', 146, 'これから録る番組', {
    window: window('2026-08-08T12:00:00Z', '2026-08-08T13:00:00Z'),
  }),
  onNetwork('x7', 147, '尻切れになった番組', {
    standing: 'truncated',
    startedAt: '2026-08-08T01:00:00Z',
    recordingOutcome: 'truncated',
    window: window('2026-08-08T01:00:00Z', '2026-08-08T02:00:00Z'),
  }),
  onNetwork('x8', 148, '競合したままの番組', {
    standing: 'conflict',
    window: window('2026-08-08T12:00:00Z', '2026-08-08T13:00:00Z'),
  }),
  onNetwork('x9', 149, 'いま録っている番組', {
    standing: 'recording',
    startedAt: '2026-08-08T05:30:00Z',
    window: window('2026-08-08T05:30:00Z', '2026-08-08T07:00:00Z'),
  }),
]

const mixedAt = async (at: string, filter: { show?: 'all' } = {}) => {
  standing(MIXED)
  store.recordings = [
    madeFor('rec-x4', 'x4'),
    madeFor('rec-x5', 'x5'),
    madeFor('rec-x7', 'x7'),
  ]

  return listReservations(filter, new Date(at))
}

const AFTER_THE_FIRST = '2026-08-08T06:00:00Z'

test('a cancellation is left out of the line until every one is asked for', async () => {
  const { items } = await mixedAt(AFTER_THE_FIRST)

  assert.deepEqual(
    items.map((row) => row.id),
    ['x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9'],
  )
})

test('a recording that ran to the end keeps its reservation in the line as its result', async () => {
  const { items } = await mixedAt(AFTER_THE_FIRST)

  assert.equal(items.find((row) => row.id === 'x4')?.title, '録り終えた番組')
})

test('the two left out are listed when every one is asked for', async () => {
  const { items } = await mixedAt(AFTER_THE_FIRST, { show: 'all' })

  assert.deepEqual(
    items.map((row) => row.id),
    ['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9'],
  )
  assert.deepEqual(
    [
      items.find((row) => row.id === 'x1')?.title,
      items.find((row) => row.id === 'x4')?.title,
    ],
    ['取り消した昼の番組', '録り終えた番組'],
  )
})

test('a cancellation still ahead of its end waits for every one to be asked for', async () => {
  const held = await mixedAt(AFTER_THE_FIRST)
  const every = await mixedAt(AFTER_THE_FIRST, { show: 'all' })

  assert.equal(
    held.items.find((row) => row.id === 'x2'),
    undefined,
  )
  assert.equal(
    every.items.find((row) => row.id === 'x2')?.title,
    '取り消した夜の番組',
  )
})

test('a missed, failed or cut-short reservation stays at its broadcast once it is over', async () => {
  const { items } = await mixedAt('2026-08-09T00:00:00Z')

  assert.deepEqual(
    items.map((row) => row.id),
    ['x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9'],
  )
})

test('the margin the recording would have run on does not hold it in', async () => {
  standing([
    onNetwork('m1', 147, '余白のついた取消', {
      standing: 'cancelled',
      window: window('2026-08-08T02:00:00Z', '2026-08-08T03:00:00Z', {
        marginAfterSeconds: 600,
        effectiveEndAt: '2026-08-08T03:10:00Z',
      }),
    }),
  ])

  const { items } = await listReservations({}, new Date('2026-08-08T03:05:00Z'))

  assert.deepEqual(items, [])
})

test('the whole list is counted by the store, not by what is left in it', async () => {
  standing(MIXED)
  store.pages = [page(MIXED, { total: 41 })]
  store.recordings = [
    madeFor('rec-x4', 'x4'),
    madeFor('rec-x5', 'x5'),
    madeFor('rec-x7', 'x7'),
  ]

  const result = await listReservations({}, new Date(AFTER_THE_FIRST))

  assert.equal(result.total, 41)
  assert.deepEqual(
    result.items.map((row) => row.id),
    ['x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9'],
  )
})

test('the filter it was asked for is handed back', async () => {
  assert.deepEqual((await mixedAt(AFTER_THE_FIRST)).filter, {})
  assert.deepEqual((await mixedAt(AFTER_THE_FIRST, { show: 'all' })).filter, {
    show: 'all',
  })
})

const OVER = window('2026-08-08T01:00:00Z', '2026-08-08T02:00:00Z')

const EVERY_STANDING = [
  onNetwork('s1', 141, '確保したまま終わった番組', { window: OVER }),
  onNetwork('s2', 142, '競合したまま終わった番組', {
    standing: 'conflict',
    window: OVER,
  }),
  onNetwork('s3', 143, '取り消した番組', {
    standing: 'cancelled',
    window: OVER,
  }),
  onNetwork('s4', 144, '撮り逃した番組', { standing: 'missed', window: OVER }),
  onNetwork('s5', 145, 'いま録っている番組', {
    standing: 'recording',
    startedAt: '2026-08-08T01:00:00Z',
    window: OVER,
  }),
  onNetwork('s6', 146, '録り終えた番組', {
    standing: 'complete',
    startedAt: '2026-08-08T01:00:00Z',
    recordingOutcome: 'complete',
    window: OVER,
  }),
  onNetwork('s7', 147, '尻切れになった番組', {
    standing: 'truncated',
    startedAt: '2026-08-08T01:00:00Z',
    recordingOutcome: 'truncated',
    window: OVER,
  }),
  onNetwork('s8', 148, '録画に失敗した番組', {
    standing: 'failed',
    startedAt: '2026-08-08T01:00:00Z',
    recordingOutcome: 'failed',
    window: OVER,
  }),
]

const AFTER_EVERY_STANDING = new Date('2026-08-08T03:00:00Z')

test('after the broadcast, every reservation but the cancelled one stays in the line', async () => {
  standing(EVERY_STANDING)
  store.recordings = [
    madeFor('rec-s6', 's6'),
    madeFor('rec-s7', 's7'),
    madeFor('rec-s8', 's8'),
  ]

  const { items } = await listReservations({}, AFTER_EVERY_STANDING)

  assert.deepEqual(
    items.map((row) => row.standing),
    [
      'scheduled',
      'conflict',
      'missed',
      'recording',
      'complete',
      'truncated',
      'failed',
    ],
  )
})

test('asking for every one brings the cancelled back and nothing else changes', async () => {
  standing(EVERY_STANDING)

  const { items } = await listReservations(
    { show: 'all' },
    AFTER_EVERY_STANDING,
  )

  assert.deepEqual(
    items.map((row) => row.standing),
    [
      'scheduled',
      'conflict',
      'cancelled',
      'missed',
      'recording',
      'complete',
      'truncated',
      'failed',
    ],
  )
})

test('before the broadcast has ended, every standing but the cancelled one is listed', async () => {
  standing(EVERY_STANDING)
  store.recordings = [
    madeFor('rec-s6', 's6'),
    madeFor('rec-s7', 's7'),
    madeFor('rec-s8', 's8'),
  ]

  const { items } = await listReservations({}, BEFORE_THEM_ALL)

  assert.equal(items.length, EVERY_STANDING.length - 1)
})

test('a reservation shown as having its recording deleted is left out of the line until every one is asked for, and a failed one stays', async () => {
  standing(EVERY_STANDING)
  store.recordings = [madeFor('rec-s7', 's7')]

  const held = await listReservations({}, AFTER_EVERY_STANDING)
  const every = await listReservations({ show: 'all' }, AFTER_EVERY_STANDING)

  assert.deepEqual(
    held.items.map((row) => row.id),
    ['s1', 's2', 's4', 's5', 's7', 's8'],
  )
  assert.equal(
    every.items.find((row) => row.id === 's6')?.title,
    '録り終えた番組',
  )
  assert.equal(
    every.items.find((row) => row.id === 's6')?.recordingId,
    undefined,
  )
  assert.equal(
    every.items.find((row) => row.id === 's8')?.recordingId,
    undefined,
  )
})

test('creating asks with the start the programme is announced for, and names the reservation it made so it can be taken back', async () => {
  standing()

  const result = await createReservation('131-1310-40001')

  assert.deepEqual(result, {
    state: 'ok',
    verdict: 'secured',
    reservationId: 'a1',
  })

  const asked = sent.find(
    (one) => one.path === '/api/reservations' && one.method === 'POST',
  )

  assert.deepEqual(asked?.body, {
    programme: '131-1310-40001',
    programmeStartsAt: '2026-08-08T12:10:00Z',
  })
})

test('a broadcast the guide no longer holds is refused before it is asked for', async () => {
  standing()
  store.programmeStatus = 404

  const result = await createReservation('131-1310-40001')

  assert.deepEqual(result, {
    state: 'rejected',
    message:
      'この番組は番組表にもうないため、予約できませんでした。番組表を読み直してください。',
  })
  assert.equal(
    sent.some((one) => one.method === 'POST'),
    false,
  )
})

test('a broadcast already reserved is sent back to the list, not reserved twice', async () => {
  standing()
  store.writeStatus = 409

  const result = await createReservation('131-1310-40001')

  assert.deepEqual(result, {
    state: 'rejected',
    message:
      'この番組はすでに予約されているため、予約できませんでした。取り消した予約は予約一覧から復元してください。',
  })
})

test('a listing of a moved broadcast is refused naming where it moved, with the way there', async () => {
  standing()
  store.writeStatus = 409
  store.refused = {
    refusal: 'programmeIsAMovedDuplicate',
    primary: {
      programme: '132-1320-50001',
      startsAt: '2026-08-08T13:10:00Z',
    },
  }

  const result = await createReservation('131-1310-40001')

  assert.deepEqual(result, {
    state: 'rejected',
    message: `この番組の放送枠は 湾岸放送1 の ${formatMoment('2026-08-08T13:10:00Z')} からに移動しているため、予約できませんでした。移動先の番組を予約してください。`,
    movedTo: '132-1320-50001',
  })
})

test('a moved broadcast whose other listing is not named is refused without a way there', async () => {
  standing()
  store.writeStatus = 409
  store.refused = { refusal: 'programmeIsAMovedDuplicate', primary: null }

  const result = await createReservation('131-1310-40001')

  assert.deepEqual(result, {
    state: 'rejected',
    message: 'この番組の放送枠は移動しているため、予約できませんでした。',
  })
})

test('a refusal that is not about a move keeps the reading it had', async () => {
  standing()
  store.writeStatus = 409
  store.refused = { refusal: 'alreadyReserved', primary: null }

  const result = await createReservation('131-1310-40001')

  assert.equal(result.state === 'rejected' ? result.movedTo : 'ok', undefined)
})

test('a segment of a relay carries its place in the group and the span of the whole', async () => {
  const row = await only({
    broadcastGroup: { key: 'relay:131-1310-40001', role: 'relaySegment' },
  })

  assert.deepEqual(row.relay, {
    key: 'relay:131-1310-40001',
    nth: 1,
    of: 1,
    wholeStartAt: '2026-08-08T12:10:00Z',
    wholeEndAt: '2026-08-08T13:40:00Z',
  })
})

const RELAY = { key: 'relay:131-1310-40001', role: 'relaySegment' }

const relaySegment = (
  id: string,
  startAt: string,
  endAt: string,
  standing: string,
) =>
  reservation({
    id,
    standing,
    window: window(startAt, endAt),
    broadcastGroup: RELAY,
  })

test('a relay whose first segment has left the list is still counted and spanned whole', async () => {
  standing([
    relaySegment(
      's1',
      '2026-08-08T10:00:00Z',
      '2026-08-08T11:00:00Z',
      'cancelled',
    ),
    relaySegment(
      's2',
      '2026-08-08T11:00:00Z',
      '2026-08-08T12:00:00Z',
      'recording',
    ),
    relaySegment(
      's3',
      '2026-08-08T12:00:00Z',
      '2026-08-08T13:00:00Z',
      'scheduled',
    ),
  ])

  const rows = (await listReservations({}, new Date('2026-08-08T11:30:00Z')))
    .items

  assert.deepEqual(
    rows.map((one) => one.id),
    ['s2', 's3'],
  )
  assert.deepEqual(
    rows.map((one) => one.relay),
    [
      {
        key: RELAY.key,
        nth: 2,
        of: 3,
        wholeStartAt: '2026-08-08T10:00:00Z',
        wholeEndAt: '2026-08-08T13:00:00Z',
      },
      {
        key: RELAY.key,
        nth: 3,
        of: 3,
        wholeStartAt: '2026-08-08T10:00:00Z',
        wholeEndAt: '2026-08-08T13:00:00Z',
      },
    ],
  )
})

test('a reservation standing alone or on a moved broadcast carries no relay', async () => {
  assert.equal((await only()).relay, undefined)
  assert.equal(
    (
      await only({
        broadcastGroup: {
          key: 'movement:131-1310-40001',
          role: 'movementPrimary',
        },
      })
    ).relay,
    undefined,
  )
})

test('a cancellation for the same broadcast is told apart from one by hand', async () => {
  const later = new Date('2026-08-08T00:00:00Z')

  standing([
    reservation({
      id: 'same',
      standing: 'cancelled',
      cancellation: 'sameBroadcast',
    }),
    reservation({ id: 'hand', standing: 'cancelled', cancellation: 'byHand' }),
  ])

  const rows = (await listReservations({ show: 'all' }, later)).items

  assert.equal(rows.find((one) => one.id === 'same')?.sameBroadcast, true)
  assert.equal(rows.find((one) => one.id === 'hand')?.sameBroadcast, undefined)
})

test('cancelling names the reservation it was pressed on', async () => {
  standing()
  store.settlement = settlementOf(null)

  const result = await cancelReservation('b2')

  assert.deepEqual(result, { state: 'ok', verdict: undefined })
  assert.equal(sent.at(-1)?.path, '/api/reservations/{id}/cancel')
  assert.equal(sent.at(-1)?.id, 'b2')
})

test('a reservation being recorded is refused in the screen own words', async () => {
  standing()
  store.writeStatus = 409

  const result = await cancelReservation('b2')

  assert.deepEqual(result, {
    state: 'rejected',
    message:
      'この予約はいま録画中か、すでに終わっているため、取り消せませんでした。最新の状態を読み直してください。',
  })
})

test('restoring names the reservation it was pressed on', async () => {
  standing()

  const result = await restoreReservation('b2')

  assert.deepEqual(result, { state: 'ok', verdict: 'secured' })
  assert.equal(sent.at(-1)?.path, '/api/reservations/{id}/restore')
  assert.equal(sent.at(-1)?.id, 'b2')
})

test('the priority asked for is the one that was pressed for', async () => {
  standing()

  const result = await setReservationPriority('b2', 19)

  assert.deepEqual(result, { state: 'ok', verdict: 'secured' })
  assert.equal(sent.at(-1)?.method, 'PATCH')
  assert.deepEqual(sent.at(-1)?.body, { priority: 19 })
})

test('a status with no reading of its own keeps the number beside it', async () => {
  standing()
  store.writeStatus = 500

  const result = await restoreReservation('b2')

  assert.deepEqual(result, {
    state: 'rejected',
    message:
      '予約を復元できませんでした。時間をおいてからもう一度お試しください。',
  })
})

test('the window a reservation was made with is carried onto the row', async () => {
  const one = await only({
    window: window('2026-08-08T12:10:00Z', '2026-08-08T13:40:00Z', {
      marginBeforeSeconds: 10,
      marginAfterSeconds: 30,
    }),
  })

  assert.equal(one.marginBeforeSeconds, 10)
  assert.equal(one.marginAfterSeconds, 30)
})

test('a margin the API spells as a string still reads as a number', async () => {
  const one = await only({
    window: window('2026-08-08T12:10:00Z', '2026-08-08T13:40:00Z', {
      marginBeforeSeconds: '45',
      marginAfterSeconds: '90',
    }),
  })

  assert.equal(one.marginBeforeSeconds, 45)
  assert.equal(one.marginAfterSeconds, 90)
})

test('a revision carries only what it was asked to change', async () => {
  standing()

  const result = await reviseReservation('b2', { marginAfterSeconds: 30 })

  assert.deepEqual(result, { state: 'ok', verdict: 'secured' })
  assert.equal(sent.at(-1)?.method, 'PATCH')
  assert.equal(sent.at(-1)?.path, '/api/reservations/{id}')
  assert.equal(sent.at(-1)?.id, 'b2')
  assert.deepEqual(sent.at(-1)?.body, { marginAfterSeconds: 30 })
})

test('a revision may name all three at once', async () => {
  standing()

  await reviseReservation('b2', {
    priority: 12,
    marginBeforeSeconds: 10,
    marginAfterSeconds: 30,
  })

  assert.deepEqual(sent.at(-1)?.body, {
    priority: 12,
    marginBeforeSeconds: 10,
    marginAfterSeconds: 30,
  })
})

test('whether what a reservation records is encoded is carried onto the row', async () => {
  const one = await only({ encodeWhenRecorded: false })

  assert.equal(one.encodeWhenRecorded, false)
})

test('a revision may turn the encoding off on its own', async () => {
  standing()

  await reviseReservation('b2', { encodeWhenRecorded: false })

  assert.deepEqual(sent.at(-1)?.body, { encodeWhenRecorded: false })
})

test('each refusal a revision can meet is told apart from the others', async () => {
  const said = new Set<string>()

  for (const status of [400, 404, 409, 503]) {
    standing()
    store.writeStatus = status

    const result = await reviseReservation('b2', { priority: 12 })

    assert.equal(result.state, 'rejected')
    said.add(result.state === 'rejected' ? result.message : '')
  }

  assert.equal(said.size, 4)
})

test('a revision refused because the recording has started says which', async () => {
  standing()
  store.writeStatus = 409

  const result = await reviseReservation('b2', { priority: 12 })

  assert.equal(result.state, 'rejected')
  assert.match(
    result.state === 'rejected' ? result.message : '',
    /録画中か、すでに終わっている/,
  )
})

test('only a reservation still holding a seat books its programme', async () => {
  const held = ['scheduled', 'recording']
  const settled = [
    'cancelled',
    'missed',
    'conflict',
    'complete',
    'truncated',
    'failed',
  ]

  for (const state of [...held, ...settled]) {
    standing([reservation({ standing: state })])

    const bookings = await listBookings()

    assert.equal(
      bookings.has('131-1310-40001'),
      held.includes(state),
      `standing ${state}`,
    )
  }
})

test('a booking carries what the edit form has to fill itself with', async () => {
  standing([
    reservation({
      id: 'c3',
      priority: 12,
      window: window('2026-08-08T12:10:00Z', '2026-08-08T13:40:00Z', {
        marginBeforeSeconds: 10,
        marginAfterSeconds: 30,
      }),
    }),
  ])

  const booking = (await listBookings()).get('131-1310-40001')

  assert.deepEqual(booking, {
    id: 'c3',
    standing: 'scheduled',
    priority: 12,
    marginBeforeSeconds: 10,
    marginAfterSeconds: 30,
    encodeWhenRecorded: true,
  })
})

test('a booking says whether its programme is being recorded now', async () => {
  for (const [state, said] of [
    ['scheduled', 'scheduled'],
    ['recording', 'recording'],
  ]) {
    standing([reservation({ standing: state })])

    const booking = (await listBookings()).get('131-1310-40001')

    assert.equal(booking?.standing, said, `standing ${state}`)
  }
})

test('a programme asked for twice is booked by the one that holds the seat', async () => {
  standing([
    reservation({ id: 'gone', standing: 'cancelled', priority: 1 }),
    reservation({ id: 'held', standing: 'scheduled', priority: 20 }),
  ])

  const booking = (await listBookings()).get('131-1310-40001')

  assert.equal(booking?.id, 'held')
  assert.equal(booking?.priority, 20)
})

const RULE = {
  id: 'e0b5bbef-79a6-44af-b651-510e2715b790',
  name: '深夜アニメを追う',
  query: 'keyword=%E6%96%B0%E7%95%AA%E7%B5%84',
  priority: 20,
  enabled: true,
  marginBeforeSeconds: 0,
  marginAfterSeconds: 0,
  createdAt: '2026-08-01T02:00:00Z',
}

test('a reservation a rule made is named by that rule', async () => {
  standing([reservation({ origin: 'byRule', ruleId: RULE.id })])
  store.rules = [RULE]

  const rows = await listed()

  assert.equal(rows[0].ruleName, '深夜アニメを追う')
})

test('a reservation nobody asked for by rule is named by no rule', async () => {
  standing([reservation({ origin: 'byHand', ruleId: null })])
  store.rules = [RULE]

  const rows = await listed()

  assert.equal(rows[0].ruleName, undefined)
})

test('a rule counts only its own reservations that are still ahead', async () => {
  const made = (id: string, standingNow: string, ruleId: string | null) =>
    reservation({ id, standing: standingNow, ruleId })

  standing([
    made('a1', 'scheduled', RULE.id),
    made('a2', 'conflict', RULE.id),
    made('a3', 'recording', RULE.id),
    made('a4', 'complete', RULE.id),
    made('a5', 'cancelled', RULE.id),
    made('a6', 'missed', RULE.id),
    made('b1', 'scheduled', 'r-other'),
    made('c1', 'scheduled', null),
  ])

  assert.deepEqual(
    [...(await countAheadByRule())],
    [
      [RULE.id, 3],
      ['r-other', 1],
    ],
  )
})

test('a rule the API no longer holds leaves the row without a name', async () => {
  standing([reservation({ origin: 'byRule', ruleId: RULE.id })])
  store.rules = []

  const rows = await listed()

  assert.equal(rows[0].ruleName, undefined)
})

test('the rule behind a rival is named in the conflict it explains', async () => {
  standing([
    onNetwork('a1', 131, '週末キッチンの手帖', { standing: 'conflict' }),
    onNetwork('a2', 132, '灯台巡りの午後', {
      standing: 'scheduled',
      origin: 'byRule',
      ruleId: RULE.id,
    }),
  ])
  store.rules = [RULE]

  const rows = await listed()
  const conflict = rows.find((row) => row.id === 'a1')?.conflict

  assert.equal(conflict?.entries.length, 1)
  assert.equal(conflict?.entries[0].ruleName, '深夜アニメを追う')
})

function discarding(status: number, data: unknown): void {
  store.discardStatus = status
  store.discarded = data
}

test('deleting names the reservation it was pressed on', async () => {
  standing()
  discarding(200, { reservationId: 'a1' })

  const result = await discardReservation('a1')
  const asked = sent.find((one) => one.method === 'DELETE')

  assert.deepEqual(result, { state: 'ok' })
  assert.equal(asked?.path, '/api/reservations/{id}')
  assert.equal(asked?.id, 'a1')
})

const DISCARD_REFUSALS = [
  'noSuchReservation',
  'stillToBeRecorded',
  'turningIntoARecording',
  'recordingCameOfIt',
] as const

test('each reason a deletion is refused for is said apart from the others', async () => {
  standing()

  const said = new Set<string>()

  for (const refusal of DISCARD_REFUSALS) {
    discarding(refusal === 'noSuchReservation' ? 404 : 409, {
      reservationId: 'a1',
      refusal,
    })

    const result = await discardReservation('a1')

    assert.equal(result.state, 'rejected', refusal)

    const message = result.state === 'rejected' ? result.message : ''

    assert.doesNotMatch(message, /\(409\)/, refusal)
    said.add(message)
  }

  assert.equal(said.size, DISCARD_REFUSALS.length)
})

test('the reason is read from the answer, not from the status it shares', async () => {
  standing()
  discarding(409, { reservationId: 'a1', refusal: 'stillToBeRecorded' })

  const standingStill = await discardReservation('a1')

  discarding(409, { reservationId: 'a1', refusal: 'recordingCameOfIt' })

  const recorded = await discardReservation('a1')

  assert.match(
    standingStill.state === 'rejected' ? standingStill.message : '',
    /先に取り消してください/,
  )
  assert.match(
    recorded.state === 'rejected' ? recorded.message : '',
    /先にその録画を削除してください/,
  )
})

test('a refusal with no reason of its own asks to try again later', async () => {
  standing()
  discarding(409, null)

  const result = await discardReservation('a1')

  assert.equal(result.state, 'rejected')
  assert.match(
    result.state === 'rejected' ? result.message : '',
    /時間をおいてからもう一度お試しください。$/,
  )
})

test('a session that has run out is not a refusal of the deletion', async () => {
  standing()
  discarding(401, null)

  assert.deepEqual(await discardReservation('a1'), {
    state: 'unauthenticated',
  })
})

const AFTER_THEM_ALL = new Date('2026-08-09T00:00:00Z')

test('a cancelled reservation may be thrown away, and one still to come may not', async () => {
  standing([
    reservation({ id: 'a1', state: 'cancelled', standing: 'cancelled' }),
    reservation({ id: 'a2' }),
  ])

  const rows = await listReservations({ show: 'all' }, BEFORE_THEM_ALL)

  assert.deepEqual(
    rows.items.map((one) => [one.id, one.discardable]),
    [
      ['a1', true],
      ['a2', false],
    ],
  )
})

test('a cancelled reservation is brought back only while it still has a window', async () => {
  standing([
    reservation({ id: 'a1', state: 'cancelled', standing: 'cancelled' }),
    reservation({ id: 'a2' }),
  ])

  const ahead = await listReservations({ show: 'all' }, BEFORE_THEM_ALL)

  assert.deepEqual(
    ahead.items.map((one) => [one.id, one.restorable]),
    [
      ['a1', true],
      ['a2', false],
    ],
  )

  const over = await listReservations({ show: 'all' }, AFTER_THEM_ALL)

  assert.equal(
    over.items.find((one) => one.id === 'a1')?.restorable,
    false,
    'the window has closed, and the API refuses a restoration that would leave ' +
      'a row nothing will ever record',
  )
})

test('a reservation a recording came of may not be thrown away', async () => {
  standing([reservation({ id: 'a1', standing: 'complete' })])
  store.recordings = [madeFor('rec-1', 'a1')]

  const { items } = await listReservations({ show: 'all' }, AFTER_THEM_ALL)

  assert.equal(items[0].recordingId, 'rec-1')
  assert.equal(items[0].discardable, false)
})

test('a settled reservation whose recording is gone may be thrown away', async () => {
  standing([reservation({ id: 'a1', standing: 'complete' })])
  store.recordings = []

  const { items } = await listReservations({ show: 'all' }, AFTER_THEM_ALL)

  assert.equal(items[0].recordingId, undefined)
  assert.equal(items[0].discardable, true)
})

test('a reservation being recorded may not be thrown away', async () => {
  standing([reservation({ id: 'a1', standing: 'recording' })])

  assert.equal((await listed(AFTER_THEM_ALL))[0].discardable, false)
})

const MARGINED = window('2026-08-08T12:10:00Z', '2026-08-08T13:40:00Z', {
  marginAfterSeconds: 300,
  effectiveEndAt: '2026-08-08T13:45:00Z',
})

test('a conflict is thrown away only once the margin it would have run on is past', async () => {
  const at: [string, boolean][] = [
    ['2026-08-08T13:39:59Z', false],
    ['2026-08-08T13:40:00Z', false],
    ['2026-08-08T13:44:59Z', false],
    ['2026-08-08T13:45:00Z', true],
    ['2026-08-08T13:45:01Z', true],
  ]

  for (const [moment, expected] of at) {
    standing([
      reservation({
        id: 'a1',
        standing: 'conflict',
        window: MARGINED,
      }),
    ])

    assert.equal(
      (await listed(new Date(moment)))[0].discardable,
      expected,
      moment,
    )
  }
})

test('several thrown away at once are asked for one at a time, in the order given', async () => {
  standing()
  discarding(200, { reservationId: 'a1' })

  const result = await discardReservations(['a3', 'a1', 'a2'])

  assert.deepEqual(result, { state: 'ok', done: 3 })
  assert.deepEqual(
    sent.filter((one) => one.method === 'DELETE').map((one) => one.id),
    ['a3', 'a1', 'a2'],
  )
})

test('a refusal stops the rest, and says how many had gone through', async () => {
  standing()
  discarding(409, { reservationId: 'a1', refusal: 'stillToBeRecorded' })

  const result = await discardReservations(['a1', 'a2'])

  assert.equal(result.state, 'rejected')
  assert.equal(result.done, 0)
  assert.match(
    result.state === 'rejected' ? result.message : '',
    /先に取り消してください/,
  )
  assert.equal(sent.filter((one) => one.method === 'DELETE').length, 1)
})

test('a session that has run out stops the rest of a batch as well', async () => {
  standing()
  store.writeStatus = 401

  const result = await cancelReservations(['a1', 'a2'])

  assert.deepEqual(result, { state: 'unauthenticated', done: 0 })
  assert.equal(sent.filter((one) => one.path.endsWith('/cancel')).length, 1)
})

test('nothing chosen asks for nothing', async () => {
  standing()

  assert.deepEqual(await cancelReservations([]), { state: 'ok', done: 0 })
  assert.equal(sent.filter((one) => one.method === 'POST').length, 0)
})

test('a reservation ledger that will not be read throws what the API said', async () => {
  standing()
  store.listingStatus = 503
  store.listingMessage = 'The reservation ledger is out of reach.'

  await assert.rejects(
    () => listReservations({}),
    /The reservation ledger is out of reach\./,
  )

  standing()
  store.listingStatus = 503
  await assert.rejects(() => listReservations({}), /予約を読めませんでした/)
})

const displacing = (displaced: unknown[]) => ({
  ...settlementOf('secured'),
  displaced,
})

test('raising a priority names the reservations it pushed into conflict, by programme, channel, clock and origin', async () => {
  standing()
  store.rules = [RULE]
  store.settlement = displacing([
    onNetwork('d1', 132, '午後のロードショー', {
      standing: 'conflict',
      window: window('2026-08-08T05:00:00Z', '2026-08-08T07:00:00Z'),
    }),
    onNetwork('d2', 133, '夕方の情報ワイド', {
      standing: 'conflict',
      origin: 'byRule',
      ruleId: RULE.id,
      window: window('2026-08-08T06:00:00Z', '2026-08-08T08:00:00Z'),
    }),
  ])

  const result = await setReservationPriority('b2', 19)

  assert.deepEqual(result, {
    state: 'ok',
    verdict: 'secured',
    displaced: [
      {
        title: '午後のロードショー',
        meta: `湾岸放送1 · ${formatClockSpan('2026-08-08T05:00:00Z', '2026-08-08T07:00:00Z')}`,
        origin: '手動',
        ruleName: undefined,
      },
      {
        title: '夕方の情報ワイド',
        meta: `みなと教育1 · ${formatClockSpan('2026-08-08T06:00:00Z', '2026-08-08T08:00:00Z')}`,
        origin: 'ルール',
        ruleName: '深夜アニメを追う',
      },
    ],
  })
})

test('a write that pushed nothing into conflict says nothing about it', async () => {
  standing()
  store.settlement = displacing([])

  const result = await restoreReservation('b2')

  assert.deepEqual(result, { state: 'ok', verdict: 'secured' })
  assert.equal(
    sent.some((one) => one.path === '/api/services'),
    false,
  )
})

test('creating, revising and cancelling name what they pushed out the same way', async () => {
  for (const pressed of [
    () => createReservation('131-1310-40001'),
    () => reviseReservation('b2', { marginAfterSeconds: 600 }),
    () => cancelReservation('b2'),
  ]) {
    standing()
    store.settlement = displacing([
      onNetwork('d1', 132, '午後のロードショー', { standing: 'conflict' }),
    ])

    const result = await pressed()

    assert.equal(result.state, 'ok')
    assert.deepEqual(
      result.state === 'ok' && result.displaced?.map((one) => one.title),
      ['午後のロードショー'],
    )
  }
})

test('a pushed-out reservation is still named when the channels cannot be read', async () => {
  standing()
  store.services = null as unknown as unknown[]
  store.settlement = displacing([
    onNetwork('d1', 132, '午後のロードショー', { standing: 'conflict' }),
  ])

  const result = await setReservationPriority('b2', 19)

  assert.equal(result.state, 'ok')
  assert.equal(
    result.state === 'ok' &&
      result.displaced?.[0].meta.startsWith('132-1320 · '),
    true,
  )
})

test('the reservations tab counts the conflicts still to come, asking only for reservations in conflict', async () => {
  standing([
    reservation({ id: 'c1', standing: 'conflict' }),
    reservation({
      id: 'c2',
      standing: 'conflict',
      window: window('2026-08-07T12:10:00Z', '2026-08-07T13:40:00Z'),
    }),
    reservation({ id: 'c3', standing: 'conflict' }),
  ])

  assert.equal(await countConflicts(BEFORE_THEM_ALL), 2)
  assert.deepEqual(
    sent.map(({ path, query }) => [path, query.standing]),
    [['/api/reservations', ['conflict']]],
  )
})

test('the reservations tab counts nothing when the reservations cannot be read', async () => {
  standing()
  store.listingStatus = 500

  await assert.rejects(countConflicts(BEFORE_THEM_ALL))
})

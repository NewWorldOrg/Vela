import assert from 'node:assert/strict'
import { test } from 'node:test'

import type { GuideLayout, GuideRelationKind } from '@/lib/guide'
import {
  bookingMarkOf,
  broadcastDateOf,
  columnsBeforeMeasuringOf,
  drawnColumnsOf,
  fallsWithin,
  grownColumnsOf,
  holdsEveryColumn,
  foldedGuideOf,
  guideLayoutOf,
  groupIsDrawn,
  COLUMN_MIN_REM,
  GUTTER_PX,
  gridMinWidthOf,
  isOnAir,
  joinedColumnsOf,
  minutesBeforeMeasuringOf,
  NOW_LINE_THICKNESS_PX,
  nowLineTopOf,
  openingSeamOf,
  nowMinOf,
  openingScrollScriptOf,
  openingScrollTopOf,
  scrollTopFor,
  primaryKeyOfShadow,
  relationDestinationOf,
  sharesWith,
  servicesSettled,
  wholeDayOf,
  windowStartOf,
} from '@/lib/guide'

const HOUR_PX = 96

const HOUR_REM = 9

const AFTER_MIDNIGHT = new Date('2026-08-20T16:00:00Z')

test('an hour past midnight still belongs to the day before', () => {
  assert.equal(broadcastDateOf(AFTER_MIDNIGHT), '2026-08-20')
})

test('the last minute before four still belongs to the day before', () => {
  assert.equal(broadcastDateOf(new Date('2026-08-20T18:59:59Z')), '2026-08-20')
})

test('four in the morning is where the next day starts', () => {
  assert.equal(broadcastDateOf(new Date('2026-08-20T19:00:00Z')), '2026-08-21')
})

test('a broadcast day opens at four in the morning, Japan time', () => {
  assert.equal(
    windowStartOf('2026-08-20').toISOString(),
    '2026-08-19T19:00:00.000Z',
  )
})

test('an hour past midnight sits twenty-one hours into its broadcast day', () => {
  assert.equal(
    nowMinOf(AFTER_MIDNIGHT, windowStartOf(broadcastDateOf(AFTER_MIDNIGHT))),
    21 * 60,
  )
})

test('a window that does not hold now is given no now at all', () => {
  assert.equal(nowMinOf(AFTER_MIDNIGHT, windowStartOf('2026-08-21')), undefined)
  assert.equal(nowMinOf(AFTER_MIDNIGHT, windowStartOf('2026-08-19')), undefined)
})

test('the guide opens with the line for now in the middle of what it shows', () => {
  assert.equal(
    openingScrollTopOf(600, HOUR_PX, 700),
    (600 / 60) * HOUR_PX - 350,
  )
})

test('it opens with the line in the middle an hour past midnight too', () => {
  const nowMin = nowMinOf(
    AFTER_MIDNIGHT,
    windowStartOf(broadcastDateOf(AFTER_MIDNIGHT)),
  )

  assert.equal(nowMin, 1260)
  assert.equal(
    openingScrollTopOf(nowMin, HOUR_PX, 700),
    ((nowMin as number) / 60) * HOUR_PX - 350,
  )
})

test('a day the present is not in opens at the top', () => {
  assert.equal(openingScrollTopOf(undefined, HOUR_PX, 700), 0)
})

test('the start of a day opens at the top, not above it', () => {
  assert.equal(openingScrollTopOf(0, HOUR_PX, 700), 0)
  assert.equal(openingScrollTopOf(120, HOUR_PX, 700), 0)
  assert.equal(openingScrollTopOf(240, HOUR_PX, 700), 384 - 350)
})

test('the now line sits where the minute says, on the rem hour', () => {
  assert.equal(
    nowLineTopOf(600, HOUR_REM, 24),
    'min(90rem, calc(216rem - 2px))',
  )
})

test('the now line does not run past the bottom of the day', () => {
  assert.equal(
    nowLineTopOf(24 * 60 - 1, HOUR_REM, 24),
    `min(${((24 * 60 - 1) / 60) * HOUR_REM}rem, calc(216rem - ${NOW_LINE_THICKNESS_PX}px))`,
  )
})

test('a programme nobody booked carries no mark', () => {
  assert.equal(bookingMarkOf(undefined), undefined)
})

test('a booking still waiting for its hour is marked as booked', () => {
  assert.equal(bookingMarkOf({ standing: 'scheduled' }), 'booked')
})

test('a booking whose programme is being recorded is marked as recording', () => {
  assert.equal(bookingMarkOf({ standing: 'recording' }), 'recording')
})

test('a booking that lost its tuner to another is marked as a conflict', () => {
  assert.equal(bookingMarkOf({ standing: 'conflict' }), 'conflict')
})

const RELATED = {
  key: '33221-1522-40641',
  channelId: '33221-1522',
  shadow: false,
}

test('a simulcast opens its channel live while the programme is on air', () => {
  assert.deepEqual(
    relationDestinationOf({ ...RELATED, kind: 'shared' }, true),
    { to: 'live', channelId: '33221-1522' },
  )
})

test('a simulcast leads nowhere before or after the programme is on air', () => {
  assert.deepEqual(
    relationDestinationOf({ ...RELATED, kind: 'shared' }, false),
    { to: 'nowhere' },
  )
})

test('a simulcast never leads to the copy the broadcaster keeps on that channel', () => {
  for (const onAir of [true, false]) {
    assert.notEqual(
      relationDestinationOf({ ...RELATED, kind: 'shared', shadow: true }, onAir)
        .to,
      'programme',
    )
  }
})

test('a relay or a move leads to the programme it names, on air or not', () => {
  for (const kind of ['relayed', 'moved'] as const) {
    for (const onAir of [true, false]) {
      assert.deepEqual(relationDestinationOf({ ...RELATED, kind }, onAir), {
        to: 'programme',
        key: '33221-1522-40641',
      })
    }
  }
})

test('a relay or a move to a copy falls back the way a simulcast does', () => {
  for (const kind of ['relayed', 'moved'] as const) {
    assert.deepEqual(
      relationDestinationOf({ ...RELATED, kind, shadow: true }, true),
      { to: 'live', channelId: '33221-1522' },
    )
    assert.deepEqual(
      relationDestinationOf({ ...RELATED, kind, shadow: true }, false),
      { to: 'nowhere' },
    )
  }
})

const COPY = {
  related: [
    { networkId: 33221, serviceId: 1521, eventId: 40641, kind: 'shared' },
  ] as const,
}

test('a copy leads back to the programme it shares a broadcast with', () => {
  assert.equal(
    primaryKeyOfShadow(COPY, (key) =>
      key === '33221-1521-40641' ? false : undefined,
    ),
    '33221-1521-40641',
  )
})

test('a copy that only shares with other copies leads nowhere', () => {
  assert.equal(
    primaryKeyOfShadow(COPY, () => true),
    undefined,
  )
})

test('a copy whose partner is no longer held leads nowhere', () => {
  assert.equal(
    primaryKeyOfShadow(COPY, () => undefined),
    undefined,
  )
})

test('a copy does not follow a relay back, only a shared broadcast', () => {
  assert.equal(
    primaryKeyOfShadow(
      {
        related: [
          {
            networkId: 33221,
            serviceId: 1531,
            eventId: 40622,
            kind: 'relayed',
          },
          { networkId: 33221, serviceId: 1521, eventId: 40641, kind: 'shared' },
        ],
      },
      () => false,
    ),
    '33221-1521-40641',
  )
})

const TELEVISION_SERVICES = 27

test('a channel is given a column a programme name fits in, in rem', () => {
  assert.equal(gridMinWidthOf(1), 'calc(calc(46 * var(--px)) + 13.75rem)')
  assert.equal(gridMinWidthOf(4), 'calc(calc(46 * var(--px)) + 55rem)')
})

test('a whole aerial is wider than the screen it is read on', () => {
  assert.ok(GUTTER_PX + TELEVISION_SERVICES * COLUMN_MIN_REM * 16 > 1400)
})

test('a grid with no channels is the hour gutter and nothing else', () => {
  assert.equal(gridMinWidthOf(0), 'calc(calc(46 * var(--px)) + 0rem)')
})

const COLUMN_PX = 200

const aGridOf = (columns: number, clientWidth: number, scrollLeft = 0) => ({
  scrollLeft,
  clientWidth,
  scrollWidth: Math.max(clientWidth, GUTTER_PX + columns * COLUMN_PX),
})

test('before the width is known the first twelve columns are drawn', () => {
  assert.deepEqual(columnsBeforeMeasuringOf(TELEVISION_SERVICES), {
    from: 0,
    to: 12,
  })
  assert.deepEqual(columnsBeforeMeasuringOf(4), { from: 0, to: 4 })
})

test('opened at the left edge, the columns in view and two past them are drawn', () => {
  assert.deepEqual(drawnColumnsOf(aGridOf(TELEVISION_SERVICES, 1845), 27), {
    from: 0,
    to: 11,
  })
})

test('a column only partly in view counts as in view', () => {
  assert.deepEqual(
    drawnColumnsOf(aGridOf(TELEVISION_SERVICES, 46 + 3 * 200 + 1), 27),
    { from: 0, to: 6 },
  )
  assert.deepEqual(
    drawnColumnsOf(aGridOf(TELEVISION_SERVICES, 46 + 3 * 200), 27),
    { from: 0, to: 5 },
  )
})

test('scrolled sideways, two columns before the view are drawn as well', () => {
  assert.deepEqual(
    drawnColumnsOf(aGridOf(TELEVISION_SERVICES, 1046, 10 * 200 + 50), 27),
    { from: 8, to: 18 },
  )
})

test('scrolled to the end, the drawing stops at the last column', () => {
  const grid = aGridOf(TELEVISION_SERVICES, 1046)

  assert.deepEqual(
    drawnColumnsOf(
      { ...grid, scrollLeft: grid.scrollWidth - grid.clientWidth },
      27,
    ),
    { from: 20, to: 27 },
  )
})

test('columns that share out a wide screen are all drawn', () => {
  assert.deepEqual(drawnColumnsOf(aGridOf(4, 1845), 4), { from: 0, to: 4 })
})

test('a grid laid out at no width is drawn as it was before measuring', () => {
  assert.deepEqual(drawnColumnsOf(aGridOf(TELEVISION_SERVICES, 0), 27), {
    from: 0,
    to: 12,
  })
  assert.deepEqual(drawnColumnsOf(aGridOf(0, 1845), 0), { from: 0, to: 0 })
})

test('a column is drawn from the start of the range up to, not including, its end', () => {
  const range = { from: 3, to: 6 }

  assert.equal(groupIsDrawn(range, 2, 1), false)
  assert.equal(groupIsDrawn(range, 3, 1), true)
  assert.equal(groupIsDrawn(range, 5, 1), true)
  assert.equal(groupIsDrawn(range, 6, 1), false)
})

const WHOLE = { networkId: 41000, serviceId: 5100 }
const SPLIT = { networkId: 41000, serviceId: 5101 }
const SPLIT_AGAIN = { networkId: 41000, serviceId: 5102 }

const ELSEWHERE = { networkId: 41001, serviceId: 6200 }

const broadcast = (
  ...related: {
    kind: GuideRelationKind
    networkId: number
    serviceId: number
  }[]
) => ({ related })

test('a broadcast the service it split from is also carrying is shared', () => {
  assert.equal(sharesWith(broadcast({ kind: 'shared', ...WHOLE }), WHOLE), true)
})

test('a broadcast of its own is not shared, however it is named', () => {
  assert.equal(sharesWith(broadcast(), WHOLE), false)
})

test('a relayed or moved broadcast is not shared', () => {
  assert.equal(
    sharesWith(broadcast({ kind: 'relayed', ...WHOLE }), WHOLE),
    false,
  )
  assert.equal(sharesWith(broadcast({ kind: 'moved', ...WHOLE }), WHOLE), false)
})

test('a share with some other service is not a share with this one', () => {
  assert.equal(
    sharesWith(broadcast({ kind: 'shared', ...SPLIT }), WHOLE),
    false,
  )
  assert.equal(
    sharesWith(
      broadcast({
        kind: 'shared',
        networkId: ELSEWHERE.networkId,
        serviceId: WHOLE.serviceId,
      }),
      WHOLE,
    ),
    false,
  )
})

test('one share among several is a share', () => {
  assert.equal(
    sharesWith(
      broadcast(
        { kind: 'relayed', ...ELSEWHERE },
        { kind: 'shared', ...WHOLE },
      ),
      WHOLE,
    ),
    true,
  )
})

const AT = (hour: number) =>
  `2026-08-20T${String(hour).padStart(2, '0')}:00:00Z`

const carrying = (
  service: { networkId: number; serviceId: number },
  name: string,
  ...related: {
    kind: GuideRelationKind
    networkId: number
    serviceId: number
  }[]
) => ({ ...service, name, startsAt: AT(12), endsAt: AT(13), related })

const at = <B extends { startsAt: string; endsAt?: string }>(
  broadcast: B,
  hour: number,
  hours = 1,
) => ({ ...broadcast, startsAt: AT(hour), endsAt: AT(hour + hours) })

test('the service of a network takes a column and keeps all of it', () => {
  const own = carrying(WHOLE, 'the evening news')
  const settled = servicesSettled([WHOLE], [own])

  assert.deepEqual(settled.services, [
    { service: WHOLE, sub: false, whole: WHOLE },
  ])
  assert.deepEqual(settled.carried, [{ service: WHOLE, broadcast: own }])
})

test('a service that has split carries its own hours and shares the rest', () => {
  const news = at(
    carrying(WHOLE, 'the evening news', { kind: 'shared', ...SPLIT }),
    18,
  )
  const half = at(carrying(WHOLE, 'the second half'), 19)
  const own = at(carrying(SPLIT, 'the other match'), 19)
  const settled = servicesSettled([WHOLE, SPLIT], [news, half, own])

  assert.deepEqual(settled.services, [
    { service: WHOLE, sub: false, whole: WHOLE },
    { service: SPLIT, sub: true, whole: WHOLE },
  ])
  assert.deepEqual(settled.carried, [
    { service: WHOLE, broadcast: news },
    { service: WHOLE, broadcast: half },
    { service: SPLIT, broadcast: own },
    { service: SPLIT, broadcast: news },
  ])
})

test('a shared hour reaches the split however the broadcaster spells it', () => {
  const spelt = at(
    carrying(WHOLE, 'the shopping hour', { kind: 'shared', ...SPLIT }),
    15,
  )
  const copied = at(
    carrying(SPLIT, 'the shopping hour', { kind: 'shared', ...WHOLE }),
    15,
  )

  assert.deepEqual(
    servicesSettled([WHOLE, SPLIT], [spelt]).carried.filter(
      ({ service }) => service === SPLIT,
    ),
    [{ service: SPLIT, broadcast: spelt }],
  )
  assert.deepEqual(
    servicesSettled(
      [WHOLE, SPLIT],
      [at(carrying(WHOLE, 'the shopping hour'), 15), copied],
    ).carried.filter(({ service }) => service === SPLIT),
    [{ service: SPLIT, broadcast: copied }],
  )
})

test('a share is not drawn over an hour the split already carries', () => {
  const named = at(
    carrying(WHOLE, 'the shopping hour', { kind: 'shared', ...SPLIT }),
    15,
  )
  const copy = at(
    carrying(SPLIT, 'the shopping hour', { kind: 'shared', ...WHOLE }),
    15,
  )
  const settled = servicesSettled([WHOLE, SPLIT], [named, copy])

  assert.deepEqual(
    settled.carried.filter(({ service }) => service === SPLIT),
    [{ service: SPLIT, broadcast: copy }],
  )
})

test('a service sharing every hour of the day still takes its column', () => {
  const news = at(
    carrying(WHOLE, 'the evening news', { kind: 'shared', ...SPLIT }),
    18,
  )
  const settled = servicesSettled([WHOLE, SPLIT], [news])

  assert.deepEqual(settled.services, [
    { service: WHOLE, sub: false, whole: WHOLE },
    { service: SPLIT, sub: true, whole: WHOLE },
  ])
  assert.deepEqual(settled.carried, [
    { service: WHOLE, broadcast: news },
    { service: SPLIT, broadcast: news },
  ])
})

test('a service with nothing listed at all keeps an empty column', () => {
  const settled = servicesSettled(
    [WHOLE, SPLIT],
    [carrying(WHOLE, 'the evening news')],
  )

  assert.deepEqual(settled.services, [
    { service: WHOLE, sub: false, whole: WHOLE },
    { service: SPLIT, sub: true, whole: WHOLE },
  ])
  assert.deepEqual(
    settled.carried.map(({ service }) => service.serviceId),
    [WHOLE.serviceId],
  )
})

test('only a share fills a column, never a relay or a move', () => {
  const relayed = at(
    carrying(WHOLE, 'the late film', { kind: 'relayed', ...SPLIT }),
    23,
  )
  const settled = servicesSettled([WHOLE, SPLIT], [relayed])

  assert.deepEqual(
    settled.carried.map(({ service }) => service.serviceId),
    [WHOLE.serviceId],
  )
})

test('the whole service is the lowest numbered, in whatever order it arrives', () => {
  const settled = servicesSettled(
    [SPLIT, WHOLE],
    [carrying(WHOLE, 'the evening news', { kind: 'shared', ...SPLIT })],
  )

  assert.deepEqual(settled.services, [
    { service: SPLIT, sub: true, whole: WHOLE },
    { service: WHOLE, sub: false, whole: WHOLE },
  ])
})

test('a third service is a split of the whole, not of the second', () => {
  const settled = servicesSettled(
    [WHOLE, SPLIT, SPLIT_AGAIN],
    [carrying(WHOLE, 'the evening news')],
  )

  assert.deepEqual(
    settled.services.map(({ service, sub }) => [service.serviceId, sub]),
    [
      [WHOLE.serviceId, false],
      [SPLIT.serviceId, true],
      [SPLIT_AGAIN.serviceId, true],
    ],
  )
})

test('each network is settled on its own', () => {
  const settled = servicesSettled(
    [WHOLE, SPLIT, ELSEWHERE],
    [
      carrying(WHOLE, 'the evening news', { kind: 'shared', ...SPLIT }),
      carrying(ELSEWHERE, 'the late film'),
    ],
  )

  assert.deepEqual(
    settled.services.map(({ service, sub }) => [service.serviceId, sub]),
    [
      [WHOLE.serviceId, false],
      [SPLIT.serviceId, true],
      [ELSEWHERE.serviceId, false],
    ],
  )
  assert.deepEqual(
    settled.carried
      .filter(({ service }) => service === ELSEWHERE)
      .map(({ broadcast }) => broadcast.name),
    ['the late film'],
  )
})

const AT_NINE = { startMin: 120, durationMin: 60 }

test('a programme that has begun and not ended is on air', () => {
  assert.equal(isOnAir(AT_NINE, 120), true)
  assert.equal(isOnAir(AT_NINE, 124), true)
  assert.equal(isOnAir(AT_NINE, 179), true)
})

test('a programme still to come, or already over, is not', () => {
  assert.equal(isOnAir(AT_NINE, 119), false)
  assert.equal(isOnAir(AT_NINE, 180), false)
})

test('a day with no present in it has nothing on air', () => {
  assert.equal(isOnAir(AT_NINE, undefined), false)
})

const LINE_UP = [
  { id: 'a-1', name: '総合1' },
  { id: 'a-2', name: '総合2', sub: true, whole: 'a-1' },
  { id: 'b-1', name: 'ローカル1' },
  { id: 'b-2', name: 'ローカル2', sub: true, whole: 'b-1' },
  { id: 'c-1', name: '情報が来ていない局' },
]

const evening = (
  channelId: string,
  title: string,
  startMin: number,
  durationMin: number,
) => ({ channelId, title, startMin, durationMin })

const CELLS = [
  evening('a-1', 'ニュース', 0, 60),
  evening('a-1', 'ドラマ', 60, 60),
  evening('a-2', 'ニュース', 0, 60),
  evening('a-2', 'ドラマ', 60, 60),
  evening('b-1', '演芸', 0, 60),
  evening('b-1', '生活情報', 60, 60),
  evening('b-2', '演芸', 0, 60),
  evening('b-2', '高校野球', 60, 60),
]

test('the fold takes the hours a split is repeating, not the split', () => {
  const folded = foldedGuideOf(LINE_UP, CELLS)

  assert.deepEqual(
    folded.programs.map((cell) => `${cell.channelId} ${cell.title}`),
    ['a-1 ニュース', 'a-1 ドラマ', 'b-1 演芸', 'b-1 生活情報', 'b-2 高校野球'],
  )
})

test('a split left with nothing loses its column, one with something keeps it', () => {
  const folded = foldedGuideOf(LINE_UP, CELLS)

  assert.deepEqual(
    folded.channels.map((channel) => channel.id),
    ['a-1', 'b-1', 'b-2', 'c-1'],
  )
})

test('the same name over other minutes is not a repetition', () => {
  const folded = foldedGuideOf(LINE_UP, [
    evening('a-1', 'ニュース', 0, 60),
    evening('a-2', 'ニュース', 60, 60),
    evening('b-1', '演芸', 0, 60),
    evening('b-2', '演芸', 0, 60),
  ])

  assert.deepEqual(
    folded.channels.map((channel) => channel.id),
    ['a-1', 'a-2', 'b-1', 'c-1'],
  )
})

test('a split is read against its own station', () => {
  const folded = foldedGuideOf(LINE_UP, [
    evening('a-1', '中継', 0, 60),
    evening('b-2', '中継', 0, 60),
  ])

  assert.deepEqual(
    folded.programs.map((cell) => cell.channelId),
    ['a-1', 'b-2'],
  )
})

test('a column that has not split is never folded away', () => {
  const folded = foldedGuideOf(LINE_UP, [])

  assert.deepEqual(
    folded.channels.map((channel) => channel.id),
    ['a-1', 'b-1', 'c-1'],
  )
})

const STATIONS = [
  { id: 'a-1', name: '総合1' },
  { id: 'b-1', name: 'ローカル1' },
  { id: 'a-2', name: '総合2', sub: true, whole: 'a-1' },
  { id: 'a-3', name: '総合3', sub: true, whole: 'a-1' },
  { id: 'c-2', name: '本局の無い枝番', sub: true, whole: 'c-1' },
]

const on = (
  channelId: string,
  title: string,
  startMin: number,
  durationMin: number,
  id = `${channelId}-${startMin}`,
) => ({ id, channelId, title, startMin, durationMin })

type Laid = GuideLayout<(typeof STATIONS)[number], ReturnType<typeof on>>

const columnsOfLayout = (layout: Laid) =>
  layout.groups.map((group) => group.columns.map((column) => column.id))

const piecesOf = (layout: Laid, first: string) =>
  (
    layout.groups.find((group) => group.columns[0].id === first)?.pieces ?? []
  ).map(
    (piece) =>
      `${piece.program.title} ${piece.column}+${piece.span} ${piece.startMin}-${piece.startMin + piece.durationMin}${piece.head ? ' head' : ''}`,
  )

test('a sub carrying only what its station carries gets no column', () => {
  const layout = guideLayoutOf(
    STATIONS,
    [
      on('a-1', 'ニュース', 0, 60, 'n'),
      on('a-2', 'ニュース', 0, 60, 'n'),
      on('a-3', 'ニュース', 0, 60, 'n'),
    ],
    false,
  )

  assert.deepEqual(columnsOfLayout(layout), [['a-1'], ['b-1'], ['c-2']])
  assert.equal(layout.foldable, false)
})

test('a sub programme Carina marks as shared is the same broadcast whatever its name', () => {
  const layout = guideLayoutOf(
    STATIONS,
    [on('a-1', 'ニュース', 0, 60, 'n'), on('a-2', '別の名前', 0, 60, 'n')],
    false,
  )

  assert.deepEqual(columnsOfLayout(layout)[0], ['a-1'])
})

test('a sub programme named as the overlapping one of its station is the same broadcast once both are NFKC', () => {
  const layout = guideLayoutOf(
    STATIONS,
    [on('a-1', 'ＮＨＫニュース７', 0, 60), on('a-2', 'NHKニュース7', 30, 60)],
    false,
  )

  assert.deepEqual(columnsOfLayout(layout)[0], ['a-1'])
})

test('a sub programme at a time its station has nothing is a split', () => {
  const layout = guideLayoutOf(
    STATIONS,
    [on('a-1', 'ニュース', 0, 60), on('a-2', 'ニュース', 60, 60)],
    false,
  )

  assert.deepEqual(columnsOfLayout(layout)[0], ['a-1', 'a-2'])
})

test('a sub with a split of its own gets a column right after its station', () => {
  const layout = guideLayoutOf(
    STATIONS,
    [
      on('a-1', 'ニュース', 0, 60),
      on('a-3', '高校野球', 0, 60),
      on('a-2', 'ニュース', 0, 60),
    ],
    false,
  )

  assert.deepEqual(columnsOfLayout(layout), [['a-1', 'a-3'], ['b-1'], ['c-2']])
  assert.deepEqual(
    layout.channels.map((channel) => channel.id),
    ['a-1', 'a-3', 'b-1', 'c-2'],
  )
  assert.deepEqual(
    layout.groups.map((group) => group.first),
    [0, 2, 3],
  )
  assert.equal(layout.foldable, true)
})

test('folded, only the stations stand, and the fold is still offered', () => {
  const layout = guideLayoutOf(
    STATIONS,
    [on('a-1', 'ニュース', 0, 60), on('a-2', '高校野球', 0, 60)],
    true,
  )

  assert.deepEqual(columnsOfLayout(layout), [['a-1'], ['b-1'], ['c-2']])
  assert.deepEqual(piecesOf(layout, 'a-1'), ['ニュース 0+1 0-60 head'])
  assert.equal(layout.foldable, true)
})

test('a sub whose station is not listed stands as a column of its own', () => {
  const layout = guideLayoutOf(STATIONS, [on('c-2', '再放送', 0, 60)], true)

  assert.deepEqual(piecesOf(layout, 'c-2'), ['再放送 0+1 0-60 head'])
})

test('a station programme stretches over the subs showing no split at that time', () => {
  const layout = guideLayoutOf(
    STATIONS,
    [
      on('a-1', 'ニュース', 0, 60),
      on('a-1', 'ドラマ', 60, 60),
      on('a-2', '高校野球', 60, 60),
      on('a-2', 'ニュース', 0, 60),
    ],
    false,
  )

  assert.deepEqual(piecesOf(layout, 'a-1'), [
    'ニュース 0+2 0-60 head',
    'ドラマ 0+1 60-120 head',
    '高校野球 1+1 60-120 head',
  ])
})

test('a split starting and ending inside a station programme cuts it into pieces of each width', () => {
  const layout = guideLayoutOf(
    STATIONS,
    [on('a-1', '映画', 0, 120), on('a-2', '中継', 30, 60)],
    false,
  )

  assert.deepEqual(piecesOf(layout, 'a-1'), [
    '映画 0+2 0-30 head',
    '映画 0+1 30-90',
    '映画 0+2 90-120',
    '中継 1+1 30-90 head',
  ])
})

test('splits back to back keep the station piece in one', () => {
  const layout = guideLayoutOf(
    STATIONS,
    [
      on('a-1', '映画', 0, 120),
      on('a-2', '中継', 0, 60),
      on('a-2', '第二試合', 60, 60),
    ],
    false,
  )

  assert.deepEqual(piecesOf(layout, 'a-1'), [
    '映画 0+1 0-120 head',
    '中継 1+1 0-60 head',
    '第二試合 1+1 60-120 head',
  ])
})

test('a station programme reaches a sub past a split one as a piece of its own', () => {
  const layout = guideLayoutOf(
    STATIONS,
    [
      on('a-1', '映画', 0, 60),
      on('a-2', '中継', 0, 60),
      on('a-3', '囲碁', 60, 60),
    ],
    false,
  )

  assert.deepEqual(piecesOf(layout, 'a-1'), [
    '映画 0+1 0-60 head',
    '中継 1+1 0-60 head',
    '映画 2+1 0-60',
    '囲碁 2+1 60-120 head',
  ])
})

test('a sub given a column before keeps it when nothing on it is a split any more', () => {
  const programs = [on('a-1', '本編', 0, 60), on('a-2', '本編', 0, 60)]
  const shownBefore = new Set(['a-2'])

  assert.deepEqual(columnsOfLayout(guideLayoutOf(STATIONS, programs, false)), [
    ['a-1'],
    ['b-1'],
    ['c-2'],
  ])
  assert.deepEqual(
    columnsOfLayout(guideLayoutOf(STATIONS, programs, false, shownBefore)),
    [['a-1', 'a-2'], ['b-1'], ['c-2']],
  )
  assert.deepEqual(
    columnsOfLayout(guideLayoutOf(STATIONS, programs, true, shownBefore)),
    [['a-1'], ['b-1'], ['c-2']],
  )
  assert.equal(
    guideLayoutOf(STATIONS, programs, true, shownBefore).foldable,
    true,
  )
})

test('a split is found beside a station programme that began long before it', () => {
  const programs = [
    on('a-1', '長い中継', 0, 600),
    on('a-1', '短い番組', 600, 5),
    on('a-2', '別の番組', 300, 30),
    on('a-2', '長い中継', 330, 270),
  ]

  assert.deepEqual(
    piecesOf(guideLayoutOf(STATIONS, programs, false), 'a-1'),
    [
      '長い中継 0+2 0-300 head',
      '長い中継 0+1 300-330',
      '長い中継 0+2 330-600',
      '短い番組 0+2 600-605 head',
      '別の番組 1+1 300-330 head',
    ],
  )
})

test('every piece holds the programme it was cut from', () => {
  const film = on('a-1', '映画', 0, 120)
  const layout = guideLayoutOf(
    STATIONS,
    [film, on('a-2', '中継', 30, 60)],
    false,
  )

  assert.deepEqual(
    layout.groups[0].pieces
      .filter((piece) => piece.column === 0)
      .map((piece) => piece.program),
    [film, film, film],
  )
})

test('a group is drawn when any of its columns is', () => {
  assert.equal(groupIsDrawn({ from: 3, to: 6 }, 1, 3), true)
  assert.equal(groupIsDrawn({ from: 3, to: 6 }, 0, 3), false)
  assert.equal(groupIsDrawn({ from: 3, to: 6 }, 5, 2), true)
  assert.equal(groupIsDrawn({ from: 3, to: 6 }, 6, 1), false)
})

test('a programme is drawn when any of it falls within the range', () => {
  const range = { from: 600, to: 720 }

  assert.equal(fallsWithin(range, { startMin: 540, durationMin: 60 }), false)
  assert.equal(fallsWithin(range, { startMin: 540, durationMin: 61 }), true)
  assert.equal(fallsWithin(range, { startMin: 700, durationMin: 60 }), true)
  assert.equal(fallsWithin(range, { startMin: 720, durationMin: 30 }), false)
  assert.equal(fallsWithin(range, { startMin: 500, durationMin: 400 }), true)
})

test('before the guide is measured, only the hours around where it opens are drawn', () => {
  assert.deepEqual(minutesBeforeMeasuringOf(900, 1440), { from: 540, to: 1260 })
  assert.deepEqual(minutesBeforeMeasuringOf(60, 1440), { from: 0, to: 720 })
  assert.deepEqual(minutesBeforeMeasuringOf(1400, 1440), {
    from: 720,
    to: 1440,
  })
  assert.deepEqual(minutesBeforeMeasuringOf(undefined, 1440), {
    from: 0,
    to: 720,
  })
  assert.deepEqual(minutesBeforeMeasuringOf(300, 600), { from: 0, to: 600 })
})

test('the rest of the day joins the hours it opened on, each column in the order it airs', () => {
  const cell = (channelId: string, startMin: number) => ({
    id: `${channelId}${startMin}`,
    channelId,
    startMin,
  })

  assert.deepEqual(
    wholeDayOf(
      [cell('a', 600), cell('b', 540)],
      [cell('a', 0), cell('b', 1200), cell('a', 900)],
    ),
    [
      cell('a', 0),
      cell('b', 540),
      cell('a', 600),
      cell('a', 900),
      cell('b', 1200),
    ],
  )
})

test('a rest kept from before a refresh gives way to the hours the refresh brought', () => {
  const opening = [
    { id: 'e1', channelId: 'a', startMin: 600, title: '新しい題' },
  ]
  const kept = [
    { id: 'e1', channelId: 'a', startMin: 600, title: '前の題' },
    { id: 'e2', channelId: 'a', startMin: 900, title: '夜の映画' },
  ]

  assert.deepEqual(
    wholeDayOf(opening, kept).map((program) => program.title),
    ['新しい題', '夜の映画'],
  )
})

test('the columns drawn so far and the ones in view are drawn together', () => {
  assert.deepEqual(joinedColumnsOf({ from: 3, to: 9 }, { from: 7, to: 12 }), {
    from: 3,
    to: 12,
  })
  assert.deepEqual(joinedColumnsOf({ from: 5, to: 9 }, { from: 0, to: 4 }), {
    from: 0,
    to: 9,
  })
})

test('the columns are built ahead one on each side, never past the ends', () => {
  assert.deepEqual(grownColumnsOf({ from: 3, to: 9 }, 12), { from: 2, to: 10 })
  assert.deepEqual(grownColumnsOf({ from: 0, to: 11 }, 12), { from: 0, to: 12 })
  assert.deepEqual(grownColumnsOf({ from: 0, to: 12 }, 12), { from: 0, to: 12 })
})

test('building ahead stops once every column is drawn', () => {
  assert.equal(holdsEveryColumn({ from: 0, to: 12 }, 12), true)
  assert.equal(holdsEveryColumn({ from: 1, to: 12 }, 12), false)
  assert.equal(holdsEveryColumn({ from: 0, to: 11 }, 12), false)
  assert.equal(holdsEveryColumn({ from: 0, to: 0 }, 0), true)
})

test('the script in the first HTML scrolls the guide where opening it would', () => {
  const guide = {
    clientHeight: 740,
    scrollTop: 0,
    querySelector: () => ({ parentElement: { offsetHeight: 40 } }),
  }
  const run = new Function(
    'document',
    'getComputedStyle',
    openingScrollScriptOf(960, HOUR_REM),
  )

  run({ currentScript: { closest: () => guide }, documentElement: {} }, () => ({
    fontSize: '20px',
  }))

  assert.equal(guide.scrollTop, openingScrollTopOf(960, HOUR_REM * 20, 700))
})

test('the script in the first HTML reads a root of 16 pixels when it cannot measure one', () => {
  const guide = {
    clientHeight: 740,
    scrollTop: 0,
    querySelector: () => ({ parentElement: { offsetHeight: 40 } }),
  }
  const run = new Function('document', openingScrollScriptOf(960, HOUR_REM))

  run({ currentScript: { closest: () => guide } })

  assert.equal(guide.scrollTop, openingScrollTopOf(960, HOUR_REM * 16, 700))
})

test('the script in the first HTML does not scroll above the start of the day', () => {
  const guide = {
    clientHeight: 740,
    scrollTop: 0,
    querySelector: () => null,
  }
  const run = new Function('document', openingScrollScriptOf(30, HOUR_REM))

  run({ currentScript: { closest: () => guide } })

  assert.equal(guide.scrollTop, 0)
})

test('the script in the first HTML opens another day at its four in the morning', () => {
  const guide = {
    clientHeight: 740,
    scrollTop: 0,
    querySelector: () => ({ parentElement: { offsetHeight: 40 } }),
  }
  const run = new Function(
    'document',
    openingScrollScriptOf(2880, HOUR_REM, false),
  )

  run({ currentScript: { closest: () => guide } })

  assert.equal(
    guide.scrollTop,
    scrollTopFor({ minute: 2880, centred: false }, HOUR_REM * 16, 700),
  )
})

test('the script in the first HTML counts from the one day drawn where the others are put away', () => {
  const lead = 2 * 24 * HOUR_REM * 16
  const guide = {
    clientHeight: 740,
    scrollTop: 0,
    querySelector: (asked: string) =>
      asked === '[data-guide-days]'
        ? { offsetTop: -lead }
        : { parentElement: { offsetHeight: 40 } },
  }
  const run = new Function(
    'document',
    openingScrollScriptOf(2 * 24 * 60 + 960, HOUR_REM),
  )

  run({ currentScript: { closest: () => guide } })

  assert.equal(guide.scrollTop, openingScrollTopOf(960, HOUR_REM * 16, 700))
})

test('the cover opens along the line for now, where the screen shows it', () => {
  assert.deepEqual(
    openingSeamOf({
      nowMin: 960,
      hourPx: 96,
      scrollTop: 1536 - 330,
      headingPx: 40,
      viewPx: 700,
    }),
    { top: 370, line: true },
  )
})

test('a day without a line for now opens in the middle of the rows it shows', () => {
  assert.deepEqual(
    openingSeamOf({
      nowMin: undefined,
      hourPx: 96,
      scrollTop: 0,
      headingPx: 40,
      viewPx: 700,
    }),
    { top: 370, line: false },
  )
})

test('late at night the cover opens in the middle, not along the line near the bottom', () => {
  const lateAtNight = 22 * 60 + 13
  const view = { hourPx: 96, headingPx: 40, viewPx: 700 }
  const lastScrollTop = 40 + 24 * 96 - 700

  assert.deepEqual(
    openingSeamOf({ ...view, nowMin: lateAtNight, scrollTop: lastScrollTop }),
    { top: 370, line: false },
  )
  assert.deepEqual(
    openingSeamOf({ ...view, nowMin: 24 * 60 - 1, scrollTop: lastScrollTop }),
    { top: 370, line: false },
  )
})

test('early in the morning the cover opens in the middle, not along the line near the top', () => {
  const view = { hourPx: 96, headingPx: 40, viewPx: 700, scrollTop: 0 }

  assert.deepEqual(openingSeamOf({ ...view, nowMin: 0 }), {
    top: 370,
    line: false,
  })
  assert.deepEqual(openingSeamOf({ ...view, nowMin: 60 }), {
    top: 370,
    line: false,
  })
})

test('a line for now within a pixel of the middle still carries the ball', () => {
  const view = { hourPx: 96, headingPx: 40, viewPx: 700 }
  const scrollTop = openingScrollTopOf(600, 96, 660)

  assert.equal(
    openingSeamOf({ ...view, nowMin: 600, scrollTop: Math.round(scrollTop) })
      .line,
    true,
  )
  assert.equal(
    openingSeamOf({ ...view, nowMin: 600, scrollTop: scrollTop + 3 }).line,
    false,
  )
})

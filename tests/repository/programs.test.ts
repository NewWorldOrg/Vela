import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

import type { ProgrammeWatch } from '@/lib/notifications'
import type { ProgramBooking } from '@/repository/programs'

const JST_OFFSET_MS = 9 * 60 * 60 * 1000
const DAY_TURNS_AT_HOUR = 4

const service = (
  networkId: number,
  serviceId: number,
  name: string,
  remoteControlKeyId: number,
  logo: { declaration: string; url?: string } = { declaration: 'notYetRead' },
) => ({
  networkId,
  serviceId,
  name,
  category: 'television',
  remoteControlKeyId,
  selectedChannel: { system: 'isdbT' },
  candidates: [],
  logoDeclaration: logo.declaration,
  logo:
    logo.url === undefined
      ? null
      : { url: logo.url, collectedAt: '2026-09-05T09:00:00Z' },
})

interface Extra {
  summary?: string
  audio?: string
  sounds?: number
  video?: string
  aspect?: string
  items?: { heading: string; text: string }[]
  related?: {
    networkId: number
    serviceId: number
    eventId: number
    kind: string
  }[]
  shadow?: boolean
}

const programme = (
  networkId: number,
  serviceId: number,
  eventId: number,
  name: string,
  startsAt: string,
  endsAt: string,
  extra: Extra = {},
) => ({
  id: `${networkId}-${serviceId}-${eventId}`,
  networkId,
  serviceId,
  eventId,
  startsAt,
  endsAt,
  name,
  summary: extra.summary ?? '',
  isShadow: extra.shadow ?? false,
  hasSubtitles: true,
  audio: extra.audio ?? 'undetermined',
  sounds: extra.sounds ?? 0,
  video: extra.video ?? 'undetermined',
  aspect: extra.aspect ?? 'undetermined',
  isArchived: false,
  genres: [{ kind: 1, sort: 0 }],
  items: extra.items ?? [],
  related: extra.related ?? [],
})

const store: {
  services: unknown[]
  programmes: ReturnType<typeof programme>[]
  refusing?: { path: string; status: number; message: string }
  asked?: string[]
} = { services: [], programmes: [] }

const answer = async (
  path: string,
  init?: { params?: { path?: Record<string, string> } },
) => {
  store.asked?.push(path)

  if (store.refusing?.path === path) {
    return {
      data: undefined,
      error: { status: false, message: store.refusing.message, data: null },
      response: { status: store.refusing.status },
    }
  }

  if (path === '/api/services') {
    return { data: { data: store.services }, response: { status: 200 } }
  }

  if (path === '/api/programs') {
    return {
      data: { data: { services: [], programmes: store.programmes } },
      response: { status: 200 },
    }
  }

  if (path === '/api/programs/{id}') {
    const wanted = init?.params?.path?.id
    const found = store.programmes.find((one) => one.id === wanted)

    return found
      ? { data: { data: found }, response: { status: 200 } }
      : { data: undefined, response: { status: 404 } }
  }

  throw new Error(`nothing stands in for ${path}`)
}

mock.module('@/repository/client/carina', {
  namedExports: {
    carinaClient: () => ({ GET: answer }),
    revalidatingCarinaClient: () => ({ GET: answer }),
  },
})

const {
  extrasOf,
  forTheGrid,
  getGuide,
  getGuideInTwo,
  getProgram,
  primaryProgramKeyOf,
} = await import('@/repository/programs')

function broadcastDay(at: string): string {
  return new Date(
    new Date(at).getTime() + JST_OFFSET_MS - DAY_TURNS_AT_HOUR * 60 * 60 * 1000,
  )
    .toISOString()
    .slice(0, 10)
}

const DAY_TURNED = new Date(
  new Date(`${broadcastDay(new Date().toISOString())}T00:00:00Z`).getTime() +
    DAY_TURNS_AT_HOUR * 60 * 60 * 1000 -
    JST_OFFSET_MS,
)

function hourOfTheDay(hour: number): string {
  return new Date(DAY_TURNED.getTime() + hour * 60 * 60 * 1000).toISOString()
}

const STARTS = hourOfTheDay(8)
const ENDS = hourOfTheDay(9.5)

const CARRIED = {
  networkId: 33221,
  serviceId: 1521,
  eventId: 40613,
}

const ELSEWHERE = { networkId: 33221, serviceId: 1531, eventId: 40622 }

const ITEMS = [
  {
    heading: '番組内容',
    text: '前半は現地から、後半は資料をたどって整理する。',
  },
  { heading: '出演者', text: '【司会】辻堂 まり\n【解説】担当記者 石動 亨' },
]

function standing(): void {
  store.services = [
    service(CARRIED.networkId, CARRIED.serviceId, 'みなと総合1', 1),
    service(ELSEWHERE.networkId, ELSEWHERE.serviceId, 'みなと教育1', 9),
  ]
  store.programmes = [
    programme(
      CARRIED.networkId,
      CARRIED.serviceId,
      CARRIED.eventId,
      '入り江のアトリエ 夏の三日間',
      STARTS,
      ENDS,
      {
        summary: '入り江の小さな工房を三日にわたってたずねる。',
        items: ITEMS,
        related: [{ ...ELSEWHERE, kind: 'relayed' }],
      },
    ),
    programme(
      ELSEWHERE.networkId,
      ELSEWHERE.serviceId,
      ELSEWHERE.eventId,
      '深夜の気象情報',
      STARTS,
      ENDS,
    ),
  ]
}

const idOf = (of: { networkId: number; serviceId: number; eventId: number }) =>
  `${of.networkId}-${of.serviceId}-${of.eventId}`

async function fromTheGuide(id: string) {
  const guide = await getGuide('terrestrial', broadcastDay(STARTS))
  const found = guide.programs.find((one) => one.id === id)

  assert.ok(found, `the guide is not showing ${id}`)

  return found
}

async function fromItsOwnAddress(id: string) {
  const detail = await getProgram(id)

  assert.ok(detail, `${id} has no page of its own`)

  return detail.program
}

test('what the broadcaster sent beyond the summary reaches the guide', async () => {
  standing()

  const program = await fromTheGuide(idOf(CARRIED))

  assert.deepEqual(program.items, ITEMS)
  assert.deepEqual(program.related, [
    {
      key: idOf(ELSEWHERE),
      kind: 'relayed',
      channelId: `${ELSEWHERE.networkId}-${ELSEWHERE.serviceId}`,
      channelKind: 'terrestrial',
      shadow: false,
      channelLabel: '9 みなと教育1',
    },
  ])
  assert.equal(program.durationLabel, '1 時間 30 分')
})

test('what the broadcast announced about its sound and picture reaches the guide', async () => {
  standing()
  store.programmes = [
    programme(
      CARRIED.networkId,
      CARRIED.serviceId,
      CARRIED.eventId,
      'クイズ選手権',
      STARTS,
      ENDS,
      {
        audio: 'dualMono',
        sounds: 2,
        video: 'interlaced1080',
        aspect: 'sixteenByNine',
      },
    ),
  ]

  const inTheGuide = await fromTheGuide(idOf(CARRIED))
  const atItsAddress = await fromItsOwnAddress(idOf(CARRIED))

  assert.equal(inTheGuide.audio, 'dualMono')
  assert.equal(inTheGuide.sounds, 2)
  assert.equal(inTheGuide.video, 'interlaced1080')
  assert.deepEqual(atItsAddress, inTheGuide)
})

test('a broadcast that announced neither sound nor picture says undetermined rather than nothing', async () => {
  standing()

  const program = await fromItsOwnAddress(idOf(ELSEWHERE))

  assert.equal(program.audio, 'undetermined')
  assert.equal(program.video, 'undetermined')
  assert.equal(program.sounds, 0)
})

test('the guide and the address answer with the same programme', async () => {
  standing()

  const inTheGuide = await fromTheGuide(idOf(CARRIED))
  const atItsAddress = await fromItsOwnAddress(idOf(CARRIED))

  assert.ok(inTheGuide.items && inTheGuide.items.length > 0)
  assert.ok(inTheGuide.related && inTheGuide.related.length > 0)
  assert.deepEqual(atItsAddress, inTheGuide)
})

test('a programme with nothing extra carries nothing rather than a gap', async () => {
  standing()

  const inTheGuide = await fromTheGuide(idOf(ELSEWHERE))
  const atItsAddress = await fromItsOwnAddress(idOf(ELSEWHERE))

  assert.deepEqual(inTheGuide.items, [])
  assert.deepEqual(inTheGuide.related, [])
  assert.equal(inTheGuide.description, undefined)
  assert.deepEqual(atItsAddress, inTheGuide)
})

test('the channel a related listing names is resolved at both readings', async () => {
  standing()

  const inTheGuide = await fromTheGuide(idOf(CARRIED))
  const atItsAddress = await fromItsOwnAddress(idOf(CARRIED))

  assert.equal(inTheGuide.related?.[0]?.channelLabel, '9 みなと教育1')
  assert.equal(
    atItsAddress.related?.[0]?.channelLabel,
    inTheGuide.related?.[0]?.channelLabel,
  )
})

test('the address carries where now falls in its day, and nothing on another day', async () => {
  standing()

  const detail = await getProgram(idOf(CARRIED))

  assert.ok(detail)
  assert.equal(typeof detail.nowMin, 'number')

  const elsewhen = await getProgram(
    idOf(CARRIED),
    new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
  )

  assert.ok(elsewhen)
  assert.equal(elsewhen.nowMin, undefined)
})

const SPLIT = { networkId: CARRIED.networkId, serviceId: 1522, eventId: 40711 }

function splitting(): void {
  store.services = [
    service(CARRIED.networkId, CARRIED.serviceId, 'みなと総合1', 1),
    service(SPLIT.networkId, SPLIT.serviceId, 'みなと総合2', 1),
  ]
  store.programmes = [
    programme(
      CARRIED.networkId,
      CARRIED.serviceId,
      CARRIED.eventId,
      '入り江のアトリエ 夏の三日間',
      STARTS,
      ENDS,
      { related: [{ ...SPLIT, kind: 'shared' }] },
    ),
    programme(
      SPLIT.networkId,
      SPLIT.serviceId,
      SPLIT.eventId,
      '高校野球 県大会 準決勝',
      hourOfTheDay(10),
      hourOfTheDay(12),
    ),
  ]
}

test('a service the line-up hands over is a column of the guide', async () => {
  splitting()

  const guide = await getGuide('terrestrial', broadcastDay(STARTS))

  assert.deepEqual(
    guide.channels.map((channel) => channel.name),
    ['みなと総合1', 'みなと総合2'],
  )
})

test('the hours a split is sharing carry what it is sharing', async () => {
  splitting()

  const guide = await getGuide('terrestrial', broadcastDay(STARTS))
  const column = guide.programs.filter(
    (program) => program.channelId === `${SPLIT.networkId}-${SPLIT.serviceId}`,
  )

  assert.deepEqual(
    column.map((program) => program.title),
    ['高校野球 県大会 準決勝', '入り江のアトリエ 夏の三日間'],
  )
})

test('a shared cell is the broadcast it shares, not a copy of it', async () => {
  splitting()

  const guide = await getGuide('terrestrial', broadcastDay(STARTS))
  const shared = guide.programs.filter(
    (program) => program.id === idOf(CARRIED),
  )

  assert.deepEqual(
    shared.map((program) => program.channelId),
    [
      `${CARRIED.networkId}-${CARRIED.serviceId}`,
      `${SPLIT.networkId}-${SPLIT.serviceId}`,
    ],
  )
})

test('a split column names the column it split from', async () => {
  splitting()

  const guide = await getGuide('terrestrial', broadcastDay(STARTS))

  assert.deepEqual(
    guide.channels.map((channel) => [channel.id, channel.sub, channel.whole]),
    [
      [`${CARRIED.networkId}-${CARRIED.serviceId}`, undefined, undefined],
      [
        `${SPLIT.networkId}-${SPLIT.serviceId}`,
        true,
        `${CARRIED.networkId}-${CARRIED.serviceId}`,
      ],
    ],
  )
})

test('a shared cell names the channel the broadcast is listed under', async () => {
  splitting()

  const guide = await getGuide('terrestrial', broadcastDay(STARTS))
  const [listed, shared] = guide.programs.filter(
    (program) => program.id === idOf(CARRIED),
  )

  assert.deepEqual(listed.related, [
    {
      key: idOf(SPLIT),
      kind: 'shared',
      channelId: `${SPLIT.networkId}-${SPLIT.serviceId}`,
      channelKind: 'terrestrial',
      shadow: false,
      channelLabel: '1 みなと総合2',
    },
  ])
  assert.deepEqual(shared.related, [
    {
      key: idOf(CARRIED),
      kind: 'shared',
      channelId: `${CARRIED.networkId}-${CARRIED.serviceId}`,
      channelKind: 'terrestrial',
      shadow: false,
      channelLabel: '1 みなと総合1',
    },
  ])
})

const COPY = { networkId: CARRIED.networkId, serviceId: 1522, eventId: 40613 }

function copying(): void {
  store.services = [
    service(CARRIED.networkId, CARRIED.serviceId, 'みなと総合1', 1),
    service(COPY.networkId, COPY.serviceId, 'みなと総合2', 1),
    service(ELSEWHERE.networkId, ELSEWHERE.serviceId, 'みなと教育1', 9),
  ]
  store.programmes = [
    programme(
      CARRIED.networkId,
      CARRIED.serviceId,
      CARRIED.eventId,
      '入り江のアトリエ 夏の三日間',
      STARTS,
      ENDS,
      {
        related: [
          { ...COPY, kind: 'shared' },
          { ...ELSEWHERE, kind: 'relayed' },
        ],
      },
    ),
    programme(COPY.networkId, COPY.serviceId, COPY.eventId, '', STARTS, ENDS, {
      shadow: true,
      related: [{ ...CARRIED, kind: 'shared' }],
    }),
    programme(
      ELSEWHERE.networkId,
      ELSEWHERE.serviceId,
      ELSEWHERE.eventId,
      '',
      ENDS,
      hourOfTheDay(10),
      { shadow: true },
    ),
  ]
}

test('a simulcast names the channel it goes out on, so the screen can open it live', async () => {
  copying()

  const related = (await fromItsOwnAddress(idOf(CARRIED))).related ?? []
  const shared = related.find((one) => one.kind === 'shared')

  assert.equal(shared?.channelId, `${COPY.networkId}-${COPY.serviceId}`)
  assert.equal(shared?.channelKind, 'terrestrial')
})

test('a relay to a copy is known as a copy at both readings', async () => {
  copying()

  const inTheGuide = await fromTheGuide(idOf(CARRIED))
  const atItsAddress = await fromItsOwnAddress(idOf(CARRIED))
  const relayOf = (program: {
    related?: { kind: string; shadow: boolean }[]
  }) => program.related?.find((one) => one.kind === 'relayed')

  assert.equal(relayOf(inTheGuide)?.shadow, true)
  assert.equal(relayOf(atItsAddress)?.shadow, true)
})

test('a relay to a named programme is not taken for a copy', async () => {
  standing()

  const atItsAddress = await fromItsOwnAddress(idOf(CARRIED))

  assert.equal(
    atItsAddress.related?.find((one) => one.kind === 'relayed')?.shadow,
    false,
  )
})

test('a copy has no page of its own', async () => {
  copying()

  assert.equal(await getProgram(idOf(COPY)), undefined)
})

test('a copy leads back to the programme it copies', async () => {
  copying()

  assert.equal(await primaryProgramKeyOf(idOf(COPY)), idOf(CARRIED))
})

test('a programme that is not a copy leads back to nothing', async () => {
  copying()

  assert.equal(await primaryProgramKeyOf(idOf(CARRIED)), undefined)
})

test('a copy whose programme is no longer held leads back to nothing', async () => {
  copying()
  store.programmes = store.programmes.filter((one) => one.id !== idOf(CARRIED))

  assert.equal(await primaryProgramKeyOf(idOf(COPY)), undefined)
})

test('an address nobody holds leads back to nothing', async () => {
  copying()

  assert.equal(await primaryProgramKeyOf('1-2-3'), undefined)
})

test('a guide that will not be read throws what the API said about it', async () => {
  store.services = []
  store.programmes = []

  store.refusing = {
    path: '/api/programs',
    status: 503,
    message: 'The guide is being rebuilt and answers nothing meanwhile.',
  }
  await assert.rejects(
    () => getGuide('terrestrial', broadcastDay(STARTS)),
    /The guide is being rebuilt and answers nothing meanwhile\./,
  )

  store.refusing = {
    path: '/api/programs/{id}',
    status: 500,
    message: 'The programme could not be read out of the guide.',
  }
  await assert.rejects(
    () => getProgram(idOf(CARRIED)),
    /The programme could not be read out of the guide\./,
  )

  store.refusing = { path: '/api/programs/{id}', status: 500, message: '' }
  await assert.rejects(
    () => getProgram(idOf(CARRIED)),
    /番組を読めませんでした/,
  )

  store.refusing = {
    path: '/api/services',
    status: 503,
    message: 'The service ledger is out of reach.',
  }
  await assert.rejects(
    () => getGuide('terrestrial', broadcastDay(STARTS)),
    /The service ledger is out of reach\./,
  )

  store.refusing = undefined
})

test('a station whose logo has been read hands the guide the address to draw it from', async () => {
  standing()
  store.services = [
    service(CARRIED.networkId, CARRIED.serviceId, 'みなと総合1', 1, {
      declaration: 'inTheCommonDataTable',
      url: '/api/services/32736-1024/logo',
    }),
  ]

  const guide = await getGuide('terrestrial', broadcastDay(STARTS))

  assert.deepEqual(guide.channels[0].logo, {
    declaration: 'inTheCommonDataTable',
    href: '/api/services/32736-1024/logo',
  })
})

test('a station that broadcasts none and one not read yet are told apart, and neither hands over an address', async () => {
  standing()
  store.services = [
    service(CARRIED.networkId, CARRIED.serviceId, 'みなと総合1', 1, {
      declaration: 'noPictureIsBroadcast',
    }),
    service(ELSEWHERE.networkId, ELSEWHERE.serviceId, 'みなと教育1', 9, {
      declaration: 'notYetRead',
    }),
  ]

  const guide = await getGuide('terrestrial', broadcastDay(STARTS))

  assert.deepEqual(guide.channels[0].logo, {
    declaration: 'noPictureIsBroadcast',
  })
  assert.deepEqual(guide.channels[1].logo, { declaration: 'notYetRead' })
})

test('a station the table claims a picture for, with none carried, is read as not yet read', async () => {
  standing()
  store.services = [
    service(CARRIED.networkId, CARRIED.serviceId, 'みなと総合1', 1, {
      declaration: 'inTheCommonDataTable',
    }),
  ]

  const guide = await getGuide('terrestrial', broadcastDay(STARTS))

  assert.deepEqual(guide.channels[0].logo, { declaration: 'notYetRead' })
})

test('the grid is handed a programme without what only its panel reads', async () => {
  standing()

  const program = await fromTheGuide(idOf(CARRIED))
  const handed = forTheGrid(program)

  for (const onlyThePanel of ['items', 'related', 'audio', 'video', 'sounds']) {
    assert.equal(onlyThePanel in handed, false, onlyThePanel)
  }
  for (const saidBeforeTheRestArrives of [
    'subtitled',
    'dateLabel',
    'durationLabel',
  ] as const) {
    assert.equal(
      handed[saidBeforeTheRestArrives],
      program[saidBeforeTheRestArrives],
      saidBeforeTheRestArrives,
    )
  }
  assert.deepEqual(
    {
      ...handed,
      ...(await extrasOf(
        'terrestrial',
        broadcastDay(STARTS),
        program.id,
        program.channelId,
      )),
    },
    program,
  )
})

const extrasFrom = (program: Awaited<ReturnType<typeof fromTheGuide>>) => ({
  items: program.items,
  related: program.related,
  audio: program.audio,
  video: program.video,
  sounds: program.sounds,
})

test('the panel reads back what the grid was not handed, for the cell it was opened from', async () => {
  splitting()

  const guide = await getGuide('terrestrial', broadcastDay(STARTS))
  const [listed, shared] = guide.programs.filter(
    (program) => program.id === idOf(CARRIED),
  )

  assert.deepEqual(
    await extrasOf(
      'terrestrial',
      broadcastDay(STARTS),
      listed.id,
      listed.channelId,
    ),
    extrasFrom(listed),
  )
  assert.deepEqual(
    await extrasOf(
      'terrestrial',
      broadcastDay(STARTS),
      shared.id,
      shared.channelId,
    ),
    extrasFrom(shared),
  )
  assert.equal(
    await extrasOf(
      'terrestrial',
      broadcastDay(STARTS),
      'no-such',
      listed.channelId,
    ),
    undefined,
  )
})

test('the guide comes in two, the hours it opens on and then the rest of the day, with nothing in both', async () => {
  const tomorrow = (hour: number) => hourOfTheDay(24 + hour)
  const { networkId, serviceId } = CARRIED

  store.services = [service(networkId, serviceId, 'みなと総合1', 1)]
  store.programmes = [
    programme(
      networkId,
      serviceId,
      1,
      '朝のニュース',
      tomorrow(2),
      tomorrow(3),
    ),
    programme(
      networkId,
      serviceId,
      2,
      '昼の連続ドラマ',
      tomorrow(11.5),
      tomorrow(12.5),
    ),
    programme(networkId, serviceId, 3, '夜の映画', tomorrow(17), tomorrow(19)),
  ]

  const date = broadcastDay(tomorrow(2))
  const whole = await getGuide('terrestrial', date)
  const { guide, rest } = await getGuideInTwo('terrestrial', date)
  const later = await rest

  assert.deepEqual(
    guide.programs.map((program) => program.title),
    ['朝のニュース', '昼の連続ドラマ'],
  )
  assert.deepEqual(
    later.map((program) => program.title),
    ['夜の映画'],
  )
  assert.deepEqual({ ...guide, programs: [...guide.programs, ...later] }, whole)
})

test('the guide says how far into today it is, whichever day it was opened on', async () => {
  standing()

  const today = await getGuide('terrestrial', undefined)
  const { guide: tomorrow } = await getGuideInTwo(
    'terrestrial',
    today.days[8].date,
  )

  assert.equal(today.nowToday?.min, today.nowMin)
  assert.equal(today.nowToday?.label, today.nowLabel)
  assert.equal(tomorrow.nowMin, undefined)
  assert.ok(
    Math.abs((tomorrow.nowToday?.min ?? -1) - (today.nowMin ?? 0)) <= 1,
  )
})

test('the guide is asked for without waiting for the bookings it marks', async () => {
  standing()
  store.asked = []

  let arrive: (bookings: ReadonlyMap<string, ProgramBooking>) => void = () => {}
  const bookings = new Promise<ReadonlyMap<string, ProgramBooking>>(
    (resolve) => {
      arrive = resolve
    },
  )
  const reading = getGuide('terrestrial', broadcastDay(STARTS), bookings)

  await new Promise((resolve) => setImmediate(resolve))

  assert.deepEqual([...store.asked].sort(), ['/api/programs', '/api/services'])

  arrive(
    new Map([
      [
        idOf(CARRIED),
        {
          id: 'reservation-1',
          standing: 'scheduled',
          priority: 0,
          marginBeforeSeconds: 0,
          marginAfterSeconds: 0,
          encodeWhenRecorded: false,
        },
      ],
    ]),
  )

  const guide = await reading
  store.asked = undefined

  assert.equal(
    guide.programs.find((program) => program.id === idOf(CARRIED))?.booked,
    true,
  )
})

test('a programme opened at its own address carries the booking that stands on it', async () => {
  standing()

  const booking: ProgramBooking = {
    id: 'reservation-1',
    standing: 'recording',
    priority: 0,
    marginBeforeSeconds: 0,
    marginAfterSeconds: 0,
    encodeWhenRecorded: false,
  }
  const detail = await getProgram(
    idOf(CARRIED),
    new Date(),
    Promise.resolve(new Map([[idOf(CARRIED), booking]])),
  )
  const unmarked = await getProgram(idOf(CARRIED), new Date(), new Map())

  assert.equal(detail?.program.booked, true)
  assert.deepEqual(detail?.program.booking, booking)
  assert.equal(unmarked?.program.booked, undefined)
  assert.equal(unmarked?.program.booking, undefined)
})

test('a programme hands over no field it has nothing to say in', async () => {
  standing()
  store.programmes[0] = {
    ...store.programmes[0],
    summary: '',
    hasSubtitles: false,
  }

  const program = await fromTheGuide(idOf(CARRIED))

  for (const unsaid of ['description', 'subtitled', 'endUndecided']) {
    assert.equal(unsaid in program, false, unsaid)
  }
})

test('a programme whose start is to be told carries its single notice, in the guide and at its own address', async () => {
  standing()

  const watches = new Map<string, ProgrammeWatch>([
    [idOf(CARRIED), { id: 'watch-1', leadMinutes: 5 }],
  ])
  const guide = await getGuide(
    'terrestrial',
    broadcastDay(STARTS),
    new Map(),
    Promise.resolve(watches),
  )
  const detail = await getProgram(
    idOf(CARRIED),
    new Date(),
    new Map(),
    Promise.resolve(watches),
  )
  const { guide: opening, rest } = await getGuideInTwo(
    'terrestrial',
    broadcastDay(STARTS),
    new Map(),
    watches,
  )
  const inTwo = [...opening.programs, ...(await rest)]

  assert.deepEqual(
    guide.programs
      .filter((program) => program.watch)
      .map((program) => [program.id, program.watch]),
    [[idOf(CARRIED), { id: 'watch-1', leadMinutes: 5 }]],
  )
  assert.deepEqual(
    inTwo.find((program) => program.id === idOf(CARRIED))?.watch,
    { id: 'watch-1', leadMinutes: 5 },
  )
  assert.deepEqual(detail?.program.watch, { id: 'watch-1', leadMinutes: 5 })
  assert.equal((await getProgram(idOf(CARRIED)))?.program.watch, undefined)
})

test('a programme opened at its own address says which broadcast day today is', async () => {
  standing()

  const detail = await getProgram(
    idOf(CARRIED),
    new Date('2030-03-04T18:59:00Z'),
  )
  const afterTheDayTurns = await getProgram(
    idOf(CARRIED),
    new Date('2030-03-04T19:00:00Z'),
  )

  assert.equal(detail?.today, '2030-03-04')
  assert.equal(afterTheDayTurns?.today, '2030-03-05')
})

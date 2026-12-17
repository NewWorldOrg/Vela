import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

interface Sent {
  method: string
  path: string
  id?: string
  body?: Record<string, unknown>
}

const sent: Sent[] = []

const store: {
  rules: unknown[]
  services: unknown[]
  answer: unknown
  status: number
  message: string
  listing: number
  listingMessage: string
} = {
  rules: [],
  services: [],
  answer: undefined,
  status: 200,
  message: '',
  listing: 200,
  listingMessage: '',
}

const answered = (status: number) => ({ status, ok: status < 400 })

interface Asking {
  params?: { path?: { id: string } }
  body?: Record<string, unknown>
}

const write = (method: string) => async (path: string, init?: Asking) => {
  sent.push({ method, path, id: init?.params?.path?.id, body: init?.body })

  const body = {
    status: store.status < 400,
    message: store.message,
    data: store.answer,
  }
  const response = answered(store.status)

  return response.ok ? { data: body, response } : { error: body, response }
}

mock.module('@/repository/client/carina', {
  namedExports: {
    carinaClient: () => ({
      GET: async (path: string) => {
        sent.push({ method: 'GET', path })

        if (path === '/api/services') {
          return { data: { data: store.services }, response: answered(200) }
        }

        if (store.listing >= 400) {
          return {
            error: {
              status: false,
              message: store.listingMessage,
              data: null,
            },
            response: answered(store.listing),
          }
        }

        return {
          data: {
            data: { rules: store.rules, total: store.rules.length },
            message: '',
          },
          response: answered(200),
        }
      },
      POST: write('POST'),
      PUT: write('PUT'),
      PATCH: write('PATCH'),
      DELETE: write('DELETE'),
    }),
    revalidatingCarinaClient: () => {
      throw new Error('rules do not revalidate')
    },
  },
})

import { formatMoment, formatMomentSpan, formatMomentUntil } from '@/lib/format'

const {
  applyRulesNow,
  createRule,
  deleteRule,
  impactOfRule,
  listRules,
  previewRule,
  replaceRule,
  switchRule,
  ruleNames,
  ruleQueryOf,
  ruleTermsOf,
} = await import('@/repository/rules')

const service = (networkId: number, serviceId: number, name: string) => ({
  networkId,
  serviceId,
  name,
  category: 'television',
  remoteControlKeyId: null,
  selectedChannel: { system: 'isdbT' },
  candidates: [],
})

const held = (over: Record<string, unknown> = {}) => ({
  id: 'r-1',
  name: '深夜アニメを追う',
  query: 'keyword=%E6%96%B0%E7%95%AA%E7%B5%84',
  priority: 20,
  enabled: true,
  marginBeforeSeconds: 10,
  marginAfterSeconds: 30,
  encodeWhenRecorded: true,
  createdAt: '2026-08-01T02:00:00Z',
  ...over,
})

const EVERY_CONDITION = {
  q: '新番組',
  exclude: '再放送',
  fields: 'title' as const,
  genres: ['anime' as const, 'movie' as const],
  subgenres: ['3-1', '8-15'],
  kind: 'bs' as const,
  channels: ['4-101'],
  days: ['monday' as const, 'saturday' as const],
  marks: ['New' as const, 'Premiere' as const],
  excludedMarks: ['Rerun' as const],
  from: '2026-08-08',
  to: '2026-08-31',
  beyond: [],
}

const EVERY_CONDITION_WRITTEN =
  '&subgenre=3-1&subgenre=8-15&day=Monday&day=Saturday' +
  '&mark=New&mark=Premiere&excludeMark=Rerun' +
  '&from=2026-08-07T19%3A00%3A00.000Z&to=2026-08-31T19%3A00%3A00.000Z'

const DAY_NAMES = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]

const asTheApiReads = (name: string, value: string): string => {
  if (name === 'from' || name === 'to') {
    return String(new Date(value).getTime())
  }

  if (name === 'subgenre') {
    return value.split('-').map(Number).join('-')
  }

  if (name === 'day' && /^\d$/.test(value)) {
    return DAY_NAMES[Number(value)]
  }

  return ['day', 'type', 'fields', 'mark', 'excludeMark'].includes(name)
    ? value.toLowerCase()
    : value
}

const conditionsOf = (query: string): Record<string, string[]> => {
  const read: Record<string, string[]> = {}

  for (const [name, value] of new URLSearchParams(query)) {
    read[name] = [...(read[name] ?? []), asTheApiReads(name, value)].sort()
  }

  return read
}

const draft = (over: Record<string, unknown> = {}) => ({
  name: '深夜アニメを追う',
  terms: EVERY_CONDITION,
  priority: 20,
  enabled: true,
  marginBeforeSeconds: 10,
  marginAfterSeconds: 30,
  encodeWhenRecorded: true,
  ...over,
})

function standing(rules: unknown[] = []): void {
  sent.length = 0
  store.rules = rules
  store.services = [
    service(131, 1310, '中央テレビ1'),
    service(4, 101, '衛星第一'),
  ]
  store.answer = held()
  store.status = 200
  store.message = ''
  store.listing = 200
  store.listingMessage = ''
}

const asked = (path: string): Sent => {
  const found = sent.find((one) => one.path === path)

  if (!found) {
    throw new Error(`nothing was sent to ${path}`)
  }

  return found
}

const bodyOf = (path: string): Record<string, unknown> =>
  asked(path).body as Record<string, unknown>

test('every condition the form offers is written into the query the API holds', () => {
  assert.equal(
    ruleQueryOf(EVERY_CONDITION),
    'keyword=%E6%96%B0%E7%95%AA%E7%B5%84&exclude=%E5%86%8D%E6%94%BE%E9%80%81' +
      '&fields=Title&genre=7&genre=6&type=IsdbSBs&channel=4-101' +
      EVERY_CONDITION_WRITTEN,
  )
})

test('the parts a keyword is looked for in are left out when they are the usual pair', () => {
  assert.equal(
    ruleQueryOf({ ...EVERY_CONDITION, fields: 'title,description' }),
    'keyword=%E6%96%B0%E7%95%AA%E7%B5%84&exclude=%E5%86%8D%E6%94%BE%E9%80%81' +
      '&genre=7&genre=6&type=IsdbSBs&channel=4-101' +
      EVERY_CONDITION_WRITTEN,
  )
})

test('a query the API holds reads back as the conditions it was written from', () => {
  assert.deepEqual(ruleTermsOf(ruleQueryOf(EVERY_CONDITION)), EVERY_CONDITION)
})

test('the pair the query leaves unsaid reads back as the pair', () => {
  const terms = { ...EVERY_CONDITION, fields: 'title,description' as const }

  assert.deepEqual(ruleTermsOf(ruleQueryOf(terms)), terms)
})

test('a query naming only what it looks in reads back as narrowing nothing', () => {
  assert.deepEqual(ruleTermsOf('fields=Description'), {
    q: undefined,
    exclude: undefined,
    fields: 'description',
    genres: [],
    subgenres: [],
    kind: undefined,
    channels: [],
    days: [],
    marks: [],
    excludedMarks: [],
    from: undefined,
    to: undefined,
    beyond: [],
  })
})

test('a value the API spells its own way is still read', () => {
  const terms = ruleTermsOf('genre=7&type=isdbt&fields=title&channel=4-101')

  assert.deepEqual(terms.genres, ['anime'])
  assert.equal(terms.kind, 'terrestrial')
  assert.equal(terms.fields, 'title')
  assert.deepEqual(terms.channels, ['4-101'])
})

test('a value the screen cannot read is shown nowhere and carried as it was written', () => {
  const query =
    'genre=99&type=dab&channel=nowhere&subgenre=3-9&day=1&fields=0&hour=22'
  const terms = ruleTermsOf(query)

  assert.deepEqual(terms.genres, [])
  assert.equal(terms.kind, undefined)
  assert.deepEqual(terms.channels, [])
  assert.deepEqual(terms.subgenres, [])
  assert.deepEqual(terms.days, [])
  assert.equal(terms.fields, 'title,description')
  assert.deepEqual(conditionsOf(ruleQueryOf(terms)), conditionsOf(query))
})

test('the days, the subgenres and the span a rule holds are read', () => {
  const terms = ruleTermsOf(
    'day=Saturday&day=monday&subgenre=07-00&subgenre=3-1' +
      '&from=2026-08-08T04:00:00%2B09:00&to=2026-09-01T04:00:00%2B09:00',
  )

  assert.deepEqual(terms.days, ['monday', 'saturday'])
  assert.deepEqual(terms.subgenres, ['7-0', '3-1'])
  assert.equal(terms.from, '2026-08-08')
  assert.equal(terms.to, '2026-08-31')
  assert.deepEqual(terms.beyond, [])
})

test('the marks a rule asks for and leaves out are read in the order the form offers them', () => {
  const terms = ruleTermsOf(
    'mark=rerun&mark=NEW&mark=New&excludeMark=final&excludeMark=Captioned',
  )

  assert.deepEqual(terms.marks, ['New', 'Rerun'])
  assert.deepEqual(terms.excludedMarks, ['Final', 'Captioned'])
  assert.deepEqual(terms.beyond, [])
})

test('a mark the screen does not know is carried as it was written', () => {
  const query = 'genre=7&mark=Sparkling&excludeMark=26'
  const terms = ruleTermsOf(query)

  assert.deepEqual(terms.marks, [])
  assert.deepEqual(terms.excludedMarks, [])
  assert.deepEqual(conditionsOf(ruleQueryOf(terms)), conditionsOf(query))
})

test('the rule carried over to look for new series reads as its marks', () => {
  const terms = ruleTermsOf(
    'subgenre=7-0&mark=New&excludeMark=Rerun&type=IsdbT',
  )

  assert.deepEqual(terms.marks, ['New'])
  assert.deepEqual(terms.excludedMarks, ['Rerun'])
  assert.deepEqual(terms.subgenres, ['7-0'])
  assert.equal(terms.kind, 'terrestrial')
  assert.equal(terms.q, undefined)
})

test('a span that does not sit on the edge of a broadcast day is carried, not rounded', () => {
  const query = 'genre=7&from=2026-08-08T10:30:00Z&to=2026-08-20T00:00:00Z'
  const terms = ruleTermsOf(query)

  assert.equal(terms.from, undefined)
  assert.equal(terms.to, undefined)
  assert.deepEqual(conditionsOf(ruleQueryOf(terms)), conditionsOf(query))
})

test('a one-of-a-kind condition entered on the screen replaces the one it could not read', () => {
  const terms = ruleTermsOf(
    'genre=7&from=2026-08-08T10:30:00Z&type=dab&fields=0&hour=22',
  )

  assert.deepEqual(
    conditionsOf(
      ruleQueryOf({
        ...terms,
        from: '2026-08-08',
        kind: 'bs',
        fields: 'title',
      }),
    ),
    conditionsOf(
      'genre=7&from=2026-08-07T19:00:00Z&type=IsdbSBs&fields=Title&hour=22',
    ),
  )
})

for (const query of [
  'day=Monday',
  'day=Monday&day=Wednesday&day=Friday&keyword=%E6%96%B0%E7%95%AA%E7%B5%84',
  'subgenre=7-0&subgenre=3-1',
  'genre=3&subgenre=7-0&day=Sunday&type=IsdbT&channel=131-1310',
  'from=2026-08-07T19%3A00%3A00.000Z',
  'keyword=%E6%96%B0%E7%95%AA%E7%B5%84&to=2026-08-31T19%3A00%3A00.000Z',
  'exclude=%E5%86%8D%E6%94%BE%E9%80%81&fields=Description&day=saturday',
  'genre=12&day=5&subgenre=3-9&hour=22-24',
]) {
  test(`a rule read and saved untouched keeps every condition: ${query}`, async () => {
    standing([held({ query })])

    const [rule] = (await listRules()).items

    await replaceRule(rule.id, {
      name: rule.name,
      terms: rule.terms,
      priority: rule.priority,
      enabled: rule.enabled,
      marginBeforeSeconds: rule.marginBeforeSeconds,
      marginAfterSeconds: rule.marginAfterSeconds,
      encodeWhenRecorded: rule.encodeWhenRecorded,
    })

    assert.deepEqual(
      conditionsOf(bodyOf('/api/rules/{id}').query as string),
      conditionsOf(query),
    )
  })
}

test('the rules the API holds arrive with their conditions read', async () => {
  standing([held(), held({ id: 'r-2', name: '映画', query: 'genre=6' })])

  const result = await listRules()

  assert.equal(result.total, 2)
  assert.equal(result.items[0].name, '深夜アニメを追う')
  assert.equal(result.items[0].terms.q, '新番組')
  assert.equal(result.items[0].priority, 20)
  assert.deepEqual(result.items[1].terms.genres, ['movie'])
})

test('each rule is named by its identifier for the reservations that carry it', async () => {
  standing([held(), held({ id: 'r-2', name: '映画をまとめて録る' })])

  const names = await ruleNames()

  assert.equal(names.get('r-1'), '深夜アニメを追う')
  assert.equal(names.get('r-2'), '映画をまとめて録る')
  assert.equal(names.get('r-3'), undefined)
})

test('a new rule is sent as its name, its query and what it books with', async () => {
  standing()

  const result = await createRule(draft())

  assert.equal(result.state, 'ok')
  assert.equal(asked('/api/rules').method, 'POST')
  assert.deepEqual(bodyOf('/api/rules'), {
    name: '深夜アニメを追う',
    query: ruleQueryOf(EVERY_CONDITION),
    priority: 20,
    enabled: true,
    marginBeforeSeconds: 10,
    marginAfterSeconds: 30,
    encodeWhenRecorded: true,
  })
})

test('a rule that already stands is replaced whole, at its own address', async () => {
  standing()

  const result = await replaceRule('r-1', draft({ enabled: false }))

  assert.equal(result.state, 'ok')
  assert.equal(asked('/api/rules/{id}').method, 'PUT')
  assert.equal(asked('/api/rules/{id}').id, 'r-1')
  assert.equal(bodyOf('/api/rules/{id}').enabled, false)
})

test('whether what a rule records is encoded arrives with the rule', async () => {
  standing([held(), held({ id: 'r-2', encodeWhenRecorded: false })])

  const result = await listRules()

  assert.equal(result.items[0].encodeWhenRecorded, true)
  assert.equal(result.items[1].encodeWhenRecorded, false)
})

test('a rule told not to encode says so where it is saved', async () => {
  standing()

  await replaceRule('r-1', draft({ encodeWhenRecorded: false }))

  assert.equal(bodyOf('/api/rules/{id}').encodeWhenRecorded, false)
})

test('a rule the API will not have is refused in words the screen can show', async () => {
  standing()
  store.status = 400

  const result = await createRule(draft())

  assert.equal(result.state, 'rejected')
  assert.match(
    result.state === 'rejected' ? result.message : '',
    /^ルール名と条件が揃っていないため、保存できませんでした。/,
  )
})

test('a rule that is no longer there is refused as gone', async () => {
  standing()
  store.status = 404

  const result = await replaceRule('r-1', draft())

  assert.equal(result.state, 'rejected')
  assert.match(
    result.state === 'rejected' ? result.message : '',
    /^このルールは残っていないため、保存できませんでした。$/,
  )
})

test('switching a rule off answers with how many reservations it let go', async () => {
  standing()
  store.answer = { rule: held({ enabled: false }), withdrawn: 13 }

  const result = await switchRule('r-1', false)

  assert.deepEqual(result, { state: 'ok', data: 13 })
  assert.equal(asked('/api/rules/{id}/enabled').method, 'PATCH')
  assert.deepEqual(bodyOf('/api/rules/{id}/enabled'), { enabled: false })
})

test('retiring a rule answers with what it withdrew and what it swept', async () => {
  standing()
  store.answer = { ruleId: 'r-1', withdrawn: 2, swept: 3 }

  const result = await deleteRule('r-1')

  assert.deepEqual(result, { state: 'ok', data: { withdrawn: 2, swept: 3 } })
  assert.equal(asked('/api/rules/{id}').method, 'DELETE')
})

const take = (over: Record<string, unknown> = {}) => ({
  programme: '4-101-1',
  networkId: 4,
  serviceId: 101,
  eventId: 1,
  startsAt: '2026-08-09T13:00:00Z',
  endsAt: '2026-08-09T13:30:00Z',
  name: '星のさまよいびと 第1話',
  alreadyReserved: false,
  verdict: 'secured',
  excludedAsShadow: false,
  ...over,
})

const rehearsal = (takes: unknown[], over: Record<string, unknown> = {}) => ({
  takes,
  matched: takes.length,
  making: takes.length,
  alreadyReserved: 0,
  contended: 0,
  contendedAltogether: 0,
  excludedAsShadows: 0,
  seatsLeftOut: 0,
  excludedAsMoved: 0,
  ...over,
})

test('a rehearsal is asked about the conditions and what they would book with', async () => {
  standing()
  store.answer = rehearsal([])

  await previewRule(draft(), 'r-1')

  assert.deepEqual(bodyOf('/api/rules/preview'), {
    ruleId: 'r-1',
    query: ruleQueryOf(EVERY_CONDITION),
    priority: 20,
    marginBeforeSeconds: 10,
    marginAfterSeconds: 30,
  })
})

test('a rehearsal of a rule that does not stand yet names no rule', async () => {
  standing()
  store.answer = rehearsal([])

  await previewRule(draft())

  assert.equal(bodyOf('/api/rules/preview').ruleId, undefined)
})

test('a preview row is named by its channel and the span it covers', async () => {
  standing()
  store.answer = rehearsal([take()], { alreadyReserved: 1, contended: 1 })

  const result = await previewRule(draft())

  assert.equal(result.state, 'ok')

  const preview = result.state === 'ok' ? result.data : undefined

  assert.equal(preview?.takes[0].channelName, '衛星第一')
  assert.equal(
    preview?.takes[0].whenLabel,
    formatMomentSpan('2026-08-09T13:00:00Z', '2026-08-09T13:30:00Z'),
  )
  assert.equal(preview?.takes[0].title, '星のさまよいびと 第1話')
  assert.equal(preview?.takes[0].verdict, 'secured')
  assert.equal(preview?.alreadyReserved, 1)
  assert.equal(preview?.contended, 1)
})

test('a preview counts what was left out as copies apart from what was left out as moved', async () => {
  standing()
  store.answer = rehearsal([take()], {
    excludedAsShadows: 2,
    excludedAsMoved: '1',
  })

  const result = await previewRule(draft())

  assert.deepEqual(result.state === 'ok' ? result.data.excluded : undefined, {
    shadows: 2,
    moved: 1,
  })
})

test('each preview row says whether the rule leaves it out as a copy of the same broadcast', async () => {
  standing()
  store.answer = rehearsal(
    [
      take(),
      take({
        programme: '4-102-1',
        serviceId: 102,
        verdict: null,
        excludedAsShadow: true,
      }),
    ],
    { excludedAsShadows: 1 },
  )

  const result = await previewRule(draft())
  const preview = result.state === 'ok' ? result.data : undefined

  assert.deepEqual(
    preview?.takes.map((one) => [one.id, one.excludedAsShadow]),
    [
      ['4-101-1', false],
      ['4-102-1', true],
    ],
  )
  assert.equal(preview?.excluded.shadows, 1)
})

test('a programme with no end announced says so rather than inventing one', async () => {
  standing()
  store.answer = rehearsal([take({ endsAt: null })])

  const result = await previewRule(draft())
  const preview = result.state === 'ok' ? result.data : undefined

  assert.equal(
    preview?.takes[0].whenLabel,
    formatMomentUntil('2026-08-09T13:00:00Z', '終了未定'),
  )
})

test('a channel the services do not name falls back to the pair that names it', async () => {
  standing()
  store.services = []
  store.answer = rehearsal([take()])

  const result = await previewRule(draft())
  const preview = result.state === 'ok' ? result.data : undefined

  assert.equal(preview?.takes[0].channelName, '4-101')
})

test('every row the rehearsal returns is kept, so each hit on the page can be told its verdict', async () => {
  standing()

  const many = Array.from({ length: 25 }, (_, index) =>
    take({
      programme: `4-101-${index}`,
      eventId: index,
      startsAt: new Date(
        Date.parse('2026-08-09T13:00:00Z') + index * 3_600_000,
      ).toISOString(),
      endsAt: new Date(
        Date.parse('2026-08-09T13:30:00Z') + index * 3_600_000,
      ).toISOString(),
    }),
  )

  store.answer = rehearsal(many)

  const result = await previewRule(draft())
  const preview = result.state === 'ok' ? result.data : undefined

  assert.equal(preview?.takes.length, 25)
  assert.equal(preview?.matched, 25)
  assert.equal(preview?.takes[0].id, '4-101-0')
})

test('the rows are ordered by when the broadcast starts, whatever order they arrived in', async () => {
  standing()
  store.answer = rehearsal([
    take({
      programme: 'late',
      startsAt: '2026-08-10T13:00:00Z',
      endsAt: '2026-08-10T13:30:00Z',
    }),
    take({ programme: 'early' }),
  ])

  const result = await previewRule(draft())
  const preview = result.state === 'ok' ? result.data : undefined

  assert.deepEqual(
    preview?.takes.map((one) => one.id),
    ['early', 'late'],
  )
})

test('a rehearsal the tuners cannot be counted for is refused, not left empty', async () => {
  standing()
  store.status = 503

  const result = await previewRule(draft())

  assert.equal(result.state, 'rejected')
  assert.match(
    result.state === 'rejected' ? result.message : '',
    /チューナーの空きを数えられない/,
  )
})

test('what saving would change is counted from the same draft', async () => {
  standing()
  store.answer = {
    making: 2,
    withdrawing: 1,
    sweeping: 5,
    changingHands: 3,
    excludedAsShadows: 4,
    excludedAsMoved: 1,
  }

  const result = await impactOfRule(draft(), 'r-1')

  assert.equal(asked('/api/rules/impact').method, 'POST')
  assert.deepEqual(result, {
    state: 'ok',
    data: {
      making: 2,
      withdrawing: 1,
      sweeping: 5,
      changingHands: 3,
      excluded: { shadows: 4, moved: 1 },
    },
  })
})

test('what deleting would leave is counted apart from what saving would', async () => {
  standing()
  store.answer = {
    making: 0,
    withdrawing: 0,
    sweeping: 3,
    changingHands: 0,
    excludedAsShadows: 0,
    excludedAsMoved: 0,
  }

  const result = await impactOfRule(draft(), 'r-1')
  const impact = result.state === 'ok' ? result.data : undefined

  assert.equal(impact?.withdrawing, 0)
  assert.equal(impact?.sweeping, 3)
})

test('a count the API spells as a string still reads as a number', async () => {
  standing()
  store.answer = {
    making: '0',
    withdrawing: '1',
    sweeping: '7',
    changingHands: '0',
    excludedAsShadows: '0',
    excludedAsMoved: '0',
  }

  const result = await impactOfRule(draft(), 'r-1')

  assert.equal(result.state === 'ok' ? result.data.sweeping : undefined, 7)
})

test('an application answers with what the pass read and settled', async () => {
  standing()
  store.answer = {
    applyId: 'a-1',
    revision: 31596,
    read: 10015,
    made: 3,
    refused: 1,
    withdrawn: 2,
    turnedOff: 0,
    faulted: 0,
    excludedAsMoved: 2,
  }

  const result = await applyRulesNow('r-1')

  assert.equal(asked('/api/rules/{id}/apply-now').id, 'r-1')
  assert.deepEqual(result, {
    state: 'ok',
    data: {
      read: 10015,
      made: 3,
      refused: 1,
      withdrawn: 2,
      turnedOff: 0,
      faulted: 0,
      excludedAsMoved: 2,
    },
  })
})

test('an application asked for too soon says when it may be asked for again', async () => {
  standing()
  store.status = 409
  store.answer = {
    refusal: 'tooSoonAfterTheLastOne',
    runningApplyId: null,
    notBefore: '2026-08-09T13:05:00Z',
  }

  const result = await applyRulesNow('r-1')

  assert.equal(result.state, 'rejected')
  assert.match(
    result.state === 'rejected' ? result.message : '',
    /08\/09\(日\) 22:05 以降に/,
  )
})

test('an application refused because one is walking says that instead', async () => {
  standing()
  store.status = 409
  store.answer = {
    refusal: 'oneIsAlreadyRunning',
    runningApplyId: 'a-1',
    notBefore: null,
  }

  const result = await applyRulesNow('r-1')

  assert.equal(result.state, 'rejected')
  assert.match(
    result.state === 'rejected' ? result.message : '',
    /^ルールの適用がすでに実行中のため、適用できませんでした。$/,
  )
})

test('an application refused because a recalculation is walking says the same', async () => {
  standing()
  store.status = 409
  store.answer = {
    refusal: 'aRecalculationIsAlreadyRunning',
    runningApplyId: null,
    notBefore: null,
  }

  const result = await applyRulesNow('r-1')

  assert.deepEqual(result, {
    state: 'rejected',
    message: 'ルールの適用がすでに実行中のため、適用できませんでした。',
  })
})

test('an application asked for too soon names the minute it may be asked again, rounded up', async () => {
  standing()
  store.status = 409
  store.answer = {
    refusal: 'tooSoonAfterTheLastOne',
    runningApplyId: null,
    notBefore: '2026-08-09T13:05:30Z',
  }

  const result = await applyRulesNow('r-1')

  assert.deepEqual(result, {
    state: 'rejected',
    message: `前回の適用から間隔が空いていないため、適用できませんでした。${formatMoment('2026-08-09T13:06:00Z')} 以降にもう一度お試しください。`,
  })
})

test('an application asked for too soon without a moment says to wait', async () => {
  standing()
  store.status = 409
  store.answer = {
    refusal: 'tooSoonAfterTheLastOne',
    runningApplyId: null,
    notBefore: null,
  }

  const result = await applyRulesNow('r-1')

  assert.deepEqual(result, {
    state: 'rejected',
    message:
      '前回の適用から間隔が空いていないため、適用できませんでした。時間をおいてからもう一度お試しください。',
  })
})

test('an application the API turns down for any other reason says it could not apply', async () => {
  for (const status of [400, 404, 500, 503]) {
    standing()
    store.status = status
    store.answer = null

    assert.deepEqual(await applyRulesNow('r-1'), {
      state: 'rejected',
      message:
        'ルールを適用できませんでした。時間をおいてからもう一度お試しください。',
    })
  }

  standing()
  store.status = 401
  store.answer = null

  assert.deepEqual(await applyRulesNow('r-1'), { state: 'unauthenticated' })
})

test('rules that cannot be read throw what the API said about them', async () => {
  standing()
  store.listing = 503
  store.listingMessage = 'The rule ledger is out of reach.'

  await assert.rejects(() => listRules(), /The rule ledger is out of reach\./)

  store.listingMessage = ''
  await assert.rejects(() => listRules(), /ルールを読めませんでした/)
})

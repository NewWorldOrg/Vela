import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beforeEach, mock, test } from 'node:test'

import { rowsOf } from '@/lib/packed-rows'
import type { ProgramBooking } from '@/repository/programs'

const NAVIGATION = 'next/navigation'

const STOOD_IN = 'vela-stand-in:next/navigation'

registerHooks({
  resolve(specifier, context, next) {
    return specifier === NAVIGATION
      ? { url: STOOD_IN, shortCircuit: true }
      : next(specifier, context)
  },
  load(url, context, next) {
    return url === STOOD_IN
      ? {
          format: 'module',
          source: 'export const unstable_rethrow = () => {}',
          shortCircuit: true,
        }
      : next(url, context)
  },
})

const LATE = '32736-1024-501'

const store: {
  refusing?: string
  down: boolean
  asked: Record<string, unknown>[]
} = { down: false, asked: [] }

const answer = async (
  path: string,
  init?: { params?: { query?: Record<string, unknown> } },
) => {
  if (path === '/api/services') {
    return {
      data: {
        data: [
          {
            networkId: 32736,
            serviceId: 1024,
            name: 'みなと総合1',
            category: 'television',
            remoteControlKeyId: 1,
            selectedChannel: { system: 'isdbT' },
            candidates: [],
            logoDeclaration: 'notYetRead',
            logo: null,
          },
        ],
      },
      response: { status: 200 },
    }
  }

  store.asked.push(init?.params?.query ?? {})

  if (store.down) {
    throw new TypeError('fetch failed')
  }

  if (store.refusing !== undefined) {
    return {
      data: undefined,
      error: { status: false, message: store.refusing, data: null },
      response: { status: 503 },
    }
  }

  return {
    data: {
      data: {
        services: [],
        programmes: [
          {
            id: LATE,
            networkId: 32736,
            serviceId: 1024,
            eventId: 501,
            startsAt: '2030-01-02T18:15:00Z',
            endsAt: '2030-01-02T20:15:00Z',
            name: '夜通しの中継',
            summary: '',
            isShadow: false,
            hasSubtitles: false,
            audio: 'undetermined',
            sounds: 0,
            video: 'undetermined',
            aspect: 'undetermined',
            isArchived: false,
            genres: [],
            items: [{ heading: '出演者', text: '港の人びと' }],
            related: [],
          },
        ],
      },
    },
    response: { status: 200 },
  }
}

mock.module('@/repository/client/carina', {
  namedExports: {
    carinaClient: () => ({ GET: answer }),
    revalidatingCarinaClient: () => ({ GET: answer }),
  },
})

const { readGuideDay } = await import('@/repository/guide-day')

const none = () => Promise.resolve(new Map())

const BOOKING: ProgramBooking = {
  id: 'reservation-1',
  standing: 'scheduled',
  priority: 0,
  marginBeforeSeconds: 0,
  marginAfterSeconds: 0,
  encodeWhenRecorded: false,
}

beforeEach(() => {
  store.refusing = undefined
  store.down = false
  store.asked.length = 0
})

async function readWith(date: string, bookings = none()) {
  const read = await readGuideDay('terrestrial', date, bookings, none())

  assert.equal(read.state, 'ok')

  return read.state === 'ok' ? rowsOf(read.programs) : []
}

test('a day is read from its four in the morning to the next', async () => {
  await readWith('2030-01-02')

  assert.deepEqual(store.asked, [
    {
      type: 'isdbT',
      from: '2030-01-01T19:00:00.000Z',
      to: '2030-01-02T19:00:00.000Z',
    },
  ])
})

test('a programme running over four in the morning is cut to each of the days it is in, under one id', async () => {
  const [late] = await readWith('2030-01-02')
  const [dawn] = await readWith('2030-01-03')

  assert.deepEqual(
    [late.id, late.channelId, late.startMin, late.durationMin],
    [LATE, '32736-1024', 24 * 60 - 45, 45],
  )
  assert.deepEqual(
    [dawn.id, dawn.channelId, dawn.startMin, dawn.durationMin],
    [LATE, '32736-1024', 0, 75],
  )
})

test('the booking that stands on a programme is marked on it', async () => {
  const [late] = await readWith(
    '2030-01-02',
    Promise.resolve(new Map([[LATE, BOOKING]])),
  )

  assert.deepEqual(late.booking, BOOKING)
})

test('a day is handed over without what only the panel reads', async () => {
  const [late] = await readWith('2030-01-02')

  assert.equal('items' in late, false)
})

test('a day the API refuses says what the API said', async () => {
  store.refusing = 'ただいま番組表を組み直しています。'

  assert.deepEqual(
    await readGuideDay('terrestrial', '2030-01-02', none(), none()),
    { state: 'unread', message: 'ただいま番組表を組み直しています。' },
  )
})

test('a day that never reached the API says to try later, not what went wrong underneath', async () => {
  store.down = true

  assert.deepEqual(
    await readGuideDay('terrestrial', '2030-01-02', none(), none()),
    {
      state: 'unread',
      message:
        '番組情報を読み込めませんでした。時間をおいてからもう一度お試しください。',
    },
  )
})

test('a kind or a date that names nothing is not asked for', async () => {
  for (const [kind, date] of [
    ['radio', '2030-01-02'],
    [null, '2030-01-02'],
    ['bs', '2030-13-45'],
    ['bs', 'tomorrow'],
    ['bs', null],
  ]) {
    const read = await readGuideDay(kind, date, none(), none())

    assert.equal(read.state, 'unread')
  }

  assert.deepEqual(store.asked, [])
})

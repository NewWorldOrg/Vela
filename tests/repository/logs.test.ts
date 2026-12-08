import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beforeEach, mock, test } from 'node:test'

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

interface Sent {
  method: string
  path: string
  query?: Record<string, unknown>
  body?: Record<string, unknown>
}

interface Asked {
  params?: { query?: Record<string, unknown> }
  body?: Record<string, unknown>
}

const NEWS = '0123456789abcdef0123456789abcdef'

const STARTED = {
  id: 81231,
  at: '2026-12-04T10:15:01.774Z',
  source: 'api',
  level: 'information',
  category: 'Example.Recordings.Starter',
  message: 'Recording 0123... started on tuner 1.',
  exception: null,
  subjects: [
    { kind: 'recording', id: NEWS, label: '見本の番組 1', recordingId: null },
  ],
}

const ENCODED = {
  id: '81240',
  at: '2026-12-04T11:02:10.000Z',
  source: 'api',
  level: 'error',
  category: 'Example.Encoding.Runner',
  message: 'Encode job 7 failed.',
  exception: 'Example.Encoding.Failed: the encoder left with 1',
  subjects: [
    {
      kind: 'encodeJob',
      id: 'job-7',
      label: '見本の番組 1',
      recordingId: NEWS,
    },
    { kind: 'reservation', id: 'res-3', label: null, recordingId: null },
  ],
}

const DESCRAMBLED = {
  id: 81232,
  at: '2026-12-04T10:20:31.402Z',
  source: 'driver',
  level: 'warning',
  category: 'Example.Driver.Descrambling',
  message: 'The card answered late.',
  exception: null,
  subjects: [],
}

const sent: Sent[] = []

const store: {
  lines: unknown[]
  more: boolean
  summary: unknown
  settings: unknown
  size: unknown
  readStatus: number
  readMessage: string
  writeStatus: number
  writeMessage: string
  down: boolean
} = {
  lines: [],
  more: false,
  summary: null,
  settings: null,
  size: null,
  readStatus: 200,
  readMessage: '',
  writeStatus: 200,
  writeMessage: '',
  down: false,
}

const NOT_THERE = 'the API is not there'

const answered = (status: number) => ({ status, ok: status < 400 })

const envelope = (data: unknown) => ({
  data: { status: true, message: '', data },
  response: answered(200),
})

const refusal = (status: number, message: string) => ({
  error: { status: false, message, data: null },
  response: answered(status),
})

const client = () => ({
  GET: async (path: string, options?: Asked) => {
    sent.push({ method: 'GET', path, query: options?.params?.query })

    if (store.down) {
      throw new Error(NOT_THERE)
    }

    if (store.readStatus >= 400) {
      return refusal(store.readStatus, store.readMessage)
    }

    switch (path) {
      case '/api/logs':
        return envelope({ lines: store.lines, more: store.more })
      case '/api/logs/summary':
        return envelope(store.summary)
      case '/api/logs/settings':
        return envelope(store.settings)
      case '/api/logs/export/size':
        return envelope(store.size)
      default:
        throw new Error(`unexpected GET ${path}`)
    }
  },
  PATCH: async (path: string, options?: Asked) => {
    sent.push({ method: 'PATCH', path, body: options?.body })

    if (store.down) {
      throw new Error(NOT_THERE)
    }

    return store.writeStatus < 400
      ? envelope(options?.body)
      : refusal(store.writeStatus, store.writeMessage)
  },
})

mock.module('@/repository/client/carina', {
  namedExports: { carinaClient: client, revalidatingCarinaClient: client },
})

const {
  getLogScreen,
  getLogSummary,
  keepLogsFor,
  measureLogExport,
  readLogLines,
} = await import('@/repository/logs')

const EVERYTHING = { levels: ['information', 'warning', 'error'] as const }

beforeEach(() => {
  sent.length = 0
  store.lines = [STARTED]
  store.more = false
  store.summary = { errors24h: 3, warnings24h: 5, driverReadable: true }
  store.settings = { retentionDays: null }
  store.size = {
    lines: '1234',
    bytes: 345678,
    compressed: false,
    tooLarge: false,
  }
  store.readStatus = 200
  store.readMessage = ''
  store.writeStatus = 200
  store.writeMessage = ''
  store.down = false
})

function linesAsked(): Sent[] {
  return sent.filter(({ path }) => path === '/api/logs')
}

test('the screen opens on the newest fifty lines and how long lines are kept', async () => {
  store.more = true
  store.settings = { retentionDays: 30 }

  const screen = await getLogScreen(EVERYTHING)

  assert.deepEqual(linesAsked(), [
    { method: 'GET', path: '/api/logs', query: { limit: 50 } },
  ])
  assert.equal(screen.page.more, true)
  assert.deepEqual(screen.settings, { retentionDays: 30 })
})

test('a line comes with its number, its moment, who wrote it and what it names', async () => {
  store.lines = [ENCODED, DESCRAMBLED, STARTED]

  const { page } = await getLogScreen(EVERYTHING)

  assert.deepEqual(page.lines, [
    {
      id: 81240,
      at: '2026-12-04T11:02:10.000Z',
      source: 'api',
      level: 'error',
      category: 'Example.Encoding.Runner',
      message: 'Encode job 7 failed.',
      exception: 'Example.Encoding.Failed: the encoder left with 1',
      subjects: [
        {
          kind: 'encodeJob',
          id: 'job-7',
          label: '見本の番組 1',
          recordingId: NEWS,
        },
        { kind: 'reservation', id: 'res-3', label: null, recordingId: null },
      ],
    },
    {
      id: 81232,
      at: '2026-12-04T10:20:31.402Z',
      source: 'driver',
      level: 'warning',
      category: 'Example.Driver.Descrambling',
      message: 'The card answered late.',
      exception: null,
      subjects: [],
    },
    {
      id: 81231,
      at: '2026-12-04T10:15:01.774Z',
      source: 'api',
      level: 'information',
      category: 'Example.Recordings.Starter',
      message: 'Recording 0123... started on tuner 1.',
      exception: null,
      subjects: [
        {
          kind: 'recording',
          id: NEWS,
          label: '見本の番組 1',
          recordingId: null,
        },
      ],
    },
  ])
})

test('retention the API spells as text is read as a number of days', async () => {
  store.settings = { retentionDays: '90' }

  assert.deepEqual((await getLogScreen(EVERYTHING)).settings, {
    retentionDays: 90,
  })
})

test('the narrowing is asked of the API, and every level asks for none', async () => {
  await getLogScreen({
    levels: ['warning', 'error'],
    source: 'driver',
    q: 'tuner',
    recording: { id: NEWS, label: '見本の番組 1' },
  })

  assert.deepEqual(linesAsked(), [
    {
      method: 'GET',
      path: '/api/logs',
      query: {
        limit: 50,
        level: ['warning', 'error'],
        source: 'driver',
        q: 'tuner',
        recording: NEWS,
      },
    },
  ])
})

test('a screen whose lines cannot be read fails with what the API said', async () => {
  store.readStatus = 500
  store.readMessage = 'The lines could not be read.'

  await assert.rejects(
    getLogScreen(EVERYTHING),
    /The lines could not be read\./,
  )
})

test('a screen the API said nothing about fails saying the logs were not read', async () => {
  store.readStatus = 503

  await assert.rejects(getLogScreen(EVERYTHING), /ログを読めませんでした/)
})

test('the lines under the last one shown are asked for fifty at a time', async () => {
  store.lines = [STARTED]
  store.more = true

  const read = await readLogLines(
    { levels: ['error'], source: 'api' },
    { before: 81232 },
  )

  assert.deepEqual(sent, [
    {
      method: 'GET',
      path: '/api/logs',
      query: { limit: 50, before: 81232, level: ['error'], source: 'api' },
    },
  ])
  assert.equal(read.state, 'ok')
  assert.deepEqual(
    read.state === 'ok' && read.lines.map(({ id }) => id),
    [81231],
  )
  assert.equal(read.state === 'ok' && read.more, true)
})

test('the lines written since the newest one known are asked for two hundred at a time', async () => {
  store.lines = [ENCODED]

  const read = await readLogLines(EVERYTHING, { after: 81232 })

  assert.deepEqual(sent, [
    { method: 'GET', path: '/api/logs', query: { limit: 200, after: 81232 } },
  ])
  assert.deepEqual(
    read.state === 'ok' && read.lines.map(({ id }) => id),
    [81240],
  )
})

test('lines asked for from nowhere are the first page again', async () => {
  await readLogLines(EVERYTHING, {})

  assert.deepEqual(sent, [
    { method: 'GET', path: '/api/logs', query: { limit: 50 } },
  ])
})

test('lines that cannot be read say so, and ones asked for signed out say that', async () => {
  store.readStatus = 500
  store.readMessage = 'The lines could not be read.'

  assert.deepEqual(await readLogLines(EVERYTHING, { before: 3 }), {
    state: 'unread',
    message: '続きを読めませんでした',
  })

  store.readStatus = 401

  assert.deepEqual(await readLogLines(EVERYTHING, { before: 3 }), {
    state: 'unauthenticated',
  })
})

test('lines the API could not be reached for say they were not read', async () => {
  store.down = true

  assert.deepEqual(await readLogLines(EVERYTHING, { after: 3 }), {
    state: 'unread',
    message: '続きを読めませんでした',
  })
})

test('the summary counts the errors and warnings of a day and says whether the driver is read', async () => {
  store.summary = { errors24h: '12', warnings24h: 5, driverReadable: false }

  assert.deepEqual(await getLogSummary(), {
    errors24h: 12,
    warnings24h: 5,
    driverReadable: false,
  })
  assert.deepEqual(sent, [
    { method: 'GET', path: '/api/logs/summary', query: undefined },
  ])
})

test('a summary that cannot be read fails rather than counting nothing', async () => {
  store.readStatus = 503

  await assert.rejects(getLogSummary(), /ログを読めませんでした/)
})

test('how long lines are kept is written as days, or as none for no limit', async () => {
  assert.deepEqual(await keepLogsFor(7), { state: 'ok' })
  assert.deepEqual(await keepLogsFor(null), { state: 'ok' })
  assert.deepEqual(sent, [
    { method: 'PATCH', path: '/api/logs/settings', body: { retentionDays: 7 } },
    {
      method: 'PATCH',
      path: '/api/logs/settings',
      body: { retentionDays: null },
    },
  ])
})

test('a retention the API refuses says it could not be changed', async () => {
  store.writeStatus = 400
  store.writeMessage = 'Lines are kept for 7, 30, 90, 180 or 365 days.'

  assert.deepEqual(await keepLogsFor(14), {
    state: 'rejected',
    message:
      '保存期間を変更できませんでした。時間をおいてからもう一度お試しください。',
  })
})

test('a retention written signed out says so', async () => {
  store.writeStatus = 401

  assert.deepEqual(await keepLogsFor(30), { state: 'unauthenticated' })
})

test('a retention that never reached the API says it could not be changed, and that it was not reached', async () => {
  store.down = true

  assert.deepEqual(await keepLogsFor(30), {
    state: 'rejected',
    message:
      '保存期間を変更できませんでした。時間をおいてからもう一度お試しください。',
    unreached: true,
  })
})

const HOUR_MS = 60 * 60 * 1000

function anHourAgo(from: unknown): boolean {
  const ago = Date.now() - Date.parse(String(from))

  return ago >= HOUR_MS && ago < HOUR_MS + 60_000
}

test('the last hour is asked of the API as the moment an hour ago', async () => {
  await getLogScreen({ ...EVERYTHING, period: { choice: 'hour' } })

  const [asked] = linesAsked()

  assert.equal(asked?.query?.to, undefined)
  assert.ok(anHourAgo(asked?.query?.from))
})

test('a period between two moments is asked of the API in Tokyo time', async () => {
  await readLogLines(
    {
      ...EVERYTHING,
      period: {
        choice: 'between',
        from: '2026-12-04T19:00',
        to: '2026-12-04T19:30',
      },
    },
    { before: 81231 },
  )

  assert.deepEqual(linesAsked()[0]?.query, {
    limit: 50,
    before: 81231,
    from: '2026-12-04T19:00:00.000+09:00',
    to: '2026-12-04T19:30:59.999+09:00',
  })
})

test('a recording narrows by its own times, whatever period the address still spells', async () => {
  await getLogScreen({
    ...EVERYTHING,
    period: { choice: 'hour' },
    recording: { id: NEWS, label: '見本の番組 1' },
  })

  assert.deepEqual(linesAsked()[0]?.query, { limit: 50, recording: NEWS })
})

test('the export is measured over the range its links ask for', async () => {
  const read = await measureLogExport({
    levels: ['error'],
    period: { choice: 'hour' },
  })
  const asked = sent.find(({ path }) => path === '/api/logs/export/size')

  assert.equal(asked?.query?.level?.toString(), 'error')
  assert.ok(anHourAgo(asked?.query?.from))
  assert.equal(read.state, 'read')

  if (read.state !== 'read') {
    return
  }

  const from = encodeURIComponent(String(asked?.query?.from))

  assert.deepEqual(read.size, {
    lines: 1234,
    bytes: 345678,
    compressed: false,
    tooLarge: false,
  })
  assert.equal(read.plainHref, `/api/logs/export?level=error&from=${from}`)
  assert.equal(
    read.redactedHref,
    `/api/logs/export?level=error&from=${from}&redact=true`,
  )
})

test('an export that cannot be measured says the lines could not be counted', async () => {
  store.readStatus = 500

  assert.deepEqual(await measureLogExport(EVERYTHING), {
    state: 'failed',
    message:
      '行数を数えられませんでした。時間をおいてからもう一度お試しください。',
  })

  store.readStatus = 200
  store.down = true

  assert.deepEqual(await measureLogExport(EVERYTHING), {
    state: 'failed',
    message:
      '行数を数えられませんでした。時間をおいてからもう一度お試しください。',
  })
})

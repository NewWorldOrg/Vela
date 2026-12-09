import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  EVERY_LEVEL,
  LEVEL_WORD,
  RETENTION_DAYS,
  SOURCE_WORD,
  errorsSaid,
  exportSizeSaid,
  levelsSaid,
  linkedSubjectOf,
  logAskedIn,
  logBookOf,
  logClock,
  logExportHref,
  logRangeOf,
  logMoment,
  logStamp,
  logsHref,
  PERIOD_CHOICES,
  PERIOD_WORD,
  narrowedCount,
  lastStoredLineOf,
  oldestLineOf,
  recordingLogsHref,
  retentionLabel,
  subjectHref,
  withHeldShown,
  withIdsCutShort,
  withLevel,
  withNewerLines,
  withOlderLines,
  type LogLevel,
  type LogLine,
  type LogSource,
  type LogSubject,
} from '@/lib/logs'

const NEWS = '0123456789abcdef0123456789abcdef'

const DRAMA = 'fedcba9876543210fedcba9876543210'

function lineNumbered(id: number): LogLine {
  return {
    id,
    at: '2026-12-04T10:20:31.402Z',
    source: 'api',
    level: 'information',
    category: 'Example.Recordings',
    message: `line ${id}`,
    exception: null,
    subjects: [],
  }
}

function lines(...ids: number[]): LogLine[] {
  return ids.map(lineNumbered)
}

function lineAt(id: number, at: string): LogLine {
  return { ...lineNumbered(id), at }
}

function secondsPastNoon(seconds: number): string {
  return `2026-12-04T12:00:${String(seconds).padStart(2, '0')}.000Z`
}

function said(id: number, seconds: number): LogLine {
  return lineAt(id, secondsPastNoon(seconds))
}

function idsOf(read: readonly LogLine[]): number[] {
  return read.map(({ id }) => id)
}

test('a level is said as INFO, WARN or ERROR, and Critical as ERROR', () => {
  const said: Record<LogLevel, string> = {
    information: 'INFO',
    warning: 'WARN',
    error: 'ERROR',
    critical: 'ERROR',
  }

  assert.deepEqual(LEVEL_WORD, said)
})

test('a service is said as API or driver', () => {
  const said: Record<LogSource, string> = { api: 'API', driver: 'driver' }

  assert.deepEqual(SOURCE_WORD, said)
})

test('the level menu says すべて when every level is chosen', () => {
  assert.equal(levelsSaid(EVERY_LEVEL), 'すべて')
  assert.equal(levelsSaid(['error', 'information', 'warning']), 'すべて')
})

test('the level menu says the chosen levels in their order', () => {
  assert.equal(levelsSaid(['error', 'warning']), 'WARN・ERROR')
  assert.equal(levelsSaid(['warning']), 'WARN')
  assert.equal(levelsSaid(['error', 'information']), 'INFO・ERROR')
})

test('choosing a level adds it in order, and leaving one takes it out', () => {
  assert.deepEqual(withLevel(['error'], 'information', true), [
    'information',
    'error',
  ])
  assert.deepEqual(withLevel(EVERY_LEVEL, 'information', false), [
    'warning',
    'error',
  ])
})

test('the last chosen level stays chosen', () => {
  assert.deepEqual(withLevel(['warning'], 'warning', false), ['warning'])
})

test('the retention is chosen from 7, 30, 90, 180 days, a year and no limit', () => {
  assert.deepEqual(RETENTION_DAYS, [7, 30, 90, 180, 365, null])
  assert.deepEqual(RETENTION_DAYS.map(retentionLabel), [
    '7 日',
    '30 日',
    '90 日',
    '180 日',
    '1 年',
    '無期限',
  ])
})

test('the entrance says the errors of the last 24 hours, and nothing at none', () => {
  assert.equal(errorsSaid(3), 'ERROR 3 件')
  assert.equal(errorsSaid(0), undefined)
})

test('a line is timed in Tokyo, to the second in the list', () => {
  assert.equal(logMoment('2026-12-04T10:20:31.402Z'), '12/04 19:20:31')
  assert.equal(logClock('2026-12-04T10:20:31.402Z'), '19:20:31')
  assert.equal(logMoment('2026-12-31T15:00:00.000Z'), '01/01 00:00:00')
})

test('an opened line is timed to the millisecond', () => {
  assert.equal(logStamp('2026-12-04T10:14:59.402Z'), '19:14:59.402')
  assert.equal(logStamp('2026-12-04T10:14:59.007Z'), '19:14:59.007')
})

test('a recording on a line opens that recording', () => {
  assert.equal(
    subjectHref({
      kind: 'recording',
      id: NEWS,
      label: '夜のニュース',
      recordingId: null,
    }),
    `/recordings/${NEWS}`,
  )
})

test('an encode job on a line opens the recording it encodes', () => {
  assert.equal(
    subjectHref({
      kind: 'encodeJob',
      id: 'job-4',
      label: '夜のニュース',
      recordingId: NEWS,
    }),
    `/recordings/${NEWS}`,
  )
})

test('an encode job that names no recording opens nothing', () => {
  assert.equal(
    subjectHref({
      kind: 'encodeJob',
      id: 'job-4',
      label: '夜のニュース',
      recordingId: null,
    }),
    undefined,
  )
})

test('a reservation on a line opens its row in the reservations', () => {
  assert.equal(
    subjectHref({
      kind: 'reservation',
      id: 'res-3',
      label: '旅の番組',
      recordingId: null,
    }),
    '/reservations?show=all#reservation-res-3',
  )
})

test('a recording whose programme is gone opens nothing', () => {
  assert.equal(
    subjectHref({
      kind: 'recording',
      id: NEWS,
      label: null,
      recordingId: null,
    }),
    undefined,
  )
})

test('the narrowing counts the levels and the service apart from everything', () => {
  assert.equal(narrowedCount({ levels: EVERY_LEVEL }), 0)
  assert.equal(narrowedCount({ levels: ['error'] }), 1)
  assert.equal(narrowedCount({ levels: ['error'], source: 'driver' }), 2)
  assert.equal(narrowedCount({ levels: EVERY_LEVEL, q: 'tuner' }), 0)
})

test('a line links the first recording that still has its programme', () => {
  const line = {
    id: 1,
    at: '2026-12-04T10:20:31.402Z',
    source: 'api' as const,
    level: 'error' as const,
    category: 'Example.Recordings',
    message: 'Recording stopped.',
    exception: null,
    subjects: [
      {
        kind: 'recording' as const,
        id: NEWS,
        label: null,
        recordingId: null,
      },
      {
        kind: 'recording' as const,
        id: DRAMA,
        label: '週末ドラマ 第5話',
        recordingId: null,
      },
    ],
  }

  assert.deepEqual(linkedSubjectOf(line), {
    kind: 'recording',
    label: '週末ドラマ 第5話',
    href: `/recordings/${DRAMA}`,
  })
  assert.equal(linkedSubjectOf({ ...line, subjects: [] }), undefined)
})

test('the logs of a recording are the logs narrowed to its number', () => {
  assert.equal(recordingLogsHref(NEWS), `/settings/logs?recording=${NEWS}`)
})

test('an address that narrows nothing asks for every level', () => {
  assert.deepEqual(logAskedIn({}), { levels: EVERY_LEVEL })
})

test('the address narrows by level, service, words and recording', () => {
  assert.deepEqual(
    logAskedIn({
      level: ['error', 'warning'],
      source: 'driver',
      q: ' tuner ',
      recording: NEWS,
    }),
    {
      levels: ['warning', 'error'],
      source: 'driver',
      q: 'tuner',
      recording: NEWS,
    },
  )
  assert.deepEqual(logAskedIn({ level: 'error' }), { levels: ['error'] })
})

test('what the address spells that the screen cannot ask for is left out', () => {
  assert.deepEqual(
    logAskedIn({
      level: ['critical', 'loud'],
      source: 'tuner',
      q: '   ',
      recording: 'rec-7',
    }),
    { levels: EVERY_LEVEL },
  )
  assert.deepEqual(logAskedIn({ source: ['api', 'driver'], q: ['a', 'b'] }), {
    levels: EVERY_LEVEL,
  })
})

test('the address of the screen spells only what is narrowed', () => {
  assert.equal(logsHref({ levels: EVERY_LEVEL }), '/settings/logs')
  assert.equal(
    logsHref({
      levels: ['warning', 'error'],
      source: 'driver',
      q: 'no signal',
      recording: { id: NEWS, label: '夜のニュース' },
    }),
    `/settings/logs?level=warning&level=error&source=driver&q=no+signal&recording=${NEWS}`,
  )
})

test('the address the screen spells is read back as the same narrowing', () => {
  const href = logsHref({
    levels: ['information', 'error'],
    source: 'api',
    q: 'a&b=c',
    recording: { id: NEWS, label: '夜のニュース' },
  })
  const asked = new URL(href, 'http://vela.invalid').searchParams

  assert.deepEqual(
    logAskedIn({
      level: asked.getAll('level'),
      source: asked.get('source') ?? undefined,
      q: asked.get('q') ?? undefined,
      recording: asked.get('recording') ?? undefined,
    }),
    {
      levels: ['information', 'error'],
      source: 'api',
      q: 'a&b=c',
      recording: NEWS,
    },
  )
})

test('the export is asked for with the narrowing the screen shows', () => {
  assert.equal(
    logExportHref({ levels: EVERY_LEVEL }, {}, false),
    '/api/logs/export',
  )
  assert.equal(
    logExportHref(
      {
        levels: ['error'],
        source: 'api',
        q: 'refused',
        recording: { id: NEWS, label: '夜のニュース' },
      },
      {},
      false,
    ),
    `/api/logs/export?level=error&source=api&q=refused&recording=${NEWS}`,
  )
})

test('the first page is shown as it was read, with nothing held back', () => {
  const book = logBookOf({ lines: lines(9, 8, 7), more: true })

  assert.deepEqual(idsOf(book.lines), [9, 8, 7])
  assert.deepEqual(book.held, [])
  assert.equal(book.more, true)
  assert.equal(lastStoredLineOf(book), 9)
  assert.equal(oldestLineOf(book), 7)
})

test('a book with no line has no line stored last and no oldest line', () => {
  const book = logBookOf({ lines: [], more: false })

  assert.equal(lastStoredLineOf(book), undefined)
  assert.equal(oldestLineOf(book), undefined)
})

test('older lines go under the ones shown, and say whether more follow', () => {
  const book = withOlderLines(logBookOf({ lines: lines(9, 8), more: true }), {
    lines: lines(7, 6),
    more: false,
  })

  assert.deepEqual(idsOf(book.lines), [9, 8, 7, 6])
  assert.equal(book.more, false)
})

test('an older page that repeats a line already shown adds it once', () => {
  const book = withOlderLines(logBookOf({ lines: lines(9, 8), more: true }), {
    lines: lines(8, 7),
    more: true,
  })

  assert.deepEqual(idsOf(book.lines), [9, 8, 7])
})

test('newer lines go on top while the top of the list is in view', () => {
  const book = withNewerLines(
    logBookOf({ lines: lines(9, 8), more: true }),
    { lines: lines(11, 10), more: false },
    true,
  )

  assert.deepEqual(idsOf(book.lines), [11, 10, 9, 8])
  assert.deepEqual(book.held, [])
  assert.equal(book.more, true)
})

test('newer lines are held back while the list is away from its top', () => {
  const away = withNewerLines(
    logBookOf({ lines: lines(9, 8), more: false }),
    { lines: lines(11, 10), more: false },
    false,
  )

  assert.deepEqual(idsOf(away.lines), [9, 8])
  assert.deepEqual(idsOf(away.held), [11, 10])
  assert.equal(lastStoredLineOf(away), 11)

  const later = withNewerLines(away, { lines: lines(12), more: false }, false)

  assert.deepEqual(idsOf(later.held), [12, 11, 10])
  assert.deepEqual(idsOf(later.lines), [9, 8])
})

test('the lines held back go on top once they are shown', () => {
  const away = withNewerLines(
    logBookOf({ lines: lines(9, 8), more: false }),
    { lines: lines(11, 10), more: false },
    false,
  )
  const shown = withHeldShown(away)

  assert.deepEqual(idsOf(shown.lines), [11, 10, 9, 8])
  assert.deepEqual(shown.held, [])
})

test('lines that arrive at the top take the ones held back with them', () => {
  const away = withNewerLines(
    logBookOf({ lines: lines(9), more: false }),
    { lines: lines(10), more: false },
    false,
  )
  const back = withNewerLines(away, { lines: lines(11), more: false }, true)

  assert.deepEqual(idsOf(back.lines), [11, 10, 9])
  assert.deepEqual(back.held, [])
})

test('a newer page that repeats a line already known adds it once', () => {
  const book = withNewerLines(
    logBookOf({ lines: lines(9, 8), more: false }),
    { lines: lines(10, 9), more: false },
    true,
  )

  assert.deepEqual(idsOf(book.lines), [10, 9, 8])
})

test('a book that held nothing takes the first lines that arrive as its first page', () => {
  const book = withNewerLines(
    logBookOf({ lines: [], more: false }),
    { lines: lines(3, 2), more: true },
    false,
  )

  assert.deepEqual(idsOf(book.lines), [3, 2])
  assert.deepEqual(book.held, [])
  assert.equal(book.more, true)
})

test('a book stays the same book when nothing new arrived', () => {
  const book = logBookOf({ lines: lines(9, 8), more: false })

  assert.equal(withNewerLines(book, { lines: [], more: false }, true), book)
  assert.equal(withHeldShown(book), book)
})

test('a line that arrives goes into its place by the time it was written while the top is in view', () => {
  const book = withNewerLines(
    logBookOf({ lines: [said(9, 50), said(8, 30)], more: true }),
    { lines: [said(10, 40)], more: false },
    true,
  )

  assert.deepEqual(idsOf(book.lines), [9, 10, 8])
  assert.deepEqual(book.held, [])
  assert.equal(lastStoredLineOf(book), 10)
})

test('lines that arrive written at the same moment as one shown go by their ids', () => {
  const book = withNewerLines(
    logBookOf({ lines: [said(8, 50), said(7, 45)], more: false }),
    { lines: [said(9, 50), said(10, 45)], more: false },
    true,
  )

  assert.deepEqual(idsOf(book.lines), [9, 8, 10, 7])
})

test('the lines held back go into their places by time once they are shown, and are counted until then', () => {
  const away = withNewerLines(
    logBookOf({ lines: [said(9, 50), said(8, 30)], more: true }),
    { lines: [said(11, 55), said(10, 40)], more: false },
    false,
  )

  assert.deepEqual(idsOf(away.lines), [9, 8])
  assert.equal(away.held.length, 2)
  assert.deepEqual(idsOf(withHeldShown(away).lines), [11, 9, 10, 8])
})

test('lines that arrive at the top put the ones held back into their places with them', () => {
  const away = withNewerLines(
    logBookOf({ lines: [said(9, 50), said(8, 30)], more: false }),
    { lines: [said(10, 40)], more: false },
    false,
  )
  const back = withNewerLines(
    away,
    { lines: [said(11, 35)], more: false },
    true,
  )

  assert.deepEqual(idsOf(back.lines), [9, 10, 11, 8])
  assert.deepEqual(back.held, [])
})

test('a line that arrives older than every line shown waits for the older pages while more are left', () => {
  const book = withNewerLines(
    logBookOf({ lines: [said(9, 50), said(8, 30)], more: true }),
    { lines: [said(10, 10)], more: false },
    true,
  )

  assert.deepEqual(idsOf(book.lines), [9, 8])
  assert.deepEqual(book.held, [])
  assert.equal(lastStoredLineOf(book), 10)
  assert.equal(oldestLineOf(book), 8)

  const paged = withOlderLines(book, {
    lines: [said(7, 20), said(10, 10)],
    more: false,
  })

  assert.deepEqual(idsOf(paged.lines), [9, 8, 7, 10])
})

test('a line that arrives older than every line shown goes under them once nothing older is left', () => {
  const book = withNewerLines(
    logBookOf({ lines: [said(9, 50), said(8, 30)], more: false }),
    { lines: [said(10, 10)], more: false },
    true,
  )

  assert.deepEqual(idsOf(book.lines), [9, 8, 10])
})

test('an older page keeps a line stored after the oldest one shown', () => {
  const book = withOlderLines(
    logBookOf({ lines: [said(9, 50), said(8, 30)], more: true }),
    { lines: [said(12, 20), said(7, 10)], more: false },
  )

  assert.deepEqual(idsOf(book.lines), [9, 8, 12, 7])
  assert.equal(lastStoredLineOf(book), 12)
})

test('lines are put in place by the fraction of a second past the millisecond', () => {
  const book = withNewerLines(
    logBookOf({
      lines: [lineAt(4, '2026-12-04T12:00:00.4021234Z')],
      more: false,
    }),
    {
      lines: [
        lineAt(6, '2026-12-04T12:00:00.4021Z'),
        lineAt(5, '2026-12-04T12:00:00.4021235Z'),
      ],
      more: false,
    },
    true,
  )

  assert.deepEqual(idsOf(book.lines), [5, 4, 6])
})

test('a subject of a kind this build does not know opens nothing', () => {
  assert.equal(
    subjectHref({
      kind: 'ruleSet' as LogSubject['kind'],
      id: 'rule-1',
      label: '見本のルール',
      recordingId: null,
    }),
    undefined,
  )
})

test('a folded line shows the first eight characters of a long id and keeps the words after it', () => {
  assert.equal(
    withIdsCutShort(
      'Recording 00000000000000000000000000000a03 ended Complete against a file of 12 byte(s).',
    ),
    'Recording 00000000… ended Complete against a file of 12 byte(s).',
  )
  assert.equal(
    withIdsCutShort(
      'The artefact job 00000000-0000-0000-0000-000000000b03 made of recording 00000000000000000000000000000a03 is left out.',
    ),
    'The artefact job 00000000… made of recording 00000000… is left out.',
  )
})

test('a line without a long id is shown as it was written', () => {
  const said = 'Opened adapter6 frontend0 for terrestrial after 412 ms.'

  assert.equal(withIdsCutShort(said), said)
})

test('the period is chosen from the last hour, day and week, or between two moments', () => {
  assert.deepEqual(
    PERIOD_CHOICES.map((choice) => PERIOD_WORD[choice]),
    ['直近 1 時間', '直近 24 時間', '直近 7 日', '日時を指定'],
  )
})

test('the address narrows by a period and reads it back', () => {
  const filter = {
    levels: EVERY_LEVEL,
    period: {
      choice: 'between' as const,
      from: '2026-12-04T19:00',
      to: '2026-12-04T19:30',
    },
  }
  const spelled = logsHref(filter)

  assert.equal(
    spelled,
    '/settings/logs?period=between&from=2026-12-04T19%3A00&to=2026-12-04T19%3A30',
  )
  assert.deepEqual(
    logAskedIn(Object.fromEntries(new URL(spelled, 'http://x').searchParams)),
    filter,
  )
})

test('a period spelled with moments it does not take keeps only the choice', () => {
  assert.deepEqual(logAskedIn({ period: 'hour', from: '2026-12-04T19:00' }), {
    levels: EVERY_LEVEL,
    period: { choice: 'hour' },
  })
  assert.deepEqual(
    logAskedIn({
      period: 'between',
      from: 'yesterday',
      to: '2026-12-04T19:30',
    }),
    {
      levels: EVERY_LEVEL,
      period: { choice: 'between', to: '2026-12-04T19:30' },
    },
  )
  assert.deepEqual(logAskedIn({ period: 'month' }), { levels: EVERY_LEVEL })
})

test('a period counts as one narrowing', () => {
  assert.equal(
    narrowedCount({ levels: EVERY_LEVEL, period: { choice: 'day' } }),
    1,
  )
})

test('the export says its lines and size in KB below a megabyte and in MB above', () => {
  const size = { compressed: false, tooLarge: false }

  assert.equal(
    exportSizeSaid({ ...size, lines: 1234, bytes: 345_678 }),
    '1,234 行・346 KB',
  )
  assert.equal(exportSizeSaid({ ...size, lines: 3, bytes: 120 }), '3 行・1 KB')
  assert.equal(
    exportSizeSaid({
      ...size,
      lines: 48_210,
      bytes: 43_871_204,
      compressed: true,
    }),
    '48,210 行・43.9 MB・gzip',
  )
})

test('a period of the last hour, day or week starts that long before now and runs to now', () => {
  const now = new Date('2026-12-04T10:30:00.000Z')

  assert.deepEqual(logRangeOf({ choice: 'hour' }, now), {
    from: '2026-12-04T09:30:00.000Z',
  })
  assert.deepEqual(logRangeOf({ choice: 'day' }, now), {
    from: '2026-12-03T10:30:00.000Z',
  })
  assert.deepEqual(logRangeOf({ choice: 'week' }, now), {
    from: '2026-11-27T10:30:00.000Z',
  })
  assert.deepEqual(logRangeOf(undefined, now), {})
})

test('a period between two moments is read in Tokyo, to the end of its last minute', () => {
  const now = new Date('2026-12-04T10:30:00.000Z')

  assert.deepEqual(
    logRangeOf(
      { choice: 'between', from: '2026-12-04T19:00', to: '2026-12-04T19:30' },
      now,
    ),
    {
      from: '2026-12-04T19:00:00.000+09:00',
      to: '2026-12-04T19:30:59.999+09:00',
    },
  )
  assert.deepEqual(
    logRangeOf({ choice: 'between', to: '2026-12-04T19:30' }, now),
    {
      to: '2026-12-04T19:30:59.999+09:00',
    },
  )
})

test('the export is asked for over a fixed range, and hidden when asked to hide', () => {
  const filter = {
    levels: ['warning', 'error'] as const,
    period: { choice: 'hour' as const },
    source: 'driver' as const,
    q: 'tuner',
  }
  const range = { from: '2026-12-04T09:30:00.000Z' }

  assert.equal(
    logExportHref(filter, range, false),
    '/api/logs/export?level=warning&level=error&source=driver&q=tuner&from=2026-12-04T09%3A30%3A00.000Z',
  )
  assert.equal(
    logExportHref(filter, range, true),
    '/api/logs/export?level=warning&level=error&source=driver&q=tuner&from=2026-12-04T09%3A30%3A00.000Z&redact=true',
  )
})

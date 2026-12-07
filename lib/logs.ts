import type { Route } from 'next'

import { DISPLAY_ZONE } from '@/lib/format'
import { wordFor } from '@/lib/not-yet-in-this-build'
import { isRecordingId } from '@/lib/recordings'
import { reservationHref } from '@/lib/reservations'
import type {
  LevelChoice,
  LogFilter,
  LogFrom,
  LogLevel,
  LogLine,
  LogPage,
  LogPageRead,
  LogRecording,
  LogSettings,
  LogSettingsWrite,
  LogSource,
  LogSubject,
  LogSubjectKind,
  LogSummary,
} from '@/repository/logs'

export type {
  LevelChoice,
  LogFilter,
  LogFrom,
  LogLevel,
  LogLine,
  LogPage,
  LogPageRead,
  LogRecording,
  LogSettings,
  LogSettingsWrite,
  LogSource,
  LogSubject,
  LogSubjectKind,
  LogSummary,
}

export interface LogAsked {
  levels: readonly LevelChoice[]
  source?: LogSource
  q?: string
  recording?: string
}

export interface LogBook {
  lines: LogLine[]
  held: LogLine[]
  more: boolean
}

export type LogReading =
  | { state: 'idle' }
  | { state: 'reading' }
  | { state: 'failed'; message: string }

export const EVERY_LEVEL: readonly LevelChoice[] = [
  'information',
  'warning',
  'error',
]

export const LEVEL_WORD: Record<LogLevel, string> = {
  information: 'INFO',
  warning: 'WARN',
  error: 'ERROR',
  critical: 'ERROR',
}

export const SOURCE_WORD: Record<LogSource, string> = {
  api: 'API',
  driver: 'driver',
}

export const SUBJECT_WORD: Record<LogSubjectKind, string> = {
  recording: '録画',
  encodeJob: 'エンコード',
  reservation: '予約',
}

export const SOURCES: readonly LogSource[] = ['api', 'driver']

export const RETENTION_DAYS: readonly (number | null)[] = [
  7,
  30,
  90,
  180,
  365,
  null,
]

const EVERY = 'すべて'

export const LOG_LINES_UNREAD = '続きを読めませんでした'

export function levelsSaid(levels: readonly LevelChoice[]): string {
  const chosen = EVERY_LEVEL.filter((level) => levels.includes(level))

  return chosen.length === EVERY_LEVEL.length
    ? EVERY
    : chosen.map((level) => wordFor(LEVEL_WORD, level)).join('・')
}

export function withLevel(
  levels: readonly LevelChoice[],
  level: LevelChoice,
  chosen: boolean,
): LevelChoice[] {
  const next = EVERY_LEVEL.filter((one) =>
    one === level ? chosen : levels.includes(one),
  )

  return next.length === 0 ? [...levels] : next
}

export function retentionLabel(days: number | null): string {
  if (days === null) {
    return '無期限'
  }

  return days === 365 ? '1 年' : `${days} 日`
}

export function errorsSaid(errors24h: number): string | undefined {
  return errors24h > 0 ? `ERROR ${errors24h} 件` : undefined
}

export function narrowedCount(filter: LogFilter): number {
  const levels = levelsSaid(filter.levels) === EVERY ? 0 : 1

  return levels + (filter.source ? 1 : 0)
}

const STAMP = new Intl.DateTimeFormat('en-US', {
  timeZone: DISPLAY_ZONE,
  hourCycle: 'h23',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  fractionalSecondDigits: 3,
})

function partsOf(at: string) {
  const parts = STAMP.formatToParts(new Date(at))
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ''

  return {
    day: `${read('month')}/${read('day')}`,
    clock: `${read('hour')}:${read('minute')}:${read('second')}`,
    millis: read('fractionalSecond'),
  }
}

export function logMoment(at: string): string {
  const { day, clock } = partsOf(at)

  return `${day} ${clock}`
}

export function logClock(at: string): string {
  return partsOf(at).clock
}

export function logStamp(at: string): string {
  const { clock, millis } = partsOf(at)

  return `${clock}.${millis}`
}

export function subjectHref(subject: LogSubject): Route | undefined {
  if (subject.label === null) {
    return undefined
  }

  switch (subject.kind) {
    case 'recording':
      return `/recordings/${subject.id}` as Route
    case 'reservation':
      return reservationHref(subject.id) as Route
    case 'encodeJob':
      return subject.recordingId === null
        ? undefined
        : (`/recordings/${subject.recordingId}` as Route)
    default:
      return undefined
  }
}

const LOGS = '/settings/logs'

const LOG_EXPORT = '/api/logs/export'

function only(asked: string | string[] | undefined): string | undefined {
  return typeof asked === 'string' ? asked : undefined
}

export function logAskedIn(
  asked: Record<string, string | string[] | undefined>,
): LogAsked {
  const spelled = [asked.level ?? []].flat()
  const levels = EVERY_LEVEL.filter((level) => spelled.includes(level))
  const source = SOURCES.find((one) => one === only(asked.source))
  const q = only(asked.q)?.trim()
  const recording = only(asked.recording)

  return {
    levels: levels.length === 0 ? EVERY_LEVEL : levels,
    ...(source ? { source } : {}),
    ...(q ? { q } : {}),
    ...(recording && isRecordingId(recording) ? { recording } : {}),
  }
}

function narrowingOf(filter: LogFilter): string {
  const asked = new URLSearchParams()

  if (levelsSaid(filter.levels) !== EVERY) {
    EVERY_LEVEL.filter((level) => filter.levels.includes(level)).forEach(
      (level) => asked.append('level', level),
    )
  }

  if (filter.source) {
    asked.set('source', filter.source)
  }

  if (filter.q) {
    asked.set('q', filter.q)
  }

  if (filter.recording) {
    asked.set('recording', filter.recording.id)
  }

  const spelled = asked.toString()

  return spelled === '' ? '' : `?${spelled}`
}

export function logsHref(filter: LogFilter): Route {
  return `${LOGS}${narrowingOf(filter)}` as Route
}

export function logExportHref(filter: LogFilter): string {
  return `${LOG_EXPORT}${narrowingOf(filter)}`
}

export function recordingLogsHref(id: string): Route {
  return `${LOGS}?recording=${encodeURIComponent(id)}` as Route
}

export function logBookOf(page: LogPage): LogBook {
  return { lines: page.lines, held: [], more: page.more }
}

export function newestLineOf(book: LogBook): number | undefined {
  return (book.held[0] ?? book.lines[0])?.id
}

export function oldestLineOf(book: LogBook): number | undefined {
  return book.lines.at(-1)?.id
}

export function withOlderLines(book: LogBook, page: LogPage): LogBook {
  const oldest = oldestLineOf(book)
  const older = page.lines.filter(
    (line) => oldest === undefined || line.id < oldest,
  )

  return { ...book, lines: [...book.lines, ...older], more: page.more }
}

export function withHeldShown(book: LogBook): LogBook {
  return book.held.length === 0
    ? book
    : { ...book, lines: [...book.held, ...book.lines], held: [] }
}

export function withNewerLines(
  book: LogBook,
  page: LogPage,
  atTop: boolean,
): LogBook {
  const newest = newestLineOf(book)

  if (newest === undefined) {
    return page.lines.length === 0 ? book : logBookOf(page)
  }

  const newer = page.lines.filter((line) => line.id > newest)

  if (newer.length === 0) {
    return atTop ? withHeldShown(book) : book
  }

  const held = { ...book, held: [...newer, ...book.held] }

  return atTop ? withHeldShown(held) : held
}

const LONG_ID =
  /\b(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/g

export function withIdsCutShort(message: string): string {
  return message.replace(LONG_ID, (id) => `${id.slice(0, 8)}…`)
}

export function linkedSubjectOf(
  line: LogLine,
): { kind: LogSubjectKind; label: string; href: Route } | undefined {
  for (const subject of line.subjects) {
    const href = subjectHref(subject)

    if (href && subject.label !== null) {
      return { kind: subject.kind, label: subject.label, href }
    }
  }

  return undefined
}

export function levelTone(level: LogLevel): 'info' | 'warn' | 'err' {
  if (level === 'information') {
    return 'info'
  }

  return level === 'warning' ? 'warn' : 'err'
}

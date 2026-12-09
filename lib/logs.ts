import type { Route } from 'next'

import { DISPLAY_ZONE } from '@/lib/format'
import { wordFor } from '@/lib/not-yet-in-this-build'
import { isRecordingId } from '@/lib/recordings'
import { reservationHref } from '@/lib/reservations'
import type {
  LevelChoice,
  LogExportSize,
  LogFilter,
  LogFrom,
  LogLevel,
  LogLine,
  LogPage,
  LogPageRead,
  LogPeriod,
  LogPeriodChoice,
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
  LogExportSize,
  LogFilter,
  LogFrom,
  LogLevel,
  LogLine,
  LogPage,
  LogPageRead,
  LogPeriod,
  LogPeriodChoice,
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
  period?: LogPeriod
  source?: LogSource
  q?: string
  recording?: string
}

export interface LogBook {
  lines: LogLine[]
  held: LogLine[]
  more: boolean
  lastStored: number | undefined
}

export type LogExportReading =
  | { state: 'reading' }
  | {
      state: 'read'
      size: LogExportSize
      plainHref: string
      redactedHref: string
    }
  | { state: 'failed'; message: string }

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

export const PERIOD_CHOICES: readonly LogPeriodChoice[] = [
  'hour',
  'day',
  'week',
  'between',
]

export const PERIOD_WORD: Record<LogPeriodChoice, string> = {
  hour: '直近 1 時間',
  day: '直近 24 時間',
  week: '直近 7 日',
  between: '日時を指定',
}

const MINUTE_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

export function isMinuteStamp(value: string): boolean {
  return MINUTE_STAMP.test(value)
}

const BYTES_IN_A_KB = 1_000

const BYTES_IN_AN_MB = 1_000_000

const COUNT = new Intl.NumberFormat('ja-JP')

export function exportSizeSaid(size: LogExportSize): string {
  const bytes =
    size.bytes < BYTES_IN_AN_MB
      ? `${Math.max(1, Math.round(size.bytes / BYTES_IN_A_KB))} KB`
      : `${(size.bytes / BYTES_IN_AN_MB).toFixed(1)} MB`
  const parts = [`${COUNT.format(size.lines)} 行`, bytes]

  return (size.compressed ? [...parts, 'gzip'] : parts).join('・')
}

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

  return levels + (filter.period ? 1 : 0) + (filter.source ? 1 : 0)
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

function periodAskedIn(
  asked: Record<string, string | string[] | undefined>,
): LogPeriod | undefined {
  const choice = PERIOD_CHOICES.find((one) => one === only(asked.period))

  if (choice !== 'between') {
    return choice ? { choice } : undefined
  }

  const from = only(asked.from)
  const to = only(asked.to)

  return {
    choice,
    ...(from && isMinuteStamp(from) ? { from } : {}),
    ...(to && isMinuteStamp(to) ? { to } : {}),
  }
}

export function logAskedIn(
  asked: Record<string, string | string[] | undefined>,
): LogAsked {
  const spelled = [asked.level ?? []].flat()
  const levels = EVERY_LEVEL.filter((level) => spelled.includes(level))
  const source = SOURCES.find((one) => one === only(asked.source))
  const q = only(asked.q)?.trim()
  const recording = only(asked.recording)
  const period = periodAskedIn(asked)

  return {
    levels: levels.length === 0 ? EVERY_LEVEL : levels,
    ...(period ? { period } : {}),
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

  if (filter.period) {
    asked.set('period', filter.period.choice)
  }

  if (filter.period?.from) {
    asked.set('from', filter.period.from)
  }

  if (filter.period?.to) {
    asked.set('to', filter.period.to)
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

export interface LogRange {
  from?: string
  to?: string
}

const SPAN_MS: Record<Exclude<LogPeriodChoice, 'between'>, number> = {
  hour: 60 * 60 * 1000,
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
}

const TOKYO_OFFSET = '+09:00'

export function logRangeOf(period: LogPeriod | undefined, now: Date): LogRange {
  if (!period) {
    return {}
  }

  if (period.choice !== 'between') {
    return {
      from: new Date(now.getTime() - SPAN_MS[period.choice]).toISOString(),
    }
  }

  return {
    ...(period.from ? { from: `${period.from}:00.000${TOKYO_OFFSET}` } : {}),
    ...(period.to ? { to: `${period.to}:59.999${TOKYO_OFFSET}` } : {}),
  }
}

export function logRangeFor(filter: LogFilter, now: Date): LogRange {
  return logRangeOf(filter.recording ? undefined : filter.period, now)
}

export function logExportHref(
  filter: LogFilter,
  range: LogRange,
  redact: boolean,
): string {
  const asked = new URLSearchParams(
    narrowingOf({ ...filter, period: undefined }).slice(1),
  )

  if (range.from) {
    asked.set('from', range.from)
  }

  if (range.to) {
    asked.set('to', range.to)
  }

  if (redact) {
    asked.set('redact', 'true')
  }

  const spelled = asked.toString()

  return spelled === '' ? LOG_EXPORT : `${LOG_EXPORT}?${spelled}`
}

export function recordingLogsHref(id: string): Route {
  return `${LOGS}?recording=${encodeURIComponent(id)}` as Route
}

function lastStoredIn(
  lines: readonly LogLine[],
  known: number | undefined,
): number | undefined {
  return lines.reduce<number | undefined>(
    (last, line) => (last === undefined || line.id > last ? line.id : last),
    known,
  )
}

function instantOf(at: string): [number, number] {
  const fraction = /\.(\d+)/.exec(at)?.[1] ?? ''

  return [Date.parse(at), Number(fraction.slice(3, 9).padEnd(6, '0'))]
}

function newestFirst(one: LogLine, other: LogLine): number {
  const [oneMs, oneRest] = instantOf(one.at)
  const [otherMs, otherRest] = instantOf(other.at)

  return otherMs - oneMs || otherRest - oneRest || other.id - one.id
}

function inTheirPlaces(
  lines: readonly LogLine[],
  arrived: readonly LogLine[],
): LogLine[] {
  return [...lines, ...arrived].sort(newestFirst)
}

function placeable(book: LogBook, arrived: readonly LogLine[]): LogLine[] {
  const oldest = book.lines.at(-1)

  return !book.more || oldest === undefined
    ? [...arrived]
    : arrived.filter((line) => newestFirst(line, oldest) < 0)
}

export function logBookOf(page: LogPage): LogBook {
  return {
    lines: page.lines,
    held: [],
    more: page.more,
    lastStored: lastStoredIn(page.lines, undefined),
  }
}

export function lastStoredLineOf(book: LogBook): number | undefined {
  return book.lastStored
}

export function oldestLineOf(book: LogBook): number | undefined {
  return book.lines.at(-1)?.id
}

export function withOlderLines(book: LogBook, page: LogPage): LogBook {
  const known = new Set([...book.lines, ...book.held].map((line) => line.id))
  const older = page.lines.filter((line) => !known.has(line.id))

  return {
    ...book,
    lines: [...book.lines, ...older],
    more: page.more,
    lastStored: lastStoredIn(page.lines, book.lastStored),
  }
}

export function withHeldShown(book: LogBook): LogBook {
  return book.held.length === 0
    ? book
    : { ...book, lines: inTheirPlaces(book.lines, book.held), held: [] }
}

export function withNewerLines(
  book: LogBook,
  page: LogPage,
  atTop: boolean,
): LogBook {
  const last = book.lastStored

  if (last === undefined) {
    return page.lines.length === 0 ? book : logBookOf(page)
  }

  const arrived = page.lines.filter((line) => line.id > last)

  if (arrived.length === 0) {
    return atTop ? withHeldShown(book) : book
  }

  const held = {
    ...book,
    held: inTheirPlaces(book.held, placeable(book, arrived)),
    lastStored: lastStoredIn(arrived, last),
  }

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

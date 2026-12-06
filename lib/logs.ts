import type { Route } from 'next'

import { DISPLAY_ZONE } from '@/lib/format'
import { reservationHref } from '@/lib/reservations'

export type LogSource = 'Api' | 'Driver'

export type LogLevel = 'Information' | 'Warning' | 'Error' | 'Critical'

export type LevelChoice = 'Information' | 'Warning' | 'Error'

export type LogSubjectKind = 'recording' | 'encodeJob' | 'reservation'

export interface LogSubject {
  kind: LogSubjectKind
  id: string
  label: string | null
}

export interface LogLine {
  id: number
  at: string
  source: LogSource
  level: LogLevel
  category: string
  message: string
  exception: string | null
  subjects: LogSubject[] | null
}

export interface LogPage {
  lines: LogLine[]
  more: boolean
}

export interface LogSummary {
  errors24h: number
  warnings24h: number
  driverReadable: boolean
}

export interface LogSettings {
  retentionDays: number | null
}

export interface LogRecording {
  id: string
  label: string
}

export interface LogFilter {
  levels: readonly LevelChoice[]
  source?: LogSource
  q?: string
  recording?: LogRecording
}

export type LogReading =
  | { state: 'idle' }
  | { state: 'reading' }
  | { state: 'failed'; message: string }

export const EVERY_LEVEL: readonly LevelChoice[] = [
  'Information',
  'Warning',
  'Error',
]

export const LEVEL_WORD: Record<LogLevel, string> = {
  Information: 'INFO',
  Warning: 'WARN',
  Error: 'ERROR',
  Critical: 'ERROR',
}

export const SOURCE_WORD: Record<LogSource, string> = {
  Api: 'API',
  Driver: 'driver',
}

export const SUBJECT_WORD: Record<LogSubjectKind, string> = {
  recording: '録画',
  encodeJob: 'エンコード',
  reservation: '予約',
}

export const SOURCES: readonly LogSource[] = ['Api', 'Driver']

export const RETENTION_DAYS: readonly (number | null)[] = [
  7,
  30,
  90,
  180,
  365,
  null,
]

const EVERY = 'すべて'

export function levelsSaid(levels: readonly LevelChoice[]): string {
  const chosen = EVERY_LEVEL.filter((level) => levels.includes(level))

  return chosen.length === EVERY_LEVEL.length
    ? EVERY
    : chosen.map((level) => LEVEL_WORD[level]).join('・')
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
      return undefined
  }
}

export function recordingLogsHref(id: string): Route {
  return `/settings/logs?recording=${encodeURIComponent(id)}` as Route
}

export function linkedSubjectOf(
  line: LogLine,
): { kind: LogSubjectKind; label: string; href: Route } | undefined {
  for (const subject of line.subjects ?? []) {
    const href = subjectHref(subject)

    if (href && subject.label !== null) {
      return { kind: subject.kind, label: subject.label, href }
    }
  }

  return undefined
}

export function levelTone(level: LogLevel): 'info' | 'warn' | 'err' {
  if (level === 'Information') {
    return 'info'
  }

  return level === 'Warning' ? 'warn' : 'err'
}

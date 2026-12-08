import { cache } from 'react'
import { unstable_rethrow } from 'next/navigation'

import { EVERY_LEVEL, LOG_LINES_UNREAD } from '@/lib/logs'
import { couldNot } from '@/lib/try-again'
import { carinaClient } from '@/repository/client/carina'
import type { components } from '@/repository/client/schema'
import { toInt } from '@/repository/programmes'
import { whatItSaid } from '@/repository/said'

type LineResponder = components['schemas']['LogLineResponder']
type LineListResponder = components['schemas']['LogLineListResponder']
type SubjectResponder = components['schemas']['LogSubjectResponder']
type SettingsResponder = components['schemas']['LogSettingsResponder']
type SummaryResponder = components['schemas']['LogSummaryResponder']

export type LogSource = components['schemas']['LogSource']

export type LogLevel = components['schemas']['LogLevel']

export type LevelChoice = components['schemas']['LogLevelChoice']

export type LogSubjectKind = components['schemas']['LogSubjectKind']

export interface LogSubject {
  kind: LogSubjectKind
  id: string
  label: string | null
  recordingId: string | null
}

export interface LogLine {
  id: number
  at: string
  source: LogSource
  level: LogLevel
  category: string
  message: string
  exception: string | null
  subjects: LogSubject[]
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

export type LogPeriodChoice = 'hour' | 'day' | 'week' | 'between'

export interface LogPeriod {
  choice: LogPeriodChoice
  from?: string
  to?: string
}

export interface LogFilter {
  levels: readonly LevelChoice[]
  period?: LogPeriod
  source?: LogSource
  q?: string
  recording?: LogRecording
}

export interface LogExportSize {
  lines: number
  bytes: number
  compressed: boolean
  tooLarge: boolean
}

export interface LogFrom {
  before?: number
  after?: number
}

export interface LogScreen {
  page: LogPage
  settings: LogSettings
}

export type LogPageRead =
  | ({ state: 'ok' } & LogPage)
  | { state: 'unauthenticated' }
  | { state: 'unread'; message: string }

export type LogSettingsWrite =
  | { state: 'ok' }
  | { state: 'unauthenticated' }
  | { state: 'rejected'; message: string; unreached?: true }

const LINES_A_PAGE = 50

const LINES_A_POLL = 200

const UNREADABLE = 'ログを読めませんでした'

const RETENTION_UNCHANGED = '保存期間を変更できませんでした'

function toSubject(subject: SubjectResponder): LogSubject {
  return {
    kind: subject.kind,
    id: subject.id,
    label: subject.label,
    recordingId: subject.recordingId,
  }
}

function toLine(line: LineResponder): LogLine {
  return {
    id: toInt(line.id),
    at: line.at,
    source: line.source,
    level: line.level,
    category: line.category,
    message: line.message,
    exception: line.exception,
    subjects: line.subjects.map(toSubject),
  }
}

function toPage(list: LineListResponder): LogPage {
  return { lines: list.lines.map(toLine), more: list.more }
}

function toSettings(settings: SettingsResponder): LogSettings {
  return {
    retentionDays:
      settings.retentionDays === null ? null : toInt(settings.retentionDays),
  }
}

function toSummary(summary: SummaryResponder): LogSummary {
  return {
    errors24h: toInt(summary.errors24h),
    warnings24h: toInt(summary.warnings24h),
    driverReadable: summary.driverReadable,
  }
}

function linesAsked(filter: LogFilter, from: LogFrom) {
  const everyLevel = EVERY_LEVEL.every((level) => filter.levels.includes(level))

  return {
    limit:
      from.after !== undefined && from.before === undefined
        ? LINES_A_POLL
        : LINES_A_PAGE,
    ...(from.before === undefined ? {} : { before: from.before }),
    ...(from.after === undefined ? {} : { after: from.after }),
    ...(everyLevel ? {} : { level: [...filter.levels] }),
    ...(filter.source === undefined ? {} : { source: filter.source }),
    ...(filter.q === undefined ? {} : { q: filter.q }),
    ...(filter.recording === undefined
      ? {}
      : { recording: filter.recording.id }),
  }
}

async function fetchFirstPage(filter: LogFilter): Promise<LogPage> {
  const { data, error } = await carinaClient().GET('/api/logs', {
    params: { query: linesAsked(filter, {}) },
  })

  if (error || !data?.data) {
    throw new Error(whatItSaid(error, data) || UNREADABLE)
  }

  return toPage(data.data)
}

async function fetchSettings(): Promise<LogSettings> {
  const { data, error } = await carinaClient().GET('/api/logs/settings')

  if (error || !data?.data) {
    throw new Error(whatItSaid(error, data) || UNREADABLE)
  }

  return toSettings(data.data)
}

export async function getLogScreen(filter: LogFilter): Promise<LogScreen> {
  const [page, settings] = await Promise.all([
    fetchFirstPage(filter),
    fetchSettings(),
  ])

  return { page, settings }
}

export const getLogSummary = cache(async (): Promise<LogSummary> => {
  const { data, error } = await carinaClient().GET('/api/logs/summary')

  if (error || !data?.data) {
    throw new Error(whatItSaid(error, data) || UNREADABLE)
  }

  return toSummary(data.data)
})

export async function readLogLines(
  filter: LogFilter,
  from: LogFrom,
): Promise<LogPageRead> {
  try {
    const { data, error, response } = await carinaClient().GET('/api/logs', {
      params: { query: linesAsked(filter, from) },
    })

    if (response.status === 401) {
      return { state: 'unauthenticated' }
    }

    if (error || !data?.data) {
      return { state: 'unread', message: LOG_LINES_UNREAD }
    }

    return { state: 'ok', ...toPage(data.data) }
  } catch (error) {
    unstable_rethrow(error)

    return { state: 'unread', message: LOG_LINES_UNREAD }
  }
}

export async function keepLogsFor(
  retentionDays: number | null,
): Promise<LogSettingsWrite> {
  try {
    const { response } = await carinaClient().PATCH('/api/logs/settings', {
      body: { retentionDays },
    })

    if (response.status === 401) {
      return { state: 'unauthenticated' }
    }

    return response.ok
      ? { state: 'ok' }
      : { state: 'rejected', message: couldNot(RETENTION_UNCHANGED) }
  } catch (error) {
    unstable_rethrow(error)

    return {
      state: 'rejected',
      message: couldNot(RETENTION_UNCHANGED),
      unreached: true,
    }
  }
}

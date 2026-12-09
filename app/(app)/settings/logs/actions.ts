'use server'

import { revalidatePath } from 'next/cache'

import type {
  LogExportReading,
  LogFilter,
  LogFrom,
  LogPageRead,
  LogSettingsWrite,
} from '@/lib/logs'
import { keepLogsFor, measureLogExport, readLogLines } from '@/repository/logs'

const LOGS = '/settings/logs'

export async function readLines(
  filter: LogFilter,
  from: LogFrom,
): Promise<LogPageRead> {
  return readLogLines(filter, from)
}

export async function keepFor(
  retentionDays: number | null,
): Promise<LogSettingsWrite> {
  const result = await keepLogsFor(retentionDays)

  if (!(result.state === 'rejected' && result.unreached === true)) {
    revalidatePath(LOGS)
  }

  return result
}

export async function measureExport(
  filter: LogFilter,
): Promise<LogExportReading> {
  return measureLogExport(filter)
}

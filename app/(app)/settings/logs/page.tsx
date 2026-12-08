import type { Metadata } from 'next'
import { unstable_rethrow } from 'next/navigation'

import { logAskedIn, type LogFilter } from '@/lib/logs'
import { getLogScreen, getLogSummary } from '@/repository/logs'
import { getRecording } from '@/repository/recordings'
import { LogsHere } from '@/components/logs/logs-here'
import { keepFor, measureExport, readLines } from './actions'

export const metadata: Metadata = { title: 'ログ' }

async function titleOf(recordingId: string): Promise<string | undefined> {
  try {
    return (await getRecording(recordingId))?.title
  } catch (error) {
    unstable_rethrow(error)

    return undefined
  }
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { recording, ...asked } = logAskedIn(await searchParams)
  const numbered: LogFilter = {
    ...asked,
    ...(recording ? { recording: { id: recording, label: recording } } : {}),
  }
  const [screen, summary, title] = await Promise.all([
    getLogScreen(numbered),
    getLogSummary().catch((error: unknown) => {
      unstable_rethrow(error)

      return undefined
    }),
    recording ? titleOf(recording) : undefined,
  ])
  const filter: LogFilter =
    recording && title
      ? { ...numbered, recording: { id: recording, label: title } }
      : numbered

  return (
    <LogsHere
      page={screen.page}
      filter={filter}
      retentionDays={screen.settings.retentionDays}
      driverReadable={summary?.driverReadable ?? true}
      carina={{
        onReadLines: readLines,
        onKeepFor: keepFor,
        onMeasureExport: measureExport,
      }}
    />
  )
}

'use client'

import { useOptimistic, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import {
  logsHref,
  type LogExportReading,
  type LogFilter,
  type LogPage,
  type LogSettingsWrite,
} from '@/lib/logs'
import { signedOut } from '@/lib/signed-out'
import { useLogBook, type ReadLogLines } from '@/hooks/useLogBook'
import { useToast } from '@/components/vela/toasts'
import { LogsView } from '@/components/logs/logs-view'

export interface LogsCarina {
  onReadLines: ReadLogLines
  onKeepFor: (retentionDays: number | null) => Promise<LogSettingsWrite>
  onMeasureExport: (filter: LogFilter) => Promise<LogExportReading>
}

const SIGNED_OUT = signedOut('変更')

export function LogsHere({
  page,
  filter,
  retentionDays,
  driverReadable,
  carina,
  newerEveryMs,
}: {
  page: LogPage
  filter: LogFilter
  retentionDays: number | null
  driverReadable: boolean
  carina: LogsCarina
  newerEveryMs?: number
}) {
  const router = useRouter()
  const say = useToast()
  const [, startTransition] = useTransition()
  const [shown, showAsIf] = useOptimistic(filter)
  const [kept, keepAsIf] = useOptimistic(retentionDays)
  const [exporting, setExporting] = useState<LogExportReading>({
    state: 'reading',
  })
  const book = useLogBook(page, filter, carina.onReadLines, newerEveryMs)

  const narrow = (next: LogFilter) =>
    startTransition(() => {
      showAsIf(next)
      router.replace(logsHref(next), { scroll: false })
    })

  const measureExport = () => {
    setExporting({ state: 'reading' })
    startTransition(async () => {
      const read = await carina.onMeasureExport(shown)

      setExporting(read)
    })
  }

  const keepFor = (days: number | null) =>
    startTransition(async () => {
      keepAsIf(days)

      const result = await carina.onKeepFor(days)

      if (result.state !== 'ok') {
        say({
          text:
            result.state === 'unauthenticated' ? SIGNED_OUT : result.message,
        })
      }
    })

  return (
    <LogsView
      page={book.page}
      filter={shown}
      retentionDays={kept}
      driverReadable={driverReadable}
      exporting={exporting}
      waiting={book.waiting}
      reading={book.reading}
      actions={{
        onFilterChange: narrow,
        onRetentionChange: keepFor,
        onReadMore: book.readMore,
        onShowWaiting: book.showWaiting,
        onTopChange: book.changeTop,
        onExportOpen: measureExport,
      }}
    />
  )
}

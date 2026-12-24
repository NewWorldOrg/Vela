'use client'

import { exportSizeSaid, type LogExportReading } from '@/lib/logs'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DownloadIcon } from '@/components/vela/icons'
import { Sentences } from '@/components/vela/sentences'

export const EXPORT = 'エクスポート'

export const EXPORT_AS_IS = 'そのまま書き出す'

export const EXPORT_HIDDEN = '伏せて書き出す'

export const EXPORT_TOO_LARGE = '期間を狭めてください'

export const EXPORT_COUNTING = '行を数えています'

const HIDDEN_PARTS = 'IP アドレス・ホスト名・パス・番組名'

function sizeSaid(reading: LogExportReading): string {
  switch (reading.state) {
    case 'read':
      return exportSizeSaid(reading.size)
    case 'failed':
      return reading.message
    default:
      return EXPORT_COUNTING
  }
}

function Choice({
  href,
  children,
}: {
  href?: string
  children: React.ReactNode
}) {
  if (href === undefined) {
    return (
      <DropdownMenuItem disabled className="flex-col items-start gap-0.5">
        {children}
      </DropdownMenuItem>
    )
  }

  return (
    <DropdownMenuItem asChild className="flex-col items-start gap-0.5">
      <a href={href} download>
        {children}
      </a>
    </DropdownMenuItem>
  )
}

export function LogExportMenu({
  reading,
  onOpen,
  className,
}: {
  reading: LogExportReading
  onOpen?: () => void
  className?: string
}) {
  const ready =
    reading.state === 'read' && !reading.size.tooLarge ? reading : undefined
  const tooLarge = reading.state === 'read' && reading.size.tooLarge

  return (
    <DropdownMenu
      modal={false}
      onOpenChange={(open) => {
        if (open) {
          onOpen?.()
        }
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button variant="tone" size="sm" className={className}>
          <DownloadIcon />
          {EXPORT}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[calc(240rem/16)]">
        <DropdownMenuLabel className="tabular-nums">
          <Sentences>{sizeSaid(reading)}</Sentences>
          {tooLarge && (
            <span className="block font-normal text-ink">
              {EXPORT_TOO_LARGE}
            </span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <Choice href={ready?.plainHref}>{EXPORT_AS_IS}</Choice>
        <Choice href={ready?.redactedHref}>
          {EXPORT_HIDDEN}
          <span className="text-note text-ink-2">{HIDDEN_PARTS}</span>
        </Choice>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

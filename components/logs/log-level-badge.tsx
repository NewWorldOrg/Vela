import { cn } from '@/lib/utils'
import { LEVEL_WORD, levelTone, type LogLevel } from '@/lib/logs'
import { wordFor } from '@/lib/not-yet-in-this-build'
import { Badge } from '@/components/ui/badge'
import { ChipDot } from '@/components/vela/chip-dot'

const TONE = {
  info: 'bg-sky-tint text-sky-text',
  warn: 'bg-warn-soft text-warn-text',
  err: 'bg-rec-soft text-rec-text',
} as const

export function LogLevelBadge({
  level,
  className,
}: {
  level: LogLevel
  className?: string
}) {
  return (
    <Badge
      data-level={level}
      className={cn(
        'font-bold tracking-[0.02em]',
        TONE[levelTone(level)],
        className,
      )}
    >
      <ChipDot />
      {wordFor(LEVEL_WORD, level)}
    </Badge>
  )
}

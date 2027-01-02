'use client'

import { cn } from '@/lib/utils'
import { unfinishedDeletionShapeOf } from '@/lib/recordings'
import type { Recording } from '@/repository/recordings'
import { Badge } from '@/components/ui/badge'
import { ChipDot } from '@/components/vela/chip-dot'
import { InFull } from '@/components/vela/in-full'
import { OutcomeChip } from '@/components/recordings/outcome-chip'
import { EncodeChip } from '@/components/recordings/encode-chip'
import { QualityChip } from '@/components/recordings/quality-chip'
import { LeftScrambledChip } from '@/components/recordings/left-scrambled-chip'
import { FileMissingChip } from '@/components/recordings/file-missing-chip'

const SHOWN_ENCODE: Partial<Record<Recording['encode'], string>> = {
  queued: 'エンコード待ち',
  running: 'エンコード中',
  failed: 'エンコード失敗',
}

const NOT_MOVED = '移動失敗'

export function attentionOf(recording: Recording, besideOutcome = false) {
  const r = recording
  const left = unfinishedDeletionShapeOf(r)

  return [
    r.outcome !== 'complete' && !besideOutcome && (
      <OutcomeChip key="outcome" recording={r} also={[r.outcomeDetail]} />
    ),
    (r.quality.level === 'warning' ||
      r.quality.level === 'mayNotBeWatchable') && (
      <QualityChip key="quality" recording={r} also={[r.quality.detail]} />
    ),
    r.gap && (
      <InFull key="gap" says={r.gap.detail}>
        <Badge variant="warn">{r.gap.label}</Badge>
      </InFull>
    ),
    r.leftScrambled && <LeftScrambledChip key="scrambled" />,
    r.fileMissing && <FileMissingChip key="missing" />,
    left && (
      <InFull key="left" says={left.detail ?? left.label}>
        <Badge variant="warn">
          <ChipDot />
          {left.label}
        </Badge>
      </InFull>
    ),
    r.move?.state === 'failed' && (
      <Badge key="move" variant="err" className="font-bold">
        <ChipDot />
        {NOT_MOVED}
      </Badge>
    ),
    SHOWN_ENCODE[r.encode] && (
      <EncodeChip key="encode" recording={r} says={SHOWN_ENCODE[r.encode]} />
    ),
  ].filter(Boolean)
}

export function AttentionChips({
  recording,
  besideOutcome,
  className,
}: {
  recording: Recording
  besideOutcome?: boolean
  className?: string
}) {
  const chips = attentionOf(recording, besideOutcome)

  if (chips.length === 0) {
    return null
  }

  return (
    <span
      data-slot="attention"
      className={cn('flex flex-wrap gap-1.5', className)}
    >
      {chips}
    </span>
  )
}

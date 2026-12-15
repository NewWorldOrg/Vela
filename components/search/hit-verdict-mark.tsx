import { HIT_VERDICT_WORDS } from '@/lib/rules'
import type { HitVerdict, SaidVerdict } from '@/lib/rules'
import { cn } from '@/lib/utils'

const TONE_OF: Record<SaidVerdict, string> = {
  take: 'text-acc-text',
  contended: 'text-warn-text',
  shadow: 'text-ink-2 font-medium',
}

export function HitVerdictMark({
  verdict,
  className,
}: {
  verdict: HitVerdict
  className?: string
}) {
  if (verdict === 'reserved') {
    return null
  }

  return (
    <span
      data-hit-verdict={verdict}
      className={cn(
        'text-sub font-semibold whitespace-nowrap',
        TONE_OF[verdict],
        className,
      )}
    >
      {HIT_VERDICT_WORDS[verdict]}
    </span>
  )
}

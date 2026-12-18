import { HIT_VERDICT_UNREAD, HIT_VERDICT_WORDS } from '@/lib/rules'
import type { HitJudging, HitVerdict, SaidVerdict } from '@/lib/rules'
import { cn } from '@/lib/utils'
import type { SearchHit } from '@/repository/search'
import { WaitingWord } from '@/components/vela/waiting-rows'

const TONE_OF: Record<SaidVerdict, string> = {
  take: 'text-acc-text',
  contended: 'text-warn-text',
  shadow: 'text-ink-2 font-medium',
}

const SLOT = 'text-sub font-semibold whitespace-nowrap'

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
      className={cn(SLOT, TONE_OF[verdict], className)}
    >
      {HIT_VERDICT_WORDS[verdict]}
    </span>
  )
}

export function HitVerdictSlot({
  judging,
  hit,
  className,
}: {
  judging?: HitJudging
  hit: SearchHit
  className?: string
}) {
  if (!judging) {
    return null
  }

  const verdict = judging.state === 'ok' ? judging.verdicts[hit.id] : undefined

  if (verdict && verdict !== 'reserved') {
    return <HitVerdictMark verdict={verdict} className={className} />
  }

  if (hit.booked) {
    return null
  }

  if (judging.state === 'ok') {
    return (
      <span
        data-slot="hit-verdict-held"
        aria-hidden="true"
        className={cn(SLOT, className)}
      >
        {'\u00a0'}
      </span>
    )
  }

  return judging.state === 'waiting' ? (
    <span data-hit-verdict="waiting" className={cn(SLOT, className)}>
      <WaitingWord className="w-[5em]" />
    </span>
  ) : (
    <span
      data-hit-verdict="unread"
      className={cn(SLOT, 'text-rec-text', className)}
    >
      {HIT_VERDICT_UNREAD}
    </span>
  )
}

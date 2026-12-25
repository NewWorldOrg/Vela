import { formatLength } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { EncodeSpells } from '@/repository/encode'
import { Sentences } from '@/components/vela/sentences'

const SENTENCE = 'text-note tabular-nums text-ink-2'

export function RecentSpells({
  spells,
  className,
}: {
  spells: EncodeSpells
  className?: string
}) {
  return (
    <div
      data-slot="recent-spells"
      className={cn(
        'flex flex-wrap items-baseline gap-x-3.5 gap-y-1',
        className,
      )}
    >
      <span className="heading text-ui text-ink">最近の所要時間</span>
      {spells.averageSeconds === undefined ? (
        <span className={SENTENCE}>
          <Sentences>
            完了 {spells.jobs} 件。まだ {spells.fewestToAverage}{' '}
            件に届いていません
          </Sentences>
        </span>
      ) : (
        <span className={SENTENCE}>
          完了 {spells.jobs} 件の平均{' '}
          <span className="text-title font-bold tabular-nums text-ink">
            {formatLength(spells.averageSeconds)}
          </span>
        </span>
      )}
      {spells.from && spells.to && (
        <span className="text-note tabular-nums text-ink-2">
          {spells.from} 〜 {spells.to}
        </span>
      )}
    </div>
  )
}

'use client'

import { exclusionPartsOf } from '@/lib/rules'
import type { RuleExclusion } from '@/repository/rules'
import { Count } from '@/components/reservations/rules/count'
import { Sentences } from '@/components/vela/sentences'

export function Excluded({
  excluded,
  as: Tag,
}: {
  excluded: RuleExclusion
  as: 'p' | 'span'
}) {
  const parts = exclusionPartsOf(excluded)

  if (parts.length === 0) {
    return null
  }

  return (
    <Tag data-excluded="" className="text-note text-ink-2">
      <Sentences>
        <Count value={parts.reduce((sum, part) => sum + part.count, 0)} />{' '}
        件は除外されました(
        {parts.flatMap((part, at) => [
          `${at > 0 ? '、' : ''}${part.label} `,
          <Count key={part.label} value={part.count} />,
          ' 件',
        ])}
        )。
      </Sentences>
    </Tag>
  )
}

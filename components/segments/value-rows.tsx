import type { ReactNode } from 'react'

import { Sentences } from '@/components/vela/sentences'

export const VALUE_FACE = 'px-4 py-1.5'

export function ValueRows({ children }: { children: ReactNode }) {
  return <dl className="-my-1 flex flex-col text-body">{children}</dl>
}

export function ValueRow({
  name,
  beneath,
  children,
}: {
  name: ReactNode
  beneath?: string
  children: ReactNode
}) {
  return (
    <div className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 border-b border-hair py-2.5 last:border-b-0">
      <dt className="min-w-0 flex-1 text-[calc(14.5rem/16)] font-medium text-ink">
        {name}
      </dt>
      <dd className="min-w-0 text-right tabular-nums text-ink-2">{children}</dd>
      {beneath && (
        <dd className="flex basis-full justify-end text-sub tabular-nums text-ink-2">
          <Sentences>{beneath}</Sentences>
        </dd>
      )}
    </div>
  )
}

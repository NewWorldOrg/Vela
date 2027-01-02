import Link from 'next/link'
import type { Route } from 'next'

import type { MoveTone } from '@/lib/storage'
import { cn } from '@/lib/utils'
import { Phrases, Sentences } from '@/components/vela/sentences'
import { Spinner } from '@/components/vela/spinner'

const WORDS: Record<MoveTone, string> = {
  working: 'text-sky-text',
  waiting: 'text-ink-2',
  ok: 'text-acc-text',
  failed: 'text-warn-text',
}

const ENDS_WITH_AN_ASIDE = /^(.+?)(（[^（）]*）)$/u

function asideOf(text: string): [string, string?] {
  const [, before, aside] = ENDS_WITH_AN_ASIDE.exec(text) ?? []

  return before ? [before, aside] : [text]
}

export function MoveLink({
  href,
  children,
}: {
  href: string
  children: string
}) {
  return (
    <Link
      href={href as Route}
      className="tap-target text-sub font-bold whitespace-nowrap text-brand underline-offset-[3px] hover:underline"
    >
      {children}
    </Link>
  )
}

export function MoveWords({
  tone,
  id,
  className,
  children,
}: {
  tone: MoveTone
  id?: string
  className?: string
  children: string
}) {
  const [words, aside] = asideOf(children)

  return (
    <p
      id={id}
      role="status"
      data-slot="move-words"
      data-tone={tone}
      className={cn(
        'flex min-w-0 items-center gap-2 text-sub leading-[1.45] tabular-nums',
        WORDS[tone],
        className,
      )}
    >
      {tone === 'working' && <Spinner size="control" />}
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <Sentences>
          {words}
          {aside && (
            <span className="inline-block max-w-full">
              <Phrases>{aside}</Phrases>
            </span>
          )}
        </Sentences>
      </span>
    </p>
  )
}

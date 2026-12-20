'use client'

import { Fragment } from 'react'

import { cn } from '@/lib/utils'
import { IconButton } from '@/components/vela/icon-button'
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/vela/icons'

type PagerStep =
  | { page: number; when: 'always' | 'wide'; gapWhenNarrow: boolean }
  | { page: null }

function pagesAmong(wanted: number[], last: number): number[] {
  return [...new Set(wanted)]
    .filter((page) => page >= 1 && page <= last)
    .sort((a, b) => a - b)
}

function pagesWhenNarrow(current: number, last: number): number[] {
  if (current <= 1) {
    return pagesAmong([1, 2, last], last)
  }
  if (current >= last) {
    return pagesAmong([1, last - 1, last], last)
  }

  return pagesAmong([1, current, last], last)
}

export function pagerSteps(current: number, last: number): PagerStep[] {
  const wide = pagesAmong([1, current - 1, current, current + 1, last], last)
  const narrow = pagesWhenNarrow(current, last)

  return wide.flatMap((page, index): PagerStep[] => {
    const kept = narrow.includes(page)
    const touchesBoth =
      wide[index - 1] === page - 1 && wide[index + 1] === page + 1
    const step: PagerStep = {
      page,
      when: kept ? 'always' : 'wide',
      gapWhenNarrow: !kept && touchesBoth,
    }

    return page - (wide[index - 1] ?? 0) > 1 ? [{ page: null }, step] : [step]
  })
}

function PagerGap({ className }: { className?: string }) {
  return (
    <span
      data-slot="pager-gap"
      className={cn('px-0.5 font-code text-ink-2', className)}
    >
      …
    </span>
  )
}

export function Pager({
  total,
  page,
  lastPage,
  onPage,
  className,
}: {
  total: number
  page: number
  lastPage: number
  onPage: (page: number) => void
  className?: string
}) {
  return (
    <div
      data-slot="pager"
      className={cn(
        '@container mt-3 flex flex-wrap items-center gap-4 border-t border-dashed border-line pt-3.5',
        className,
      )}
    >
      <span
        data-slot="pager-count"
        className="mr-auto pr-3 text-sub text-ink-2"
      >
        全 <b className="font-code font-medium text-ink">{total}</b> 件 /{' '}
        <b className="font-code font-medium text-ink">{lastPage}</b> ページ中{' '}
        <b className="font-code font-medium text-ink">{page}</b> ページ目
      </span>
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-4">
        <IconButton
          size="sm"
          aria-label="前のページ"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeftIcon />
        </IconButton>
        {pagerSteps(page, lastPage).map((step, index) =>
          step.page === null ? (
            <PagerGap key={`gap-${index}`} />
          ) : (
            <Fragment key={step.page}>
              <button
                type="button"
                aria-label={`${step.page} ページ目`}
                aria-current={step.page === page ? 'page' : undefined}
                onClick={() => onPage(step.page)}
                className={cn(
                  'tap-target flex h-[calc(29rem/16)] min-w-[calc(29rem/16)] cursor-pointer items-center justify-center rounded-full border px-2.5 font-code text-sub shadow-pop transition-[translate,box-shadow,color] duration-150 ease-toy hover:shadow-pop-lg active:shadow-pop-none',
                  step.page === page
                    ? 'border-transparent bg-accent-tint font-bold text-acc-text'
                    : 'border-line-strong bg-surface text-ink-2 hover:text-ink',
                  step.when === 'wide' && '@max-lg:hidden',
                )}
              >
                {step.page}
              </button>
              {step.gapWhenNarrow && <PagerGap className="@lg:hidden" />}
            </Fragment>
          ),
        )}
        <IconButton
          size="sm"
          aria-label="次のページ"
          disabled={page >= lastPage}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRightIcon />
        </IconButton>
      </div>
    </div>
  )
}

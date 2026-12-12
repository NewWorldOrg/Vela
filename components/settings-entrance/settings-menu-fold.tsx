'use client'

import { cn } from '@/lib/utils'
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/vela/icons'
import { RailName, RailNames } from '@/components/settings-entrance/rail-name'

export const FOLD_THE_MENU = 'メニューを閉じる'

export const OPEN_THE_MENU = 'メニューを開く'

export function SettingsMenuFold({
  folded,
  controls,
  onFoldedChange,
}: {
  folded: boolean
  controls: string
  onFoldedChange: (folded: boolean) => void
}) {
  const Arrow = folded ? ChevronRightIcon : ChevronLeftIcon

  const button = (
    <button
      type="button"
      aria-expanded={!folded}
      aria-controls={controls}
      aria-label={folded ? OPEN_THE_MENU : undefined}
      onClick={() => onFoldedChange(!folded)}
      className={cn(
        'tap-target flex h-[calc(52rem/16)] w-full cursor-pointer items-center rounded-lg text-left text-ink-2 outline-none focus-visible:shadow-ring focus-visible:-outline-offset-2',
        'transition-[background-color,color] duration-[140ms] ease-toy hover:bg-surface-2 hover:text-ink',
        folded ? 'justify-center' : 'gap-3.5 pr-3 pl-4',
      )}
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-sm bg-surface-2 text-ink-2 [&_svg]:size-4 [&_svg]:stroke-[1.9]">
        <Arrow />
      </span>
      {!folded && (
        <span className="min-w-0 flex-1 truncate text-[calc(14.5rem/16)] font-medium">
          {FOLD_THE_MENU}
        </span>
      )}
    </button>
  )

  return (
    <div data-slot="settings-menu-fold" className="rounded-lg bg-surface">
      {folded ? (
        <RailNames>
          <RailName name={OPEN_THE_MENU}>{button}</RailName>
        </RailNames>
      ) : (
        button
      )}
    </div>
  )
}

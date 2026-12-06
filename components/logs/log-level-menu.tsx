'use client'

import { cn } from '@/lib/utils'
import { BAND_CONTROL } from '@/lib/band'
import {
  EVERY_LEVEL,
  levelsSaid,
  withLevel,
  type LevelChoice,
} from '@/lib/logs'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ChoiceLabel } from '@/components/vela/choice-label'
import { ChevronDownIcon } from '@/components/vela/icons'
import { LogLevelBadge } from '@/components/logs/log-level-badge'

const LABEL = 'レベル'

const TRIGGER =
  'tap-target inline-flex w-fit cursor-pointer items-center gap-1 rounded-full bg-surface whitespace-nowrap text-ink outline-none transition-[background-color,color,transform] duration-[140ms] ease-toy hover:bg-surface-2 active:scale-[0.98] focus-visible:shadow-ring [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-ink-2'

export function LogLevelMenu({
  levels,
  onChange,
  quiet = false,
}: {
  levels: readonly LevelChoice[]
  onChange: (next: LevelChoice[]) => void
  quiet?: boolean
}) {
  const said = levelsSaid(levels)
  const narrowed = levels.length < EVERY_LEVEL.length

  const menu = (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={`${LABEL} ${said}`}
        className={cn(
          BAND_CONTROL,
          TRIGGER,
          quiet ? 'pr-2.5 pl-3' : 'px-3 font-medium',
          quiet &&
            narrowed &&
            'bg-accent-tint text-acc-text hover:bg-accent-tint [&_svg]:text-acc-text',
        )}
      >
        {quiet && <span aria-hidden="true">{LABEL}</span>}
        {quiet ? <b className="font-semibold">{said}</b> : said}
        <ChevronDownIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[calc(180rem/16)]">
        {EVERY_LEVEL.map((level) => {
          const chosen = levels.includes(level)

          return (
            <DropdownMenuCheckboxItem
              key={level}
              checked={chosen}
              disabled={chosen && levels.length === 1}
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={(next) =>
                onChange(withLevel(levels, level, next === true))
              }
            >
              <LogLevelBadge level={level} />
            </DropdownMenuCheckboxItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  if (quiet) {
    return menu
  }

  return (
    <div className="inline-flex min-w-0 items-center gap-2">
      <ChoiceLabel aria-hidden="true">{LABEL}</ChoiceLabel>
      {menu}
    </div>
  )
}

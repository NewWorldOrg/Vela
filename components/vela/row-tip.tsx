'use client'

import { REACHED_BY_A_KEYBOARD } from '@/lib/in-full'
import { cn } from '@/lib/utils'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { InfoIcon } from '@/components/vela/icons'

export function RowTip({
  name,
  side,
  children,
}: {
  name: string
  side?: 'top' | 'bottom'
  children: string
}) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip opensOnTap>
        <TooltipTrigger asChild>
          <span
            role="img"
            aria-label={`${name}の説明`}
            tabIndex={0}
            className={cn(
              'inline-flex rounded-full text-ink-2',
              REACHED_BY_A_KEYBOARD,
            )}
          >
            <InfoIcon />
          </span>
        </TooltipTrigger>
        <TooltipContent side={side}>{children}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

'use client'

import type { ReactElement, ReactNode } from 'react'

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

export const RAIL_NAME_WAITS = 200

export function RailNames({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider delayDuration={RAIL_NAME_WAITS} disableHoverableContent>
      {children}
    </TooltipProvider>
  )
}

export function RailName({
  name,
  children,
}: {
  name: string
  children: ReactElement
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        data-slot="rail-name"
        side="right"
        className="font-medium whitespace-nowrap"
      >
        {name}
      </TooltipContent>
    </Tooltip>
  )
}

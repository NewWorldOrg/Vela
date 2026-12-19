'use client'

import * as React from 'react'
import { Tooltip as TooltipPrimitive } from 'radix-ui'

import { cn } from '@/lib/utils'

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

const ShownOnTap = React.createContext<(() => void) | undefined>(undefined)

function Tooltip({
  opensOnTap = false,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root> & {
  opensOnTap?: boolean
}) {
  const [shown, setShown] = React.useState(false)

  React.useEffect(() => {
    if (!opensOnTap || !shown) {
      return
    }

    const hide = () => setShown(false)

    document.addEventListener('pointerdown', hide)

    return () => document.removeEventListener('pointerdown', hide)
  }, [opensOnTap, shown])

  if (!opensOnTap) {
    return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
  }

  return (
    <ShownOnTap value={() => setShown(true)}>
      <TooltipPrimitive.Root
        data-slot="tooltip"
        {...props}
        open={shown}
        onOpenChange={setShown}
      />
    </ShownOnTap>
  )
}

function TooltipTrigger({
  onClick,
  onMouseDown,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  const show = React.use(ShownOnTap)

  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      {...props}
      onClick={
        show
          ? (event) => {
              onClick?.(event)
              event.preventDefault()
              show()
            }
          : onClick
      }
      onMouseDown={
        show
          ? (event) => {
              onMouseDown?.(event)
              event.preventDefault()
            }
          : onMouseDown
      }
    />
  )
}

function TooltipContent({
  className,
  sideOffset = 6,
  container,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content> & {
  container?: React.ComponentProps<typeof TooltipPrimitive.Portal>['container']
}) {
  return (
    <TooltipPrimitive.Portal container={container}>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn(
          'pointer-events-none z-50 max-w-[17rem] rounded-md bg-toast px-3 py-2 text-note leading-[1.5] text-on-toast shadow-lift',
          className,
        )}
        {...props}
      >
        {children}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }

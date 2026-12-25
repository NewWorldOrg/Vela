'use client'

import * as React from 'react'
import { Tooltip as TooltipPrimitive } from 'radix-ui'

import { cn } from '@/lib/utils'
import { Sentences } from '@/components/vela/sentences'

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

type RootProps = React.ComponentProps<typeof TooltipPrimitive.Root>

type TooltipProps =
  | (RootProps & { opensOnTap?: false })
  | (Omit<RootProps, 'open' | 'onOpenChange' | 'defaultOpen'> & {
      opensOnTap: true
    })

interface Tapping {
  shown: boolean
  show: (shown: boolean) => void
}

const OnTap = React.createContext<Tapping | undefined>(undefined)

function Tooltip(props: TooltipProps) {
  return props.opensOnTap ? (
    <TooltipOnTap {...props} />
  ) : (
    <TooltipPrimitive.Root data-slot="tooltip" {...props} />
  )
}

function TooltipOnTap(props: Extract<TooltipProps, { opensOnTap: true }>) {
  const [shown, setShown] = React.useState(false)

  React.useEffect(() => {
    if (!shown) {
      return
    }

    const hide = () => setShown(false)

    document.addEventListener('pointerdown', hide)

    return () => document.removeEventListener('pointerdown', hide)
  }, [shown])

  return (
    <OnTap
      value={{
        shown,
        show: setShown,
      }}
    >
      <TooltipPrimitive.Root
        data-slot="tooltip"
        {...props}
        open={shown}
        onOpenChange={setShown}
      />
    </OnTap>
  )
}

function TooltipTrigger({
  onClick,
  onMouseDown,
  onPointerDown,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  const tapping = React.use(OnTap)
  const pressed = React.useRef<{ by: string; shown: boolean }>(undefined)

  if (!tapping) {
    return (
      <TooltipPrimitive.Trigger
        data-slot="tooltip-trigger"
        onClick={onClick}
        onMouseDown={onMouseDown}
        onPointerDown={onPointerDown}
        {...props}
      />
    )
  }

  return (
    <TooltipPrimitive.Trigger
      data-slot="tooltip-trigger"
      {...props}
      onPointerDown={(event) => {
        pressed.current = { by: event.pointerType, shown: tapping.shown }
        onPointerDown?.(event)
      }}
      onClick={(event) => {
        onClick?.(event)
        event.preventDefault()

        const press = pressed.current

        pressed.current = undefined
        tapping.show(
          press === undefined || press.by === 'mouse' || !press.shown,
        )
      }}
      onMouseDown={(event) => {
        onMouseDown?.(event)
        event.preventDefault()
      }}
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
          'pointer-events-none z-50 max-w-[min(30rem,calc(100vw-1.5rem))] rounded-md bg-toast px-3 py-2 text-note leading-[1.5] text-on-toast shadow-lift',
          className,
        )}
        {...props}
      >
        <Sentences>{children}</Sentences>
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }

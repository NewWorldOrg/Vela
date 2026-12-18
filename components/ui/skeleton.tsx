import { Slot } from 'radix-ui'

import { cn } from '@/lib/utils'

function Skeleton({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<'div'> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'div'

  return (
    <Comp
      data-slot="skeleton"
      className={cn('waits rounded-md bg-surface-2', className)}
      {...props}
    />
  )
}

export { Skeleton }

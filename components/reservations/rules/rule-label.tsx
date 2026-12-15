import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'
import { FieldLabel } from '@/components/vela/field'

export function RuleLabel({
  className,
  ...props
}: ComponentProps<typeof FieldLabel>) {
  return (
    <FieldLabel
      className={cn('text-sub font-semibold text-ink-2', className)}
      {...props}
    />
  )
}

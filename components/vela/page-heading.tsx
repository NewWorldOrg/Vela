import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'
import { Sentences } from '@/components/vela/sentences'

export function PageHeading({
  description,
  action,
  className,
  children,
  ...props
}: ComponentProps<'div'> & {
  description?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div
      data-slot="page-heading"
      className={cn('flex items-start gap-3', className)}
      {...props}
    >
      <div className="min-w-0">
        <h1 className="heading text-heading leading-[1.45] phone:sr-only">
          {children}
        </h1>
        {description && (
          <p className="mt-px text-note text-ink-2">
            <Sentences>{description}</Sentences>
          </p>
        )}
      </div>
      {action && (
        <div className="ml-auto shrink-0 pt-[calc(3rem/16)]">{action}</div>
      )}
    </div>
  )
}

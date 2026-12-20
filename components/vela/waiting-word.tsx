import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'

export function WaitingWord({ className }: { className?: string }) {
  return (
    <Skeleton
      asChild
      className={cn('inline-block h-[0.8em] align-middle', className)}
    >
      <span aria-hidden="true" />
    </Skeleton>
  )
}

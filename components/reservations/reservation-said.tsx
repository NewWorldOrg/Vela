import { CloseIcon } from '@/components/vela/icons'
import { cn } from '@/lib/utils'
import { Sentences } from '@/components/vela/sentences'

export function ReservationSaid({
  said,
  className,
}: {
  said?: string
  className?: string
}) {
  if (!said) {
    return null
  }

  return (
    <span
      data-slot="reservation-said"
      className={cn(
        'mt-1 flex min-w-0 items-start gap-1 text-sub font-semibold text-warn-text',
        className,
      )}
    >
      <CloseIcon
        aria-hidden="true"
        className="mt-[calc(3rem/16)] size-3 shrink-0"
        strokeWidth={3}
      />
      <span className="min-w-0">
        <Sentences>{said}</Sentences>
      </span>
    </span>
  )
}

import { CloseIcon } from '@/components/vela/icons'
import { cn } from '@/lib/utils'

export function ReservationSaid({
  said,
  ended,
  className,
}: {
  said?: string
  ended: boolean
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
      {ended && (
        <CloseIcon
          aria-hidden="true"
          className="mt-[calc(3rem/16)] size-3 shrink-0"
          strokeWidth={3}
        />
      )}
      <span className="min-w-0">{said}</span>
    </span>
  )
}

'use client'

import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/vela/spinner'
import { useToast } from '@/components/vela/toasts'
import type { PickedAction } from '@/components/library/picked-actions'

export function PickedPress({
  action,
  enabled,
  reason,
  short = false,
  className,
}: {
  action: PickedAction
  enabled: boolean
  reason?: string
  short?: boolean
  className?: string
}) {
  const say = useToast()

  const press = () => {
    if (action.pending) {
      return
    }

    if (reason === undefined) {
      action.onPress()
    } else {
      say({ text: reason })
    }
  }

  return (
    <Button
      variant={action.variant}
      className={className}
      disabled={!enabled}
      aria-disabled={action.pending || reason !== undefined}
      title={reason}
      onClick={press}
    >
      {action.pending ? <Spinner size="control" /> : action.icon}
      {short ? (action.short ?? action.label) : action.label}
    </Button>
  )
}

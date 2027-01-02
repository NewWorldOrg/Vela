'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'

import { useReadAgain } from '@/hooks/useReadAgain'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/vela/spinner'

const EVERY_MS = 30_000

export function ReadAgain({ everyMs = EVERY_MS }: { everyMs?: number }) {
  const router = useRouter()

  useReadAgain(undefined, everyMs, () => router.refresh())

  return null
}

export function ReadAgainButton() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  return (
    <Button
      variant="redo"
      size="sm"
      aria-disabled={pending}
      onClick={() => !pending && startTransition(() => router.refresh())}
    >
      {pending && <Spinner size="control" />}
      再試行
    </Button>
  )
}

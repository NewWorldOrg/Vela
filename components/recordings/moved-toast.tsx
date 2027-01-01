'use client'

import { useEffect, useRef } from 'react'

import { hasArrived, movedSaid } from '@/lib/storage'
import type { RecordingDetail } from '@/repository/recordings'
import { useToast } from '@/components/vela/toasts'

export function MovedToast({
  disk,
  move,
  label,
}: Pick<RecordingDetail, 'disk' | 'move'> & { label: string }) {
  const say = useToast()
  const shown = useRef(move)

  useEffect(() => {
    if (hasArrived(shown.current, { disk, move })) {
      say({ text: movedSaid(label) })
    }

    shown.current = move
  }, [disk, move, label, say])

  return null
}

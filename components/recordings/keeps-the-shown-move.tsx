'use client'

import { createContext, useState, type ReactNode } from 'react'

import type { RecordingMove } from '@/repository/recordings'

export const ShownMove = createContext<RecordingMove | undefined>(undefined)

export function KeepsTheShownMove({
  id,
  move,
  children,
}: {
  id: string
  move?: RecordingMove
  children: ReactNode
}) {
  const [shown, setShown] = useState({ id, move })

  if (shown.id !== id || (move !== undefined && move !== shown.move)) {
    setShown({ id, move })
  }

  return <ShownMove value={shown.move}>{children}</ShownMove>
}

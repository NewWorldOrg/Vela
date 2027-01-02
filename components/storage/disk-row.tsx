'use client'

import type { ReactNode } from 'react'

import { DISK_LINE_SLOT } from '@/lib/storage'
import { useFocusLeftInTheList } from '@/hooks/useFocusLeftInTheList'

export function DiskRow({
  headingId,
  children,
}: {
  headingId: string
  children: ReactNode
}) {
  return (
    <div
      ref={useFocusLeftInTheList<HTMLDivElement>(headingId)}
      data-slot={DISK_LINE_SLOT}
      className="@container/line relative before:absolute before:top-0 before:right-0 before:left-4 before:h-px before:bg-hair first:before:hidden"
    >
      {children}
    </div>
  )
}

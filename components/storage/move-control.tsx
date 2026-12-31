'use client'

import { useState } from 'react'

import { MOVE, type MoveSubject } from '@/lib/storage'
import type { RecordingDisk, StorageWrite } from '@/repository/storage'
import { Button } from '@/components/ui/button'
import { MoveDialog } from '@/components/storage/move-dialog'

export function MoveControl({
  describedBy,
  from,
  subject,
  destinations,
  onMove,
}: {
  describedBy: string
  from: string
  subject: MoveSubject
  destinations: readonly RecordingDisk[]
  onMove: (from: string, to: string) => Promise<StorageWrite>
}) {
  const [asking, setAsking] = useState(false)

  return (
    <>
      <Button
        variant="process"
        size="sm"
        aria-describedby={describedBy}
        onClick={() => setAsking(true)}
      >
        {MOVE}
      </Button>
      {asking && (
        <MoveDialog
          subject={subject}
          destinations={destinations}
          open
          onOpenChange={setAsking}
          onMove={(to) => onMove(from, to)}
        />
      )}
    </>
  )
}

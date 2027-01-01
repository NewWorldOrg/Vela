import { Suspense } from 'react'
import type { Metadata } from 'next'

import { STORAGE } from '@/lib/storage'
import { RECORDINGS_EVENT } from '@/repository/events'
import { getRecordingStorage } from '@/repository/storage'
import { ReadAgain } from '@/components/vela/read-again'
import { RefreshOnSignal } from '@/components/vela/refresh-on-signal'
import { StorageView, StorageWaiting } from '@/components/storage/storage-view'
import {
  callOffTheMove,
  closeWhatDidNotMove,
  moveEverything,
  placeNewRecordings,
  planMoveFrom,
  turnDisk,
} from './actions'

export const metadata: Metadata = { title: STORAGE }

const ACTIONS = {
  onPlace: placeNewRecordings,
  onUse: turnDisk,
  onPlan: planMoveFrom,
  onMove: moveEverything,
  onCallOffMove: callOffTheMove,
  onCloseNotMoved: closeWhatDidNotMove,
}

async function Disks() {
  const read = await getRecordingStorage()

  return (
    <>
      {read.state === 'unavailable' && <ReadAgain />}
      <StorageView read={read} actions={ACTIONS} />
    </>
  )
}

export default function Page() {
  return (
    <>
      <RefreshOnSignal events={[RECORDINGS_EVENT]} />
      <Suspense fallback={<StorageWaiting />}>
        <Disks />
      </Suspense>
    </>
  )
}

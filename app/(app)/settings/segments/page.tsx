import type { Metadata } from 'next'

import { getSegmentStatus } from '@/repository/segment-status'
import { SegmentsView } from '@/components/segments/segments-view'
import { settleTheSkipThreshold } from './actions'

export const metadata: Metadata = { title: 'CM・OP・ED の検出' }

export default async function Page() {
  const status = await getSegmentStatus()

  return (
    <SegmentsView
      status={status}
      actions={{ onSettleSkipThreshold: settleTheSkipThreshold }}
    />
  )
}

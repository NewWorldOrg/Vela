import type { Metadata } from 'next'

import { settingsFromTheDefinitions } from '@/lib/encode-settings'
import { getEncodeScreen } from '@/repository/encode'
import { ENCODE_JOBS_EVENT } from '@/repository/events'
import { RefreshOnSignal } from '@/components/vela/refresh-on-signal'
import { EncodeView } from '@/components/encode/encode-view'
import { callOffJob, rerunJobs, settleTheSettings } from './actions'

export const metadata: Metadata = { title: 'エンコード' }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { status, page } = await searchParams
  const screen = await getEncodeScreen({ status, page })

  return (
    <>
      <RefreshOnSignal events={[ENCODE_JOBS_EVENT]} />
      <EncodeView
        screen={screen}
        settings={settingsFromTheDefinitions(screen)}
        actions={{
          onCallOff: callOffJob,
          onRerun: rerunJobs,
          onSettle: settleTheSettings,
        }}
      />
    </>
  )
}

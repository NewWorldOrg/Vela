import type { Metadata } from 'next'

import {
  getResidence,
  getViewingSettings,
} from '@/repository/data-broadcast-settings'
import { ViewingView } from '@/components/viewing/viewing-view'
import { settleTheResidence, switchTheViewing } from './actions'

export const metadata: Metadata = { title: '視聴' }

export default async function Page() {
  const [settings, residence] = await Promise.all([
    getViewingSettings(),
    getResidence(),
  ])

  return (
    <ViewingView
      settings={settings}
      onSwitch={switchTheViewing}
      residence={residence}
      onSettleResidence={settleTheResidence}
    />
  )
}

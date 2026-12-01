import type { Metadata } from 'next'
import { cookies } from 'next/headers'

import {
  FOLD_SPELLING,
  LIVE_CHANNELS_FOLDED,
  LIVE_SUB_CHANNELS_FOLDED,
  flagOf,
} from '@/lib/stored-flag'
import { CAPTION_STYLE_COOKIE, captionStyleOf } from '@/lib/caption-style'
import { FORMAT_COOKIE, formatChoiceOf } from '@/lib/playback-format'
import { EPG_COLLECTION_EVENT, PROGRAMS_EVENT } from '@/repository/events'
import { getLiveScreen } from '@/repository/live'
import { getViewingSettings } from '@/repository/data-broadcast-settings'
import { viewingSettingsIn } from '@/lib/viewing'
import { RefreshOnSignal } from '@/components/vela/refresh-on-signal'
import { LiveView } from '@/components/live/live-view'
import { recordTheProgramme, takeTheRecordingBack, takeTicket } from './actions'

export const metadata: Metadata = { title: 'ライブ' }

function one(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const jar = await cookies()
  const [screen, viewing] = await Promise.all([
    getLiveScreen(one(params.kind), one(params.ch)),
    getViewingSettings(),
  ])

  return (
    <>
      <RefreshOnSignal events={[PROGRAMS_EVENT, EPG_COLLECTION_EVENT]} />
      <LiveView
        screen={screen}
        onTakeTicket={takeTicket}
        onRecord={recordTheProgramme}
        onTakeTheRecordingBack={takeTheRecordingBack}
        channelsFolded={flagOf(
          jar.get(LIVE_CHANNELS_FOLDED)?.value,
          FOLD_SPELLING,
        )}
        subChannelsFolded={flagOf(
          jar.get(LIVE_SUB_CHANNELS_FOLDED)?.value,
          FOLD_SPELLING,
        )}
        viewingSettings={viewingSettingsIn(viewing)}
        captionStyle={captionStyleOf(jar.get(CAPTION_STYLE_COOKIE)?.value)}
        formatChoice={formatChoiceOf(jar.get(FORMAT_COOKIE)?.value)}
      />
    </>
  )
}

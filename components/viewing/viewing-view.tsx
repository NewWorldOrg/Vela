'use client'

import { PageHeading } from '@/components/vela/page-heading'
import { SETTINGS_GROUP_TITLE } from '@/components/vela/settings-group'
import { UnreadSurface } from '@/components/segments/unread-surface'
import {
  ResidencePanel,
  RESIDENCE_SLOT,
  type SettleResidence,
} from '@/components/viewing/residence-panel'
import {
  ViewingSwitches,
  VIEWING_SWITCHES_SLOT,
  type SwitchViewing,
} from '@/components/viewing/viewing-switches'
import type { Residence } from '@/lib/bml/receiver-info'
import { RESIDENCE_HEADING } from '@/lib/residence'
import type { ViewingSettings } from '@/lib/viewing'
import type { Reading } from '@/repository/system'

const AFTER_THE_HEADING = 'mt-[calc(18rem/16)]'

export function ViewingView({
  settings,
  onSwitch,
  residence,
  onSettleResidence,
}: {
  settings: Reading<ViewingSettings>
  onSwitch: SwitchViewing
  residence: Reading<Residence>
  onSettleResidence: SettleResidence
}) {
  return (
    <>
      <PageHeading>視聴</PageHeading>

      {settings.state === 'ok' ? (
        <ViewingSwitches
          className={AFTER_THE_HEADING}
          settings={settings.value}
          onSwitch={onSwitch}
        />
      ) : (
        <div className={AFTER_THE_HEADING}>
          <UnreadSurface slot={VIEWING_SWITCHES_SLOT} reading={settings} />
        </div>
      )}

      {residence.state === 'ok' ? (
        <ResidencePanel
          heading={RESIDENCE_HEADING}
          residence={residence.value}
          onSettle={onSettleResidence}
        />
      ) : (
        <section>
          <h2 className={SETTINGS_GROUP_TITLE}>{RESIDENCE_HEADING}</h2>
          <UnreadSurface slot={RESIDENCE_SLOT} reading={residence} />
        </section>
      )}
    </>
  )
}

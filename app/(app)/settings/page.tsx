import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { unstable_rethrow } from 'next/navigation'

import { THEME_COOKIE, THEME_LABEL, themeOf } from '@/lib/theme'
import { AUTO_OPEN_LABEL, viewingSettingsIn } from '@/lib/viewing'
import { getViewingSettings } from '@/repository/data-broadcast-settings'
import { getLogSummary } from '@/repository/logs'
import { getSystemStatus } from '@/repository/system'
import { hasMigrationRecord } from '@/repository/migration'
import { SettingsEntranceView } from '@/components/settings-entrance/settings-entrance-view'
import { WideGoesToTheSystem } from '@/components/settings-entrance/wide-goes-to-the-system'

export const metadata: Metadata = { title: '設定' }
export const dynamic = 'force-dynamic'

export default async function Page() {
  const [status, jar, hasMigration, viewing, logs] = await Promise.all([
    getSystemStatus(),
    cookies(),
    hasMigrationRecord().catch((error: unknown) => {
      unstable_rethrow(error)

      return false
    }),
    getViewingSettings(),
    getLogSummary().catch((error: unknown) => {
      unstable_rethrow(error)

      return undefined
    }),
  ])
  const said = (key: string) => jar.get(key)?.value

  return (
    <div className="hidden upright:block">
      <WideGoesToTheSystem />
      <SettingsEntranceView
        status={status}
        hasMigration={hasMigration}
        values={{
          viewing: viewingSettingsIn(viewing).autoOpensDataBroadcast
            ? AUTO_OPEN_LABEL
            : undefined,
          display: `テーマ ${THEME_LABEL[themeOf(said(THEME_COOKIE))]}`,
          logs: { errors24h: logs?.errors24h ?? 0 },
        }}
      />
    </div>
  )
}

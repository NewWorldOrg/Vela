import { cookies } from 'next/headers'
import { unstable_rethrow } from 'next/navigation'

import { FOLD_SPELLING, SETTINGS_MENU_FOLDED, flagOf } from '@/lib/stored-flag'
import { THEME_COOKIE, THEME_LABEL, themeOf } from '@/lib/theme'
import { AUTO_OPEN_LABEL, viewingSettingsIn } from '@/lib/viewing'
import { getViewingSettings } from '@/repository/data-broadcast-settings'
import { getLogSummary } from '@/repository/logs'
import { hasMigrationRecord } from '@/repository/migration'
import { getSystemStatus } from '@/repository/system'
import { SettingsFrame } from '@/components/settings-entrance/settings-frame'

export default async function SettingsLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [hasMigration, status, jar, viewing, logs] = await Promise.all([
    hasMigrationRecord().catch((error: unknown) => {
      unstable_rethrow(error)

      return false
    }),
    getSystemStatus(),
    cookies(),
    getViewingSettings(),
    getLogSummary().catch((error: unknown) => {
      unstable_rethrow(error)

      return undefined
    }),
  ])
  const said = (key: string) => jar.get(key)?.value

  return (
    <SettingsFrame
      status={status}
      hasMigration={hasMigration}
      menuFolded={flagOf(said(SETTINGS_MENU_FOLDED), FOLD_SPELLING)}
      values={{
        viewing: viewingSettingsIn(viewing).autoOpensDataBroadcast
          ? AUTO_OPEN_LABEL
          : undefined,
        display: `テーマ ${THEME_LABEL[themeOf(said(THEME_COOKIE))]}`,
        logs: { errors24h: logs?.errors24h ?? 0 },
      }}
    >
      {children}
    </SettingsFrame>
  )
}

'use client'

import { useEffect, useRef, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'

import type { SystemStatus } from '@/repository/system'
import { AdminMain } from '@/components/vela/admin-main'
import {
  SettingsEntranceView,
  type SettingsEntranceValues,
} from '@/components/settings-entrance/settings-entrance-view'
import { SettingsBeside } from '@/components/settings-entrance/settings-beside'

const A_SETTINGS_HEADING =
  '[&_[data-slot=page-heading]_h1]:text-[calc(28rem/16)] [&_[data-slot=page-heading]_h1]:leading-[calc(34rem/16)] [&_[data-slot=page-heading]_h1]:font-bold [&_[data-slot=page-heading]_h1]:tracking-[-0.025em]'

export function SettingsFrame({
  status,
  values,
  hasMigration,
  children,
}: {
  status: SystemStatus
  values: SettingsEntranceValues
  hasMigration: boolean
  children: ReactNode
}) {
  const pathname = usePathname()
  const content = useRef<HTMLDivElement>(null)

  useEffect(() => {
    content.current?.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div
      data-slot="settings-frame"
      className="flex min-h-0 flex-1 flex-col px-6 pt-3.5 [--settings-edge:max(1.5rem,calc((100vw-80rem)/2))] min-[1366px]:px-10 min-[1366px]:[--settings-edge:max(2.5rem,calc((100vw-80rem)/2))] phone:p-0 phone:[--settings-edge:0px]"
    >
      <div
        data-slot="settings-composition"
        className="mx-auto flex min-h-0 w-full max-w-[calc(1280rem/16)] flex-1 flex-col"
      >
        <p
          aria-hidden="true"
          className="pb-4 text-display font-bold tracking-[-0.03em] text-ink phone:hidden"
        >
          設定
        </p>
        <div className="flex min-h-0 flex-1 gap-6 min-[1366px]:gap-10 max-[900px]:gap-5 phone:gap-0">
          <nav
            aria-label="設定"
            data-slot="settings-side"
            className="w-[calc(260rem/16)] shrink-0 overflow-y-auto overscroll-contain pb-10 [scrollbar-width:none] min-[1366px]:w-[calc(340rem/16)] max-[900px]:w-[calc(240rem/16)] phone:hidden"
          >
            <SettingsEntranceView
              status={status}
              values={values}
              hasMigration={hasMigration}
              current={pathname}
              withValues={false}
            />
          </nav>
          <SettingsBeside
            status={status}
            values={values}
            hasMigration={hasMigration}
          />
          <AdminMain
            scroll="within"
            className={`flex flex-col px-0 pt-0 pb-0 [&_[data-slot=crumb]]:hidden ${A_SETTINGS_HEADING}`}
          >
            <div
              ref={content}
              data-slot="settings-content"
              tabIndex={0}
              className="-mr-(--settings-edge) min-h-0 flex-1 overflow-y-auto overscroll-contain pr-(--settings-edge) pb-10 outline-none [scrollbar-gutter:stable] focus-visible:shadow-ring sideways:pt-3.5"
            >
              {children}
            </div>
          </AdminMain>
        </div>
      </div>
    </div>
  )
}

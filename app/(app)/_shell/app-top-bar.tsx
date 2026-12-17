'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'

import { DESTINATIONS, SETTINGS_HREF, destinationOf } from '@/lib/destinations'
import { phoneBarOf } from '@/lib/phone-bar'
import { Brand } from '@/components/vela/brand'
import { GlobalNav, GlobalNavItem } from '@/components/vela/global-nav'
import { PhoneBarBack } from '@/components/vela/phone-bar-back'
import { PhoneBarTitle } from '@/components/vela/phone-bar-title'
import { SettingsLink } from '@/components/vela/settings-link'
import { TopBar } from '@/components/vela/top-bar'
import { PhoneBarLeadSlot } from '@/components/vela/phone-bar-lead'
import { PhoneBarToolsSlot } from '@/components/vela/phone-bar-tools'
import { BarSearch, BarSearchSlot } from '@/components/vela/bar-search'
import { BarThemeButton } from '@/components/theme/bar-theme-button'
import { PhoneThemeButton } from '@/components/theme/phone-theme-button'

const SERVICES = DESTINATIONS.filter(({ href }) => href !== SETTINGS_HREF)

const RESERVATIONS = '/reservations'

const SEARCH = '/search'

export function AppTopBar({ conflicts }: { conflicts?: ReactNode }) {
  const pathname = usePathname()
  const current = destinationOf(pathname)
  const asked = useSearchParams()
  const phone = phoneBarOf(pathname, asked.toString())
  const besideTheEntrance = phone.back?.href === '/settings'

  return (
    <TopBar>
      <Brand />
      <GlobalNav>
        {SERVICES.map(({ href, label }) => (
          <GlobalNavItem key={href} asChild active={href === current}>
            <Link href={href}>
              {label}
              {href === RESERVATIONS && conflicts}
            </Link>
          </GlobalNavItem>
        ))}
      </GlobalNav>
      <div className="ml-auto flex items-center gap-1.5 phone:hidden">
        {pathname === SEARCH ? <BarSearchSlot /> : <BarSearch />}
        <BarThemeButton />
        <SettingsLink asChild active={current === SETTINGS_HREF}>
          <Link href="/settings/system" />
        </SettingsLink>
      </div>
      <div className="hidden min-w-0 flex-1 items-center gap-2 phone:flex">
        {phone.back && (
          <PhoneBarBack
            asChild
            aria-label={`${phone.back.label}へ`}
            className={besideTheEntrance ? 'sideways:hidden' : undefined}
          >
            <Link href={phone.back.href} />
          </PhoneBarBack>
        )}
        <PhoneBarLeadSlot />
        <PhoneBarTitle className="phone:[[data-slot=phone-bar-lead]:not(:empty)~&]:hidden sideways:[&:has(~[data-slot=phone-bar-tools]:not(:empty))]:flex-none">
          {besideTheEntrance ? (
            <>
              <span className="sideways:hidden">{phone.title}</span>
              <span className="hidden sideways:inline">設定</span>
            </>
          ) : (
            phone.title
          )}
        </PhoneBarTitle>
        <PhoneBarToolsSlot />
        {!phone.withoutTheme && <PhoneThemeButton />}
      </div>
    </TopBar>
  )
}

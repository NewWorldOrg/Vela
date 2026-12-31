import type { ComponentType, ReactNode } from 'react'
import type { Route } from 'next'
import Link from 'next/link'

import { cn } from '@/lib/utils'
import { errorsSaid } from '@/lib/logs'
import type { SystemStatus } from '@/repository/system'
import { VelaMark } from '@/components/vela/vela-mark'
import { RailName } from '@/components/settings-entrance/rail-name'
import {
  BellIcon,
  ChannelIcon,
  ChevronRightIcon,
  EncodeIcon,
  ListIcon,
  LogIcon,
  DeviceDesktopIcon,
  LockIcon,
  MarkPanel,
  QualityIcon,
  SegmentsIcon,
  SunIcon,
  TunerIcon,
  type IconProps,
} from '@/components/vela/icons'

type Tone = 'ok' | 'warn' | 'err'

const TONE_DOT: Record<Tone, string> = {
  ok: 'bg-accent',
  warn: 'bg-warn',
  err: 'bg-rec',
}

const TILE = {
  viewing: 'bg-tile-viewing',
  display: 'bg-tile-display',
  encode: 'bg-tile-encode',
  segments: 'bg-tile-segments',
  quality: 'bg-tile-quality',
  tuners: 'bg-tile-tuners',
  channels: 'bg-tile-channels',
  storage: 'bg-tile-storage',
  authentication: 'bg-tile-authentication',
  integrity: 'bg-tile-integrity',
  notifications: 'bg-tile-notifications',
  migration: 'bg-tile-migration',
  logs: 'bg-tile-logs',
} as const

export interface SettingsEntranceValues {
  viewing?: string
  display?: string
  storage?: string
  logs?: { errors24h: number }
}

interface Item {
  href: Route
  label: string
  icon: ComponentType<IconProps>
  tile: string
  value?: ReactNode
}

interface Group {
  name: string
  items: Item[]
}

interface Signal {
  name: ReactNode
  tone: Tone
  dotted?: boolean
}

function apiSignal(status: SystemStatus): Signal {
  return {
    name: 'API',
    tone: status.api.state === 'ok' ? 'ok' : 'err',
    dotted: true,
  }
}

function driverTone(status: SystemStatus): Tone {
  if (status.driver.state !== 'ok') {
    return 'err'
  }

  const { connection } = status.driver.status

  if (connection === 'connected') {
    return 'ok'
  }

  return connection === 'draining' ? 'warn' : 'err'
}

function tunerTone(census: {
  faulted: number
  disabled: number
  drifted: boolean
}): Tone {
  if (census.faulted > 0) {
    return 'err'
  }

  return census.disabled > 0 || census.drifted ? 'warn' : 'ok'
}

function tunersFree(status: SystemStatus): ReactNode {
  if (status.tuners.state !== 'ok') {
    return undefined
  }

  const census = status.tuners.value
  const free = Math.max(
    0,
    census.total - census.busy - census.disabled - census.faulted,
  )

  return (
    <>
      空き <span className="tabular-nums">{free}</span> /{' '}
      <span className="tabular-nums">{census.total}</span>
    </>
  )
}

function signalsOf(status: SystemStatus): Signal[] {
  const signals: Signal[] = [
    apiSignal(status),
    { name: 'driver', tone: driverTone(status), dotted: true },
  ]
  const free = tunersFree(status)

  if (free && status.tuners.state === 'ok') {
    signals.push({
      name: <>チューナー {free}</>,
      tone: tunerTone(status.tuners.value),
    })
  }

  return signals
}

function groupsOf(
  status: SystemStatus,
  values: SettingsEntranceValues,
  hasMigration: boolean,
): Group[] {
  const keeping: Item[] = [
    {
      href: '/settings/authentication',
      label: '認証',
      icon: LockIcon,
      tile: TILE.authentication,
    },
    {
      href: '/settings/integrity',
      label: '整合性チェック',
      icon: QualityIcon,
      tile: TILE.integrity,
    },
    {
      href: '/settings/notifications',
      label: '通知',
      icon: BellIcon,
      tile: TILE.notifications,
    },
  ]

  if (hasMigration) {
    keeping.push({
      href: '/settings/migration',
      label: '移行記録',
      icon: ListIcon,
      tile: TILE.migration,
    })
  }

  const devices: Item[] = [
    {
      href: '/settings/tuners',
      label: 'チューナー',
      icon: TunerIcon,
      tile: TILE.tuners,
      value: tunersFree(status),
    },
    {
      href: '/settings/channels',
      label: 'チャンネル',
      icon: ChannelIcon,
      tile: TILE.channels,
    },
  ]

  if (values.storage !== undefined) {
    devices.push({
      href: '/settings/storage' as Route,
      label: '保存先',
      icon: MarkPanel,
      tile: TILE.storage,
      value: values.storage,
    })
  }

  if (values.logs) {
    keeping.push({
      href: '/settings/logs' as Route,
      label: 'ログ',
      icon: LogIcon,
      tile: TILE.logs,
      value: errorsSaid(values.logs.errors24h),
    })
  }

  return [
    {
      name: '観る',
      items: [
        {
          href: '/settings/viewing',
          label: '視聴',
          icon: DeviceDesktopIcon,
          tile: TILE.viewing,
          value: values.viewing,
        },
        {
          href: '/settings/display',
          label: '表示',
          icon: SunIcon,
          tile: TILE.display,
          value: values.display,
        },
      ],
    },
    {
      name: '録る',
      items: [
        {
          href: '/settings/encode',
          label: 'エンコード',
          icon: EncodeIcon,
          tile: TILE.encode,
        },
        {
          href: '/settings/segments',
          label: 'CM・OP・ED の検出',
          icon: SegmentsIcon,
          tile: TILE.segments,
        },
        {
          href: '/settings/quality',
          label: '品質',
          icon: QualityIcon,
          tile: TILE.quality,
        },
      ],
    },
    { name: '機器', items: devices },
    { name: '管理', items: keeping },
  ]
}

function SystemRow({
  status,
  current,
  folded,
}: {
  status: SystemStatus
  current?: string
  folded: boolean
}) {
  const here = current === '/settings/system'

  if (folded) {
    return (
      <RailName name="システム">
        <Link
          href="/settings/system"
          aria-current={here ? 'page' : undefined}
          className={cn(
            'tap-target flex h-[calc(52rem/16)] items-center justify-center rounded-lg no-underline outline-none focus-visible:shadow-ring',
            'transition-[background-color] duration-[140ms] ease-toy',
            here ? 'bg-accent-tint' : 'hover:bg-surface',
          )}
        >
          <VelaMark small />
          <span className="sr-only">システム</span>
        </Link>
      </RailName>
    )
  }

  return (
    <Link
      href="/settings/system"
      aria-current={here ? 'page' : undefined}
      className={cn(
        'flex items-center gap-3 rounded-lg py-3.5 pr-3 pl-4 text-ink no-underline outline-none focus-visible:shadow-ring',
        'transition-[background-color] duration-[140ms] ease-toy',
        here ? 'bg-accent-tint' : 'bg-surface hover:bg-surface-2',
      )}
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-bg">
        <VelaMark small />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block text-title font-semibold',
            here && 'text-acc-text',
          )}
        >
          システム
        </span>
        <span className="mt-0.5 flex flex-wrap gap-x-2.5 text-sub text-ink-2 tabular-nums">
          {signalsOf(status).map((signal, nth) => (
            <span
              key={nth}
              className={cn(
                'flex items-center gap-1.5 whitespace-nowrap',
                signal.tone === 'err' && 'text-rec-text',
              )}
            >
              {(signal.dotted || signal.tone !== 'ok') && (
                <span
                  aria-hidden="true"
                  className={cn('size-1.5 rounded-full', TONE_DOT[signal.tone])}
                />
              )}
              {signal.name}
            </span>
          ))}
        </span>
      </span>
      <ChevronRightIcon className="size-4 shrink-0 text-ink-3" />
    </Link>
  )
}

function ItemTile({ item }: { item: Item }) {
  const Icon = item.icon

  return (
    <span
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-sm text-on-tile [&_svg]:size-4 [&_svg]:stroke-[1.9]',
        item.tile,
      )}
    >
      <Icon />
    </span>
  )
}

function ItemRow({
  item,
  current,
  withValues,
  folded,
}: {
  item: Item
  current?: string
  withValues: boolean
  folded: boolean
}) {
  const here = current?.startsWith(item.href) ?? false

  if (folded) {
    return (
      <li>
        <RailName name={item.label}>
          <Link
            href={item.href}
            aria-current={here ? 'page' : undefined}
            className={cn(
              'tap-target flex h-[calc(52rem/16)] items-center justify-center rounded-lg no-underline outline-none focus-visible:shadow-ring',
              'transition-[background-color] duration-[140ms] ease-toy',
              here ? 'bg-accent-tint' : 'hover:bg-surface-2',
            )}
          >
            <ItemTile item={item} />
            <span className="sr-only">{item.label}</span>
          </Link>
        </RailName>
      </li>
    )
  }

  return (
    <li className="relative before:absolute before:top-0 before:right-0 before:left-[calc(58rem/16)] before:h-px before:bg-hair first:before:hidden">
      <Link
        href={item.href}
        aria-current={here ? 'page' : undefined}
        className={cn(
          'flex h-[calc(52rem/16)] items-center gap-3.5 pr-3 pl-4 text-ink no-underline outline-none focus-visible:shadow-ring focus-visible:-outline-offset-2',
          'transition-[background-color] duration-[140ms] ease-toy',
          here ? 'bg-accent-tint' : 'hover:bg-surface-2',
        )}
      >
        <ItemTile item={item} />
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-[calc(14.5rem/16)] font-medium',
            here && 'text-acc-text',
          )}
        >
          {item.label}
        </span>
        {withValues && item.value && (
          <span className="min-w-0 truncate text-ui text-ink-2 tabular-nums">
            {item.value}
          </span>
        )}
        <ChevronRightIcon className="size-4 shrink-0 text-ink-3" />
      </Link>
    </li>
  )
}

export function SettingsEntranceView({
  status,
  values,
  hasMigration,
  current,
  withValues = true,
  folded = false,
}: {
  status: SystemStatus
  values: SettingsEntranceValues
  hasMigration: boolean
  current?: string
  withValues?: boolean
  folded?: boolean
}) {
  const GroupTitle = current === undefined ? 'h2' : 'p'

  return (
    <div
      data-slot="settings-entrance"
      data-folded={folded ? '' : undefined}
      className="pt-4 pb-6 upright:pt-1"
    >
      {current === undefined && <h1 className="sr-only">設定</h1>}
      <SystemRow status={status} current={current} folded={folded} />
      {groupsOf(status, values, hasMigration).map((group) => (
        <section key={group.name} aria-labelledby={`settings-${group.name}`}>
          <GroupTitle
            id={`settings-${group.name}`}
            className={cn(
              'mx-4 mt-[calc(22rem/16)] mb-2 text-sub font-semibold text-ink-2',
              folded && 'sr-only',
            )}
          >
            {group.name}
          </GroupTitle>
          <ul
            className={cn(
              'rounded-lg bg-surface',
              folded ? 'mt-2' : 'overflow-hidden',
            )}
          >
            {group.items.map((item) => (
              <ItemRow
                key={item.href}
                item={item}
                current={current}
                withValues={withValues}
                folded={folded}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

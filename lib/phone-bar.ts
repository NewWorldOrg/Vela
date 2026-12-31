import type { Route } from 'next'

import { isPathActive } from '@/lib/path'
import { backOf, wayBackOf } from '@/lib/way-back'

export interface PhoneBar {
  title: string
  back?: { href: Route; label: string }
  withoutTheme?: boolean
}

export const SETTINGS_SCREENS: readonly { href: Route; label: string }[] = [
  { href: '/settings/system', label: 'システム' },
  { href: '/settings/tuners', label: 'チューナー' },
  { href: '/settings/channels', label: 'チャンネル' },
  { href: '/settings/storage' as Route, label: '保存先' },
  { href: '/settings/encode', label: 'エンコード' },
  { href: '/settings/segments', label: 'CM・OP・ED の検出' },
  { href: '/settings/quality', label: '品質' },
  { href: '/settings/authentication', label: '認証' },
  { href: '/settings/integrity', label: '整合性チェック' },
  { href: '/settings/notifications', label: '通知' },
  { href: '/settings/display', label: '表示' },
  { href: '/settings/viewing', label: '視聴' },
  { href: '/settings/migration', label: '移行記録' },
  { href: '/settings/logs' as Route, label: 'ログ' },
]

const SETTINGS_SUB_SCREENS: Readonly<Record<string, string>> = {
  '/settings/channels': 'スキャン結果',
}

const TO_THE_SETTINGS = { href: '/settings' as Route, label: '設定' }
const TO_THE_GUIDE = { href: '/guide' as Route, label: '番組表' }

const OPENED_INTO: readonly { root: string; title: string }[] = [
  { root: '/search/programs', title: '番組詳細' },
  { root: '/search/recordings', title: '録画詳細' },
  { root: '/reservations/recordings', title: '録画詳細' },
  { root: '/guide/programs', title: '番組詳細' },
  { root: '/recordings', title: '録画詳細' },
]

const PRESSED_INTO: readonly { root: string; bar: PhoneBar }[] = [
  {
    root: '/search',
    bar: { title: '番組検索', back: TO_THE_GUIDE, withoutTheme: true },
  },
]

const HEADS: readonly { root: string; title: string }[] = [
  { root: '/guide', title: '番組表' },
  { root: '/live', title: 'ライブ' },
  { root: '/library', title: 'ライブラリ' },
  { root: '/reservations', title: '予約' },
]

function settingsBarOf(pathname: string): PhoneBar {
  const screen = SETTINGS_SCREENS.find(({ href }) =>
    isPathActive(pathname, href),
  )

  if (!screen) {
    return { title: '設定' }
  }

  if (pathname !== screen.href) {
    return {
      title: SETTINGS_SUB_SCREENS[screen.href] ?? screen.label,
      back: { href: screen.href, label: screen.label },
    }
  }

  return { title: screen.label, back: TO_THE_SETTINGS }
}

export function phoneBarOf(pathname: string, query = ''): PhoneBar {
  if (isPathActive(pathname, '/settings')) {
    return settingsBarOf(pathname)
  }

  const opened = OPENED_INTO.find(({ root }) => isPathActive(pathname, root))
  const way = wayBackOf(pathname, query)

  if (opened && way) {
    return { title: opened.title, back: backOf(way) }
  }

  const pressed = PRESSED_INTO.find(({ root }) => isPathActive(pathname, root))

  if (pressed) {
    return pressed.bar
  }

  const head = HEADS.find(({ root }) => isPathActive(pathname, root))

  return { title: head?.title ?? 'Vela' }
}

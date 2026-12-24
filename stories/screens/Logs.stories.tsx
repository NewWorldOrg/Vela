import { useState, type ComponentProps } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { getRouter } from '@storybook/nextjs/navigation.mock'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import {
  EVERY_LEVEL,
  type LevelChoice,
  type LogExportReading,
  type LogFilter,
  type LogLine,
  type LogPage,
  type LogPageRead,
} from '@/lib/logs'
import {
  FOLD_SPELLING,
  SETTINGS_MENU_FOLDED,
  cookieIn,
  forgettingCookie,
  storingCookie,
} from '@/lib/stored-flag'
import {
  EXPORT,
  EXPORT_AS_IS,
  EXPORT_COUNTING,
  EXPORT_HIDDEN,
  EXPORT_TOO_LARGE,
} from '@/components/logs/log-export-menu'
import { LogsHere, type LogsCarina } from '@/components/logs/logs-here'
import { PERIOD_FROM, PERIOD_TO } from '@/components/logs/log-period-pick'
import {
  DRIVER_UNREAD,
  LogsView,
  type LogsActions,
} from '@/components/logs/logs-view'
import {
  FOLD_THE_MENU,
  OPEN_THE_MENU,
} from '@/components/settings-entrance/settings-menu-fold'
import { inTheSettingsWithLogs } from '@/stories/frames'
import { PHONE } from '@/stories/rows-as-cards'
import {
  EVENING_NEWS,
  FAILED_LINE,
  LOG_LINES,
  LONG_LOG,
  LONG_NAMED,
  LONG_NAMED_LINES,
  WEEKEND_DRAMA,
} from '@/stories/fixtures/logs'
import { saying } from '@/stories/saying'

const changeFilter = fn<LogsActions['onFilterChange']>()

const changeRetention = fn<LogsActions['onRetentionChange']>()

const readMore = fn<NonNullable<LogsActions['onReadMore']>>()

const showWaiting = fn<NonNullable<LogsActions['onShowWaiting']>>()

const changeTop = fn<NonNullable<LogsActions['onTopChange']>>()

const openExport = fn<NonNullable<LogsActions['onExportOpen']>>()

const PLAIN_HREF = '/api/logs/export?from=2026-12-04T09%3A00%3A00.000Z'

const REDACTED_HREF = `${PLAIN_HREF}&redact=true`

function exportRead(
  lines: number,
  bytes: number,
  edges: { compressed?: boolean; tooLarge?: boolean } = {},
): LogExportReading {
  return {
    state: 'read',
    size: {
      lines,
      bytes,
      compressed: edges.compressed ?? false,
      tooLarge: edges.tooLarge ?? false,
    },
    plainHref: PLAIN_HREF,
    redactedHref: REDACTED_HREF,
  }
}

const SMALL_EXPORT = exportRead(1234, 345_678)

const ACTIONS: LogsActions = {
  onFilterChange: changeFilter,
  onRetentionChange: changeRetention,
  onReadMore: readMore,
  onShowWaiting: showWaiting,
  onTopChange: changeTop,
  onExportOpen: openExport,
}

const EVERYTHING: LogFilter = { levels: EVERY_LEVEL }

const ON_A_PHONE = { screen: PHONE, coarse: true }

const LEVEL_OF: Record<LogLine['level'], LevelChoice> = {
  information: 'information',
  warning: 'warning',
  error: 'error',
  critical: 'error',
}

function narrowed(lines: LogLine[], filter: LogFilter): LogLine[] {
  const q = filter.q?.toLowerCase()

  return lines.filter(
    (line) =>
      filter.levels.includes(LEVEL_OF[line.level]) &&
      (!filter.source || line.source === filter.source) &&
      (!q ||
        line.message.toLowerCase().includes(q) ||
        line.category.toLowerCase().includes(q)) &&
      (!filter.recording ||
        line.subjects.some(
          ({ id, recordingId }) =>
            id === filter.recording?.id || recordingId === filter.recording?.id,
        )),
  )
}

function Browsing(props: ComponentProps<typeof LogsView>) {
  const [filter, setFilter] = useState(props.filter)
  const [waiting, setWaiting] = useState(props.waiting)

  return (
    <LogsView
      {...props}
      filter={filter}
      waiting={waiting}
      page={{ ...props.page, lines: narrowed(props.page.lines, filter) }}
      actions={{
        ...props.actions,
        onFilterChange: (next) => {
          props.actions.onFilterChange(next)
          setFilter(next)
        },
        onShowWaiting: () => {
          props.actions.onShowWaiting?.()
          setWaiting(0)
        },
      }}
    />
  )
}

const meta = {
  title: 'Screens/設定/管理/ログ',
  component: LogsView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/logs' },
    },
    layout: 'fullscreen',
  },
  args: {
    page: { lines: LOG_LINES, more: false },
    filter: EVERYTHING,
    retentionDays: null,
    driverReadable: true,
    exporting: SMALL_EXPORT,
    actions: ACTIONS,
  },
  render: (args) => <Browsing {...args} />,
  decorators: [inTheSettingsWithLogs],
} satisfies Meta<typeof LogsView>

export default meta

type Story = StoryObj<typeof meta>

function rowsOf(canvasElement: HTMLElement): HTMLElement[] {
  return within(canvasElement)
    .queryAllByRole('listitem')
    .filter((row) => row.hasAttribute('data-log-line'))
}

function rowOf(canvasElement: HTMLElement, line: LogLine): HTMLElement {
  const row = canvasElement.querySelector<HTMLElement>(
    `[data-log-line="${line.id}"]`,
  )

  if (!row) {
    throw new Error(`line ${line.id} is not in the list`)
  }

  return row
}

function levelsShown(canvasElement: HTMLElement): string[] {
  return rowsOf(canvasElement).map(
    (row) =>
      row.querySelector('[data-level]')?.getAttribute('data-level') ?? '',
  )
}

function shownTrigger(
  canvasElement: HTMLElement,
  name: RegExp,
  role: 'button' | 'combobox' = 'button',
): HTMLElement {
  const found = within(canvasElement)
    .getAllByRole(role, { name })
    .find((one) => one.getClientRects().length > 0)

  if (!found) {
    throw new Error(`no ${name} is shown`)
  }

  return found
}

async function leaveInfo(canvasElement: HTMLElement) {
  await userEvent.click(shownTrigger(canvasElement, /^レベル/))
  await userEvent.click(
    await screen.findByRole('menuitemcheckbox', { name: 'INFO' }),
  )
}

async function openTheFailure(canvasElement: HTMLElement) {
  const row = within(rowOf(canvasElement, FAILED_LINE))
  const press = row.getByRole('button', { name: FAILED_LINE.message })

  await expect(press).toHaveAttribute('aria-expanded', 'false')
  await userEvent.click(press)
  await expect(press).toHaveAttribute('aria-expanded', 'true')

  return row
}

function theSide(canvasElement: HTMLElement): HTMLElement {
  const side = canvasElement.querySelector<HTMLElement>(
    '[data-slot="settings-side"]',
  )

  if (!side) {
    throw new Error('the settings menu is not on the page')
  }

  return side
}

export const 行がある: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(rowsOf(canvasElement)).toHaveLength(LOG_LINES.length)
    await expect(levelsShown(canvasElement)).toEqual(
      LOG_LINES.map(({ level }) => level),
    )
    await expect(
      within(rowsOf(canvasElement)[0]).getByText('12/04 19:24:05'),
    ).toBeVisible()
    await expect(
      within(rowOf(canvasElement, FAILED_LINE)).getByRole('link', {
        name: new RegExp(`^${WEEKEND_DRAMA.label}`),
      }),
    ).toHaveAttribute('href', `/recordings/${WEEKEND_DRAMA.id}`)
    await expect(
      within(rowOf(canvasElement, LOG_LINES[3])).getByRole('link', {
        name: new RegExp(`^${EVENING_NEWS.label}`),
      }),
    ).toHaveAttribute('href', `/recordings/${EVENING_NEWS.id}`)
    await expect(
      within(rowOf(canvasElement, LOG_LINES[5])).getByRole('link', {
        name: /^旅の番組/,
      }),
    ).toHaveAttribute('href', '/reservations?show=all#reservation-res-travel')
    await expect(
      within(rowOf(canvasElement, LOG_LINES[7])).queryByRole('link'),
    ).toBeNull()
    await expect(canvas.getByRole('button', { name: EXPORT })).toBeVisible()
    await expect(
      canvas.getByRole('combobox', { name: '保存期間' }),
    ).toHaveTextContent('無期限')
    await expect(shownTrigger(canvasElement, /^レベル/)).toHaveTextContent(
      'レベルすべて',
    )
    await expect(
      within(theSide(canvasElement)).getByRole('link', { name: 'ログ' }),
    ).toHaveAttribute('aria-current', 'page')
  },
}

export const 空: Story = {
  args: { page: { lines: [], more: false } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('ログはありません'),
    ).toBeVisible()
    await expect(rowsOf(canvasElement)).toHaveLength(0)
  },
}

export const 絞り込みで0件: Story = {
  args: { filter: { levels: EVERY_LEVEL, q: 'no such words' } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('条件に合う行はありません'),
    ).toBeVisible()
  },
}

export const 行を開く: Story = {
  play: async ({ canvasElement }) => {
    const row = await openTheFailure(canvasElement)

    await expect(
      row.getByRole('link', {
        name: new RegExp(`^録画 ${WEEKEND_DRAMA.label} を開く`),
      }),
    ).toHaveAttribute('href', `/recordings/${WEEKEND_DRAMA.id}`)
    await expect(row.getByText('19:14:59.402')).toBeVisible()
    await expect(row.getByText('19:14:59.402').parentElement).toHaveTextContent(
      `${FAILED_LINE.category} · 19:14:59.402`,
    )

    const exception = row.getByRole('region', { name: '例外' })

    await expect(exception).toHaveTextContent('SessionRefused')
    await expect(exception.scrollWidth).toBeGreaterThan(exception.clientWidth)
    await expect(
      rowOf(canvasElement, FAILED_LINE).getBoundingClientRect().right,
    ).toBeLessThanOrEqual(window.innerWidth)
  },
}

const FILED_DEEP: LogLine = {
  ...FAILED_LINE,
  category:
    'Carina.Infrastructure.Recordings.Sessions.Recovery.RecordingSessionRecoveryHostedService',
}

export const 行を開く_長い分類: Story = {
  args: { page: { lines: [FILED_DEEP], more: false } },
  play: async ({ canvasElement }) => {
    const row = await openTheFailure(canvasElement)
    const stamp = row.getByText('19:14:59.402')

    await expect(stamp).toBeVisible()
    await expect(stamp.getClientRects()).toHaveLength(1)
    await expect(
      rowOf(canvasElement, FILED_DEEP).getBoundingClientRect().right,
    ).toBeLessThanOrEqual(window.innerWidth)
  },
}

export const 電話_行を開く_長い分類: Story = {
  ...行を開く_長い分類,
  parameters: ON_A_PHONE,
}

export const レベルのメニュー: Story = {
  play: async ({ canvasElement }) => {
    await leaveInfo(canvasElement)

    await expect(shownTrigger(canvasElement, /^レベル/)).toHaveAccessibleName(
      'レベル WARN・ERROR',
    )
    await expect(changeFilter).toHaveBeenLastCalledWith({
      levels: ['warning', 'error'],
    })
    await waitFor(() =>
      expect(new Set(levelsShown(canvasElement))).toEqual(
        new Set(['warning', 'error', 'critical']),
      ),
    )
    await expect(
      screen.getByRole('menuitemcheckbox', { name: 'WARN' }),
    ).toHaveAttribute('aria-checked', 'true')
    await expect(
      screen.getByRole('menuitemcheckbox', { name: 'INFO' }),
    ).toHaveAttribute('aria-checked', 'false')
  },
}

export const WARNだけ: Story = {
  play: async ({ canvasElement }) => {
    await leaveInfo(canvasElement)
    await userEvent.click(
      screen.getByRole('menuitemcheckbox', { name: 'ERROR' }),
    )

    await expect(shownTrigger(canvasElement, /^レベル/)).toHaveAccessibleName(
      'レベル WARN',
    )
    await waitFor(() =>
      expect(new Set(levelsShown(canvasElement))).toEqual(new Set(['warning'])),
    )
    await expect(
      screen.getByRole('menuitemcheckbox', { name: 'WARN' }),
    ).toHaveAttribute('aria-disabled', 'true')
  },
}

export const サービスで絞る: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(shownTrigger(canvasElement, /^サービス/, 'combobox'))
    await userEvent.click(await screen.findByRole('option', { name: 'driver' }))

    await expect(changeFilter).toHaveBeenLastCalledWith({
      levels: EVERY_LEVEL,
      source: 'driver',
    })
    await waitFor(() =>
      expect(rowsOf(canvasElement)).toHaveLength(
        LOG_LINES.filter(({ source }) => source === 'driver').length,
      ),
    )
  },
}

export const 文字で絞る: Story = {
  play: async ({ canvasElement }) => {
    const field = within(canvasElement)
      .getAllByRole('textbox', { name: 'ログを検索' })
      .find((one) => one.getClientRects().length > 0) as HTMLElement

    await userEvent.type(field, 'descrambling{Enter}')

    await expect(changeFilter).toHaveBeenLastCalledWith({
      levels: EVERY_LEVEL,
      q: 'descrambling',
    })
    await waitFor(() => expect(rowsOf(canvasElement)).toHaveLength(1))
  },
}

export const driverを読めない: Story = {
  args: {
    filter: { levels: EVERY_LEVEL, source: 'driver' },
    driverReadable: false,
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(DRIVER_UNREAD)).toBeVisible()
  },
}

export const driverを読めてもAPIだけなら出さない: Story = {
  args: { driverReadable: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText(DRIVER_UNREAD)).toBeNull()
  },
}

function awayFromTheTop(canvasElement: HTMLElement): HTMLElement {
  const frame = canvasElement.querySelector<HTMLElement>(
    '[data-slot="log-frame"]',
  ) as HTMLElement

  frame.scrollTop = frame.scrollHeight / 3

  return frame
}

export const 新しい行: Story = {
  args: { page: { lines: LONG_LOG, more: true }, waiting: 3 },
  play: async ({ canvasElement }) => {
    const frame = awayFromTheTop(canvasElement)
    const newer = within(canvasElement).getByRole('button', {
      name: '新しい行 3 件',
    })

    await expect(newer).toBeVisible()
    await expect(frame).toContainElement(newer)
    expect(newer.getBoundingClientRect().width).toBe(frame.clientWidth)
  },
}

export const 新しい行を押す: Story = {
  ...新しい行,
  play: async ({ canvasElement }) => {
    const frame = awayFromTheTop(canvasElement)

    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '新しい行 3 件' }),
    )
    await expect(showWaiting).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(frame.scrollTop).toBe(0))
    await expect(frame).toHaveFocus()
    await expect(
      within(canvasElement).queryByRole('button', { name: /新しい行/ }),
    ).toBeNull()
  },
}

export const 先頭にいるかを知らせる: Story = {
  args: { page: { lines: LONG_LOG, more: false } },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector<HTMLElement>(
      '[data-slot="log-frame"]',
    ) as HTMLElement

    await waitFor(() => expect(changeTop).toHaveBeenLastCalledWith(true))

    frame.scrollTop = frame.scrollHeight / 2

    await waitFor(() => expect(changeTop).toHaveBeenLastCalledWith(false))

    frame.scrollTop = 0

    await waitFor(() => expect(changeTop).toHaveBeenLastCalledWith(true))
  },
}

export const 続きを読む: Story = {
  args: { page: { lines: LONG_LOG, more: true } },
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector<HTMLElement>(
      '[data-slot="log-frame"]',
    ) as HTMLElement

    await expect(readMore).not.toHaveBeenCalled()

    frame.scrollTop = frame.scrollHeight

    await waitFor(() => expect(readMore).toHaveBeenCalledTimes(1))
  },
}

export const 続きを読んでいる: Story = {
  args: {
    page: { lines: LONG_LOG, more: true },
    reading: { state: 'reading' },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('list', { name: 'ログの行' }),
    ).toHaveAttribute('aria-busy', 'true')
  },
}

function shownOne(found: HTMLElement[]): HTMLElement {
  return found.find((one) => one.getClientRects().length > 0) as HTMLElement
}

export const 長い番組名: Story = {
  args: {
    page: { lines: LONG_NAMED_LINES, more: false },
    filter: { levels: EVERY_LEVEL, recording: LONG_NAMED },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const frame = canvasElement.querySelector<HTMLElement>(
      '[data-slot="log-frame"]',
    ) as HTMLElement
    const chip = shownOne(canvas.getAllByText(`録画: ${LONG_NAMED.label}`))

    await expect(rowsOf(canvasElement)).toHaveLength(LONG_NAMED_LINES.length)
    expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth)
    expect(chip.getBoundingClientRect().width).toBeLessThanOrEqual(
      Math.min(260, frame.clientWidth),
    )

    await expect(
      canvas.getByRole('button', {
        name: 'Recording 00000000… has lost its stream and 3 attempts to open it again were refused.',
      }),
    ).toBeVisible()

    for (const row of rowsOf(canvasElement)) {
      const said = within(row).getAllByRole('button')[0]

      expect(said.getBoundingClientRect().width).toBeGreaterThanOrEqual(
        frame.clientWidth / 3,
      )
      expect(row.getBoundingClientRect().right).toBeLessThanOrEqual(
        frame.getBoundingClientRect().right,
      )
    }
  },
}

export const 録画のチップ: Story = {
  args: {
    filter: { levels: EVERY_LEVEL, recording: WEEKEND_DRAMA },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(rowsOf(canvasElement)).toHaveLength(1)
    await expect(
      canvas
        .getAllByText(`録画: ${WEEKEND_DRAMA.label}`)
        .some((one) => one.getClientRects().length > 0),
    ).toBe(true)

    await userEvent.click(
      shownTrigger(
        canvasElement,
        new RegExp(`^録画 ${WEEKEND_DRAMA.label} の絞り込みを外す$`),
      ),
    )

    await expect(changeFilter).toHaveBeenLastCalledWith({
      levels: EVERY_LEVEL,
      recording: undefined,
    })
    await waitFor(() =>
      expect(rowsOf(canvasElement)).toHaveLength(LOG_LINES.length),
    )
  },
}

async function openTheExport(canvasElement: HTMLElement) {
  await userEvent.click(shownTrigger(canvasElement, new RegExp(`^${EXPORT}$`)))

  return screen.findByRole('menu')
}

export const 期間を選ぶ: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(shownTrigger(canvasElement, /^期間/, 'combobox'))

    const options = await screen.findAllByRole('option')

    await expect(options.map((one) => one.textContent)).toEqual([
      'すべて',
      '直近 1 時間',
      '直近 24 時間',
      '直近 7 日',
      '日時を指定',
    ])

    await userEvent.click(screen.getByRole('option', { name: '直近 1 時間' }))
    await expect(changeFilter).toHaveBeenLastCalledWith({
      levels: EVERY_LEVEL,
      period: { choice: 'hour' },
    })
    await waitFor(() =>
      expect(
        shownTrigger(canvasElement, /^期間/, 'combobox'),
      ).toHaveTextContent('期間直近 1 時間'),
    )
  },
}

export const 日時を指定: Story = {
  args: {
    filter: {
      levels: EVERY_LEVEL,
      period: { choice: 'between', from: '2026-12-04T19:00' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const shown = (name: string) =>
      canvas
        .getAllByLabelText(name)
        .find((one) => one.getClientRects().length > 0) as HTMLInputElement
    const to = shown(PERIOD_TO)

    await expect(shown(PERIOD_FROM)).toHaveValue('2026-12-04T19:00')
    await expect(to).toHaveValue('')
    await expect(to).toHaveAttribute('min', '2026-12-04T19:00')

    await userEvent.type(to, '2026-12-04T19:30')
    await userEvent.keyboard('{Enter}')

    await expect(changeFilter).toHaveBeenLastCalledWith({
      levels: EVERY_LEVEL,
      period: {
        choice: 'between',
        from: '2026-12-04T19:00',
        to: '2026-12-04T19:30',
      },
    })
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      window.innerWidth,
    )
  },
}

export const 録画のチップのあいだは期間を出さない: Story = {
  args: {
    filter: { levels: EVERY_LEVEL, recording: WEEKEND_DRAMA },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement)
        .queryAllByRole('combobox', { name: '期間' })
        .filter((one) => one.getClientRects().length > 0),
    ).toHaveLength(0)
  },
}

export const エクスポートのメニュー: Story = {
  play: async ({ canvasElement }) => {
    const menu = within(await openTheExport(canvasElement))

    await expect(openExport).toHaveBeenCalled()
    await expect(menu.getByText('1,234 行・346 KB')).toBeVisible()
    await expect(
      menu.getByRole('menuitem', { name: EXPORT_AS_IS }),
    ).toHaveAttribute('href', PLAIN_HREF)
    await expect(
      menu.getByRole('menuitem', { name: new RegExp(`^${EXPORT_HIDDEN}`) }),
    ).toHaveAttribute('href', REDACTED_HREF)
    await expect(
      menu.getByRole('menuitem', { name: new RegExp(`^${EXPORT_HIDDEN}`) }),
    ).toHaveTextContent('IP アドレス・ホスト名・パス・番組名')
  },
}

export const エクスポートのメニュー_数えている: Story = {
  args: { exporting: { state: 'reading' } },
  play: async ({ canvasElement }) => {
    const menu = within(await openTheExport(canvasElement))

    await expect(menu.getByText(EXPORT_COUNTING)).toBeVisible()
    await expect(
      menu.getByRole('menuitem', { name: EXPORT_AS_IS }),
    ).toHaveAttribute('aria-disabled', 'true')
  },
}

export const エクスポートのメニュー_gzip: Story = {
  args: { exporting: exportRead(48_210, 43_871_204, { compressed: true }) },
  play: async ({ canvasElement }) => {
    const menu = within(await openTheExport(canvasElement))

    await expect(
      menu.getByText(saying('48,210 行・43.9 MB・gzip')),
    ).toBeVisible()
    await expect(
      menu.getByRole('menuitem', { name: EXPORT_AS_IS }),
    ).toHaveAttribute('href', PLAIN_HREF)
  },
}

export const エクスポートのメニュー_大きすぎる: Story = {
  args: {
    exporting: exportRead(412_877, 236_552_118, {
      compressed: true,
      tooLarge: true,
    }),
  },
  play: async ({ canvasElement }) => {
    const menu = within(await openTheExport(canvasElement))

    await expect(menu.getByText(EXPORT_TOO_LARGE)).toBeVisible()
    await expect(
      menu.getByRole('menuitem', { name: EXPORT_AS_IS }),
    ).toHaveAttribute('aria-disabled', 'true')
    await expect(
      menu.getByRole('menuitem', { name: new RegExp(`^${EXPORT_HIDDEN}`) }),
    ).toHaveAttribute('aria-disabled', 'true')
  },
}

export const エクスポートのメニュー_数えられない: Story = {
  args: {
    exporting: {
      state: 'failed',
      message:
        '行数を数えられませんでした。時間をおいてからもう一度お試しください。',
    },
  },
  play: async ({ canvasElement }) => {
    const menu = within(await openTheExport(canvasElement))

    await expect(menu.getByText(/^行数を数えられませんでした/)).toBeVisible()
    await expect(
      menu.getByRole('menuitem', { name: EXPORT_AS_IS }),
    ).toHaveAttribute('aria-disabled', 'true')
  },
}

export const 保存期間を選ぶ: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('combobox', { name: '保存期間' }),
    )

    const options = await screen.findAllByRole('option')

    await expect(options.map((one) => one.textContent)).toEqual([
      '7 日',
      '30 日',
      '90 日',
      '180 日',
      '1 年',
      '無期限',
    ])

    await userEvent.click(screen.getByRole('option', { name: '7 日' }))
    await expect(changeRetention).toHaveBeenLastCalledWith(7)
  },
}

export const メニューを畳む: Story = {
  beforeEach: () => {
    document.cookie = forgettingCookie(SETTINGS_MENU_FOLDED)

    return () => {
      document.cookie = forgettingCookie(SETTINGS_MENU_FOLDED)
    }
  },
  play: async ({ canvasElement }) => {
    const side = within(theSide(canvasElement))
    const fold = side.getByRole('button', { name: FOLD_THE_MENU })
    const wide = theSide(canvasElement).getBoundingClientRect().width

    await expect(fold).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(fold)

    const open = side.getByRole('button', { name: OPEN_THE_MENU })

    await expect(open).toHaveAttribute('aria-expanded', 'false')
    await expect(open).toBe(fold)
    await expect(open).toHaveFocus()
    await expect(theSide(canvasElement).getBoundingClientRect().width).toBe(40)
    const notices = side.getByRole('link', { name: '通知' })

    await expect(notices).toHaveAttribute('href', '/settings/notifications')
    await expect(notices.getBoundingClientRect().width).toBeLessThanOrEqual(40)
    await expect(cookieIn(document.cookie, SETTINGS_MENU_FOLDED)).toBe(
      FOLD_SPELLING.yes,
    )

    await userEvent.click(open)

    await expect(
      side.getByRole('button', { name: FOLD_THE_MENU }),
    ).toHaveAttribute('aria-expanded', 'true')
    await expect(theSide(canvasElement).getBoundingClientRect().width).toBe(
      wide,
    )
    await expect(cookieIn(document.cookie, SETTINGS_MENU_FOLDED)).toBe(
      FOLD_SPELLING.no,
    )
  },
}

export const メニューの下端に留まる: Story = {
  parameters: { screen: { width: 1280, height: 560 } },
  play: async ({ canvasElement }) => {
    const side = theSide(canvasElement)
    const menu = side.querySelector<HTMLElement>(
      '[data-slot="settings-menu"]',
    ) as HTMLElement
    const fold = within(side).getByRole('button', { name: FOLD_THE_MENU })

    await expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight)

    const before = fold.getBoundingClientRect().top

    menu.scrollTop = menu.scrollHeight

    await waitFor(() => expect(fold.getBoundingClientRect().top).toBe(before))
    await expect(fold.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      window.innerHeight,
    )
  },
}

export const メニューを畳んだ形: Story = {
  beforeEach: () => {
    document.cookie = storingCookie(SETTINGS_MENU_FOLDED, FOLD_SPELLING.yes)

    return () => {
      document.cookie = forgettingCookie(SETTINGS_MENU_FOLDED)
    }
  },
  play: async ({ canvasElement }) => {
    const side = within(theSide(canvasElement))

    await expect(theSide(canvasElement).getBoundingClientRect().width).toBe(40)
    await expect(side.getByRole('link', { name: 'ログ' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(
      side.getByRole('button', { name: OPEN_THE_MENU }),
    ).toBeVisible()
  },
}

function nameSaid(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-slot="rail-name"]')
}

async function saysBeside(control: HTMLElement, name: string): Promise<void> {
  await waitFor(() => {
    const names = document.querySelectorAll<HTMLElement>(
      '[data-slot="rail-name"]',
    )

    expect(names).toHaveLength(1)
    expect(names[0]).toHaveTextContent(name)

    const said = names[0].getBoundingClientRect()
    const held = control.getBoundingClientRect()

    expect(said.left).toBeGreaterThanOrEqual(held.right)
    expect(
      Math.abs((said.top + said.bottom) / 2 - (held.top + held.bottom) / 2),
    ).toBeLessThanOrEqual(2)
  })
}

export const 畳んだメニューは名前を言う: Story = {
  beforeEach: () => {
    document.cookie = storingCookie(SETTINGS_MENU_FOLDED, FOLD_SPELLING.yes)

    return () => {
      document.cookie = forgettingCookie(SETTINGS_MENU_FOLDED)
    }
  },
  play: async ({ canvasElement }) => {
    const side = within(theSide(canvasElement))
    const encode = side.getByRole('link', { name: 'エンコード' })
    const system = side.getByRole('link', { name: 'システム' })
    const open = side.getByRole('button', { name: OPEN_THE_MENU })

    for (const control of [encode, system, open]) {
      await expect(control).not.toHaveAttribute('title')
    }

    await userEvent.hover(encode)
    await saysBeside(encode, 'エンコード')

    await userEvent.hover(system)
    await saysBeside(system, 'システム')

    await userEvent.hover(open)
    await saysBeside(open, OPEN_THE_MENU)

    await userEvent.unhover(open)
    await waitFor(() => expect(nameSaid()).toBeNull())

    encode.focus()
    await saysBeside(encode, 'エンコード')
  },
}

export const 電話: Story = {
  parameters: ON_A_PHONE,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const failed = within(rowOf(canvasElement, FAILED_LINE))

    await expect(rowsOf(canvasElement)).toHaveLength(LOG_LINES.length)
    await expect(failed.getByText('19:14:59')).toBeVisible()
    await expect(
      failed.getByRole('link', {
        name: new RegExp(`^${WEEKEND_DRAMA.label}`),
      }),
    ).toBeVisible()
    await expect(
      canvasElement.querySelector('[data-slot="phone-bar-title"]'),
    ).toHaveTextContent('ログ')
    await expect(shownTrigger(canvasElement, /^絞り込み/)).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    await expect(
      canvas
        .getAllByRole('button', { name: EXPORT })
        .filter((one) => one.getClientRects().length > 0),
    ).toHaveLength(1)
    await expect(
      canvas.queryByRole('button', { name: FOLD_THE_MENU }),
    ).toBeNull()
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      window.innerWidth,
    )
  },
}

export const 電話_空: Story = {
  ...空,
  parameters: ON_A_PHONE,
}

export const 電話_絞り込みで0件: Story = {
  ...絞り込みで0件,
  parameters: ON_A_PHONE,
}

export const 電話_行を開く: Story = {
  parameters: ON_A_PHONE,
  play: async ({ canvasElement }) => {
    const row = await openTheFailure(canvasElement)
    const exception = row.getByRole('region', { name: '例外' })

    await expect(row.getByText('19:14:59.402')).toBeVisible()
    await expect(row.getByText('19:14:59.402').parentElement).toHaveTextContent(
      `${FAILED_LINE.category} · 19:14:59.402`,
    )
    await expect(exception.scrollWidth).toBeGreaterThan(exception.clientWidth)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      window.innerWidth,
    )
  },
}

export const 電話_絞り込みを開く: Story = {
  parameters: ON_A_PHONE,
  play: async ({ canvasElement }) => {
    const filters = shownTrigger(canvasElement, /^絞り込み/)

    await userEvent.click(filters)
    await expect(filters).toHaveAttribute('aria-expanded', 'true')
    await expect(
      shownTrigger(canvasElement, /^サービス/, 'combobox'),
    ).toBeVisible()

    await leaveInfo(canvasElement)

    await expect(shownTrigger(canvasElement, /^レベル/)).toHaveAccessibleName(
      'レベル WARN・ERROR',
    )
    await waitFor(() =>
      expect(levelsShown(canvasElement)).not.toContain('information'),
    )
  },
}

export const 電話_日時を指定: Story = {
  ...日時を指定,
  parameters: ON_A_PHONE,
  play: async (context) => {
    await userEvent.click(shownTrigger(context.canvasElement, /^絞り込み/))
    await 日時を指定.play?.(context)
  },
}

export const 電話_エクスポートのメニュー: Story = {
  ...エクスポートのメニュー,
  parameters: ON_A_PHONE,
}

export const 電話_エクスポートのメニュー_大きすぎる: Story = {
  ...エクスポートのメニュー_大きすぎる,
  parameters: ON_A_PHONE,
}

export const 電話_driverを読めない: Story = {
  ...driverを読めない,
  parameters: ON_A_PHONE,
}

export const 電話_新しい行: Story = {
  ...新しい行,
  parameters: ON_A_PHONE,
}

export const 電話_長い番組名: Story = {
  ...長い番組名,
  parameters: ON_A_PHONE,
}

export const 電話_録画のチップ: Story = {
  ...録画のチップ,
  parameters: ON_A_PHONE,
}

const NEWER_SOON_MS = 120

const FIFTY: LogPage = { lines: LONG_LOG, more: true }

const NEWEST = LONG_LOG[0].id

const OLDEST = LONG_LOG[LONG_LOG.length - 1].id

const NOTHING_READ: LogPageRead = { state: 'ok', lines: [], more: false }

const RETENTION_REFUSED =
  '保存期間を変更できませんでした。時間をおいてからもう一度お試しください。'

function numbered(from: number, count: number, at: string): LogLine[] {
  return Array.from({ length: count }, (_, nth) => ({
    ...LOG_LINES[1],
    id: from - nth,
    at: secondsFrom(at, -nth),
  }))
}

function secondsFrom(at: string, seconds: number): string {
  return new Date(Date.parse(at) + seconds * 1000).toISOString()
}

const NEWEST_AT = LONG_LOG[0].at

const OLDEST_AT = LONG_LOG[LONG_LOG.length - 1].at

const STORED_LATE: LogLine = {
  ...LOG_LINES[0],
  id: NEWEST + 1,
  at: secondsFrom(LONG_LOG[2].at, -1),
}

function Connected({
  page,
  onReadLines,
  onKeepFor = async () => ({ state: 'ok' }),
  onMeasureExport = async () => SMALL_EXPORT,
}: {
  page: LogPage
  onReadLines: LogsCarina['onReadLines']
  onKeepFor?: LogsCarina['onKeepFor']
  onMeasureExport?: LogsCarina['onMeasureExport']
}) {
  return (
    <LogsHere
      page={page}
      filter={EVERYTHING}
      retentionDays={null}
      driverReadable
      carina={{ onReadLines, onKeepFor, onMeasureExport }}
      newerEveryMs={NEWER_SOON_MS}
    />
  )
}

const readsTwoNewerOnce = fn<LogsCarina['onReadLines']>(async (_, from) =>
  from.after === NEWEST
    ? {
        state: 'ok',
        lines: numbered(NEWEST + 2, 2, secondsFrom(NEWEST_AT, 2)),
        more: false,
      }
    : NOTHING_READ,
)

const readsOneStoredLate = fn<LogsCarina['onReadLines']>(async (_, from) =>
  from.after === NEWEST
    ? { state: 'ok', lines: [STORED_LATE], more: false }
    : NOTHING_READ,
)

const arrival = { letIn: false }

const readsTwoNewerOnceLetIn = fn<LogsCarina['onReadLines']>(async (_, from) =>
  arrival.letIn && from.after === NEWEST
    ? {
        state: 'ok',
        lines: [
          ...numbered(NEWEST + 2, 1, secondsFrom(NEWEST_AT, 2)),
          STORED_LATE,
        ],
        more: false,
      }
    : NOTHING_READ,
)

const readsTheRest = fn<LogsCarina['onReadLines']>(async (_, from) =>
  from.before === OLDEST
    ? {
        state: 'ok',
        lines: numbered(OLDEST - 1, 8, secondsFrom(OLDEST_AT, -1)),
        more: false,
      }
    : NOTHING_READ,
)

const readsNothing = fn<LogsCarina['onReadLines']>(async () => NOTHING_READ)

const refusesToKeep = fn<LogsCarina['onKeepFor']>(async () => ({
  state: 'rejected',
  message: RETENTION_REFUSED,
}))

export const つないだ画面_先頭で足す: Story = {
  render: () => <Connected page={FIFTY} onReadLines={readsTwoNewerOnce} />,
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(rowsOf(canvasElement)).toHaveLength(LONG_LOG.length + 2),
    )
    await expect(rowsOf(canvasElement)[0]).toHaveAttribute(
      'data-log-line',
      String(NEWEST + 2),
    )
    await expect(readsTwoNewerOnce).toHaveBeenCalledWith(EVERYTHING, {
      after: NEWEST,
    })
    await waitFor(() =>
      expect(readsTwoNewerOnce).toHaveBeenLastCalledWith(EVERYTHING, {
        after: NEWEST + 2,
      }),
    )
    await expect(
      within(canvasElement).queryByRole('button', { name: /新しい行/ }),
    ).toBeNull()
  },
}

export const つないだ画面_離れているあいだはためる: Story = {
  render: () => <Connected page={FIFTY} onReadLines={readsTwoNewerOnceLetIn} />,
  beforeEach: () => {
    arrival.letIn = false
  },
  play: async ({ canvasElement }) => {
    const frame = awayFromTheTop(canvasElement)

    readsTwoNewerOnceLetIn.mockClear()
    await waitFor(() => expect(readsTwoNewerOnceLetIn).toHaveBeenCalled())
    arrival.letIn = true

    const newer = await within(canvasElement).findByRole('button', {
      name: '新しい行 2 件',
    })

    await expect(rowsOf(canvasElement)).toHaveLength(LONG_LOG.length)
    await expect(rowsOf(canvasElement)[0]).toHaveAttribute(
      'data-log-line',
      String(NEWEST),
    )

    await userEvent.click(newer)

    await waitFor(() => expect(frame.scrollTop).toBe(0))
    await waitFor(() =>
      expect(rowsOf(canvasElement)).toHaveLength(LONG_LOG.length + 2),
    )
    await expect(rowsOf(canvasElement)[0]).toHaveAttribute(
      'data-log-line',
      String(NEWEST + 2),
    )
    await expect(rowsOf(canvasElement)[4]).toHaveAttribute(
      'data-log-line',
      String(NEWEST + 1),
    )
    await expect(
      within(canvasElement).queryByRole('button', { name: /新しい行/ }),
    ).toBeNull()
  },
}

export const つないだ画面_遅れて届いた行は時刻の位置に入る: Story = {
  render: () => <Connected page={FIFTY} onReadLines={readsOneStoredLate} />,
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(rowsOf(canvasElement)).toHaveLength(LONG_LOG.length + 1),
    )
    await expect(
      rowsOf(canvasElement)
        .slice(0, 5)
        .map((row) => row.getAttribute('data-log-line')),
    ).toEqual(
      [NEWEST, NEWEST - 1, NEWEST - 2, NEWEST + 1, NEWEST - 3].map(String),
    )
    await waitFor(() =>
      expect(readsOneStoredLate).toHaveBeenLastCalledWith(EVERYTHING, {
        after: NEWEST + 1,
      }),
    )
  },
}

export const つないだ画面_続きを読む: Story = {
  render: () => <Connected page={FIFTY} onReadLines={readsTheRest} />,
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector<HTMLElement>(
      '[data-slot="log-frame"]',
    ) as HTMLElement

    frame.scrollTop = frame.scrollHeight

    await waitFor(() =>
      expect(rowsOf(canvasElement)).toHaveLength(LONG_LOG.length + 8),
    )
    await expect(readsTheRest).toHaveBeenCalledWith(EVERYTHING, {
      before: OLDEST,
    })
    await expect(
      canvasElement.querySelector('[data-slot="log-end"]'),
    ).toBeNull()
  },
}

export const つないだ画面_絞り込みはアドレスに書く: Story = {
  render: () => <Connected page={FIFTY} onReadLines={readsNothing} />,
  play: async ({ canvasElement }) => {
    getRouter().replace.mockClear()

    await leaveInfo(canvasElement)

    await waitFor(() =>
      expect(getRouter().replace).toHaveBeenLastCalledWith(
        '/settings/logs?level=warning&level=error',
        { scroll: false },
      ),
    )
  },
}

export const つないだ画面_保存期間を変えられない: Story = {
  render: () => (
    <Connected
      page={FIFTY}
      onReadLines={readsNothing}
      onKeepFor={refusesToKeep}
    />
  ),
  play: async ({ canvasElement }) => {
    const retention = within(canvasElement).getByRole('combobox', {
      name: '保存期間',
    })

    await userEvent.click(retention)
    await userEvent.click(await screen.findByRole('option', { name: '7 日' }))

    await expect(refusesToKeep).toHaveBeenLastCalledWith(7)
    await expect(
      await screen.findByText(saying(RETENTION_REFUSED)),
    ).toBeVisible()
    await waitFor(() => expect(retention).toHaveTextContent('無期限'))
  },
}

function HandedThePageAgain() {
  const [handed, setHanded] = useState({ page: FIFTY, times: 1 })

  return (
    <div data-page-handed={handed.times} className="contents">
      <Connected
        page={handed.page}
        onReadLines={readsTheRest}
        onKeepFor={async () => {
          setHanded((now) => ({ page: { ...FIFTY }, times: now.times + 1 }))

          return { state: 'ok' }
        }}
      />
    </div>
  )
}

export const つないだ画面_保存期間を変えても読んだ行は残る: Story = {
  render: () => <HandedThePageAgain />,
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector<HTMLElement>(
      '[data-slot="log-frame"]',
    ) as HTMLElement

    frame.scrollTop = frame.scrollHeight

    await waitFor(() =>
      expect(rowsOf(canvasElement)).toHaveLength(LONG_LOG.length + 8),
    )

    frame.scrollTop = 0

    await userEvent.click(
      within(canvasElement).getByRole('combobox', { name: '保存期間' }),
    )
    await userEvent.click(await screen.findByRole('option', { name: '7 日' }))

    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-page-handed="2"]'),
      ).not.toBeNull(),
    )
    await waitFor(() =>
      expect(rowsOf(canvasElement)).toHaveLength(LONG_LOG.length + 8),
    )
  },
}

const measuresLater = fn<LogsCarina['onMeasureExport']>(
  () =>
    new Promise((settle) => {
      setTimeout(() => settle(SMALL_EXPORT), 300)
    }),
)

export const つないだ画面_エクスポートを開くと数える: Story = {
  render: () => (
    <Connected
      page={FIFTY}
      onReadLines={readsNothing}
      onMeasureExport={measuresLater}
    />
  ),
  play: async ({ canvasElement }) => {
    measuresLater.mockClear()

    const menu = within(await openTheExport(canvasElement))

    await expect(measuresLater).toHaveBeenCalledWith(EVERYTHING)
    await expect(menu.getByText(EXPORT_COUNTING)).toBeVisible()
    await waitFor(() =>
      expect(menu.getByText('1,234 行・346 KB')).toBeVisible(),
    )
    await expect(
      menu.getByRole('menuitem', { name: EXPORT_AS_IS }),
    ).toHaveAttribute('href', PLAIN_HREF)
  },
}

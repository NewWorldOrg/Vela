import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, userEvent, within } from 'storybook/test'

import { AppTabBar } from '@/app/(app)/_shell/app-tab-bar'
import { AppTopBar } from '@/app/(app)/_shell/app-top-bar'
import { AppFrame } from '@/components/vela/app-frame'
import { ScreenMain } from '@/components/vela/screen-main'
import { TabBadge } from '@/components/vela/tab-bar'
import { PageHeading } from '@/components/vela/page-heading'
import { TintPanel } from '@/components/vela/tint-panel'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

const PHONE = { width: 390, height: 844 }
const HOME_BAR = 34

const meta = {
  title: 'Components/ナビゲーション/タブバー',
  parameters: {
    layout: 'fullscreen',
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/recordings/1266' },
    },
  },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

function Shell({
  homeBar = 0,
  conflicts,
}: {
  homeBar?: number
  conflicts?: number
}) {
  return (
    <div style={{ '--safe-bottom': `${homeBar}px` } as React.CSSProperties}>
      <AppFrame>
        <AppTopBar />
        <ScreenMain className="px-[calc(18rem/16)] pt-4">
          <PageHeading>ライブラリ</PageHeading>
          <TintPanel
            tint="lavender"
            className="mt-3.5 flex h-[1400px] items-end justify-center pb-4 text-body text-ink-2"
          >
            <span data-testid="the-last-line">いちばん下の行</span>
          </TintPanel>
        </ScreenMain>
        <AppTabBar
          conflicts={
            conflicts ? (
              <TabBadge count={conflicts} saying={`競合 ${conflicts} 件`} />
            ) : undefined
          }
        />
      </AppFrame>
    </div>
  )
}

function tabBarOf(canvasElement: HTMLElement): HTMLElement {
  const found = canvasElement.querySelector('[data-slot="tab-bar"]')

  if (!(found instanceof HTMLElement)) {
    throw new Error('the tab bar is not on the page')
  }

  return found
}

async function showsTheTabs(canvasElement: HTMLElement): Promise<void> {
  const bar = tabBarOf(canvasElement)

  await expect(bar).toBeVisible()
  await expect(
    within(canvasElement).queryByRole('link', { name: 'ライブ' }),
  ).not.toBeNull()

  const inTheTopBar = canvasElement.querySelector('[data-slot="global-nav"]')
  await expect(inTheTopBar).not.toBeVisible()
}

async function showsTheTopBar(canvasElement: HTMLElement): Promise<void> {
  await expect(tabBarOf(canvasElement)).not.toBeVisible()
  await expect(
    canvasElement.querySelector('[data-slot="global-nav"]'),
  ).toBeVisible()
  await expect(
    canvasElement.querySelector('[data-slot="settings-link"]'),
  ).toBeVisible()
}

export const 電話: Story = {
  render: () => <Shell />,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await showsTheTabs(canvasElement)

    const bar = tabBarOf(canvasElement)
    const links = within(bar).getAllByRole('link')

    await expect(links.map((link) => link.textContent)).toEqual([
      '番組表',
      'ライブ',
      'ライブラリ',
      '予約',
      '設定',
    ])
    await expect(
      within(bar).getByRole('link', { current: 'page' }),
    ).toHaveTextContent('ライブラリ')

    for (const link of links) {
      const box = link.getBoundingClientRect()
      await expect(box.width).toBeGreaterThanOrEqual(44)
      await expect(box.height).toBeGreaterThanOrEqual(44)
    }

    await expect(bar.getBoundingClientRect().bottom).toBe(window.innerHeight)
  },
}

export const ホームバーのある電話: Story = {
  render: () => <Shell homeBar={HOME_BAR} />,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const bar = tabBarOf(canvasElement)

    for (const link of within(bar).getAllByRole('link')) {
      await expect(link.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        window.innerHeight - HOME_BAR,
      )
    }

    const frame = canvasElement.querySelector('[data-slot="app-frame"]')
    await expect(parseFloat(getComputedStyle(frame!).paddingBottom)).toBe(
      bar.getBoundingClientRect().height,
    )

    window.scrollTo(0, document.documentElement.scrollHeight)

    const last = within(canvasElement).getByTestId('the-last-line')
    await expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      bar.getBoundingClientRect().top,
    )
    window.scrollTo(0, 0)
  },
}

const SIDEWAYS = { width: 844, height: 390 }

export const 横向きの電話: Story = {
  render: () => <Shell />,
  parameters: {
    screen: SIDEWAYS,
    coarse: true,
    nextjs: { appDirectory: true, navigation: { pathname: '/library' } },
  },
  play: async ({ canvasElement }) => {
    const rail = tabBarOf(canvasElement)
    const box = rail.getBoundingClientRect()

    await expect(rail).toBeVisible()
    await expect(box.left).toBe(0)
    await expect(box.top).toBe(0)
    await expect(box.height).toBe(window.innerHeight)
    await expect(box.width).toBeLessThan(100)

    const links = within(rail).getAllByRole('link')

    await expect(links.map((link) => link.textContent)).toEqual([
      '番組表',
      'ライブ',
      'ライブラリ',
      '予約',
      '設定',
    ])

    for (const link of links) {
      await expect(link.getBoundingClientRect().height).toBeGreaterThanOrEqual(
        44,
      )
    }

    await expect(
      canvasElement.querySelector('[data-slot="global-nav"]'),
    ).not.toBeVisible()
    await expect(
      canvasElement.querySelector('[data-slot="phone-bar-title"]'),
    ).toHaveTextContent('ライブラリ')

    const bar = canvasElement
      .querySelector('[data-slot="top-bar"]')!
      .getBoundingClientRect()

    await expect(bar.left).toBeGreaterThanOrEqual(box.right - 1)
  },
}

export const 幅599: Story = {
  render: () => <Shell />,
  parameters: { screen: { width: 599, height: 900 } },
  play: async ({ canvasElement }) => {
    await showsTheTabs(canvasElement)
  },
}

export const 幅600: Story = {
  render: () => <Shell />,
  parameters: { screen: { width: 600, height: 900 } },
  play: async ({ canvasElement }) => {
    await showsTheTopBar(canvasElement)
  },
}

export const 広い窓: Story = {
  render: () => <Shell />,
  parameters: { screen: { width: 1280, height: 800 } },
  play: async ({ canvasElement }) => {
    await showsTheTopBar(canvasElement)
    await expect(
      within(canvasElement).getByRole('link', { current: 'page' }),
    ).toHaveTextContent('ライブラリ')

    const search = within(canvasElement).getByRole('search', {
      name: '番組を検索',
    })
    const glass = search.querySelector('svg')!
    const { left, top, width, height } = glass.getBoundingClientRect()

    glass.style.pointerEvents = 'auto'

    const topmost = document.elementFromPoint(
      left + width / 2,
      top + height / 2,
    )

    glass.style.pointerEvents = ''

    await expect(
      glass.contains(topmost),
      '検索欄の虫眼鏡が欄の地の下に隠れずに描かれている',
    ).toBe(true)
  },
}

export const 電話の設定の中: Story = {
  render: () => <Shell />,
  parameters: {
    screen: PHONE,
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/tuners' },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(tabBarOf(canvasElement)).getByRole('link', { current: 'page' }),
    ).toHaveTextContent('設定')
    await expect(
      canvasElement.querySelector('[data-slot="phone-bar-title"]'),
    ).toHaveTextContent('チューナー')
    await expect(
      within(canvasElement).getByRole('link', { name: '設定へ' }),
    ).toHaveAttribute('href', '/settings')
  },
}

export const 電話では上の帯が画面の名前を言う: Story = {
  render: () => <Shell />,
  parameters: {
    screen: PHONE,
    nextjs: { appDirectory: true, navigation: { pathname: '/library' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const title = canvasElement.querySelector('[data-slot="phone-bar-title"]')

    await expect(title).toHaveTextContent('ライブラリ')
    await expect(parseFloat(getComputedStyle(title!).fontSize)).toBe(22)
    await expect(
      canvasElement.querySelector('[data-slot="brand"]'),
    ).not.toBeVisible()
    await expect(
      canvasElement.querySelector('[data-slot="phone-bar-back"]'),
    ).toBeNull()

    const theme = canvas.getByRole('button', { name: 'テーマ' })
    const box = theme.getBoundingClientRect()

    await expect(box.width).toBeGreaterThanOrEqual(40)
    await expect(box.right).toBeLessThanOrEqual(window.innerWidth - 12)
  },
}

export const 開いているタブをもう一度押すと上へ戻る: Story = {
  render: () => <Shell />,
  parameters: {
    screen: PHONE,
    nextjs: { appDirectory: true, navigation: { pathname: '/library' } },
  },
  play: async ({ canvasElement }) => {
    window.scrollTo(0, 600)
    await expect(window.scrollY).toBeGreaterThan(0)

    await userEvent.click(
      within(tabBarOf(canvasElement)).getByRole('link', { name: 'ライブラリ' }),
    )

    await expect(window.scrollY).toBe(0)
  },
}

export const 予約のタブは競合を数える: Story = {
  render: () => <Shell conflicts={2} />,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const bar = within(tabBarOf(canvasElement))
    const reservations = bar.getByRole('link', { name: /予約/ })
    const badge = reservations.querySelector('[data-slot="tab-badge"]')

    await expect(reservations).toHaveAccessibleName('録画 競合 2 件')
    await expect(badge).toBeVisible()

    const icon = reservations.querySelector('svg')!.getBoundingClientRect()
    const mark = badge!.getBoundingClientRect()

    await expect(mark.left).toBeGreaterThan(icon.left)
    await expect(mark.bottom).toBeLessThanOrEqual(
      reservations.getBoundingClientRect().top + icon.height + 10,
    )
  },
}

export const プレイヤーが窓いっぱいのあいだは消える: Story = {
  render: () => (
    <>
      <Shell />
      <div
        data-fill="true"
        className="fixed inset-0 z-[60] bg-[#0f0e12]"
        aria-hidden="true"
      />
    </>
  ),
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await expect(getComputedStyle(tabBarOf(canvasElement)).display).toBe('none')
  },
}

function Fields() {
  return (
    <div className="grid gap-3 p-4">
      <Input aria-label="番組名" defaultValue="忍たま乱太郎" />
      <Textarea aria-label="メモ" defaultValue="毎日 18:50" />
      <label className="text-sub">
        並び
        <select className="ml-2 h-11 text-sub" defaultValue="new">
          <option value="new">新しい順</option>
          <option value="old">古い順</option>
        </select>
      </label>
    </div>
  )
}

async function fieldSizes(canvasElement: HTMLElement): Promise<number[]> {
  return [...canvasElement.querySelectorAll('input, textarea, select')].map(
    (field) => parseFloat(getComputedStyle(field).fontSize),
  )
}

export const 電話の入力欄: Story = {
  render: () => <Fields />,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    for (const size of await fieldSizes(canvasElement)) {
      await expect(size).toBeGreaterThanOrEqual(16)
    }
  },
}

export const 横向きの電話の入力欄: Story = {
  render: () => <Fields />,
  parameters: { screen: { width: 844, height: 390 }, coarse: true },
  play: async ({ canvasElement }) => {
    for (const size of await fieldSizes(canvasElement)) {
      await expect(size).toBeGreaterThanOrEqual(16)
    }
  },
}

export const 広い窓の入力欄: Story = {
  render: () => <Fields />,
  parameters: { screen: { width: 1280, height: 800 } },
  play: async ({ canvasElement }) => {
    for (const size of await fieldSizes(canvasElement)) {
      await expect(size).toBeLessThan(16)
    }
  },
}

function Steps() {
  return (
    <div className="grid gap-1 p-4 text-ink">
      <p data-step="body" className="text-body">
        本文
      </p>
      <p data-step="micro" className="text-micro">
        札
      </p>
    </div>
  )
}

function stepSize(canvasElement: HTMLElement, step: string): number {
  const found = canvasElement.querySelector(`[data-step="${step}"]`)

  if (!(found instanceof HTMLElement)) {
    throw new Error(`${step} is not drawn`)
  }

  return parseFloat(getComputedStyle(found).fontSize)
}

export const 電話の文字の段: Story = {
  render: () => <Steps />,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await expect(stepSize(canvasElement, 'body')).toBe(14)
    await expect(stepSize(canvasElement, 'micro')).toBe(11)
  },
}

export const 広い窓の文字の段: Story = {
  render: () => <Steps />,
  parameters: { screen: { width: 1280, height: 800 } },
  play: async ({ canvasElement }) => {
    await expect(stepSize(canvasElement, 'body')).toBe(14)
    await expect(stepSize(canvasElement, 'micro')).toBe(11)
  },
}

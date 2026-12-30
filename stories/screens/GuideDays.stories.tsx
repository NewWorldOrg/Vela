import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { getRouter } from '@storybook/nextjs/navigation.mock'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import type { GuideDayPrograms, ReadGuideDay } from '@/lib/guide-day-read'
import { hourPxIn } from '@/lib/guide-metrics'
import { addressWith } from '@/lib/path'
import { COLLECTION_FIXTURES } from '@/repository/collection.fixtures'
import type { Program } from '@/repository/programs'
import type { ReservationWrite } from '@/repository/reservations'
import { GuideView } from '@/components/guide/guide-view'
import { fastForward } from '@/stories/after-the-arrival'
import {
  CHANNELS_IN_A_ROW,
  daysAround,
  FIFTEEN_DAYS,
  guideOpenedOn,
  OVERNIGHT,
  overnightId,
  programsOn,
  readOn,
  TODAY,
} from '@/stories/fixtures/days-in-a-row'
import { writtenFromNow } from '@/stories/fixtures/reservations-from-now'
import { inTheApp } from '@/stories/frames'
import { PHONE } from '@/stories/rows-as-cards'
import { saying } from '@/stories/saying'
import { stopping } from '@/stories/fixtures/stopping-a-recording'

const asked: string[] = []

const extrasAsked: string[][] = []

const A_LAPTOP = { width: 1280, height: 720 }

const SIDEWAYS_PHONE = { width: 844, height: 390 }

const TOMORROW = FIFTEEN_DAYS[TODAY + 1]

const reading =
  (
    read: (kind: string, date: string) => Promise<GuideDayPrograms>,
  ): ReadGuideDay =>
  async (kind, date) => {
    asked.push(date)

    return read(kind, date)
  }

const meta = {
  title: 'Screens/番組表/日のつながり',
  component: GuideView,
  parameters: {
    layout: 'fullscreen',
    nextjs: { appDirectory: true, navigation: { pathname: '/guide' } },
    screen: A_LAPTOP,
  },
  args: {
    guide: guideOpenedOn(TODAY),
    collection: writtenFromNow(COLLECTION_FIXTURES),
    onCollectNow: async () => ({ state: 'started' as const, streams: 7 }),
    onRebuild: async () => ({ state: 'ok' as const, discarded: 3521 }),
    onReserve: async (): Promise<ReservationWrite> => ({ state: 'ok' }),
    onCancel: async (): Promise<ReservationWrite> => ({ state: 'ok' }),
    onRevise: async (): Promise<ReservationWrite> => ({ state: 'ok' }),
    onStop: stopping,
    onReadExtras: async (...of: string[]) => {
      extrasAsked.push(of)

      return { items: [], related: [] }
    },
    onReadDay: reading(readOn),
  },
  decorators: [inTheApp],
  beforeEach: () => {
    asked.length = 0
    extrasAsked.length = 0
    window.history.replaceState(
      null,
      '',
      addressWith(window.location.pathname, window.location.search, {
        date: null,
      }),
    )
  },
} satisfies Meta<typeof GuideView>

export default meta
type Story = StoryObj<typeof meta>

const openedOn = (nth: number) => ({
  nextjs: { navigation: { query: { date: FIFTEEN_DAYS[nth].date } } },
})

const hourPx = (): number => hourPxIn(document)

const dayPx = (): number => 24 * hourPx()

function partOf(canvasElement: HTMLElement, selector: string): HTMLElement {
  const part = canvasElement.querySelector<HTMLElement>(selector)

  if (part === null) {
    throw new Error(`the guide has no ${selector}`)
  }

  return part
}

const scrollerOf = (canvasElement: HTMLElement): HTMLElement =>
  partOf(canvasElement, '[data-guide-scroll]')

const toolsOf = (canvasElement: HTMLElement): ReturnType<typeof within> =>
  within(partOf(canvasElement, '[data-slot="guide-tools"]'))

async function gridIsDrawn(canvasElement: HTMLElement): Promise<void> {
  await waitFor(
    () => {
      fastForward(canvasElement.ownerDocument)
      expect(
        canvasElement.querySelector('[data-guide-measured]'),
      ).not.toBeNull()
      expect(canvasElement.querySelector('[data-guide-opening]')).toBeNull()
      expect(
        canvasElement.querySelector('[data-guide-group].invisible'),
      ).toBeNull()
    },
    { timeout: 5000 },
  )
}

async function sits(scroller: HTMLElement, top: number): Promise<void> {
  await waitFor(() =>
    expect(Math.abs(scroller.scrollTop - top)).toBeLessThanOrEqual(1),
  )
}

async function daysAreRead(...days: number[]): Promise<void> {
  await waitFor(() => {
    for (const nth of days) {
      expect(asked).toContain(FIFTEEN_DAYS[nth].date)
    }
  })
}

const cellsTitled = (
  canvasElement: HTMLElement,
  title: string,
): HTMLElement[] =>
  Array.from(
    canvasElement.querySelectorAll<HTMLElement>('[data-opens="program-panel"]'),
  ).filter((cell) => cell.textContent?.includes(title))

const noteOf = (
  canvasElement: HTMLElement,
  standing: string,
): HTMLElement | null =>
  canvasElement.querySelector<HTMLElement>(
    `[data-guide-day-note="${standing}"]`,
  )

const dateInTheAddress = (): string | null =>
  new URLSearchParams(window.location.search).get('date')

const rested = (): Promise<void> =>
  new Promise((after) => setTimeout(after, 500))

export const 朝4時をまたいで続く: Story = {
  args: { guide: guideOpenedOn(TODAY + 1) },
  parameters: openedOn(TODAY + 1),
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const scroller = scrollerOf(canvasElement)
    const opened = (TODAY + 1) * dayPx()

    await sits(scroller, opened)
    await daysAreRead(TODAY)

    scroller.scrollTop = opened - 2 * hourPx()

    await waitFor(() =>
      expect(
        cellsTitled(canvasElement, OVERNIGHT.title)[0].offsetTop,
      ).toBeLessThan(opened),
    )
    await expect(cellsTitled(canvasElement, OVERNIGHT.title)).toHaveLength(1)

    const [night] = cellsTitled(canvasElement, OVERNIGHT.title)

    await expect(night.offsetTop).toBeCloseTo(opened - 1.25 * hourPx() + 2, 0)
    await expect(night.offsetHeight).toBeCloseTo(2 * hourPx() - 4, 0)
    await expect(
      canvasElement.querySelectorAll(
        `[data-slot="reserve-plus"][aria-label="${OVERNIGHT.title}を予約"]`,
      ),
    ).toHaveLength(1)

    const starts = within(canvasElement).getAllByText(
      (_, part) =>
        part?.matches('[data-guide-day-starts]') === true &&
        part.textContent === TOMORROW.label,
    )

    await expect(starts).toHaveLength(1)
    await expect(starts[0]).toBeVisible()
  },
}

export const 日付と住所は真ん中の日に合わせる: Story = {
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const scroller = scrollerOf(canvasElement)
    const tools = toolsOf(canvasElement)
    const entries = window.history.length
    const heading = partOf(canvasElement, '[data-guide-heading]').parentElement!
    const half = (scroller.clientHeight - heading.offsetHeight) / 2
    const seam = (TODAY + 1) * dayPx() - half

    await expect(dateInTheAddress()).toBeNull()

    scroller.scrollTop = seam - 4
    await rested()
    await expect(tools.getByText(FIFTEEN_DAYS[TODAY].label)).toBeVisible()
    await expect(dateInTheAddress()).toBeNull()

    scroller.scrollTop = seam + 4
    await expect(await tools.findByText(TOMORROW.label)).toBeVisible()
    await waitFor(() => expect(dateInTheAddress()).toBe(TOMORROW.date))
    await expect(tools.queryByRole('button', { name: '現在時刻' })).toBeNull()

    scroller.scrollTop = seam - 4
    await waitFor(() => expect(dateInTheAddress()).toBeNull())
    await expect(tools.getByRole('button', { name: '現在時刻' })).toBeVisible()

    await expect(window.history.length).toBe(entries)
    await expect(getRouter().replace).not.toHaveBeenCalled()
    await expect(getRouter().refresh).not.toHaveBeenCalled()
  },
}

const stayHere = (event: Event): void => event.preventDefault()

export const 移る先を押したあとは住所を書き換えない: Story = {
  beforeEach: () => {
    window.addEventListener('click', stayHere, { capture: true })

    return () =>
      window.removeEventListener('click', stayHere, { capture: true })
  },
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)
    await userEvent.click(
      within(canvasElement).getByRole('link', { name: 'ライブ' }),
    )

    scrollerOf(canvasElement).scrollTop += dayPx()

    await expect(
      await toolsOf(canvasElement).findByText(TOMORROW.label),
    ).toBeVisible()
    await rested()
    await expect(dateInTheAddress()).toBeNull()
  },
}

export const 前の日と次の日は同じ時刻へ移る: Story = {
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const scroller = scrollerOf(canvasElement)
    const tools = toolsOf(canvasElement)
    const opened = scroller.scrollTop

    await userEvent.click(tools.getByRole('button', { name: '次の日' }))
    await expect(scroller.scrollTop).toBeCloseTo(opened + dayPx(), 0)
    await expect(await tools.findByText(TOMORROW.label)).toBeVisible()

    await userEvent.click(tools.getByRole('button', { name: '次の日' }))
    await expect(scroller.scrollTop).toBeCloseTo(opened + 2 * dayPx(), 0)

    await userEvent.click(await tools.findByRole('button', { name: '今日' }))
    await expect(scroller.scrollTop).toBeCloseTo(opened, 0)
  },
}

export const 両端の日で止まる: Story = {
  args: { guide: guideOpenedOn(FIFTEEN_DAYS.length - 1) },
  parameters: openedOn(FIFTEEN_DAYS.length - 1),
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const scroller = scrollerOf(canvasElement)
    const tools = toolsOf(canvasElement)

    await expect(tools.getByRole('button', { name: '次の日' })).toBeDisabled()
    scroller.scrollTop = scroller.scrollHeight
    await rested()
    await expect(
      tools.getByText(FIFTEEN_DAYS[FIFTEEN_DAYS.length - 1].label),
    ).toBeVisible()

    scroller.scrollTop = 0
    await expect(await tools.findByText(FIFTEEN_DAYS[0].label)).toBeVisible()
    await expect(tools.getByRole('button', { name: '前の日' })).toBeDisabled()
  },
}

export const 通り過ぎた日は読まない: Story = {
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)
    await rested()

    const scroller = scrollerOf(canvasElement)
    const opened = scroller.scrollTop

    asked.length = 0

    for (let step = 1; step <= 20; step += 1) {
      scroller.scrollTop = opened - (step / 20) * 5 * dayPx()
      await new Promise((painted) => requestAnimationFrame(painted))
    }

    await daysAreRead(TODAY - 5)
    await rested()

    for (const nth of [TODAY - 1, TODAY - 2, TODAY - 3]) {
      await expect(asked).not.toContain(FIFTEEN_DAYS[nth].date)
    }

    await expect(new Set(asked).size).toBe(asked.length)
  },
}

export const 一度読んだ日は読み直さない: Story = {
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const tools = toolsOf(canvasElement)

    await userEvent.click(tools.getByRole('button', { name: '次の日' }))
    await daysAreRead(TODAY + 1)
    await rested()
    await userEvent.click(tools.getByRole('button', { name: '前の日' }))
    await rested()
    await userEvent.click(tools.getByRole('button', { name: '次の日' }))
    await rested()

    await expect(asked.filter((date) => date === TOMORROW.date)).toHaveLength(1)
    await expect(asked).not.toContain(FIFTEEN_DAYS[TODAY].date)
  },
}

export const 隣の日を読み込み中: Story = {
  args: {
    guide: guideOpenedOn(TODAY + 1),
    onReadDay: reading(() => new Promise(() => {})),
  },
  parameters: openedOn(TODAY + 1),
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const scroller = scrollerOf(canvasElement)

    scroller.scrollTop = (TODAY + 1) * dayPx() - 2.5 * hourPx()

    await waitFor(() => expect(noteOf(canvasElement, 'waiting')).not.toBeNull())
    await expect(
      within(noteOf(canvasElement, 'waiting')!).getByRole('status'),
    ).toHaveTextContent('読み込み中')
    await expect(
      cellsTitled(canvasElement, OVERNIGHT.title).length,
    ).toBeGreaterThan(0)
  },
}

const REFUSED = 'ただいま番組表を組み直しています。'

let refusing = true

export const 読み込めなかった日は再読み込みできる: Story = {
  args: {
    guide: guideOpenedOn(TODAY + 1),
    onReadDay: reading(async (kind, date) =>
      refusing ? { state: 'unread', message: REFUSED } : readOn(kind, date),
    ),
  },
  parameters: openedOn(TODAY + 1),
  beforeEach: () => {
    refusing = true
  },
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const scroller = scrollerOf(canvasElement)

    scroller.scrollTop = (TODAY + 1) * dayPx() - 5 * hourPx()

    await waitFor(() => expect(noteOf(canvasElement, 'failed')).not.toBeNull())

    const note = within(noteOf(canvasElement, 'failed')!)

    await expect(note.getByText(saying(REFUSED))).toBeVisible()
    await expect(
      cellsTitled(canvasElement, OVERNIGHT.title).length,
    ).toBeGreaterThan(0)

    const was = scroller.scrollTop

    refusing = false
    await userEvent.click(note.getByRole('button', { name: '再読み込み' }))

    await waitFor(() => expect(noteOf(canvasElement, 'failed')).toBeNull())
    await waitFor(() =>
      expect(cellsTitled(canvasElement, OVERNIGHT.title)).toHaveLength(1),
    )
    await expect(scroller.scrollTop).toBeCloseTo(was, 0)
  },
}

export const 読み込めなかった日: Story = {
  args: {
    guide: guideOpenedOn(TODAY + 1),
    onReadDay: reading(async () => ({ state: 'unread', message: REFUSED })),
  },
  parameters: openedOn(TODAY + 1),
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)
    scrollerOf(canvasElement).scrollTop = (TODAY + 1) * dayPx() - 3 * hourPx()
    await waitFor(() => expect(noteOf(canvasElement, 'failed')).not.toBeNull())
  },
}

export const 番組情報の無い日: Story = {
  args: {
    guide: guideOpenedOn(TODAY + 1),
    onReadDay: reading(async () => ({ state: 'ok', programs: [] })),
  },
  parameters: openedOn(TODAY + 1),
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)
    scrollerOf(canvasElement).scrollTop = (TODAY + 1) * dayPx() - 3 * hourPx()
    await waitFor(() => expect(noteOf(canvasElement, 'empty')).not.toBeNull())
    await expect(
      within(noteOf(canvasElement, 'empty')!).getByText(
        'この日の番組情報がありません',
      ),
    ).toBeVisible()
    await expect(
      cellsTitled(canvasElement, OVERNIGHT.title).length,
    ).toBeGreaterThan(0)
  },
}

export const 開いた日に番組情報が無くても隣の日は見られる: Story = {
  args: { guide: { ...guideOpenedOn(TODAY + 1), programs: [] } },
  parameters: openedOn(TODAY + 1),
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)
    await expect(
      within(noteOf(canvasElement, 'empty')!).getByText(
        'この日の番組情報がありません',
      ),
    ).toBeVisible()

    await daysAreRead(TODAY)
    scrollerOf(canvasElement).scrollTop = (TODAY + 1) * dayPx() - 3 * hourPx()
    await waitFor(() =>
      expect(
        cellsTitled(canvasElement, OVERNIGHT.title).length,
      ).toBeGreaterThan(0),
    )
  },
}

const SUB = CHANNELS_IN_A_ROW[1]

const withItsOwnOnTheSub = async (
  _kind: string,
  date: string,
): Promise<GuideDayPrograms> => ({
  state: 'ok',
  programs: [
    ...programsOn(date),
    {
      ...programsOn(date)[4],
      id: `${date}-sub`,
      channelId: SUB.id,
      title: '臨時の国会中継',
      startMin: 20 * 60,
      durationMin: 90,
    },
  ],
})

const headingsOf = (canvasElement: HTMLElement): HTMLElement[] =>
  Array.from(
    canvasElement.querySelectorAll<HTMLElement>('[data-guide-heading]'),
  )

const leftOf = (part: HTMLElement): number => part.getBoundingClientRect().left

export const 左に列が増えても見ていた列は動かない: Story = {
  args: {
    guide: guideOpenedOn(TODAY + 1),
    onReadDay: reading(withItsOwnOnTheSub),
  },
  parameters: { ...openedOn(TODAY + 1), screen: { width: 900, height: 720 } },
  render: function ReadWhenLet(args) {
    const [letting] = useState(() => {
      let open = (): void => undefined
      const until = new Promise<void>((resolve) => {
        open = resolve
      })

      return { open, until }
    })

    return (
      <>
        <GuideView
          {...args}
          onReadDay={async (kind, date, signal) => {
            await letting.until

            return args.onReadDay(kind, date, signal)
          }}
        />
        <button
          type="button"
          onClick={letting.open}
          className="tap-target fixed bottom-1 left-1 z-50 cursor-pointer rounded-full bg-surface px-3 py-1 text-sub"
        >
          届ける
        </button>
      </>
    )
  },
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const scroller = scrollerOf(canvasElement)
    const columns = headingsOf(canvasElement).length

    scroller.scrollLeft = 500
    await rested()

    const watched = () =>
      headingsOf(canvasElement).find((heading) =>
        heading.textContent?.includes('ひばりテレビ1'),
      )!
    const was = leftOf(watched())

    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '届ける' }),
    )
    await waitFor(() =>
      expect(headingsOf(canvasElement)).toHaveLength(columns + 1),
    )
    await rested()
    await expect(leftOf(watched())).toBeCloseTo(was, 0)

    await userEvent.click(
      toolsOf(canvasElement).getByRole('button', { name: '次の日' }),
    )
    await rested()
    await expect(headingsOf(canvasElement)).toHaveLength(columns + 1)
  },
}

const ROLLED = daysAround(1)

export const 朝4時に今日が替わっても見ている位置は動かない: Story = {
  render: function RollsOver(args) {
    const [rolled, roll] = useState(false)

    return (
      <>
        <GuideView
          {...args}
          guide={
            rolled
              ? {
                  ...guideOpenedOn(TODAY, ROLLED),
                  nowMin: 1,
                  nowLabel: '04:01',
                  nowToday: { min: 1, label: '04:01' },
                }
              : args.guide
          }
        />
        <button
          type="button"
          onClick={() => roll(true)}
          className="tap-target fixed bottom-1 left-1 z-50 cursor-pointer rounded-full bg-surface px-3 py-1 text-sub"
        >
          日を替える
        </button>
      </>
    )
  },
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const scroller = scrollerOf(canvasElement)
    const tools = toolsOf(canvasElement)

    scroller.scrollTop = (TODAY + 1) * dayPx() - 4 * hourPx()
    await daysAreRead(TODAY + 1)
    await waitFor(() =>
      expect(cellsTitled(canvasElement, OVERNIGHT.title)).toHaveLength(1),
    )
    await rested()

    const seenAt = () =>
      cellsTitled(canvasElement, OVERNIGHT.title)[0].getBoundingClientRect().top
    const was = seenAt()

    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '日を替える' }),
    )
    await expect(
      await tools.findByRole('button', { name: '今日' }),
    ).toBeVisible()
    await rested()

    await expect(tools.getByText(FIFTEEN_DAYS[TODAY].label)).toBeVisible()
    await expect(seenAt()).toBeCloseTo(was, 0)
    await waitFor(() =>
      expect(dateInTheAddress()).toBe(FIFTEEN_DAYS[TODAY].date),
    )
    await expect(
      partOf(canvasElement, '[data-now-line]').offsetTop,
    ).toBeCloseTo(TODAY * dayPx() + hourPx() / 60, 0)
  },
}

const BOOKED = {
  id: 'r-overnight',
  standing: 'scheduled' as const,
  priority: 0,
  marginBeforeSeconds: 0,
  marginAfterSeconds: 0,
  encodeWhenRecorded: false,
}

let booked = false

const withTheBooking = (date: string): Program[] =>
  programsOn(date).map((program) =>
    booked && program.id === overnightId(FIFTEEN_DAYS[TODAY + 1].date)
      ? { ...program, booking: BOOKED }
      : program,
  )

export const 予約のあと隣の日の印も新しくなる: Story = {
  args: {
    onReadDay: reading(async (_kind, date) => ({
      state: 'ok',
      programs: withTheBooking(date),
    })),
  },
  beforeEach: () => {
    booked = false
  },
  render: function ReadAgain(args) {
    const [guide, setGuide] = useState(args.guide)

    return (
      <>
        <GuideView {...args} guide={guide} />
        <button
          type="button"
          onClick={() => {
            booked = true
            setGuide(guideOpenedOn(TODAY, [...FIFTEEN_DAYS]))
          }}
          className="tap-target fixed bottom-1 left-1 z-50 cursor-pointer rounded-full bg-surface px-3 py-1 text-sub"
        >
          予約された
        </button>
      </>
    )
  },
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const scroller = scrollerOf(canvasElement)
    const seam = (TODAY + 2) * dayPx()

    await userEvent.click(
      toolsOf(canvasElement).getByRole('button', { name: '次の日' }),
    )
    scroller.scrollTop = seam - 3 * hourPx()
    await daysAreRead(TODAY + 1, TODAY + 2)
    await waitFor(() =>
      expect(
        cellsTitled(canvasElement, OVERNIGHT.title)[0].offsetHeight,
      ).toBeGreaterThan(1.5 * hourPx()),
    )

    const [night] = cellsTitled(canvasElement, OVERNIGHT.title)

    await expect(night.querySelector('[data-booking-mark]')).toBeNull()
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '予約された' }),
    )
    await waitFor(() =>
      expect(night.querySelector('[data-booking-mark]')).not.toBeNull(),
    )
    await expect(night.isConnected).toBe(true)
    await expect(cellsTitled(canvasElement, OVERNIGHT.title)).toHaveLength(1)
    await expect(scroller.scrollTop).toBeCloseTo(seam - 3 * hourPx(), 0)
  },
}

export const 朝4時すぎは日付と現在時刻が重ならない: Story = {
  args: {
    guide: { ...guideOpenedOn(TODAY), nowMin: 16, nowLabel: '04:16' },
  },
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    await expect(
      within(partOf(canvasElement, '[data-now-line]')).getByText('04:16'),
    ).toBeVisible()
    await expect(
      canvasElement.querySelector(
        `[data-guide-day-starts][datetime="${FIFTEEN_DAYS[TODAY].date}"]`,
      ),
    ).toBeNull()

    scrollerOf(canvasElement).scrollTop += dayPx()

    await waitFor(() =>
      expect(
        canvasElement.querySelector(
          `[data-guide-day-starts][datetime="${TOMORROW.date}"]`,
        ),
      ).not.toBeNull(),
    )
  },
}

export const 種別を替えても日と時刻はそのまま: Story = {
  render: function TurnsOver(args) {
    const [guide, setGuide] = useState(args.guide)

    return (
      <>
        <GuideView {...args} guide={guide} />
        <button
          type="button"
          onClick={() => {
            setGuide({
              ...guideOpenedOn(TODAY + 1),
              kind: 'bs',
              channels: CHANNELS_IN_A_ROW.slice(0, 6),
            })
          }}
          className="tap-target fixed bottom-1 left-1 z-50 cursor-pointer rounded-full bg-surface px-3 py-1 text-sub"
        >
          BS が届いた
        </button>
      </>
    )
  },
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const tools = toolsOf(canvasElement)

    await userEvent.click(tools.getByRole('button', { name: '現在時刻' }))
    await userEvent.click(tools.getByRole('button', { name: '次の日' }))
    await expect(await tools.findByText(TOMORROW.label)).toBeVisible()
    await rested()

    const was = scrollerOf(canvasElement).scrollTop

    await userEvent.click(tools.getByRole('button', { name: 'BS' }))
    await expect(getRouter().replace).toHaveBeenLastCalledWith(
      `/guide?kind=bs&date=${TOMORROW.date}`,
      { scroll: false },
    )

    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'BS が届いた' }),
    )
    await waitFor(() =>
      expect(headingsOf(canvasElement).length).toBeLessThan(6),
    )
    await gridIsDrawn(canvasElement)
    await sits(scrollerOf(canvasElement), was)
    await expect(tools.getByText(TOMORROW.label)).toBeVisible()
  },
}

export const 詳細はその番組の日で読む: Story = {
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)

    const scroller = scrollerOf(canvasElement)

    scroller.scrollTop = (TODAY + 1) * dayPx() + 2 * hourPx()
    await daysAreRead(TODAY + 1)
    await rested()

    const view = scroller.getBoundingClientRect()
    const cell = Array.from(
      canvasElement.querySelectorAll<HTMLElement>(
        '[data-opens="program-panel"]',
      ),
    ).find((one) => {
      const at = one.getBoundingClientRect()

      return at.top > view.top + 120 && at.left > view.left + 60
    })!

    await userEvent.click(cell)
    await waitFor(() => expect(extrasAsked).toHaveLength(1))
    await expect(extrasAsked[0][1]).toBe(TOMORROW.date)

    const panel = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog',
    )

    await expect(panel).toHaveTextContent(TOMORROW.label)
  },
}

export const 横向きの電話は1日のまま: Story = {
  args: { guide: guideOpenedOn(TODAY) },
  parameters: { screen: SIDEWAYS_PHONE, coarse: true },
  play: async ({ canvasElement }) => {
    await gridIsDrawn(canvasElement)
    await rested()

    const heading = partOf(canvasElement, '[data-guide-heading]').parentElement!

    await expect(scrollerOf(canvasElement).scrollHeight).toBeCloseTo(
      dayPx() + heading.offsetHeight,
      0,
    )
    await expect(asked).toEqual([])
    await expect(
      canvasElement.querySelector('[data-guide-day-starts]'),
    ).toBeNull()
    await expect(
      canvasElement.querySelector('[data-guide-day-note]'),
    ).toBeNull()
  },
}

export const 縦の電話は1日のまま: Story = {
  args: { guide: guideOpenedOn(TODAY) },
  parameters: { screen: PHONE, coarse: true },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-guide-phone]')).not.toBeNull(),
    )
    await rested()
    await expect(asked).toEqual([])
    await expect(canvasElement.querySelector('[data-guide-scroll]')).toBeNull()
    await expect(dateInTheAddress()).toBeNull()
  },
}

import { useEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { getRouter } from '@storybook/nextjs/navigation.mock'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import {
  COLUMN_MIN_REM,
  GUTTER_PX,
  bookingMarkOf,
  guideLayoutOf,
  isOnAir,
} from '@/lib/guide'
import { genreWordOf, halfWidthOf } from '@/lib/guide-cell'
import type {
  NotificationWrite,
  Noticing,
  WatchDraft,
  WatchWrite,
} from '@/lib/notifications'
import {
  AERIAL_CHANNEL_FIXTURES,
  CHANNEL_FIXTURES,
} from '@/repository/channels.fixtures'
import { COLLECTION_FIXTURES as COLLECTION_AS_WRITTEN } from '@/repository/collection.fixtures'
import type {
  BookingStanding,
  Program,
  ProgramExtras,
} from '@/repository/programs'
import { forTheGrid } from '@/repository/programs'
import type { ReservationWrite } from '@/repository/reservations'
import {
  AERIAL_PROGRAM_FIXTURES,
  GUIDE_DAYS as GUIDE_DAYS_AS_WRITTEN,
  NOW_LABEL,
  NOW_MIN,
  PROGRAM_FIXTURES,
} from '@/repository/programs.fixtures'
import {
  GUIDE_SUB_CHANNELS_FOLDED,
  forgettingCookie,
  storingCookie,
} from '@/lib/stored-flag'
import { afterTheArrival, fastForward } from '@/stories/after-the-arrival'
import {
  A_FULL_DAY_CHANNELS,
  A_FULL_DAY_PROGRAMS,
  A_FULL_DAY_WINDOW,
} from '@/stories/fixtures/a-full-day'
import { ARRIVAL_SPAN_MS, GUIDE_FACES } from '@/lib/arrival'
import { HOUR_REM, hourPxIn } from '@/lib/guide-metrics'
import { addressWith } from '@/lib/path'
import { GuideView } from '@/components/guide/guide-view'
import { NOTIFY_START, STOP_NOTIFYING } from '@/lib/notifications-wording'
import { inTheApp } from '@/stories/frames'
import {
  daysFromNow,
  writtenFromNow,
} from '@/stories/fixtures/reservations-from-now'
import { FROM_600, NARROW_PHONE, PHONE } from '@/stories/rows-as-cards'
import { stopping, stopsAsked } from '@/stories/fixtures/stopping-a-recording'

const GUIDE_DAYS = writtenFromNow(GUIDE_DAYS_AS_WRITTEN)

const COLLECTION_FIXTURES = writtenFromNow(COLLECTION_AS_WRITTEN)

const EVENING_MIN = (19 - 4) * 60

const inTheEvening = (programs: Program[]): Program[] =>
  programs.map((program) => ({
    ...program,
    startMin: program.startMin + EVENING_MIN,
  }))

const base = {
  kind: 'terrestrial' as const,
  day: GUIDE_DAYS[1],
  days: GUIDE_DAYS,
  windowStartHour: 4,
  windowHours: 24,
  nowMin: EVENING_MIN + NOW_MIN,
  nowLabel: NOW_LABEL,
  channels: CHANNEL_FIXTURES,
  programs: inTheEvening(PROGRAM_FIXTURES),
}

const minutesToTheDay = (nth: number): number => nth * base.windowHours * 60

const TODAY_STARTS_MIN = minutesToTheDay(GUIDE_DAYS.indexOf(base.day))

const openedOn = (date: string) => ({
  nextjs: { navigation: { query: { date } } },
})

const meta = {
  title: 'Screens/番組表/番組表',
  component: GuideView,
  parameters: {
    layout: 'fullscreen',
    nextjs: { appDirectory: true, navigation: { pathname: '/guide' } },
  },
  args: {
    collection: COLLECTION_FIXTURES,
    onCollectNow: async () => ({ state: 'started' as const, streams: 7 }),
    onRebuild: async () => ({ state: 'ok' as const, discarded: 3521 }),
    onReserve: async (_programmeId: string): Promise<ReservationWrite> => ({
      state: 'ok',
    }),
    onCancel: async (_id: string): Promise<ReservationWrite> => ({
      state: 'ok',
    }),
    onRevise: async (): Promise<ReservationWrite> => ({ state: 'ok' }),
    onStop: stopping,
    onReadExtras: async (
      _kind: string,
      _date: string,
      id: string,
    ): Promise<ProgramExtras | undefined> =>
      PROGRAM_FIXTURES.find((program) => program.id === id),
    onReadDay: async () => ({ state: 'ok' as const, programs: [] }),
  },
  decorators: [inTheApp],
  beforeEach: () => {
    window.history.replaceState(
      null,
      '',
      addressWith(window.location.pathname, window.location.search, {
        date: null,
      }),
    )
    document.cookie = forgettingCookie(GUIDE_SUB_CHANNELS_FOLDED)
  },
} satisfies Meta<typeof GuideView>

export default meta
type Story = StoryObj<typeof meta>

const piecesInGridOrder = (programs: Program[]) =>
  guideLayoutOf(CHANNEL_FIXTURES, programs, false).groups.flatMap(
    (group) => group.pieces,
  )

const inGridOrder = (programs: Program[]): Program[] =>
  piecesInGridOrder(programs).map((piece) => piece.program)

const IN_GRID_ORDER = inGridOrder(PROGRAM_FIXTURES)

const reserveIt = async (programmeId: string): Promise<ReservationWrite> => {
  reserved.push(programmeId)

  return { state: 'ok', reservationId: `r-${programmeId}` }
}

const cancelIt = async (id: string): Promise<ReservationWrite> => {
  cancelled.push(id)

  return { state: 'ok' }
}

export const 通常: Story = {
  args: { guide: base },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const cells = Array.from(
      canvasElement.querySelectorAll<HTMLElement>(
        '[data-opens="program-panel"]',
      ),
    )

    const pieces = piecesInGridOrder(PROGRAM_FIXTURES)

    await expect(cells).toHaveLength(pieces.length)

    for (const [index, { program, head }] of pieces.entries()) {
      await expect(cells[index]).toHaveTextContent(halfWidthOf(program.title))
      if (
        head &&
        program.description &&
        shown(partOfCell(cells[index], '.guide-cell-desc'))
      ) {
        await expect(
          partOfCell(cells[index], '.guide-cell-desc').textContent,
        ).toContain(halfWidthOf(program.description).slice(0, 4))
      }
    }
  },
}

const BROADCAST_MARKS = [
  '🈑',
  '🈞🈑',
  '🈖',
  '🈟🈑',
  '🈔',
  '🈀',
  '🈐🈑',
  '🈓🈑',
] as const

const MARKED_PROGRAMS = base.programs.map((program, index) => ({
  ...program,
  title: `${BROADCAST_MARKS[index % BROADCAST_MARKS.length]}${program.title}`,
}))

export const 放送マーク: Story = {
  args: { guide: { ...base, programs: MARKED_PROGRAMS } },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const marks = BROADCAST_MARKS.join('')

    await document.fonts.load(GUIDE_FACES[0], marks)
    await expect(document.fonts.check(GUIDE_FACES[0], marks)).toBe(true)

    const cells = Array.from(
      canvasElement.querySelectorAll<HTMLElement>(
        '[data-opens="program-panel"]',
      ),
    )

    const marked = inGridOrder(MARKED_PROGRAMS)

    await expect(cells).toHaveLength(marked.length)

    for (const [index, program] of marked.entries()) {
      await expect(cells[index]).toHaveTextContent(program.title)
    }
  },
}

export const 放送済み: Story = {
  args: { guide: base },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const cells = Array.from(
      canvasElement.querySelectorAll<HTMLElement>(
        '[data-opens="program-panel"]',
      ),
    )

    const ended: { genre: string; cell: HTMLElement }[] = []
    const ahead: { genre: string; cell: HTMLElement }[] = []
    for (const [index, program] of IN_GRID_ORDER.entries()) {
      const over =
        !program.endUndecided &&
        program.startMin + program.durationMin <= NOW_MIN
      const into = over ? ended : ahead
      into.push({ genre: program.genre, cell: cells[index] })
    }

    await expect(ended.length).toBeGreaterThan(0)
    await expect(ahead.length).toBeGreaterThan(0)

    const face = getComputedStyle(ended[0].cell).backgroundColor
    for (const { cell } of ended) {
      await expect(cell).toHaveAttribute('data-time', 'ended')
      await expect(getComputedStyle(cell).backgroundColor).toBe(face)
      await expect(getComputedStyle(cell).backgroundImage).toBe('none')
    }

    for (const { cell } of ahead) {
      const ground = getComputedStyle(cell)

      await expect(ground.backgroundColor).not.toBe(face)

      if (cell.dataset.time === 'onAir') {
        await expect(ground.backgroundImage).toMatch(/^linear-gradient/)
      }
    }
  },
}

type CellSize = 'md' | 's'

const ROOT_PX_IN_THE_RUNNER = 16

const cellSizeOf = (program: Program): CellSize =>
  (program.durationMin / 60) * HOUR_REM < 4 + 2 / ROOT_PX_IN_THE_RUNNER
    ? 's'
    : 'md'

const hourPx = () => hourPxIn(document)

const columnMinPx = () =>
  COLUMN_MIN_REM *
  parseFloat(getComputedStyle(document.documentElement).fontSize)

const endsAt = (program: Program) => program.startMin + program.durationMin

function firstCell(
  where: string,
  matches: (program: Program) => boolean,
): Program {
  const found = PROGRAM_FIXTURES.find(
    (program) => !program.booking && matches(program),
  )

  if (!found) {
    throw new Error(`the fixtures hold no ${where} cell`)
  }

  return found
}

const BOOKED_CELLS: { program: Program; standing: BookingStanding }[] = [
  {
    program: firstCell(
      'upcoming md',
      (p) => p.startMin > NOW_MIN && cellSizeOf(p) === 'md',
    ),
    standing: 'scheduled',
  },
  {
    program: firstCell(
      'upcoming s',
      (p) => p.startMin > NOW_MIN && cellSizeOf(p) === 's',
    ),
    standing: 'scheduled',
  },
  {
    program: firstCell(
      'on-air',
      (p) => p.startMin <= NOW_MIN && NOW_MIN < endsAt(p),
    ),
    standing: 'recording',
  },
  {
    program: firstCell('ended', (p) => !p.endUndecided && endsAt(p) <= NOW_MIN),
    standing: 'recording',
  },
]

const held = (program: Program) =>
  BOOKED_CELLS.some((one) => one.program.id === program.id)

BOOKED_CELLS.push(
  {
    program: firstCell(
      'upcoming md that is not yet held',
      (p) => p.startMin > NOW_MIN && cellSizeOf(p) === 'md' && !held(p),
    ),
    standing: 'conflict',
  },
  {
    program: firstCell(
      'one line',
      (p) => (p.durationMin / 60) * HOUR_REM < 2.5 && !held(p),
    ),
    standing: 'conflict',
  },
)

const BOOKING_TONE: Record<string, string> = {
  booked: 'text-warn-text',
  recording: 'text-rec-text',
  conflict: 'text-warn-text',
}

function heightOfMiddle(element: Element): number {
  const at = element.getBoundingClientRect()

  return at.top + at.height / 2
}

function colourOf(className: string, beside: HTMLElement): string {
  const probe = document.createElement('span')

  probe.className = className
  beside.append(probe)

  const colour = getComputedStyle(probe).color

  probe.remove()

  return colour
}

const withBookings = PROGRAM_FIXTURES.map((program) => {
  const booked = BOOKED_CELLS.find((one) => one.program.id === program.id)

  return booked
    ? {
        ...program,
        booked: true,
        booking: {
          id: `booking-${program.id}`,
          standing: booked.standing,
          priority: 0,
          marginBeforeSeconds: 0,
          marginAfterSeconds: 0,
          encodeWhenRecorded: true,
        },
      }
    : program
})

export const 予約の印: Story = {
  args: { guide: { ...base, programs: inTheEvening(withBookings) } },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const cells = Array.from(
      canvasElement.querySelectorAll<HTMLElement>(
        '[data-opens="program-panel"]',
      ),
    )
    const inOrder = inGridOrder(withBookings)

    await expect(cells).toHaveLength(inOrder.length)

    const kinds = new Set<string>()
    let glyphsOnly = 0

    for (const [index, program] of inOrder.entries()) {
      const cell = cells[index]
      const marks = [
        ...cell.querySelectorAll<HTMLElement>('[data-booking-mark]'),
      ]
      const expected = bookingMarkOf(program.booking)

      if (expected === undefined) {
        await expect(marks).toHaveLength(0)
        continue
      }

      await expect(marks).toHaveLength(1)

      const [mark] = marks

      await expect(mark.dataset.bookingMark).toBe(expected)

      const title = partOfCell(cell, '.guide-cell-title')
      const drawn = mark.getBoundingClientRect()
      const line = title.getBoundingClientRect()
      const pitch = parseFloat(getComputedStyle(title).lineHeight)
      const room = cell.getBoundingClientRect()

      await expect(mark.parentElement).toBe(title)
      await expect(drawn.width).toBeGreaterThan(0)
      await expect(drawn.top).toBeGreaterThanOrEqual(line.top - 0.5)
      await expect(drawn.bottom).toBeLessThanOrEqual(line.top + pitch + 0.5)
      await expect(drawn.top).toBeGreaterThanOrEqual(room.top)
      await expect(drawn.bottom).toBeLessThanOrEqual(room.bottom + 0.5)
      await expect(drawn.left).toBeGreaterThanOrEqual(room.left)
      await expect(drawn.right).toBeLessThanOrEqual(room.right)

      const start = cell.querySelector<HTMLElement>('.guide-cell-start')

      if (start && start.getBoundingClientRect().width > 0) {
        await expect(drawn.left).toBeGreaterThanOrEqual(
          start.getBoundingClientRect().right - 0.5,
        )
        await expect(
          start.compareDocumentPosition(mark) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy()

        const glyph = mark.firstElementChild!

        await expect(
          Math.abs(heightOfMiddle(glyph) - heightOfMiddle(start)),
        ).toBeLessThan(2)
      }

      await expect(getComputedStyle(mark).color).toBe(
        colourOf(BOOKING_TONE[expected], cell),
      )
      await expect(getComputedStyle(mark).fontWeight).toBe('700')

      const word = mark.querySelector<HTMLElement>('[data-booking-word]')!
      const short = room.height < 2.5 * 16

      if (short) {
        await expect(word.getBoundingClientRect().width).toBe(0)
        glyphsOnly += 1
      } else {
        await expect(word.getBoundingClientRect().width).toBeGreaterThan(0)
        await expect(word).toHaveTextContent(
          { booked: '予約', recording: '録画中', conflict: '競合' }[expected],
        )
      }

      kinds.add(expected)
    }

    await expect([...kinds].sort()).toEqual(['booked', 'conflict', 'recording'])
    await expect(glyphsOnly).toBeGreaterThan(0)
  },
}

const day = base

const A_LAPTOP = { width: 1280, height: 720 }

const HALF_GAP_PX = 2

function toolsOf(canvasElement: HTMLElement): ReturnType<typeof within> {
  return within(partOf(canvasElement, '[data-slot="guide-tools"]'))
}

async function columnsFilled(canvasElement: HTMLElement): Promise<void> {
  await waitFor(
    () => {
      fastForward(canvasElement.ownerDocument)
      expect(
        canvasElement.querySelector('[data-guide-group].invisible'),
      ).toBeNull()
      expect(
        canvasElement.querySelector('[data-guide-scroll]') === null ||
          canvasElement.querySelector('[data-guide-measured]') !== null,
      ).toBe(true)
      expect(canvasElement.querySelector('[data-guide-opening]')).toBeNull()
    },
    { timeout: 5000 },
  )
  await waitFor(
    () =>
      expect(
        Array.from(
          canvasElement.querySelectorAll<HTMLElement>('[data-guide-heading]'),
        ).filter((heading) => heading.childElementCount === 0),
      ).toHaveLength(0),
    { timeout: 10_000 },
  )
}

function partOf(canvasElement: HTMLElement, selector: string): HTMLElement {
  const part = canvasElement.querySelector<HTMLElement>(selector)

  if (!part) {
    throw new Error(`the guide has no ${selector}`)
  }

  return part
}

export const 現在時刻の位置で開く: Story = {
  args: { guide: day },
  parameters: { screen: A_LAPTOP },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const scroller = partOf(canvasElement, '[data-guide-scroll]')
    const line = partOf(canvasElement, '[data-now-line]')

    const grid = scroller.getBoundingClientRect()
    const heading = partOf(canvasElement, '[data-guide-heading]')
      .parentElement as HTMLElement
    const now = line.getBoundingClientRect()
    const shown = grid.top + heading.offsetHeight

    await expect(now.top).toBeCloseTo((shown + grid.bottom) / 2, -1)
  },
}

export const 現在時刻で今の位置へ戻る: Story = {
  args: { guide: day },
  parameters: { screen: A_LAPTOP },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const scroller = partOf(canvasElement, '[data-guide-scroll]')
    const opened = scroller.scrollTop

    await expect(opened).toBeGreaterThan(0)

    scroller.scrollTop = (TODAY_STARTS_MIN / 60) * hourPx()
    await userEvent.click(
      toolsOf(canvasElement).getByRole('button', { name: '現在時刻' }),
    )

    await waitFor(() => expect(scroller.scrollTop).toBeCloseTo(opened, -1))
  },
}

const THE_LAST_MINUTE_OF_THE_DAY = {
  ...day,
  nowMin: 24 * 60 - 1,
  nowLabel: '03:59',
}

const THE_FIRST_MINUTE_OF_THE_DAY = {
  ...day,
  nowMin: 0,
  nowLabel: '04:00',
  programs: PROGRAM_FIXTURES,
}

const A_FEW_MINUTES_INTO_THE_DAY = {
  ...THE_FIRST_MINUTE_OF_THE_DAY,
  nowMin: 3,
  nowLabel: '04:03',
}

export const 朝4時ちょうどは札が見出しの下に隠れない: Story = {
  args: { guide: THE_FIRST_MINUTE_OF_THE_DAY },
  parameters: { screen: A_LAPTOP },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const heading = partOf(canvasElement, '[data-guide-heading]')
      .parentElement as HTMLElement
    const label = partOf(canvasElement, '[data-now-line] span')

    await expect(label.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      heading.getBoundingClientRect().bottom,
    )
  },
}

export const 朝4時を数分過ぎても札が見出しの下に隠れない: Story = {
  args: { guide: A_FEW_MINUTES_INTO_THE_DAY },
  parameters: { screen: A_LAPTOP },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const heading = partOf(canvasElement, '[data-guide-heading]')
      .parentElement as HTMLElement
    const label = partOf(canvasElement, '[data-now-line] span')

    await expect(label.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      heading.getBoundingClientRect().bottom,
    )
  },
}

export const 深夜3時59分は線が表の高さに収まる: Story = {
  args: { guide: THE_LAST_MINUTE_OF_THE_DAY },
  parameters: { screen: A_LAPTOP },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const line = partOf(canvasElement, '[data-now-line]')
    const label = partOf(canvasElement, '[data-now-line] span')

    await expect(line.offsetTop).toBeCloseTo(
      ((TODAY_STARTS_MIN + THE_LAST_MINUTE_OF_THE_DAY.nowMin) / 60) * hourPx(),
      0,
    )
    await expect(line.offsetTop + line.offsetHeight).toBeLessThanOrEqual(
      partOf(canvasElement, '[data-guide-days]').offsetHeight,
    )
    await expect(label).toHaveTextContent(THE_LAST_MINUTE_OF_THE_DAY.nowLabel!)
  },
}

const A_WHILE_MIN = 6

function clockAt(windowStartHour: number, min: number): string {
  const at = windowStartHour * 60 + min

  return `${String(Math.floor(at / 60) % 24).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`
}

export const 読み直しても動かない: Story = {
  args: { guide: day },
  parameters: { screen: A_LAPTOP },
  render: function Reread(args) {
    const [reads, setReads] = useState(0)
    const nowMin = (args.guide.nowMin ?? 0) + reads * A_WHILE_MIN

    return (
      <>
        <GuideView
          {...args}
          guide={{
            ...args.guide,
            nowMin,
            nowLabel: clockAt(args.guide.windowStartHour, nowMin),
            programs: args.guide.programs.map((program) => ({ ...program })),
          }}
        />
        <button
          type="button"
          onClick={() => setReads(reads + 1)}
          className="tap-target fixed bottom-1 left-1 z-50 cursor-pointer rounded-full border border-edge bg-surface px-3 py-1 text-sub"
        >
          読み直す
        </button>
      </>
    )
  },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const scroller = partOf(canvasElement, '[data-guide-scroll]')
    const was = partOf(canvasElement, '[data-now-line]').offsetTop
    const moved = 320

    scroller.scrollTop = moved

    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '読み直す' }),
    )

    await expect(
      partOf(canvasElement, '[data-now-line]').offsetTop,
    ).toBeCloseTo(was + (A_WHILE_MIN / 60) * hourPx(), 0)
    await expect(scroller.scrollTop).toBeCloseTo(moved, 0)
  },
}

const A_WIDE_SCREEN = { width: 1400, height: 720 }

const FEW_SERVICES = CHANNEL_FIXTURES.filter((channel) => !channel.sub).slice(
  0,
  4,
)

function widthOf(part: HTMLElement): number {
  return part.getBoundingClientRect().width
}

export const 列が余れば分け合う: Story = {
  args: {
    guide: {
      ...base,
      channels: FEW_SERVICES,
      programs: PROGRAM_FIXTURES.filter((program) =>
        FEW_SERVICES.some((channel) => channel.id === program.channelId),
      ),
    },
  },
  parameters: { screen: A_WIDE_SCREEN },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    await afterTheArrival(canvasElement)

    const scroller = partOf(canvasElement, '[data-guide-scroll]')
    const columns = Array.from(
      canvasElement.querySelectorAll<HTMLElement>('[data-guide-group]'),
    )

    await expect(columns).toHaveLength(FEW_SERVICES.length)
    await expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth)

    for (const column of columns) {
      await expect(widthOf(column)).toBeGreaterThan(columnMinPx())
      await expect(widthOf(column)).toBeCloseTo(widthOf(columns[0]), 0)
    }

    const last = columns[columns.length - 1].getBoundingClientRect()
    await expect(last.right).toBeCloseTo(
      scroller.getBoundingClientRect().right,
      0,
    )
  },
}

const SERVICES_ONE_OF_THEM_SPLIT = CHANNEL_FIXTURES.slice(0, 4)

export const 副チャンネルも同じ列: Story = {
  args: {
    guide: {
      ...base,
      channels: SERVICES_ONE_OF_THEM_SPLIT,
      programs: PROGRAM_FIXTURES.filter((program) =>
        SERVICES_ONE_OF_THEM_SPLIT.some(
          (channel) => channel.id === program.channelId,
        ),
      ),
    },
  },
  parameters: { screen: A_WIDE_SCREEN },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    await afterTheArrival(canvasElement)

    const split = SERVICES_ONE_OF_THEM_SPLIT.findIndex((channel) => channel.sub)
    await expect(split).toBeGreaterThan(-1)

    const groups = Array.from(
      canvasElement.querySelectorAll<HTMLElement>('[data-guide-group]'),
    )
    const headings = Array.from(
      canvasElement.querySelectorAll<HTMLElement>('[data-guide-heading]'),
    )
    const whole = split === 0 ? 1 : 0

    await expect(headings).toHaveLength(SERVICES_ONE_OF_THEM_SPLIT.length)
    await expect(groups.map((group) => group.dataset.columns)).toEqual([
      '2',
      '1',
      '1',
    ])

    const body = groups[0].parentElement as HTMLElement

    for (const group of groups) {
      await expect(getComputedStyle(group).contain).toBe('size layout style')
      await expect(group.offsetHeight).toBe(body.offsetHeight)
      await expect(widthOf(group)).toBeCloseTo(
        Number(group.dataset.columns) * widthOf(headings[split]),
        0,
      )
    }
    await expect(widthOf(headings[split])).toBeGreaterThan(columnMinPx())

    for (const index of SERVICES_ONE_OF_THEM_SPLIT.keys()) {
      await expect(widthOf(headings[index])).toBeCloseTo(
        widthOf(headings[split]),
        0,
      )
    }

    const set = getComputedStyle(headings[split])
    const like = getComputedStyle(headings[whole])

    await expect(set.fontSize).toBe(like.fontSize)
    await expect(set.whiteSpace).toBe(like.whiteSpace)
    await expect(set.lineHeight).toBe(like.lineHeight)

    const no = getComputedStyle(partOf(headings[split], 'span'))
    const noLike = getComputedStyle(partOf(headings[whole], 'span'))

    await expect(no.display).toBe(noLike.display)
    await expect(no.marginRight).toBe(noLike.marginRight)
  },
}

const aerial = {
  ...day,
  channels: AERIAL_CHANNEL_FIXTURES,
  programs: AERIAL_PROGRAM_FIXTURES.map((program) => ({
    ...program,
    startMin: program.startMin + EVENING_MIN,
  })),
}

const A_LISTING_THAT_DID_NOT_ARRIVE = 'p014'

const SPLIT_LINE_UP = base.programs.filter(
  (program) =>
    SERVICES_ONE_OF_THEM_SPLIT.some(
      (channel) => channel.id === program.channelId,
    ) && program.id !== A_LISTING_THAT_DID_NOT_ARRIVE,
)

const CUT_BY_A_SPLIT = 'p005'

const SPLIT_INSIDE_IT = 'p010'

const STRETCHED_OVER_THE_SUB = 'p006'

function piecesOfProgramme(
  canvasElement: HTMLElement,
  programmeId: string,
): HTMLElement[] {
  const title = halfWidthOf(
    PROGRAM_FIXTURES.find((program) => program.id === programmeId)?.title ?? '',
  )

  return Array.from(
    canvasElement.querySelectorAll<HTMLElement>('[data-opens="program-panel"]'),
  ).filter((cell) => cell.textContent?.includes(title))
}

function spanOf(part: HTMLElement): { left: number; right: number } {
  const { left, right } = part.getBoundingClientRect()

  return { left, right }
}

async function coversColumns(
  piece: HTMLElement,
  from: HTMLElement,
  to: HTMLElement,
): Promise<void> {
  await expect(spanOf(piece).left).toBeCloseTo(
    spanOf(from).left + HALF_GAP_PX,
    0,
  )
  await expect(spanOf(piece).right).toBeCloseTo(
    spanOf(to).right - HALF_GAP_PX,
    0,
  )
}

export const 副チャンネルは別番組の時間だけ列を分ける: Story = {
  args: {
    guide: {
      ...base,
      channels: SERVICES_ONE_OF_THEM_SPLIT,
      programs: SPLIT_LINE_UP,
    },
  },
  parameters: { screen: A_WIDE_SCREEN },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)
    await afterTheArrival(canvasElement)

    const headings = Array.from(
      canvasElement.querySelectorAll<HTMLElement>('[data-guide-heading]'),
    )
    const [station, sub] = headings

    await expect(canvasElement).not.toHaveTextContent('編成なし')
    await expect(
      canvasElement.querySelectorAll('[data-guide-unscheduled]'),
    ).toHaveLength(0)

    const [upper, lower] = piecesOfProgramme(canvasElement, CUT_BY_A_SPLIT)
    const cut = PROGRAM_FIXTURES.find(
      (program) => program.id === CUT_BY_A_SPLIT,
    ) as Program
    const inside = PROGRAM_FIXTURES.find(
      (program) => program.id === SPLIT_INSIDE_IT,
    ) as Program

    await expect(piecesOfProgramme(canvasElement, CUT_BY_A_SPLIT)).toHaveLength(
      2,
    )
    await coversColumns(upper, station, sub)
    await coversColumns(lower, station, station)
    await expect(upper.offsetTop).toBeCloseTo(
      ((TODAY_STARTS_MIN + EVENING_MIN + cut.startMin) / 60) * hourPx() +
        HALF_GAP_PX,
      0,
    )
    await expect(upper.offsetTop + upper.offsetHeight).toBeCloseTo(
      ((TODAY_STARTS_MIN + EVENING_MIN + inside.startMin) / 60) * hourPx() -
        HALF_GAP_PX,
      0,
    )
    await expect(lower.offsetTop).toBeCloseTo(
      ((TODAY_STARTS_MIN + EVENING_MIN + inside.startMin) / 60) * hourPx() +
        HALF_GAP_PX,
      0,
    )
    await expect(lower.offsetTop + lower.offsetHeight).toBeCloseTo(
      ((TODAY_STARTS_MIN + EVENING_MIN + cut.startMin + cut.durationMin) / 60) *
        hourPx() -
        HALF_GAP_PX,
      0,
    )

    for (const piece of [upper, lower]) {
      await expect(piece).toHaveTextContent(halfWidthOf(cut.title))
    }

    await expect(upper.querySelector('.guide-cell-start')).toHaveTextContent(
      cut.startLabel,
    )
    await expect(lower.querySelector('.guide-cell-start')).toBeNull()
    await expect(
      upper.nextElementSibling?.matches('[data-slot="reserve-plus"]'),
    ).toBe(true)
    await expect(
      canvasElement.querySelectorAll(
        `[data-slot="reserve-plus"][aria-label="${cut.title}を予約"]`,
      ),
    ).toHaveLength(1)

    const [split] = piecesOfProgramme(canvasElement, SPLIT_INSIDE_IT)

    await coversColumns(split, sub, sub)

    const stretched = piecesOfProgramme(canvasElement, STRETCHED_OVER_THE_SUB)

    await expect(stretched).toHaveLength(1)
    await coversColumns(stretched[0], station, sub)

    const holed = Array.from(
      canvasElement.querySelectorAll<HTMLElement>('[data-guide-group]'),
    )[1]
    const holedCells = Array.from(
      holed.querySelectorAll<HTMLElement>('[data-opens="program-panel"]'),
    )
      .map((cell) => [cell.offsetTop, cell.offsetTop + cell.offsetHeight])
      .sort((a, b) => a[0] - b[0])

    await expect(
      holedCells.some(
        ([top], index) => index > 0 && top > holedCells[index - 1][1],
      ),
    ).toBe(true)

    lower.scrollIntoView({ block: 'center' })
    await userEvent.click(lower)

    const surface = await openedPanel(canvasElement)

    await expect(surface).toHaveTextContent(halfWidthOf(cut.title))

    for (const piece of [upper, lower]) {
      await expect(piece).toHaveAttribute('aria-pressed', 'true')
    }
    await expect(split).toHaveAttribute('aria-pressed', 'false')
  },
}

const READ_IN_CELLS_CHANNEL = CHANNEL_FIXTURES[0].id

const BOOKED_IN_ONE_LINE = 1

const clockOfTheDay = (minute: number): string => {
  const at = (4 * 60 + minute) % (24 * 60)

  return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`
}

const READ_IN_CELLS: Program[] = [
  [5, 'ＮＨＫニュース', undefined, 'ニュース/報道'],
  [
    7,
    '🈑えいごであそぼ　ｗｉｔｈ　Ｏｒｂｅｃｈｅ',
    '英語の歌と遊び',
    '趣味/教育',
  ],
  [10, 'ニュース・気象情報', undefined, 'ニュース/報道'],
  [15, '０６５５', '朝の目覚めに　ピタゴラ装置', '趣味/教育'],
  [
    25,
    'おはよう日本　関東甲信越のニュース',
    '首都圏の交通情報と天気',
    'ニュース/報道',
  ],
  [
    30,
    'ＴＨＥ　ＴＩＭＥ，【３５話】安住紳一郎が生放送でお届け',
    '全国の朝の顔をつなぐ情報番組',
    '情報/ワイドショー',
  ],
  [
    54,
    '🈞連続テレビ小説「おむすび」（３５）',
    'ギャルの心を胸に　栄養士として人の心と未来を結ぶ物語　第７週「おむすびのチカラ」　ふだんの食卓から始まる物語',
    'ドラマ',
  ],
].reduce<Program[]>((cells, [durationMin, title, description, genreLabel]) => {
  const startMin =
    cells.length === 0
      ? EVENING_MIN
      : cells[cells.length - 1].startMin + cells[cells.length - 1].durationMin

  return [
    ...cells,
    {
      ...PROGRAM_FIXTURES[0],
      id: `read-in-cells-${cells.length}`,
      channelId: READ_IN_CELLS_CHANNEL,
      title: title as string,
      description: description as string | undefined,
      genreLabel: genreLabel as string,
      startMin,
      startLabel: clockOfTheDay(startMin),
      durationMin: durationMin as number,
      ...(cells.length === BOOKED_IN_ONE_LINE
        ? {
            booked: true,
            booking: {
              id: 'booking-read-in-cells',
              standing: 'scheduled' as const,
              priority: 0,
              marginBeforeSeconds: 0,
              marginAfterSeconds: 0,
              encodeWhenRecorded: true,
            },
          }
        : {}),
    },
  ]
}, [])

function cellOf(canvasElement: HTMLElement, nth: number): HTMLElement {
  const cell = canvasElement.querySelectorAll<HTMLElement>(
    '[data-opens="program-panel"]',
  )[nth]

  if (!cell) {
    throw new Error(`the guide has no cell ${nth}`)
  }

  return cell
}

const READ_IN_CELLS_GUIDE = {
  ...base,
  programs: [
    ...READ_IN_CELLS,
    ...base.programs.filter(
      (program) => program.channelId !== READ_IN_CELLS_CHANNEL,
    ),
  ],
}

function shown(part: HTMLElement): boolean {
  return getComputedStyle(part).display !== 'none' && part.offsetHeight > 0
}

async function shortCellsKeepTheirNames(
  canvasElement: HTMLElement,
): Promise<void> {
  const [fiveMinutes, ...short] = READ_IN_CELLS.slice(0, 4).map((_, nth) =>
    cellOf(canvasElement, nth),
  )

  await expect(shown(partOfCell(fiveMinutes, '.guide-cell-text'))).toBe(false)

  for (const [nth, cell] of short.entries()) {
    const title = partOfCell(cell, '.guide-cell-title')
    const text = partOfCell(cell, '.guide-cell-text')

    await expect(title.offsetHeight).toBeGreaterThan(0)
    await expect(text.offsetHeight).toBeGreaterThan(0)
    await expect(text.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      cell.getBoundingClientRect().bottom,
    )
    await expect(title).toHaveTextContent(
      halfWidthOf(READ_IN_CELLS[nth + 1].title),
    )
  }
}

export const 枠には収まる行だけを出す: Story = {
  args: { guide: READ_IN_CELLS_GUIDE },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)
    await shortCellsKeepTheirNames(canvasElement)

    const [, sevenMinutes, ...tall] = READ_IN_CELLS.map((_, nth) =>
      cellOf(canvasElement, nth),
    )
    const oneLine = partOfCell(sevenMinutes, '.guide-cell-title')
    const mark = partOfCell(sevenMinutes, '[data-booking-mark]')
    const marked = mark.getBoundingClientRect()
    const room = sevenMinutes.getBoundingClientRect()
    const rootPx = parseFloat(
      getComputedStyle(document.documentElement).fontSize,
    )

    await expect(getComputedStyle(oneLine).whiteSpace).toBe('nowrap')
    await expect(oneLine).toHaveTextContent('🈑えいごであそぼ with Orbeche')
    await expect(shown(partOfCell(sevenMinutes, '.guide-cell-desc'))).toBe(
      false,
    )
    await expect(marked.width).toBeCloseTo((10 / 16) * rootPx, 0)
    await expect(marked.top).toBeGreaterThanOrEqual(room.top)
    await expect(marked.bottom).toBeLessThanOrEqual(room.bottom)

    for (const [nth, cell] of tall.entries()) {
      const program = READ_IN_CELLS[nth + 2]
      const text = partOfCell(cell, '.guide-cell-text')
      const title = partOfCell(cell, '.guide-cell-title')
      const pitch = parseFloat(getComputedStyle(title).lineHeight)
      const lines = text.getBoundingClientRect().height / pitch
      const bottom = cell.getBoundingClientRect().bottom
      const below = text.getBoundingClientRect().bottom

      await expect(lines).toBeGreaterThanOrEqual(1)
      await expect(Math.abs(lines - Math.round(lines))).toBeLessThan(0.01)
      await expect(below).toBeLessThanOrEqual(bottom)
      if (text.scrollHeight > text.clientHeight + 1) {
        await expect(bottom - below).toBeLessThan(pitch + 8)
      }
      await expect(title).toHaveTextContent(halfWidthOf(program.title))
      await expect(title.textContent).not.toMatch(/[\uFF01-\uFF5E\u3000]/)
      await expect(title.querySelector('.guide-cell-genre-dot')).not.toBeNull()
    }

    await expect(tall[4]).toHaveTextContent('🈞連続テレビ小説「おむすび」(35)')
  },
}

function withRootFontSize(size: string): () => () => void {
  return () => {
    const root = document.documentElement
    const was = root.style.fontSize

    root.style.fontSize = size

    return () => {
      root.style.fontSize = was
    }
  }
}

export const 文字を大きくしても短い枠に番組名が出る: Story = {
  args: { guide: READ_IN_CELLS_GUIDE },
  beforeEach: withRootFontSize('20px'),
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)
    await shortCellsKeepTheirNames(canvasElement)
  },
}

export const 文字をさらに大きくしても短い枠に番組名が出る: Story = {
  args: { guide: READ_IN_CELLS_GUIDE },
  beforeEach: withRootFontSize('24px'),
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)
    await shortCellsKeepTheirNames(canvasElement)
  },
}

function partOfCell(cell: HTMLElement, selector: string): HTMLElement {
  const part = cell.querySelector<HTMLElement>(selector)

  if (!part) {
    throw new Error(`the cell has no ${selector}`)
  }

  return part
}

export const 列が多ければ横に流れる: Story = {
  args: { guide: aerial },
  parameters: { screen: A_WIDE_SCREEN },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    await afterTheArrival(canvasElement)

    const scroller = partOf(canvasElement, '[data-guide-scroll]')
    const groups = Array.from(
      canvasElement.querySelectorAll<HTMLElement>('[data-guide-group]'),
    )
    const headings = Array.from(
      canvasElement.querySelectorAll<HTMLElement>('[data-guide-heading]'),
    )

    await expect(headings).toHaveLength(AERIAL_CHANNEL_FIXTURES.length)

    await expect(
      AERIAL_CHANNEL_FIXTURES.filter((channel) => channel.sub).length,
    ).toBeGreaterThan(0)

    for (const heading of headings) {
      await expect(widthOf(heading)).toBeCloseTo(columnMinPx(), 0)
    }

    for (const group of groups) {
      await expect(widthOf(group)).toBeCloseTo(
        Number(group.dataset.columns) * columnMinPx(),
        0,
      )
    }

    await expect(scroller.scrollWidth).toBeCloseTo(
      GUTTER_PX + AERIAL_CHANNEL_FIXTURES.length * columnMinPx(),
      0,
    )

    await sidewaysInsideTheGrid(canvasElement)
  },
}

export const 健全性バナー: Story = {
  args: {
    guide: {
      ...base,
      health: {
        tone: 'warn',
        facts: [
          {
            subject: 'coverage',
            emphasis: '3 チャンネルの番組情報が 8 日先まで届いていません。',
          },
        ],
      },
    },
  },
}

export const 一度も取れていないバナー: Story = {
  args: {
    guide: {
      ...base,
      health: {
        tone: 'danger',
        facts: [
          {
            subject: 'coverage',
            emphasis: '2 チャンネルの番組情報がまだ一度も取れていません。',
            detail: 'ほかに 1 チャンネルが 8 日先まで届いていません。',
          },
        ],
      },
    },
  },
}

export const 収集不調のバナー: Story = {
  args: {
    guide: {
      ...base,
      health: {
        tone: 'warn',
        facts: [
          {
            subject: 'trouble',
            emphasis: '2 TS の収集が連続して揃っていません。',
          },
        ],
      },
    },
  },
}

export const サービスが0件のバナー: Story = {
  args: {
    guide: {
      ...base,
      kind: 'bs',
      channels: [],
      programs: [],
      health: {
        tone: 'warn',
        facts: [
          {
            subject: 'noServices',
            emphasis: 'チューナー側で BS のサービスが 0 件です。',
          },
        ],
      },
    },
  },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const banner = partOf(canvasElement, '[data-slot="banner"]')
    const lines = Array.from(
      banner.querySelectorAll<HTMLElement>('[data-health-fact]'),
    )

    await expect(lines.map((line) => line.dataset.healthFact)).toEqual([
      'noServices',
    ])
    await expect(lines[0]).toHaveTextContent(
      'チューナー側で BS のサービスが 0 件です。',
    )
  },
}

export const 健全性バナー2項目: Story = {
  args: {
    guide: {
      ...base,
      health: {
        tone: 'danger',
        facts: [
          {
            subject: 'coverage',
            emphasis: '2 チャンネルの番組情報がまだ一度も取れていません。',
            detail: 'ほかに 1 チャンネルが 8 日先まで届いていません。',
          },
          {
            subject: 'trouble',
            emphasis: '2 TS の収集が連続して揃っていません。',
          },
        ],
      },
    },
  },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const canvas = within(canvasElement)
    const banner = partOf(canvasElement, '[data-slot="banner"]')
    const lines = Array.from(
      banner.querySelectorAll<HTMLElement>('[data-health-fact]'),
    )

    await expect(banner).toHaveAttribute('data-tone', 'danger')
    await expect(lines.map((line) => line.dataset.healthFact)).toEqual([
      'coverage',
      'trouble',
    ])
    await expect(lines[0]).toHaveTextContent(
      'ほかに 1 チャンネルが 8 日先まで届いていません。',
    )
    await expect(
      canvas.getByRole('button', { name: '収集状態へ' }),
    ).toBeInTheDocument()
  },
}

export const バナーの無い番組表: Story = {
  args: { guide: base },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    await expect(canvasElement.querySelector('[data-slot="banner"]')).toBeNull()
  },
}

const hoursToTheDay = (nth: number): number =>
  (minutesToTheDay(nth) / 60) * hourPx()

async function sits(scroller: HTMLElement, top: number): Promise<void> {
  await waitFor(() =>
    expect(Math.abs(scroller.scrollTop - top)).toBeLessThanOrEqual(1),
  )
}

function dateInTheAddress(): string | null {
  return new URLSearchParams(window.location.search).get('date')
}

export const 別の日: Story = {
  args: {
    guide: {
      ...base,
      day: GUIDE_DAYS[2],
      nowMin: undefined,
      nowLabel: undefined,
    },
  },
  parameters: { screen: A_LAPTOP, ...openedOn(GUIDE_DAYS[2].date) },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const tools = toolsOf(canvasElement)
    const scroller = partOf(canvasElement, '[data-guide-scroll]')
    const router = getRouter()

    await expect(canvasElement.querySelector('[data-now-line]')).toBeNull()
    await sits(scroller, hoursToTheDay(2))
    await expect(tools.getByText(GUIDE_DAYS[2].label)).toBeVisible()
    await expect(tools.getByRole('button', { name: '次の日' })).toBeDisabled()
    await expect(tools.queryByRole('button', { name: '現在時刻' })).toBeNull()

    await userEvent.click(tools.getByRole('button', { name: '前の日' }))

    await sits(scroller, hoursToTheDay(1))
    await expect(await tools.findByText(GUIDE_DAYS[1].label)).toBeVisible()

    await userEvent.click(tools.getByRole('button', { name: '次の日' }))
    await sits(scroller, hoursToTheDay(2))

    await userEvent.click(await tools.findByRole('button', { name: '今日' }))
    await sits(scroller, hoursToTheDay(1))
    await expect(router.replace).not.toHaveBeenCalled()
  },
}

export const 最初の日では前の日を押せない: Story = {
  args: {
    guide: {
      ...base,
      day: GUIDE_DAYS[0],
      nowMin: undefined,
      nowLabel: undefined,
    },
  },
  parameters: { screen: A_LAPTOP, ...openedOn(GUIDE_DAYS[0].date) },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const tools = toolsOf(canvasElement)
    const scroller = partOf(canvasElement, '[data-guide-scroll]')

    await expect(tools.getByText(GUIDE_DAYS[0].label)).toBeVisible()
    await expect(tools.getByRole('button', { name: '前の日' })).toBeDisabled()
    await expect(tools.getByRole('button', { name: '今日' })).toBeVisible()

    await userEvent.click(tools.getByRole('button', { name: '次の日' }))

    await sits(scroller, hoursToTheDay(1))
    await waitFor(() =>
      expect(tools.getByRole('button', { name: '前の日' })).toBeEnabled(),
    )
  },
}

const A_DAY_NOT_TODAY = {
  ...day,
  day: GUIDE_DAYS[2],
  nowMin: undefined,
  nowLabel: undefined,
  programs: PROGRAM_FIXTURES,
}

export const 起き上がったあとも描いた枠は消さない: Story = {
  args: { guide: A_DAY_NOT_TODAY },
  parameters: { screen: A_LAPTOP, ...openedOn(GUIDE_DAYS[2].date) },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const scroller = partOf(canvasElement, '[data-guide-scroll]')
    const drawnCells = () =>
      Array.from(
        canvasElement.querySelectorAll<HTMLElement>(
          '[data-opens="program-panel"]',
        ),
      )

    await expect(drawnCells()).toHaveLength(IN_GRID_ORDER.length)

    await afterTheArrival(canvasElement)
    await sits(scroller, hoursToTheDay(2))
    await new Promise((settled) => setTimeout(settled, ARRIVAL_SPAN_MS + 300))
    await expect(drawnCells()).toHaveLength(IN_GRID_ORDER.length)

    scroller.scrollTop += 3 * hourPx()

    await new Promise((settled) => setTimeout(settled, 300))
    await expect(drawnCells()).toHaveLength(IN_GRID_ORDER.length)

    const cells = drawnCells()

    for (const [index, piece] of piecesInGridOrder(
      PROGRAM_FIXTURES,
    ).entries()) {
      await expect(cells[index]).toHaveTextContent(piece.program.title)
      await expect(cells[index].offsetTop).toBeCloseTo(
        hoursToTheDay(2) + (piece.startMin / 60) * hourPx() + HALF_GAP_PX,
        0,
      )
    }
  },
}

export const 番組情報が不足: Story = {
  args: {
    guide: {
      ...base,
      kind: 'bs',
      channels: [],
      programs: [],
    },
  },
}

function onScreenCells(
  canvasElement: HTMLElement,
  scroller: HTMLElement,
): { cell: HTMLElement; program: Program }[] {
  const view = scroller.getBoundingClientRect()
  const cells = Array.from(
    canvasElement.querySelectorAll<HTMLElement>('[data-opens="program-panel"]'),
  )

  return cells
    .map((cell, index) => ({ cell, program: IN_GRID_ORDER[index] }))
    .filter(({ cell }) => {
      const at = cell.getBoundingClientRect()

      return (
        at.height > 0 &&
        at.top >= view.top &&
        at.bottom <= view.bottom &&
        at.left >= view.left &&
        at.right <= view.right
      )
    })
}

function onScreenIn(
  canvasElement: HTMLElement,
  scroller: HTMLElement,
): { cell: HTMLElement; program: Program } {
  const [first] = onScreenCells(canvasElement, scroller)

  if (!first) {
    throw new Error('the guide is showing no programme whole')
  }

  return first
}

async function readsInFull(
  surface: HTMLElement,
  program: Program,
): Promise<void> {
  const shown = within(surface)
  const detail = surface.querySelector<HTMLElement>('[data-program-detail]')

  await expect(detail).not.toBeNull()

  const reading = (detail!.textContent ?? '').replace(/\s+/g, ' ').trim()

  await expect(
    shown.getByRole('heading', { name: program.title }),
  ).toBeVisible()
  await expect(reading).toContain(program.genreLabel)
  await expect(reading).toContain(program.startLabel)

  if (program.description) {
    await expect(reading).toContain(
      program.description.replace(/\s+/g, ' ').trim(),
    )
  }

  for (const item of program.items ?? []) {
    await expect(
      shown.getByRole('heading', { name: item.heading }),
    ).toBeVisible()
    await expect(reading).toContain(item.text.replace(/\s+/g, ' ').trim())
  }

  await expect(
    surface.querySelector(`a[href="/guide/programs/${program.id}"]`),
  ).toBeNull()
}

async function openedPanel(canvasElement: HTMLElement): Promise<HTMLElement> {
  const doc = canvasElement.ownerDocument

  const surface = await waitFor(() => {
    const surface = doc.querySelector<HTMLElement>(
      '[data-slot="dialog-content"]',
    )

    if (surface === null) {
      throw new Error('no programme is open')
    }

    if (!surface.contains(doc.activeElement)) {
      throw new Error('the surface does not hold focus')
    }

    return surface
  })

  await afterTheArrival(canvasElement)

  return surface
}

const overlayOver = (canvasElement: HTMLElement): Element | null =>
  canvasElement.ownerDocument.querySelector('[data-slot="dialog-overlay"]')

const middleOf = (element: Element): [number, number] => {
  const at = element.getBoundingClientRect()

  return [at.left + at.width / 2, at.top + at.height / 2]
}

export const 番組を開いても場所は動かない: Story = {
  args: { guide: day },
  parameters: { screen: A_LAPTOP },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    await afterTheArrival(canvasElement)

    const scroller = partOf(canvasElement, '[data-guide-scroll]')

    await expect(scroller.scrollTop).toBeGreaterThan(hourPx())

    scroller.scrollTop -= hourPx()

    const wasAt = scroller.scrollTop
    const wasAcross = scroller.scrollLeft
    const { cell, program } = onScreenIn(canvasElement, scroller)

    await userEvent.click(cell)

    const panel = await openedPanel(canvasElement)

    await expect(scroller.scrollTop).toBe(wasAt)
    await expect(scroller.scrollLeft).toBe(wasAcross)
    await readsInFull(panel, program)
  },
}

export const 別の番組を押すとまず閉じる: Story = {
  args: { guide: day },
  parameters: { screen: A_LAPTOP },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    await afterTheArrival(canvasElement)

    const doc = canvasElement.ownerDocument
    const scroller = partOf(canvasElement, '[data-guide-scroll]')
    const showing = onScreenCells(canvasElement, scroller)

    await expect(showing.length).toBeGreaterThan(1)

    const [read, next] = showing

    await expect(next.program.id).not.toBe(read.program.id)

    await userEvent.click(read.cell)

    await readsInFull(await openedPanel(canvasElement), read.program)

    const [, down] = middleOf(next.cell)
    const across = next.cell.getBoundingClientRect().left + 8

    await expect(doc.elementFromPoint(across, down)).toBe(
      overlayOver(canvasElement),
    )

    await userEvent.click(overlayOver(canvasElement) as HTMLElement)

    await waitFor(() =>
      expect(doc.querySelector('[data-slot="dialog-content"]')).toBeNull(),
    )
    await expect(next.cell).toHaveAttribute('aria-pressed', 'false')

    await waitFor(() =>
      expect(next.cell.contains(doc.elementFromPoint(across, down))).toBe(true),
    )
    await userEvent.click(next.cell)

    await readsInFull(await openedPanel(canvasElement), next.program)
  },
}

export const 番組の詳細が層の中に出る: Story = {
  args: { guide: base },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const carries = PROGRAM_FIXTURES.filter(
      (program) => (program.items ?? []).length > 0,
    )

    await expect(carries.length).toBeGreaterThan(0)

    const cells = Array.from(
      canvasElement.querySelectorAll<HTMLElement>(
        '[data-opens="program-panel"]',
      ),
    )

    for (const program of carries) {
      const at = IN_GRID_ORDER.findIndex((one) => one.id === program.id)

      await expect(at).toBeGreaterThanOrEqual(0)

      const cell = cells[at]

      cell.scrollIntoView({ block: 'center' })

      await userEvent.click(cell)

      const surface = await openedPanel(canvasElement)

      await readsInFull(surface, program)

      for (const other of program.related ?? []) {
        await expect(
          surface.querySelector(`a[href="/guide/programs/${other.key}"]`),
        ).not.toBeNull()
      }

      await userEvent.keyboard('{Escape}')
      await waitFor(() =>
        expect(
          canvasElement.ownerDocument.querySelector(
            '[data-slot="dialog-content"]',
          ),
        ).toBeNull(),
      )
      await expect(
        within(canvasElement).queryByRole('button', {
          name: '番組詳細を開く',
        }),
      ).toBeNull()
    }
  },
}

export const 放送中の番組からライブへ: Story = {
  args: { guide: base },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const cells = Array.from(
      canvasElement.querySelectorAll<HTMLElement>(
        '[data-opens="program-panel"]',
      ),
    )
    const onAir = IN_GRID_ORDER.find((program) => isOnAir(program, NOW_MIN))
    const later = IN_GRID_ORDER.find(
      (program) => program.startMin > NOW_MIN + 60,
    )

    await expect(onAir).toBeDefined()
    await expect(later).toBeDefined()

    const open = async (program: Program) => {
      const cell = cells[IN_GRID_ORDER.indexOf(program)]

      cell.scrollIntoView({ block: 'center' })
      await userEvent.click(cell)

      return openedPanel(canvasElement)
    }

    const close = async () => {
      await userEvent.keyboard('{Escape}')
      await waitFor(() =>
        expect(
          canvasElement.ownerDocument.querySelector(
            '[data-slot="dialog-content"]',
          ),
        ).toBeNull(),
      )
    }

    const now = await open(onAir!)

    await expect(
      within(now).getByRole('link', { name: 'ライブ視聴' }),
    ).toHaveAttribute('href', `/live?ch=${onAir!.channelId}`)
    await close()

    const soon = await open(later!)

    await expect(
      within(soon).queryByRole('link', { name: 'ライブ視聴' }),
    ).toBeNull()
    await close()
  },
}

export const 日を送る: Story = {
  args: { guide: base },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const tools = toolsOf(canvasElement)
    const scroller = partOf(canvasElement, '[data-guide-scroll]')
    const opened = scroller.scrollTop

    await expect(tools.getByText(GUIDE_DAYS[1].label)).toBeVisible()
    await expect(tools.queryByRole('button', { name: '今日' })).toBeNull()
    await expect(
      canvasElement.querySelector('[aria-label="時刻へ送る"]'),
    ).toBeNull()

    await userEvent.click(tools.getByRole('button', { name: '次の日' }))

    await sits(scroller, opened + hoursToTheDay(1))
    await waitFor(() => expect(dateInTheAddress()).toBe(GUIDE_DAYS[2].date))

    await userEvent.click(tools.getByRole('button', { name: '前の日' }))

    await sits(scroller, opened)
    await waitFor(() => expect(dateInTheAddress()).toBeNull())

    await userEvent.click(tools.getByRole('button', { name: '前の日' }))

    await sits(scroller, opened - hoursToTheDay(1))
    await waitFor(() => expect(dateInTheAddress()).toBe(GUIDE_DAYS[0].date))
    await expect(getRouter().replace).not.toHaveBeenCalled()
  },
}

const A_STATION_AND_ITS_SPLITS = [
  CHANNEL_FIXTURES[0],
  CHANNEL_FIXTURES[1],
  {
    id: '151-1531',
    no: '153',
    name: 'みなと総合3',
    kind: 'terrestrial' as const,
    sub: true,
    whole: '151-1511',
  },
  CHANNEL_FIXTURES[2],
]

const STATION = A_STATION_AND_ITS_SPLITS[0]
const SPLIT_WITH_ITS_OWN = A_STATION_AND_ITS_SPLITS[1]
const SPLIT_REPEATING_IT = A_STATION_AND_ITS_SPLITS[2]

const drawnOn = (channelId: string) =>
  PROGRAM_FIXTURES.filter((program) => program.channelId === channelId)

const repeatedOnto = (channelId: string, from: Program[]) =>
  from.map((program) => ({ ...program, channelId }))

const inFullWidth = (title: string) =>
  title.replace(/[0-9A-Za-z]/g, (letter) =>
    String.fromCharCode(letter.charCodeAt(0) + 0xfee0),
  )

const repeatedUnderItsName = (channelId: string, from: Program[]) =>
  from.map((program, nth) =>
    nth % 2 === 0
      ? { ...program, channelId }
      : {
          ...program,
          id: `${program.id}-again`,
          channelId,
          title: inFullWidth(program.title),
        },
  )

const BETWEEN_ITS_OWN = drawnOn(STATION.id).filter((program) =>
  drawnOn(SPLIT_WITH_ITS_OWN.id).every(
    (mine) =>
      program.startMin + program.durationMin <= mine.startMin ||
      mine.startMin + mine.durationMin <= program.startMin,
  ),
)

const A_STATION_AS_IT_GOES_OUT = [
  ...drawnOn(STATION.id),
  ...drawnOn(SPLIT_WITH_ITS_OWN.id),
  ...repeatedOnto(SPLIT_WITH_ITS_OWN.id, BETWEEN_ITS_OWN),
  ...repeatedUnderItsName(SPLIT_REPEATING_IT.id, drawnOn(STATION.id)),
  ...drawnOn(A_STATION_AND_ITS_SPLITS[3].id),
]

const SPLIT_LINE_UP_GUIDE = {
  ...base,
  channels: A_STATION_AND_ITS_SPLITS,
  programs: inTheEvening(A_STATION_AS_IT_GOES_OUT),
}

function columnsOf(canvasElement: HTMLElement): string[] {
  return Array.from(
    canvasElement.querySelectorAll<HTMLElement>('[data-guide-heading]'),
  ).map((heading) => heading.textContent ?? '')
}

export const 副チャンネルを出している: Story = {
  args: { guide: SPLIT_LINE_UP_GUIDE },
  parameters: { screen: A_WIDE_SCREEN },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const columns = columnsOf(canvasElement)

    await expect(columns).toHaveLength(A_STATION_AND_ITS_SPLITS.length - 1)
    await expect(columns.join(' ')).toContain(SPLIT_WITH_ITS_OWN.name)
    await expect(columns.join(' ')).not.toContain(SPLIT_REPEATING_IT.name)

    const press = within(canvasElement).getByRole('button', {
      name: '副チャンネル',
    })

    await expect(press).toHaveAttribute('aria-pressed', 'true')
  },
}

export const 副チャンネルを畳んでいる: Story = {
  args: { guide: SPLIT_LINE_UP_GUIDE },
  parameters: { screen: A_WIDE_SCREEN },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const press = within(canvasElement).getByRole('button', {
      name: '副チャンネル',
    })

    await userEvent.click(press)
    await expect(press).toHaveAttribute('aria-pressed', 'false')

    const columns = columnsOf(canvasElement)

    await expect(columns).toHaveLength(2)
    await expect(columns[0]).toContain(STATION.name)
    await expect(columns[1]).toContain(A_STATION_AND_ITS_SPLITS[3].name)

    const [station, other] = Array.from(
      canvasElement.querySelectorAll<HTMLElement>('[data-guide-group]'),
    )
    const cells = Array.from(
      station.querySelectorAll<HTMLElement>('[data-opens="program-panel"]'),
    )

    await expect(station.dataset.columns).toBe('1')
    await expect(cells).toHaveLength(drawnOn(STATION.id).length)

    for (const mine of drawnOn(SPLIT_WITH_ITS_OWN.id)) {
      await expect(canvasElement).not.toHaveTextContent(mine.title)
    }

    await userEvent.click(press)
    await expect(press).toHaveAttribute('aria-pressed', 'true')
    await expect(columnsOf(canvasElement)).toHaveLength(3)
    await expect(station.dataset.columns).toBe('2')
    await expect(getComputedStyle(station).animationName).toBe('item')
    await expect(getComputedStyle(other).animationName).toBe('none')

    for (const heading of Array.from(
      canvasElement.querySelectorAll<HTMLElement>('[data-guide-heading]'),
    ).slice(0, 2)) {
      await expect(getComputedStyle(heading).animationName).toBe('item')
    }
  },
}

export const 畳んだまま開く: Story = {
  args: { guide: SPLIT_LINE_UP_GUIDE, subChannelsFolded: true },
  parameters: { screen: A_WIDE_SCREEN },
  beforeEach: () => {
    document.cookie = storingCookie(GUIDE_SUB_CHANNELS_FOLDED, 'folded')
  },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const columns = columnsOf(canvasElement)

    await expect(columns.join(' ')).not.toContain(SPLIT_REPEATING_IT.name)
    await expect(columns.join(' ')).not.toContain(SPLIT_WITH_ITS_OWN.name)
    await expect(columns).toHaveLength(2)
    await expect(
      within(canvasElement).getByRole('button', { name: '副チャンネル' }),
    ).toHaveAttribute('aria-pressed', 'false')
  },
}

export const 畳む先が無ければ操作子を出さない: Story = {
  args: {
    guide: {
      ...base,
      channels: [STATION, SPLIT_REPEATING_IT, A_STATION_AND_ITS_SPLITS[3]],
      programs: [
        ...drawnOn(STATION.id),
        ...repeatedUnderItsName(SPLIT_REPEATING_IT.id, drawnOn(STATION.id)),
        ...drawnOn(A_STATION_AND_ITS_SPLITS[3].id),
      ],
    },
  },
  parameters: { screen: A_WIDE_SCREEN },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    await expect(
      within(canvasElement).queryByRole('button', { name: '副チャンネル' }),
    ).toBeNull()
    await expect(columnsOf(canvasElement).join(' ')).not.toContain(
      SPLIT_REPEATING_IT.name,
    )
    await expect(columnsOf(canvasElement)).toHaveLength(2)
  },
}

const WITH_ITS_OWN_ITEMS = PROGRAM_FIXTURES.find(
  (program) => (program.items ?? []).length > 0,
) as Program

const heldExtras: { asked: string[]; release: () => void } = {
  asked: [],
  release: () => undefined,
}

export const 詳しい情報は開いてから取りに行く: Story = {
  args: {
    guide: { ...base, programs: base.programs.map(forTheGrid) },
    onReadExtras: async (_kind: string, _date: string, id: string) => {
      heldExtras.asked.push(id)
      await new Promise<void>((resolve) => {
        heldExtras.release = resolve
      })

      return {
        items: WITH_ITS_OWN_ITEMS.items,
        related: WITH_ITS_OWN_ITEMS.related,
      }
    },
  },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    heldExtras.asked = []
    await afterTheArrival(canvasElement)

    const cell = within(canvasElement).getAllByRole('button', {
      name: new RegExp(WITH_ITS_OWN_ITEMS.title.slice(0, 6)),
    })[0]

    await userEvent.click(cell)

    const surface = await waitFor(() => {
      const found = canvasElement.ownerDocument.querySelector<HTMLElement>(
        '[data-slot="dialog-content"]',
      )

      expect(found).not.toBeNull()

      return found as HTMLElement
    })

    await expect(within(surface).getByRole('status')).toBeVisible()
    await expect(heldExtras.asked).toEqual([WITH_ITS_OWN_ITEMS.id])

    heldExtras.release()

    await waitFor(() =>
      expect(surface).toHaveTextContent(
        WITH_ITS_OWN_ITEMS.items?.[0]?.heading ?? '',
      ),
    )
    await expect(within(surface).queryByRole('status')).toBeNull()
  },
}

const failingOnce: { asked: number } = { asked: 0 }

export const 読み込めなかった詳しい情報は開き直すと取りに行き直す: Story = {
  args: {
    guide: { ...base, programs: base.programs.map(forTheGrid) },
    onReadExtras: async () => {
      failingOnce.asked += 1

      if (failingOnce.asked === 1) {
        throw new Error('timeout')
      }

      return {
        items: WITH_ITS_OWN_ITEMS.items,
        related: WITH_ITS_OWN_ITEMS.related,
      }
    },
  },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)
    await afterTheArrival(canvasElement)

    failingOnce.asked = 0

    const cell = within(canvasElement).getAllByRole('button', {
      name: new RegExp(WITH_ITS_OWN_ITEMS.title.slice(0, 6)),
    })[0]
    const surface = async (): Promise<HTMLElement> =>
      waitFor(() => {
        const found = canvasElement.ownerDocument.querySelector<HTMLElement>(
          '[data-slot="dialog-content"]',
        )

        expect(found).not.toBeNull()

        return found as HTMLElement
      })

    await userEvent.click(cell)
    await waitFor(async () =>
      expect(await surface()).toHaveTextContent('読み込めませんでした'),
    )

    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(
        canvasElement.ownerDocument.querySelector(
          '[data-slot="dialog-content"]',
        ),
      ).toBeNull(),
    )

    await userEvent.click(cell)
    await waitFor(async () =>
      expect(await surface()).toHaveTextContent(
        WITH_ITS_OWN_ITEMS.items?.[0]?.heading ?? '',
      ),
    )
    await expect(failingOnce.asked).toBe(2)
    await expect(await surface()).not.toHaveTextContent('読み込めませんでした')
  },
}

export const 大きな一日: Story = {
  globals: { a11y: { manual: true } },
  args: {
    guide: {
      ...base,
      ...A_FULL_DAY_WINDOW,
      channels: A_FULL_DAY_CHANNELS,
      programs: A_FULL_DAY_PROGRAMS.map(forTheGrid),
    },
  },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    await expect(
      canvasElement.querySelectorAll('[data-guide-heading]'),
    ).toHaveLength(A_FULL_DAY_CHANNELS.length)
  },
}

export const PCではこれからの番組の右上の丸で1回で予約し知らせで取り消せる: Story =
  {
    args: { guide: base, onReserve: reserveIt, onCancel: cancelIt },
    parameters: { screen: A_LAPTOP },
    beforeEach: () => {
      reserved.length = 0
      cancelled.length = 0
    },
    play: async ({ canvasElement }) => {
      await columnsFilled(canvasElement)

      for (const gone of canvasElement.querySelectorAll<HTMLElement>(
        '[data-opens="program-panel"]:is([data-time="ended"], [data-time="onAir"])',
      )) {
        await expect(
          gone.nextElementSibling?.matches('[data-slot="reserve-plus"]') ??
            false,
        ).toBe(false)
      }

      const plus = Array.from(
        canvasElement.querySelectorAll<HTMLElement>(
          '[data-slot="reserve-plus"]',
        ),
      ).find((one) => one.getBoundingClientRect().width > 0)!
      const cell = plus.previousElementSibling as HTMLElement

      await expect(cell).toHaveAttribute('data-time', 'ahead')
      await expect(plus.getBoundingClientRect().right).toBeLessThanOrEqual(
        cell.getBoundingClientRect().right,
      )
      await expect(plus.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        cell.getBoundingClientRect().top,
      )

      plus.scrollIntoView({ block: 'center' })
      await userEvent.click(plus)
      await waitFor(() => expect(reserved).toHaveLength(1))
      await expect(plus.isConnected).toBe(false)
      await expect(cell).toHaveAttribute('aria-pressed', 'false')

      const toast = await waitFor(() => {
        const found = canvasElement.querySelector<HTMLElement>(
          '[data-slot="toast"]',
        )

        expect(found).not.toBeNull()

        return found!
      })

      await expect(toast).toHaveTextContent('予約しました')
      await userEvent.click(
        within(toast).getByRole('button', { name: '取り消す' }),
      )
      await expect(cancelled).toEqual([`r-${reserved[0]}`])
    },
  }

const TWO_WEEKS = Array.from({ length: 14 }, (_, nth) => {
  const at = new Date(Date.UTC(2026, 7, 1 + nth, 3) + daysFromNow(0))
  const weekday = '日月火水木金土'[at.getUTCDay()]

  return {
    date: at.toISOString().slice(0, 10),
    label: `${at.getUTCMonth() + 1}/${at.getUTCDate()}(${weekday})`,
    isToday: nth === 7,
  }
})

export const 今日でない日も帯は一段に収まる: Story = {
  args: { guide: { ...base, days: TWO_WEEKS, day: TWO_WEEKS[12] } },
  parameters: {
    screen: { width: 1180, height: 820 },
    ...openedOn(TWO_WEEKS[12].date),
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    const tools = partOf(canvasElement, '[data-slot="guide-tools"]')
    const today = within(tools).getByRole('button', { name: '今日' })
    const collection = within(tools).getByRole('button', { name: '収集状態' })

    await expect(within(tools).getByText(TWO_WEEKS[12].label)).toBeVisible()
    await expect(tools.offsetHeight).toBeLessThanOrEqual(48)
    await expect(today.getBoundingClientRect().right).toBeLessThan(
      collection.getBoundingClientRect().left,
    )
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBe(
      1180,
    )
  },
}

export const 現れ方: Story = {
  args: { guide: base },
  globals: { a11y: { manual: true } },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-guide-opening]'),
      ).not.toBeNull(),
    )

    const opening = partOf(canvasElement, '[data-guide-opening]')

    await expect(opening).not.toHaveAttribute('data-open')
    await expect(
      getComputedStyle(partOf(opening, '.guide-opening-above')).backgroundColor,
    ).toBe(
      getComputedStyle(partOf(opening, '.guide-opening-below')).backgroundColor,
    )
    await expect(
      getComputedStyle(partOf(opening, '.guide-opening-line')).animationName,
    ).toBe('opening-line')
    await expect(
      getComputedStyle(partOf(opening, '.guide-opening-ball')).animationName,
    ).toBe('ball-across')
    await expect(canvasElement.querySelector('[data-now-line]')).toBeNull()

    await waitFor(() => expect(opening).toHaveAttribute('data-open'), {
      timeout: 4000,
    })

    await expect(
      getComputedStyle(partOf(opening, '.guide-opening-ball-body'))
        .animationName,
    ).toBe('ball-burst')
    await expect(opening.querySelectorAll('.guide-opening-ring')).toHaveLength(
      2,
    )
    await expect(opening.querySelectorAll('.guide-opening-piece')).toHaveLength(
      20,
    )
    await expect(
      getComputedStyle(partOf(opening, '.guide-opening-piece')).animationName,
    ).toBe('opening-piece')

    const label = partOf(canvasElement, '[data-now-line] span')

    await expect(getComputedStyle(label).animationName).toBe('now-pop')

    await waitFor(
      () =>
        expect(canvasElement.querySelector('[data-guide-opening]')).toBeNull(),
      { timeout: 4000 },
    )

    for (const column of canvasElement.querySelectorAll<HTMLElement>(
      '[data-guide-group]',
    )) {
      await expect(getComputedStyle(column).animationName).toBe('none')
    }
  },
}

export const 途中で操作すると入りを飛ばす: Story = {
  args: { guide: base },
  globals: { a11y: { manual: true } },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-guide-opening]'),
      ).not.toBeNull(),
    )

    window.dispatchEvent(new WheelEvent('wheel', { deltaY: 40 }))

    await waitFor(() =>
      expect(canvasElement.querySelector('[data-guide-opening]')).toBeNull(),
    )
    await waitFor(() =>
      expect(canvasElement.querySelector('[data-now-line]')).not.toBeNull(),
    )
  },
}

const AN_IPAD = { width: 768, height: 1024 }

const AN_IPAD_TURNED = { width: 1024, height: 768 }

async function sidewaysInsideTheGrid(
  canvasElement: HTMLElement,
): Promise<void> {
  await afterTheArrival(canvasElement)

  const scroller = partOf(canvasElement, '[data-guide-scroll]')
  const page = partOf(canvasElement, 'main')
  const groups = Array.from(
    canvasElement.querySelectorAll<HTMLElement>('[data-guide-group]'),
  )
  const headings = Array.from(
    canvasElement.querySelectorAll<HTMLElement>('[data-guide-heading]'),
  )

  await expect(headings).toHaveLength(AERIAL_CHANNEL_FIXTURES.length)
  await expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth)
  await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)

  const down = scroller.scrollTop

  await expect(down).toBeGreaterThan(0)

  const end = headings.length - 1
  const lastGroup = groups[groups.length - 1]
  const last = AERIAL_CHANNEL_FIXTURES[end]
  const lastCarries = AERIAL_PROGRAM_FIXTURES.filter(
    (program) => program.channelId === last.id,
  )

  await expect(lastCarries.length).toBeGreaterThan(0)
  await waitFor(
    () =>
      expect(headings.filter((one) => one.textContent === '')).toHaveLength(0),
    { timeout: 10_000 },
  )

  scroller.scrollLeft = scroller.scrollWidth

  await expect(scroller.scrollLeft).toBeGreaterThan(0)
  await expect(scroller.scrollTop).toBe(down)
  await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)

  await waitFor(() => expect(headings[end]).toHaveTextContent(last.name))
  await expect(lastGroup.dataset.columns).toBe('1')
  await expect(
    lastGroup.querySelectorAll('[data-opens="program-panel"]'),
  ).toHaveLength(lastCarries.length)
  await expect(headings[0]).toHaveTextContent(AERIAL_CHANNEL_FIXTURES[0].name)

  const grid = scroller.getBoundingClientRect()

  for (const gutter of canvasElement.querySelectorAll<HTMLElement>(
    '[data-guide-gutter]',
  )) {
    await expect(gutter.getBoundingClientRect().left).toBeCloseTo(grid.left, 0)
  }

  await expect(headings[end].getBoundingClientRect().left).toBeCloseTo(
    lastGroup.getBoundingClientRect().left,
    0,
  )
  await expect(headings[end].getBoundingClientRect().top).toBeCloseTo(
    grid.top,
    0,
  )
}

export const iPadの幅: Story = {
  name: 'iPadの幅',
  args: { guide: aerial },
  parameters: { screen: AN_IPAD },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    await sidewaysInsideTheGrid(canvasElement)
  },
}

export const iPadを横にした幅: Story = {
  name: 'iPadを横にした幅',
  args: { guide: aerial },
  parameters: { screen: AN_IPAD_TURNED },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    await sidewaysInsideTheGrid(canvasElement)
  },
}

const AN_IPAD_AIR = { width: 834, height: 1194 }

function noSidewaysScroll(canvasElement: HTMLElement): void {
  const page = partOf(canvasElement, 'main')

  expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBe(
    window.innerWidth,
  )
  expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
}

async function theBandFoldsUnderTheFilter(
  canvasElement: HTMLElement,
): Promise<void> {
  await columnsFilled(canvasElement)

  const band = partOf(canvasElement, '[data-slot="guide-tools"]')
  const tools = within(band)
  const everywhere = within(canvasElement)
  const fold = tools.getByRole('button', { name: '絞り込み' })

  noSidewaysScroll(canvasElement)
  await expect(band.scrollWidth).toBeLessThanOrEqual(band.clientWidth)
  await expect(band.offsetHeight).toBeLessThan(2 * fold.offsetHeight)
  await expect(tools.getByRole('button', { name: '前の日' })).toBeVisible()
  await expect(fold).toBeVisible()
  await expect(fold).toHaveAttribute('aria-expanded', 'false')
  await expect(
    everywhere.queryByRole('group', { name: '放送の種別' }),
  ).toBeNull()
  await expect(
    everywhere.queryByRole('button', { name: '副チャンネル' }),
  ).toBeNull()
  await expect(
    everywhere.queryByRole('button', { name: '収集状態' }),
  ).toBeNull()
  await expect(
    everywhere.queryByRole('link', { name: '番組を検索' }),
  ).toBeNull()

  await userEvent.click(fold)
  await expect(fold).toHaveAttribute('aria-expanded', 'true')

  const opened = canvasElement.ownerDocument.getElementById(
    fold.getAttribute('aria-controls') ?? '',
  )

  await expect(opened).not.toBeNull()

  const inside = within(opened as HTMLElement)

  await expect(inside.getByRole('group', { name: '放送の種別' })).toBeVisible()
  await expect(inside.getByRole('button', { name: '収集状態' })).toBeVisible()
  await expect(inside.getByRole('link', { name: '番組を検索' })).toBeVisible()

  const subChannels = inside.getByRole('button', { name: '副チャンネル' })

  await expect(subChannels).toBeVisible()
  await expect(subChannels.getBoundingClientRect().top).toBeGreaterThanOrEqual(
    band.getBoundingClientRect().bottom,
  )

  await userEvent.click(subChannels)
  await expect(fold).toHaveTextContent('絞り込み 1')
  noSidewaysScroll(canvasElement)
}

export const iPadの幅では帯を絞り込みに畳む: Story = {
  name: 'iPadの幅では帯を絞り込みに畳む',
  args: { guide: base },
  parameters: { screen: AN_IPAD },
  play: async ({ canvasElement }) => {
    await theBandFoldsUnderTheFilter(canvasElement)
  },
}

export const 少し広いiPadでも帯を絞り込みに畳む: Story = {
  name: '少し広いiPadでも帯を絞り込みに畳む',
  args: { guide: base },
  parameters: { screen: AN_IPAD_AIR },
  play: async ({ canvasElement }) => {
    await theBandFoldsUnderTheFilter(canvasElement)
  },
}

export const iPadを横にした幅では帯を1行に並べる: Story = {
  name: 'iPadを横にした幅では帯を1行に並べる',
  args: { guide: base },
  parameters: { screen: AN_IPAD_TURNED },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const band = partOf(canvasElement, '[data-slot="guide-tools"]')
    const tools = within(band)
    const kinds = tools.getByRole('group', { name: '放送の種別' })
    const collection = tools.getByRole('button', { name: '収集状態' })

    noSidewaysScroll(canvasElement)
    await expect(tools.queryByRole('button', { name: '絞り込み' })).toBeNull()
    await expect(kinds).toBeVisible()
    await expect(
      tools.getByRole('button', { name: '副チャンネル' }),
    ).toBeVisible()
    await expect(collection).toBeVisible()
    await expect(band.offsetHeight).toBeLessThan(2 * collection.offsetHeight)
    await expect(band.scrollWidth).toBeLessThanOrEqual(band.clientWidth)
  },
}

const SIDEWAYS_PHONE = { width: 844, height: 390 }

const A_FULL_DAY_GUIDE = {
  ...base,
  ...A_FULL_DAY_WINDOW,
  channels: A_FULL_DAY_CHANNELS,
  programs: A_FULL_DAY_PROGRAMS.map(forTheGrid),
}

const PHONE_BOOKINGS = withBookings.map((program) => ({
  ...program,
  startMin: program.startMin + EVENING_MIN,
}))

function programsOfChannel(programs: Program[], channelId: string): Program[] {
  return programs
    .filter((program) => program.channelId === channelId)
    .sort((a, b) => a.startMin - b.startMin)
}

async function phoneList(canvasElement: HTMLElement): Promise<HTMLElement> {
  return waitFor(() => {
    const list = canvasElement.querySelector<HTMLElement>('[data-guide-list]')

    expect(list).not.toBeNull()
    expect(list!.getBoundingClientRect().height).toBeGreaterThan(0)

    return list!
  })
}

function rowsIn(list: HTMLElement): HTMLElement[] {
  return Array.from(list.querySelectorAll<HTMLElement>(':scope > ol > li'))
}

function pressOf(row: HTMLElement): HTMLButtonElement {
  return row.querySelector<HTMLButtonElement>(':scope > div > button')!
}

function chipsIn(canvasElement: HTMLElement): HTMLButtonElement[] {
  return within(canvasElement)
    .getByRole('group', { name: 'チャンネル' })
    .querySelectorAll<HTMLButtonElement>('button')
    .values()
    .toArray()
}

async function opensAtTheProgrammeOnAir(list: HTMLElement): Promise<void> {
  await waitFor(() => {
    const onAir = list.querySelector<HTMLElement>('[data-on-air]')

    expect(onAir).not.toBeNull()

    const room = list.getBoundingClientRect()
    const row = onAir!.getBoundingClientRect()
    const scrolled = Math.min(
      Math.max(0, onAir!.offsetTop - 48),
      list.scrollHeight - list.clientHeight,
    )
    const room_for_the_row_above = onAir!.offsetTop - scrolled

    expect(Math.abs(row.top - room.top - room_for_the_row_above)).toBeLessThan(
      2,
    )
    expect(row.bottom).toBeLessThanOrEqual(room.bottom)
  })
}

function aGridIsShown(canvasElement: HTMLElement): void {
  const grid = canvasElement.querySelector<HTMLElement>('[data-guide-scroll]')
  const phone = canvasElement.querySelector<HTMLElement>('[data-guide-phone]')

  expect(grid).not.toBeNull()
  expect(grid!.getBoundingClientRect().height).toBeGreaterThan(0)
  expect(phone === null || getComputedStyle(phone).display === 'none').toBe(
    true,
  )
}

export const 電話では局ごとの一覧になる: Story = {
  args: { guide: base },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)
    const first = CHANNEL_FIXTURES[0]
    const expected = programsOfChannel(base.programs, first.id)
    const rows = rowsIn(list)

    await expect(canvasElement.querySelector('[data-guide-scroll]')).toBeNull()
    await expect(rows).toHaveLength(expected.length)

    for (const [index, program] of expected.entries()) {
      await expect(rows[index]).toHaveTextContent(halfWidthOf(program.title))
      await expect(rows[index]).toHaveTextContent(program.startLabel)
      await expect(
        pressOf(rows[index]).getBoundingClientRect().height,
      ).toBeGreaterThanOrEqual(44)
    }

    const chips = chipsIn(canvasElement)

    await expect(chips).toHaveLength(CHANNEL_FIXTURES.length)
    await expect(chips[0]).toHaveAttribute('aria-pressed', 'true')

    for (const chip of chips.slice(1)) {
      await expect(chip).toHaveAttribute('aria-pressed', 'false')
    }

    for (const chip of chips) {
      await expect(chip.getBoundingClientRect().height).toBeGreaterThanOrEqual(
        44,
      )
    }

    await expect(
      within(canvasElement).getByRole('button', { name: '絞り込み' }),
    ).toBeVisible()
    await expect(
      within(canvasElement).queryByRole('group', { name: '放送の種別' }),
    ).toBeNull()
  },
}

export const 狭い電話でも局ごとの一覧: Story = {
  args: { guide: base },
  parameters: { screen: NARROW_PHONE },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)

    await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth)
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBe(
      NARROW_PHONE.width,
    )
  },
}

export const 畳む先が無ければ電話の幅でも操作子を出さない: Story = {
  args: 畳む先が無ければ操作子を出さない.args,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await phoneList(canvasElement)
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '絞り込み' }),
    )

    await expect(
      within(canvasElement).queryByRole('button', { name: '副チャンネル' }),
    ).toBeNull()
    await expect(
      chipsIn(canvasElement).map((chip) => chip.textContent),
    ).not.toContain(SPLIT_REPEATING_IT.name)
  },
}

export const 電話の局の帯には別番組のある副チャンネルだけ並ぶ: Story = {
  args: { guide: SPLIT_LINE_UP_GUIDE },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await phoneList(canvasElement)

    const chips = chipsIn(canvasElement).map((chip) => chip.textContent ?? '')

    await expect(chips).toHaveLength(3)
    await expect(chips[1]).toContain(SPLIT_WITH_ITS_OWN.name)
    await expect(chips.join(' ')).not.toContain(SPLIT_REPEATING_IT.name)

    await userEvent.click(chipsIn(canvasElement)[1])

    const rows = rowsIn(await phoneList(canvasElement))

    await expect(rows).toHaveLength(
      A_STATION_AS_IT_GOES_OUT.filter(
        (program) => program.channelId === SPLIT_WITH_ITS_OWN.id,
      ).length,
    )
  },
}

export const 電話では放送中の番組から開く: Story = {
  args: { guide: A_FULL_DAY_GUIDE },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)
    const programs = programsOfChannel(
      A_FULL_DAY_GUIDE.programs,
      A_FULL_DAY_CHANNELS[0].id,
    )
    const rows = rowsIn(list)

    await expect(programs.length).toBeGreaterThanOrEqual(30)
    await expect(rows).toHaveLength(programs.length)
    await opensAtTheProgrammeOnAir(list)

    const onAirAt = rows.findIndex((row) => row.hasAttribute('data-on-air'))

    await expect(onAirAt).toBe(
      programs.findIndex((program) =>
        isOnAir(program, A_FULL_DAY_GUIDE.nowMin),
      ),
    )
    await expect(rows[onAirAt]).toHaveTextContent(A_FULL_DAY_GUIDE.nowLabel!)

    const past = rows.slice(0, onAirAt)
    const ahead = rows.slice(onAirAt + 1)

    for (const row of past) {
      await expect(row).toHaveAttribute('data-past')
    }

    for (const row of ahead) {
      await expect(row).not.toHaveAttribute('data-past')
    }

    const groundOf = (row: HTMLElement) =>
      getComputedStyle(row.firstElementChild as HTMLElement).background

    await expect(groundOf(past[0])).not.toBe(groundOf(ahead[0]))
    await expect(groundOf(past[0])).not.toBe(groundOf(rows[onAirAt]))
    await expect(groundOf(ahead[0])).not.toBe(groundOf(rows[onAirAt]))

    list.scrollTop = 0
    await waitFor(() => expect(list.scrollTop).toBe(0))
    await expect(rows[0].getBoundingClientRect().top).toBeGreaterThanOrEqual(
      list.getBoundingClientRect().top - 1,
    )

    list.scrollTop = list.scrollHeight
    await waitFor(() =>
      expect(rows.at(-1)!.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        list.getBoundingClientRect().bottom + 1,
      ),
    )
  },
}

export const 電話では帯で局が替わる: Story = {
  args: { guide: A_FULL_DAY_GUIDE },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)

    list.scrollTop = 0

    const chips = chipsIn(canvasElement)
    const second = A_FULL_DAY_CHANNELS[1]

    await userEvent.click(chips[1])

    await waitFor(() =>
      expect(chipsIn(canvasElement)[1]).toHaveAttribute('aria-pressed', 'true'),
    )
    await expect(chipsIn(canvasElement)[0]).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    const expected = programsOfChannel(A_FULL_DAY_GUIDE.programs, second.id)
    const rows = rowsIn(list)

    await expect(rows).toHaveLength(expected.length)
    await expect(rows[0]).toHaveTextContent(halfWidthOf(expected[0].title))
    await opensAtTheProgrammeOnAir(list)

    const far = chipsIn(canvasElement).at(-1)!

    await userEvent.click(far)
    await waitFor(() => expect(far).toHaveAttribute('aria-pressed', 'true'))

    const strip = within(canvasElement).getByRole('group', {
      name: 'チャンネル',
    })
    const shown = far.getBoundingClientRect()
    const room = strip.getBoundingClientRect()

    await expect(shown.left).toBeGreaterThanOrEqual(room.left - 1)
    await expect(shown.right).toBeLessThanOrEqual(room.right + 1)
  },
}

export const 電話では押した行の下に詳細が開いて閉じる: Story = {
  args: { guide: base },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)
    const doc = canvasElement.ownerDocument
    const onAir = list.querySelector<HTMLElement>('[data-on-air]')!
    const press = pressOf(onAir)

    await userEvent.click(press)

    await waitFor(() => expect(press).toHaveAttribute('aria-expanded', 'true'))

    const detail = press.parentElement!.nextElementSibling as HTMLElement | null

    await expect(detail).not.toBeNull()
    await expect(detail!.querySelector('[data-program-detail]')).not.toBeNull()
    await expect(detail!.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      press.getBoundingClientRect().bottom - 1,
    )
    await expect(doc.querySelector('[data-slot="dialog-content"]')).toBeNull()
    await expect(list.querySelectorAll('[data-program-detail]')).toHaveLength(1)

    const next = pressOf(rowsIn(list)[rowsIn(list).indexOf(onAir) + 1])

    await userEvent.click(next)
    await waitFor(() => expect(next).toHaveAttribute('aria-expanded', 'true'))
    await expect(press).toHaveAttribute('aria-expanded', 'false')
    await expect(list.querySelectorAll('[data-program-detail]')).toHaveLength(1)

    await userEvent.click(next)
    await waitFor(() => expect(next).toHaveAttribute('aria-expanded', 'false'))
    await expect(list.querySelector('[data-program-detail]')).toBeNull()
  },
}

export const 電話の詳細から予約する: Story = {
  args: {
    guide: base,
    onReserve: fn(async (): Promise<ReservationWrite> => ({ state: 'ok' })),
  },
  parameters: { screen: PHONE },
  play: async ({ canvasElement, args }) => {
    const list = await phoneList(canvasElement)
    const programs = programsOfChannel(base.programs, CHANNEL_FIXTURES[0].id)
    const ahead = programs.find(
      (program) => !program.booking && program.startMin > base.nowMin,
    )!
    const row = rowsIn(list)[programs.indexOf(ahead)]

    await userEvent.click(pressOf(row))

    const reserve = await within(row).findByRole('button', {
      name: '録画予約',
    })

    await userEvent.click(reserve)
    await waitFor(() => expect(args.onReserve).toHaveBeenCalledWith(ahead.id))
  },
}

const cancelOnAPhone = fn(async (): Promise<ReservationWrite> => ({
  state: 'ok',
}))

export const 電話の予約の印: Story = {
  args: {
    guide: { ...base, programs: PHONE_BOOKINGS },
    onCancel: cancelOnAPhone,
  },
  parameters: { screen: PHONE },
  beforeEach: () => {
    cancelOnAPhone.mockClear()
  },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)
    const seen = new Set<string>()

    for (const [nth, channel] of CHANNEL_FIXTURES.entries()) {
      await userEvent.click(chipsIn(canvasElement)[nth])
      await waitFor(() =>
        expect(chipsIn(canvasElement)[nth]).toHaveAttribute(
          'aria-pressed',
          'true',
        ),
      )

      const programs = programsOfChannel(PHONE_BOOKINGS, channel.id)
      const rows = rowsIn(list)

      for (const [index, program] of programs.entries()) {
        const expected = bookingMarkOf(program.booking)
        const mark = rows[index].querySelector<HTMLElement>(
          '[data-booking-mark]',
        )

        if (expected === undefined) {
          await expect(mark).toBeNull()
          continue
        }

        await expect(mark).not.toBeNull()
        await expect(mark!.dataset.bookingMark).toBe(expected)
        await expect(mark!.getBoundingClientRect().width).toBeGreaterThan(0)
        await expect(
          mark!
            .querySelector<HTMLElement>('[data-booking-word]')!
            .getBoundingClientRect().width,
        ).toBeGreaterThan(0)
        await expect(getComputedStyle(mark!).color).toBe(
          colourOf(BOOKING_TONE[expected], rows[index]),
        )
        const said = mark!.parentElement!.textContent ?? ''

        await expect(said.indexOf(mark!.textContent ?? '')).toBeLessThan(
          said.indexOf(halfWidthOf(program.title).slice(0, 4)),
        )
        seen.add(expected)

        if (expected === 'booked' && cancelOnAPhone.mock.calls.length === 0) {
          await userEvent.click(pressOf(rows[index]))

          const surface = await waitFor(() => {
            const found = rows[index].querySelector<HTMLElement>(
              '[data-booking="scheduled"]',
            )

            expect(found).not.toBeNull()

            return found!
          })

          await userEvent.click(
            within(surface).getByRole('button', { name: '予約を取り消し' }),
          )
          await waitFor(() =>
            expect(cancelOnAPhone).toHaveBeenCalledWith(program.booking!.id),
          )
          await userEvent.click(pressOf(rows[index]))
        }

        if (expected === 'recording') {
          await userEvent.click(pressOf(rows[index]))
          await waitFor(() =>
            expect(
              rows[index].querySelector('[data-booking="recording"]'),
            ).not.toBeNull(),
          )
          await userEvent.click(pressOf(rows[index]))
        }
      }
    }

    await expect(seen).toEqual(new Set(['booked', 'recording', 'conflict']))
  },
}

export const 電話で現在時刻へ戻る: Story = {
  args: { guide: A_FULL_DAY_GUIDE },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)

    await opensAtTheProgrammeOnAir(list)
    await expect(list.scrollTop).toBeGreaterThan(0)
    list.scrollTop = 0
    await userEvent.click(
      within(
        canvasElement.querySelector<HTMLElement>('[data-slot="top-bar"]')!,
      ).getByRole('button', { name: '現在時刻' }),
    )

    await opensAtTheProgrammeOnAir(list)
  },
}

export const 電話で別の日: Story = {
  args: {
    guide: {
      ...A_FULL_DAY_GUIDE,
      day: GUIDE_DAYS[2],
      nowMin: undefined,
      nowLabel: undefined,
    },
  },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)

    await expect(list.scrollTop).toBe(0)
    await expect(list.querySelector('[data-on-air]')).toBeNull()
    await expect(list.querySelector('[data-past]')).toBeNull()

    const today = within(
      canvasElement.querySelector<HTMLElement>('[data-slot="top-bar"]')!,
    ).getByRole('button', { name: '今日' })

    await expect(today).toBeVisible()
    await expect(
      within(
        canvasElement.querySelector<HTMLElement>('[data-slot="top-bar"]')!,
      ).queryByRole('button', { name: '現在時刻' }),
    ).toBeNull()
    await userEvent.click(today)
    await expect(getRouter().replace).toHaveBeenLastCalledWith('/guide', {
      scroll: false,
    })
  },
}

export const 横向きの電話は局を列に並べる: Story = {
  args: { guide: base },
  parameters: { screen: SIDEWAYS_PHONE, coarse: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await columnsFilled(canvasElement)
    aGridIsShown(canvasElement)

    await expect(canvasElement.querySelector('[data-pane="list"]')).toBeNull()

    const bar = canvasElement.querySelector<HTMLElement>(
      '[data-slot="top-bar"]',
    )!

    await expect(
      within(bar).getByRole('link', { name: '番組を検索' }),
    ).toBeVisible()

    const cell = canvasElement.querySelector<HTMLElement>(
      '[data-time="onAir"]',
    )!

    await userEvent.click(cell)
    await expect(await screen.findByRole('dialog')).toBeVisible()
  },
}

export const 幅600pxからは表: Story = {
  name: '幅600pxからは表',
  args: { guide: base },
  parameters: { screen: FROM_600 },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)
    aGridIsShown(canvasElement)
    await theBandFoldsUnderTheFilter(canvasElement)
  },
}

const REST_ARRIVES = 'vela-story-guide-rest-arrives'

const LIST_SHOWS = 'vela-story-guide-list-shows'

const OPENING_HOURS = A_FULL_DAY_GUIDE.programs.filter(
  (program) =>
    program.startMin + program.durationMin > A_FULL_DAY_GUIDE.nowMin - 60 &&
    program.startMin < A_FULL_DAY_GUIDE.nowMin + 120,
)

function TheRestArrivesLater(props: Parameters<typeof GuideView>[0]) {
  const [whole, setWhole] = useState(false)

  useEffect(() => {
    const arrive = (): void => setWhole(true)

    window.addEventListener(REST_ARRIVES, arrive)

    return () => window.removeEventListener(REST_ARRIVES, arrive)
  }, [])

  return (
    <GuideView
      {...props}
      guide={{
        ...A_FULL_DAY_GUIDE,
        programs: whole ? A_FULL_DAY_GUIDE.programs : OPENING_HOURS,
      }}
    />
  )
}

function HiddenUntilTurned(props: Parameters<typeof GuideView>[0]) {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const show = (): void => setShown(true)

    window.addEventListener(LIST_SHOWS, show)

    return () => window.removeEventListener(LIST_SHOWS, show)
  }, [])

  return (
    <div className={shown ? 'contents' : 'hidden'}>
      <GuideView {...props} />
    </div>
  )
}

const firstChannelRows = (whole: boolean) =>
  programsOfChannel(
    whole ? A_FULL_DAY_GUIDE.programs : OPENING_HOURS,
    A_FULL_DAY_CHANNELS[0].id,
  ).length

export const 電話では残りが届いたあとも放送中の行が見える: Story = {
  args: { guide: A_FULL_DAY_GUIDE },
  parameters: { screen: PHONE },
  render: (args) => <TheRestArrivesLater {...args} />,
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)

    await waitFor(() =>
      expect(rowsIn(list)).toHaveLength(firstChannelRows(false)),
    )
    await opensAtTheProgrammeOnAir(list)

    window.dispatchEvent(new Event(REST_ARRIVES))

    await waitFor(() =>
      expect(rowsIn(list)).toHaveLength(firstChannelRows(true)),
    )
    await expect(firstChannelRows(true)).toBeGreaterThan(
      firstChannelRows(false),
    )
    await opensAtTheProgrammeOnAir(list)
  },
}

export const 電話では送ったあとに残りが届いても見ていた行が動かない: Story = {
  args: { guide: A_FULL_DAY_GUIDE },
  parameters: { screen: PHONE },
  render: (args) => <TheRestArrivesLater {...args} />,
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)

    await opensAtTheProgrammeOnAir(list)
    await afterTheArrival(canvasElement)

    list.dispatchEvent(new WheelEvent('wheel', { deltaY: 120 }))
    list.scrollTop += 120

    const room = list.getBoundingClientRect()
    const looked = await waitFor(() => {
      const row = rowsIn(list).find(
        (one) => one.getBoundingClientRect().bottom > room.top + 1,
      )

      expect(row).toBeDefined()

      return row!
    })
    const title = pressOf(looked).textContent
    const was = looked.getBoundingClientRect().top

    window.dispatchEvent(new Event(REST_ARRIVES))

    await waitFor(() =>
      expect(rowsIn(list)).toHaveLength(firstChannelRows(true)),
    )

    const same = rowsIn(list).find((one) => pressOf(one).textContent === title)

    await expect(same).toBeDefined()
    await waitFor(() =>
      expect(Math.abs(same!.getBoundingClientRect().top - was)).toBeLessThan(2),
    )
  },
}

export const 横から縦に替えると放送中の行から始まる: Story = {
  args: { guide: A_FULL_DAY_GUIDE },
  parameters: { screen: PHONE },
  render: (args) => <HiddenUntilTurned {...args} />,
  play: async ({ canvasElement }) => {
    const hidden = canvasElement.querySelector<HTMLElement>('[data-guide-list]')

    await expect(hidden).not.toBeNull()
    await expect(hidden!.getBoundingClientRect().height).toBe(0)

    window.dispatchEvent(new Event(LIST_SHOWS))

    const list = await phoneList(canvasElement)

    await opensAtTheProgrammeOnAir(list)
  },
}

export const 幅600pxで番組を押すと対話が開く: Story = {
  name: '幅600pxで番組を押すと対話が開く',
  args: { guide: base },
  parameters: { screen: FROM_600 },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const cell = Array.from(
      canvasElement.querySelectorAll<HTMLElement>(
        '[data-opens="program-panel"]',
      ),
    ).find((one) => one.getBoundingClientRect().width > 0)!

    cell.scrollIntoView({ block: 'center' })
    await userEvent.click(cell)

    const surface = await openedPanel(canvasElement)

    await expect(surface.querySelector('[data-program-detail]')).not.toBeNull()
    await expect(
      canvasElement.querySelector('[data-guide-list] [data-program-detail]'),
    ).toBeNull()
  },
}

const reserved: string[] = []
const cancelled: string[] = []

export const 電話では行の丸で1回で予約し知らせで取り消せる: Story = {
  args: { guide: base, onReserve: reserveIt, onCancel: cancelIt },
  parameters: { screen: PHONE },
  beforeEach: () => {
    reserved.length = 0
    cancelled.length = 0
  },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)
    const free = [
      ...list.querySelectorAll<HTMLElement>(
        '[data-slot="reserve-circle"][data-mark="none"]',
      ),
    ][0]
    const row = free.closest<HTMLElement>('li')!

    await expect(free.getBoundingClientRect().width).toBeGreaterThanOrEqual(44)
    await expect(
      pressOf(row).getBoundingClientRect().right,
    ).toBeLessThanOrEqual(free.getBoundingClientRect().left + 1)

    await userEvent.click(free)
    await waitFor(() => expect(reserved).toHaveLength(1))
    await expect(free).toHaveAttribute('data-mark', 'booked')
    await expect(pressOf(row)).toHaveAttribute('aria-expanded', 'false')

    const toast = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>(
        '[data-slot="toast"]',
      )

      expect(found).not.toBeNull()

      return found!
    })

    await expect(toast).toHaveTextContent('予約しました')
    await userEvent.click(
      within(toast).getByRole('button', { name: '取り消す' }),
    )
    await expect(cancelled).toEqual([`r-${reserved[0]}`])
  },
}

export const 電話では録画中の丸を押すと停止を確かめる: Story = {
  args: {
    guide: { ...base, programs: PHONE_BOOKINGS },
    onCancel: cancelIt,
  },
  parameters: { screen: PHONE },
  beforeEach: () => {
    cancelled.length = 0
    stopsAsked.length = 0
  },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)
    const going = list.querySelector<HTMLElement>(
      'li[data-on-air] [data-slot="reserve-circle"][data-mark="recording"]',
    )!

    await userEvent.click(going)

    const dialog = within(await screen.findByRole('alertdialog'))

    await expect(stopsAsked).toEqual([])
    await userEvent.click(dialog.getByRole('button', { name: '停止する' }))
    await waitFor(() => expect(stopsAsked).toHaveLength(1))
    await expect(stopsAsked[0]).toMatch(/^booking-/)
    await expect(cancelled).toEqual([])
  },
}

export const 電話では終わった番組に丸を置かず開いた行の右は閉じる: Story = {
  args: { guide: A_FULL_DAY_GUIDE },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)
    const past = list.querySelector<HTMLElement>('li[data-past]')

    if (past) {
      await expect(
        past.querySelector('[data-slot="reserve-circle"]'),
      ).toBeNull()
    }

    const live = list.querySelector<HTMLElement>('li[data-on-air]')!

    await userEvent.click(pressOf(live))
    await expect(pressOf(live)).toHaveAttribute('aria-expanded', 'true')

    const close = within(live).getByRole('button', { name: '閉じる' })

    await userEvent.click(close)
    await expect(pressOf(live)).toHaveAttribute('aria-expanded', 'false')
  },
}

export const 電話では上の帯に日付と番組を検索と絞り込みを置く: Story = {
  args: { guide: base },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await phoneList(canvasElement)

    const bar = within(
      canvasElement.querySelector<HTMLElement>('[data-slot="top-bar"]')!,
    )

    await expect(bar.getByRole('link', { name: '番組を検索' })).toHaveAttribute(
      'href',
      '/search',
    )

    const day = bar.getByRole('button', { name: /日を選択/ })

    await userEvent.click(day)

    const days = canvasElement.querySelector<HTMLElement>(
      '[data-slot="phone-days"]',
    )!

    await expect(days).toBeVisible()
    await expect(
      within(days).getByRole('button', { pressed: true }),
    ).toBeVisible()

    const filter = bar.getByRole('button', { name: '絞り込み' })

    await userEvent.click(filter)
    await expect(filter).toHaveAttribute('aria-expanded', 'true')
    await expect(
      within(canvasElement).getByRole('group', { name: '放送の種別' }),
    ).toBeVisible()
    await expect(
      within(canvasElement).queryByRole('link', { name: '番組を検索' }),
    ).toBe(bar.getByRole('link', { name: '番組を検索' }))
  },
}

const watchIt = fn(
  async (_programmeId: string, draft: WatchDraft): Promise<WatchWrite> => ({
    state: 'ok',
    watch: { id: 'watch-asked', leadMinutes: draft.leadMinutes },
  }),
)

const unwatchIt = fn(async (_watchId: string): Promise<NotificationWrite> => ({
  state: 'ok',
}))

const NOTICING: Noticing = {
  offer: {
    leadMinutes: 3,
    destinations: [
      { id: 'dest-slack', name: '家の Slack' },
      { id: 'dest-ipad', name: 'iPad の Safari' },
    ],
  },
  onWatch: watchIt,
  onUnwatch: unwatchIt,
}

const TOLD_WHEN_IT_STARTS = programsOfChannel(
  base.programs,
  CHANNEL_FIXTURES[0].id,
).find((program) => !program.booking && program.startMin > base.nowMin)!

const WITH_A_NOTICE = {
  ...base,
  programs: base.programs.map((program) =>
    program.id === TOLD_WHEN_IT_STARTS.id
      ? { ...program, watch: { id: 'watch-told', leadMinutes: 3 as const } }
      : program,
  ),
}

function cellFor(canvasElement: HTMLElement, programmeId: string): HTMLElement {
  return canvasElement.querySelectorAll<HTMLElement>(
    '[data-opens="program-panel"]',
  )[IN_GRID_ORDER.findIndex((one) => one.id === programmeId)]
}

async function theBellSitsInTheCorner(cell: HTMLElement): Promise<void> {
  const bell = cell.querySelector<HTMLElement>('[data-slot="notify-bell"]')!
  const drawn = bell.getBoundingClientRect()
  const room = cell.getBoundingClientRect()

  await expect(bell).toHaveTextContent('視聴予約')
  await expect(drawn.width).toBeGreaterThan(0)
  await expect(drawn.top).toBeGreaterThanOrEqual(room.top)
  await expect(drawn.bottom).toBeLessThanOrEqual(room.bottom + 0.5)
  await expect(drawn.right).toBeLessThanOrEqual(room.right)
  await expect(drawn.left).toBeGreaterThan(room.left + room.width / 2)
  await expect(cell.querySelector('[data-booking-mark]')).toBeNull()
}

export const 視聴予約した番組は札の角にベルが付く: Story = {
  args: { guide: WITH_A_NOTICE, noticing: NOTICING },
  parameters: { screen: A_LAPTOP },
  beforeEach: () => {
    unwatchIt.mockClear()
  },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const cell = cellFor(canvasElement, TOLD_WHEN_IT_STARTS.id)

    await expect(
      canvasElement.querySelectorAll(
        '[data-opens="program-panel"] [data-slot="notify-bell"]',
      ),
    ).toHaveLength(
      IN_GRID_ORDER.filter((one) => one.id === TOLD_WHEN_IT_STARTS.id).length,
    )
    await theBellSitsInTheCorner(cell)
    await expect(
      cell.nextElementSibling?.matches('[data-slot="reserve-plus"]') ?? false,
    ).toBe(false)

    cell.scrollIntoView({ block: 'center' })
    await userEvent.click(cell)

    const surface = within(await openedPanel(canvasElement))

    await expect(surface.getByText('開始 3 分前に通知')).toBeVisible()
    await userEvent.click(surface.getByRole('button', { name: STOP_NOTIFYING }))
    await waitFor(() => expect(unwatchIt).toHaveBeenCalledWith('watch-told'))
  },
}

export const 番組の詳細から視聴予約する: Story = {
  args: { guide: base, noticing: NOTICING },
  parameters: { screen: A_LAPTOP },
  beforeEach: () => {
    watchIt.mockClear()
  },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    const cell = cellFor(canvasElement, TOLD_WHEN_IT_STARTS.id)

    cell.scrollIntoView({ block: 'center' })
    await userEvent.click(cell)

    const surface = within(await openedPanel(canvasElement))
    const ask = surface.getByRole('button', { name: NOTIFY_START })

    await expect(
      surface.getByRole('button', { name: '録画予約' }),
    ).toBeVisible()
    await userEvent.click(ask)

    const form = within(
      await screen.findByRole('dialog', { name: NOTIFY_START }),
    )

    await userEvent.click(
      within(form.getByRole('group', { name: '通知時刻' })).getByRole(
        'button',
        {
          name: '5 分前',
        },
      ),
    )
    await userEvent.click(form.getByRole('button', { name: '視聴予約する' }))

    await waitFor(() =>
      expect(watchIt).toHaveBeenCalledWith(TOLD_WHEN_IT_STARTS.id, {
        leadMinutes: 5,
        destinations: ['dest-slack', 'dest-ipad'],
      }),
    )
    await expect(
      await screen.findByText('開始の 5 分前に通知します'),
    ).toBeVisible()
  },
}

export const 始まった番組には視聴予約を置かない: Story = {
  args: { guide: base, noticing: NOTICING },
  parameters: { screen: A_LAPTOP },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)

    for (const time of ['onAir', 'ended']) {
      const cell = canvasElement.querySelector<HTMLElement>(
        `[data-opens="program-panel"][data-time="${time}"]`,
      )!

      cell.scrollIntoView({ block: 'center' })
      await userEvent.click(cell)

      const surface = await openedPanel(canvasElement)

      await expect(
        within(surface).queryByRole('button', { name: NOTIFY_START }),
      ).toBeNull()

      await userEvent.keyboard('{Escape}')
      await waitFor(() =>
        expect(
          canvasElement.ownerDocument.querySelector(
            '[data-slot="dialog-content"]',
          ),
        ).toBeNull(),
      )
    }
  },
}

export const 電話では視聴予約した番組の行にベルが付く: Story = {
  args: { guide: WITH_A_NOTICE, noticing: NOTICING },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)
    const row = list.querySelector<HTMLElement>(
      `[data-programme="${TOLD_WHEN_IT_STARTS.id}"]`,
    )!

    await expect(
      list.querySelectorAll('[data-slot="notify-bell"]'),
    ).toHaveLength(1)

    const bell = row.querySelector<HTMLElement>('[data-slot="notify-bell"]')!

    await expect(bell).toHaveTextContent('視聴予約')
    await expect(bell.getBoundingClientRect().width).toBeGreaterThan(0)

    row.scrollIntoView({ block: 'center' })
    await userEvent.click(pressOf(row))

    await expect(
      await within(row).findByRole('button', { name: STOP_NOTIFYING }),
    ).toBeVisible()
    await expect(within(row).getByText('開始 3 分前に通知')).toBeVisible()
  },
}

export const 電話の詳細から視聴予約する: Story = {
  args: { guide: base, noticing: NOTICING },
  parameters: { screen: PHONE },
  beforeEach: () => {
    watchIt.mockClear()
  },
  play: async ({ canvasElement }) => {
    const list = await phoneList(canvasElement)
    const row = list.querySelector<HTMLElement>(
      `[data-programme="${TOLD_WHEN_IT_STARTS.id}"]`,
    )!

    row.scrollIntoView({ block: 'center' })
    await userEvent.click(pressOf(row))
    await userEvent.click(
      await within(row).findByRole('button', { name: NOTIFY_START }),
    )

    const form = within(
      await screen.findByRole('dialog', { name: NOTIFY_START }),
    )

    await userEvent.click(form.getByRole('button', { name: '視聴予約する' }))
    await waitFor(() =>
      expect(watchIt).toHaveBeenCalledWith(TOLD_WHEN_IT_STARTS.id, {
        leadMinutes: 3,
        destinations: ['dest-slack', 'dest-ipad'],
      }),
    )
  },
}

export const 横向きの電話でも札の角にベルが付く: Story = {
  args: { guide: WITH_A_NOTICE, noticing: NOTICING },
  parameters: { screen: SIDEWAYS_PHONE, coarse: true },
  play: async ({ canvasElement }) => {
    await columnsFilled(canvasElement)
    aGridIsShown(canvasElement)

    const cell = cellFor(canvasElement, TOLD_WHEN_IT_STARTS.id)

    cell.scrollIntoView({ block: 'center', inline: 'center' })
    await theBellSitsInTheCorner(cell)
  },
}

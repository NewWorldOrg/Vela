import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import { isOnAir, relationDestinationOf } from '@/lib/guide'
import type {
  NotificationWrite,
  Noticing,
  WatchDraft,
  WatchWrite,
} from '@/lib/notifications'
import { searchConditionOfQuery, searchTermsOf } from '@/lib/search-condition'
import { wayBackFrom } from '@/lib/way-back'
import type { ProgramDetail } from '@/repository/programs'
import {
  NOW_MIN,
  PROGRAM_DETAIL_FIXTURES as PROGRAM_DETAIL_AS_WRITTEN,
  PROGRAM_FIXTURES,
} from '@/repository/programs.fixtures'
import type { ReservationWrite } from '@/repository/reservations'
import { writtenFromNow } from '@/stories/fixtures/reservations-from-now'
import { ProgramDetailView } from '@/components/guide/program-detail-view'
import { NOTIFY_START, STOP_NOTIFYING } from '@/lib/notifications-wording'
import { inTheApp } from '@/stories/frames'
import { NARROW_PHONE, PHONE } from '@/stories/rows-as-cards'
import { standsOnAGround } from '@/stories/stands-on-a-ground'
import { saying } from '@/stories/saying'
import { stopping } from '@/stories/fixtures/stopping-a-recording'

const meta = {
  title: 'Screens/番組表/番組詳細',
  component: ProgramDetailView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/guide/programs/p001' },
    },
    layout: 'fullscreen',
  },
  args: {
    onReserve: async (): Promise<ReservationWrite> => ({ state: 'ok' }),
    onCancel: fn(async (): Promise<ReservationWrite> => ({ state: 'ok' })),
    onRevise: fn(async (): Promise<ReservationWrite> => ({ state: 'ok' })),
    onStop: stopping,
  },
  decorators: [inTheApp],
} satisfies Meta<typeof ProgramDetailView>

export default meta
type Story = StoryObj<typeof meta>

const PROGRAM_DETAIL_FIXTURES = writtenFromNow(PROGRAM_DETAIL_AS_WRITTEN)

const standard = PROGRAM_DETAIL_FIXTURES.standard

async function reads(
  canvasElement: HTMLElement,
  detail: ProgramDetail,
): Promise<void> {
  const canvas = within(canvasElement)
  const { program } = detail
  const body = canvasElement.querySelector<HTMLElement>('[data-program-detail]')

  await expect(body).not.toBeNull()

  const reading = (body!.textContent ?? '').replace(/\s+/g, ' ').trim()

  await expect(
    canvas.getByRole('heading', { name: program.title }),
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
      canvas.getByRole('heading', { name: item.heading }),
    ).toBeVisible()
    await expect(reading).toContain(item.text.replace(/\s+/g, ' ').trim())
  }

  for (const other of program.related ?? []) {
    const destination = relationDestinationOf(
      other,
      isOnAir(program, detail.nowMin),
    )

    if (destination.to === 'programme') {
      await expect(
        canvasElement.querySelector(
          `a[href="/guide/programs/${destination.key}"]`,
        ),
      ).not.toBeNull()
    }

    if (destination.to === 'live') {
      await expect(
        canvasElement.querySelector(
          `a[href^="/live?ch=${destination.channelId}"]`,
        ),
      ).not.toBeNull()
    }
  }
}

const simulcast = PROGRAM_DETAIL_FIXTURES.simulcast

const simulcastElsewhere = (simulcast.program.related ?? []).filter(
  (other) => other.kind === 'shared',
)

const BOOKING = PROGRAM_FIXTURES.find((program) => program.booking)!.booking!

const beingRecorded: ProgramDetail = {
  ...standard,
  program: {
    ...standard.program,
    booked: true,
    booking: { ...BOOKING, standing: 'recording' },
  },
}

export const 通常: Story = {
  args: { detail: standard },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await reads(canvasElement, standard)
    await expect(
      canvas.getByRole('link', { name: '番組表へ' }),
    ).toHaveAttribute('href', '/guide')
  },
}

const ASKED_IN_THE_SEARCH = 'q=%E8%A6%B3%E6%B8%AC%E6%89%80&genre=news&page=2'

export const 検索から開いた詳細は同じ検索へ戻る: Story = {
  args: {
    detail: PROGRAM_DETAIL_FIXTURES.relayed,
    way: wayBackFrom('search', new URLSearchParams(ASKED_IN_THE_SEARCH)),
  },
  parameters: {
    nextjs: {
      navigation: {
        pathname: '/search/programs/p001',
        query: { q: '観測所', genre: 'news', page: '2' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByRole('link', { name: '検索へ' })).toHaveAttribute(
      'href',
      `/search?${ASKED_IN_THE_SEARCH}`,
    )
    await expect(canvas.queryByRole('link', { name: '番組表へ' })).toBeNull()

    const related = (PROGRAM_DETAIL_FIXTURES.relayed.program.related ?? [])
      .map((other) =>
        relationDestinationOf(
          other,
          isOnAir(
            PROGRAM_DETAIL_FIXTURES.relayed.program,
            PROGRAM_DETAIL_FIXTURES.relayed.nowMin,
          ),
        ),
      )
      .flatMap((destination) =>
        destination.to === 'programme' ? [destination.key] : [],
      )

    await expect(related.length).toBeGreaterThan(0)

    for (const key of related) {
      await expect(
        canvasElement.querySelector(
          `a[href="/search/programs/${key}?${ASKED_IN_THE_SEARCH}"]`,
        ),
        '検索から開いた詳細の先の番組が番組表の道へ出てしまう',
      ).not.toBeNull()
    }
  },
}

export const 情報最小: Story = {
  args: { detail: PROGRAM_DETAIL_FIXTURES.minimal },
  play: async ({ canvasElement }) => {
    const detail = PROGRAM_DETAIL_FIXTURES.minimal

    await reads(canvasElement, detail)
    await expect(detail.program.description).toBeUndefined()
    await expect(detail.program.items ?? []).toHaveLength(0)
    await expect(
      canvasElement.querySelectorAll('[data-program-detail] h2'),
    ).toHaveLength(0)
    await expect(
      canvasElement.querySelector('[data-program-detail] dl dd')?.textContent,
    ).toBe('なし')
  },
}

export const 改行を含む本文: Story = {
  args: { detail: PROGRAM_DETAIL_FIXTURES.multiline },
  play: async ({ canvasElement }) => {
    await reads(canvasElement, PROGRAM_DETAIL_FIXTURES.multiline)
  },
}

export const 終了未定: Story = {
  args: { detail: PROGRAM_DETAIL_FIXTURES.undecided },
  play: async ({ canvasElement }) => {
    await reads(canvasElement, PROGRAM_DETAIL_FIXTURES.undecided)
    await expect(
      canvasElement.querySelector('[data-program-detail]')?.textContent,
    ).toContain('終了未定')
  },
}

export const リレーあり: Story = {
  args: { detail: PROGRAM_DETAIL_FIXTURES.relayed },
  play: async ({ canvasElement }) => {
    await reads(canvasElement, PROGRAM_DETAIL_FIXTURES.relayed)
  },
}

export const 同時放送の重複: Story = {
  args: { detail: PROGRAM_DETAIL_FIXTURES.simulcast },
  play: async ({ canvasElement }) => {
    await reads(canvasElement, PROGRAM_DETAIL_FIXTURES.simulcast)
  },
}

export const 同時放送は放送中ならライブへ: Story = {
  args: {
    detail: { ...simulcast, nowMin: simulcast.program.startMin + 1 },
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    await reads(canvasElement, args.detail)
    await expect(simulcastElsewhere.length).toBeGreaterThan(0)

    const links = canvas.getAllByRole('link', { name: '同時放送へ' })

    await expect(links).toHaveLength(simulcastElsewhere.length)

    for (const [index, other] of simulcastElsewhere.entries()) {
      await expect(links[index]).toHaveAttribute(
        'href',
        `/live?ch=${other.channelId}`,
      )
    }

    await expect(
      canvasElement.querySelector('a[href^="/guide/programs/"]'),
    ).toBeNull()
  },
}

export const 同時放送は放送前なら案内だけ: Story = {
  args: {
    detail: { ...simulcast, nowMin: simulcast.program.startMin - 1 },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getAllByText(/でも同時に放送されます。/).length,
    ).toBeGreaterThan(0)
    await expect(canvas.queryByRole('link', { name: '同時放送へ' })).toBeNull()
  },
}

export const 同時放送は放送後なら案内だけ: Story = {
  args: {
    detail: {
      ...simulcast,
      nowMin: simulcast.program.startMin + simulcast.program.durationMin,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getAllByText(/でも同時に放送されます。/).length,
    ).toBeGreaterThan(0)
    await expect(canvas.queryByRole('link', { name: '同時放送へ' })).toBeNull()
  },
}

const relayedToACopy: ProgramDetail = {
  ...PROGRAM_DETAIL_FIXTURES.relayed,
  program: {
    ...PROGRAM_DETAIL_FIXTURES.relayed.program,
    related: (PROGRAM_DETAIL_FIXTURES.relayed.program.related ?? []).map(
      (other) => ({ ...other, shadow: other.kind === 'relayed' }),
    ),
  },
}

export const 継続先が写しなら番組の詳細へは送らない: Story = {
  args: { detail: relayedToACopy },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText(/で継続されます。/)).toBeVisible()
    await expect(canvas.queryByRole('link', { name: '継続先へ' })).toBeNull()
  },
}

export const 放送中: Story = {
  args: { detail: { ...standard, nowMin: NOW_MIN } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    await reads(canvasElement, args.detail)
    await expect(
      canvas.getByRole('link', { name: 'ライブ視聴' }),
    ).toHaveAttribute('href', `/live?ch=${standard.program.channelId}`)
  },
}

export const 放送前: Story = {
  args: { detail: { ...standard, nowMin: standard.program.startMin - 1 } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole('link', { name: 'ライブ視聴' }),
    ).toBeNull()
  },
}

function actionsIn(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)

  return {
    live: canvas.queryByRole('link', { name: 'ライブ視聴' }),
    reserve: canvas.queryByRole('button', { name: '録画予約' }),
    series: canvas.queryByRole('link', { name: 'シリーズで予約' }),
  }
}

async function sideBySide(...pressed: HTMLElement[]): Promise<void> {
  const boxes = pressed.map((one) => one.getBoundingClientRect())

  for (const [at, box] of boxes.entries()) {
    if (at === 0) {
      continue
    }

    await expect(Math.round(box.top)).toBe(Math.round(boxes[0].top))
    await expect(box.left).toBeGreaterThan(boxes[at - 1].right)
  }
}

function colourOf(host: HTMLElement, value: string): string {
  const probe = host.ownerDocument.createElement('span')

  probe.style.color = value
  host.appendChild(probe)

  const colour = getComputedStyle(probe).color

  probe.remove()

  return colour
}

function figureOf(button: HTMLElement): SVGElement {
  return button.querySelector('svg')!
}

async function liveLeads(canvasElement: HTMLElement): Promise<void> {
  const { live, reserve, series } = actionsIn(canvasElement)

  await expect(live).not.toBeNull()
  await expect(reserve).not.toBeNull()
  await expect(series).not.toBeNull()
  await expect(live).toHaveAttribute('data-variant', 'default')
  await expect(reserve).toHaveAttribute('data-variant', 'tone')
  await expect(series).toHaveAttribute('data-variant', 'tone')
  await standsOnAGround(series!)
  await expect(getComputedStyle(figureOf(live!)).color).toBe(
    getComputedStyle(live!).color,
  )
  await expect(getComputedStyle(figureOf(reserve!)).color).toBe(
    colourOf(reserve!, 'var(--rec)'),
  )
  await expect(getComputedStyle(figureOf(reserve!)).color).not.toBe(
    getComputedStyle(reserve!).color,
  )
}

export const 放送中はライブ視聴が先頭で1行に並ぶ: Story = {
  args: { detail: { ...standard, nowMin: NOW_MIN } },
  play: async ({ canvasElement }) => {
    await liveLeads(canvasElement)

    const { live, reserve, series } = actionsIn(canvasElement)

    await sideBySide(live!, reserve!, series!)
  },
}

export const 放送前は録画予約が主のボタン: Story = {
  args: { detail: { ...standard, nowMin: standard.program.startMin - 1 } },
  play: async ({ canvasElement }) => {
    const { live, reserve, series } = actionsIn(canvasElement)

    await expect(live).toBeNull()
    await expect(reserve).toHaveAttribute('data-variant', 'default')
    await expect(getComputedStyle(figureOf(reserve!)).color).toBe(
      getComputedStyle(reserve!).color,
    )
    await sideBySide(reserve!, series!)
  },
}

export const 録画中: Story = {
  args: { detail: { ...beingRecorded, nowMin: NOW_MIN } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await reads(canvasElement, beingRecorded)

    await expect(canvas.getByText('録画中')).toBeVisible()
    await expect(canvas.queryByText('確保済み')).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: '予約を取り消し' }),
    ).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: '予約を変更' }),
    ).toBeNull()
    await expect(canvas.queryByRole('button', { name: '録画予約' })).toBeNull()
  },
}

const booked: ProgramDetail = {
  ...standard,
  program: { ...standard.program, booked: true, booking: BOOKING },
}

export const 予約済み: Story = {
  args: { detail: booked },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)

    await reads(canvasElement, booked)

    await expect(canvas.getByText('確保済み')).toBeVisible()
    await expect(canvas.queryByRole('button', { name: '録画予約' })).toBeNull()
    await expect(
      canvas.queryByRole('link', { name: 'シリーズで予約' }),
    ).toBeNull()

    await userEvent.click(
      canvas.getByRole('button', { name: '予約を取り消し' }),
    )

    await waitFor(() => expect(args.onCancel).toHaveBeenCalledTimes(1))
    await expect(args.onCancel).toHaveBeenCalledWith(BOOKING.id)
  },
}

export const 放送中に予約済みならライブ視聴の下に予約の面: Story = {
  args: { detail: { ...booked, nowMin: NOW_MIN } },
  play: async ({ canvasElement }) => {
    const { live, reserve } = actionsIn(canvasElement)
    const card = canvasElement.querySelector<HTMLElement>(
      '[data-booking="scheduled"]',
    )

    await expect(reserve).toBeNull()
    await expect(live).toHaveAttribute('data-variant', 'default')
    await expect(card).not.toBeNull()
    await expect(card!.getBoundingClientRect().top).toBeGreaterThan(
      live!.getBoundingClientRect().bottom,
    )
    await expect(card!.getBoundingClientRect().left).toBe(
      live!.getBoundingClientRect().left,
    )
  },
}

export const シリーズは番組検索へ渡す: Story = {
  args: { detail: standard },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const asked = new URL(
      canvas
        .getByRole('link', { name: 'シリーズで予約' })
        .getAttribute('href')!,
      'http://vela.invalid',
    )
    const readBack = searchTermsOf(
      searchConditionOfQuery(asked.searchParams.toString()),
    )

    await expect(asked.pathname).toBe('/search')
    await expect(asked.searchParams.get('rule')).toBeNull()
    await expect([...asked.searchParams.keys()]).toEqual(['q'])
    await expect(readBack.q).toBeTruthy()
    await expect(standard.program.title).toContain(readBack.q)

    await expect(
      canvas.queryByRole('button', { name: 'シリーズで予約' }),
    ).toBeNull()
  },
}

const nameless: ProgramDetail = {
  ...standard,
  program: { ...standard.program, title: '' },
}

export const 名前の無い番組はシリーズにできない: Story = {
  args: { detail: nameless },
  parameters: { a11y: { context: { include: '[data-program-detail]' } } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.queryByRole('link', { name: 'シリーズで予約' }),
    ).toBeNull()
    await expect(
      canvas.getByRole('button', { name: 'シリーズで予約' }),
    ).toBeDisabled()
  },
}

const PUSHED_OUT = [
  {
    title: '夜ふかしラジオ倶楽部',
    meta: '湾岸放送1 · 22:30 – 23:30',
    origin: '手動',
  },
]

export const 予約して競合になった予約を示す: Story = {
  args: {
    detail: standard,
    onReserve: async (): Promise<ReservationWrite> => ({
      state: 'ok',
      verdict: 'secured',
      displaced: PUSHED_OUT,
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.queryByText(saying('次の予約が競合になりました。')),
    ).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: '録画予約' }))

    const notice = (
      await canvas.findByText(saying('次の予約が競合になりました。'))
    ).closest('[data-slot="displaced"]') as HTMLElement

    await expect(notice).toHaveTextContent('夜ふかしラジオ倶楽部')
    await expect(notice).toHaveTextContent('湾岸放送1 · 22:30 – 23:30')
  },
}

export const 予約済みの編集で競合になった予約を示す: Story = {
  args: {
    detail: booked,
    onRevise: fn(async (): Promise<ReservationWrite> => ({
      state: 'ok',
      verdict: 'secured',
      displaced: PUSHED_OUT,
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('button', { name: '予約を変更' }))
    const dialog = within(await screen.findByRole('dialog'))

    await userEvent.click(
      dialog.getByRole('switch', { name: '自動エンコード' }),
    )
    await userEvent.click(dialog.getByRole('button', { name: '保存する' }))

    await expect(
      await canvas.findByText(saying('次の予約が競合になりました。')),
    ).toBeVisible()
    await expect(canvas.getByText('確保済み')).toBeVisible()
  },
}

export const 予約済みから編集を開く: Story = {
  args: { detail: booked },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('button', { name: '予約を変更' }))

    await expect(
      await screen.findByRole('heading', { name: '予約を変更' }),
    ).toBeVisible()
  },
}

const HELD_BY_ANOTHER =
  '録画が始まっているため、この予約は取り消せませんでした。'

export const 取り消しを断られたとき: Story = {
  args: {
    detail: booked,
    onCancel: fn(async (): Promise<ReservationWrite> => ({
      state: 'rejected',
      message: HELD_BY_ANOTHER,
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      canvas.getByRole('button', { name: '予約を取り消し' }),
    )

    await expect(await canvas.findByText(saying(HELD_BY_ANOTHER))).toBeVisible()
    await expect(canvas.getByText('確保済み')).toBeVisible()
  },
}

const MOVED = writtenFromNow(
  'この番組の放送枠は 中央テレビ1 の 08/08(金) 21:00 からに移動しているため、予約できませんでした。移動先の番組を予約してください。',
)

export const 移動した放送の元の枠を予約しようとしたとき: Story = {
  args: {
    detail: standard,
    onReserve: async (): Promise<ReservationWrite> => ({
      state: 'rejected',
      message: MOVED,
      movedTo: '131-1310-50001',
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('button', { name: '録画予約' }))

    const refused = await canvas.findByRole('alert')

    await expect(refused).toHaveTextContent(MOVED)
    await expect(
      within(refused).getByRole('link', { name: '移動先へ' }),
    ).toHaveAttribute('href', '/guide/programs/131-1310-50001')
  },
}

async function liveLeadsOnAPhone(
  canvasElement: HTMLElement,
  width: number,
): Promise<void> {
  await liveLeads(canvasElement)

  const { live, reserve, series } = actionsIn(canvasElement)
  const first = live!.getBoundingClientRect()

  for (const other of [reserve!, series!]) {
    const box = other.getBoundingClientRect()

    await expect(Math.round(box.top)).toBeGreaterThanOrEqual(
      Math.round(first.top),
    )
    await expect(box.right).toBeLessThanOrEqual(width)
  }

  await sideBySide(live!, reserve!)
  await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBe(
    width,
  )
}

export const 電話でも放送中はライブ視聴が先頭: Story = {
  args: { detail: { ...standard, nowMin: NOW_MIN } },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await liveLeadsOnAPhone(canvasElement, PHONE.width)
  },
}

export const 狭い電話でも放送中はライブ視聴が先頭: Story = {
  args: { detail: { ...standard, nowMin: NOW_MIN } },
  parameters: { screen: NARROW_PHONE },
  play: async ({ canvasElement }) => {
    await liveLeadsOnAPhone(canvasElement, NARROW_PHONE.width)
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

const ahead: ProgramDetail = {
  ...standard,
  nowMin: standard.program.startMin - 1,
}

export const 放送前は録画予約の隣で視聴予約する: Story = {
  args: { detail: ahead, noticing: NOTICING },
  beforeEach: () => {
    watchIt.mockClear()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const { reserve } = actionsIn(canvasElement)
    const ask = canvas.getByRole('button', { name: NOTIFY_START })

    await sideBySide(reserve!, ask)
    await expect(ask).toHaveAttribute('data-variant', 'tone')
    await userEvent.click(ask)

    const form = within(
      await screen.findByRole('dialog', { name: NOTIFY_START }),
    )

    await userEvent.click(form.getByRole('button', { name: '視聴予約する' }))
    await waitFor(() =>
      expect(watchIt).toHaveBeenCalledWith(standard.program.id, {
        leadMinutes: 3,
        destinations: ['dest-slack', 'dest-ipad'],
      }),
    )
    await expect(
      await screen.findByText('開始の 3 分前に通知します'),
    ).toBeVisible()
  },
}

export const 視聴予約した番組は取り消すボタンになる: Story = {
  args: {
    detail: {
      ...ahead,
      program: {
        ...ahead.program,
        watch: { id: 'watch-told', leadMinutes: 10 },
      },
    },
    noticing: NOTICING,
  },
  beforeEach: () => {
    unwatchIt.mockClear()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText('開始 10 分前に通知')).toBeVisible()
    await expect(
      canvas.queryByRole('button', { name: NOTIFY_START }),
    ).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: STOP_NOTIFYING }))
    await waitFor(() => expect(unwatchIt).toHaveBeenCalledWith('watch-told'))
  },
}

const NOTICE_GONE = 'この視聴予約は残っていないため、取り消せませんでした。'

export const 視聴予約の取り消しを断られるとボタンは取り消すのまま残る: Story = {
  args: {
    detail: {
      ...ahead,
      program: {
        ...ahead.program,
        watch: { id: 'watch-told', leadMinutes: 10 },
      },
    },
    noticing: {
      ...NOTICING,
      onUnwatch: async (): Promise<NotificationWrite> => ({
        state: 'rejected',
        message: NOTICE_GONE,
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('button', { name: STOP_NOTIFYING }))

    const said = await screen.findByText(saying(NOTICE_GONE))

    await expect(said.closest('[data-slot="toast"]')).toBeVisible()
    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: STOP_NOTIFYING }),
      ).toBeEnabled(),
    )
    await expect(canvas.getByText('開始 10 分前に通知')).toBeVisible()
  },
}

export const 放送中の番組には視聴予約を置かない: Story = {
  args: { detail: { ...standard, nowMin: NOW_MIN }, noticing: NOTICING },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole('button', { name: NOTIFY_START }),
    ).toBeNull()
  },
}

export const 電話でも録画予約の隣で視聴予約する: Story = {
  args: { detail: ahead, noticing: NOTICING },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const ask = within(canvasElement).getByRole('button', {
      name: NOTIFY_START,
    })

    await expect(ask).toBeVisible()
    await expect(ask.getBoundingClientRect().right).toBeLessThanOrEqual(
      PHONE.width,
    )
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBe(
      PHONE.width,
    )
  },
}

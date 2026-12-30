import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import type {
  NotificationWrite,
  WaitingNotices,
  WatchedProgramme,
} from '@/lib/notifications'
import type {
  Reservation,
  ReservationBatch,
  ReservationRevision,
  ReservationsResult,
  ReservationWrite,
} from '@/repository/reservations'
import { TUNERS } from '@/repository/tuners.fixtures'
import { waitsForEveryOne } from '@/lib/reservation-timeline'
import {
  CONTENDED_RELAY_FIXTURES as CONTENDED_RELAY_AS_WRITTEN,
  EPG_DRIFT_FIXTURES as EPG_DRIFT_AS_WRITTEN,
  RELAY_FIXTURES as RELAY_AS_WRITTEN,
  SAME_BROADCAST_FIXTURES as SAME_BROADCAST_AS_WRITTEN,
  EVERY_STANDING_FIXTURES as EVERY_STANDING_AS_WRITTEN,
  RESERVATION_FIXTURES as RESERVATION_AS_WRITTEN,
  SETTLED_RESERVATION_FIXTURES as SETTLED_RESERVATION_AS_WRITTEN,
} from '@/stories/fixtures/reservations'
import { ReservationsView } from '@/components/reservations/reservations-view'
import { FOLD_MS } from '@/components/vela/unfold'
import { NOTIFY_ONLY } from '@/components/notifications/notify-only-row'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { tipIn } from '@/stories/pills-in-a-column'
import { inTheApp } from '@/stories/frames'
import { FROM_600, NARROW_PHONE, PHONE } from '@/stories/rows-as-cards'
import { RECORDING_FIXTURES } from '@/stories/fixtures/recordings'
import {
  ASKING_ACTIONS,
  RESERVATIONS_FROM_NOW,
  recordingsFromNow,
  reservationsAsked,
  reservationsKeeping,
  reservationsFromNow,
  settledFromNow,
  daysFromNow,
  shiftedBy,
} from '@/stories/fixtures/reservations-from-now'
import { called, saying } from '@/stories/saying'
import { stopping, stopsAsked } from '@/stories/fixtures/stopping-a-recording'

const EPG_DRIFT_FIXTURES = reservationsFromNow(EPG_DRIFT_AS_WRITTEN)
const RELAY_FIXTURES = reservationsFromNow(RELAY_AS_WRITTEN)
const SAME_BROADCAST_FIXTURES = reservationsFromNow(SAME_BROADCAST_AS_WRITTEN)
const EVERY_STANDING_FIXTURES = reservationsFromNow(EVERY_STANDING_AS_WRITTEN)
const RESERVATION_FIXTURES = reservationsFromNow(RESERVATION_AS_WRITTEN)
const SETTLED_RESERVATION_FIXTURES = settledFromNow(
  SETTLED_RESERVATION_AS_WRITTEN,
)
const CONTENDED_RELAY_FIXTURES = reservationsFromNow(CONTENDED_RELAY_AS_WRITTEN)

const accept = async (): Promise<ReservationWrite> => ({ state: 'ok' })

const discarded: string[] = []

const discardedTogether: string[] = []

const cancelledTogether: string[] = []

const acceptAll = async (ids: string[]): Promise<ReservationBatch> => ({
  state: 'ok',
  done: ids.length,
})

const throwingAll = async (ids: string[]): Promise<ReservationBatch> => {
  discardedTogether.push(...ids)

  return { state: 'ok', done: ids.length }
}

const cancellingAll = async (ids: string[]): Promise<ReservationBatch> => {
  cancelledTogether.push(...ids)

  return { state: 'ok', done: ids.length }
}

const throwing = async (id: string): Promise<ReservationWrite> => {
  discarded.push(id)

  return { state: 'ok' }
}

const revised: { id: string; revision: ReservationRevision }[] = []

const revising = async (
  id: string,
  revision: ReservationRevision,
): Promise<ReservationWrite> => {
  revised.push({ id, revision })

  return { state: 'ok' }
}

const STILL_TO_BE_RECORDED =
  'この予約はこれから録画される見込みがあるため、削除できませんでした。先に取り消してください。'

const shown = (
  items: Reservation[],
  over: Partial<ReservationsResult> = {},
): ReservationsResult => ({
  items,
  total: items.length,
  filter: {},
  ...over,
})

function chosenBar(canvas: ReturnType<typeof within>): HTMLElement {
  return canvas.getByRole('group', { name: '選択した予約の操作' })
}

function rowFor(inside: HTMLElement): HTMLElement {
  const row = inside.closest<HTMLElement>(
    'li[data-reservation], li[data-relay]',
  )

  if (!row) {
    throw new Error('the word is not in a row of the list')
  }

  return row
}

function rowOf(canvas: ReturnType<typeof within>, title: string): HTMLElement {
  const [first] = canvas
    .getAllByText(title)
    .filter(
      (one: HTMLElement) =>
        one.closest('[data-slot="reservation-list"]') !== null &&
        one.closest('li[data-reservation], li[data-relay]') !== null,
    )

  if (!first) {
    throw new Error(`${title} is not in the list`)
  }

  return rowFor(first)
}

function chipsOf(row: HTMLElement): HTMLElement {
  const chips = row.querySelector<HTMLElement>('[data-slot="row-chips"]')

  if (!chips) {
    throw new Error('the row has no place for its chips')
  }

  return chips
}

function listOf(canvasElement: HTMLElement): HTMLElement {
  const list = canvasElement.querySelector<HTMLElement>(
    '[data-slot="reservation-list"]',
  )

  if (!list) {
    throw new Error('the list is not drawn')
  }

  return list
}

async function openRow(
  canvas: ReturnType<typeof within>,
  title: string,
): Promise<HTMLElement> {
  const row = rowOf(canvas, title)

  await userEvent.click(within(row).getByRole('button', { name: title }))

  const opened = await waitFor(() => {
    const change = row.querySelector<HTMLElement>(
      '[data-slot="reservation-change"]',
    )

    expect(change).not.toBeNull()

    return change!
  })

  await afterTheArrival(row)

  return opened
}

async function settledIn(row: HTMLElement): Promise<HTMLElement> {
  const toggle = row.querySelector<HTMLElement>('button[aria-expanded]')!

  if (toggle.getAttribute('aria-expanded') !== 'true') {
    await userEvent.click(toggle)
  }

  const settled = await waitFor(() => {
    const found = row.querySelector<HTMLElement>(
      '[data-slot="reservation-settled"]',
    )

    expect(found).not.toBeNull()

    return found!
  })

  await afterTheArrival(row)

  return settled
}

function recordingLinksIn(inside: HTMLElement): string[] {
  return [
    ...inside.querySelectorAll<HTMLAnchorElement>('a[href*="/recordings/"]'),
  ]
    .map((one) => one.getAttribute('href') ?? '')
    .sort()
}

async function afterTheFold(canvasElement: HTMLElement): Promise<void> {
  await waitFor(() =>
    expect(
      canvasElement.querySelector('[data-slot="unfold"]:not([data-open])'),
    ).toBeNull(),
  )
}

async function startPicking(canvas: ReturnType<typeof within>) {
  await userEvent.click(canvas.getByRole('button', { name: '選択' }))
}

const MARKED_REQUIRED = ['優先度', '前マージン(秒)', '後マージン(秒)']

function whatIsMarkedRequired(dialog: HTMLElement): string[] {
  return [...dialog.querySelectorAll('[data-slot="required-mark"]')].map(
    (mark) =>
      (mark.parentElement?.textContent ?? '')
        .replace(mark.textContent ?? '', '')
        .trim(),
  )
}

const meta = {
  title: 'Screens/予約/予約',
  component: ReservationsView,
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/reservations' } },
    layout: 'fullscreen',
  },
  args: {
    actions: {
      onCancel: accept,
      onRestore: accept,
      onRaise: accept,
      onRevise: accept,
      onDiscard: throwing,
      onStop: stopping,
    },
    bulk: { onCancelAll: acceptAll, onDiscardAll: acceptAll },
    tuners: TUNERS.rows,
  },
  decorators: [inTheApp],
} satisfies Meta<typeof ReservationsView>

export default meta
type Story = StoryObj<typeof meta>

export const 通常: Story = {
  args: { result: shown(RESERVATION_FIXTURES) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.queryByRole('link', { name: '予約を追加' })).toBeNull()
    await expect(
      canvas.getByRole('heading', { level: 1, name: '予約' }),
    ).toBeVisible()
    await expect(
      within(
        canvasElement.querySelector<HTMLElement>(
          '[data-slot="reservations-head"]',
        )!,
      )
        .getAllByRole('link')
        .map((one) => [one.textContent, one.getAttribute('href')]),
    ).toEqual([
      ['予約', '/reservations'],
      ['ルール', '/reservations/rules'],
    ])

    await afterTheArrival(canvasElement)

    const list = listOf(canvasElement)

    await expect(list.querySelectorAll('h2').length).toBeGreaterThan(0)

    for (const row of list.querySelectorAll<HTMLElement>(
      'li[data-reservation] > div',
    )) {
      const middles = [...row.children].map((one) => {
        const box = one.getBoundingClientRect()

        return Math.round(box.top + box.height / 2)
      })

      await expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(3)
    }

    const side = canvas.getByRole('complementary', {
      name: '競合と次の録画',
    })

    await expect(
      within(side).getByRole('heading', { name: '録画が重なっています' }),
    ).toBeVisible()
    await expect(
      side.querySelector('[data-slot="conflict-overlap"]'),
    ).not.toBeNull()
    await expect(side.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      list.getBoundingClientRect().right,
    )
  },
}

export const 行を開いたところ: Story = {
  args: { result: shown(RESERVATION_FIXTURES) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    const change = await openRow(canvas, 'ナイター中継 延長あり')
    const row = rowFor(change)

    await expect(
      within(row).getByRole('button', { name: 'ナイター中継 延長あり' }),
    ).toHaveAttribute('aria-expanded', 'true')
    await expect(row).toHaveTextContent('延長の可能性あり')
    await expect(within(change).getByLabelText(/前マージン/)).toHaveValue('10')
  },
}

export const 次の録画とチューナー: Story = {
  args: { result: shown(RESERVATION_FIXTURES) },
  play: async ({ canvasElement }) => {
    const next = within(
      canvasElement.querySelector<HTMLElement>('[data-slot="next-recording"]')!,
    )

    await expect(next.getByText('週末キッチンの手帖')).toBeVisible()
    await expect(
      next
        .getAllByRole('listitem')
        .map((one) => one.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual(['地上波 · 録画中', '衛星 · 空き'])
  },
}

const PUSHED_OUT = [
  {
    title: '夜ふかしラジオ倶楽部',
    meta: '湾岸放送1 · 22:30 – 23:30',
    origin: '手動',
  },
  {
    title: '水曜ドラマ「約束の丘」',
    meta: '中央テレビ1 · 23:00 – 24:00',
    origin: 'ルール',
    ruleName: 'ドラマの最終回だけ',
  },
]

const pushingOut = async (): Promise<ReservationWrite> => ({
  state: 'ok',
  verdict: 'secured',
  displaced: PUSHED_OUT,
})

function conflictPanel(canvasElement: HTMLElement): HTMLElement {
  const panel = canvasElement.querySelector<HTMLElement>(
    '[data-slot="conflict-panel"]',
  )

  if (!panel) {
    throw new Error('no conflict is drawn beside the list')
  }

  return panel
}

export const 優先度を上げて競合になった予約を示す: Story = {
  args: {
    result: shown(RESERVATION_FIXTURES),
    actions: {
      onCancel: accept,
      onRestore: accept,
      onRaise: pushingOut,
      onRevise: accept,
      onDiscard: throwing,
      onStop: stopping,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)
    await expect(
      canvas.queryByText(saying('次の予約が競合になりました。')),
    ).toBeNull()

    const panel = within(conflictPanel(canvasElement))

    await expect(
      panel.getByRole('link', { name: 'チューナーへ' }),
    ).toHaveAttribute('href', '/settings/tuners')
    await expect(panel.getAllByText('録る方')).toHaveLength(2)
    await expect(panel.getByText('22:00〜23:00 は録れません')).toBeVisible()

    await userEvent.click(panel.getByRole('button', { name: 'こちらを録る' }))

    const notice = (
      await panel.findByText(saying('次の予約が競合になりました。'))
    ).closest('[data-slot="displaced"]') as HTMLElement

    await expect(notice).toHaveTextContent('夜ふかしラジオ倶楽部')
    await expect(notice).toHaveTextContent('湾岸放送1 · 22:30 – 23:30')
    await expect(notice).toHaveTextContent('ドラマの最終回だけ')
    await expect(
      [...notice.querySelectorAll('[data-slot="conflict-entry-title"]')].map(
        (one) => one.textContent?.trim(),
      ),
    ).toEqual(['夜ふかしラジオ倶楽部', '水曜ドラマ「約束の丘」'])
  },
}

export const 優先度を上げても何も落ちなければ何も言わない: Story = {
  args: { result: shown(RESERVATION_FIXTURES) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    const panel = within(conflictPanel(canvasElement))

    await userEvent.click(panel.getByRole('button', { name: 'こちらを録る' }))
    await waitFor(() =>
      expect(panel.getByRole('button', { name: 'こちらを録る' })).toBeEnabled(),
    )
    await expect(
      canvas.queryByText(saying('次の予約が競合になりました。')),
    ).toBeNull()
  },
}

export const 競合の予約は行のばつで取り消す: Story = {
  args: {
    result: shown(RESERVATION_FIXTURES),
    actions: {
      onCancel: async (id: string) => {
        cancelledInTheList.push(id)

        return { state: 'ok' as const }
      },
      onRestore: accept,
      onRaise: accept,
      onRevise: accept,
      onDiscard: throwing,
      onStop: stopping,
    },
  },
  beforeEach: () => {
    cancelledInTheList.length = 0
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    const row = rowOf(canvas, '金曜シネマ「星の渡り鳥」')

    await expect(
      within(chipsOf(row)).getByText('22:00〜23:00 は録れません'),
    ).toBeVisible()

    const cross = within(row).getByRole('button', { name: '取り消し' })

    await expect(
      getComputedStyle(cross).opacity,
      'ばつはポインタか焦点が行に入るまで出ない',
    ).toBe('0')
    await expect(
      within(chipsOf(row)).queryByText('予約'),
      'これからの予約に予約の札を付けない',
    ).toBeNull()

    cross.focus()
    await waitFor(() => expect(getComputedStyle(cross).opacity).toBe('1'))

    await userEvent.click(cross)
    await waitFor(() => expect(cancelledInTheList).toEqual(['r-303']))

    const toast = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>(
        '[data-slot="toast"]',
      )

      expect(found).not.toBeNull()

      return found!
    })

    await expect(toast).toHaveTextContent('予約を取り消しました')
    await expect(
      within(toast).getByRole('button', { name: '元に戻す' }),
    ).toBeVisible()
  },
}

const cancelledInTheList: string[] = []

export const 編集で競合になった予約を示す: Story = {
  args: {
    result: shown(RESERVATION_FIXTURES),
    actions: {
      onCancel: accept,
      onRestore: accept,
      onRaise: accept,
      onRevise: pushingOut,
      onDiscard: throwing,
      onStop: stopping,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    const change = within(await openRow(canvas, '週末キッチンの手帖'))

    await userEvent.click(
      change.getByRole('switch', { name: '自動エンコード' }),
    )
    await userEvent.click(change.getByRole('button', { name: '保存する' }))

    await expect(
      await canvas.findByText(saying('次の予約が競合になりました。')),
    ).toBeVisible()
    await afterTheFold(canvasElement)
  },
}

export const 競合なし: Story = {
  args: {
    result: shown(
      RESERVATION_FIXTURES.filter((r) => r.standing !== 'conflict'),
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('[data-slot="conflict-panel"]'),
    ).toBeNull()
    await expect(
      canvasElement.querySelector('[data-slot="next-recording"]'),
    ).not.toBeNull()
  },
}

export const 終わった予約: Story = {
  args: {
    result: shown(SETTLED_RESERVATION_FIXTURES, {
      filter: { show: 'all' },
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    const list = listOf(canvasElement)
    const ceiling = list.getBoundingClientRect().top
    const headings = [...list.querySelectorAll('h2')]
    const gap = parseFloat(getComputedStyle(headings[0]).marginTop)

    const line = list.querySelector('[data-slot="now-line"]')!

    await expect(gap).toBeGreaterThan(0)
    await expect(
      Math.abs(line.getBoundingClientRect().top - ceiling) < 1 ||
        headings.some(
          (one) =>
            Math.abs(one.getBoundingClientRect().top - gap - ceiling) < 1,
        ),
      '最初の表示はいまの線か、ほかの見出しと同じ余白を空けた日付の見出しから始まる',
    ).toBe(true)

    await expect(recordingLinksIn(listOf(canvasElement))).toEqual([
      '/reservations/recordings/1247?show=all',
      '/reservations/recordings/1274?show=all',
    ])

    const cancelled = rowOf(canvas, '朝のニュース')

    await expect(
      within(chipsOf(cancelled)).getByText('取消済み'),
    ).toBeInTheDocument()

    const missed = rowOf(canvas, '午後のロードショー')

    await expect(within(chipsOf(missed)).queryByText('録り逃し')).toBeNull()
    await expect(
      within(missed).getByText('録り逃し・時刻を過ぎても始まりませんでした'),
    ).toBeInTheDocument()

    for (const row of [cancelled, missed]) {
      await expect(recordingLinksIn(row)).toEqual([])
    }

    await expect(
      within(chipsOf(rowOf(canvas, '山あいの町から'))).queryByText('確保済み'),
    ).toBeNull()

    const removed = rowOf(canvas, '真昼の博物誌')

    await expect(within(removed).getByText('削除済み')).toBeInTheDocument()
    await expect(await tipIn(chipsOf(removed))).toHaveTextContent('完了')
    await expect(recordingLinksIn(removed)).toEqual([])

    for (const title of ['週末キッチンの手帖', '真夜中の音楽室']) {
      await expect(
        within(rowOf(canvas, title)).queryByText('削除済み'),
      ).toBeNull()
    }

    await expect(rowOf(canvas, '週末キッチンの手帖')).toHaveAttribute(
      'id',
      'reservation-r-309',
    )

    for (const title of ['朝のニュース', '午後のロードショー']) {
      await expect(
        within(rowOf(canvas, title)).queryByRole('button', { name: '削除' }),
        '削除は行を開いた中にある',
      ).toBeNull()
      await expect(
        within(await settledIn(rowOf(canvas, title))).getByRole('button', {
          name: '削除',
        }),
      ).toBeEnabled()
    }

    for (const title of ['真夜中の音楽室', '週末キッチンの手帖']) {
      await expect(
        within(rowOf(canvas, title)).queryByRole('button', { name: title }),
        '録れた行は開かずに録画詳細へ行く',
      ).toBeNull()
    }

    discarded.length = 0
    await userEvent.click(
      within(await settledIn(rowOf(canvas, '朝のニュース'))).getByRole(
        'button',
        {
          name: '削除',
        },
      ),
    )

    const dialog = within(await screen.findByRole('alertdialog'))

    await afterTheArrival(canvasElement)

    await expect(dialog.getByText('朝のニュース')).toBeVisible()
    await expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'ふたたびルールの対象になります',
    )
    await expect(discarded).toEqual([])

    await userEvent.click(dialog.getByRole('button', { name: '削除する' }))
    await waitFor(() => expect(discarded).toEqual(['r-305']))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await afterTheArrival(canvasElement)
  },
}

export const 録画が削除された予約: Story = {
  args: {
    result: shown(
      SETTLED_RESERVATION_FIXTURES.map(({ recordingId, ...rest }) =>
        recordingId === undefined ? rest : { ...rest, discardable: true },
      ),
      { filter: { show: 'all' } },
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    for (const [title, standing] of [
      ['真夜中の音楽室', '尻切れ'],
      ['週末キッチンの手帖', '完了'],
      ['真昼の博物誌', '完了'],
    ]) {
      const row = rowOf(canvas, title)

      await expect(within(row).getByText('削除済み')).toBeInTheDocument()
      await expect(await tipIn(chipsOf(row))).toHaveTextContent(standing)
    }

    for (const title of ['朝のニュース', '午後のロードショー']) {
      await expect(
        within(rowOf(canvas, title)).queryByText('削除済み'),
      ).toBeNull()
    }

    await expect(recordingLinksIn(listOf(canvasElement))).toEqual([])
  },
}

export const 予約の削除を断られたとき: Story = {
  args: {
    result: shown(SETTLED_RESERVATION_FIXTURES, {
      filter: { show: 'all' },
    }),
    actions: {
      onCancel: accept,
      onRestore: accept,
      onRaise: accept,
      onRevise: accept,
      onDiscard: async (): Promise<ReservationWrite> => ({
        state: 'rejected',
        message: STILL_TO_BE_RECORDED,
      }),
      onStop: stopping,
    },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    const canvas = within(canvasElement)

    await userEvent.click(
      within(await settledIn(rowOf(canvas, '朝のニュース'))).getByRole(
        'button',
        {
          name: '削除',
        },
      ),
    )
    await afterTheArrival(canvasElement)
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: '削除する',
      }),
    )

    await canvas.findByText(saying(STILL_TO_BE_RECORDED))
    await afterTheArrival(canvasElement)
    await expect(canvas.getByText(saying(STILL_TO_BE_RECORDED))).toBeVisible()
    await expect(rowOf(canvas, '朝のニュース')).toBeVisible()
  },
}

const WITH_A_RECORDING_REMOVED: Reservation[] = [
  ...EVERY_STANDING_FIXTURES,
  {
    ...EVERY_STANDING_FIXTURES.find((one) => one.standing === 'complete')!,
    id: 'e-409',
    title: '録画を消した回',
    recordingId: undefined,
  },
  {
    ...EVERY_STANDING_FIXTURES.find((one) => one.standing === 'failed')!,
    id: 'e-410',
    title: '録画に失敗した回',
    recordingId: undefined,
  },
]

const STILL_LISTED = WITH_A_RECORDING_REMOVED.filter(
  (one) => !waitsForEveryOne(one),
)

const STANDING_WORDS = {
  scheduled: '確保済み',
  conflict: '競合',
  cancelled: '取消済み',
  missed: '録り逃し',
  recording: '録画中',
  complete: '完了',
  truncated: '尻切れ',
  failed: '失敗',
}

const SAID_ON_THE_THIRD_LINE = ['missed', 'failed']

const SAID_WITH_A_CHIP = Object.entries(STANDING_WORDS).filter(
  ([standing]) =>
    standing !== 'scheduled' && !SAID_ON_THE_THIRD_LINE.includes(standing),
)

const ENDED_SAYING = [/^録り逃し・/, /^録画失敗/]

export const 未完了だけを出している: Story = {
  args: {
    result: shown(STILL_LISTED, {
      total: WITH_A_RECORDING_REMOVED.length,
    }),
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const canvas = within(canvasElement)
    const strip = within(canvas.getByRole('group', { name: '表示' }))

    await expect(strip.getByRole('button', { name: '未完了' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(strip.getByRole('button', { name: 'すべて' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    const list = within(listOf(canvasElement))

    for (const standing of [
      'conflict',
      'recording',
      'complete',
      'truncated',
    ] as const) {
      await expect(list.getByText(STANDING_WORDS[standing])).toBeVisible()
    }

    for (const said of ENDED_SAYING) {
      await expect(list.getAllByText(said)[0]).toBeVisible()
    }

    for (const standing of ['scheduled', 'cancelled'] as const) {
      await expect(list.queryByText(STANDING_WORDS[standing])).toBeNull()
    }

    await expect(
      list.queryByText('録画を消した回'),
      '録画を消した予約が未完了に出ている',
    ).toBeNull()
    await expect(list.queryByText('削除済み')).toBeNull()
    await expect(
      list.getByText('録画に失敗した回'),
      '録画の無い録画失敗の予約が未完了から消えている',
    ).toBeVisible()
  },
}

export const 未完了が一件も無い: Story = {
  args: { result: shown([], { total: EVERY_STANDING_FIXTURES.length }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('heading', { name: called('未完了の予約がありません') }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: '条件を解除' }),
    ).toBeEnabled()
    await expect(
      canvasElement.querySelector('[data-slot="reservation-list"]'),
    ).toBeNull()
  },
}

export const 予約が一件も無い: Story = {
  args: { result: shown([]) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('heading', { name: '予約がありません' }),
    ).toBeVisible()
    await expect(
      canvas.queryByRole('button', { name: '条件を解除' }),
    ).toBeNull()
    await expect(canvas.queryByRole('link', { name: '予約を追加' })).toBeNull()
    await expect(canvas.queryByRole('button', { name: '選択' })).toBeNull()
  },
}

export const すべての予約を出している: Story = {
  args: {
    result: shown(WITH_A_RECORDING_REMOVED, { filter: { show: 'all' } }),
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const canvas = within(canvasElement)
    const strip = within(canvas.getByRole('group', { name: '表示' }))

    await expect(
      within(rowOf(canvas, '録画を消した回')).getByText('削除済み'),
    ).toBeInTheDocument()
    await expect(strip.getByRole('button', { name: 'すべて' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(strip.getByRole('button', { name: '未完了' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    const list = within(listOf(canvasElement))

    for (const [, word] of SAID_WITH_A_CHIP) {
      await expect(list.getByText(word)).toBeVisible()
    }

    for (const said of ENDED_SAYING) {
      await expect(list.getAllByText(said)[0]).toBeVisible()
    }
  },
}

export const 選ぶと行の前に印が出る: Story = {
  args: { result: shown(RESERVATION_FIXTURES) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    await expect(canvas.queryAllByRole('checkbox')).toHaveLength(0)
    await startPicking(canvas)
    await expect(canvas.getByRole('button', { name: '選択' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(
      canvas.getByRole('checkbox', { name: '表示中の予約をすべて選択' }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('checkbox', { name: '週末キッチンの手帖 を選択' }),
    ).toBeVisible()
    await startPicking(canvas)
    await expect(canvas.queryAllByRole('checkbox')).toHaveLength(0)
  },
}

export const 一括で選んで削除する: Story = {
  args: {
    result: shown(SETTLED_RESERVATION_FIXTURES, {
      filter: { show: 'all' },
    }),
    bulk: { onCancelAll: cancellingAll, onDiscardAll: throwingAll },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await startPicking(canvas)
    await userEvent.click(
      canvas.getByRole('checkbox', { name: '朝のニュース を選択' }),
    )
    await userEvent.click(
      canvas.getByRole('checkbox', { name: '真昼の博物誌 を選択' }),
    )

    const bar = within(chosenBar(canvas))

    await expect(bar.getByText('2')).toBeVisible()
    await expect(bar.getByRole('button', { name: '取り消し' })).toBeDisabled()

    await userEvent.click(bar.getByRole('button', { name: '削除' }))

    const dialog = within(await screen.findByRole('alertdialog'))

    await afterTheArrival(canvasElement)

    await expect(
      dialog.getByText('選択した 2 件の予約を削除します'),
    ).toBeVisible()

    await userEvent.click(dialog.getByRole('button', { name: '削除する' }))
    await waitFor(() => expect(discardedTogether).toEqual(['r-305', 'r-310']))
  },
}

export const 一括で選んで取り消す: Story = {
  args: {
    result: shown(RESERVATION_FIXTURES),
    bulk: { onCancelAll: cancellingAll, onDiscardAll: throwingAll },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await startPicking(canvas)

    const all = canvas.getByRole('checkbox', {
      name: '表示中の予約をすべて選択',
    })

    await userEvent.click(all)

    const whole = within(chosenBar(canvas))

    await expect(whole.getByRole('button', { name: '取り消し' })).toBeDisabled()
    await expect(whole.getByRole('button', { name: '削除' })).toBeDisabled()

    await userEvent.click(all)
    await userEvent.click(
      canvas.getByRole('checkbox', { name: '週末キッチンの手帖 を選択' }),
    )
    await userEvent.click(
      canvas.getByRole('checkbox', { name: 'ナイター中継 延長あり を選択' }),
    )

    const some = within(chosenBar(canvas))

    await expect(some.getByRole('button', { name: '削除' })).toBeDisabled()

    await userEvent.click(some.getByRole('button', { name: '取り消し' }))
    await waitFor(() => expect(cancelledTogether).toEqual(['r-301', 'r-302']))
  },
}

export const 番組表が動いた予約: Story = {
  args: { result: shown(EPG_DRIFT_FIXTURES) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    for (const title of ['海辺の図書室', '灯台守の一日']) {
      await expect(
        within(chipsOf(rowOf(canvas, title))).getByText('番組変更'),
      ).toBeVisible()
    }

    const goneTip = await tipIn(chipsOf(rowOf(canvas, '真夜中の音楽室')))

    await expect(goneTip).toHaveTextContent('番組消失')
    await expect(goneTip).not.toHaveTextContent('番組変更')
    await expect(
      within(chipsOf(rowOf(canvas, '週末キッチンの手帖'))).queryByText(
        '番組変更',
      ),
    ).toBeNull()

    await expect(
      canvas.getByRole('button', { name: '番組変更 2 件' }),
    ).toHaveAttribute('aria-pressed', 'false')
    await expect(
      canvas.getByRole('button', { name: '番組消失 1 件' }),
    ).toHaveAttribute('aria-pressed', 'false')
  },
}

export const 番組変更だけに絞ったとき: Story = {
  args: { result: shown(EPG_DRIFT_FIXTURES) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('button', { name: '番組変更 2 件' }))
    await expect(
      canvas.getByRole('button', { name: '番組変更 2 件' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      canvas.getByRole('button', { name: '番組消失 1 件' }),
    ).toHaveAttribute('aria-pressed', 'false')
    await expect(canvas.queryByText('番組消失')).toBeNull()
    await expect(
      listOf(canvasElement).querySelectorAll('li[data-reservation]'),
    ).toHaveLength(2)
  },
}

export const 番組表が動いた予約はどこが動いたかを言う: Story = {
  args: { result: shown(EPG_DRIFT_FIXTURES) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const said = await tipIn(chipsOf(rowOf(canvas, '海辺の図書室')))

    for (const { field, before, after } of EPG_DRIFT_FIXTURES[0].epg!.changes) {
      await expect(said).toHaveTextContent(`${field} ${before} → ${after}`)
    }
    await expect(said).toHaveTextContent(
      `${EPG_DRIFT_FIXTURES[0].epg!.noticedAt} に検出`,
    )
  },
}

export const 予約ごとにエンコードを切り替える: Story = {
  args: {
    result: shown(RESERVATION_FIXTURES),
    actions: {
      onCancel: accept,
      onRestore: accept,
      onRaise: accept,
      onRevise: revising,
      onDiscard: throwing,
      onStop: stopping,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    revised.length = 0
    await afterTheArrival(canvasElement)

    const first = within(await openRow(canvas, '深夜アニメ劇場'))

    await expect(
      first.getByRole('switch', { name: '自動エンコード' }),
    ).toBeChecked()

    await userEvent.click(first.getByRole('button', { name: 'キャンセル' }))
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-slot="reservation-change"]'),
      ).toBeNull(),
    )

    const change = within(await openRow(canvas, 'ナイター中継 延長あり'))
    const encode = change.getByRole('switch', { name: '自動エンコード' })

    await expect(encode).not.toBeChecked()

    await userEvent.click(encode)
    await userEvent.click(change.getByRole('button', { name: '保存する' }))

    await waitFor(() =>
      expect(revised).toEqual([
        { id: 'r-302', revision: { encodeWhenRecorded: true } },
      ]),
    )
    await afterTheFold(canvasElement)
  },
}

export const 前後のマージンは増やすと減らすで変える: Story = {
  args: {
    result: shown(RESERVATION_FIXTURES),
    actions: {
      onCancel: accept,
      onRestore: accept,
      onRaise: accept,
      onRevise: revising,
      onDiscard: throwing,
      onStop: stopping,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    revised.length = 0
    await afterTheArrival(canvasElement)

    const opened = await openRow(canvas, '週末キッチンの手帖')
    const change = within(opened)
    const steppers = opened.querySelectorAll<HTMLElement>(
      '[data-slot="stepper"]',
    )

    await userEvent.click(
      within(steppers[0]).getByRole('button', { name: '1 増やす' }),
    )
    await userEvent.click(
      within(steppers[1]).getByRole('button', { name: '10 減らす' }),
    )
    await userEvent.click(
      within(steppers[2]).getByRole('button', { name: '10 増やす' }),
    )
    await expect(change.getByLabelText(/優先度/)).toHaveValue('11')
    await expect(change.getByLabelText(/前マージン/)).toHaveValue('0')
    await expect(change.getByLabelText(/後マージン/)).toHaveValue('40')
    await expect(
      within(steppers[1]).getByRole('button', { name: '10 減らす' }),
    ).toBeDisabled()

    await userEvent.click(change.getByRole('button', { name: '保存する' }))
    await waitFor(() =>
      expect(revised).toEqual([
        {
          id: 'r-301',
          revision: {
            priority: 11,
            marginBeforeSeconds: 0,
            marginAfterSeconds: 40,
          },
        },
      ]),
    )
    await afterTheFold(canvasElement)
  },
}

export const 必須の欄は印が付いていて空では保存できない: Story = {
  args: {
    result: shown(RESERVATION_FIXTURES),
    actions: {
      onCancel: accept,
      onRestore: accept,
      onRaise: accept,
      onRevise: revising,
      onDiscard: throwing,
      onStop: stopping,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    revised.length = 0
    await afterTheArrival(canvasElement)

    const opened = await openRow(canvas, '深夜アニメ劇場')
    const change = within(opened)

    await expect(whatIsMarkedRequired(opened)).toEqual(MARKED_REQUIRED)

    const save = change.getByRole('button', { name: '保存する' })
    const priority = change.getByLabelText(/優先度/)
    const before = change.getByLabelText(/前マージン/)
    const after = change.getByLabelText(/後マージン/)

    await userEvent.clear(priority)
    await userEvent.click(save)

    await expect(
      change.getByText(saying('優先度は 1 〜 99 の半角数字です。')),
    ).toBeVisible()

    await userEvent.type(priority, '10')
    await userEvent.clear(before)
    await userEvent.click(save)

    await expect(
      change.getByText(saying('マージンは 0 〜 3600 秒の半角数字です。')),
    ).toBeVisible()

    await userEvent.type(before, '10')
    await userEvent.clear(after)
    await userEvent.click(save)

    await expect(
      change.getByText(saying('マージンは 0 〜 3600 秒の半角数字です。')),
    ).toBeVisible()

    await expect(revised).toEqual([])
  },
}

export const 行の揃い: Story = {
  args: { result: shown(EVERY_STANDING_FIXTURES, { filter: { show: 'all' } }) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const rows = [
      ...listOf(canvasElement).querySelectorAll<HTMLElement>(
        'li[data-reservation] > div',
      ),
    ]
    const lefts = (pick: (row: HTMLElement) => Element) =>
      new Set(
        rows.map((row) => Math.round(pick(row).getBoundingClientRect().left)),
      )

    await expect(rows.length).toBeGreaterThan(4)
    await expect(lefts((row) => row.children[0]).size).toBe(1)
    await expect(lefts((row) => row.children[1]).size).toBe(1)

    const ends = rows.map((row) => row.lastElementChild!)
    const rights = new Set(
      ends.map((one) => Math.round(one.getBoundingClientRect().right)),
    )

    await expect(rights.size).toBe(1)

    for (const row of rows) {
      const title = row.children[1].getBoundingClientRect()
      const end = row.lastElementChild!.getBoundingClientRect()

      await expect(title.right).toBeLessThanOrEqual(end.left)

      const height = Math.round(row.getBoundingClientRect().height)

      if (row.querySelector('[data-slot="reservation-said"]')) {
        await expect(height).toBeGreaterThan(62)
      } else {
        await expect(height).toBe(62)
      }
    }
  },
}

export const 中継で分かれた放送: Story = {
  args: { result: shown([RESERVATION_FIXTURES[0], ...RELAY_FIXTURES]) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const canvas = within(canvasElement)
    const relay = rowFor(canvas.getByText(/区切り 3 つ/))

    await expect(within(relay).getByText('湾岸杯 野球 決勝')).toBeVisible()
    await expect(relay).toHaveTextContent('みなと教育1')
    await expect(relay).toHaveTextContent('13:00')
    await expect(relay).toHaveTextContent('– 17:30')
    await expect(relay.querySelector('[data-slot="row-chips"]')).toBeNull()
    await expect(canvas.queryByText(/区切り 1 \/ 3/)).toBeNull()
    await expect(relay.querySelector('#reservation-r-402')).not.toBeNull()

    const toggle = within(relay).getByRole('button', { name: '区切りの一覧' })

    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await afterTheArrival(canvasElement)

    for (const [at, id] of [
      [1, 'r-401'],
      [2, 'r-402'],
      [3, 'r-403'],
    ] as const) {
      const row = rowFor(canvas.getByText(new RegExp(`区切り ${at} / 3`)))

      await expect(row).toHaveAttribute('id', `reservation-${id}`)

      const cross = within(row).getByRole('button', { name: '取り消し' })

      cross.focus()
      await waitFor(() => expect(cross).toBeVisible())
      cross.blur()
    }

    await expect(relay.querySelector('[id^="reservation-"]')).toBeNull()

    await startPicking(canvas)
    await userEvent.click(
      within(relay).getByRole('checkbox', {
        name: '湾岸杯 野球 決勝 の区切りをすべて選択',
      }),
    )
    await expect(within(chosenBar(canvas)).getByText('3')).toBeVisible()

    await userEvent.click(toggle)
    await expect(canvas.queryByText(/区切り 1 \/ 3/)).toBeNull()
  },
}

export const 区切りの一部だけを表示している中継: Story = {
  args: { result: shown(CONTENDED_RELAY_FIXTURES) },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const canvas = within(canvasElement)
    const relay = rowFor(canvas.getByText(/区切り 3 つ\(うち 2 つを表示\)/))

    await expect(relay).toHaveTextContent('13:00')
    await expect(relay).toHaveTextContent('– 17:30')
    await expect(
      within(relay).getByRole('button', { name: '区切りの一覧' }),
    ).toHaveAttribute('aria-expanded', 'true')
    await expect(canvas.getByText(/区切り 1 \/ 3/)).toBeVisible()
    await expect(canvas.getByText(/区切り 2 \/ 3/)).toBeVisible()
    await expect(canvas.queryByText(/区切り 3 \/ 3/)).toBeNull()
    await expect(chipsOf(relay)).toHaveTextContent('競合')
    await expect(await tipIn(chipsOf(relay))).toHaveTextContent(
      '区切りごと: 確保済み 1、競合 1',
    )
    await expect(
      within(conflictPanel(canvasElement)).getByRole('heading', {
        name: '録画が重なっています',
      }),
    ).toBeVisible()

    await startPicking(canvas)
    await userEvent.click(
      within(relay).getByRole('checkbox', {
        name: '湾岸杯 野球 決勝 の表示中の区切り 2 つを選択',
      }),
    )
    await expect(within(chosenBar(canvas)).getByText('2')).toBeVisible()
  },
}

export const 同じ放送の予約があるため取り消した予約: Story = {
  args: {
    result: shown(SAME_BROADCAST_FIXTURES, { filter: { show: 'all' } }),
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const canvas = within(canvasElement)
    const same = rowOf(canvas, '世界の車窓紀行')
    const byHand = rowOf(canvas, '朝のニュース')

    await expect(chipsOf(same)).toHaveTextContent('重複取消')
    await expect(await tipIn(chipsOf(same))).toHaveTextContent(
      '同じ放送の予約が別にあるため取り消された予約。',
    )
    await expect(
      within(await settledIn(same)).getByRole('button', { name: '復元' }),
    ).toBeEnabled()
    await expect(chipsOf(byHand)).toHaveTextContent('取消済み')
  },
}

const A_LONG_RULE_NAME =
  '毎週の深夜アニメの新番組の第一話だけを録って、学習に使い終えたら動画を消しておく'

const LONG_ORIGIN_FIXTURES: Reservation[] = RESERVATION_FIXTURES.map((one) => ({
  ...one,
  origin: 'ルール',
  ruleName: A_LONG_RULE_NAME,
}))

async function theOriginStaysOnItsLine(
  canvasElement: HTMLElement,
): Promise<void> {
  await afterTheArrival(canvasElement)

  const rows = [
    ...listOf(canvasElement).querySelectorAll<HTMLElement>(
      'li[data-reservation] > div',
    ),
  ]

  await expect(rows.length).toBeGreaterThan(1)

  for (const row of rows) {
    const line = [...row.querySelectorAll<HTMLElement>('span.truncate')].find(
      (one) => one.textContent?.includes(A_LONG_RULE_NAME),
    )!
    const said = line.getBoundingClientRect()
    const end = row.lastElementChild!.getBoundingClientRect()

    await expect(said.right).toBeLessThanOrEqual(end.left)
    await expect(Math.round(said.height)).toBe(
      Math.round(parseFloat(getComputedStyle(line).lineHeight)),
    )
  }
}

export const 長い由来: Story = {
  args: { result: shown(LONG_ORIGIN_FIXTURES) },
  play: async ({ canvasElement }) => {
    await theOriginStaysOnItsLine(canvasElement)
  },
}

export const 狭い幅での長い由来: Story = {
  args: { result: shown(LONG_ORIGIN_FIXTURES) },
  parameters: { screen: { width: 1180, height: 820 } },
  play: async ({ canvasElement }) => {
    await theOriginStaysOnItsLine(canvasElement)
  },
}

const raised: [string, number][] = []
const cancelledHere: string[] = []

function phoneList(canvasElement: HTMLElement): HTMLElement {
  const found = canvasElement.querySelector<HTMLElement>(
    '[data-slot="phone-reservation-rows"]',
  )

  if (!found) {
    throw new Error('the phone list is not drawn')
  }

  return found
}

export const 電話の幅では時刻の列の行を日付で区切って並べる: Story = {
  args: { result: shown(RESERVATION_FIXTURES) },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const list = await waitFor(() => phoneList(canvasElement))

    await expect(
      canvasElement.querySelector('[data-slot="reservations-columns"]'),
    ).not.toBeVisible()
    await expect(list.getBoundingClientRect().width).toBe(window.innerWidth)

    const [first] = RESERVATION_FIXTURES.filter(
      (one) => !one.relay && one.standing === 'scheduled',
    )
    const row = within(
      list.querySelector<HTMLElement>(`[data-reservation="${first.id}"]`)!,
    )

    await expect(row.getByText(first.title)).toBeVisible()
    await expect(
      row.queryByRole('button', { name: '取り消す' }),
      '取り消すは行を開いた中にある',
    ).toBeNull()
    await userEvent.click(
      row.getByRole('button', { name: new RegExp(first.title) }),
    )

    const takeBack = await row.findByRole('button', { name: '取り消す' })

    await afterTheArrival(canvasElement)
    await expect(takeBack).toBeVisible()
    await expect(takeBack).toHaveAttribute('data-variant', 'danger')
    await expect(list.querySelectorAll('h2').length).toBeGreaterThan(0)
    await expect(
      within(
        canvasElement.querySelector<HTMLElement>('[data-slot="top-bar"]')!,
      ).queryByRole('link', { name: '予約を追加' }),
    ).toBeNull()
  },
}

export const 電話の幅で競合を解く: Story = {
  args: {
    result: shown(RESERVATION_FIXTURES),
    actions: {
      onCancel: accept,
      onRestore: accept,
      onRaise: async (id: string, priority: number) => {
        raised.push([id, priority])

        return { state: 'ok' as const }
      },
      onRevise: accept,
      onDiscard: throwing,
      onStop: stopping,
    },
  },
  parameters: { screen: NARROW_PHONE },
  beforeEach: () => {
    raised.length = 0
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const frame = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>(
        '[data-slot="phone-conflict"]',
      )

      expect(found).not.toBeNull()

      return found!
    })
    const list = phoneList(canvasElement)

    await expect(frame.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      list.getBoundingClientRect().top,
    )
    await expect(
      frame.querySelector('[data-slot="conflict-overlap"]'),
    ).not.toBeNull()

    const take = within(frame).getByRole('button', { name: 'こちらを録る' })

    await expect(take.getBoundingClientRect().right).toBeLessThanOrEqual(
      window.innerWidth,
    )
    await userEvent.click(take)
    await waitFor(() => expect(raised).toHaveLength(1))
    await expect(
      within(frame).getByRole('link', { name: 'チューナーへ' }),
    ).toHaveAttribute('href', '/settings/tuners')
  },
}

export const 電話の幅で行を開いて取り消し知らせで元に戻す: Story = {
  args: {
    result: shown(RESERVATION_FIXTURES),
    actions: {
      onCancel: async (id: string) => {
        cancelledHere.push(id)

        return { state: 'ok' as const }
      },
      onRestore: accept,
      onRaise: accept,
      onRevise: accept,
      onDiscard: throwing,
      onStop: stopping,
    },
  },
  parameters: { screen: NARROW_PHONE },
  beforeEach: () => {
    cancelledHere.length = 0
  },
  play: async ({ canvasElement }) => {
    const list = await waitFor(() => phoneList(canvasElement))
    const [first] = RESERVATION_FIXTURES.filter(
      (one) => !one.relay && one.standing === 'scheduled',
    )
    const row = within(
      list.querySelector<HTMLElement>(`[data-reservation="${first.id}"]`)!,
    )

    await userEvent.click(
      row.getByRole('button', { name: new RegExp(first.title) }),
    )
    const takeBack = await row.findByRole('button', { name: '取り消す' })

    await afterTheArrival(canvasElement)
    await userEvent.click(takeBack)
    await waitFor(() => expect(cancelledHere).toEqual([first.id]))

    const toast = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>(
        '[data-slot="toast"]',
      )

      expect(found).not.toBeNull()

      return found!
    })

    await userEvent.click(
      within(toast).getByRole('button', { name: '元に戻す' }),
    )
    await expect(canvasElement.querySelector('[data-slot="toast"]')).toBeNull()

    await userEvent.click(
      row.getByRole('button', { name: new RegExp(first.title) }),
    )
    await expect(
      list.querySelector('[data-slot="reservation-change"]'),
    ).not.toBeNull()
  },
}

export const 幅600pxからは広い画面の一覧: Story = {
  name: '幅600pxからは広い画面の一覧',
  args: { result: shown(RESERVATION_FIXTURES) },
  parameters: { screen: FROM_600 },
  play: async ({ canvasElement }) => {
    await expect(listOf(canvasElement)).toBeVisible()
    await expect(
      canvasElement.querySelector('[data-slot="phone-reservation-rows"]'),
    ).toBeNull()

    const side = within(canvasElement).getByRole('complementary', {
      name: '競合と次の録画',
    })

    await expect(side.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      listOf(canvasElement).getBoundingClientRect().top,
    )
    await expect(within(canvasElement).queryByText('すべて選択')).toBeNull()
  },
}

export const 横向きの電話は予約の一覧と競合を左右に置き押した予約を右で変える: Story =
  {
    args: { result: shown(RESERVATION_FIXTURES) },
    parameters: { screen: { width: 844, height: 390 }, coarse: true },
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement)
      const bar = canvasElement.querySelector<HTMLElement>(
        '[data-slot="top-bar"]',
      )!

      await expect(
        within(bar).getByRole('link', { name: 'ルール' }),
      ).toHaveAttribute('href', '/reservations/rules')
      await expect(
        within(bar).queryByRole('link', { name: '予約を追加' }),
      ).toBeNull()

      const beside = await canvas.findByRole('region', { name: '予約の詳細' })

      await expect(
        beside.querySelector('[data-slot="phone-conflict"]'),
      ).not.toBeNull()

      const row = canvasElement.querySelector<HTMLElement>(
        '[data-pane="list"] li[data-reservation]',
      )!

      await userEvent.click(within(row).getAllByRole('button')[0])
      await waitFor(() => expect(row).toHaveAttribute('data-chosen'))
      await expect(
        beside.querySelector('[data-slot="reservation-beside"]'),
      ).not.toBeNull()
      await expect(row.textContent).toContain(
        within(beside).getAllByRole('heading', { level: 2 })[0].textContent,
      )
    },
  }

const HARBOUR_AT_NIGHT: WatchedProgramme = shiftedBy(
  {
    id: 'watch-harbour',
    title: 'ドキュメント 灯りの仕事「夜の港、最後の便まで」',
    channelName: 'みなと総合1',
    startAt: '2026-08-08T13:30:00.000Z',
    endAt: '2026-08-08T14:15:00.000Z',
    leadMinutes: 3,
    destinationNames: ['家の Slack', 'iPad の Safari'],
  },
  daysFromNow(1),
)

const BAY_CUP: WatchedProgramme = shiftedBy(
  {
    id: 'watch-cup',
    title: 'サッカー中継 湾岸カップ 準決勝',
    channelName: '第一テレビ',
    startAt: '2026-08-09T10:00:00.000Z',
    endAt: '2026-08-09T11:30:00.000Z',
    leadMinutes: 0,
    destinationNames: ['家の Slack'],
  },
  daysFromNow(1),
)

const takenBack = fn<(id: string) => Promise<NotificationWrite>>(async () => ({
  state: 'ok',
}))

const NOTICES: WaitingNotices = {
  watches: [BAY_CUP, HARBOUR_AT_NIGHT],
  onCancel: takenBack,
}

function watchRow(within_: HTMLElement, watch: WatchedProgramme): HTMLElement {
  const row = within_.querySelector<HTMLElement>(`li[data-watch="${watch.id}"]`)

  if (!row) {
    throw new Error(`${watch.title} has no row of its own`)
  }

  return row
}

function startsOf(list: HTMLElement): string[] {
  return [...list.querySelectorAll<HTMLElement>('li')]
    .filter((row) => row.parentElement?.closest('li') === null)
    .map((row) => /\d{2}:\d{2}/.exec(row.textContent ?? '')?.[0] ?? '')
}

export const 視聴予約は録画予約のあいだに開始の順で並ぶ: Story = {
  args: { result: shown(RESERVATION_FIXTURES), notices: NOTICES },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const list = listOf(canvasElement)
    const row = watchRow(list, HARBOUR_AT_NIGHT)

    await expect(list.querySelectorAll('li[data-watch]')).toHaveLength(2)
    await expect(within(row).getByText(NOTIFY_ONLY)).toBeVisible()
    await expect(
      within(row).getByText(
        'みなと総合1 · 3 分前 · 家の Slack・iPad の Safari',
      ),
    ).toBeVisible()
    await expect(
      within(watchRow(list, BAY_CUP)).getByText(
        '第一テレビ · 開始時 · 家の Slack',
      ),
    ).toBeVisible()
    await expect(row.querySelector('[data-slot="row-chips"]')).toBeNull()

    const starts = startsOf(row.parentElement!)
    const at = starts.indexOf('22:30')

    await expect(at).toBeGreaterThan(0)
    await expect(starts[at - 1] >= '22:30').toBe(true)
    await expect(starts[at + 1] <= '22:30').toBe(true)

    const middles = [...row.firstElementChild!.children].map((one) => {
      const box = one.getBoundingClientRect()

      return Math.round(box.top + box.height / 2)
    })

    await expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(3)
  },
}

export const 視聴予約は行のばつで取り消す: Story = {
  args: { result: shown(RESERVATION_FIXTURES), notices: NOTICES },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    takenBack.mockClear()

    await userEvent.click(
      within(watchRow(listOf(canvasElement), BAY_CUP)).getByRole('button', {
        name: `${BAY_CUP.title} の視聴予約を取り消す`,
      }),
    )

    await waitFor(() => expect(takenBack).toHaveBeenCalledWith(BAY_CUP.id))
    await expect(
      await screen.findByText(
        saying(`視聴予約を取り消しました ${BAY_CUP.title}`),
      ),
    ).toBeVisible()
  },
}

const NOTICE_ALREADY_SENT =
  'この視聴予約はもう済んでいるため、取り消せませんでした。'

export const 視聴予約の取り消しを断られる: Story = {
  args: {
    result: shown(RESERVATION_FIXTURES),
    notices: {
      ...NOTICES,
      onCancel: async () => ({
        state: 'rejected',
        message: NOTICE_ALREADY_SENT,
      }),
    },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const cancel = within(watchRow(listOf(canvasElement), BAY_CUP)).getByRole(
      'button',
      { name: `${BAY_CUP.title} の視聴予約を取り消す` },
    )

    await userEvent.click(cancel)

    const said = await screen.findByText(saying(NOTICE_ALREADY_SENT))

    await expect(said.closest('[data-slot="toast"]')).toBeVisible()
    await waitFor(() => expect(cancel).toBeEnabled())
    await expect(
      listOf(canvasElement).querySelectorAll('li[data-watch]'),
    ).toHaveLength(2)
  },
}

export const 視聴予約は選ぶ対象にならない: Story = {
  args: { result: shown(RESERVATION_FIXTURES), notices: NOTICES },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)
    await startPicking(canvas)

    const list = listOf(canvasElement)
    const row = watchRow(list, HARBOUR_AT_NIGHT)

    await expect(within(row).queryByRole('checkbox')).toBeNull()

    const booked = list.querySelector<HTMLElement>('li[data-reservation]')!
    const timeOf = (one: HTMLElement) =>
      [...one.querySelectorAll<HTMLElement>('*')]
        .find((part) => /^\d{2}:\d{2}/.test(part.textContent ?? ''))!
        .getBoundingClientRect().left

    await expect(Math.abs(timeOf(row) - timeOf(booked))).toBeLessThan(2)
  },
}

export const 録画予約が無くても視聴予約は並ぶ: Story = {
  args: { result: shown([]), notices: NOTICES },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    await expect(
      canvas.queryByRole('heading', { name: '予約がありません' }),
    ).toBeNull()
    await expect(
      listOf(canvasElement).querySelectorAll('li[data-watch]'),
    ).toHaveLength(2)
    await expect(canvas.queryByRole('button', { name: '選択' })).toBeNull()
  },
}

export const 番組変更だけに絞ると視聴予約は出ない: Story = {
  args: { result: shown(EPG_DRIFT_FIXTURES), notices: NOTICES },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(
      listOf(canvasElement).querySelectorAll('li[data-watch]'),
    ).toHaveLength(2)
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '番組変更 2 件' }),
    )

    await expect(
      listOf(canvasElement).querySelectorAll('li[data-watch]'),
    ).toHaveLength(0)
  },
}

export const 電話の幅でも視聴予約は録画予約のあいだに並ぶ: Story = {
  args: { result: shown(RESERVATION_FIXTURES), notices: NOTICES },
  parameters: { screen: PHONE, coarse: true },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const list = await waitFor(() => phoneList(canvasElement))
    const row = watchRow(list, HARBOUR_AT_NIGHT)

    await expect(list.querySelectorAll('li[data-watch]')).toHaveLength(2)
    await expect(within(row).getByText(NOTIFY_ONLY)).toBeVisible()
    await expect(row.previousElementSibling).not.toBeNull()
    await expect(row.nextElementSibling).not.toBeNull()
    await expect(row.getBoundingClientRect().right).toBeLessThanOrEqual(
      window.innerWidth,
    )

    const takeBack = within(row).getByRole('button', {
      name: `${HARBOUR_AT_NIGHT.title} の視聴予約を取り消す`,
    })

    await expect(takeBack.getBoundingClientRect().width).toBeGreaterThanOrEqual(
      44,
    )

    takenBack.mockClear()
    await userEvent.click(takeBack)
    await waitFor(() =>
      expect(takenBack).toHaveBeenCalledWith(HARBOUR_AT_NIGHT.id),
    )
  },
}

export const 横向きの電話でも視聴予約は一覧に並ぶ: Story = {
  args: { result: shown(RESERVATION_FIXTURES), notices: NOTICES },
  parameters: { screen: { width: 844, height: 390 }, coarse: true },
  play: async ({ canvasElement }) => {
    const pane = await waitFor(() => {
      const found =
        canvasElement.querySelector<HTMLElement>('[data-pane="list"]')

      expect(found).not.toBeNull()

      return found!
    })

    await expect(pane.querySelectorAll('li[data-watch]')).toHaveLength(2)
    await expect(
      within(watchRow(pane, BAY_CUP)).getByText(NOTIFY_ONLY),
    ).toBeVisible()
  },
}

const WIDE = { width: 1440, height: 900 }

const WAITING = RESERVATIONS_FROM_NOW.filter(
  (one) => one.standing !== 'cancelled',
)

const RECORDINGS_FROM_NOW = recordingsFromNow(RECORDING_FIXTURES)

const KEEPING = reservationsKeeping(RECORDINGS_FROM_NOW)

const TOGETHER = {
  result: shown([...WAITING, ...KEEPING]),
  recordings: RECORDINGS_FROM_NOW,
  actions: ASKING_ACTIONS,
}

function orderIn(list: HTMLElement): string[] {
  return [
    ...list.querySelectorAll<HTMLElement>(
      'li[data-reservation], li[data-recording], [data-slot="now-line"]',
    ),
  ].map(
    (one) =>
      one.dataset.reservation ??
      one.dataset.recording ??
      (one.dataset.slot === 'now-line' ? 'いま' : ''),
  )
}

function listedRow(list: HTMLElement, id: string): HTMLElement {
  const row = list.querySelector<HTMLElement>(`li[data-reservation="${id}"]`)

  if (!row) {
    throw new Error(`${id} is not in the list`)
  }

  return row
}

function problemChip(canvasElement: HTMLElement, name: string): HTMLElement {
  const filters = [
    ...canvasElement.querySelectorAll<HTMLElement>(
      '[data-slot="reservation-filters"]',
    ),
  ].find((one) => one.checkVisibility())!

  return within(filters).getByRole('button', { name })
}

const AHEAD = ['r-712', 'r-711', 'r-703', 'r-701', 'r-702', 'r-704']

export const 予約と録画: Story = {
  args: TOGETHER,
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('heading', { level: 1, name: '予約' }),
    ).toBeVisible()
    await afterTheArrival(canvasElement)

    const list = listOf(canvasElement)
    const order = orderIn(list)
    const now = order.indexOf('いま')

    await expect(order.slice(0, now)).toEqual(AHEAD)
    await expect(order[now + 1]).toBe('1291')
    await expect(order).not.toContain('r-705')

    const line = list.querySelector<HTMLElement>('[data-slot="now-line"]')!

    await waitFor(() =>
      expect(
        Math.abs(
          line.getBoundingClientRect().top - list.getBoundingClientRect().top,
        ),
      ).toBeLessThan(8),
    )

    const going = list.querySelector<HTMLElement>('li[data-recording="1291"]')!

    await expect(within(going).getByText('録画中')).toBeVisible()
    await expect(
      going.querySelector('[data-slot="attention"]')?.textContent ?? '',
      '録画中の札は行の右端にだけ出る',
    ).not.toContain('録画中')
    await expect(
      within(going).getByRole('link', { name: '夜ふかしラジオ倶楽部' }),
    ).toHaveAttribute('href', '/reservations/recordings/1291')
    await expect(going).not.toHaveTextContent('未視聴')

    stopsAsked.length = 0
    await userEvent.hover(going)
    await userEvent.click(
      within(going).getByRole('button', { name: '録画を停止' }),
    )

    const dialog = within(await screen.findByRole('alertdialog'))

    await expect(dialog.getByText('夜ふかしラジオ倶楽部')).toBeVisible()
    await userEvent.click(dialog.getByRole('button', { name: '停止する' }))
    await waitFor(() => expect(stopsAsked).toEqual(['1291']))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await expect(
      list.querySelectorAll('button[aria-label="録画を停止"]'),
    ).toHaveLength(1)
    await expect(canvas.queryByText('ライブラリで観る')).toBeNull()

    for (const [id, from] of [
      ['1291', '第一テレビ1 · 手動'],
      ['1274', '中央テレビ1 · 手動'],
      ['1270', 'シティ MX1 · ルール「深夜アニメを追う」'],
    ]) {
      const row = list.querySelector<HTMLElement>(`li[data-recording="${id}"]`)!

      await expect(within(row).getByText(from)).toBeVisible()
      await expect(row.querySelector('[data-slot="genre-dot"]')).not.toBeNull()
      await expect(
        row.querySelector('.font-code')?.textContent,
        `${id} の時刻が開始と終わりの 2 つで並ぶ`,
      ).toMatch(/^\d{2}:\d{2}– \d{2}:\d{2}$/)
    }

    await expect(
      canvas.getByRole('complementary', { name: '競合と次の録画' }),
    ).toBeVisible()
  },
}

export const 取り消した予約も並べる: Story = {
  args: {
    ...TOGETHER,
    result: shown([...RESERVATIONS_FROM_NOW, ...KEEPING], {
      filter: { show: 'all' },
    }),
  },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const list = listOf(canvasElement)
    const order = orderIn(list)

    await expect(order.indexOf('r-705')).toBeLessThan(order.indexOf('いま'))

    const row = listedRow(list, 'r-705')

    await expect(
      within(row).queryByRole('button', { name: '取り消し' }),
    ).toBeNull()

    reservationsAsked.length = 0
    await userEvent.click(
      within(await settledIn(row)).getByRole('button', { name: '復元' }),
    )
    await waitFor(() => expect(reservationsAsked).toEqual(['restore:r-705']))
  },
}

export const 録れなかった回: Story = {
  args: TOGETHER,
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const list = listOf(canvasElement)
    const missed = listedRow(list, 'r-721')
    const tuned = listedRow(list, 'r-722')
    const spent = listedRow(list, 'r-723')

    await expect(
      within(missed).getByText('録り逃し・チューナーが足りませんでした'),
    ).toBeVisible()
    await expect(missed).not.toHaveTextContent('代わりに')
    await expect(
      within(tuned).getByText('選局失敗・電波を受信できませんでした'),
    ).toBeVisible()
    await expect(
      within(spent).getByText('録画失敗・やり直しても録れませんでした'),
    ).toBeVisible()
    await expect(within(chipsOf(missed)).queryByText('録り逃し')).toBeNull()

    for (const row of [missed, tuned, spent]) {
      await expect(
        within(row).queryByRole('button', { name: '削除' }),
        '削除は行を開いた中にある',
      ).toBeNull()
    }

    const order = orderIn(list)

    await expect(order.indexOf('いま')).toBeLessThan(order.indexOf('r-721'))
    await expect(order.indexOf('r-721')).toBeLessThan(order.indexOf('r-722'))
    await expect(order.indexOf('r-722')).toBeLessThan(order.indexOf('r-723'))
    await expect(
      within(missed).queryByRole('button', { name: '取り消し' }),
    ).toBeNull()

    await userEvent.click(
      within(missed).getByRole('button', { name: '深夜の情報ワイド' }),
    )
    await within(missed).findByText(
      '代わりに録った番組: 23:00 週末キッチンの手帖',
    )
    await afterTheArrival(missed)
    const instead = within(missed).getByText(
      '代わりに録った番組: 23:00 週末キッチンの手帖',
    )

    await expect(instead).toBeVisible()
    await expect(
      Math.round(instead.getBoundingClientRect().left),
      '代わりに録った番組が番組名の列に揃う',
    ).toBe(
      Math.round(
        within(missed)
          .getByText(/^第一テレビ1/)
          .getBoundingClientRect().left,
      ),
    )
    await expect(
      missed.querySelector('[data-slot="reservation-change"]'),
    ).toBeNull()

    reservationsAsked.length = 0
    await userEvent.click(
      within(await settledIn(spent)).getByRole('button', { name: '削除' }),
    )
    await afterTheArrival(canvasElement)
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: '削除する',
      }),
    )
    await waitFor(() => expect(reservationsAsked).toEqual(['discard:r-723']))
  },
}

export const 競合で絞った: Story = {
  args: TOGETHER,
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    const conflict = problemChip(canvasElement, '競合 1 件')
    const list = listOf(canvasElement)

    await expect(conflict).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(conflict)
    await expect(conflict).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() =>
      expect(orderIn(list)).toEqual(['r-703', 'r-701', 'r-702', 'いま']),
    )

    await userEvent.click(conflict)
    await expect(conflict).toHaveAttribute('aria-pressed', 'false')
    await waitFor(() => expect(orderIn(list)).toContain('1291'))

    await userEvent.click(conflict)
    await waitFor(() => expect(orderIn(list)).not.toContain('1291'))
    await afterTheArrival(canvasElement)

    const clash = listedRow(list, 'r-703')

    await expect(
      within(chipsOf(clash)).getByText('19:45〜20:30 は録れません'),
    ).toBeVisible()
    await expect(
      within(conflictPanel(canvasElement)).getByText(
        '19:45〜20:30 は録れません',
      ),
    ).toBeVisible()

    await userEvent.click(
      within(clash).getByRole('button', {
        name: '土曜ドキュメント「峠を越える人々」',
      }),
    )

    reservationsAsked.length = 0
    await userEvent.click(
      await within(clash).findByRole('button', { name: 'この予約を優先' }),
    )
    await waitFor(() => expect(reservationsAsked).toEqual(['raise:r-703:11']))
  },
}

export const 失敗で絞った: Story = {
  args: TOGETHER,
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    const failed = problemChip(canvasElement, '失敗 3 件')
    const list = listOf(canvasElement)

    await expect(
      [
        ...failed
          .closest<HTMLElement>('[data-slot="reservation-filters"]')!
          .querySelectorAll<HTMLElement>('[data-problem]'),
      ].map((one) => one.textContent),
    ).toEqual(['競合 1 件', '失敗 3 件', '録り逃し 1 件'])

    await userEvent.click(failed)
    await waitFor(() =>
      expect(orderIn(list)).toEqual(['いま', 'r-722', 'r-723', '1239']),
    )

    await userEvent.click(failed)
    await waitFor(() => expect(orderIn(list)).toContain('r-721'))

    await userEvent.click(failed)
    await expect(failed).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() =>
      expect(orderIn(list)).toEqual(['いま', 'r-722', 'r-723', '1239']),
    )
  },
}

export const 電話: Story = {
  args: TOGETHER,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const list = canvasElement.querySelector<HTMLElement>(
      '[data-slot="phone-reservations"]',
    )!
    const order = orderIn(list)
    const now = order.indexOf('いま')

    await expect(order.slice(0, now)).toEqual(AHEAD)
    await expect(order[now + 1]).toBe('1291')
    await expect(
      within(listedRow(list, 'r-721')).getByText(/^録り逃し・/),
    ).toBeVisible()
    await expect(
      within(
        list.querySelector<HTMLElement>('[data-slot="phone-conflict"]')!,
      ).getByText('19:45〜20:30 は録れません'),
    ).toBeInTheDocument()
    await expect(
      recordingLinksIn(
        list.querySelector<HTMLElement>('li[data-recording="1291"]')!,
      ),
    ).toEqual(['/reservations/recordings/1291'])
    await expect(within(list).queryByText('ライブラリで観る')).toBeNull()
    await expect(
      within(list).queryByRole('button', { name: '取り消す' }),
      '電話の行には取り消しのばつを置かない',
    ).toBeNull()

    const count = canvasElement.querySelector<HTMLElement>(
      '[data-slot="phone-bar-tools"] [data-slot="reservations-count"]',
    )

    await expect(count).not.toBeNull()
    await expect(count).toBeVisible()
    await expect(count).toHaveTextContent(/^\d+ 件$/)

    const filters = problemChip(
      canvasElement,
      '競合 1 件',
    ).closest<HTMLElement>('[data-slot="reservation-filters"]')!
    const middles = [...filters.children]
      .filter((one) => one.checkVisibility())
      .map((one) => {
        const drawn = one.getBoundingClientRect()

        return drawn.top + drawn.height / 2
      })

    await expect(
      Math.max(...middles) - Math.min(...middles),
      '札の並びが 1 行に収まる',
    ).toBeLessThan(2)
    await expect(getComputedStyle(filters).overflowX).toBe('auto')
  },
}

export const 電話で録れなかった回を開く: Story = {
  args: TOGETHER,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const list = canvasElement.querySelector<HTMLElement>(
      '[data-slot="phone-reservations"]',
    )!
    const missed = listedRow(list, 'r-721')

    await expect(missed).not.toHaveTextContent('代わりに')
    await userEvent.click(
      missed.querySelector<HTMLElement>('button[aria-expanded]')!,
    )
    const instead = await within(missed).findByText(
      '代わりに録った番組: 23:00 週末キッチンの手帖',
    )
    await afterTheArrival(missed)
    await expect(
      missed.querySelector('[data-slot="reservation-change"]'),
    ).toBeNull()

    const origin = within(missed).getByText(/^第一テレビ1/)

    await expect(
      Math.round(instead.getBoundingClientRect().left),
      '代わりに録った番組が番組名の列に揃う',
    ).toBe(Math.round(origin.getBoundingClientRect().left))

    reservationsAsked.length = 0
    await userEvent.click(within(missed).getByRole('button', { name: '削除' }))
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: '削除する',
      }),
    )
    await waitFor(() => expect(reservationsAsked).toEqual(['discard:r-721']))
  },
}

export const 電話で取り消した予約を復元する: Story = {
  args: {
    ...TOGETHER,
    result: shown([...RESERVATIONS_FROM_NOW, ...KEEPING], {
      filter: { show: 'all' },
    }),
  },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const list = canvasElement.querySelector<HTMLElement>(
      '[data-slot="phone-reservations"]',
    )!
    const cancelled = listedRow(list, 'r-705')

    await userEvent.click(
      cancelled.querySelector<HTMLElement>('button[aria-expanded]')!,
    )

    const restore = await within(cancelled).findByRole('button', {
      name: '復元',
    })

    await expect(restore).toHaveAttribute('data-variant', 'redo')
    await expect(
      cancelled.querySelector('[data-slot="reservation-change"]'),
    ).toBeNull()

    reservationsAsked.length = 0
    await userEvent.click(restore)
    await waitFor(() => expect(reservationsAsked).toEqual(['restore:r-705']))
  },
}

export const ボタンの色は用途で分ける: Story = {
  args: {
    ...TOGETHER,
    result: shown([...RESERVATIONS_FROM_NOW, ...KEEPING], {
      filter: { show: 'all' },
    }),
  },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const list = listOf(canvasElement)
    const watch = list.querySelector<HTMLElement>('li[data-recording="1274"]')!

    await expect(recordingLinksIn(watch)).toEqual([
      '/reservations/recordings/1274?show=all',
    ])
    await expect(
      within(await settledIn(listedRow(list, 'r-705'))).getByRole('button', {
        name: '復元',
      }),
    ).toHaveAttribute('data-variant', 'redo')
    await expect(
      within(conflictPanel(canvasElement)).getByRole('button', {
        name: 'こちらを録る',
      }),
    ).toHaveAttribute('data-variant', 'play')

    const clash = listedRow(list, 'r-703')

    await userEvent.click(
      within(clash).getByRole('button', {
        name: '土曜ドキュメント「峠を越える人々」',
      }),
    )
    await expect(
      await within(clash).findByRole('button', { name: 'この予約を優先' }),
    ).toHaveAttribute('data-variant', 'play')
  },
}

export const 予約も録画も無い: Story = {
  args: { result: shown([]), recordings: [] },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('heading', { name: '予約がありません' }),
    ).toBeVisible()
    await expect(
      canvasElement.querySelector('[data-slot="reservation-list"]'),
    ).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: '条件を解除' }),
    ).toBeNull()
  },
}

export const 未完了の予約も録画も無い: Story = {
  args: {
    result: shown([], { total: EVERY_STANDING_FIXTURES.length }),
    recordings: [],
  },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('heading', { name: called('未完了の予約がありません') }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: '条件を解除' }),
    ).toBeEnabled()
  },
}

export const 電話で予約も録画も無い: Story = {
  args: { result: shown([]), recordings: [] },
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('heading', { name: '予約がありません' }),
    ).toBeVisible()
  },
}

const MIDWAY_MS = FOLD_MS / 2

function heightMidway(opening: HTMLElement): number {
  const [moving] = opening
    .getAnimations()
    .filter((one) => one instanceof CSSTransition)

  if (!moving) {
    throw new Error('the opening does not move')
  }

  moving.pause()
  moving.currentTime = MIDWAY_MS

  const midway = opening.getBoundingClientRect().height

  moving.finish()

  return midway
}

async function openingOf(row: HTMLElement): Promise<HTMLElement> {
  return await waitFor(() => {
    const found = row.querySelector<HTMLElement>('[data-slot="unfold"]')

    expect(found).not.toBeNull()

    return found!
  })
}

async function opensAndClosesSmoothly(row: HTMLElement, toggle: HTMLElement) {
  await userEvent.click(toggle)

  const opening = await openingOf(row)
  const growing = heightMidway(opening)
  const full = opening.getBoundingClientRect().height

  await expect(growing).toBeGreaterThan(0)
  await expect(growing).toBeLessThan(full)

  await userEvent.click(toggle)
  await waitFor(() => expect(opening).not.toHaveAttribute('data-open'))
  await expect(opening.childElementCount).toBeGreaterThan(0)

  const shrinking = heightMidway(opening)

  await expect(shrinking).toBeGreaterThan(0)
  await expect(shrinking).toBeLessThan(full)
  await waitFor(() =>
    expect(row.querySelector('[data-slot="unfold"]')).toBeNull(),
  )
}

export const 行の開閉は高さを滑らかに動かす: Story = {
  args: TOGETHER,
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const clash = listedRow(listOf(canvasElement), 'r-703')

    await opensAndClosesSmoothly(
      clash,
      within(clash).getByRole('button', {
        name: '土曜ドキュメント「峠を越える人々」',
      }),
    )
  },
}

export const 電話の行の開閉も高さを滑らかに動かす: Story = {
  args: TOGETHER,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const row = listedRow(
      canvasElement.querySelector<HTMLElement>(
        '[data-slot="phone-reservations"]',
      )!,
      'r-704',
    )

    await opensAndClosesSmoothly(
      row,
      row.querySelector<HTMLElement>('button[aria-expanded]')!,
    )
  },
}

export const 動きを減らす設定では行の開閉は動かない: Story = {
  args: TOGETHER,
  parameters: { screen: WIDE, lessMotion: true },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const clash = listedRow(listOf(canvasElement), 'r-703')
    const toggle = within(clash).getByRole('button', {
      name: '土曜ドキュメント「峠を越える人々」',
    })

    await userEvent.click(toggle)

    const opening = await openingOf(clash)

    await expect(
      opening.getAnimations().filter((one) => one instanceof CSSTransition),
    ).toHaveLength(0)
    await expect(opening.getBoundingClientRect().height).toBeGreaterThan(0)

    await userEvent.click(toggle)
    await waitFor(() =>
      expect(clash.querySelector('[data-slot="unfold"]')).toBeNull(),
    )
  },
}

import type { CSSProperties } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { getRouter } from '@storybook/nextjs/navigation.mock'
import {
  expect,
  fireEvent,
  fn,
  screen,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import type {
  SearchCondition,
  SearchHit,
  SearchHits,
  SearchResult,
} from '@/repository/search'
import type { GuideChannel } from '@/repository/programs'
import type {
  NotificationWrite,
  Noticing,
  WatchDraft,
  WatchWrite,
} from '@/lib/notifications'
import {
  SEARCH_MOST_CHANNELS,
  narrowsAnything,
  searchConditionOfQuery,
  searchQueryOf,
  searchTermsQueryOf,
} from '@/repository/search-options'
import {
  MORE_HITS_THAN_FIT as MORE_HITS_AS_WRITTEN,
  SEARCH_CHANNEL_FIXTURES,
  SEARCH_HIT_FIXTURES as HITS_AS_WRITTEN,
} from '@/repository/search.fixtures'
import { SearchView } from '@/components/search/search-view'
import { SearchSection } from '@/components/search/search-sections'
import type {
  Reserving,
  RuleSaving,
  SearchBesides,
} from '@/components/search/search-view'
import { RECORDING_FIXTURES } from '@/stories/fixtures/recordings'
import {
  bookedFromNow,
  dateFromNow,
  hitsFromNow,
  recordingsFromNow,
} from '@/stories/fixtures/reservations-from-now'
import type { RuleApplication, RuleWrite } from '@/repository/rules'
import type { RuleKeepingActions } from '@/hooks/useRuleKeeping'
import { HIT_VERDICT_UNREAD, HIT_VERDICT_WORDS, RULE_UNREAD } from '@/lib/rules'
import type {
  ReadSearchPreview,
  SearchPreviewRead,
  SearchWeighing,
} from '@/lib/search-preview'
import { WAITING_LABEL } from '@/components/vela/waiting-rows'
import { RefreshOnSignal } from '@/components/vela/refresh-on-signal'
import { RESERVATIONS_EVENT, RULES_EVENT } from '@/repository/events'
import { NOTHING_NARROWS } from '@/lib/rule-entry'
import type { RuleDraft, RulePreview } from '@/repository/rules'
import { RULE_FIXTURES } from '@/stories/fixtures/rules'
import { NOTIFY_START, STOP_NOTIFYING } from '@/lib/notifications-wording'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { standsOnAGround } from '@/stories/stands-on-a-ground'
import { inTheApp } from '@/stories/frames'
import { FROM_600, PHONE } from '@/stories/rows-as-cards'
import { saying } from '@/stories/saying'
import { stopping, stopsAsked } from '@/stories/fixtures/stopping-a-recording'

const SEARCH_HIT_FIXTURES = hitsFromNow(HITS_AS_WRITTEN)
const MORE_HITS_THAN_FIT = hitsFromNow(MORE_HITS_AS_WRITTEN)
const FROM = dateFromNow(0)
const TO = dateFromNow(6)

function shortDay(date: string): string {
  const [, month, day] = date.split('-').map(Number)

  return `${month}/${day}`
}

function barWordsIn(canvasElement: HTMLElement): HTMLInputElement {
  return canvasElement.querySelector<HTMLInputElement>(
    '[data-slot="top-bar"] input[type="search"]',
  )!
}

const emptyCondition: SearchCondition = {
  fields: 'title,description',
  genres: [],
  subgenres: [],
  channels: [],
  days: [],
  sort: 'start_at.asc',
  perPage: 20,
  page: 1,
}

const condition: SearchCondition = {
  ...emptyCondition,
  q: '観測所',
  from: FROM,
  to: TO,
}

const everyCondition: SearchCondition = {
  ...condition,
  q: '夏 絶景',
  exclude: '再放送',
  fields: 'title',
  genres: ['documentary', 'movie'],
  subgenres: ['7-0'],
  kind: 'terrestrial',
  channels: [
    SEARCH_CHANNEL_FIXTURES[0].id,
    SEARCH_CHANNEL_FIXTURES[1].id,
    SEARCH_CHANNEL_FIXTURES[2].id,
  ],
  days: ['saturday', 'sunday'],
}

const channels = SEARCH_CHANNEL_FIXTURES

const manyChannels: GuideChannel[] = Array.from(
  { length: SEARCH_MOST_CHANNELS + 4 },
  (_, index) => ({
    id: `4-${1000 + index}`,
    no: String(100 + index),
    name: `チャンネル${index + 1}`,
    kind: 'bs' as const,
    networkId: 4,
    serviceId: 1000 + index,
    sortKey: [1, 0, index] as [number, number, number],
  }),
)

function arriveAt(href: string): SearchCondition {
  return searchConditionOfQuery(href.split('?')[1] ?? '')
}

function answering(
  result: SearchResult,
  condition: SearchCondition,
): SearchResult {
  return {
    ...result,
    condition,
    outcome: narrowsAnything(condition) ? result.outcome : { state: 'idle' },
  }
}

function Live({
  result,
  saving,
  reserving,
  besides,
  onReadPreview = readsThePreview,
}: {
  result: SearchResult
  saving?: RuleSaving
  reserving?: Reserving
  besides?: SearchBesides
  onReadPreview?: ReadSearchPreview
}) {
  const [condition, setCondition] = useState<SearchCondition>(result.condition)
  const weighing: SearchWeighing = { asked: searchTermsQueryOf(condition) }

  getRouter().push.mockImplementation((href: string) => {
    setCondition(arriveAt(href))
  })
  getRouter().replace.mockImplementation((href: string) => {
    setCondition(arriveAt(href))
  })

  return (
    <SearchView
      result={answering(result, condition)}
      saving={saving?.weighing ? { ...saving, weighing } : saving}
      besides={besides}
      onReadPreview={onReadPreview}
      {...reserving}
    />
  )
}

const BROWSER_BUTTON = {
  minWidth: '48px',
  minHeight: '48px',
  padding: '0 12px',
  background: '#ffffff',
  color: '#111111',
  border: '1px solid #111111',
  borderRadius: '4px',
}

function browserButton(shut: boolean): CSSProperties {
  return { ...BROWSER_BUTTON, cursor: shut ? 'not-allowed' : 'pointer' }
}

function Visited({ result }: { result: SearchResult }) {
  const [entries, setEntries] = useState<SearchCondition[]>([result.condition])
  const [at, setAt] = useState<number>(0)

  getRouter().push.mockImplementation((href: string) => {
    setEntries((kept) => [...kept.slice(0, at + 1), arriveAt(href)])
    setAt((standing) => standing + 1)
  })
  getRouter().replace.mockImplementation((href: string) => {
    setEntries((kept) =>
      kept.map((one, index) => (index === at ? arriveAt(href) : one)),
    )
  })

  return (
    <>
      <div style={{ display: 'flex', gap: '12px', padding: '16px' }}>
        <button
          type="button"
          style={browserButton(at === 0)}
          disabled={at === 0}
          onClick={() => setAt((standing) => standing - 1)}
        >
          ブラウザの戻る
        </button>
        <button
          type="button"
          style={browserButton(at === entries.length - 1)}
          disabled={at === entries.length - 1}
          onClick={() => setAt((standing) => standing + 1)}
        >
          ブラウザの進む
        </button>
      </div>
      <SearchView result={answering(result, entries[at])} />
    </>
  )
}

async function choose(list: string, option: string): Promise<void> {
  await userEvent.click(screen.getByRole('combobox', { name: list }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
  await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())

  await afterTheArrival(document.body)
}

const NO_LONGER_KEPT = '放送が終了した番組は結果に出ません'

function saysNothingItCannotKeep(
  canvas: ReturnType<typeof within>,
): Promise<void> {
  return expect(
    canvas.queryAllByText(new RegExp(NO_LONGER_KEPT)),
    '放送済みの番組は出ないという約束が画面に戻っている',
  ).toHaveLength(0)
}

function picked(kind: string): string[] {
  return screen
    .queryAllByRole('button', { name: new RegExp(`^${kind} .+ を外す$`) })
    .map((one) => one.getAttribute('aria-label') ?? '')
}

function fillDate(field: HTMLElement, date: string): void {
  fireEvent.change(field, { target: { value: date } })
}

function words(canvas: ReturnType<typeof within>): HTMLElement {
  return canvas.getByRole('searchbox', { name: 'キーワード' })
}

function chipOf(canvas: ReturnType<typeof within>, name: string): HTMLElement {
  return canvas.getByRole('button', { name: new RegExp(`^${name} `) })
}

async function openPanel(
  canvas: ReturnType<typeof within>,
  name: string,
): Promise<HTMLElement> {
  await userEvent.click(chipOf(canvas, name))

  const panel = await screen.findByRole('dialog', { name })

  await afterTheArrival(document.body)

  return panel
}

async function closePanel(): Promise<void> {
  await userEvent.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

async function press(panel: HTMLElement, name: string): Promise<void> {
  await userEvent.click(within(panel).getByRole('button', { name }))
}

async function savingInTheSheet(
  canvas: ReturnType<typeof within>,
): Promise<HTMLElement> {
  await userEvent.click(
    canvas.getByRole('button', { name: 'ルールとして保存' }),
  )

  const sheet = await screen.findByRole('dialog', { name: 'ルールとして保存' })

  return within(sheet).findByRole('button', {
    name: /^\d+ 件を録るルールを保存$/,
  })
}

async function savesInTheSheet(
  canvas: ReturnType<typeof within>,
  can: boolean,
): Promise<void> {
  const save = await savingInTheSheet(canvas)

  if (can) {
    await expect(save).toBeEnabled()
  } else {
    await expect(save).toBeDisabled()
  }

  await closePanel()
}

const savedHere: { id: string | undefined; draft: RuleDraft }[] = []

const weighedHere: RuleDraft[] = []

const retiredHere: string[] = []

const KEEPING: RuleKeepingActions = {
  onSave: async (id, draft) => {
    savedHere.push({ id, draft })

    return {
      state: 'ok',
      data: { ...RULE_FIXTURES[0], id: id ?? 'rule-401', name: draft.name },
    }
  },
  onDelete: async (id) => {
    retiredHere.push(id)

    return { state: 'ok', data: { withdrawn: 0, swept: 0 } }
  },
  onImpact: async (draft) => {
    weighedHere.push(draft)

    return {
      state: 'ok',
      data: {
        making: 3,
        withdrawing: 0,
        sweeping: 0,
        changingHands: 0,
        excluded: { shadows: 1, moved: 0 },
      },
    }
  },
}

const reservedHere: string[] = []

const takenBackHere: string[] = []

const broughtBackHere: string[] = []

const readsTheFixture: ReadSearchPreview = () => readsThePreview()

const meta = {
  title: 'Screens/番組表/番組検索',
  component: SearchView,
  parameters: {
    layout: 'fullscreen',
    nextjs: { appDirectory: true, navigation: { pathname: '/search' } },
    screen: { width: 960, height: 900 },
  },
  args: {
    onReserve: async (programmeId: string) => {
      reservedHere.push(programmeId)

      return { state: 'ok' as const, reservationId: `r-${programmeId}` }
    },
    onCancel: async (id: string) => {
      takenBackHere.push(id)

      return { state: 'ok' as const }
    },
    onRestore: async (id: string) => {
      broughtBackHere.push(id)

      return { state: 'ok' as const }
    },
    onStop: stopping,
    onReadPreview: readsTheFixture,
  },
  beforeEach: () => {
    reservedHere.length = 0
    takenBackHere.length = 0
    broughtBackHere.length = 0
    savedHere.length = 0
    weighedHere.length = 0
    retiredHere.length = 0
  },
  decorators: [inTheApp],
} satisfies Meta<typeof SearchView>

export default meta
type Story = StoryObj<typeof meta>

async function showEveryHit(canvasElement: HTMLElement): Promise<void> {
  const broadcasts = canvasElement.querySelector<HTMLElement>(
    '[data-section="broadcasts"]',
  )
  const more =
    broadcasts &&
    within(broadcasts).queryByRole('button', { name: /件を表示$/ })

  if (more) {
    await userEvent.click(more)
    await afterTheArrival(broadcasts)
  }
}

const searched = (found: SearchHits): SearchResult['outcome'] => ({
  state: 'searched',
  found,
})

export const 入力前: Story = {
  args: {
    saving: { actions: KEEPING },
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText('まだ検索結果がありません')).toBeVisible()
    await expect(words(canvas)).toHaveFocus()
    await expect(
      canvas.queryByRole('button', { name: 'この条件でルールを作成' }),
    ).toBeNull()
    await savesInTheSheet(canvas, false)
    await expect(
      canvas.getByRole('link', { name: '番組表へ' }),
    ).toHaveAttribute('href', '/guide')
    await expect(
      canvas.queryByRole('button', { name: '条件を解除' }),
    ).toBeNull()
    await expect(
      within(
        canvasElement.querySelector<HTMLElement>('[data-slot="top-bar"]')!,
      ).queryAllByRole('link', { current: 'page' }),
      '番組検索では上の帯の行き先をどれも選ばない',
    ).toEqual([])
    await expect(barWordsIn(canvasElement)).toHaveValue('')
    await saysNothingItCannotKeep(canvas)
  },
}

export const キーワードなしで検索: Story = {
  args: {
    result: {
      condition: {
        ...emptyCondition,
        genres: ['documentary'],
        kind: 'terrestrial',
      },
      channels,
      outcome: searched({
        hits: SEARCH_HIT_FIXTURES.slice(0, 4),
        total: 4,
        page: 1,
        lastPage: 1,
        perPage: 20,
        rangeFrom: 1,
        rangeTo: 4,
      }),
    },
  },
}

export const 条件をすべて指定: Story = {
  args: {
    result: {
      condition: everyCondition,
      channels,
      outcome: searched({
        hits: SEARCH_HIT_FIXTURES.slice(0, 6),
        total: 6,
        page: 1,
        lastPage: 1,
        perPage: 20,
        rangeFrom: 1,
        rangeTo: 6,
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      window.innerWidth,
    )
    await expect(chipOf(canvas, '期間')).toHaveTextContent(
      `${shortDay(FROM)}〜${shortDay(TO)}`,
    )
  },
}

export const 検索結果: Story = {
  args: {
    result: {
      condition,
      channels,
      outcome: searched({
        hits: SEARCH_HIT_FIXTURES,
        total: 67,
        page: 1,
        lastPage: 4,
        perPage: 20,
        rangeFrom: 1,
        rangeTo: 20,
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await showEveryHit(canvasElement)

    const hits = canvasElement.querySelector<HTMLElement>(
      '[data-slot="search-hits"]',
    )!

    await expect(
      canvas.getByRole('heading', { name: /^これからの放送/ }),
    ).toBeInTheDocument()
    await expect(barWordsIn(canvasElement)).toHaveValue(condition.q)
    await expect(
      canvas.getByRole('heading', { name: /^これからの放送/ }).parentElement,
      'URL のコピーは節の見出しの行にある',
    ).toContainElement(
      canvas.getByRole('button', { name: 'この条件の URL をコピー' }),
    )
    await expect(hits.querySelectorAll('li[data-programme]')).toHaveLength(
      SEARCH_HIT_FIXTURES.length,
    )
    await expect(
      canvas.getByRole('link', { name: SEARCH_HIT_FIXTURES[0].title }),
    ).toHaveAttribute(
      'href',
      `/search/programs/${SEARCH_HIT_FIXTURES[0].id}?${searchQueryOf(condition)}`,
    )
    await expect(
      within(hits).getByRole('region', {
        name: `今日 ${SEARCH_HIT_FIXTURES[0].dayLabel}`,
      }),
    ).toBeVisible()
    await expect(
      within(hits).getByRole('region', {
        name: SEARCH_HIT_FIXTURES[6].dayLabel,
      }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('heading', { name: 'これからの放送 67 件' }),
    ).toBeVisible()
    await expect(
      canvas.queryByText(/件目/),
      '件数は節の見出しだけで言う',
    ).toBeNull()

    const heading = canvas
      .getByRole('heading', { name: 'これからの放送 67 件' })
      .getBoundingClientRect()

    for (const name of ['並び替え', '表示件数']) {
      const choice = canvas
        .getByRole('combobox', { name })
        .getBoundingClientRect()

      await expect(choice.left, `${name}は見出しの行の右`).toBeGreaterThan(
        heading.right,
      )
      await expect(choice.top).toBeLessThan(heading.bottom)
      await expect(choice.bottom).toBeGreaterThan(heading.top)
    }
    await saysNothingItCannotKeep(canvas)
  },
}

export const 予約は1回押すだけ: Story = {
  args: 検索結果.args,
  play: async ({ canvasElement }) => {
    const hits = canvasElement.querySelector<HTMLElement>(
      '[data-slot="search-hits"]',
    )!
    const [, second] = SEARCH_HIT_FIXTURES
    const row = hits.querySelector<HTMLElement>(
      `[data-programme="${second.id}"]`,
    )!
    const pill = within(row).getByRole('button', { name: '予約' })

    await expect(pill).toHaveAttribute('aria-pressed', 'false')
    await expect(pill.getBoundingClientRect().height).toBe(32)
    await expect(pill.getBoundingClientRect().width, '押す前は丸だけ').toBe(32)

    pill.focus()
    await waitFor(() =>
      expect(
        pill.getBoundingClientRect().width,
        '焦点が入ると「○ 予約」に広がる',
      ).toBeGreaterThan(48),
    )

    await userEvent.click(pill)

    await waitFor(() => expect(reservedHere).toEqual([second.id]))
    await waitFor(() =>
      expect(
        within(row).getByRole('button', { name: '予約済み' }),
      ).toHaveAttribute('aria-pressed', 'true'),
    )
    await waitFor(() =>
      Promise.all(
        within(row)
          .getByRole('button', { name: '予約済み' })
          .getAnimations()
          .map((one) => one.finished),
      ),
    )
    await standsOnAGround(within(row).getByRole('button', { name: '予約済み' }))
    await expect(await screen.findByText(/予約しました/)).toHaveTextContent(
      second.title,
    )
  },
}

export const URLをコピーする: Story = {
  args: 検索結果.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      canvas.getByRole('button', { name: 'この条件の URL をコピー' }),
    )

    await expect(
      await screen.findByText(/^コピー(しました|できません)$/),
    ).toBeVisible()
  },
}

export const ページ送り: Story = {
  args: {
    result: {
      condition: { ...condition, page: 3 },
      channels,
      outcome: searched({
        hits: SEARCH_HIT_FIXTURES,
        total: 67,
        page: 3,
        lastPage: 4,
        perPage: 20,
        rangeFrom: 41,
        rangeTo: 60,
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await showEveryHit(canvasElement)
    await expect(
      canvasElement.querySelector('[data-slot="pager"]'),
    ).toHaveTextContent('全 67 件 / 4 ページ中 3 ページ目')
    await expect(
      canvas.getByRole('button', { name: '4 ページ目' }),
    ).toBeVisible()
  },
}

export const 該当なし: Story = {
  args: {
    result: {
      condition: { ...emptyCondition, q: '見つからない語', exclude: '再放送' },
      channels,
      outcome: searched({
        hits: [],
        total: 0,
        page: 1,
        lastPage: 1,
        perPage: 20,
        rangeFrom: 0,
        rangeTo: 0,
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const empty = canvas
      .getByText('条件に合う番組がありません')
      .closest<HTMLElement>('[data-slot="empty-state"]')

    await expect(empty).not.toBeNull()
    await expect(
      within(empty as HTMLElement).getByRole('button', {
        name: '条件を解除',
      }),
    ).toBeVisible()
    await saysNothingItCannotKeep(canvas)
  },
}

export const 条件不備: Story = {
  args: {
    result: {
      condition: { ...emptyCondition, q: 'あ' },
      channels,
      outcome: {
        state: 'refused',
        message:
          'キーワード・除外キーワードは、指定する場合は 2 文字以上にしてください。期間は開始日から終了日へ向かう最長 31 日の範囲で指定できます。',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText(/2 文字以上にしてください/)).toBeVisible()
    await saysNothingItCannotKeep(canvas)
  },
}

export const ジャンルを2つ選ぶ: Story = {
  args: {
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  render: (args) => <Live {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()
    const panel = await openPanel(canvas, 'ジャンル')

    await press(panel, 'ニュース/報道')
    await press(panel, 'ドキュメンタリー/教養')

    await expect(
      within(panel).getByRole('button', { name: 'ニュース/報道' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      within(panel).getByRole('button', { name: 'ドキュメンタリー/教養' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(router.push).not.toHaveBeenCalled()

    await closePanel()

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(
        '/search?genre=news&genre=documentary',
        { scroll: false },
      )
    })
    await expect(router.push).toHaveBeenCalledTimes(1)
    await waitFor(async () => {
      await expect(chipOf(canvas, 'ジャンル')).toHaveTextContent(
        'ジャンルニュース/報道・ドキュメンタリー/教養',
      )
    })
  },
}

export const ジャンルを外す: Story = {
  args: {
    result: {
      condition: { ...emptyCondition, genres: ['news', 'documentary'] },
      channels,
      outcome: { state: 'idle' },
    },
  },
  render: (args) => <Live {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()
    const panel = await openPanel(canvas, 'ジャンル')

    await press(panel, 'ニュース/報道')

    await expect(
      within(panel).getByRole('button', { name: 'ニュース/報道' }),
    ).toHaveAttribute('aria-pressed', 'false')

    await closePanel()

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(
        '/search?genre=documentary',
        { scroll: false },
      )
    })
    await waitFor(async () => {
      await expect(chipOf(canvas, 'ジャンル')).toHaveTextContent(
        'ジャンルドキュメンタリー/教養',
      )
    })
  },
}

export const キーワードを足して検索: Story = {
  args: {
    result: {
      condition: { ...emptyCondition, genres: ['news'] },
      channels,
      outcome: { state: 'idle' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()

    await userEvent.type(words(canvas), '夏 絶景{enter}')

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(
        '/search?q=%E5%A4%8F+%E7%B5%B6%E6%99%AF&genre=news',
        { scroll: false },
      )
    })
  },
}

export const 面の条件は閉じるまで走らず閉じるとまとめて走る: Story = {
  args: {
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  render: (args) => <Live {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()

    const stillNothingAskedFor = async (after: string) => {
      await expect(
        router.push,
        `${after} asked the store for something on its own`,
      ).not.toHaveBeenCalled()
      await expect(
        router.replace,
        `${after} asked the store for something on its own`,
      ).not.toHaveBeenCalled()
    }

    await stillNothingAskedFor('drawing the screen')

    await userEvent.type(words(canvas), ' 夏 絶景 ')
    await stillNothingAskedFor('キーワード')

    const leftOut = await openPanel(canvas, '除外キーワード')

    await userEvent.type(
      within(leftOut).getByRole('textbox', { name: '除外キーワード' }),
      ' 再放送 ',
    )
    await stillNothingAskedFor('除外キーワード')

    await closePanel()

    const period = await openPanel(canvas, '期間')

    fillDate(within(period).getByLabelText('期間の開始日'), FROM)
    fillDate(within(period).getByLabelText('期間の終了日'), TO)

    await expect(router.push).toHaveBeenCalledTimes(1)

    await closePanel()

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(
        '/search?q=%E5%A4%8F+%E7%B5%B6%E6%99%AF&exclude=%E5%86%8D%E6%94%BE%E9%80%81' +
          `&from=${FROM}&to=${TO}`,
        { scroll: false },
      )
    })
    await expect(router.push).toHaveBeenCalledTimes(2)

    await choose('対象範囲', '番組名だけ')

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(
        '/search?q=%E5%A4%8F+%E7%B5%B6%E6%99%AF&exclude=%E5%86%8D%E6%94%BE%E9%80%81' +
          `&fields=title&from=${FROM}&to=${TO}`,
        { scroll: false },
      )
    })

    const unchanged = await openPanel(canvas, '曜日')

    await expect(
      within(unchanged).getAllByRole('button', { pressed: false }),
    ).toHaveLength(7)
    await closePanel()

    await expect(
      router.push,
      '開いて閉じただけで頼み直した',
    ).toHaveBeenCalledTimes(3)
    await expect(router.replace).not.toHaveBeenCalled()
  },
}

export const 欄でEnterを押しても検索が走る: Story = {
  args: {
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()

    await userEvent.type(words(canvas), '夏{enter}')

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(
        '/search?q=%E5%A4%8F',
        {
          scroll: false,
        },
      )
    })

    const leftOut = await openPanel(canvas, '除外キーワード')

    await userEvent.type(
      within(leftOut).getByRole('textbox', { name: '除外キーワード' }),
      '再放送{enter}',
    )

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(
        '/search?q=%E5%A4%8F&exclude=%E5%86%8D%E6%94%BE%E9%80%81',
        { scroll: false },
      )
    })
  },
}

export const 変換を確定するEnterは検索を頼まない: Story = {
  args: {
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()
    const field = words(canvas)

    await userEvent.type(field, '夏')

    const settling = fireEvent.keyDown(field, {
      key: 'Enter',
      isComposing: true,
    })

    await expect(
      settling,
      '変換を確定する Enter が送信に使われるままになっている',
    ).toBe(false)
    await expect(router.push).not.toHaveBeenCalled()

    const asking = fireEvent.keyDown(field, {
      key: 'Enter',
      isComposing: false,
    })

    await expect(asking, '変換していないときの Enter まで取り上げている').toBe(
      true,
    )

    await userEvent.type(field, '{enter}')

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(
        '/search?q=%E5%A4%8F',
        {
          scroll: false,
        },
      )
    })
  },
}

export const 並び替えと表示件数とページ送りはその場で効く: Story = {
  args: 検索結果.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()
    const asked = `/search?q=%E8%A6%B3%E6%B8%AC%E6%89%80&from=${FROM}&to=${TO}`

    await choose('並び替え', '番組名順')

    await waitFor(async () => {
      await expect(router.replace).toHaveBeenLastCalledWith(
        `${asked}&sort=name.asc`,
        { scroll: false },
      )
    })

    await choose('表示件数', '50 件ずつ')

    await waitFor(async () => {
      await expect(router.replace).toHaveBeenLastCalledWith(
        `${asked}&per_page=50`,
        { scroll: false },
      )
    })

    await showEveryHit(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: '2 ページ目' }))

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(`${asked}&page=2`, {
        scroll: false,
      })
    })
  },
}

export const 入力中の語は見せ方を変えても確定しない: Story = {
  args: 検索結果.args,
  render: (args) => <Live {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()

    await userEvent.type(words(canvas), 'の夏')

    await choose('並び替え', '番組名順')

    await waitFor(async () => {
      await expect(router.replace).toHaveBeenLastCalledWith(
        `/search?q=%E8%A6%B3%E6%B8%AC%E6%89%80&from=${FROM}&to=${TO}&sort=name.asc`,
        { scroll: false },
      )
    })

    await waitFor(async () => {
      await expect(
        canvas.getByRole('combobox', { name: '並び替え' }),
      ).toHaveTextContent('番組名順')
    })

    await expect(words(canvas)).toHaveValue('観測所の夏')
    await expect(router.push).not.toHaveBeenCalled()
  },
}

export const 保存できるかは押す前から手元の条件を映す: Story = {
  args: {
    saving: { actions: KEEPING },
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()

    await expect(
      canvas.queryByRole('link', { name: 'この条件でルールを作成' }),
    ).toBeNull()
    await savesInTheSheet(canvas, false)

    await userEvent.type(words(canvas), '夏 絶景')

    await savesInTheSheet(canvas, true)
    await expect(router.push).not.toHaveBeenCalled()
    await expect(router.replace).not.toHaveBeenCalled()
  },
}

export const サブジャンルと曜日を選ぶ: Story = {
  args: {
    result: {
      condition: { ...emptyCondition, genres: ['anime'] },
      channels,
      outcome: { state: 'idle' },
    },
  },
  render: (args) => <Live {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()
    const days = await openPanel(canvas, '曜日')

    await press(days, '水曜')
    await press(days, '月曜')
    await closePanel()

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(
        '/search?genre=anime&day=monday&day=wednesday',
        { scroll: false },
      )
    })
    await waitFor(async () => {
      await expect(chipOf(canvas, '曜日')).toHaveTextContent('曜日月・水')
    })

    const genre = await openPanel(canvas, 'ジャンル')

    await userEvent.click(
      within(genre).getByRole('combobox', { name: 'サブジャンルを追加' }),
    )
    await expect(
      await screen.findByRole('group', { name: 'ドラマ' }),
    ).toBeVisible()
    await expect(
      screen.queryByRole('group', { name: 'アニメ/特撮' }),
    ).toBeNull()
    await userEvent.click(screen.getByRole('option', { name: '海外ドラマ' }))
    await afterTheArrival(document.body)

    await waitFor(async () => {
      await expect(picked('サブジャンル')).toEqual([
        'サブジャンル 海外ドラマ(ドラマ) を外す',
      ])
    })
    await expect(router.push).toHaveBeenCalledTimes(1)

    await closePanel()

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(
        '/search?genre=anime&subgenre=3-1&day=monday&day=wednesday',
        { scroll: false },
      )
    })
    await waitFor(async () => {
      await expect(chipOf(canvas, 'ジャンル')).toHaveTextContent(
        'ジャンルアニメ/特撮・海外ドラマ(ドラマ)',
      )
    })
  },
}

export const 曜日を全選択して解除する: Story = {
  args: {
    result: {
      condition: { ...emptyCondition, days: ['saturday', 'sunday'] },
      channels,
      outcome: { state: 'idle' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const days = await openPanel(canvas, '曜日')
    const pressed = () =>
      within(days)
        .queryAllByRole('button', { pressed: true })
        .map((one) => one.textContent)

    await expect(pressed()).toEqual(['土曜', '日曜'])

    await press(days, '曜日を全選択')

    await expect(pressed()).toHaveLength(7)
    await expect(
      within(days).getByRole('button', { name: '曜日を全選択' }),
    ).toBeDisabled()
    await expect(chipOf(canvas, '曜日')).toHaveTextContent('曜日すべて')

    await press(days, '曜日の選択を解除')

    await expect(pressed()).toEqual([])
    await expect(
      within(days).getByRole('button', { name: '曜日の選択を解除' }),
    ).toBeDisabled()
    await expect(
      within(days).getByRole('button', { name: '曜日を全選択' }),
    ).toBeEnabled()
  },
}

export const サブジャンルや曜日だけでもルールを作れる: Story = {
  args: {
    saving: { actions: KEEPING },
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const days = await openPanel(canvas, '曜日')

    await press(days, '金曜')
    await closePanel()
    await savesInTheSheet(canvas, true)

    await press(await openPanel(canvas, '曜日'), '金曜')
    await closePanel()
    await savesInTheSheet(canvas, false)

    const genre = await openPanel(canvas, 'ジャンル')

    await choose('サブジャンルを追加', '国内アニメ')

    await expect(
      within(genre).getByRole('button', {
        name: 'サブジャンル 国内アニメ(アニメ/特撮) を外す',
      }),
    ).toBeVisible()
    await closePanel()
    await savesInTheSheet(canvas, true)
  },
}

export const 曜日を7つとも選ぶと条件に数えない: Story = {
  args: {
    saving: { actions: KEEPING },
    result: {
      condition: {
        ...emptyCondition,
        days: [
          'monday',
          'tuesday',
          'wednesday',
          'thursday',
          'friday',
          'saturday',
        ],
      },
      channels,
      outcome: { state: 'idle' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(chipOf(canvas, '曜日')).toHaveTextContent(
      '曜日月・火・水・木・金・土',
    )
    await savesInTheSheet(canvas, true)

    const days = await openPanel(canvas, '曜日')

    await press(days, '日曜')

    await expect(chipOf(canvas, '曜日')).toHaveTextContent('曜日すべて')
    await closePanel()
    await savesInTheSheet(canvas, false)
  },
}

export const 開いた住所の条件が欄に入っている: Story = {
  args: 条件をすべて指定.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(words(canvas)).toHaveValue('夏 絶景')
    await expect(chipOf(canvas, '除外キーワード')).toHaveTextContent('再放送')
    await expect(
      canvas.getByRole('combobox', { name: '対象範囲' }),
    ).toHaveTextContent('番組名だけ')
    await expect(
      canvas.getByRole('combobox', { name: '種別' }),
    ).toHaveTextContent('地上波')
    await expect(chipOf(canvas, 'ジャンル')).toHaveTextContent(
      'ドキュメンタリー/教養・映画・国内アニメ(アニメ/特撮)',
    )
    await expect(chipOf(canvas, 'チャンネル')).toHaveTextContent(
      [0, 1, 2].map((nth) => SEARCH_CHANNEL_FIXTURES[nth].name).join('・'),
    )
    await expect(chipOf(canvas, '曜日')).toHaveTextContent('土・日')

    const genre = await openPanel(canvas, 'ジャンル')

    await expect(
      within(genre).getByRole('button', { name: '映画' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(picked('サブジャンル')).toEqual([
      'サブジャンル 国内アニメ(アニメ/特撮) を外す',
    ])

    await closePanel()

    const period = await openPanel(canvas, '期間')

    await expect(within(period).getByLabelText('期間の開始日')).toHaveValue(
      FROM,
    )
    await expect(within(period).getByLabelText('期間の終了日')).toHaveValue(TO)
    await closePanel()
    await expect(getRouter().push).not.toHaveBeenCalled()
  },
}

export const 戻ると前の条件が欄に戻る: Story = {
  args: {
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  render: (args) => <Visited {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.type(words(canvas), '夏 絶景{enter}')

    await waitFor(async () => {
      await expect(
        canvas.getByRole('button', { name: 'ブラウザの戻る' }),
      ).toBeEnabled()
    })

    await userEvent.click(
      canvas.getByRole('button', { name: 'ブラウザの戻る' }),
    )

    await waitFor(async () => {
      await expect(words(canvas)).toHaveValue('')
    })
    await expect(canvas.getByText('まだ検索結果がありません')).toBeVisible()

    await userEvent.click(
      canvas.getByRole('button', { name: 'ブラウザの進む' }),
    )

    await waitFor(async () => {
      await expect(words(canvas)).toHaveValue('夏 絶景')
    })
  },
}

export const 住所が空でも条件を消すと欄が空になる: Story = {
  args: {
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.type(words(canvas), '夏 絶景')

    const panel = await openPanel(canvas, 'ジャンル')

    await press(panel, '映画')
    await userEvent.keyboard('{Escape}')

    await userEvent.click(canvas.getByRole('button', { name: '条件を解除' }))

    await waitFor(async () => {
      await expect(words(canvas)).toHaveValue('')
    })
    await expect(chipOf(canvas, 'ジャンル')).toHaveTextContent('ジャンルすべて')
  },
}

export const 頼み直すと最初のページから: Story = {
  args: {
    result: {
      condition: { ...condition, page: 3 },
      channels,
      outcome: searched({
        hits: SEARCH_HIT_FIXTURES,
        total: 67,
        page: 3,
        lastPage: 4,
        perPage: 20,
        rangeFrom: 41,
        rangeTo: 60,
      }),
    },
  },
  render: (args) => <Live {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()
    const asked = `/search?q=%E8%A6%B3%E6%B8%AC%E6%89%80&from=${FROM}&to=${TO}`
    const asking =
      '/search?q=%E8%A6%B3%E6%B8%AC%E6%89%80%E3%81%AE%E5%A4%8F' +
      `&from=${FROM}&to=${TO}`

    const walkOut = async (to: string): Promise<void> => {
      await showEveryHit(canvasElement)
      await userEvent.click(
        await canvas.findByRole('button', { name: '4 ページ目' }),
      )
      await waitFor(async () => {
        await expect(router.push).toHaveBeenLastCalledWith(to, {
          scroll: false,
        })
      })
    }

    await choose('並び替え', '番組名順')

    await waitFor(async () => {
      await expect(router.replace).toHaveBeenLastCalledWith(
        `${asked}&sort=name.asc`,
        { scroll: false },
      )
    })

    await walkOut(`${asked}&sort=name.asc&page=4`)

    await choose('表示件数', '50 件ずつ')

    await waitFor(async () => {
      await expect(router.replace).toHaveBeenLastCalledWith(
        `${asked}&sort=name.asc&per_page=50`,
        { scroll: false },
      )
    })

    await walkOut(`${asked}&sort=name.asc&per_page=50&page=4`)

    await userEvent.type(words(canvas), 'の夏{enter}')

    await waitFor(async () => {
      await expect(router.push).toHaveBeenLastCalledWith(
        `${asking}&sort=name.asc&per_page=50`,
        { scroll: false },
      )
    })
  },
}

export const 種別を戻すとチャンネルも戻る: Story = {
  args: {
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await choose('種別', 'BS')

    const none = await openPanel(canvas, 'チャンネル')

    await expect(within(none).queryAllByRole('button')).toHaveLength(0)
    await closePanel()

    await choose('種別', 'すべて')

    const every = await openPanel(canvas, 'チャンネル')

    await press(every, '中央テレビ1')

    await expect(
      within(every).getByRole('button', { name: '中央テレビ1' }),
    ).toHaveAttribute('aria-pressed', 'true')
  },
}

export const 条件を消すと入力欄も空になる: Story = {
  args: {
    result: {
      condition: { ...emptyCondition, genres: ['news'] },
      channels,
      outcome: searched({
        hits: SEARCH_HIT_FIXTURES.slice(0, 4),
        total: 4,
        page: 1,
        lastPage: 1,
        perPage: 20,
        rangeFrom: 1,
        rangeTo: 4,
      }),
    },
  },
  render: (args) => <Live {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()

    await userEvent.type(words(canvas), '夏 絶景')
    await userEvent.click(canvas.getByRole('button', { name: '条件を解除' }))

    await waitFor(async () => {
      await expect(words(canvas)).toHaveValue('')
    })

    await expect(chipOf(canvas, 'ジャンル')).toHaveTextContent('ジャンルすべて')
    await expect(router.replace).toHaveBeenLastCalledWith('/search', {
      scroll: false,
    })
    await expect(canvas.getByText('まだ検索結果がありません')).toBeVisible()
    await expect(canvas.queryByText('検索結果')).toBeNull()
  },
}

export const 探す場所だけでは条件に数えない: Story = {
  args: {
    saving: { actions: KEEPING },
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  render: (args) => <Live {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await choose('対象範囲', '番組名だけ')

    await waitFor(async () => {
      await expect(
        canvas.getByRole('button', { name: '条件を解除' }),
      ).toBeVisible()
    })
    await standsOnAGround(canvas.getByRole('button', { name: '条件を解除' }))

    await savesInTheSheet(canvas, false)
    await expect(canvas.getByText('まだ検索結果がありません')).toBeVisible()
  },
}

export const チャンネルは上限で足せなくなる: Story = {
  args: {
    result: {
      condition: {
        ...emptyCondition,
        channels: manyChannels
          .slice(0, SEARCH_MOST_CHANNELS)
          .map((channel) => channel.id),
      },
      channels: manyChannels,
      outcome: { state: 'idle' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const panel = await openPanel(canvas, 'チャンネル')

    await expect(within(panel).getByText(/局まで指定できます/)).toBeVisible()
    await expect(
      within(panel)
        .getAllByRole('button')
        .filter((one) => one.getAttribute('aria-pressed') === 'true'),
    ).toHaveLength(SEARCH_MOST_CHANNELS)
    await expect(
      within(panel)
        .getAllByRole('button')
        .filter((one) => one.hasAttribute('disabled')),
    ).toHaveLength(4)
  },
}

const aPageOfFifty: SearchResult = {
  condition: { ...condition, perPage: 50 },
  channels,
  outcome: searched({
    hits: MORE_HITS_THAN_FIT,
    total: 67,
    page: 1,
    lastPage: 2,
    perPage: 50,
    rangeFrom: 1,
    rangeTo: 50,
  }),
}

async function hitsStayInTheWindow(canvasElement: HTMLElement): Promise<void> {
  await showEveryHit(canvasElement)

  const hits = canvasElement.querySelector<HTMLElement>(
    '[data-slot="search-hits"]',
  )!

  await expect(hits.querySelectorAll('li[data-programme]')).toHaveLength(
    MORE_HITS_THAN_FIT.length,
  )
  await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
    window.innerWidth,
  )

  const pills = hits.querySelectorAll<HTMLElement>('[data-slot="booking-pill"]')

  await expect(pills.length).toBeGreaterThan(0)

  for (const pill of pills) {
    await expect(pill.getBoundingClientRect().right).toBeLessThanOrEqual(
      window.innerWidth,
    )
  }
}

export const 収まらないほどの検索結果: Story = {
  args: { result: aPageOfFifty },
  play: async ({ canvasElement }) => {
    await hitsStayInTheWindow(canvasElement)
  },
}

export const 狭い幅で収まらないほどの検索結果: Story = {
  args: { result: aPageOfFifty },
  parameters: { screen: { width: 768, height: 1024 } },
  play: async ({ canvasElement }) => {
    await hitsStayInTheWindow(canvasElement)

    const [first] = MORE_HITS_THAN_FIT
    const row = canvasElement.querySelector<HTMLElement>(
      `[data-slot="search-hits"] [data-programme="${first.id}"]`,
    )!

    await expect(row).toHaveTextContent(first.channelName)
  },
}

export const 電話の幅では結果を番組表の行に組む: Story = {
  args: 検索結果.args,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    const hits = await waitFor(() => {
      const found = canvasElement.querySelector<HTMLElement>(
        '[data-slot="phone-search-hits"]',
      )

      expect(found).not.toBeNull()

      return found!
    })

    await expect(
      canvasElement.querySelector('[data-slot="search-hits"]'),
    ).not.toBeVisible()

    const [first] = SEARCH_HIT_FIXTURES
    const row = hits.querySelector<HTMLElement>(
      `[data-programme="${first.id}"]`,
    )!

    await expect(row).toHaveTextContent(first.title)
    await expect(row).toHaveTextContent(first.channelName)
    await expect(row).toHaveTextContent(first.startLabel)
  },
}

export const 幅600pxからは結果を行で並べる: Story = {
  name: '幅600pxからは結果を行で並べる',
  args: 検索結果.args,
  parameters: { screen: FROM_600 },
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('[data-slot="search-hits"]'),
    ).toBeVisible()
    await expect(
      canvasElement.querySelector('[data-slot="phone-search-hits"]'),
    ).toBeNull()
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      window.innerWidth,
    )
  },
}

const UPRIGHT = { width: 390, height: 844 }

const searchedOnAPhone: SearchResult = {
  condition,
  channels,
  outcome: searched({
    hits: SEARCH_HIT_FIXTURES,
    total: SEARCH_HIT_FIXTURES.length,
    page: 1,
    lastPage: 1,
    perPage: 20,
    rangeFrom: 1,
    rangeTo: SEARCH_HIT_FIXTURES.length,
  }),
}

export const 電話ではページ送りの番号が一行に並ぶ: Story = {
  args: {
    result: {
      condition: { ...condition, page: 14 },
      channels,
      outcome: searched({
        hits: SEARCH_HIT_FIXTURES,
        total: 544,
        page: 14,
        lastPage: 28,
        perPage: 20,
        rangeFrom: 261,
        rangeTo: 280,
      }),
    },
  },
  parameters: { screen: UPRIGHT },
  play: async ({ canvasElement }) => {
    const pager = canvasElement.querySelector<HTMLElement>(
      '[data-slot="pager"]',
    )!
    const count = pager.querySelector<HTMLElement>('[data-slot="pager-count"]')!
    const steps = [
      ...pager.querySelectorAll<HTMLElement>('button, [data-slot="pager-gap"]'),
    ].filter((step) => step.getClientRects().length > 0)
    const tops = new Set(
      steps.map((step) => {
        const box = step.getBoundingClientRect()

        return Math.round(box.top + box.height / 2)
      }),
    )

    await expect(count).toHaveTextContent('全 544 件 / 28 ページ中 14 ページ目')
    await expect(tops.size, '番号の並びが 1 行にある').toBe(1)
    await expect(
      count.getBoundingClientRect().bottom,
      '件数の文は番号の並びの上の行にある',
    ).toBeLessThanOrEqual(steps[0].getBoundingClientRect().top)
    await expect(
      steps.at(-1)!.getBoundingClientRect().right,
    ).toBeLessThanOrEqual(pager.getBoundingClientRect().right)
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      window.innerWidth,
    )
  },
}

export const 電話では上の帯が検索の欄で結果を番組表の行で並べる: Story = {
  args: { result: searchedOnAPhone },
  parameters: { screen: UPRIGHT },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const bar = within(
      canvasElement.querySelector<HTMLElement>('[data-slot="top-bar"]')!,
    )
    const field = bar.getByRole('searchbox', { name: 'キーワード' })

    await expect(field).toHaveValue('観測所')
    await expect(bar.getByRole('link', { name: '番組表へ' })).toHaveAttribute(
      'href',
      '/guide',
    )

    const conditions = canvas.getByRole('list', { name: '検索条件' })

    await expect(conditions.getBoundingClientRect().right).toBeLessThanOrEqual(
      window.innerWidth,
    )

    const hits = canvasElement.querySelector<HTMLElement>(
      '[data-slot="phone-search-hits"]',
    )!

    await expect(hits).toBeVisible()
    await expect(hits.querySelector('mark')).toHaveTextContent('観測所')
    await expect(hits.getBoundingClientRect().width).toBe(window.innerWidth)
    await expect(
      [
        ...canvasElement.querySelectorAll('[data-section="broadcasts"] *'),
      ].filter(
        (one) =>
          one.checkVisibility() &&
          [...one.childNodes].some(
            (node) =>
              node.nodeType === Node.TEXT_NODE &&
              /件$/.test(node.textContent?.trim() ?? ''),
          ),
      ),
      '件数は節の見出しで 1 回だけ',
    ).toHaveLength(1)

    const circle = hits.querySelector<HTMLElement>(
      '[data-slot="booking-pill"][data-mark="none"]',
    )!

    await expect(circle).toHaveAccessibleName('予約')
    await expect(circle.getBoundingClientRect().width).toBe(32)

    await userEvent.click(circle)
    await waitFor(() => expect(reservedHere).toHaveLength(1))

    const genre = within(conditions).getByRole('button', {
      name: /^ジャンル /,
    })

    await expect(genre.offsetHeight).toBeGreaterThanOrEqual(40)
    await userEvent.click(genre)
    await expect(genre).toHaveAttribute('aria-expanded', 'true')

    const panel = await screen.findByRole('dialog', { name: 'ジャンル' })

    await expect(panel.getBoundingClientRect().right).toBeLessThanOrEqual(
      window.innerWidth,
    )
    await expect(
      within(panel).getByRole('combobox', { name: 'サブジャンルを追加' }),
    ).toBeVisible()
  },
}

export const 横向きの電話は結果と詳細を左右に置き条件の札を上の帯に並べる: Story =
  {
    args: 検索結果.args,
    parameters: { screen: { width: 844, height: 390 }, coarse: true },
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement)
      const bar = canvasElement.querySelector<HTMLElement>(
        '[data-slot="top-bar"]',
      )!

      await expect(
        within(bar).getByRole('searchbox', { name: 'キーワード' }),
      ).toBeVisible()
      await expect(
        within(bar).getByRole('list', { name: '検索条件' }),
      ).toBeVisible()

      const beside = await canvas.findByRole('region', { name: '番組の詳細' })
      const list =
        canvasElement.querySelector<HTMLElement>('[data-pane="list"]')!
      const rows = list.querySelectorAll<HTMLElement>('li[data-programme]')

      await expect(rows[0]).toHaveAttribute('data-chosen')
      await expect(
        within(beside).getAllByRole('heading', { level: 2 })[0],
      ).toHaveTextContent(SEARCH_HIT_FIXTURES[0].title)

      await userEvent.click(within(rows[1]).getAllByRole('button')[0])
      await waitFor(() => expect(rows[1]).toHaveAttribute('data-chosen'))
      await expect(
        within(beside).getAllByRole('heading', { level: 2 })[0],
      ).toHaveTextContent(SEARCH_HIT_FIXTURES[1].title)
      await expect(
        canvasElement.querySelector('[data-slot="search-hits"]'),
      ).not.toBeVisible()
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

const CINEMA_AHEAD: SearchHit = { ...SEARCH_HIT_FIXTURES[1], ahead: true }

const AQUARIUM_TOLD: SearchHit = {
  ...SEARCH_HIT_FIXTURES[2],
  ahead: true,
  watch: { id: 'watch-told', leadMinutes: 10 },
}

const STARTED: SearchHit = {
  ...SEARCH_HIT_FIXTURES[1],
  id: '131-1310-40011',
  title: '夕方の灯台だより',
  startLabel: '17:00',
  endLabel: '17:30',
}

async function besideTheRow(
  canvasElement: HTMLElement,
  at: number,
): Promise<HTMLElement> {
  const beside = await within(canvasElement).findByRole('region', {
    name: '番組の詳細',
  })
  const rows = canvasElement.querySelectorAll<HTMLElement>(
    '[data-pane="list"] li[data-programme]',
  )

  await userEvent.click(within(rows[at]).getAllByRole('button')[0])
  await waitFor(() => expect(rows[at]).toHaveAttribute('data-chosen'))

  return beside
}

export const 横向きの電話の詳細でも録画予約の隣で視聴予約する: Story = {
  args: {
    result: {
      condition,
      channels,
      outcome: searched({
        hits: [STARTED, CINEMA_AHEAD, AQUARIUM_TOLD],
        total: 3,
        page: 1,
        lastPage: 1,
        perPage: 20,
        rangeFrom: 1,
        rangeTo: 3,
      }),
    },
    noticing: NOTICING,
  },
  parameters: { screen: { width: 844, height: 390 }, coarse: true },
  beforeEach: () => {
    watchIt.mockClear()
    unwatchIt.mockClear()
  },
  play: async ({ canvasElement }) => {
    const first = within(await besideTheRow(canvasElement, 1))
    const reserve = first.getByRole('button', { name: '録画予約' })
    const ask = first.getByRole('button', { name: NOTIFY_START })

    await expect(Math.round(ask.getBoundingClientRect().top)).toBe(
      Math.round(reserve.getBoundingClientRect().top),
    )
    await expect(ask.getBoundingClientRect().left).toBeGreaterThan(
      reserve.getBoundingClientRect().right,
    )
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBe(
      844,
    )
    await userEvent.click(ask)

    const form = within(
      await screen.findByRole('dialog', { name: NOTIFY_START }),
    )

    await userEvent.click(form.getByRole('button', { name: '視聴予約する' }))
    await waitFor(() =>
      expect(watchIt).toHaveBeenCalledWith(CINEMA_AHEAD.id, {
        leadMinutes: 3,
        destinations: ['dest-slack', 'dest-ipad'],
      }),
    )
    await expect(
      await screen.findByText('開始の 3 分前に通知します'),
    ).toBeVisible()

    const told = within(await besideTheRow(canvasElement, 2))

    await expect(told.getByText('開始 10 分前に通知')).toBeVisible()
    await expect(told.queryByRole('button', { name: NOTIFY_START })).toBeNull()
    await userEvent.click(told.getByRole('button', { name: STOP_NOTIFYING }))
    await waitFor(() => expect(unwatchIt).toHaveBeenCalledWith('watch-told'))

    const started = within(await besideTheRow(canvasElement, 0))

    await expect(
      started.getByRole('button', { name: '録画予約' }),
    ).toBeVisible()
    await expect(
      started.queryByRole('button', { name: NOTIFY_START }),
    ).toBeNull()
  },
}

const WIDE = { width: 1280, height: 900 }

function takeOf(
  hit: SearchHit,
  alreadyReserved: boolean,
  verdict?: 'secured' | 'contended',
  excludedAsShadow = false,
): RulePreview['takes'][number] {
  return {
    id: hit.id,
    whenLabel: `${hit.dayLabel} ${hit.startLabel}`,
    channelName: hit.channelName,
    channelNo: hit.channelNo,
    title: hit.title,
    alreadyReserved,
    verdict,
    excludedAsShadow,
  }
}

const RULE_PREVIEW: RulePreview = {
  takes: [
    takeOf(SEARCH_HIT_FIXTURES[0], true),
    takeOf(SEARCH_HIT_FIXTURES[1], false, 'secured'),
    takeOf(SEARCH_HIT_FIXTURES[2], false, 'contended'),
    takeOf(SEARCH_HIT_FIXTURES[3], false, undefined, true),
    takeOf(SEARCH_HIT_FIXTURES[4], false, 'secured'),
  ],
  matched: 12,
  making: 3,
  alreadyReserved: 1,
  contended: 1,
  excluded: { shadows: 1, moved: 0 },
}

const VERDICT_SAID: [string, string | undefined][] = [
  [SEARCH_HIT_FIXTURES[0].id, undefined],
  [SEARCH_HIT_FIXTURES[1].id, HIT_VERDICT_WORDS.take],
  [SEARCH_HIT_FIXTURES[2].id, HIT_VERDICT_WORDS.contended],
  [SEARCH_HIT_FIXTURES[3].id, HIT_VERDICT_WORDS.shadow],
  [SEARCH_HIT_FIXTURES[4].id, HIT_VERDICT_WORDS.take],
  [SEARCH_HIT_FIXTURES[5].id, undefined],
]

const SEARCHED: SearchResult = {
  condition,
  channels,
  outcome: searched({
    hits: SEARCH_HIT_FIXTURES,
    total: 67,
    page: 1,
    lastPage: 4,
    perPage: 20,
    rangeFrom: 1,
    rangeTo: 20,
  }),
}

function columnOf(canvasElement: HTMLElement): HTMLElement {
  return canvasElement.querySelector<HTMLElement>(
    '[data-slot="search-column"]',
  )!
}

const WEIGHING: SearchWeighing = { asked: searchTermsQueryOf(condition) }

async function readsThePreview(): Promise<SearchPreviewRead> {
  return { state: 'ok', preview: RULE_PREVIEW }
}

async function weighed(canvasElement: HTMLElement): Promise<void> {
  await waitFor(() =>
    expect(
      canvasElement.querySelector('[data-hit-verdict="waiting"]'),
      '試算がまだ届いていない',
    ).toBeNull(),
  )
}

async function saysTheVerdicts(canvasElement: HTMLElement): Promise<void> {
  await showEveryHit(canvasElement)
  await weighed(canvasElement)

  const rows = canvasElement.querySelector<HTMLElement>(
    '[data-slot="search-hits"], [data-slot="phone-search-hits"]',
  )!

  for (const [id, said] of VERDICT_SAID) {
    const row = rows.querySelector<HTMLElement>(`li[data-programme="${id}"]`)!
    const verdict = row.querySelector<HTMLElement>('[data-hit-verdict]')

    if (said === undefined) {
      await expect(verdict, `${id} にルールの判定が出ている`).toBeNull()
      continue
    }

    await expect(verdict).toBeVisible()
    await expect(verdict).toHaveTextContent(said)
  }
}

export const 新しく作る: Story = {
  args: {
    result: SEARCHED,
    saving: { actions: KEEPING, weighing: WEIGHING },
  },
  parameters: { screen: WIDE },
  render: ({ result, saving, onReserve, onCancel, onRestore, onStop }) => (
    <Live
      result={result}
      saving={saving}
      reserving={{ onReserve, onCancel, onRestore, onStop }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()
    const column = columnOf(canvasElement)
    const hits = canvasElement.querySelector<HTMLElement>(
      '[data-slot="search-hits"]',
    )!

    await expect(column).toBeVisible()
    await expect(
      column.getBoundingClientRect().right,
      '条件の列と結果が左右に並んでいない',
    ).toBeLessThanOrEqual(hits.getBoundingClientRect().left)
    await expect(getComputedStyle(column).overflowY).toBe('auto')
    await expect(getComputedStyle(column).position).toBe('sticky')
    await expect(
      canvas.queryByRole('searchbox', { name: 'キーワード' }),
    ).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: /^ジャンル / }),
    ).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: 'ルールとして保存' }),
    ).toBeNull()
    await expect(
      within(column).getByRole('heading', { name: 'ルールとして保存' }),
    ).toBeVisible()
    await saysTheVerdicts(canvasElement)

    const keyword = within(column).getByLabelText('キーワード')

    await expect(keyword).toHaveValue('観測所')

    await userEvent.clear(keyword)
    await userEvent.type(keyword, '星')

    await expect(router.replace).not.toHaveBeenCalled()
    await waitFor(
      async () => {
        await expect(router.replace).toHaveBeenLastCalledWith(
          expect.stringContaining('q=%E6%98%9F'),
          { scroll: false },
        )
      },
      { timeout: 3000 },
    )
    await expect(keyword, '結果が変わって条件の欄が作り直された').toHaveFocus()
    await expect(keyword).toHaveValue('星')

    await userEvent.type(within(column).getByLabelText(/ルール名/), '星を録る')
    await userEvent.click(
      await within(column).findByRole('button', {
        name: '12 件を録るルールを保存',
      }),
    )

    const asking = await screen.findByRole('dialog', {
      name: 'このルールを保存します',
    })

    await userEvent.click(
      await within(asking).findByRole('button', { name: '保存する' }),
    )

    await waitFor(async () => {
      await expect(savedHere).toHaveLength(1)
    })
    await expect(savedHere[0].id).toBeUndefined()
    await expect(savedHere[0].draft.name).toBe('星を録る')
    await expect(savedHere[0].draft.terms.q).toBe('星')
    await expect(savedHere[0].draft.enabled).toBe(true)
    await expect(weighedHere.map((draft) => draft.terms.q)).toEqual(['星'])
  },
}

const EDITED = RULE_FIXTURES[0]

export const ルールを直す: Story = {
  args: {
    result: {
      ...SEARCHED,
      condition: {
        ...emptyCondition,
        q: EDITED.terms.q,
        exclude: EDITED.terms.exclude,
        genres: EDITED.terms.genres,
      },
    },
    saving: {
      actions: KEEPING,
      rule: EDITED,
      weighing: WEIGHING,
    },
  },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    const column = within(columnOf(canvasElement))

    await expect(
      column.getByRole('heading', { name: `編集中: ${EDITED.name}` }),
    ).toBeVisible()
    await expect(column.getByLabelText('キーワード')).toHaveValue(
      EDITED.terms.q,
    )
    await expect(column.getByLabelText(/ルール名/)).toHaveValue(EDITED.name)
    await expect(column.getByRole('switch', { name: '有効' })).toBeChecked()
    await expect(
      column.queryByRole('button', { name: /件を録るルールを保存$/ }),
    ).toBeNull()
    await expect(
      column.queryByRole('heading', { name: 'ルールとして保存' }),
    ).toBeNull()
    await saysTheVerdicts(canvasElement)

    await userEvent.click(column.getByRole('switch', { name: '有効' }))
    await userEvent.click(column.getByRole('button', { name: '更新' }))

    const asking = await screen.findByRole('dialog', {
      name: 'このルールを保存します',
    })

    await userEvent.click(
      await within(asking).findByRole('button', { name: '保存する' }),
    )

    await waitFor(async () => {
      await expect(savedHere).toHaveLength(1)
    })
    await expect(savedHere[0].id).toBe(EDITED.id)
    await expect(savedHere[0].draft.enabled).toBe(false)

    await userEvent.click(column.getByRole('button', { name: '削除' }))

    const leaving = await screen.findByRole('alertdialog', {
      name: 'このルールを削除します',
    })

    await expect(leaving).toBeVisible()
    await userEvent.click(
      within(leaving).getByRole('button', { name: 'キャンセル' }),
    )
    await waitFor(async () => {
      await expect(screen.queryByRole('alertdialog')).toBeNull()
    })
    await expect(retiredHere).toEqual([])
  },
}

function standsInside(inner: Element, outer: Element): boolean {
  const box = inner.getBoundingClientRect()
  const frame = outer.getBoundingClientRect()

  return box.top >= frame.top - 0.5 && box.bottom <= frame.bottom + 0.5
}

export const 左の列の欄を離れると待たずに検索する: Story = {
  args: {
    result: { ...SEARCHED, channels },
    saving: { actions: KEEPING, weighing: WEIGHING },
  },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const column = within(columnOf(canvasElement))
    const router = getRouter()
    const keyword = column.getByLabelText('キーワード')

    await userEvent.clear(keyword)
    await userEvent.type(keyword, 'ドラマ')
    await expect(router.replace).not.toHaveBeenCalled()

    await userEvent.tab()

    await expect(
      router.replace,
      '欄を離れたら打ち終わりを待たずに頼む',
    ).toHaveBeenCalledTimes(1)
    await expect(router.replace).toHaveBeenLastCalledWith(
      expect.stringContaining('q=%E3%83%89%E3%83%A9%E3%83%9E'),
      { scroll: false },
    )
  },
}

export const 検索中は見出しの横に印を出し結果を薄くする: Story = {
  args: { result: { ...SEARCHED, channels } },
  parameters: { screen: WIDE },
  render: () => (
    <SearchSection name="broadcasts" title="これからの放送" count={3} waiting>
      {() => <p>結果の行</p>}
    </SearchSection>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const status = canvas.getByRole('status')

    await expect(status).toHaveTextContent('検索中')
    await expect(
      status.querySelector('[data-slot="spinner"]'),
      '回る印を添える',
    ).not.toBeNull()
    await expect(paintOf(status, 'color')).toBe(paintOfToken('--acc-text'))

    const heading = canvas.getByRole('heading', { name: /これからの放送/ })

    await expect(
      Math.abs(middleOf(status) - middleOf(heading)),
      '見出しと同じ行',
    ).toBeLessThan(6)
    await expect(
      Number(
        getComputedStyle(
          canvasElement.querySelector('[data-slot="search-section-body"]')!,
        ).opacity,
      ),
      '待つあいだの結果ははっきり薄い',
    ).toBeLessThanOrEqual(0.4)
  },
}

export const 左の列は主の操作を下に貼り付け選んだものを緑で示す: Story = {
  args: {
    result: { ...SEARCHED, condition: everyCondition, channels },
    saving: { actions: KEEPING, weighing: WEIGHING },
  },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const scroller = columnOf(canvasElement)
    const column = within(scroller)
    const save = column.getByRole('button', {
      name: /件を録るルールを保存$/,
    })

    await expect(
      scroller.scrollHeight,
      '左の列が窓より高くないと、貼り付けを確かめられない',
    ).toBeGreaterThan(scroller.clientHeight)

    scroller.scrollTop = 0
    await expect(
      standsInside(save, scroller),
      '左の列を下まで送らないと保存のボタンが見えない',
    ).toBe(true)

    scroller.scrollTop = scroller.scrollHeight
    await expect(standsInside(save, scroller)).toBe(true)
    scroller.scrollTop = 0

    await expect(paintOf(save, 'backgroundColor')).toBe(
      paintOfToken('--accent-fill'),
    )

    const from = column.getByLabelText('期間の開始日')
    const to = column.getByLabelText('期間の終了日')

    await expect(
      Math.abs(
        from.getBoundingClientRect().top - to.getBoundingClientRect().top,
      ),
      '期間の 2 つの日付が 1 行に並ばない',
    ).toBeLessThan(1)
    await expect(from.getBoundingClientRect().right).toBeLessThan(
      to.getBoundingClientRect().left,
    )
    await expect(to.getBoundingClientRect().right).toBeLessThanOrEqual(
      scroller.getBoundingClientRect().right,
    )

    const picked = [
      column.getByRole('button', {
        name: 'ジャンル ドキュメンタリー/教養 を外す',
      }),
      column.getByRole('button', {
        name: `チャンネル ${SEARCH_CHANNEL_FIXTURES[0].name} を外す`,
      }),
    ].map((remove) => remove.parentElement!)
    const day = column.getByRole('button', { name: '土曜' })

    await expect(day).toHaveAttribute('aria-pressed', 'true')

    for (const chosen of [...picked, day]) {
      await expect(paintOf(chosen, 'backgroundColor')).toBe(
        paintOfToken('--accent-tint'),
      )
    }

    const open = canvasElement.querySelector<HTMLElement>(
      '[data-slot="booking-pill"][data-mark="none"]',
    )!

    await expect(
      paintOf(open.querySelector('i')!, 'borderTopColor'),
      'まだ予約していない ○ は操作の緑の輪',
    ).toBe(paintOfToken('--accent'))
    await expect(paintOf(open.querySelector('i')!, 'backgroundColor')).toBe(
      'rgba(0, 0, 0, 0)',
    )

    const everyDay = column.getByRole('button', { name: '曜日を全選択' })

    for (const operation of [
      column.getByRole('combobox', { name: 'ジャンルを追加' }),
      everyDay,
      column.getByRole('button', { name: '1 増やす' }),
    ]) {
      await expect(
        paintOf(operation, 'color'),
        '追加・全選択・増やす減らすは操作の緑の字',
      ).toBe(paintOfToken('--acc-text'))
      await expect(paintOf(operation, 'backgroundColor')).toBe(
        'rgba(0, 0, 0, 0)',
      )
    }

    const daysLabel = column.getByText('曜日', { selector: 'label, span, p' })

    await expect(
      Math.abs(middleOf(everyDay) - middleOf(daysLabel)),
      '全選択は曜日の見出しの行に置く',
    ).toBeLessThan(2)

    const keeping = scroller.querySelector<HTMLElement>(
      '[data-slot="rule-keeping-fields"]',
    )!

    await expect(
      within(keeping).queryByText('必須'),
      '値の入っている数字の欄に必須の札を付けない',
    ).toBeNull()

    const rows = [
      '優先度',
      '前マージン(秒)',
      '後マージン(秒)',
      '自動エンコード',
      '有効',
    ].map((name) => within(keeping).getByText(name).getBoundingClientRect())
    const controls = [
      within(keeping).getByRole('textbox', { name: '優先度' }),
      within(keeping).getByRole('textbox', { name: '前マージン(秒)' }),
      within(keeping).getByRole('textbox', { name: '後マージン(秒)' }),
      within(keeping).getByRole('switch', { name: '自動エンコード' }),
      within(keeping).getByRole('switch', { name: '有効' }),
    ].map((one) => one.getBoundingClientRect())

    for (const [at, label] of rows.entries()) {
      await expect(label.left, '名前は左の端に揃える').toBeCloseTo(
        rows[0].left,
        0,
      )
      await expect(label.right, '名前の右に操作を置く').toBeLessThan(
        controls[at].left,
      )
    }
    for (const [at, row] of rows.entries()) {
      if (at > 0) {
        await expect(row.top, '1 行に 1 つ').toBeGreaterThan(
          rows[at - 1].bottom,
        )
      }
    }
  },
}

export const ルールを直すときも更新は左の列の下に見えている: Story = {
  args: {
    result: { ...SEARCHED, condition: everyCondition, channels },
    saving: { actions: KEEPING, rule: EDITED, weighing: WEIGHING },
  },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const scroller = columnOf(canvasElement)
    const update = within(scroller).getByRole('button', { name: '更新' })

    scroller.scrollTop = 0
    await expect(standsInside(update, scroller)).toBe(true)
    await expect(paintOf(update, 'backgroundColor')).toBe(
      paintOfToken('--accent-fill'),
    )
    await expect(
      standsInside(
        within(scroller).getByRole('button', { name: '削除' }),
        scroller,
      ),
    ).toBe(true)
  },
}

export const ルールを読めなかったときは保存させない: Story = {
  args: {
    result: SEARCHED,
    refusal: RULE_UNREAD,
  },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText(saying(RULE_UNREAD))).toBeVisible()
    await expect(
      canvas.queryByRole('button', { name: /保存/ }),
      '読めなかったルールを新しいルールとして保存できてしまう',
    ).toBeNull()
  },
}

export const 保存できない条件: Story = {
  args: {
    saving: { actions: KEEPING },
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    const column = within(columnOf(canvasElement))
    const save = column.getByRole('button', {
      name: /件を録るルールを保存$/,
    })

    await expect(save).toBeDisabled()
    await expect(column.getByText(saying(NOTHING_NARROWS))).toBeVisible()
    await expect(save).toHaveAccessibleDescription(
      /番組マークのうち、\s*1\s*つ\s*以上を\s*指定してください。$/u,
    )

    await userEvent.type(column.getByLabelText('キーワード'), '星')

    await expect(save).toBeEnabled()
    await expect(column.queryByText(saying(NOTHING_NARROWS))).toBeNull()

    await userEvent.clear(column.getByLabelText('キーワード'))

    await expect(save).toBeDisabled()
    await expect(column.getByText(saying(NOTHING_NARROWS))).toBeVisible()
  },
}

export const 狭い幅: Story = {
  args: {
    result: SEARCHED,
    saving: { actions: KEEPING, weighing: WEIGHING },
  },
  parameters: { screen: { width: 768, height: 1024 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(columnOf(canvasElement)).not.toBeVisible()
    await expect(chipOf(canvas, 'ジャンル')).toBeVisible()
    await saysTheVerdicts(canvasElement)

    const opener = canvas.getByRole('button', { name: 'ルールとして保存' })
    const hits = canvasElement.querySelector<HTMLElement>(
      '[data-slot="search-hits"]',
    )!

    await expect(
      opener.getBoundingClientRect().bottom,
      'ルールとして保存のボタンが結果より下にある',
    ).toBeLessThanOrEqual(hits.getBoundingClientRect().top)

    const save = await savingInTheSheet(canvas)
    const sheet = screen.getByRole('dialog', { name: 'ルールとして保存' })

    await afterTheArrival(document.body)

    await expect(save).toHaveAccessibleName('12 件を録るルールを保存')
    await expect(
      Math.abs(sheet.getBoundingClientRect().bottom - window.innerHeight),
      '面が画面の下に付いていない',
    ).toBeLessThanOrEqual(1)
    await expect(sheet.getBoundingClientRect().width).toBe(window.innerWidth)

    const backOf = (element: Element) =>
      getComputedStyle(element).backgroundColor
    const face = backOf(sheet)

    for (const field of [
      within(sheet).getByRole('textbox', { name: /^ルール名/ }),
      within(sheet).getByRole('textbox', { name: /^優先度/ }).parentElement!,
    ]) {
      await expect(backOf(field), '入れ物が面の色に溶けない').not.toBe(face)
    }
  },
}

const OBSERVED = [
  bookedFromNow('r-801', '観測所の生中継', -0.25, 1, {
    genre: 'doc',
    standing: 'recording',
  }),
  bookedFromNow('r-802', '砂浜の観測所 前編', 3, 2, {
    genre: 'movie',
    standing: 'conflict',
  }),
  bookedFromNow('r-803', '砂浜の観測所 後編', 27, 2, { genre: 'movie' }),
  bookedFromNow('r-804', '観測所の朝', 30, 0.5, { genre: 'info' }),
  bookedFromNow('r-805', '観測所の夜', 40, 0.5, { genre: 'info' }),
  bookedFromNow('r-806', '観測所だより', 70, 0.5, { genre: 'info' }),
  bookedFromNow('r-807', '観測所の昔話', 90, 0.5, {
    genre: 'info',
    standing: 'cancelled',
  }),
  bookedFromNow('r-808', '真昼の博物誌', 5, 1, { genre: 'doc' }),
]

const OBSERVED_RECORDINGS = recordingsFromNow([
  { ...RECORDING_FIXTURES[1], id: '1301', title: '湾の観測所 第1話' },
  { ...RECORDING_FIXTURES[2], id: '1302', title: '湾の観測所 第2話' },
  ...RECORDING_FIXTURES,
])

const HITS_FROM_NOW = SEARCH_HIT_FIXTURES

const SEARCHED_FROM_NOW: SearchResult = {
  ...SEARCHED,
  condition,
  outcome: searched({
    hits: HITS_FROM_NOW,
    total: 67,
    page: 1,
    lastPage: 4,
    perPage: 20,
    rangeFrom: 1,
    rangeTo: 20,
  }),
}

const OBSERVED_RULES = [
  {
    ...RULE_FIXTURES[0],
    id: 'rule-311',
    name: '観測所を追う',
    terms: { ...RULE_FIXTURES[0].terms, q: '観測所' },
  },
  ...RULE_FIXTURES,
]

export const 放送のほかに当たりが無いときは全部並べる: Story = {
  args: { result: SEARCHED_FROM_NOW },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    const broadcasts = sectionOf(canvasElement, 'broadcasts')

    await expect(
      broadcasts.querySelectorAll(
        '[data-slot="search-hits"] li[data-programme]',
      ),
    ).toHaveLength(HITS_FROM_NOW.length)
    await expect(
      within(broadcasts).queryByRole('button', { name: /件を表示$/ }),
    ).toBeNull()
    await expect(
      within(broadcasts).getByRole('button', { name: '次のページ' }),
    ).toBeVisible()
  },
}

export const 続きは滑らかに広がりたためる: Story = {
  args: { result: SEARCHED_FROM_NOW },
  parameters: { screen: { width: 768, height: 1024 } },
  render: ({ result, saving, onReserve, onCancel, onRestore, onStop }) => (
    <Live
      result={result}
      saving={saving}
      besides={BESIDES}
      reserving={{ onReserve, onCancel, onRestore, onStop }}
    />
  ),
  play: async ({ canvasElement }) => {
    const broadcasts = sectionOf(canvasElement, 'broadcasts')
    const rows = () =>
      broadcasts.querySelectorAll(
        '[data-slot="search-hits"] li[data-programme]',
      )

    await expect(rows()).toHaveLength(5)
    await userEvent.click(
      within(broadcasts).getByRole('button', { name: /件を表示$/ }),
    )

    const opening = broadcasts.querySelector<HTMLElement>(
      '[data-slot="unfold"]',
    )!
    const moving = opening
      .getAnimations()
      .filter((one) => one instanceof CSSTransition)

    await expect(moving).toHaveLength(1)
    await expect((moving[0] as CSSTransition).transitionProperty).toBe(
      'grid-template-rows',
    )
    await afterTheArrival(broadcasts)
    await expect(rows()).toHaveLength(HITS_FROM_NOW.length)
    await expect(
      broadcasts.querySelectorAll('section[aria-label]').length,
      '日の見出しが続きで繰り返されない',
    ).toBe(new Set(HITS_FROM_NOW.map((hit) => hit.dayLabel)).size)

    const pager = () =>
      within(broadcasts).queryByRole('button', { name: '次のページ' })
    const fold = within(broadcasts).getByRole('button', { name: 'たたむ' })

    await expect(pager()).not.toBeNull()
    await userEvent.click(fold)
    await expect(rows()).toHaveLength(5)
    await expect(pager()).toBeNull()
    await expect(
      within(broadcasts).getByRole('button', {
        name: `あと ${HITS_FROM_NOW.length - 5} 件を表示`,
      }),
    ).toHaveFocus()
  },
}

const appliedHere: string[] = []

async function applying(id: string): Promise<RuleWrite<RuleApplication>> {
  appliedHere.push(id)

  return {
    state: 'ok',
    data: {
      read: 3,
      made: 2,
      refused: 0,
      withdrawn: 0,
      turnedOff: 0,
      faulted: 0,
      excludedAsMoved: 0,
    },
  }
}

const BESIDES: SearchBesides = {
  reservations: OBSERVED,
  recordings: OBSERVED_RECORDINGS,
  rules: OBSERVED_RULES,
  onApply: applying,
}

const BOOKED_HITS: SearchHit[] = HITS_FROM_NOW.map((hit, at) => {
  const standing = (['scheduled', 'recording', undefined, 'conflict'] as const)[
    at - 1
  ]

  return standing
    ? {
        ...hit,
        booked: true,
        booking: {
          id: `b-${hit.id}`,
          standing,
          priority: 10,
          marginBeforeSeconds: 0,
          marginAfterSeconds: 0,
          encodeWhenRecorded: true,
        },
      }
    : hit
})

function sectionOf(canvasElement: HTMLElement, name: string): HTMLElement {
  return canvasElement.querySelector<HTMLElement>(`[data-section="${name}"]`)!
}

function paintOf(
  element: Element,
  property: 'backgroundColor' | 'color' | 'borderTopColor',
) {
  return getComputedStyle(element)[property]
}

function middleOf(element: Element): number {
  const { top, bottom } = element.getBoundingClientRect()

  return (top + bottom) / 2
}

function paintOfToken(token: string): string {
  const probe = document.createElement('span')

  probe.style.backgroundColor = `var(${token})`
  document.body.append(probe)

  const painted = getComputedStyle(probe).backgroundColor

  probe.remove()

  return painted
}

export const 節に分けた結果: Story = {
  args: {
    result: {
      ...SEARCHED_FROM_NOW,
      outcome: searched({
        hits: BOOKED_HITS,
        total: 67,
        page: 1,
        lastPage: 4,
        perPage: 20,
        rangeFrom: 1,
        rangeTo: 20,
      }),
    },
    saving: { actions: KEEPING, weighing: WEIGHING },
  },
  parameters: { screen: WIDE },
  render: ({ result, saving, onReserve, onCancel, onRestore, onStop }) => (
    <Live
      result={result}
      saving={saving}
      besides={BESIDES}
      reserving={{ onReserve, onCancel, onRestore, onStop }}
    />
  ),
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const sections = [
      ...canvasElement.querySelectorAll<HTMLElement>('[data-section]'),
    ]

    await expect(sections.map((one) => one.dataset.section)).toEqual([
      'broadcasts',
      'reservations',
      'recordings',
      'rules',
    ])
    await expect(
      sections.map((one) => one.querySelector('h2')!.textContent),
    ).toEqual(['これからの放送67 件', '予約6 件', '録画2 件', 'ルール1 件'])

    const broadcasts = sectionOf(canvasElement, 'broadcasts')

    await expect(
      broadcasts.querySelectorAll('li[data-programme]'),
    ).toHaveLength(5)
    await expect(
      within(broadcasts).queryByRole('button', { name: '次のページ' }),
    ).toBeNull()

    const verdict = broadcasts
      .querySelector('li[data-programme="' + SEARCH_HIT_FIXTURES[0].id + '"]')!
      .querySelector('[data-hit-verdict]')

    await expect(verdict, '予約済みの行に判定の言葉が出ている').toBeNull()

    const pills = [1, 2, 4].map((at) =>
      broadcasts.querySelector<HTMLElement>(
        `li[data-programme="${SEARCH_HIT_FIXTURES[at].id}"] [data-slot="booking-pill"]`,
      )!,
    )

    await expect(pills.map((pill) => pill.dataset.mark)).toEqual([
      'booked',
      'recording',
      'conflict',
    ])

    await expect(pills.map((pill) => pill.textContent)).toEqual([
      '予約済み',
      '録画中',
      '競合',
    ])
    await expect(paintOf(pills[0].querySelector('i')!, 'borderTopColor')).toBe(
      paintOfToken('--accent'),
    )
    await expect(paintOf(pills[1].querySelector('i')!, 'backgroundColor')).toBe(
      paintOfToken('--rec'),
    )
    await expect(paintOf(pills[2].querySelector('svg')!, 'color')).toBe(
      paintOfToken('--warn'),
    )

    await userEvent.click(
      within(broadcasts).getByRole('button', { name: /件を表示$/ }),
    )
    await expect(
      broadcasts.querySelectorAll('li[data-programme]'),
    ).toHaveLength(BOOKED_HITS.length)
    await expect(
      within(broadcasts).queryByRole('button', { name: /件を表示$/ }),
    ).toBeNull()

    const reservations = sectionOf(canvasElement, 'reservations')
    const rows = [
      ...reservations.querySelectorAll<HTMLElement>('li[data-reservation]'),
    ]

    await expect(rows.map((row) => row.dataset.reservation)).toEqual([
      'r-801',
      'r-802',
      'r-803',
      'r-804',
      'r-805',
    ])
    await expect(
      rows
        .slice(0, 3)
        .map(
          (row) =>
            row.querySelector<HTMLElement>('[data-slot="reservation-mark"]')!
              .dataset.mark,
        ),
    ).toEqual(['recording', 'conflict', 'booked'])

    for (const [pressed, stopped] of [
      [pills[1], `b-${SEARCH_HIT_FIXTURES[2].id}`],
      [within(rows[0]).getByRole('button', { name: '録画中' }), 'r-801'],
    ] as const) {
      stopsAsked.length = 0
      await userEvent.click(pressed)

      const dialog = within(await screen.findByRole('alertdialog'))

      await expect(stopsAsked).toEqual([])
      await userEvent.click(dialog.getByRole('button', { name: '停止する' }))
      await waitFor(() => expect(stopsAsked).toEqual([stopped]))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    }

    await expect(
      takenBackHere,
      '録画中の番組を押しただけで予約を取り消してしまう',
    ).toEqual([])
    await expect(
      within(rows[2]).queryByRole('button', { name: '取消' }),
    ).toBeNull()
    await userEvent.click(
      within(rows[2]).getByRole('button', { name: '予約済み' }),
    )
    await waitFor(() => expect(takenBackHere).toEqual(['r-803']))
    await expect(await screen.findByText(/予約を取り消しました/)).toBeVisible()
    await waitFor(() =>
      expect(
        reservations.querySelector('li[data-reservation="r-803"]'),
      ).toBeNull(),
    )
    await userEvent.click(screen.getByRole('button', { name: '元に戻す' }))
    await waitFor(() => expect(broughtBackHere).toEqual(['r-803']))
    await waitFor(() =>
      expect(
        reservations.querySelector('li[data-reservation="r-803"]'),
        '元に戻した予約の行が戻らない',
      ).not.toBeNull(),
    )

    const recordings = sectionOf(canvasElement, 'recordings')

    await expect(
      within(recordings).getByRole('link', { name: '湾の観測所 第1話' }),
    ).toHaveAttribute(
      'href',
      `/search/recordings/1301?${searchQueryOf(SEARCHED_FROM_NOW.condition)}`,
    )

    const rules = sectionOf(canvasElement, 'rules')

    await expect(
      within(rules).getByRole('link', { name: '観測所を追う' }),
    ).toHaveAttribute('href', '/search?rule=rule-311')
  },
}

export const 言葉も条件も無いときはルールの一覧: Story = {
  args: {
    saving: { actions: KEEPING },
    result: {
      condition: emptyCondition,
      channels,
      outcome: { state: 'idle' },
    },
  },
  parameters: { screen: WIDE },
  render: ({ result, saving, onReserve, onCancel, onRestore, onStop }) => (
    <Live
      result={result}
      saving={saving}
      besides={BESIDES}
      reserving={{ onReserve, onCancel, onRestore, onStop }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    appliedHere.length = 0
    await expect(canvas.queryByText('まだ検索結果がありません')).toBeNull()

    const rules = sectionOf(canvasElement, 'rules')

    await expect(rules.querySelector('h2')).toHaveTextContent(
      `ルール${OBSERVED_RULES.length} 件`,
    )
    await expect(rules.querySelectorAll('li[data-rule]')).toHaveLength(
      OBSERVED_RULES.length,
    )
    await expect(
      within(
        rules.querySelector<HTMLElement>(
          `li[data-rule="${RULE_FIXTURES[2].id}"]`,
        )!,
      ).getByText('無効'),
    ).toBeVisible()

    const apply = within(rules).getByRole('button', {
      name: 'ルールを即時適用',
    })

    await expect(
      apply.compareDocumentPosition(rules.querySelector('ul')!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    await userEvent.click(apply)
    await waitFor(() => expect(appliedHere).toEqual(['rule-311']))
    await expect(
      await within(rules).findByText(/ルールを適用しました/),
    ).toBeVisible()
  },
}

function Editing({
  result,
  reserving,
}: {
  result: SearchResult
  reserving: Reserving
}) {
  const [condition, setCondition] = useState<SearchCondition>(result.condition)
  const [ruleId, setRuleId] = useState<string>()
  const rule = OBSERVED_RULES.find((one) => one.id === ruleId)

  const arrive = (href: string) => {
    const query = new URLSearchParams(href.split('?')[1] ?? '')
    const opened = OBSERVED_RULES.find((one) => one.id === query.get('rule'))

    setRuleId(opened?.id)
    setCondition(
      opened
        ? { ...emptyCondition, q: opened.terms.q, genres: opened.terms.genres }
        : arriveAt(href),
    )
  }

  getRouter().push.mockImplementation(arrive)
  getRouter().replace.mockImplementation(arrive)

  return (
    <SearchView
      result={answering(result, condition)}
      saving={{ actions: KEEPING, rule }}
      besides={BESIDES}
      {...reserving}
    />
  )
}

export const ルールの節からルールを直す: Story = {
  args: { result: SEARCHED_FROM_NOW },
  parameters: { screen: WIDE },
  render: ({ result, onReserve, onCancel, onRestore, onStop }) => (
    <Editing
      result={result}
      reserving={{ onReserve, onCancel, onRestore, onStop }}
    />
  ),
  play: async ({ canvasElement }) => {
    const rules = sectionOf(canvasElement, 'rules')
    const column = within(columnOf(canvasElement))

    await expect(column.queryByRole('heading', { name: /^編集中/ })).toBeNull()
    const link = within(rules).getByRole('link', { name: '観測所を追う' })

    await expect(link).toHaveAttribute('href', '/search?rule=rule-311')
    getRouter().push(link.getAttribute('href')!)

    const editing = await waitFor(() => {
      const opened = within(columnOf(canvasElement))

      opened.getByRole('heading', { name: '編集中: 観測所を追う' })

      return opened
    })

    await expect(editing.getByLabelText('キーワード')).toHaveValue('観測所')
    await expect(editing.getByRole('button', { name: '更新' })).toBeVisible()
  },
}

const NOT_WEIGHED = 5

const PREVIEW_OF_WHAT_IS_LISTED: RulePreview = {
  ...RULE_PREVIEW,
  takes: SEARCH_HIT_FIXTURES.filter((_, at) => at !== NOT_WEIGHED).map(
    (hit, at) =>
      takeOf(hit, hit.booked === true, at % 3 === 2 ? 'contended' : 'secured'),
  ),
}

const PREVIEW_UNREAD =
  '一致を見られませんでした。時間をおいてからもう一度お試しください。'

interface AskedPreview {
  asked: string
  signal: AbortSignal
  answer: (read: SearchPreviewRead) => void
}

const previewsAsked: AskedPreview[] = []

const readsWhenTold: ReadSearchPreview = (asked, signal) =>
  new Promise((answer) => {
    previewsAsked.push({ asked, signal, answer })
  })

function hitRowsOf(canvasElement: HTMLElement): HTMLElement[] {
  const list = [
    ...canvasElement.querySelectorAll<HTMLElement>(
      '[data-slot="search-hits"], [data-slot="phone-search-hits"]',
    ),
  ].find((one) => one.getClientRects().length > 0)!

  return [...list.querySelectorAll<HTMLElement>('li[data-programme]')]
}

function placesOf(rows: HTMLElement[]): string[] {
  return rows.map((row) => {
    const box = row.getBoundingClientRect()
    const pill = row
      .querySelector('[data-slot="booking-pill"]')
      ?.getBoundingClientRect()

    return [box.top, box.height, pill?.left, pill?.top]
      .map((value) => (value === undefined ? '' : value.toFixed(1)))
      .join(' ')
  })
}

function verdictOf(row: HTMLElement): string | undefined {
  return row.querySelector<HTMLElement>('[data-hit-verdict]')?.dataset
    .hitVerdict
}

async function theRowsComeBeforeTheVerdicts(
  canvasElement: HTMLElement,
): Promise<void> {
  await showEveryHit(canvasElement)

  const rows = hitRowsOf(canvasElement)

  await expect(rows).toHaveLength(SEARCH_HIT_FIXTURES.length)
  await expect(previewsAsked).toHaveLength(1)
  await expect(previewsAsked[0].asked).toBe(WEIGHING.asked)

  for (const [at, hit] of SEARCH_HIT_FIXTURES.entries()) {
    await expect(rows[at]).toHaveTextContent(hit.title)
    await expect(
      verdictOf(rows[at]),
      `${hit.title}: 予約済みの行は判定の場所を取らず、ほかの行は待つ形を出す`,
    ).toBe(hit.booked ? undefined : 'waiting')
  }
}

async function theRowsStayWhereTheyWere(
  canvasElement: HTMLElement,
): Promise<void> {
  await showEveryHit(canvasElement)

  const before = placesOf(hitRowsOf(canvasElement))

  await expect(previewsAsked).toHaveLength(1)
  previewsAsked[0].answer({ state: 'ok', preview: PREVIEW_OF_WHAT_IS_LISTED })
  await weighed(canvasElement)

  const rows = hitRowsOf(canvasElement)
  const after = placesOf(rows)

  await expect(
    rows.filter((row) => verdictOf(row) !== undefined).length,
    '予約していない行のうち、試算に入った行に判定が出る',
  ).toBe(
    SEARCH_HIT_FIXTURES.filter((hit, at) => !hit.booked && at !== NOT_WEIGHED)
      .length,
  )
  await expect(
    verdictOf(rows[NOT_WEIGHED]),
    '試算に入らなかった行に判定の言葉が出ている',
  ).toBeUndefined()

  for (const [at, hit] of SEARCH_HIT_FIXTURES.entries()) {
    await expect(
      after[at],
      `${at + 1} 行目(${hit.title}): 判定が埋まって行か丸が動いた`,
    ).toBe(before[at])
  }
}

export const 行は試算を待たずに出る: Story = {
  args: {
    result: SEARCHED,
    saving: { actions: KEEPING, weighing: WEIGHING },
    onReadPreview: readsWhenTold,
  },
  parameters: { screen: WIDE },
  beforeEach: () => {
    previewsAsked.length = 0
  },
  play: async ({ canvasElement }) => {
    await theRowsComeBeforeTheVerdicts(canvasElement)

    const save = columnOf(canvasElement).querySelector<HTMLElement>(
      '[data-slot="rule-save"]',
    )!

    await expect(save, '試算の途中で保存を押せる').toBeDisabled()
    await expect(save).toHaveAccessibleName(
      `${WAITING_LABEL} 件を録るルールを保存`,
    )
    await expect(save.querySelector('[data-slot="skeleton"]')).toBeVisible()
  },
}

export const 電話でも行は試算を待たずに出る: Story = {
  args: {
    result: SEARCHED,
    saving: { actions: KEEPING, weighing: WEIGHING },
    onReadPreview: readsWhenTold,
  },
  parameters: { screen: UPRIGHT },
  beforeEach: () => {
    previewsAsked.length = 0
  },
  play: async ({ canvasElement }) => {
    await theRowsComeBeforeTheVerdicts(canvasElement)

    const save = await savingWhileWeighingInTheSheet(within(canvasElement))

    await expect(save, '試算の途中で保存を押せる').toBeDisabled()
  },
}

async function savingWhileWeighingInTheSheet(
  canvas: ReturnType<typeof within>,
): Promise<HTMLElement> {
  await userEvent.click(
    canvas.getByRole('button', { name: 'ルールとして保存' }),
  )

  const sheet = await screen.findByRole('dialog', { name: 'ルールとして保存' })

  return within(sheet).getByRole('button', { name: /件を録るルールを保存$/ })
}

export const 試算が届いても行は動かない: Story = {
  args: {
    result: SEARCHED,
    saving: { actions: KEEPING, weighing: WEIGHING },
    onReadPreview: readsWhenTold,
  },
  parameters: { screen: WIDE },
  beforeEach: () => {
    previewsAsked.length = 0
  },
  play: async ({ canvasElement }) => {
    await theRowsStayWhereTheyWere(canvasElement)

    const save = columnOf(canvasElement).querySelector<HTMLElement>(
      '[data-slot="rule-save"]',
    )!

    await expect(save).toBeEnabled()
    await expect(save).toHaveAccessibleName(
      `${RULE_PREVIEW.matched} 件を録るルールを保存`,
    )
  },
}

export const 電話でも試算が届いても行は動かない: Story = {
  args: {
    result: SEARCHED,
    saving: { actions: KEEPING, weighing: WEIGHING },
    onReadPreview: readsWhenTold,
  },
  parameters: { screen: UPRIGHT },
  beforeEach: () => {
    previewsAsked.length = 0
  },
  play: async ({ canvasElement }) => {
    await theRowsStayWhereTheyWere(canvasElement)
  },
}

export const 語を替えたあとに届いた前の試算は使わない: Story = {
  args: {
    result: SEARCHED,
    saving: { actions: KEEPING, weighing: WEIGHING },
  },
  parameters: { screen: WIDE },
  beforeEach: () => {
    previewsAsked.length = 0
  },
  render: ({ result, saving, onReserve, onCancel, onRestore, onStop }) => (
    <Live
      result={result}
      saving={saving}
      reserving={{ onReserve, onCancel, onRestore, onStop }}
      onReadPreview={readsWhenTold}
    />
  ),
  play: async ({ canvasElement }) => {
    const column = columnOf(canvasElement)
    const keyword = within(column).getByLabelText('キーワード')
    const save = () =>
      column.querySelector<HTMLElement>('[data-slot="rule-save"]')!

    await waitFor(() => expect(previewsAsked).toHaveLength(1))
    await userEvent.clear(keyword)
    await userEvent.type(keyword, '星')
    await waitFor(() => expect(previewsAsked).toHaveLength(2), {
      timeout: 3000,
    })

    const [first, second] = previewsAsked

    await expect(first.asked).toContain(encodeURIComponent('観測所'))
    await expect(second.asked).toContain(encodeURIComponent('星'))
    await expect(first.signal.aborted, '前の問い合わせを止めていない').toBe(
      true,
    )

    first.answer({ state: 'ok', preview: RULE_PREVIEW })
    await new Promise((resolve) => setTimeout(resolve, 100))

    await expect(save(), '前の語の試算で保存を押せる').toBeDisabled()
    await expect(save()).not.toHaveTextContent(String(RULE_PREVIEW.matched))

    for (const [at, hit] of SEARCH_HIT_FIXTURES.entries()) {
      await expect(
        verdictOf(hitRowsOf(canvasElement)[at]),
        `${hit.title}: 前の語の判定が出ている`,
      ).toBe(hit.booked ? undefined : 'waiting')
    }

    second.answer({
      state: 'ok',
      preview: { ...RULE_PREVIEW, matched: 3 },
    })
    await weighed(canvasElement)

    await expect(save()).toBeEnabled()
    await expect(save()).toHaveAccessibleName('3 件を録るルールを保存')
  },
}

function ruleSaveOf(canvasElement: HTMLElement): HTMLElement {
  return columnOf(canvasElement).querySelector<HTMLElement>(
    '[data-slot="rule-save"]',
  )!
}

async function weighedOnce(canvasElement: HTMLElement): Promise<void> {
  await waitFor(() => expect(previewsAsked).toHaveLength(1))
  previewsAsked[0].answer({ state: 'ok', preview: RULE_PREVIEW })
  await weighed(canvasElement)
  await expect(ruleSaveOf(canvasElement)).toBeEnabled()
}

export const ページを送っても試算を取り直さない: Story = {
  args: {
    result: SEARCHED,
    saving: { actions: KEEPING, weighing: WEIGHING },
  },
  parameters: { screen: WIDE },
  beforeEach: () => {
    previewsAsked.length = 0
  },
  render: ({ result, saving, onReserve, onCancel, onRestore, onStop }) => (
    <Live
      result={result}
      saving={saving}
      reserving={{ onReserve, onCancel, onRestore, onStop }}
      onReadPreview={readsWhenTold}
    />
  ),
  play: async ({ canvasElement }) => {
    await weighedOnce(canvasElement)

    const shut: boolean[] = []
    const watch = new MutationObserver(() => {
      shut.push(ruleSaveOf(canvasElement).hasAttribute('disabled'))
    })

    watch.observe(canvasElement, {
      attributes: true,
      childList: true,
      subtree: true,
    })
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '2 ページ目' }),
    )
    await waitFor(() =>
      expect(
        [
          ...getRouter().push.mock.calls,
          ...getRouter().replace.mock.calls,
        ].some(([href]) => String(href).includes('page=2')),
      ).toBe(true),
    )
    await new Promise((resolve) => setTimeout(resolve, 300))
    watch.disconnect()

    await expect(previewsAsked, 'ページを送ると試算を取り直した').toHaveLength(
      1,
    )
    await expect(shut, 'ページを送る間に保存を押せなくなった').not.toContain(
      true,
    )
    await expect(ruleSaveOf(canvasElement)).toHaveAccessibleName(
      `${RULE_PREVIEW.matched} 件を録るルールを保存`,
    )
    await expect(
      canvasElement.querySelector('[data-hit-verdict="waiting"]'),
      'ページを送ると判定が待つ形に戻った',
    ).toBeNull()
  },
}

let signalStreams: SignalStream[] = []

class SignalStream {
  static readonly CLOSED = 2

  readyState = 0

  onerror: (() => void) | null = null

  private readonly heard = new Map<string, Array<() => void>>()

  constructor(public readonly url: string) {
    signalStreams.push(this)
  }

  addEventListener(event: string, run: () => void): void {
    this.heard.set(event, [...(this.heard.get(event) ?? []), run])
  }

  removeEventListener(): void {}

  close(): void {
    this.readyState = SignalStream.CLOSED
  }

  tell(event: string): void {
    for (const run of this.heard.get(event) ?? []) {
      run()
    }
  }
}

export const 予約が変わった合図で試算を取り直す: Story = {
  args: {
    result: SEARCHED,
    saving: { actions: KEEPING, weighing: WEIGHING },
  },
  parameters: { screen: WIDE },
  beforeEach: () => {
    previewsAsked.length = 0
    signalStreams = []

    const trueStream = window.EventSource

    window.EventSource = SignalStream as unknown as typeof EventSource

    return () => {
      window.EventSource = trueStream
    }
  },
  render: ({ result, saving, onReserve, onCancel, onRestore, onStop }) => (
    <RefreshOnSignal events={[RULES_EVENT, RESERVATIONS_EVENT]}>
      <Live
        result={result}
        saving={saving}
        reserving={{ onReserve, onCancel, onRestore, onStop }}
        onReadPreview={readsWhenTold}
      />
    </RefreshOnSignal>
  ),
  play: async ({ canvasElement }) => {
    await weighedOnce(canvasElement)
    await waitFor(() => expect(signalStreams).toHaveLength(1))

    signalStreams[0].tell(RESERVATIONS_EVENT)

    await waitFor(() => expect(previewsAsked).toHaveLength(2), {
      timeout: 3000,
    })
    await expect(previewsAsked[1].asked).toBe(previewsAsked[0].asked)
    await expect(
      ruleSaveOf(canvasElement),
      '取り直している間に前の件数で保存を押せる',
    ).toBeDisabled()

    previewsAsked[1].answer({
      state: 'ok',
      preview: { ...RULE_PREVIEW, matched: 3 },
    })

    await waitFor(() => expect(ruleSaveOf(canvasElement)).toBeEnabled())
    await expect(ruleSaveOf(canvasElement)).toHaveAccessibleName(
      '3 件を録るルールを保存',
    )
  },
}

async function theRowsSayTheVerdictCouldNotBeRead(
  canvasElement: HTMLElement,
): Promise<void> {
  await showEveryHit(canvasElement)
  await weighed(canvasElement)

  const rows = hitRowsOf(canvasElement)

  await expect(rows).toHaveLength(SEARCH_HIT_FIXTURES.length)

  for (const [at, hit] of SEARCH_HIT_FIXTURES.entries()) {
    const said = rows[at].querySelector<HTMLElement>('[data-hit-verdict]')

    await expect(rows[at]).toHaveTextContent(hit.title)

    if (hit.booked) {
      await expect(said).toBeNull()
      continue
    }

    await expect(said).toBeVisible()
    await expect(said).toHaveTextContent(HIT_VERDICT_UNREAD)
  }
}

const readsNothing: ReadSearchPreview = async () => ({
  state: 'unread',
  message: PREVIEW_UNREAD,
})

export const 試算に失敗しても行は残り判定の場所で分かる: Story = {
  args: {
    result: SEARCHED,
    saving: { actions: KEEPING, weighing: WEIGHING },
    onReadPreview: readsNothing,
  },
  parameters: { screen: WIDE },
  play: async ({ canvasElement }) => {
    await theRowsSayTheVerdictCouldNotBeRead(canvasElement)

    const column = columnOf(canvasElement)
    const save = column.querySelector<HTMLElement>('[data-slot="rule-save"]')!

    await expect(within(column).getByText(saying(PREVIEW_UNREAD))).toBeVisible()
    await expect(save).toBeEnabled()
    await expect(save).toHaveAccessibleName('67 件を録るルールを保存')
  },
}

export const 電話でも試算に失敗したら判定の場所で分かる: Story = {
  args: {
    result: SEARCHED,
    saving: { actions: KEEPING, weighing: WEIGHING },
    onReadPreview: readsNothing,
  },
  parameters: { screen: UPRIGHT },
  play: async ({ canvasElement }) => {
    await theRowsSayTheVerdictCouldNotBeRead(canvasElement)
  },
}

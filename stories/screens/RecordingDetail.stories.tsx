import { useEffect, useState, type ComponentProps } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { getRouter } from '@storybook/nextjs/navigation.mock'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import type {
  RecordingDetail,
  RecordingMove,
  RecordingDiscarded,
  ThumbnailWrite,
} from '@/repository/recordings'
import type {
  PlaybackPlan,
  PlaybackRead,
  PlaybackRefusal,
} from '@/repository/videos'
import type { TicketWrite } from '@/repository/tickets'
import type { EncodeJob, EncodeWrite } from '@/repository/encode'
import {
  CANCELLED_JOB,
  ENCODE_MAKING,
  FAILED_JOB,
  NO_ENCODE_MAKING,
  RUNNING_JOB,
  WAITING_FOR_A_VIEWER_JOB,
} from '@/repository/encode.fixtures'
import type { EncodeStanding } from '@/repository/encode-terms'
import type { RecordingMoves } from '@/lib/storage'
import type { RecordingDisk, StorageWrite } from '@/repository/storage'
import {
  PLAN_ALREADY_MOVING,
  PLAN_TO_ONE_DISK,
  THREE_DISKS,
} from '@/repository/storage.fixtures'
import { RECORDING_DETAIL_FIXTURES } from '@/stories/fixtures/recording-details'
import { RecordingDetailView } from '@/components/recordings/recording-detail-view'
import { skipNoted } from '@/stories/noted-skips'
import { seekNoted } from '@/stories/noted-seeks'
import { useToast } from '@/components/vela/toasts'
import { afterTheArrival } from '@/stories/after-the-arrival'
import {
  RECORDING_SERIES_FOLDED,
  cookieIn,
  forgettingCookie,
  storingCookie,
} from '@/lib/stored-flag'
import { standsOnAGround } from '@/stories/stands-on-a-ground'
import {
  AN_IPAD,
  A_MAC,
  browsingAs,
  closeTheHandoverMenu,
  handedTo,
  namedWithTheTicket,
  openTheHandoverMenu,
  pressInTheHandoverMenu,
  waysToHandOver,
  whatIsHanded,
  whatWasCopied,
  whereItLeftFor,
} from '@/stories/handed-over'
import { inTheApp } from '@/stories/frames'
import { LIBRARY_SHELF } from '@/stories/fixtures/library-shelf'
import { wayBackFrom } from '@/lib/way-back'
import { linesOf, plain, saying } from '@/stories/saying'
import {
  STILL_GOING,
  refusingToStop,
  stopping,
  stopsAsked,
} from '@/stories/fixtures/stopping-a-recording'

function detail(id: string) {
  const found = RECORDING_DETAIL_FIXTURES.find((r) => r.id === id)
  if (!found) {
    throw new Error(`fixture ${id} not found`)
  }
  return found
}

const KITCHEN_DISHES = [
  '夏野菜の作り置き',
  '保存瓶の煮沸',
  '常備菜の段取り',
  '朝ごはんの台所',
  'ぬか床のはじめ方',
  '秋の干し野菜',
  '台所の片付け',
]

const KITCHEN_EPISODES = LIBRARY_SHELF.filter((one) =>
  one.title.startsWith('となりの発明王'),
).map((one, nth) => ({
  ...one,
  id: `27${nth}0`,
  title: `週末キッチンの手帖「${KITCHEN_DISHES[nth]}」`,
  channel: '中央テレビ1',
  channelNo: '041',
  genre: 'バラエティ',
  lengthSec: 30 * 60,
  watchedSec:
    one.watchedSec === undefined ? undefined : (one.watchedSec / 600) * 1800,
}))

function withoutAnArtefact(id: string) {
  return { ...detail(id), encode: 'notEncoded' as const }
}

function planned(over: Partial<PlaybackPlan> = {}): PlaybackRead {
  return {
    state: 'planned',
    plan: {
      standing: 'whole',
      route: 'onTheFly',
      seeking: 'byStartingAgain',
      canSeek: false,
      transcodes: true,
      showsAsAWholeRecording: true,
      mediaType: 'video/mp4',
      sounds: ['main'],
      chapters: [],
      captions: 'none',
      ...over,
    },
  }
}

function refused(refusal: PlaybackRefusal): PlaybackRead {
  return { state: 'refused', refusal }
}

const redrawn: string[] = []

async function remade(id: string): Promise<ThumbnailWrite> {
  redrawn.push(id)

  return { state: 'ok', remake: 'drawn' }
}

function stillDrawing(): Promise<ThumbnailWrite> {
  return new Promise(() => {})
}

async function outOfReach(): Promise<ThumbnailWrite> {
  return {
    state: 'rejected',
    message:
      '録画ファイルかサムネイルの保存先に到達できないため、サムネイルを再生成できませんでした。',
  }
}

async function drewNothing(): Promise<ThumbnailWrite> {
  return { state: 'ok', remake: 'failed' }
}

const asked: string[] = []

const queued: [string, boolean | undefined][] = []

async function queuing(
  recordingId: string,
  makeItAgain?: boolean,
): Promise<EncodeWrite> {
  queued.push([recordingId, makeItAgain])

  return { state: 'ok' }
}

async function alreadyEncoded(): Promise<EncodeWrite> {
  return {
    state: 'rejected',
    message: 'この録画はすでにエンコード済みのため、登録できませんでした。',
  }
}

const calledOff: string[] = []

async function callingOff(id: string): Promise<EncodeWrite> {
  calledOff.push(id)

  return { state: 'ok' }
}

async function throwing(id: string): Promise<RecordingDiscarded> {
  asked.push(id)

  return { state: 'ok', filesRemoved: 1 }
}

async function askingForTheSound(): Promise<PlaybackRead> {
  return planned({ sounds: ['main', 'secondary'] })
}

async function ticketed(): Promise<TicketWrite> {
  return {
    state: 'ok',
    ticket: {
      inTheClear: 'a-ticket-that-lapses',
      lapsesAt: '2026-08-11T00:00:30Z',
    },
  }
}

async function keepingThePosition() {
  return { state: 'ok' as const }
}

const moveCalledOff = fn<(id: string) => Promise<StorageWrite>>(async () => ({
  state: 'ok',
}))

const meta = {
  title: 'Screens/ライブラリ/録画詳細/録画詳細',
  component: RecordingDetailView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/recordings/1274' },
    },
    layout: 'fullscreen',
  },
  args: {
    onRemakeThumbnail: remade,
    onStop: stopping,
    onDelete: throwing,
    onTakeTicket: ticketed,
    onAskForTheSound: askingForTheSound,
    onKeepPosition: keepingThePosition,
    onQueueEncode: queuing,
    onCallOffEncode: callingOff,
    onCallOffMove: moveCalledOff,
    encodeMaking: ENCODE_MAKING,
    playback: planned(),
    onNoteSkip: skipNoted,
    onNoteSeek: seekNoted,
    unaskedProfile: '1080p60',
  },
  decorators: [inTheApp],
} satisfies Meta<typeof RecordingDetailView>

export default meta
type Story = StoryObj<typeof meta>

export const 完全: Story = {
  args: { detail: detail('1274'), episodes: KITCHEN_EPISODES },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('link', { name: 'この録画の予約へ' }),
    ).toHaveAttribute('href', '/reservations?show=all#reservation-r-309')

    const record = canvasElement.querySelector('details')

    await expect(record).not.toHaveAttribute('open')
    await expect(canvas.queryByText('尻切れ')).toBeNull()

    await userEvent.click(canvas.getByText('技術情報'))
    await expect(canvas.getByText('完全')).toBeVisible()
    await expect(canvas.getByText('完了')).toBeVisible()

    await expect(canvas.getByText('取りこぼし')).toBeVisible()
    await expect(canvas.queryByText(/被覆率/)).toBeNull()
    await expect(canvas.queryByText(/EOVERFLOW/)).toBeNull()

    await expect(
      canvasElement.querySelector('video')?.getAttribute('src'),
    ).toBeNull()

    asked.length = 0

    const remove = canvas.getByRole('button', { name: '削除' })

    await expect(remove).toBeEnabled()
    await userEvent.click(remove)

    const dialog = within(await screen.findByRole('alertdialog'))

    await afterTheArrival(canvasElement)

    await expect(dialog.getByText('primary/1274.ts')).toBeVisible()
    await expect(asked).toEqual([])

    await userEvent.click(dialog.getByRole('button', { name: '削除する' }))
    await waitFor(() => expect(asked).toEqual(['1274']))
  },
}

export const この録画のログ: Story = {
  args: { detail: detail('1274'), episodes: KITCHEN_EPISODES, withLogs: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const meta = canvasElement.querySelector<HTMLElement>(
      '[data-slot="watch-meta"]',
    ) as HTMLElement

    await expect(
      within(meta).getByRole('link', { name: 'この録画のログ' }),
    ).toHaveAttribute('href', '/settings/logs?recording=1274')
    await expect(
      within(meta).getByRole('link', { name: 'この録画の予約へ' }),
    ).toBeVisible()
    await expect(
      canvas.getAllByRole('link', { name: 'この録画のログ' }),
    ).toHaveLength(1)
  },
}

export const 電話_この録画のログ: Story = {
  ...この録画のログ,
  parameters: { screen: { width: 390, height: 844 }, coarse: true },
}

export const ログへの道は渡されたときだけ: Story = {
  args: { detail: detail('1274'), episodes: KITCHEN_EPISODES },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole('link', { name: 'この録画のログ' }),
    ).toBeNull()
  },
}

export const 追記で再開した録画は欠けを言う: Story = {
  args: {
    detail: {
      ...detail('1274'),
      quality: {
        measured: true,
        level: 'warning',
        detail: 'ドロップ 0 / 欠け 2.5 秒',
      },
      interruptions: {
        main: '中断 1 回 / 再開 1 回',
        sub: '欠け 23:05 から 2.5 秒',
      },
      qualitySpots: [{ at: '0:05:12', packets: '欠け 2.5 秒', second: 312 }],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByText('技術情報'))

    await expect(canvas.getByText('中断 1 回 / 再開 1 回')).toBeVisible()
    await expect(canvas.getByText('欠け 23:05 から 2.5 秒')).toBeVisible()
    await expect(canvas.getByText('欠け 2.5 秒')).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'この時間帯を再生' }),
    ).toHaveAttribute('href', '/recordings/1274?at=312')
    await expect(canvas.queryByText('良好')).toBeNull()
  },
}

export const 同じシリーズのほかの回を右に並べる: Story = {
  args: { detail: detail('1274'), episodes: KITCHEN_EPISODES },
  play: async ({ canvasElement }) => {
    const column = within(
      await waitFor(() =>
        expect(
          canvasElement.querySelector('[data-slot="series-episodes"]'),
        ).toBeVisible(),
      ).then(
        () =>
          canvasElement.querySelector(
            '[data-slot="series-episodes"]',
          ) as HTMLElement,
      ),
    )

    await expect(
      column.getByRole('heading', { name: /週末キッチンの手帖/ }),
    ).toHaveTextContent('8 話 · 未視聴 4')
    await expect(column.getAllByRole('link')).toHaveLength(7)
    await expect(column.getAllByRole('link')[0]).toHaveAttribute(
      'href',
      '/recordings/2700',
    )
    await expect(column.getByText(/夏野菜の作り置き/)).toBeVisible()
    await expect(
      canvasElement.querySelectorAll(
        '[data-slot="series-episodes"] [data-slot="unwatched-dot"]',
      ),
    ).toHaveLength(3)
  },
}

function seriesColumn(canvasElement: HTMLElement): HTMLElement {
  const found = canvasElement.querySelector('[data-slot="series-episodes"]')

  if (!(found instanceof HTMLElement)) {
    throw new Error('the series column is not on the screen')
  }

  return found
}

function widthOf(element: Element | null): number {
  return element?.getBoundingClientRect().width ?? 0
}

function playerWidth(canvasElement: HTMLElement): number {
  return widthOf(canvasElement.querySelector('[data-slot="player"]'))
}

const SERIES_FOLD = '同じシリーズの回'

export const 同じシリーズの回を畳む: Story = {
  args: { detail: detail('1274'), episodes: KITCHEN_EPISODES },
  parameters: { screen: { width: 1440, height: 900 } },
  beforeEach: () => {
    document.cookie = forgettingCookie(RECORDING_SERIES_FOLDED)
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const fold = canvas.getByRole('button', { name: SERIES_FOLD })
    const column = seriesColumn(canvasElement)

    await expect(fold).toHaveAttribute('aria-expanded', 'true')
    await expect(within(column).getAllByRole('link')).toHaveLength(7)

    const wide = widthOf(column)
    const player = playerWidth(canvasElement)

    await userEvent.click(fold)

    await expect(fold).toHaveAttribute('aria-expanded', 'false')
    await expect(cookieIn(document.cookie, RECORDING_SERIES_FOLDED)).toBe(
      'folded',
    )

    await waitFor(async () => {
      await expect(within(column).queryAllByRole('link')).toHaveLength(0)
      await expect(widthOf(column)).toBe(44)
      await expect(playerWidth(canvasElement)).toBeGreaterThan(player)
    })

    await userEvent.click(fold)

    await expect(fold).toHaveAttribute('aria-expanded', 'true')
    await expect(cookieIn(document.cookie, RECORDING_SERIES_FOLDED)).toBe(
      'open',
    )
    await expect(
      within(column).getByRole('heading', { name: /週末キッチンの手帖/ }),
    ).toBeVisible()

    await waitFor(async () => {
      await expect(within(column).getAllByRole('link')).toHaveLength(7)
      await expect(widthOf(column)).toBe(wide)
      await expect(playerWidth(canvasElement)).toBe(player)
    })
  },
}

export const 同じシリーズの回を畳んだまま開く: Story = {
  args: {
    detail: detail('1274'),
    episodes: KITCHEN_EPISODES,
    seriesFolded: true,
  },
  parameters: { screen: { width: 1440, height: 900 } },
  beforeEach: () => {
    document.cookie = storingCookie(RECORDING_SERIES_FOLDED, 'folded')

    return () => {
      document.cookie = forgettingCookie(RECORDING_SERIES_FOLDED)
    }
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const column = seriesColumn(canvasElement)

    await expect(
      canvas.getByRole('button', { name: SERIES_FOLD }),
    ).toHaveAttribute('aria-expanded', 'false')
    await expect(within(column).queryAllByRole('link')).toHaveLength(0)
    await expect(within(column).queryByRole('heading')).toBeNull()
    await expect(widthOf(column)).toBe(44)
    await expect(column.getAnimations({ subtree: true })).toHaveLength(0)
  },
}

export const 削除未完了: Story = {
  args: { detail: { ...detail('1274'), unfinishedDeletion: { filesLeft: 2 } } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText('削除未完了')).toBeVisible()
    await expect(canvas.getByText('残り 2 ファイル')).toBeVisible()

    asked.length = 0

    await userEvent.click(canvas.getByRole('button', { name: '削除' }))

    const dialog = within(await screen.findByRole('alertdialog'))

    await afterTheArrival(canvasElement)

    await userEvent.click(dialog.getByRole('button', { name: '削除する' }))
    await waitFor(() => expect(asked).toEqual(['1274']))
  },
}

export const 警告水準: Story = {
  args: { detail: detail('1266') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const bar = canvas.getByRole('slider', { name: '再生位置' })

    await expect(bar).toHaveAttribute('aria-valuemax', '15158')
    await expect(bar).toHaveAttribute('aria-valuetext', '0:00:00 / 4:12:38')

    await userEvent.click(canvas.getByText('技術情報'))

    const spots = canvas.getAllByRole('link', { name: 'この時間帯を再生' })

    await expect(spots[0]).toHaveAttribute('href', '/recordings/1266?at=2580')
  },
}
export const 尻切れ: Story = {
  args: {
    detail: detail('1247'),
    playback: planned({ standing: 'cutShort', showsAsAWholeRecording: false }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const band = within(
      canvasElement.querySelector(
        '[data-slot="recording-outcome"]',
      ) as HTMLElement,
    )

    await expect(band.getByText('尻切れ')).toBeVisible()
    await expect(band.getByText(/書けた尺 36:12 \/ 予定 54:00/)).toBeVisible()

    await userEvent.click(canvas.getByText('技術情報'))
    await expect(canvas.getAllByText('尻切れ')).toHaveLength(1)
    await expect(canvas.queryByText('結果')).toBeNull()
  },
}
export const スクランブル残存: Story = {
  args: { detail: detail('0906') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByText('技術情報'))

    await expect(canvas.getByText('未解除')).toBeVisible()
    await expect(canvas.getAllByText('スクランブル残存').at(-1)).toBeVisible()
    await expect(canvas.getByText('5,042,768 パケット')).toBeVisible()
  },
}
function bandIn(canvasElement: HTMLElement): HTMLElement | null {
  return canvasElement.querySelector<HTMLElement>(
    '[data-slot="recording-outcome"]',
  )
}

export const 完全でもスクランブルが残った: Story = {
  args: { detail: { ...detail('0906'), leftScrambled: true } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const banded = bandIn(canvasElement)

    await expect(banded).not.toBeNull()
    await expect(banded).toHaveClass('bg-tint-salmon')

    const band = within(banded as HTMLElement)

    await expect(
      band.getByRole('heading', { name: 'スクランブル残存' }),
    ).toBeVisible()
    await expect(band.queryByText('未解除')).toBeNull()
    await expect(band.queryByText('完全')).toBeNull()
    await expect(band.getByText(/書けた尺/)).toBeVisible()

    await userEvent.click(canvas.getByText('技術情報'))

    await expect(canvas.getByText('結果')).toBeVisible()
    await expect(canvas.getByText('完全')).toBeVisible()
    await expect(canvas.getByText('未解除')).toHaveAttribute(
      'data-variant',
      'err',
    )
    await expect(canvas.getAllByText('スクランブル残存')).toHaveLength(2)
  },
}

export const 尻切れでスクランブルも残った: Story = {
  args: {
    detail: { ...detail('1247'), leftScrambled: true },
    playback: planned({ standing: 'cutShort', showsAsAWholeRecording: false }),
  },
  play: async ({ canvasElement }) => {
    const band = within(bandIn(canvasElement) as HTMLElement)

    await expect(band.getByRole('heading', { name: '尻切れ' })).toBeVisible()

    const unresolved = band.getByText('スクランブル残存')

    await expect(unresolved).toBeVisible()
    await expect(unresolved.closest('[data-slot="badge"]')).toHaveAttribute(
      'data-variant',
      'err',
    )

    await expect(band.queryByText('未解除')).toBeNull()
  },
}

export const スクランブルを解除した録画: Story = {
  args: {
    detail: {
      ...detail('0906'),
      leftScrambled: false,
      scramble: undefined,
      quality: { measured: true, level: 'good', detail: 'ドロップ 0' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(bandIn(canvasElement)).toBeNull()
    await expect(canvas.queryByText('スクランブルが解けていません')).toBeNull()

    await userEvent.click(canvas.getByText('技術情報'))

    await expect(canvas.getByText('良好')).toBeVisible()
    await expect(canvas.queryByText('視聴不可')).toBeNull()
    await expect(canvas.queryByText('未解除')).toBeNull()
    await expect(canvas.queryByText('スクランブル残存')).toBeNull()
  },
}

const NOTHING_WRITTEN = refused('nothingToPlay')

export const 失敗: Story = {
  args: { detail: detail('1239'), playback: NOTHING_WRITTEN },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText('再生できるものがありません')).toBeVisible()
    await expect(canvas.queryByText('再生できません')).toBeNull()
  },
}

export const 中身のある失敗は再生できる: Story = {
  args: {
    detail: {
      ...detail('1239'),
      outcomeBody: '書けた尺 28:00 / 予定 30:00 · 欠け 1:52 · 3.4 GB',
      stopReason: undefined,
      scramble: undefined,
      failureReason: { title: '書けた尺が予定に届かなかった' },
      interruptions: {
        main: '中断 1 回 / 再開 1 回',
        sub: '欠け 00:10 から 112.0 秒',
      },
      qualitySpots: [{ at: '0:10:00', packets: '欠け 112.0 秒', second: 600 }],
    },
    playback: planned({ standing: 'failed', showsAsAWholeRecording: false }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const band = bandIn(canvasElement) as HTMLElement

    await expect(within(band).getByText('失敗')).toBeVisible()
    await expect(
      within(band).getByText(/書けた尺 28:00 \/ 予定 30:00 · 欠け 1:52/),
    ).toBeVisible()
    await expect(canvas.queryByText('再生できません')).toBeNull()
    await expect(canvasElement.querySelector('video')).not.toBeNull()
  },
}

export const 失敗の理由は分類と気づいた時刻で出る: Story = {
  args: { detail: detail('1239'), playback: NOTHING_WRITTEN },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText('スクランブル解除失敗')).toBeVisible()
    await expect(
      canvas.getByText(saying('閾値を超えた残存パケットを検出しました。')),
    ).toBeVisible()
    await expect(canvas.getByText('08/02 00:15')).toBeVisible()
  },
}

function failed(
  title: string,
  body?: string,
  playback: PlaybackRead = planned({ standing: 'failed' }),
): Story {
  return {
    args: {
      detail: {
        ...detail('1239'),
        stopReason: undefined,
        scramble: undefined,
        failureReason: { title, body },
      },
      playback,
    },
    play: async ({ canvasElement }) => {
      await expect(within(canvasElement).getByText(title)).toBeVisible()
    },
  }
}

export const 予定に届かなかった失敗: Story =
  failed('書けた尺が予定に届かなかった')

export const 何も残らなかった失敗: Story = failed(
  '0 バイトで終わった',
  '録画ファイルは残っていますが、中身がありません。',
  NOTHING_WRITTEN,
)

export const 大きさを観測できなかった失敗: Story = failed(
  'ファイルの大きさを観測できなかった',
  '録画ファイルの大きさを確かめられないまま終わりました。',
  refused('outOfReach'),
)

export const 尺のわりに小さい失敗: Story = failed(
  'ファイルが尺のわりに小さい',
  '書けた尺から見込まれる大きさに届きません。',
)

export const 尺のわりに大きい失敗: Story = failed(
  'ファイルが尺のわりに大きい',
  '書けた尺から見込まれる大きさを超えています。',
)

function watchMeta(canvasElement: HTMLElement) {
  return canvasElement.querySelector('[data-slot="watch-meta"]') as HTMLElement
}

export const 局のロゴ: Story = {
  args: { detail: detail('1274') },
  play: async ({ canvasElement }) => {
    const meta = watchMeta(canvasElement)

    await waitFor(() => expect(meta.querySelectorAll('img')).toHaveLength(1))
    await expect(meta.querySelector('img')).toHaveAttribute('alt', '')
    await expect(within(meta).getByText('中央テレビ1')).toBeVisible()
    await expect(within(meta).queryByText('131')).toBeNull()
    await expect(canvasElement.querySelectorAll('img')).toHaveLength(1)
  },
}
export const ロゴをまだ読んでいない局: Story = {
  args: { detail: detail('1270') },
  play: async ({ canvasElement }) => {
    const meta = watchMeta(canvasElement)

    await expect(meta.querySelectorAll('img')).toHaveLength(0)
    await expect(within(meta).getByText('141')).toBeVisible()
    await expect(within(meta).getByText('シティ MX1')).toBeVisible()
  },
}
export const ロゴを放送していない局: Story = {
  args: { detail: detail('0412') },
  play: async ({ canvasElement }) => {
    const meta = watchMeta(canvasElement)

    await expect(meta.querySelectorAll('img')).toHaveLength(0)
    await expect(within(meta).getByText('171')).toBeVisible()
    await expect(within(meta).getByText('湾岸放送1')).toBeVisible()
  },
}
export const ファイル不在: Story = { args: { detail: detail('0731') } }
export const 録画中: Story = {
  args: { detail: detail('1291'), playback: refused('stillRecording') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const remove = canvas.getByRole('button', { name: '削除' })

    await expect(remove).toBeDisabled()
    await expect(remove).toHaveAttribute(
      'title',
      '録画中のため、削除できません。',
    )

    await expect(canvas.getByText('録画中は再生できません')).toBeVisible()

    stopsAsked.length = 0
    await userEvent.click(canvas.getByRole('button', { name: '録画を停止' }))

    const dialog = within(await screen.findByRole('alertdialog'))

    await afterTheArrival(canvasElement)
    await expect(dialog.getByText('夜ふかしラジオ倶楽部')).toBeVisible()
    await expect(
      dialog.getByRole('button', { name: 'キャンセル' }),
    ).toHaveFocus()
    await expect(stopsAsked).toEqual([])

    await userEvent.click(dialog.getByRole('button', { name: '停止する' }))
    await waitFor(() => expect(stopsAsked).toEqual(['1291']))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  },
}
export const 録画中に停止できない: Story = {
  args: {
    detail: detail('1291'),
    playback: refused('stillRecording'),
    onStop: refusingToStop,
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '録画を停止' }),
    )

    const dialog = within(await screen.findByRole('alertdialog'))

    await userEvent.click(dialog.getByRole('button', { name: '停止する' }))
    await expect(await dialog.findByText(STILL_GOING)).toBeVisible()
    await expect(screen.getByRole('alertdialog')).toBeVisible()
  },
}
const answers: { refuse?: () => void } = {}

export const 停止の返事を待つあいだは閉じない: Story = {
  args: {
    detail: detail('1291'),
    playback: refused('stillRecording'),
    onStop: () =>
      new Promise((resolve) => {
        answers.refuse = () => void refusingToStop().then(resolve)
      }),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '録画を停止' }),
    )

    const dialog = within(await screen.findByRole('alertdialog'))

    await userEvent.click(dialog.getByRole('button', { name: '停止する' }))
    await waitFor(() =>
      expect(dialog.getByRole('button', { name: '停止する' })).toBeDisabled(),
    )
    await userEvent.keyboard('{Escape}')
    await expect(screen.getByRole('alertdialog')).toHaveAttribute(
      'data-state',
      'open',
    )

    answers.refuse?.()
    await expect(await dialog.findByText(STILL_GOING)).toBeVisible()

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  },
}
export const 未計測: Story = {
  args: { detail: detail('0412') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText('湾岸放送1')).toBeVisible()
    await expect(
      canvas.queryByRole('link', { name: 'この録画の予約へ' }),
    ).toBeNull()

    await userEvent.click(canvas.getByText('技術情報'))
    await expect(canvas.getAllByText('未計測').length).toBeGreaterThan(0)
    await expect(canvas.queryByText('取りこぼし')).toBeNull()
  },
}
export const 到達できないファイル: Story = {
  args: { detail: detail('1266'), playback: refused('outOfReach') },
}
export const 応答を読めない: Story = {
  args: { detail: detail('1266'), playback: refused('unreadable') },
}
export const 再生できる成果物がない: Story = {
  args: {
    detail: detail('1266'),
    playback: planned({
      standing: 'failed',
      route: 'nothing',
      seeking: undefined,
      transcodes: false,
      showsAsAWholeRecording: false,
    }),
  },
}
export const Range直配信: Story = {
  args: {
    detail: detail('1274'),
    playback: planned({
      route: 'direct',
      seeking: 'byRange',
      canSeek: true,
      transcodes: false,
      bytes: 3_490_550_128,
      artefactCodec: 'h264',
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByText('技術情報'))

    const source = canvas.getByRole('group', { name: '再生ソース' })

    await expect(within(source).getByText(/^H\.264/)).toHaveAttribute(
      'aria-current',
      'true',
    )
  },
}

export const H265のエンコード版を再生できないブラウザ: Story = {
  name: 'H.265のエンコード版を再生できないブラウザ',
  args: {
    detail: detail('1274'),
    playback: planned({ artefactCodec: 'h265' }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByText('技術情報'))

    const source = canvas.getByRole('group', { name: '再生ソース' })

    await expect(within(source).getByText('H.265')).not.toHaveAttribute(
      'aria-current',
    )
    await expect(within(source).getByText(/^元 TS/)).toHaveAttribute(
      'aria-current',
      'true',
    )
  },
}

export const コーデックが分からないエンコード版: Story = {
  args: {
    detail: detail('1274'),
    playback: planned({
      route: 'direct',
      seeking: 'byRange',
      canSeek: true,
      transcodes: false,
      bytes: 3_490_550_128,
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByText('技術情報'))

    const source = canvas.getByRole('group', { name: '再生ソース' })

    await expect(within(source).getByText('エンコード版')).toHaveAttribute(
      'aria-current',
      'true',
    )
  },
}

export const 成果物がある録画は元のままに切り替えられる: Story = {
  args: {
    detail: detail('1274'),
    playback: planned({
      route: 'direct',
      seeking: 'byRange',
      canSeek: true,
      transcodes: false,
      bytes: 3_490_550_128,
      source: 'artefact',
      alternative: 'recording',
    }),
  },
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/recordings/1274' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()

    await userEvent.click(canvas.getByRole('button', { name: '設定' }))

    const sources = await screen.findByRole('group', { name: 'ソース' })

    await afterTheArrival(canvasElement)

    await expect(
      within(sources).getByRole('button', { name: 'エンコード版' }),
    ).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(
      within(sources).getByRole('button', { name: '元のまま' }),
    )

    await expect(router.replace).toHaveBeenCalledWith(
      '/recordings/1274?source=recording',
      { scroll: false },
    )
  },
}

export const 成果物がない録画にソースの行は無い: Story = {
  args: {
    detail: withoutAnArtefact('1266'),
    playback: planned({ source: 'recording' }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('button', { name: '設定' }))

    await expect(
      await screen.findByRole('group', { name: '速度' }),
    ).toBeVisible()
    await expect(screen.queryByRole('group', { name: 'ソース' })).toBeNull()
  },
}

export const サムネイルを作り直す: Story = {
  args: { detail: detail('1274') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    redrawn.length = 0

    const redraw = canvas.getByRole('button', { name: 'サムネイルを再生成' })

    await expect(redraw).toBeEnabled()
    await userEvent.click(redraw)
    await waitFor(() => expect(redrawn).toEqual(['1274']))

    await expect(
      await canvas.findByText(saying('サムネイルを再生成しました。')),
    ).toBeVisible()

    await waitFor(() =>
      expect(
        canvasElement.querySelector('video')?.getAttribute('poster'),
      ).toMatch(/redrawn=\d+$/),
    )

    await userEvent.click(canvas.getByText('技術情報'))
    await expect(canvas.getByText('生成済み')).toBeVisible()
    await expect(
      canvas.getAllByRole('button', { name: 'サムネイルを再生成' }),
    ).toHaveLength(1)
  },
}
export const サムネイルを作り直している最中: Story = {
  args: { detail: detail('1274'), onRemakeThumbnail: stillDrawing },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const redraw = canvas.getByRole('button', { name: 'サムネイルを再生成' })

    await userEvent.click(redraw)

    await waitFor(() => expect(redraw).toHaveAttribute('aria-disabled', 'true'))
  },
}
export const サムネイルを作り直せない: Story = {
  args: { detail: detail('1291'), playback: refused('stillRecording') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const redraw = canvas.getByRole('button', { name: 'サムネイルを再生成' })

    await expect(redraw).toBeDisabled()
    await expect(redraw).toHaveAttribute(
      'title',
      '録画中のため、再生成できません。',
    )
  },
}
export const 作り直せないファイル不在: Story = {
  args: { detail: detail('0731') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const redraw = canvas.getByRole('button', { name: 'サムネイルを再生成' })

    await expect(redraw).toBeDisabled()
    await expect(redraw).toHaveAttribute(
      'title',
      'ファイルが見つからないため、再生成できません。',
    )
  },
}
export const 作り直せない中身なし: Story = {
  args: { detail: { ...detail('1274'), sizeBytes: 0 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const redraw = canvas.getByRole('button', { name: 'サムネイルを再生成' })

    await expect(redraw).toBeDisabled()
    await expect(redraw).toHaveAttribute(
      'title',
      '中身が書かれていないため、再生成できません。',
    )
  },
}
export const 作り直しの操作子を出さない: Story = {
  args: { detail: detail('1239') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.queryByRole('button', { name: 'サムネイルを再生成' }),
    ).toBeNull()
  },
}
export const サムネイルを作り直せなかった: Story = {
  args: { detail: detail('1266'), onRemakeThumbnail: outOfReach },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      canvas.getByRole('button', { name: 'サムネイルを再生成' }),
    )

    await expect(
      await canvas.findByText(
        saying(
          '録画ファイルかサムネイルの保存先に到達できないため、サムネイルを再生成できませんでした。',
        ),
      ),
    ).toBeVisible()
  },
}
export const 作り直しても絵が取れなかった: Story = {
  args: { detail: detail('0412'), onRemakeThumbnail: drewNothing },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      canvas.getByRole('button', { name: 'サムネイルを再生成' }),
    )

    await expect(
      await canvas.findByText(saying('サムネイルを再生成できませんでした。')),
    ).toBeVisible()

    await expect(
      canvasElement.querySelector('video')?.getAttribute('poster'),
    ).not.toMatch(/redrawn=/)
  },
}

export const エンコードを登録する: Story = {
  args: { detail: withoutAnArtefact('1274') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    queued.length = 0

    const encode = canvas.getByRole('button', { name: 'エンコード' })

    await expect(encode).toBeEnabled()
    await userEvent.click(encode)
    await waitFor(() => expect(queued).toEqual([['1274', false]]))
    await expect(
      await canvas.findByText(saying('エンコードを登録しました。')),
    ).toBeVisible()
  },
}

export const エンコードを断られた: Story = {
  args: { detail: withoutAnArtefact('1274'), onQueueEncode: alreadyEncoded },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('button', { name: 'エンコード' }))
    await expect(
      await canvas.findByText(
        saying('この録画はすでにエンコード済みのため、登録できませんでした。'),
      ),
    ).toBeVisible()
  },
}

export const エンコードの保存先がない: Story = {
  args: { detail: withoutAnArtefact('1274'), encodeMaking: NO_ENCODE_MAKING },
  play: async ({ canvasElement }) => {
    const encode = within(canvasElement).getByRole('button', {
      name: 'エンコード',
    })

    await expect(encode).toBeDisabled()
    await expect(encode).toHaveAttribute(
      'title',
      '保存先がないため、エンコードできません。',
    )
  },
}

export const 録画中はエンコードできない: Story = {
  args: { detail: detail('1291') },
  play: async ({ canvasElement }) => {
    const encode = within(canvasElement).getByRole('button', {
      name: 'エンコード',
    })

    await expect(encode).toBeDisabled()
    await expect(encode).toHaveAttribute(
      'title',
      '録画中のため、エンコードできません。',
    )
  },
}

function encodeRow(canvasElement: HTMLElement) {
  const label = within(canvasElement).getByText('エンコード', {
    selector: 'span',
  })

  return within(label.parentElement as HTMLElement)
}

function encodeRowStory(
  standing: EncodeStanding,
  job: EncodeJob,
  main: string,
  sub: string | undefined,
  cancels: boolean,
): Story {
  return {
    args: { detail: { ...detail('1274'), encode: standing }, encodeJob: job },
    play: async ({ canvasElement }) => {
      await userEvent.click(within(canvasElement).getByText('技術情報'))

      const row = encodeRow(canvasElement)

      await expect(row.getByText(main)).toBeVisible()

      if (sub) {
        await expect(row.getByText(sub)).toBeVisible()
      }

      if (cancels) {
        await expect(row.getByRole('button', { name: '中止' })).toBeVisible()
      } else {
        await expect(row.queryByRole('button', { name: '中止' })).toBeNull()
      }

      await expect(
        canvasElement.querySelector('[role="progressbar"]'),
      ).toBeNull()
    },
  }
}

export const エンコードの行は視聴者を待つジョブを言う: Story = encodeRowStory(
  'queued',
  WAITING_FOR_A_VIEWER_JOB,
  '待機中',
  '視聴者待ち',
  true,
)

export const エンコードの行は失敗の分類を言う: Story = encodeRowStory(
  'failed',
  FAILED_JOB,
  '失敗',
  'ffmpeg 非0終了',
  false,
)

export const エンコードの行は中止されたジョブを言う: Story = encodeRowStory(
  'notEncoded',
  CANCELLED_JOB,
  '中止',
  undefined,
  false,
)

export const 完了のあとに中止したジョブがあっても完了と言う: Story =
  encodeRowStory('completed', CANCELLED_JOB, '完了', undefined, false)

export const エンコードの行は自動実行の対象外と言う: Story = {
  args: {
    detail: {
      ...detail('1274'),
      encode: 'notEncoded' as const,
      encodeWhenRecorded: false,
    },
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByText('技術情報'))

    const row = encodeRow(canvasElement)

    await expect(row.getByText('対象外')).toBeVisible()
    await expect(row.queryByText('未実施')).toBeNull()
  },
}

export const エンコードの行は順番を待つ録画を対象外と言わない: Story = {
  args: { detail: withoutAnArtefact('1274') },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByText('技術情報'))

    const row = encodeRow(canvasElement)

    await expect(row.getByText('未実施')).toBeVisible()
    await expect(row.queryByText('対象外')).toBeNull()
  },
}

export const エンコードの行から実行中のジョブを中止する: Story = {
  args: {
    detail: { ...detail('1274'), encode: 'running' },
    encodeJob: RUNNING_JOB,
  },
  play: async ({ canvasElement }) => {
    calledOff.length = 0

    await userEvent.click(within(canvasElement).getByText('技術情報'))

    const row = encodeRow(canvasElement)

    await expect(row.getByText('実行中')).toBeVisible()
    await expect(row.queryByText(/%/)).toBeNull()
    await userEvent.click(row.getByRole('button', { name: '中止' }))

    const dialog = within(await screen.findByRole('alertdialog'))

    await afterTheArrival(canvasElement)

    await expect(dialog.getByText('週末キッチンの手帖')).toBeVisible()
    await expect(calledOff).toEqual([])
    await userEvent.click(dialog.getByRole('button', { name: '中止する' }))
    await waitFor(() => expect(calledOff).toEqual([RUNNING_JOB.id]))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  },
}

export const 延長された録画: Story = {
  args: {
    detail: {
      ...detail('1274'),
      recordedRange: '2026/08/09(土) 23:00 — 23:40(延長 +10 分)',
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(watchMeta(canvasElement)).getByText(
        '2026/08/09(土) 23:00 — 23:40(延長 +10 分)',
      ),
    ).toBeVisible()
  },
}

export const 失敗した録画にエンコードの操作子を出さない: Story = {
  args: { detail: detail('1239') },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole('button', { name: 'エンコード' }),
    ).toBeNull()
  },
}

export const 成果物がある録画は再エンコードと言う: Story = {
  args: { detail: detail('1274') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    queued.length = 0

    await expect(
      canvas.queryByRole('button', { name: 'エンコード' }),
    ).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: '再エンコード' }))

    const dialog = await screen.findByRole('alertdialog', {
      name: '再エンコード',
    })

    await afterTheArrival(canvasElement)

    await expect(
      within(dialog).getByText(
        saying('いまのエンコード版は新しいものに置き換わります。'),
      ),
    ).toBeVisible()
    await expect(
      dialog.querySelector('[data-slot="encode-making"]'),
    ).toHaveTextContent(
      /コーデックH\.265解像度ソースのままフレームレート60p保存先encodes$/,
    )
    await expect(queued).toEqual([])

    await userEvent.click(
      within(dialog).getByRole('button', { name: '再エンコードする' }),
    )
    await waitFor(() => expect(queued).toEqual([['1274', true]]))
    await expect(
      await canvas.findByText(saying('再エンコードを登録しました。')),
    ).toBeVisible()
  },
}

export const 成果物がない録画はこれまでどおり登録する: Story = {
  args: { detail: withoutAnArtefact('1274') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    queued.length = 0

    await userEvent.click(canvas.getByRole('button', { name: 'エンコード' }))
    await waitFor(() => expect(queued).toEqual([['1274', false]]))
    await expect(screen.queryByRole('dialog')).toBeNull()
    await expect(
      await canvas.findByText(saying('エンコードを登録しました。')),
    ).toBeVisible()
  },
}

const THE_ACTIONS = [
  '外部プレイヤーで再生',
  'エンコード',
  'サムネイルを再生成',
  '削除',
]

export const 操作は題と値の下に横1行: Story = {
  args: { detail: withoutAnArtefact('1274') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const drawn = THE_ACTIONS.map((name) =>
      canvas.getByRole('button', { name }).getBoundingClientRect(),
    )

    await expect(new Set(drawn.map((box) => Math.round(box.top))).size).toBe(1)

    for (const [at, box] of drawn.entries()) {
      if (at > 0) {
        await expect(box.left).toBeGreaterThan(drawn[at - 1].right)
      }
    }

    const title = canvas.getByRole('heading', { level: 1 })
    const info = drawnAs(canvasElement, 'recording-info')
    const meta = canvasElement.querySelector<HTMLElement>(
      '[data-slot="recording-info"] [data-slot="watch-meta"]',
    )!

    await expect(title.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      drawn[0].top,
    )
    await expect(meta.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      drawn[0].top,
    )
    await expect(
      Math.abs(
        title.parentElement!.getBoundingClientRect().right -
          info.getBoundingClientRect().right,
      ),
    ).toBeLessThan(1)

    for (const name of THE_ACTIONS) {
      await expect(
        canvas.getByRole('button', { name }).querySelector('svg'),
      ).not.toBeNull()
    }

    await expect(canvas.getByRole('button', { name: '削除' })).toHaveAttribute(
      'data-variant',
      'danger',
    )

    for (const [name, variant] of [
      ['外部プレイヤーで再生', 'play'],
      ['エンコード', 'process'],
      ['サムネイルを再生成', 'redo'],
    ]) {
      await expect(canvas.getByRole('button', { name })).toHaveAttribute(
        'data-variant',
        variant,
      )
    }

    for (const name of THE_ACTIONS) {
      await standsOnAGround(canvas.getByRole('button', { name }))
    }
  },
}

export const 記録の値は札で言う: Story = {
  args: { detail: detail('1274') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByText('技術情報'))
    await afterTheArrival(canvasElement)

    const pillOf = (said: string): HTMLElement => {
      const pill = canvas.getByText(said).closest('[data-slot="badge"]')

      if (!(pill instanceof HTMLElement)) {
        throw new Error(`${said} is not said in a pill`)
      }

      return pill
    }

    const said = ['完全', '完了', '生成済み', '良好']

    for (const pill of said.map(pillOf)) {
      const drawn = getComputedStyle(pill)

      await expect(drawn.backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
    }

    const measured = said.map((words) => {
      const pill = pillOf(words)

      return {
        words,
        height: pill.getBoundingClientRect().height,
        connected: pill.isConnected,
      }
    })

    await expect(
      new Set(measured.map(({ height }) => Math.round(height))).size,
      measured
        .map(
          ({ words, height, connected }) =>
            `${words} ${height}px ${connected ? 'connected' : 'detached'}`,
        )
        .join(', '),
    ).toBe(1)
  },
}

const ENCODED_AND_RECORDED = planned({
  route: 'direct',
  seeking: 'byRange',
  canSeek: true,
  transcodes: false,
  source: 'artefact',
  alternative: 'recording',
})

const THE_RECORDING_ITSELF_BY_TICKET =
  /^https?:\/\/ticket:a-ticket-that-lapses@[^/]+\/api\/videos\/1274\?source=recording$/

const THE_ARTEFACT_BY_TICKET =
  /^https?:\/\/ticket:a-ticket-that-lapses@[^/]+\/api\/videos\/1274\?source=artefact$/

const THE_RECORDING_ITSELF_NAMED_BY_ITS_TITLE = namedWithTheTicket(
  '/api/videos/1274',
  'a-ticket-that-lapses',
  `${detail('1274').title}.ts`,
  '?source=recording',
)

const THE_ARTEFACT_NAMED_BY_ITS_TITLE = namedWithTheTicket(
  '/api/videos/1274',
  'a-ticket-that-lapses',
  `${detail('1274').title}.mp4`,
  '?source=artefact',
)

export const 外部プレイヤーはエンコード済みと元のままから選ぶ: Story = {
  args: { detail: detail('1274'), playback: ENCODED_AND_RECORDED },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(await openTheHandoverMenu(canvasElement)).toBeVisible()
    await expect(whatIsHanded()).toEqual(['エンコード版', '元のまま3.4 GB'])
    await expect(waysToHandOver()).toEqual(['URL をコピー'])
    await expect(
      screen.getByRole('menuitemradio', { name: 'エンコード版' }),
    ).toBeChecked()

    await userEvent.click(
      screen.getByRole('menuitemradio', { name: /^元のまま/ }),
    )
    await expect(screen.getByRole('menu')).toBeVisible()
    await expect(
      screen.getByRole('menuitemradio', { name: /^元のまま/ }),
    ).toBeChecked()

    const copied = await whatWasCopied(async (taken) => {
      await pressInTheHandoverMenu(canvasElement, 'URL をコピー')
      await waitFor(() => expect(taken).toHaveLength(1))
    })

    await expect(copied[0]).toMatch(THE_RECORDING_ITSELF_BY_TICKET)
    await expect(
      await canvas.findByText(saying('URL をコピーしました。')),
    ).toBeVisible()
  },
}

export const 外部プレイヤーにエンコード済みを渡す: Story = {
  args: { detail: detail('1274'), playback: ENCODED_AND_RECORDED },
  play: async ({ canvasElement }) => {
    const copied = await whatWasCopied(async (taken) => {
      await pressInTheHandoverMenu(canvasElement, 'URL をコピー')
      await waitFor(() => expect(taken).toHaveLength(1))
    })

    await expect(copied[0]).toMatch(THE_ARTEFACT_BY_TICKET)
  },
}

export const 成果物が無い録画は外部プレイヤーに元のままだけ: Story = {
  args: {
    detail: withoutAnArtefact('1274'),
    playback: planned({ source: 'recording' }),
  },
  play: async ({ canvasElement }) => {
    const menu = await openTheHandoverMenu(canvasElement)

    await expect(menu).toBeVisible()
    await expect(whatIsHanded()).toEqual(['元のまま3.4 GB'])
    await expect(screen.getByRole('menuitemradio')).toBeChecked()
    await expect(menu.textContent).toBe('元のまま3.4 GBURL をコピー')
    await closeTheHandoverMenu()
  },
}

export const Mac_では_Infuse_で開く: Story = {
  args: { detail: detail('1274'), playback: ENCODED_AND_RECORDED },
  beforeEach: browsingAs(A_MAC),
  play: async ({ canvasElement }) => {
    await expect(await openTheHandoverMenu(canvasElement)).toBeVisible()
    await expect(waysToHandOver()).toEqual(['Infuse で再生', 'URL をコピー'])

    const left = await whereItLeftFor(async (sent) => {
      await pressInTheHandoverMenu(canvasElement, 'Infuse で再生')
      await waitFor(() => expect(sent).toHaveLength(1))
    })

    await expect(
      handedTo('infuse://x-callback-url/play?url=', left[0]),
    ).toMatch(THE_ARTEFACT_NAMED_BY_ITS_TITLE)
  },
}

export const URL_をコピーできなかったらその場で言う: Story = {
  args: { detail: detail('1274'), playback: ENCODED_AND_RECORDED },
  play: async ({ canvasElement }) => {
    const copied = await whatWasCopied(async () => {
      await pressInTheHandoverMenu(canvasElement, 'URL をコピー')
      await expect(
        await within(canvasElement).findByText(
          saying('URL をコピーできませんでした。'),
        ),
      ).toBeVisible()
    }, false)

    await expect(copied).toEqual([])
  },
}

export const iPadでも同じシリーズの回を畳める: Story = {
  name: 'iPadでも同じシリーズの回を畳める',
  args: { detail: detail('1274'), episodes: KITCHEN_EPISODES },
  parameters: { screen: { width: 1180, height: 820 } },
  beforeEach: () => {
    document.cookie = forgettingCookie(RECORDING_SERIES_FOLDED)

    return () => {
      document.cookie = forgettingCookie(RECORDING_SERIES_FOLDED)
    }
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const fold = canvas.getByRole('button', { name: SERIES_FOLD })
    const column = seriesColumn(canvasElement)

    await expect(within(column).getAllByRole('link')).toHaveLength(7)

    await userEvent.click(fold)

    await waitFor(async () => {
      await expect(within(column).queryAllByRole('link')).toHaveLength(0)
    })
    await expect(fold).toBeVisible()

    await userEvent.click(fold)

    await waitFor(async () => {
      await expect(within(column).getAllByRole('link')).toHaveLength(7)
    })
  },
}

export const iPad_の横でも操作は横1行: Story = {
  name: 'iPad の横でも操作は横1行',
  args: { detail: withoutAnArtefact('1274') },
  parameters: { screen: { width: 1180, height: 820 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const drawn = THE_ACTIONS.map((name) =>
      canvas.getByRole('button', { name }).getBoundingClientRect(),
    )

    await expect(new Set(drawn.map((box) => Math.round(box.top))).size).toBe(1)
  },
}

export const iPad_の縦では操作を二列に並べて重ねない: Story = {
  name: 'iPad の縦では操作を二列に並べて重ねない',
  args: { detail: withoutAnArtefact('1274') },
  parameters: { screen: { width: 768, height: 1024 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const drawn = THE_ACTIONS.map((name) =>
      canvas.getByRole('button', { name }).getBoundingClientRect(),
    )

    await expect(new Set(drawn.map((box) => Math.round(box.width))).size).toBe(
      1,
    )
    await expect(new Set(drawn.map((box) => Math.round(box.top))).size).toBe(2)

    for (const [nth, one] of drawn.entries()) {
      for (const other of drawn.slice(nth + 1)) {
        await expect(
          one.right <= other.left ||
            other.right <= one.left ||
            one.bottom <= other.top ||
            other.bottom <= one.top,
        ).toBe(true)
      }
    }

    for (const name of THE_ACTIONS) {
      await standsOnAGround(canvas.getByRole('button', { name }))
    }
  },
}

export const iPad_では外部プレイヤーのアプリで開く: Story = {
  name: 'iPad では外部プレイヤーのアプリで開く',
  args: { detail: detail('1274'), playback: ENCODED_AND_RECORDED },
  beforeEach: browsingAs(AN_IPAD),
  play: async ({ canvasElement }) => {
    await expect(await openTheHandoverMenu(canvasElement)).toBeVisible()
    await expect(waysToHandOver()).toEqual([
      'VLC で再生',
      'Infuse で再生',
      'URL をコピー',
    ])

    const left = await whereItLeftFor(async (sent) => {
      await pressInTheHandoverMenu(canvasElement, 'VLC で再生')
      await waitFor(() => expect(sent).toHaveLength(1))

      await openTheHandoverMenu(canvasElement)
      await userEvent.click(
        screen.getByRole('menuitemradio', { name: /^元のまま/ }),
      )
      await pressInTheHandoverMenu(canvasElement, 'Infuse で再生')
      await waitFor(() => expect(sent).toHaveLength(2))
    })

    await expect(
      handedTo('vlc-x-callback://x-callback-url/stream?url=', left[0]),
    ).toMatch(THE_ARTEFACT_BY_TICKET)
    await expect(
      handedTo('infuse://x-callback-url/play?url=', left[1]),
    ).toMatch(THE_RECORDING_ITSELF_NAMED_BY_ITS_TITLE)
    await expect(
      within(canvasElement).queryByText(saying('URL をコピーしました。')),
    ).toBeNull()
  },
}

const UPRIGHT = { width: 390, height: 844 }

function drawnAs(canvasElement: HTMLElement, slot: string): HTMLElement {
  const found = canvasElement.querySelector(`[data-slot="${slot}"]`)

  if (!(found instanceof HTMLElement)) {
    throw new Error(`nothing is drawn as ${slot}`)
  }

  return found
}

export const 電話_観た位置で止めて開き最初からを出す: Story = {
  args: {
    detail: detail('1274'),
    playback: planned({ resumeAtSec: 754 }),
  },
  parameters: { screen: UPRIGHT },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const board = drawnAs(canvasElement, 'player')
    const box = board.getBoundingClientRect()

    await expect(box.left).toBe(0)
    await expect(box.width).toBe(window.innerWidth)
    await expect(
      canvasElement.querySelector('[data-slot="top-bar"]'),
    ).not.toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'ライブラリへ' }),
    ).toHaveAttribute('href', '/library')

    const picks = drawnAs(canvasElement, 'picks-up')

    await expect(picks).toBeVisible()
    await expect(picks).toHaveTextContent('12:34 まで観ました')
    await expect(
      within(picks).getByRole('link', { name: '最初から' }),
    ).toHaveAttribute('href', '/recordings/1274?at=0')

    const video = canvasElement.querySelector('video')

    await expect(video?.paused ?? true).toBe(true)
  },
}

export const 電話_検索から開いた録画は同じ検索へ戻る: Story = {
  args: {
    detail: detail('1274'),
    playback: planned({ resumeAtSec: 754 }),
    way: wayBackFrom('search', new URLSearchParams('q=x&page=2')),
  },
  parameters: {
    screen: UPRIGHT,
    nextjs: {
      navigation: {
        pathname: '/search/recordings/1274',
        query: { q: 'x', page: '2' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByRole('link', { name: '検索へ' })).toHaveAttribute(
      'href',
      '/search?q=x&page=2',
    )
    await expect(
      canvas.queryByRole('link', { name: 'ライブラリへ' }),
    ).toBeNull()
    await expect(
      within(drawnAs(canvasElement, 'picks-up')).getByRole('link', {
        name: '最初から',
      }),
    ).toHaveAttribute('href', '/search/recordings/1274?q=x&page=2&at=0')
  },
}

export const 予約の画面から開いた録画は消すと同じ一覧へ戻る: Story = {
  args: {
    detail: detail('1274'),
    way: wayBackFrom('reservations', new URLSearchParams('show=all')),
  },
  parameters: {
    nextjs: {
      navigation: {
        pathname: '/reservations/recordings/1274',
        query: { show: 'all' },
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const router = getRouter()

    router.push.mockClear()
    asked.length = 0

    await userEvent.click(canvas.getByRole('button', { name: '削除' }))

    const dialog = within(await screen.findByRole('alertdialog'))

    await afterTheArrival(canvasElement)

    await userEvent.click(dialog.getByRole('button', { name: '削除する' }))
    await waitFor(() => expect(asked).toEqual(['1274']))
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith('/reservations?show=all'),
    )
    await expect(router.push).not.toHaveBeenCalledWith('/library')
  },
}

export const 電話_値の帯と2列2段の操作: Story = {
  args: { detail: detail('1274') },
  parameters: { screen: UPRIGHT },
  play: async ({ canvasElement }) => {
    const values = drawnAs(canvasElement, 'phone-values')

    await expect(values).toBeVisible()
    await expect(
      [...values.querySelectorAll('dt')].map((one) => one.textContent),
    ).toEqual(['結果', '品質', 'エンコード'])

    const row = drawnAs(canvasElement, 'recording-actions')
    const pressed = [...row.querySelectorAll('button')].filter(
      (one) => one.getBoundingClientRect().width > 0,
    )
    const tops = new Set(
      pressed.map((one) => Math.round(one.getBoundingClientRect().top)),
    )

    await expect(tops.size).toBeLessThanOrEqual(2)

    for (const one of pressed) {
      await expect(one.getBoundingClientRect().right).toBeLessThanOrEqual(
        window.innerWidth,
      )
    }

    await expect(values.getBoundingClientRect().top).toBeLessThan(
      row.getBoundingClientRect().top,
    )
  },
}

const ON_ITS_SIDE = { width: 844, height: 390 }

export const 横向きの電話_映像を窓の高さいっぱいにして右に番組と外部を置く: Story =
  {
    args: {
      detail: detail('1274'),
      playback: planned({ resumeAtSec: 754 }),
    },
    parameters: { screen: ON_ITS_SIDE, coarse: true },
    play: async ({ canvasElement }) => {
      const board = drawnAs(canvasElement, 'player').getBoundingClientRect()
      const strip = drawnAs(canvasElement, 'player-strip')

      await expect(Math.abs(board.height - window.innerHeight)).toBeLessThan(1)
      await expect(board.right).toBeLessThanOrEqual(
        strip.getBoundingClientRect().left + 0.5,
      )
      await expect(
        canvasElement.querySelector('[data-slot="top-bar"]'),
      ).not.toBeVisible()
      await expect(
        canvasElement.querySelector('[data-slot="tab-bar"]'),
      ).not.toBeVisible()
      await expect(
        within(strip)
          .getAllByRole('button')
          .map((one) => one.textContent),
      ).toEqual(['番組', '外部'])

      const picks = drawnAs(canvasElement, 'picks-up-on-the-bar')

      await expect(picks).toBeVisible()
      await expect(picks).toHaveTextContent('12:34 まで観ました')
      await expect(
        within(picks).getByRole('link', { name: '最初から' }),
      ).toHaveAttribute('href', '/recordings/1274?at=0')
      await expect(
        canvasElement.querySelector('[data-slot="picks-up"]'),
      ).toBeNull()
    },
  }

export const 横向きの電話_番組の面に題と値と操作を縦に並べる: Story = {
  args: { detail: detail('1274') },
  parameters: { screen: ON_ITS_SIDE, coarse: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      within(drawnAs(canvasElement, 'player-strip')).getByRole('button', {
        name: '番組',
      }),
    )

    const face = await canvas.findByRole('region', { name: '番組' })
    const dock = drawnAs(canvasElement, 'player-dock')

    await expect(dock.contains(face)).toBe(true)
    await expect(
      within(face).getAllByRole('heading', { level: 2 })[0],
    ).toHaveTextContent(detail('1274').title)

    const values = face.querySelector('[data-slot="phone-values"]')!

    await expect(values).toBeVisible()

    const buttons = [
      ...face.querySelectorAll('[data-slot="action-row"] button'),
    ].filter((one) => one.getBoundingClientRect().width > 0)
    const lefts = new Set(
      buttons.map((one) => Math.round(one.getBoundingClientRect().left)),
    )

    await expect(lefts.size).toBe(1)

    for (const one of buttons) {
      await expect(one.getBoundingClientRect().right).toBeLessThanOrEqual(
        dock.getBoundingClientRect().right,
      )
    }

    await userEvent.click(within(face).getByRole('button', { name: '閉じる' }))
    await waitFor(() =>
      expect(drawnAs(canvasElement, 'player-strip')).toBeVisible(),
    )
  },
}

export const 横向きの電話_外部の面にURLのコピーを出す: Story = {
  args: { detail: detail('1274') },
  parameters: { screen: ON_ITS_SIDE, coarse: true },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(drawnAs(canvasElement, 'player-strip')).getByRole('button', {
        name: '外部',
      }),
    )

    const face = await within(canvasElement).findByRole('region', {
      name: '外部',
    })

    await expect(
      within(face).getByRole('button', { name: 'URL をコピー' }),
    ).toBeVisible()
  },
}

const movedTo: [string[], string][] = []

const HDD = 'hdd-00000001'

const WAITING_FOR_HDD: RecordingMove = {
  from: 'primary',
  to: HDD,
  state: 'waiting',
  stopping: false,
}

const MOVING_TO_HDD: RecordingMove = {
  from: 'primary',
  to: HDD,
  state: 'moving',
  stopping: false,
}

const MOVES: RecordingMoves = {
  onPlan: async () => ({ state: 'ok', plan: PLAN_TO_ONE_DISK }),
  onMove: async (ids, to) => {
    movedTo.push([ids, to])

    return { state: 'ok', recordings: ids.length, alreadyThere: 0 }
  },
}

function storedAt(more: Partial<RecordingDetail> = {}): Story['args'] {
  return {
    detail: { ...detail('1274'), ...more },
    disks: THREE_DISKS.disks,
    moves: MOVES,
  }
}

function moveWordsIn(canvasElement: HTMLElement): HTMLElement | undefined {
  return (
    canvasElement.querySelector<HTMLElement>('[data-slot="move-words"]') ??
    undefined
  )
}

function theWayToTheMove(canvasElement: HTMLElement): HTMLElement {
  return within(canvasElement).getByRole('link', { name: '進み具合を見る' })
}

async function theControlsStandTogetherUnderTheWords(
  canvasElement: HTMLElement,
  sentence: string,
): Promise<void> {
  await afterTheArrival(canvasElement)

  const page = canvasElement.ownerDocument.documentElement
  const words = moveWordsIn(canvasElement) as HTMLElement
  const said = words.getBoundingClientRect()
  const way = theWayToTheMove(canvasElement).getBoundingClientRect()
  const stop = within(canvasElement)
    .getByRole('button', { name: '中止' })
    .getBoundingClientRect()

  await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
  await expect([[sentence], sentence.split(/(?=（)/u)]).toContainEqual(
    linesOf(words),
  )
  await expect(way.top).toBeGreaterThanOrEqual(said.bottom)
  await expect(stop.left).toBeGreaterThan(way.right)
  await expect(
    Math.abs((way.top + way.bottom) / 2 - (stop.top + stop.bottom) / 2),
  ).toBeLessThanOrEqual(1)
}

function theWayToTheCheck(canvasElement: HTMLElement): HTMLElement | null {
  return within(canvasElement).queryByRole('link', {
    name: '整合性チェックを見る',
  })
}

const disksRead = fn<(disks: readonly RecordingDisk[] | undefined) => void>()

function Changing(args: ComponentProps<typeof RecordingDetailView>) {
  const [disks, setDisks] = useState(args.disks)

  useEffect(() => {
    disksRead.mockImplementation(setDisks)
  }, [])

  return (
    <RecordingDetailView {...args} disks={disks} moves={disks && args.moves} />
  )
}

const moveRead = fn<(move: RecordingMove | undefined, disk?: string) => void>()

function MovingOn(args: ComponentProps<typeof RecordingDetailView>) {
  const [read, setRead] = useState<Partial<RecordingDetail>>({})

  useEffect(() => {
    moveRead.mockImplementation((move, disk = args.detail.disk) =>
      setRead({ move, disk }),
    )
  }, [args.detail.disk])

  return <RecordingDetailView {...args} detail={{ ...args.detail, ...read }} />
}

function toastOn(canvasElement: HTMLElement): string | undefined {
  const toast = canvasElement.querySelector('[data-slot="toast"]')

  return toast ? plain(toast.textContent) : undefined
}

async function diskRowOf(canvasElement: HTMLElement): Promise<HTMLElement> {
  const canvas = within(canvasElement)

  await userEvent.click(canvas.getByText('技術情報'))

  return canvas.getByText('保存先').parentElement as HTMLElement
}

export const 保存先のある録画: Story = {
  args: storedAt(),
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const row = await diskRowOf(canvasElement)

    await expect(row).toBeVisible()
    await expect(plain(row.textContent)).toBe('保存先primary')
    await expect(toastOn(canvasElement)).toBeUndefined()

    const actions = canvasElement.querySelector(
      '[data-slot="action-row"]',
    ) as HTMLElement

    await expect(
      within(actions)
        .getAllByRole('button')
        .map((one) => plain(one.textContent))
        .slice(-2),
    ).toEqual(['録画を移動', '削除'])
    await expect(
      within(actions).getByRole('button', { name: '録画を移動' }),
    ).toHaveAttribute('data-variant', 'process')
  },
}

export const 録画を移動: Story = {
  args: 保存先のある録画.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    movedTo.length = 0
    await afterTheArrival(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: '録画を移動' }))

    const dialog = await screen.findByRole('dialog', { name: '録画を移動' })

    await afterTheArrival(canvasElement)
    await expect(
      [
        ...dialog.querySelectorAll(
          '[data-slot="dialog-description"] [data-slot="sentences"] > span',
        ),
      ].map((one) => plain(one.textContent)),
    ).toEqual([
      'この録画（3.4 GB）を移動します。',
      '番組の録画中は待ち、終わってから移動します。',
    ])
    await expect(
      plain(
        within(dialog).getByRole('combobox', { name: '移動先' }).textContent,
      ),
    ).toBe('hdd（空き 797 GB）')
    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await waitFor(() => expect(movedTo).toEqual([[['1274'], HDD]]))
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  },
}

export const 録画を移動する対話を開いたところ: Story = {
  args: 保存先のある録画.args,
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '録画を移動' }),
    )
    await expect(
      await screen.findByRole('dialog', { name: '録画を移動' }),
    ).toBeVisible()
  },
}

export const 移動を待っている録画: Story = {
  args: storedAt({ move: WAITING_FOR_HDD }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    const said = moveWordsIn(canvasElement)
    const press = canvas.getByRole('button', { name: '録画を移動' })

    await expect(said).toBeVisible()
    await expect(said).toHaveAttribute('data-tone', 'waiting')
    await expect(plain(said?.textContent ?? '')).toBe(
      'この録画は hdd への移動を待っています',
    )
    await expect(theWayToTheMove(canvasElement)).toHaveAttribute(
      'href',
      '/settings/storage',
    )
    await expect(canvas.getByRole('button', { name: '中止' })).toHaveAttribute(
      'data-variant',
      'danger',
    )
    await expect(press).toHaveAttribute('aria-disabled', 'true')
    await expect(press).toHaveAttribute('aria-describedby', said?.id)
    await userEvent.click(press)
    await expect(screen.queryByRole('dialog')).toBeNull()
    await expect(canvas.getByRole('button', { name: '削除' })).toBeEnabled()
  },
}

export const 画面から移動を中止する: Story = {
  args: storedAt({ move: MOVING_TO_HDD }),
  render: (args) => <MovingOn {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    moveCalledOff.mockClear()
    await afterTheArrival(canvasElement)

    const stop = canvas.getByRole('button', { name: '中止' })

    await expect(stop).toHaveAttribute('aria-disabled', 'false')
    await expect(stop).toHaveAttribute(
      'aria-describedby',
      moveWordsIn(canvasElement)?.id,
    )
    await userEvent.click(stop)
    await waitFor(() => expect(moveCalledOff).toHaveBeenCalledWith('1274'))
    moveRead({ ...MOVING_TO_HDD, stopping: true })
    await waitFor(() =>
      expect(plain(moveWordsIn(canvasElement)?.textContent ?? '')).toBe(
        'この録画の移動を中止しています（終わるまで削除できません）',
      ),
    )
    await expect(stop).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(stop)
    await expect(moveCalledOff).toHaveBeenCalledTimes(1)
    moveRead(undefined)
    await waitFor(() => expect(moveWordsIn(canvasElement)).toBeUndefined())
    await expect(
      canvas.getByRole('button', { name: '録画を移動' }),
    ).toHaveFocus()
    await expect(toastOn(canvasElement)).toBeUndefined()
  },
}

async function theMoveIsSaidToBeOver(
  canvasElement: HTMLElement,
  disk: string,
): Promise<void> {
  await waitFor(() =>
    expect(moveWordsIn(canvasElement)).toHaveAttribute('data-tone', 'ok'),
  )

  const canvas = within(canvasElement)
  const said = moveWordsIn(canvasElement) as HTMLElement

  await expect(said).toBeVisible()
  await expect(plain(said.textContent)).toBe(
    `この録画を ${disk} へ移動しました`,
  )
  await expect(said.closest('[aria-live="polite"]')).not.toBeNull()
  await expect(said.querySelector('[data-slot="spinner"]')).toBeNull()
  await expect(
    canvas.queryByRole('link', { name: '進み具合を見る' }),
  ).toBeNull()
  await expect(canvas.queryByRole('button', { name: '中止' })).toBeNull()
  await expect(canvas.getByRole('button', { name: '削除' })).toBeEnabled()
}

const BACK_TO_PRIMARY: RecordingMove = {
  from: HDD,
  to: 'primary',
  state: 'waiting',
  stopping: false,
}

const PRIMARY_TAKES_RECORDINGS = THREE_DISKS.disks.map((one) =>
  one.name === 'primary'
    ? { ...one, state: 'inUse' as const, inUse: true }
    : one,
)

export const 移動が終わったら移動先を言う: Story = {
  args: {
    ...storedAt({ move: WAITING_FOR_HDD }),
    disks: PRIMARY_TAKES_RECORDINGS,
  },
  render: (args) => <MovingOn {...args} />,
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const said = moveWordsIn(canvasElement)

    moveRead(MOVING_TO_HDD)
    await waitFor(() => expect(said).toHaveAttribute('data-tone', 'working'))
    moveRead(undefined, HDD)
    await theMoveIsSaidToBeOver(canvasElement, 'hdd')
    await expect(moveWordsIn(canvasElement)).toBe(said)
    await expect(toastOn(canvasElement)).toBeUndefined()
    await expect(
      within(canvasElement).getByRole('button', { name: '録画を移動' }),
    ).toHaveAttribute('aria-disabled', 'false')
    await expect(
      plain((await diskRowOf(canvasElement)).textContent ?? ''),
    ).toBe('保存先hdd')

    moveRead(undefined, HDD)
    await afterTheArrival(canvasElement)
    await theMoveIsSaidToBeOver(canvasElement, 'hdd')

    moveRead(BACK_TO_PRIMARY, HDD)
    await waitFor(() => expect(said).toHaveAttribute('data-tone', 'waiting'))
    await expect(plain(said?.textContent ?? '')).toBe(
      'この録画は primary への移動を待っています',
    )
    moveRead(undefined, HDD)
    await waitFor(() => expect(moveWordsIn(canvasElement)).toBeUndefined())
  },
}

export const 移動先に移ったあとで中止した: Story = {
  args: {
    ...storedAt({ move: MOVING_TO_HDD }),
    disks: PRIMARY_TAKES_RECORDINGS,
  },
  render: (args) => <MovingOn {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    moveCalledOff.mockClear()
    await afterTheArrival(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: '中止' }))
    await waitFor(() => expect(moveCalledOff).toHaveBeenCalledWith('1274'))
    moveRead({ ...MOVING_TO_HDD, stopping: true }, HDD)
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: '中止' })).toHaveAttribute(
        'aria-disabled',
        'true',
      ),
    )
    moveRead(undefined, HDD)
    await theMoveIsSaidToBeOver(canvasElement, 'hdd')
    await expect(
      canvas.getByRole('button', { name: '録画を移動' }),
    ).toHaveFocus()
  },
}

const deletedAfterAll = fn<() => void>()

function WithAStandingToast(args: ComponentProps<typeof RecordingDetailView>) {
  const say = useToast()

  useEffect(() => {
    say({
      text: '録画を削除しました',
      action: { label: '元に戻す', onPress: () => undefined },
      onExpire: deletedAfterAll,
    })
  }, [say])

  return <MovingOn {...args} />
}

export const 移動が終わっても出ている知らせは残る: Story = {
  args: storedAt({ move: MOVING_TO_HDD }),
  render: (args) => <WithAStandingToast {...args} />,
  play: async ({ canvasElement }) => {
    deletedAfterAll.mockClear()
    await waitFor(() =>
      expect(toastOn(canvasElement)).toBe('録画を削除しました元に戻す'),
    )
    moveRead(undefined, HDD)
    await theMoveIsSaidToBeOver(canvasElement, 'hdd')
    await expect(toastOn(canvasElement)).toBe('録画を削除しました元に戻す')
    await expect(deletedAfterAll).not.toHaveBeenCalled()
  },
}

export const 横向きの電話_移動が終わったあとに開いた番組の面でも移動先を言う: Story =
  {
    args: storedAt({ move: MOVING_TO_HDD }),
    render: (args) => <MovingOn {...args} />,
    parameters: { screen: ON_ITS_SIDE, coarse: true },
    play: async ({ canvasElement }) => {
      await afterTheArrival(canvasElement)
      moveRead(undefined, HDD)
      await waitFor(() =>
        expect(moveWordsIn(canvasElement)).toHaveAttribute('data-tone', 'ok'),
      )
      await userEvent.click(
        within(drawnAs(canvasElement, 'player-strip')).getByRole('button', {
          name: '番組',
        }),
      )

      const face = await within(canvasElement).findByRole('region', {
        name: '番組',
      })

      await theMoveIsSaidToBeOver(face, 'hdd')
    },
  }

export const 移動できなかったときは移動したと言わない: Story = {
  args: storedAt({ move: MOVING_TO_HDD }),
  render: (args) => <MovingOn {...args} />,
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    moveRead({ ...MOVING_TO_HDD, state: 'failed', reason: 'other' }, HDD)
    await waitFor(() =>
      expect(moveWordsIn(canvasElement)).toHaveAttribute('data-tone', 'failed'),
    )
    moveRead(undefined, HDD)
    await waitFor(() => expect(moveWordsIn(canvasElement)).toBeUndefined())
    await expect(toastOn(canvasElement)).toBeUndefined()
  },
}

export const 中止している録画: Story = {
  args: storedAt({ move: { ...MOVING_TO_HDD, stopping: true } }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    const said = moveWordsIn(canvasElement)

    await expect(said?.querySelector('[data-slot="spinner"]')).toBeVisible()
    await expect(plain(said?.textContent ?? '')).toBe(
      'この録画の移動を中止しています（終わるまで削除できません）',
    )
    await expect(canvas.getByRole('button', { name: '中止' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(canvas.getByRole('button', { name: '削除' })).toBeDisabled()
  },
}

export const ディスクを読めなくても移動は中止できる: Story = {
  args: {
    ...storedAt({ move: WAITING_FOR_HDD }),
    disks: undefined,
    moves: undefined,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    moveCalledOff.mockClear()
    await afterTheArrival(canvasElement)
    await expect(plain(moveWordsIn(canvasElement)?.textContent ?? '')).toBe(
      'この録画は hdd への移動を待っています',
    )
    await expect(
      canvas.queryByRole('button', { name: '録画を移動' }),
    ).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: '中止' }))
    await waitFor(() => expect(moveCalledOff).toHaveBeenCalledWith('1274'))
  },
}

export const 画面からの中止を断られた: Story = {
  args: {
    ...storedAt({ move: WAITING_FOR_HDD }),
    onCallOffMove: fn<(id: string) => Promise<StorageWrite>>(async () => ({
      state: 'rejected',
      message: 'driver に接続できないため、中止できませんでした。',
    })),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: '中止' }))
    await expect(
      await canvas.findByText(
        saying('driver に接続できないため、中止できませんでした。'),
      ),
    ).toBeVisible()
  },
}

export const 対話を開いたあとにディスクを読めなくなっても対話は残る: Story = {
  args: storedAt(),
  render: (args) => <Changing {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    movedTo.length = 0
    await afterTheArrival(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: '録画を移動' }))

    const dialog = await screen.findByRole('dialog', { name: '録画を移動' })

    disksRead(undefined)
    await waitFor(() =>
      expect(
        canvas.queryByRole('button', { name: '録画を移動', hidden: true }),
      ).toBeNull(),
    )
    await expect(dialog).toBeVisible()
    await userEvent.click(
      within(dialog).getByRole('button', { name: '移動する' }),
    )
    await waitFor(() => expect(movedTo).toEqual([[['1274'], HDD]]))
  },
}

export const 移動中の録画は削除を押せない: Story = {
  args: storedAt({ move: MOVING_TO_HDD }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)

    const said = moveWordsIn(canvasElement)

    await expect(said).toBeVisible()
    await expect(said).toHaveAttribute('data-tone', 'working')
    await expect(plain(said?.textContent ?? '')).toBe(
      'この録画を hdd へ移動中（終わるまで削除できません）',
    )
    await expect(
      canvas.getByRole('button', { name: '録画を移動' }),
    ).toHaveAttribute('aria-disabled', 'true')

    const remove = canvas.getByRole('button', { name: '削除' })

    await expect(remove).toBeDisabled()
    await expect(remove).toHaveAttribute(
      'title',
      '移動中のため、削除できません。',
    )
    await expect(
      plain((await diskRowOf(canvasElement)).textContent ?? ''),
    ).toBe('保存先primaryこの録画を hdd へ移動中')
  },
}

export const 移動できなかった録画: Story = {
  args: storedAt({
    move: {
      from: 'primary',
      to: HDD,
      state: 'failed',
      reason: 'noRoomLeft',
      stopping: false,
    },
  }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const why = '移動先の空きが足りないため、hdd へ移動できませんでした'

    await afterTheArrival(canvasElement)

    const said = moveWordsIn(canvasElement)

    await expect(said).toBeVisible()
    await expect(said).toHaveAttribute('data-tone', 'failed')
    await expect(plain(said?.textContent ?? '')).toBe(why)
    await expect(theWayToTheCheck(canvasElement)).toBeNull()
    await expect(
      plain((await diskRowOf(canvasElement)).textContent ?? ''),
    ).toBe(`保存先primary${why}`)
    await expect(canvas.getByRole('button', { name: '削除' })).toBeEnabled()
    await userEvent.click(canvas.getByRole('button', { name: '録画を移動' }))
    await expect(
      await screen.findByRole('dialog', { name: '録画を移動' }),
    ).toBeVisible()
  },
}

const NOT_FINISHED =
  '移動先へコピーしたファイルが見つからないため、hdd への移動を終えられませんでした'

export const 移動先にあるのに移動を終えられなかった録画: Story = {
  args: storedAt({
    disk: HDD,
    move: { ...MOVING_TO_HDD, state: 'failed', reason: 'targetNotInPlace' },
  }),
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const said = moveWordsIn(canvasElement)

    await expect(said).toHaveAttribute('data-tone', 'failed')
    await expect(plain(said?.textContent ?? '')).toBe(NOT_FINISHED)
    await expect(
      plain((await diskRowOf(canvasElement)).textContent ?? ''),
    ).toBe(`保存先hdd${NOT_FINISHED}`)
  },
}

const A_FILE_OF_NO_RECORDING =
  'hdd に、どの録画のものでもない同じ名前のファイルがあるため、移動できませんでした'

async function theFileOfNoRecordingIsSaid(
  canvasElement: HTMLElement,
): Promise<DOMRect[]> {
  await afterTheArrival(canvasElement)

  const page = canvasElement.ownerDocument.documentElement
  const said = moveWordsIn(canvasElement) as HTMLElement
  const way = theWayToTheCheck(canvasElement) as HTMLElement

  await expect(said).toHaveAttribute('data-tone', 'failed')
  await expect(plain(said.textContent)).toBe(A_FILE_OF_NO_RECORDING)
  await expect(way).toBeVisible()
  await expect(way).toHaveAttribute('href', '/settings/integrity')
  await expect(
    within(canvasElement).queryByRole('link', { name: '進み具合を見る' }),
  ).toBeNull()
  await expect(
    within(canvasElement).queryByRole('button', { name: '中止' }),
  ).toBeNull()
  await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)

  return [said.getBoundingClientRect(), way.getBoundingClientRect()]
}

export const 移動先に知らないファイルがあって移動できなかった録画: Story = {
  args: storedAt({
    move: {
      from: 'primary',
      to: HDD,
      state: 'failed',
      reason: 'targetHoldsAnotherFile',
      stopping: false,
    },
  }),
  play: async ({ canvasElement }) => {
    const [said, way] = await theFileOfNoRecordingIsSaid(canvasElement)

    await expect(way.left).toBeGreaterThanOrEqual(said.right)
    await expect(way.top).toBeLessThan(said.bottom)
  },
}

export const 移動先を調べられなかった録画: Story = {
  args: {
    ...storedAt(),
    moves: {
      ...MOVES,
      onPlan: async () => ({ state: 'ok', plan: PLAN_ALREADY_MOVING }),
    },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '録画を移動' }),
    )
    await expect(
      await within(canvasElement).findByText(
        saying('もう移動待ちか移動中のため、移動できませんでした。'),
      ),
    ).toBeVisible()
    await expect(screen.queryByRole('dialog')).toBeNull()
  },
}

const BEING_MOVED =
  'この録画は別のディスクへ移動中のため、削除できませんでした。録画の画面の「中止」を押すか、移動が終わってから削除してください。'

async function refusesWhileItMoves(canvasElement: HTMLElement) {
  const router = getRouter()

  router.push.mockClear()
  await afterTheArrival(canvasElement)
  await userEvent.click(
    within(canvasElement).getByRole('button', { name: '削除' }),
  )

  const dialog = within(await screen.findByRole('alertdialog'))

  await userEvent.click(dialog.getByRole('button', { name: '削除する' }))
  await expect(await dialog.findByText(saying(BEING_MOVED))).toBeVisible()
  await expect(screen.queryByText(saying('録画を削除しました'))).toBeNull()
  await expect(router.push).not.toHaveBeenCalled()
}

export const 移動が始まっていて削除を断られた: Story = {
  args: {
    ...storedAt({ move: WAITING_FOR_HDD }),
    onDelete: async () => ({ state: 'rejected', message: BEING_MOVED }),
  },
  play: async ({ canvasElement }) => refusesWhileItMoves(canvasElement),
}

export const 固定したディスクに録れなかった録画: Story = {
  args: storedAt({
    otherDiskReason: '固定したディスクの空きが足りず、ほかのディスクに録った',
  }),
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const row = await diskRowOf(canvasElement)

    await expect(plain(row.textContent ?? '')).toBe(
      '保存先primary固定したディスクの空きが足りず、ほかのディスクに録った',
    )
    await expect(moveWordsIn(canvasElement)).toBeUndefined()
  },
}

export const 録画中は移動を出さない: Story = {
  args: { ...storedAt(), detail: detail('1291') },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await expect(
      within(canvasElement).queryByRole('button', { name: '録画を移動' }),
    ).toBeNull()
  },
}

export const 保存先は渡されたときだけ: Story = {
  args: { detail: detail('1274') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await afterTheArrival(canvasElement)
    await userEvent.click(canvas.getByText('技術情報'))
    await expect(canvas.queryByText('保存先')).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: '録画を移動' }),
    ).toBeNull()
  },
}

export const 電話_保存先のある録画: Story = {
  args: 保存先のある録画.args,
  parameters: { screen: { width: 390, height: 844 }, coarse: true },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const page = canvasElement.ownerDocument.documentElement

    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
    await expect(
      within(canvasElement).getByRole('button', { name: '録画を移動' }),
    ).toBeVisible()

    const actions = canvasElement.querySelector(
      '[data-slot="action-row"]',
    ) as HTMLElement
    const presses = within(actions).getAllByRole('button')

    await expect(presses).toHaveLength(5)
    await expect(Math.round(presses[4].getBoundingClientRect().width)).toBe(
      Math.round(actions.getBoundingClientRect().width),
    )
  },
}

export const 電話_移動中の録画: Story = {
  args: {
    ...storedAt({
      disk: HDD,
      move: { from: HDD, to: 'primary', state: 'moving', stopping: false },
    }),
    disks: PRIMARY_TAKES_RECORDINGS,
  },
  parameters: { screen: { width: 390, height: 844 }, coarse: true },
  play: async ({ canvasElement }) => {
    await theControlsStandTogetherUnderTheWords(
      canvasElement,
      'この録画を primary へ移動中（終わるまで削除できません）',
    )
    await expect(
      within(canvasElement).getByRole('button', { name: '削除' }),
    ).toBeDisabled()
  },
}

const A_LONG_NAME = 'recordings_of_the_living_room_and_the_study_2026_2027'

export const 電話_移動が終わったら長い名前の移動先も全部言う: Story = {
  args: {
    ...storedAt({ move: MOVING_TO_HDD }),
    disks: THREE_DISKS.disks.map((one) =>
      one.name === HDD
        ? { ...one, folder: A_LONG_NAME, label: A_LONG_NAME }
        : one,
    ),
  },
  render: (args) => <MovingOn {...args} />,
  parameters: { screen: { width: 390, height: 844 }, coarse: true },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    moveRead(undefined, HDD)
    await theMoveIsSaidToBeOver(canvasElement, A_LONG_NAME)

    const page = canvasElement.ownerDocument.documentElement
    const said = moveWordsIn(canvasElement) as HTMLElement

    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
    await expect(said.scrollWidth).toBeLessThanOrEqual(said.clientWidth)
  },
}

export const 電話_移動が終わったら移動先を言う: Story = {
  args: storedAt({ move: MOVING_TO_HDD }),
  render: (args) => <MovingOn {...args} />,
  parameters: { screen: { width: 390, height: 844 }, coarse: true },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    moveRead(undefined, HDD)
    await theMoveIsSaidToBeOver(canvasElement, 'hdd')
    await expect(linesOf(moveWordsIn(canvasElement) as HTMLElement)).toEqual([
      'この録画を hdd へ移動しました',
    ])
  },
}

export const 電話_移動を待っている録画: Story = {
  args: 移動を待っている録画.args,
  parameters: { screen: { width: 390, height: 844 }, coarse: true },
  play: async ({ canvasElement }) =>
    theControlsStandTogetherUnderTheWords(
      canvasElement,
      'この録画は hdd への移動を待っています',
    ),
}

export const 電話_待っているあいだに中止している録画: Story = {
  args: storedAt({ move: { ...WAITING_FOR_HDD, stopping: true } }),
  parameters: { screen: { width: 390, height: 844 }, coarse: true },
  play: async ({ canvasElement }) =>
    theControlsStandTogetherUnderTheWords(
      canvasElement,
      'この録画の移動を中止しています',
    ),
}

export const 電話_移動できなかった録画: Story = {
  args: 移動できなかった録画.args,
  parameters: { screen: { width: 390, height: 844 }, coarse: true },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const page = canvasElement.ownerDocument.documentElement

    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
    await expect(moveWordsIn(canvasElement)).toBeVisible()
  },
}

export const 電話_移動先にあるのに移動を終えられなかった録画: Story = {
  args: 移動先にあるのに移動を終えられなかった録画.args,
  parameters: { screen: { width: 390, height: 844 }, coarse: true },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const page = canvasElement.ownerDocument.documentElement

    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth)
    await expect(plain(moveWordsIn(canvasElement)?.textContent ?? '')).toBe(
      NOT_FINISHED,
    )
  },
}

export const 電話_移動先に知らないファイルがあって移動できなかった録画: Story =
  {
    args: 移動先に知らないファイルがあって移動できなかった録画.args,
    parameters: { screen: { width: 390, height: 844 }, coarse: true },
    play: async ({ canvasElement }) => {
      const [said, way] = await theFileOfNoRecordingIsSaid(canvasElement)

      await expect(way.top).toBeGreaterThanOrEqual(said.bottom)
    },
  }

export const 電話_移動を待つ録画は確かめてから削除する: Story = {
  args: 移動が始まっていて削除を断られた.args,
  parameters: { screen: { width: 390, height: 844 }, coarse: true },
  play: async ({ canvasElement }) => refusesWhileItMoves(canvasElement),
}

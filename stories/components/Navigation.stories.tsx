'use client'

import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect } from 'storybook/test'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { SegmentedControl } from '@/components/vela/segmented-control'
import { DatePager } from '@/components/vela/date-pager'
import { IconButton } from '@/components/vela/icon-button'
import { Pager } from '@/components/vela/pager'
import { SectionHeading } from '@/components/vela/section-heading'
import { Surface } from '@/components/vela/surface'
import {
  CloseIcon,
  MarkPill,
  MarkSplit,
  PlusIcon,
  SearchIcon,
  MarkPanel,
} from '@/components/vela/icons'
import { cn } from '@/lib/utils'
import { Sentences } from '@/components/vela/sentences'

const meta = {
  title: 'Components/ナビゲーション/タブと日付送り',
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

export const 下線のタブ: Story = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>下線タブ(種別切替)</SectionHeading>
      <Surface>
        <Tabs defaultValue="gr">
          <TabsList>
            <TabsTrigger value="gr">地上波</TabsTrigger>
            <TabsTrigger value="bs">BS</TabsTrigger>
            <TabsTrigger value="cs">CS110</TabsTrigger>
            <TabsTrigger value="none" disabled>
              未取得
            </TabsTrigger>
          </TabsList>
          <TabsContent value="gr" className="pt-[11px] text-sub text-ink-2">
            地上デジタル 9 チャンネルの番組表を表示中
          </TabsContent>
          <TabsContent value="bs" className="pt-[11px] text-sub text-ink-2">
            BS 22 チャンネルの番組表を表示中
          </TabsContent>
          <TabsContent value="cs" className="pt-[11px] text-sub text-ink-2">
            CS110 の番組表を表示中
          </TabsContent>
          <TabsContent value="none" />
        </Tabs>
      </Surface>
      <p className="mt-[9px] text-note text-ink-2">
        <Sentences>
          アクティブタブは主役色の下線 2px + 淡い面。非アクティブは ink-2。
        </Sentences>
      </p>
    </div>
  ),
}

export const セグメント: Story = {
  render: function Render() {
    const [value, setValue] = useState('all')
    return (
      <div className="mx-auto max-w-[620px] p-6">
        <SectionHeading>セグメント切替(絞り込み)</SectionHeading>
        <Surface>
          <SegmentedControl
            aria-label="チューナー種別で絞り込み"
            value={value}
            onValueChange={setValue}
            options={[
              { value: 'all', label: 'すべて' },
              { value: 'gr', label: 'GR' },
              { value: 'bs', label: 'BS' },
              { value: 'cs', label: 'CS110' },
              { value: 'phys', label: '物理ch指定' },
            ]}
          />
          <SegmentedControl
            label="表示"
            className="mt-3"
            value={value}
            onValueChange={setValue}
            options={[
              { value: 'all', label: 'すべて' },
              { value: 'gr', label: 'GR' },
              { value: 'bs', label: 'BS' },
            ]}
          />
          <p className="mt-3 text-note text-ink-2">
            <Sentences>
              変更を受け付けない間は
              disabled。全体を淡くし、タブ移動からも外す。
            </Sentences>
          </p>
          <SegmentedControl
            aria-label="チューナー種別で絞り込み(変更不可)"
            disabled
            value={value}
            options={[
              { value: 'all', label: 'すべて' },
              { value: 'gr', label: 'GR' },
              { value: 'bs', label: 'BS' },
              { value: 'cs', label: 'CS110' },
              { value: 'phys', label: '物理ch指定' },
            ]}
          />
        </Surface>
      </div>
    )
  },
}

export const 日付送り: StoryObj<typeof meta> = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>日付ページャ</SectionHeading>
      <div className="flex flex-col items-start gap-3">
        <DatePager label="8/8(金)" onPrev={() => {}} onNext={() => {}} />
        <DatePager label="8/14(木)" onPrev={() => {}} onToday={() => {}} />
      </div>
      <p className="mt-[9px] text-note text-ink-2">
        <Sentences>日付・ch 番号は tabular-nums で桁を揃える。</Sentences>
      </p>
    </div>
  ),
}

export const アイコンボタン: Story = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>アイコンボタン</SectionHeading>
      <Surface>
        <div className="flex flex-wrap items-center gap-4">
          <IconButton aria-label="検索">
            <SearchIcon />
          </IconButton>
          <IconButton aria-label="予約を追加" size="sm">
            <PlusIcon />
          </IconButton>
          <IconButton aria-label="閉じる" variant="quiet">
            <CloseIcon />
          </IconButton>
          <IconButton aria-label="閉じる" variant="quiet" size="sm">
            <CloseIcon />
          </IconButton>
          <IconButton aria-label="検索" disabled>
            <SearchIcon />
          </IconButton>
        </div>
        <p className="mt-[11px] text-cap text-ink-2">
          <Sentences>
            pop は押せるものとして浮かせ、quiet
            はバーやパネルの中で触れると少し傾く。
          </Sentences>
        </p>
      </Surface>
    </div>
  ),
}

const PAGERS = [
  { name: '1 ページ目', total: 544, page: 1, lastPage: 28 },
  { name: '途中のページ', total: 544, page: 14, lastPage: 28 },
  { name: '最後のページ', total: 544, page: 28, lastPage: 28 },
  { name: '3 桁の 1 ページ目', total: 4990, page: 1, lastPage: 250 },
  { name: '3 桁の途中のページ', total: 4990, page: 150, lastPage: 250 },
  { name: '3 桁の最後のページ', total: 4990, page: 250, lastPage: 250 },
  { name: '頭から 3 ページ目', total: 544, page: 3, lastPage: 28 },
  { name: '終わりから 3 ページ目', total: 544, page: 26, lastPage: 28 },
  { name: '4 桁の 1 ページ目', total: 99990, page: 1, lastPage: 9999 },
  { name: '4 桁の途中のページ', total: 99990, page: 5000, lastPage: 9999 },
  { name: '4 桁の最後のページ', total: 99990, page: 9999, lastPage: 9999 },
]

function Pagers({ width }: { width?: string }) {
  return (
    <div className={cn('flex flex-col gap-6 p-4', width)}>
      {PAGERS.map(({ name, ...pager }) => (
        <section key={name} aria-label={name}>
          <SectionHeading>{name}</SectionHeading>
          <Pager {...pager} onPage={() => {}} />
        </section>
      ))}
    </div>
  )
}

function rowsOf(boxes: DOMRect[]): number {
  return new Set(boxes.map((box) => Math.round(box.top + box.height / 2))).size
}

function pagersOf(canvasElement: HTMLElement) {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>('[data-slot="pager"]'),
  ].map((pager) => {
    const name = pager.closest('section')!.getAttribute('aria-label')!
    const count = pager.querySelector<HTMLElement>('[data-slot="pager-count"]')!
    const steps = [
      ...pager.querySelectorAll<HTMLElement>('button, [data-slot="pager-gap"]'),
    ].filter((step) => step.getClientRects().length > 0)

    return { name, pager, count, steps }
  })
}

export const ページ送り: Story = {
  render: () => <Pagers />,
  play: async ({ canvasElement }) => {
    for (const { name, count, steps } of pagersOf(canvasElement)) {
      const boxes = steps.map((step) => step.getBoundingClientRect())

      await expect(
        rowsOf([count.getBoundingClientRect(), ...boxes]),
        `${name}: 広い幅では件数と番号が同じ 1 行に並ぶ`,
      ).toBe(1)
    }

    const shown = (wanted: string) =>
      pagersOf(canvasElement)
        .find(({ name }) => name === wanted)!
        .steps.map((step) => step.textContent?.trim() ?? '')

    await expect(shown('途中のページ')).toEqual([
      '',
      '1',
      '…',
      '13',
      '14',
      '15',
      '…',
      '28',
      '',
    ])
    await expect(shown('頭から 3 ページ目')).toEqual([
      '',
      '1',
      '2',
      '3',
      '4',
      '…',
      '28',
      '',
    ])
  },
}

export const 電話の幅のページ送り: Story = {
  render: () => <Pagers />,
  parameters: { screen: { width: 390, height: 844 } },
  play: async ({ canvasElement }) => {
    for (const { name, pager, count, steps } of pagersOf(canvasElement)) {
      const boxes = steps.map((step) => step.getBoundingClientRect())
      const within = pager.getBoundingClientRect()
      const line = parseFloat(getComputedStyle(count).lineHeight)

      await expect(rowsOf(boxes), `${name}: 番号の並びが 1 行にある`).toBe(1)
      await expect(
        count.getBoundingClientRect().height,
        `${name}: 件数の文が 1 行にある`,
      ).toBeLessThan(line * 1.5)
      await expect(
        count.getBoundingClientRect().bottom,
        `${name}: 件数の文は番号の並びの上の行にある`,
      ).toBeLessThanOrEqual(Math.min(...boxes.map((box) => box.top)))
      await expect(
        Math.min(...boxes.map((box) => box.left)),
        `${name}: 番号の並びが左にはみ出さない`,
      ).toBeGreaterThanOrEqual(within.left)
      await expect(
        Math.max(...boxes.map((box) => box.right)),
        `${name}: 番号の並びが右にはみ出さない`,
      ).toBeLessThanOrEqual(within.right)
    }

    const shown = (wanted: string) =>
      pagersOf(canvasElement)
        .find(({ name }) => name === wanted)!
        .steps.map((step) => step.textContent?.trim() ?? '')

    await expect(shown('1 ページ目')).toEqual(['', '1', '2', '…', '28', ''])
    await expect(shown('途中のページ')).toEqual([
      '',
      '1',
      '…',
      '14',
      '…',
      '28',
      '',
    ])
    await expect(shown('最後のページ')).toEqual(['', '1', '…', '27', '28', ''])
    await expect(shown('頭から 3 ページ目')).toEqual([
      '',
      '1',
      '…',
      '3',
      '…',
      '28',
      '',
    ])
    await expect(shown('終わりから 3 ページ目')).toEqual([
      '',
      '1',
      '…',
      '26',
      '…',
      '28',
      '',
    ])
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
      window.innerWidth,
    )
  },
}

export const 狭い枠の4桁のページ送り: Story = {
  render: () => <Pagers width="w-136" />,
  play: async ({ canvasElement }) => {
    for (const { name, pager, steps } of pagersOf(canvasElement)) {
      const boxes = steps.map((step) => step.getBoundingClientRect())
      const within = pager.getBoundingClientRect()

      await expect(rowsOf(boxes), `${name}: 番号の並びが 1 行にある`).toBe(1)

      await expect(
        Math.min(...boxes.map((box) => box.left)),
        `${name}: 番号の並びが左にはみ出さない`,
      ).toBeGreaterThanOrEqual(within.left)
      await expect(
        Math.max(...boxes.map((box) => box.right)),
        `${name}: 番号の並びが右にはみ出さない`,
      ).toBeLessThanOrEqual(within.right)
    }

    const shown = (wanted: string) =>
      pagersOf(canvasElement)
        .find(({ name }) => name === wanted)!
        .steps.map((step) => step.textContent?.trim() ?? '')

    await expect(shown('4 桁の途中のページ')).toEqual([
      '',
      '1',
      '…',
      '4999',
      '5000',
      '5001',
      '…',
      '9999',
      '',
    ])
  },
}

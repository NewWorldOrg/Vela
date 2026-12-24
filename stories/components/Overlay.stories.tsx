import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import type { Recording } from '@/repository/recordings'
import { RECORDING_FIXTURES } from '@/stories/fixtures/recordings'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { DeleteRecordingDialog } from '@/components/recordings/delete-recording-dialog'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { SectionHeading } from '@/components/vela/section-heading'
import { Surface } from '@/components/vela/surface'
import {
  MarkPanel,
  MarkSplit,
  TrashIcon,
  WarningIcon,
} from '@/components/vela/icons'
import { Sentences } from '@/components/vela/sentences'

const meta = {
  title: 'Components/重なり/ダイアログとメニュー',
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const ONLY_THE_OPEN_LAYER = (slot: string) => ({
  a11y: { context: { include: `[data-slot="${slot}"]` } },
})

export const 確認の対話: Story = {
  parameters: ONLY_THE_OPEN_LAYER('dialog-content'),
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>確認モーダル(危険操作)</SectionHeading>
      <Surface>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="danger">番組表を再構築</Button>
          </DialogTrigger>
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>番組表を再構築します</DialogTitle>
              <DialogDescription>
                保存済みの番組情報{' '}
                <b className="font-code font-medium tabular-nums text-ink">
                  12,480 件
                </b>{' '}
                を削除し、全チューナーで再取得します。完了までは番組表が空になります。
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="tone" size="sm">
                  キャンセル
                </Button>
              </DialogClose>
              <DialogClose asChild>
                <Button variant="danger" size="sm">
                  すべて削除して再構築する
                </Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <p className="mt-[11px] text-cap text-ink-2">
          <Sentences>
            危険操作の実行ボタンのみ塗りの danger を使い、キャンセルは常に
            outline で左側に置く。
          </Sentences>
        </p>
      </Surface>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      canvas.getByRole('button', { name: '番組表を再構築' }),
    )
    const opened = await within(document.body).findByRole('dialog')

    await afterTheArrival(canvasElement)
    await expect(opened).toBeVisible()
  },
}

export const 録画の削除: Story = {
  parameters: ONLY_THE_OPEN_LAYER('alert-dialog-content'),
  render: function DeleteRecordingStory() {
    const [target, setTarget] = useState<Recording | null>(null)

    return (
      <div className="mx-auto max-w-[620px] p-6">
        <SectionHeading>録画の削除確認</SectionHeading>
        <Surface>
          <Button
            variant="danger"
            onClick={() => setTarget(RECORDING_FIXTURES[1])}
          >
            <TrashIcon />
            削除
          </Button>
          <DeleteRecordingDialog
            recording={target}
            onOpenChange={(open) => !open && setTarget(null)}
            onDelete={async () => ({ state: 'ok', filesRemoved: 1 })}
          />
          <p className="mt-[11px] text-cap text-ink-2">
            <Sentences>
              取り返しのつかない操作は、消える対象を全て見せてから確認する。番組名だけでなくファイルのパスとサイズまで出す。
            </Sentences>
          </p>
        </Surface>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: '削除' }))

    const asked = await within(document.body).findByRole('alertdialog')

    await afterTheArrival(canvasElement)
    await expect(asked).toBeVisible()
  },
}

export const 右の面: Story = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>右サイドパネル(番組詳細)</SectionHeading>
      <Surface>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="tone">番組詳細を開く</Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>番組詳細</SheetTitle>
            </SheetHeader>
            <SheetBody>
              <div className="heading text-title leading-[1.5]">
                みなと ニュース7
              </div>
              <div className="mt-[3px] mb-2.5 font-code text-cap tabular-nums text-ink-2">
                みなと総合1 / 8/7(木) 21:00 – 22:00
              </div>
              <SheetDescription data-as-written>
                国内外のきょうの動きを、現場からの中継と丁寧な取材で深掘り。経済・スポーツの最新情報と、あすの天気もあわせてお伝えします。
              </SheetDescription>
            </SheetBody>
            <SheetFooter>
              <Button size="sm">録画予約</Button>
              <Button variant="tone" size="sm">
                番組表で表示
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
        <p className="mt-[11px] text-cap text-ink-2">
          <Sentences>
            浮いているものは 1px 線 + 大きめの hard
            shadow。開いたら必ず閉じられる。
          </Sentences>
        </p>
      </Surface>
    </div>
  ),
}

export const ボトムシート: Story = {
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>ボトムシート(モバイル)</SectionHeading>
      <Surface>
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="tone">ボトムシートを開く</Button>
          </SheetTrigger>
          <SheetContent side="bottom">
            <SheetHeader>
              <SheetTitle>みなと ニュース7</SheetTitle>
            </SheetHeader>
            <SheetBody>
              <div className="mb-2.5 font-code text-cap tabular-nums text-ink-2">
                みなと総合1 / 21:00 – 22:00
              </div>
              <SheetDescription data-as-written>
                国内外のきょうの動きを、現場からの中継と丁寧な取材で深掘りしてお伝えします。
              </SheetDescription>
            </SheetBody>
            <SheetFooter>
              <Button className="w-full justify-center">録画予約</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </Surface>
    </div>
  ),
}

export const 開いた選択肢: Story = {
  parameters: ONLY_THE_OPEN_LAYER('select-content'),
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>開いた選択肢</SectionHeading>
      <Surface>
        <Select defaultValue="ts">
          <SelectTrigger aria-label="録画の画質" className="w-[240px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ts">そのまま(TS)</SelectItem>
            <SelectItem value="h265">高画質(H.265)</SelectItem>
            <SelectItem value="h264">標準(H.264)</SelectItem>
            <SelectItem value="audio" disabled>
              音声のみ
            </SelectItem>
          </SelectContent>
        </Select>
        <p className="mt-[11px] text-cap text-ink-2">
          <Sentences>
            選択肢は隣と隙間なく並ぶので、当たり判定ではなく行の高さそのものが
            44px。密度は落ちるが、隣の行が押されるよりはよい。
          </Sentences>
        </p>
      </Surface>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const opener = canvas.getByRole('combobox', { name: '録画の画質' })
    await userEvent.click(opener)

    const rows = await within(document.body).findAllByRole('option')
    await expect(rows).toHaveLength(4)

    const off = rows.find((row) => row.hasAttribute('data-disabled'))
    await expect(off).toBeTruthy()
    await userEvent.click(off as HTMLElement)
    await expect(opener).toHaveTextContent('そのまま(TS)')

    const listed = await within(document.body).findByRole('listbox')

    await afterTheArrival(canvasElement)
    await expect(listed).toBeVisible()
  },
}

export const 開いたメニュー: Story = {
  parameters: ONLY_THE_OPEN_LAYER('dropdown-menu-content'),
  render: () => (
    <div className="mx-auto max-w-[620px] p-6">
      <SectionHeading>開いたメニュー</SectionHeading>
      <Surface>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="tone">表示する列</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuLabel>表示する列</DropdownMenuLabel>
            <DropdownMenuCheckboxItem checked>放送局</DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem checked>
              録画日時
            </DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem disabled>容量</DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem>並びを既定に戻す</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <p className="mt-[11px] text-cap text-ink-2">
          <Sentences>
            メニューの行も同じ 44px。見出しと最初の行の間は、
            行どうしより狭くしない。
          </Sentences>
        </p>
      </Surface>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: '表示する列' }))

    const menu = await within(document.body).findByRole('menu')

    await afterTheArrival(canvasElement)
    await expect(menu).toBeVisible()

    const off = within(menu)
      .getAllByRole('menuitemcheckbox')
      .find((row) => row.hasAttribute('data-disabled'))
    await expect(off).toBeTruthy()
    await userEvent.click(off as HTMLElement)
    await expect(menu).toBeVisible()
    await expect(off).toHaveAttribute('aria-checked', 'false')
  },
}

function ColumnsMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="tone">表示する列</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuCheckboxItem checked>放送局</DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem checked>録画日時</DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem>容量</DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>並びを既定に戻す</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

async function openedColumnsMenu(canvasElement: HTMLElement) {
  const trigger = within(canvasElement).getByRole('button', {
    name: '表示する列',
  })

  await userEvent.click(trigger)

  const menu = await within(document.body).findByRole('menu')

  await afterTheArrival(canvasElement)

  return { trigger, menu }
}

async function closeTheColumnsMenu() {
  await userEvent.keyboard('{Escape}')
  await waitFor(() =>
    expect(within(document.body).queryByRole('menu')).toBeNull(),
  )
}

export const 下に入りきるメニューは下に開く: Story = {
  render: () => (
    <div className="px-6 pt-6">
      <ColumnsMenu />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { trigger, menu } = await openedColumnsMenu(canvasElement)
    const box = menu.getBoundingClientRect()

    await expect(menu).toHaveAttribute('data-side', 'bottom')
    await expect(Math.round(box.top)).toBeGreaterThanOrEqual(
      Math.round(trigger.getBoundingClientRect().bottom),
    )
    await expect(Math.round(box.bottom)).toBeLessThanOrEqual(
      Math.round(window.innerHeight),
    )

    await closeTheColumnsMenu()
  },
}

export const 下に入りきらないメニューは上に開く: Story = {
  render: () => (
    <div className="px-6 pb-6">
      <div className="h-[calc(100vh-88px)]" />
      <ColumnsMenu />
      <div className="h-[80vh]" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { trigger, menu } = await openedColumnsMenu(canvasElement)
    const box = menu.getBoundingClientRect()
    const held = trigger.getBoundingClientRect()

    await expect(window.innerHeight - held.bottom).toBeLessThan(
      menu.offsetHeight,
    )
    await expect(menu).toHaveAttribute('data-side', 'top')
    await expect(window.scrollY).toBe(0)
    await expect(Math.round(box.top)).toBeGreaterThanOrEqual(0)
    await expect(Math.round(box.bottom)).toBeLessThanOrEqual(
      Math.round(held.top),
    )
    await expect(menu.scrollHeight).toBeLessThanOrEqual(menu.clientHeight)

    await closeTheColumnsMenu()
  },
}

import type { ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect } from 'storybook/test'

import { Sentences } from '@/components/vela/sentences'
import { Surface } from '@/components/vela/surface'
import { linesOf } from '@/stories/saying'

const FIGURE_AND_WHAT_IT_COUNTS = /(\d|\d ?〜)$/u

const PHRASES = ['外部プレイヤーの', '札を', '発行できませんでした。']

function linesIn(canvasElement: HTMLElement): string[][] {
  return [...canvasElement.querySelectorAll('[data-width]')].map(linesOf)
}

function At({ width, children }: { width: number; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1 font-code text-note text-ink-2">{width}px</p>
      <Surface className="w-fit">
        <div data-width={width} className="text-ui" style={{ width }}>
          {children}
        </div>
      </Surface>
    </div>
  )
}

const meta = {
  title: 'Components/見出しと文字/文の折り返し',
  component: Sentences,
  parameters: { layout: 'padded' },
  args: { children: '' },
  decorators: [
    (Story) => (
      <div className="flex flex-col gap-5">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Sentences>

export default meta
type Story = StoryObj<typeof meta>

export const 一文ごとに改行する: Story = {
  render: () => (
    <At width={480}>
      <Sentences>
        保存できませんでした。時間をおいてからもう一度お試しください。
      </Sentences>
    </At>
  ),
  play: async ({ canvasElement }) => {
    await expect(linesIn(canvasElement)).toEqual([
      ['保存できませんでした。', '時間をおいてからもう一度お試しください。'],
    ])
  },
}

export const 収まる文は読点があっても折らない: Story = {
  render: () => (
    <At width={640}>
      <Sentences>
        この番組はすでに視聴予約してあるか、もう通知を送ったため、視聴予約できませんでした。
      </Sentences>
    </At>
  ),
  play: async ({ canvasElement }) => {
    await expect(linesIn(canvasElement)).toEqual([
      [
        'この番組はすでに視聴予約してあるか、もう通知を送ったため、視聴予約できませんでした。',
      ],
    ])
  },
}

export const 収まらない文は行の右端で折る: Story = {
  render: () => (
    <>
      {[440, 300].map((width) => (
        <At key={width} width={width}>
          <Sentences>
            保存できませんでした。保存先が、選んだときとは別のディスクに変わっているため、録画を書き込めません。
          </Sentences>
        </At>
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    await expect(linesIn(canvasElement)).toEqual([
      [
        '保存できませんでした。',
        '保存先が、選んだときとは別のディスクに変わっているため、録画を',
        '書き込めません。',
      ],
      [
        '保存できませんでした。',
        '保存先が、選んだときとは別のディスクに',
        '変わっているため、録画を書き込めません。',
      ],
    ])
  },
}

export const 読点の無い長い文は文節で折る: Story = {
  render: () => (
    <At width={210}>
      <Sentences>外部プレイヤーの札を発行できませんでした。</Sentences>
    </At>
  ),
  play: async ({ canvasElement }) => {
    const lines = linesIn(canvasElement).flat()

    await expect(lines).toHaveLength(2)
    await expect(
      lines.filter((line) => !PHRASES.some((one) => line.startsWith(one))),
    ).toEqual([])
  },
}

export const 数字と単位と範囲を離さない: Story = {
  render: () => (
    <>
      {[360, 280, 200, 140].map((width) => (
        <At key={width} width={width}>
          <Sentences>
            保存済みの番組情報 12,480 件を削除します。 指定できる値の範囲は 0.50
            〜 0.99 です。
          </Sentences>
        </At>
      ))}
    </>
  ),
  play: async ({ canvasElement }) => {
    const lines = linesIn(canvasElement).flat()

    await expect(lines.length).toBeGreaterThan(8)
    await expect(
      lines.filter((line) => FIGURE_AND_WHAT_IT_COUNTS.test(line)),
    ).toEqual([])
    await expect(lines.filter((line) => line.startsWith('〜'))).toEqual([])
  },
}

export const 太字を挟む文: Story = {
  render: () => (
    <At width={300}>
      <Sentences>
        録画 <b>3 件</b>とその録画ファイルを削除します。元に戻せません。
      </Sentences>
    </At>
  ),
  play: async ({ canvasElement }) => {
    await expect(linesIn(canvasElement)).toEqual([
      ['録画 3 件とその録画ファイルを削除します。', '元に戻せません。'],
    ])
  },
}

export const 名前の中の句点では改行しない: Story = {
  render: () => (
    <>
      <At width={480}>
        <Sentences>
          <b data-as-written>灯台守の一日。</b>{' '}
          のエンコードを途中で止めます。元に戻せません。
        </Sentences>
      </At>
      <At width={480}>
        <Sentences>
          通知ルール「冬の海。灯台守」も削除します。元に戻せません。
        </Sentences>
      </At>
    </>
  ),
  play: async ({ canvasElement }) => {
    await expect(linesIn(canvasElement)).toEqual([
      ['灯台守の一日。のエンコードを途中で止めます。', '元に戻せません。'],
      ['通知ルール「冬の海。灯台守」も削除します。', '元に戻せません。'],
    ])
  },
}

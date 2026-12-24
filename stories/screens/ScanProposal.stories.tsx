import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import type { WriteResult } from '@/repository/services'
import {
  MORE_ATTEMPTS_THAN_FIT,
  SCAN_PROPOSAL,
  SCAN_RUNNING_ON_A_LATER_BUILD,
} from '@/repository/services.fixtures'
import { ScanProposalView } from '@/components/scan/scan-proposal-view'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { scrollsInsideWithItsHeaderHeld } from '@/stories/scrolls-inside'
import { inTheSettings } from '@/stories/frames'
import {
  FROM_600,
  laysRowsAsATable,
  laysRowsAsCards,
  PHONE,
} from '@/stories/rows-as-cards'
import { saying } from '@/stories/saying'

const GONE =
  'このスキャンの差分はもう保持されていないため、保存できませんでした。別の保存が先に完了した可能性があります。チャンネル一覧を確かめ、反映されていなければスキャンし直してください。'

const HELD =
  'このスキャンの差分は別の保存が処理中のため、保存できませんでした。この操作では何も書き換えられていません。少し待ってから状態を読み直してください。'

const accept = async (): Promise<WriteResult> => ({ state: 'ok' })
const refuse = async (): Promise<WriteResult> => ({
  state: 'rejected',
  message: GONE,
})

const wait = async (): Promise<WriteResult> => ({
  state: 'rejected',
  message: HELD,
})

function applying(refusal: string) {
  return async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      canvas.getAllByRole('button', { name: 'この内容で保存' })[0],
    )

    await waitFor(() => expect(canvas.getByText(saying(refusal))).toBeVisible())
  }
}

const meta = {
  title: 'Screens/設定/機器/スキャン結果',
  component: ScanProposalView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/channels/scan/1' },
    },
    layout: 'fullscreen',
  },
  args: { onApply: accept },
  decorators: [inTheSettings],
} satisfies Meta<typeof ScanProposalView>

export default meta
type Story = StoryObj<typeof meta>

export const 通常: Story = {
  args: { result: { state: 'ok', proposal: SCAN_PROPOSAL } },
  play: async ({ canvasElement }) => {
    const said = [
      ...canvasElement.querySelectorAll('[data-slot="service-id"]'),
    ].map((one) => one.textContent)

    await expect(said).toEqual(
      [
        ...SCAN_PROPOSAL.added,
        ...SCAN_PROPOSAL.updated,
        ...SCAN_PROPOSAL.missing,
      ].map((service) => `SID ${service.sid}`),
    )
  },
}

export const 変更なし: Story = {
  args: {
    result: {
      state: 'ok',
      proposal: {
        ...SCAN_PROPOSAL,
        added: [],
        updated: [],
        missing: [],
        leftRotation: [],
        empty: true,
      },
    },
  },
}

export const 保存できなかったとき: Story = {
  args: { result: { state: 'ok', proposal: SCAN_PROPOSAL }, onApply: refuse },
  play: applying(GONE),
}

export const 別の保存が処理しているとき: Story = {
  args: { result: { state: 'ok', proposal: SCAN_PROPOSAL }, onApply: wait },
  play: applying(HELD),
}

export const 結果が残っていない: Story = {
  args: { result: { state: 'gone' } },
}

export const サインインしていないとき: Story = {
  args: { result: { state: 'unauthenticated' } },
}

export const 取得できないとき: Story = {
  args: {
    result: { state: 'unavailable', message: 'driver に接続できません' },
  },
}

export const この版の知らない結果の失敗: Story = {
  args: {
    result: {
      state: 'ok',
      proposal: {
        ...SCAN_PROPOSAL,
        failures: SCAN_RUNNING_ON_A_LATER_BUILD.attempts.filter(
          (attempt) => attempt.failure !== undefined,
        ),
      },
    },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const row = within(canvasElement).getByRole('row', { name: /57ch/ })

    await expect(within(row).getByText('未知の値')).toBeVisible()
    await expect(within(row).queryByText('サービスを取得')).toBeNull()
  },
}

export const 収まらないほどの失敗: Story = {
  args: {
    result: {
      state: 'ok',
      proposal: { ...SCAN_PROPOSAL, failures: MORE_ATTEMPTS_THAN_FIT.attempts },
    },
  },
  play: async ({ canvasElement }) => {
    await scrollsInsideWithItsHeaderHeld(canvasElement, '物理ch')
  },
}

export const 狭い幅で収まらないほどの失敗: Story = {
  args: {
    result: {
      state: 'ok',
      proposal: { ...SCAN_PROPOSAL, failures: MORE_ATTEMPTS_THAN_FIT.attempts },
    },
  },
  parameters: { screen: { width: 768, height: 1024 } },
  play: async ({ canvasElement }) => {
    await scrollsInsideWithItsHeaderHeld(canvasElement, '物理ch')
  },
}

export const 電話の幅では一行をカードに組む: Story = {
  args: 通常.args,
  parameters: { screen: PHONE },
  play: async ({ canvasElement }) => {
    await laysRowsAsCards(canvasElement)
  },
}

export const 幅600pxからは表のまま: Story = {
  name: '幅600pxからは表のまま',
  args: 通常.args,
  parameters: { screen: FROM_600 },
  play: async ({ canvasElement }) => {
    await laysRowsAsATable(canvasElement)
  },
}

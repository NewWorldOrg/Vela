import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import type { RuleKeeping } from '@/hooks/useRuleKeeping'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { RECORDING_FIXTURES } from '@/stories/fixtures/recordings'
import { RULE_CHANNEL_FIXTURES, RULE_FIXTURES } from '@/stories/fixtures/rules'
import { linesOf } from '@/stories/saying'
import { CancelJobButton } from '@/components/encode/cancel-job-button'
import { RecordingsTable } from '@/components/library/recordings-table'
import { EditReservationDialog } from '@/components/reservations/edit-reservation-dialog'
import { RuleKeepingDialogs } from '@/components/reservations/rules/rule-keeping-dialogs'
import { RulesSection } from '@/components/search/rules-section'
import { Button } from '@/components/ui/button'
import { Toasts, useToast } from '@/components/vela/toasts'

const ENDS_WITH_A_STOP = '灯台守の一日。'
const GOES_ON_AFTER_A_STOP = '灯台守の一日。第 3 夜'

const done = async () => ({ state: 'ok' }) as const

const meta = {
  title: 'Components/見出しと文字/名前は書かれたまま',
  parameters: { layout: 'padded' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

async function opened(
  canvasElement: HTMLElement,
  role: 'dialog' | 'alertdialog',
  slot: string,
): Promise<HTMLElement> {
  const dialog = await screen.findByRole(role)

  await afterTheArrival(canvasElement)

  return dialog.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!
}

export const エンコードの中止: Story = {
  render: () => (
    <CancelJobButton
      job={{ id: 'job-1', title: ENDS_WITH_A_STOP, status: 'running' }}
      onCallOff={done}
    />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '中止' }),
    )

    const said = await opened(
      canvasElement,
      'alertdialog',
      'alert-dialog-description',
    )

    await expect(linesOf(said)).toEqual([
      `${ENDS_WITH_A_STOP}のエンコードを途中で止めます。`,
    ])
  },
}

export const 予約の変更: Story = {
  render: () => (
    <EditReservationDialog
      booking={{
        id: 'r-1',
        title: GOES_ON_AFTER_A_STOP,
        priority: 20,
        marginBeforeSeconds: 10,
        marginAfterSeconds: 30,
        encodeWhenRecorded: true,
      }}
      open
      onOpenChange={fn()}
      onRevise={async () => ({ state: 'ok', displaced: [] })}
    />
  ),
  play: async ({ canvasElement }) => {
    const said = await opened(canvasElement, 'dialog', 'dialog-description')

    await expect(linesOf(said)).toEqual([GOES_ON_AFTER_A_STOP])
    await expect(said.textContent).toBe(GOES_ON_AFTER_A_STOP)
  },
}

const RULE = { ...RULE_FIXTURES[0], name: GOES_ON_AFTER_A_STOP }

const KEEPING: RuleKeeping = {
  pending: false,
  refuse: fn(),
  naming: GOES_ON_AFTER_A_STOP,
  confirming: false,
  setConfirming: fn(),
  retiring: false,
  setRetiring: fn(),
  weigh: fn(),
  save: fn(),
  retire: fn(),
  remove: fn(),
}

export const ルールの保存: Story = {
  render: () => (
    <RuleKeepingDialogs keeping={{ ...KEEPING, confirming: true }} />
  ),
  play: async ({ canvasElement }) => {
    const said = await opened(canvasElement, 'dialog', 'dialog-description')

    await expect(linesOf(said)).toEqual([GOES_ON_AFTER_A_STOP])
    await expect(said.textContent).toBe(GOES_ON_AFTER_A_STOP)
  },
}

export const ルールの削除: Story = {
  render: () => (
    <RuleKeepingDialogs rule={RULE} keeping={{ ...KEEPING, retiring: true }} />
  ),
  play: async ({ canvasElement }) => {
    const said = await opened(
      canvasElement,
      'alertdialog',
      'alert-dialog-description',
    )

    await expect(linesOf(said)).toEqual([GOES_ON_AFTER_A_STOP])
    await expect(said.textContent).toBe(GOES_ON_AFTER_A_STOP)
  },
}

function TakesBack({ title }: { title: string }) {
  const say = useToast()

  return (
    <Button
      onClick={() =>
        say({
          text: '予約を取り消しました',
          title,
          action: { label: '元に戻す', onPress: fn() },
        })
      }
    >
      取り消す
    </Button>
  )
}

export const 画面の下の知らせ: Story = {
  render: () => (
    <Toasts>
      <TakesBack title={GOES_ON_AFTER_A_STOP} />
    </Toasts>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '取り消す' }),
    )
    await afterTheArrival(canvasElement)

    const said = canvasElement.querySelector('[data-slot="toast"] > span')!

    await expect(linesOf(said)).toEqual([
      `予約を取り消しました ${GOES_ON_AFTER_A_STOP}`,
    ])
    await expect(said.textContent).toContain(GOES_ON_AFTER_A_STOP)
  },
}

async function tipOf(trigger: HTMLElement): Promise<HTMLElement> {
  await userEvent.hover(trigger)

  return waitFor(() => {
    const tip = document.querySelector<HTMLElement>('[data-slot="in-full"]')

    expect(tip).not.toBeNull()

    return tip!
  })
}

export const 録画の一覧の題名: Story = {
  render: () => (
    <RecordingsTable
      items={[{ ...RECORDING_FIXTURES[0], title: GOES_ON_AFTER_A_STOP }]}
      onDelete={async () => ({ state: 'ok', filesRemoved: 1 })}
    />
  ),
  play: async ({ canvasElement }) => {
    const tip = await tipOf(
      within(canvasElement).getByText(GOES_ON_AFTER_A_STOP),
    )

    await expect(linesOf(tip.firstElementChild!)).toEqual([
      GOES_ON_AFTER_A_STOP,
    ])
    await expect(tip.firstElementChild!.textContent).toBe(GOES_ON_AFTER_A_STOP)
  },
}

export const ルールの名前と条件: Story = {
  render: () => (
    <RulesSection rules={[RULE]} words={[]} channels={RULE_CHANNEL_FIXTURES} />
  ),
  play: async ({ canvasElement }) => {
    const tip = await tipOf(
      within(canvasElement).getByRole('link', { name: GOES_ON_AFTER_A_STOP }),
    )
    const lines = linesOf(tip.firstElementChild!)

    await expect(lines[0]).toBe(GOES_ON_AFTER_A_STOP)
    await expect(lines).toHaveLength(2)
  },
}

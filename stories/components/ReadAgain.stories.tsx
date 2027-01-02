import type { Meta, StoryObj } from '@storybook/nextjs'
import { getRouter } from '@storybook/nextjs/navigation.mock'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { ReadAgain, ReadAgainButton } from '@/components/vela/read-again'

const meta = {
  title: 'Components/読み直し',
  component: ReadAgain,
  parameters: { nextjs: { appDirectory: true } },
} satisfies Meta<typeof ReadAgain>

export default meta
type Story = StoryObj<typeof meta>

export const 開いているあいだ読み直しを続ける: Story = {
  args: { everyMs: 50 },
  play: async () => {
    const { refresh } = getRouter()

    refresh.mockClear()
    await waitFor(() =>
      expect(refresh.mock.calls.length).toBeGreaterThanOrEqual(3),
    )
  },
}

export const 押すと読み直す: Story = {
  render: () => <ReadAgainButton />,
  play: async ({ canvasElement }) => {
    const { refresh } = getRouter()
    const again = within(canvasElement).getByRole('button', { name: '再試行' })

    refresh.mockClear()
    await expect(again).toHaveAttribute('data-variant', 'redo')
    await userEvent.click(again)
    await expect(refresh).toHaveBeenCalledTimes(1)
  },
}

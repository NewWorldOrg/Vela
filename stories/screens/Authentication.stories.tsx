import type { Meta, StoryObj } from '@storybook/nextjs'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { expect, userEvent, within } from 'storybook/test'

import {
  OIDC_ADMITS_EVERYONE,
  OIDC_OUT_OF_REACH,
  OIDC_REACHABLE,
  OIDC_SECRET_LOST,
  OIDC_UNCONFIGURED,
  LONG_NAMES,
  ONLY_THIS_DEVICE,
  MORE_SESSIONS_THAN_FIT,
  SESSIONS,
  SIGNED_IN_LOCALLY,
  SIGNED_IN_WITH_A_PROVIDER,
} from '@/repository/authentication.fixtures'
import { AuthenticationView } from '@/components/authentication/authentication-view'
import { scrollsInsideWithItsHeaderHeld } from '@/stories/scrolls-inside'
import { cellOf, rowsOfTheTableHeaded } from '@/stories/pills-in-a-column'
import { inTheSettings } from '@/stories/frames'
import {
  FROM_600,
  laysRowsAsATable,
  laysRowsAsCards,
  PHONE,
} from '@/stories/rows-as-cards'
import { formatMoment } from '@/lib/format'
import { saying } from '@/stories/saying'

const meta = {
  title: 'Screens/設定/管理/認証',
  component: AuthenticationView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/authentication' },
    },
    layout: 'fullscreen',
  },
  args: {
    sessions: SESSIONS,
    signedIn: SIGNED_IN_WITH_A_PROVIDER,
    oidc: OIDC_REACHABLE,
    onRevoke: async () => ({ state: 'ok' }) as const,
    onChangePassword: async () => ({ state: 'ok', sessionsEnded: 3 }) as const,
    onSaveOidc: async () => ({ state: 'ok' }) as const,
  },
  decorators: [inTheSettings],
} satisfies Meta<typeof AuthenticationView>

export default meta
type Story = StoryObj<typeof meta>

export const 通常: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('columnheader', { name: 'アカウント' }),
    ).toBeVisible()
    await expect(canvas.getAllByText('aki@example.test')).toHaveLength(2)
    await expect(canvas.getByText('nao@example.test')).toBeVisible()
    await expect(canvas.getByText('operator')).toBeVisible()

    await expect(
      canvas.getAllByRole('button', { name: 'サインアウト' }),
    ).toHaveLength(1)
    await expect(canvas.getAllByRole('button', { name: '失効' })).toHaveLength(
      SESSIONS.length - 1,
    )
  },
}

const CREATED_COLUMN = 2
const TAKEN_COLUMN = 3

const ONE_MOMENT = /^(\d{4}\/)?\d{2}\/\d{2}\(.\) \d{2}:\d{2}$/

export const 取得日時は日時の1行だけ: Story = {
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const taken = rowsOfTheTableHeaded(canvasElement, '端末').map((row) =>
      cellOf(row, TAKEN_COLUMN),
    )

    await expect(taken).toHaveLength(SESSIONS.length)

    for (const cell of taken) {
      await expect(cell.textContent).toMatch(ONE_MOMENT)
      await expect(cell.childElementCount).toBe(0)
    }
  },
}

const A_SUBJECT = 'k3Jr9vQm2LZp8xWc4TnB7yHd0sFq6aUe1oGiRtYlMwK'

export const 名前が長いセッション: Story = {
  args: { sessions: LONG_NAMES },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const container = canvas
      .getByText(A_SUBJECT)
      .closest<HTMLElement>('[data-slot="table-container"]')

    if (!container) {
      throw new Error('the name is not in a list')
    }

    await expect(container.scrollWidth).toBeLessThanOrEqual(
      container.clientWidth,
    )
  },
}

export const いまの端末のみ: Story = { args: { sessions: ONLY_THIS_DEVICE } }

export const 失効直後: Story = {
  args: { notice: { kind: 'revoked', device: 'Safari / iPadOS 18' } },
}

export const パスワード変更直後: Story = {
  args: {
    sessions: ONLY_THIS_DEVICE,
    signedIn: SIGNED_IN_LOCALLY,
    notice: { kind: 'password', sessionsEnded: 3 },
  },
}

export const OIDC未設定: Story = {
  args: {
    sessions: ONLY_THIS_DEVICE,
    signedIn: SIGNED_IN_LOCALLY,
    oidc: OIDC_UNCONFIGURED,
  },
}

export const 絞り込み未設定: Story = { args: { oidc: OIDC_ADMITS_EVERYONE } }

export const 収まらないほどのセッション: Story = {
  args: { sessions: MORE_SESSIONS_THAN_FIT },
  play: async ({ canvasElement }) => {
    await scrollsInsideWithItsHeaderHeld(canvasElement, '端末')
  },
}

export const ClientSecretを読めない: Story = {
  args: { oidc: OIDC_SECRET_LOST },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    const canvas = within(canvasElement)

    await expect(
      canvas.getByText(
        saying('client secret を読めなくなりました。入れ直してください。'),
      ),
    ).toBeVisible()
  },
}

export const IDプロバイダに到達できない: Story = {
  args: { oidc: OIDC_OUT_OF_REACH },
}

export const 失効の確認: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getAllByRole('button', { name: '失効' })[0])

    const dialog = await within(document.body).findByRole('alertdialog')
    const description = document.getElementById(
      dialog.getAttribute('aria-describedby') ?? '',
    )

    await expect(description).toBeVisible()
    await expect(description).toHaveTextContent('のセッションを失効させます')
  },
}

export const パスワードを変更する対話: Story = {
  args: { sessions: ONLY_THIS_DEVICE, signedIn: SIGNED_IN_LOCALLY },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(
      canvas.getByRole('button', { name: 'パスワードを変更' }),
    )

    const dialog = within(await within(document.body).findByRole('alertdialog'))

    const current = await dialog.findByLabelText('いまのパスワード')
    const replacement = await dialog.findByLabelText('新しいパスワード')

    await expect(current).toHaveAttribute('type', 'password')
    await expect(replacement).toHaveAttribute('type', 'password')

    const [showCurrent, showReplacement] = await dialog.findAllByRole(
      'button',
      {
        name: 'パスワードを表示する',
      },
    )

    await userEvent.click(showCurrent)

    await expect(current).toHaveAttribute('type', 'text')
    await expect(replacement).toHaveAttribute('type', 'password')

    await userEvent.click(showReplacement)

    await expect(replacement).toHaveAttribute('type', 'text')
  },
}

export const 狭い幅で名前が長いセッション: Story = {
  args: { sessions: LONG_NAMES },
  parameters: { screen: { width: 768, height: 1024 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const subject = canvas.getByText(A_SUBJECT)
    const cell = subject.closest('td')
    const table = subject.closest('table')

    if (!cell || !table) {
      throw new Error('the name is not in a list')
    }

    const width = cell.getBoundingClientRect().width

    await expect(width).toBeGreaterThanOrEqual(160)
    await expect(width).toBeLessThan(260)
    await expect(table.getBoundingClientRect().width).toBeLessThan(
      table.getBoundingClientRect().width - width + 260,
    )
    await expect(subject.getBoundingClientRect().height).toBeGreaterThan(
      Number.parseFloat(getComputedStyle(subject).lineHeight),
    )
  },
}

const LAST_YEAR = formatMoment(
  Date.UTC(new Date().getUTCFullYear() - 1, 11, 31, 14, 59),
)

export const 年の付く日時も作成と取得日時の列に収まる: Story = {
  args: {
    sessions: SESSIONS.map((session) => ({
      ...session,
      createdAt: LAST_YEAR,
      lastUsedAt: LAST_YEAR,
    })),
  },
  parameters: { screen: { width: 768, height: 1024 } },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const cells = rowsOfTheTableHeaded(canvasElement, '端末').flatMap((row) => [
      cellOf(row, CREATED_COLUMN),
      cellOf(row, TAKEN_COLUMN),
    ])

    await expect(cells).toHaveLength(SESSIONS.length * 2)

    for (const cell of cells) {
      const drawn = getComputedStyle(cell)
      const room =
        cell.clientWidth -
        Number.parseFloat(drawn.paddingLeft) -
        Number.parseFloat(drawn.paddingRight)
      const words = document.createRange()

      words.selectNodeContents(cell)

      await expect(cell.textContent).toMatch(/^\d{4}\//)
      await expect(words.getBoundingClientRect().width).toBeLessThanOrEqual(
        room,
      )
    }
  },
}

export const 狭い幅で収まらないほどのセッション: Story = {
  args: { sessions: MORE_SESSIONS_THAN_FIT },
  parameters: { screen: { width: 768, height: 1024 } },
  play: async ({ canvasElement }) => {
    await scrollsInsideWithItsHeaderHeld(canvasElement, '端末')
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

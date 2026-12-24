import { useState, type ComponentProps } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import {
  expect,
  fn,
  screen,
  userEvent,
  waitFor,
  within,
  type Mock,
} from 'storybook/test'

import {
  DELIVERIES_UNREAD,
  type DeliveryPageRead,
  type NotificationDelivery,
  type NotificationWrite,
  type TestSending,
} from '@/lib/notifications'
import type { ReadDeliveries } from '@/hooks/useDeliveryLog'
import {
  NO_PUBLIC_ORIGIN,
  NotificationsView,
  type NotificationActions,
} from '@/components/notifications/notifications-view'
import type { BrowserChoice } from '@/components/notifications/add-destination-dialog'
import { THIS_DEVICE } from '@/components/notifications/this-device-chip'
import { DENIED_HERE, REASON_OF } from '@/lib/web-push'
import { REFUSED_ADDRESS } from '@/components/notifications/webhook-field'
import { inTheSettings } from '@/stories/frames'
import { PHONE } from '@/stories/rows-as-cards'
import {
  DELIVERIES,
  DESTINATIONS,
  DISCORD_ROOM,
  HISTORY_PAGE,
  EMPTY_NOTIFICATIONS_SCREEN,
  HOME_SLACK,
  IPAD_FINGERPRINT,
  IPAD_SAFARI,
  NOTIFICATIONS_NOW,
  NOTIFICATIONS_SCREEN,
  TWENTY_RULE_SETS,
  historyOf,
  readerOf,
  screenOfHistories,
} from '@/stories/fixtures/notifications'
import { saying } from '@/stories/saying'

const OK: NotificationWrite = { state: 'ok' }

const SLACK_ADDRESS = 'https://hooks.slack.com/services/T0AB12CD/B0EF34GH/a1b2'

const DISCORD_ADDRESS = 'https://discord.com/api/webhooks/1234567890/9f3e'

const REFUSED = 'https://hook.example.jp/carina'

const addWebhook = fn<NotificationActions['onAddWebhook']>(async () => OK)

const addBrowser = fn<BrowserChoice['onAdd']>(async () => OK)

const forgetBrowser = fn<NonNullable<BrowserChoice['onForget']>>(
  async () => undefined,
)

const BROWSER: BrowserChoice = {
  here: 'Windows の Chrome',
  onAdd: addBrowser,
  onForget: forgetBrowser,
}

const ON_A_PHONE: BrowserChoice = { ...BROWSER, here: 'iPhone の Safari' }

const ON_THE_IPAD: BrowserChoice = {
  ...BROWSER,
  here: 'iPad の Safari',
  fingerprint: IPAD_FINGERPRINT,
}

const toggleDestination = fn<NotificationActions['onToggleDestination']>(
  async () => OK,
)

const testDestination = fn<NotificationActions['onTestDestination']>(
  async (id): Promise<TestSending> =>
    id === DISCORD_ROOM.id
      ? { state: 'ok', delivered: false, failure: 'timedOut' }
      : { state: 'ok', delivered: true },
)

const reviseDestination = fn<NotificationActions['onReviseDestination']>(
  async () => OK,
)

const removeDestination = fn<NotificationActions['onRemoveDestination']>(
  async () => OK,
)

const addRuleSet = fn<NotificationActions['onAddRuleSet']>(async () => OK)

const reviseRuleSet = fn<NotificationActions['onReviseRuleSet']>(async () => OK)

const toggleRuleSet = fn<NotificationActions['onToggleRuleSet']>(async () => OK)

const removeRuleSet = fn<NotificationActions['onRemoveRuleSet']>(async () => OK)

const settleLead = fn<NotificationActions['onSettleLead']>(async () => OK)

const SLACK_HISTORY = historyOf(HOME_SLACK, 140, 7)

const DISCORD_HISTORY = historyOf(DISCORD_ROOM, 40, 31)

const SHORTER_HISTORY = historyOf(IPAD_SAFARI, 70, 7)

const readDeliveries = fn<ReadDeliveries>(readerOf(DELIVERIES))

const readSlack = fn<ReadDeliveries>(readerOf(SLACK_HISTORY))

const readShorter = fn<ReadDeliveries>(readerOf(SHORTER_HISTORY))

const readSlackAndDiscord = fn<ReadDeliveries>(
  readerOf(SLACK_HISTORY, DISCORD_HISTORY),
)

const readNothingYet = fn<ReadDeliveries>(
  () => new Promise<DeliveryPageRead>(() => {}),
)

const readFailingOnce: Mock<ReadDeliveries> = fn(
  async (destinationId, after): Promise<DeliveryPageRead> =>
    readFailingOnce.mock.calls.length === 1
      ? { state: 'unread', message: DELIVERIES_UNREAD }
      : readerOf(SLACK_HISTORY)(destinationId, after),
)

const ACTIONS: NotificationActions = {
  onAddWebhook: addWebhook,
  onToggleDestination: toggleDestination,
  onTestDestination: testDestination,
  onReviseDestination: reviseDestination,
  onRemoveDestination: removeDestination,
  onAddRuleSet: addRuleSet,
  onReviseRuleSet: reviseRuleSet,
  onToggleRuleSet: toggleRuleSet,
  onRemoveRuleSet: removeRuleSet,
  onSettleLead: settleLead,
  onReadDeliveries: readDeliveries,
}

const meta = {
  title: 'Screens/設定/管理/通知',
  component: NotificationsView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/notifications' },
    },
    layout: 'fullscreen',
  },
  args: {
    screen: NOTIFICATIONS_SCREEN,
    actions: ACTIONS,
    browser: BROWSER,
    now: NOTIFICATIONS_NOW,
  },
  decorators: [inTheSettings],
} satisfies Meta<typeof NotificationsView>

export default meta

type Story = StoryObj<typeof meta>

async function fromTheMenu(
  canvasElement: HTMLElement,
  name: string,
  item: string,
) {
  await userEvent.click(
    within(canvasElement).getByRole('button', { name: `${name} の操作` }),
  )
  await userEvent.click(await screen.findByRole('menuitem', { name: item }))
}

function shownIn(scope: HTMLElement, text: string): HTMLElement[] {
  return within(scope)
    .queryAllByText(text)
    .filter((one) => one.getClientRects().length > 0)
}

async function openTheAdding(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const destinations = canvas.getByRole('heading', { name: '送り先' })
    .parentElement as HTMLElement

  await userEvent.click(
    within(destinations).getByRole('button', { name: '追加' }),
  )

  return screen.findByRole('dialog', { name: '送り先を追加' })
}

async function openTheWebhookForm(canvasElement: HTMLElement) {
  const dialog = await openTheAdding(canvasElement)

  await userEvent.click(
    within(dialog).getByRole('button', { name: /Slack・Discord/ }),
  )

  return dialog
}

async function openTheBrowserForm(canvasElement: HTMLElement) {
  const dialog = await openTheAdding(canvasElement)

  await userEvent.click(
    within(dialog).getByRole('button', { name: /このブラウザ/ }),
  )

  return dialog
}

export const 通常: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const destinations = within(canvas.getByRole('list', { name: '送り先' }))

    await expect(canvas.getByText(NO_PUBLIC_ORIGIN)).toBeVisible()
    await expect(destinations.getAllByRole('listitem')).toHaveLength(3)
    await expect(
      destinations.getByText('届いていない · 時間切れ'),
    ).toBeVisible()
    await expect(
      destinations.getByRole('button', { name: '家の Slack の操作' }),
    ).toBeVisible()
    await expect(
      destinations.queryByRole('button', { name: /テスト送信|変更|削除/ }),
    ).toBeNull()
    await expect(
      destinations
        .getAllByText(/^(Slack|Discord|Web Push)$/)
        .map((chip) => chip.dataset.kind),
    ).toEqual(['slack', 'discord', 'webPush'])
    await expect(
      canvas.getByText(
        '録画の欠け・失敗 · エンコードの失敗 · 競合・取り逃し · 異常の発生 · 切断',
      ),
    ).toBeVisible()
    await expect(
      within(canvas.getByRole('group', { name: '通知時刻' })).getByRole(
        'button',
        { name: '3 分前' },
      ),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      within(canvas.getByRole('list', { name: '通知の履歴' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(8)
  },
}

export const 公開のアドレスがある: Story = {
  args: {
    screen: {
      ...NOTIFICATIONS_SCREEN,
      settings: { notifyLeadMinutes: 3, publicOriginKnown: true },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText(NO_PUBLIC_ORIGIN)).toBeNull()
  },
}

export const 何もない: Story = {
  args: { screen: EMPTY_NOTIFICATIONS_SCREEN },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText('送り先がありません')).toBeVisible()
    await expect(canvas.getByText('通知ルールがありません')).toBeVisible()
    await expect(canvas.getByText('通知の履歴はありません')).toBeVisible()

    const ruleSets = canvas.getByRole('heading', { name: '通知ルール' })
      .parentElement as HTMLElement

    await expect(
      within(ruleSets).getByRole('button', { name: '追加' }),
    ).toBeDisabled()
  },
}

export const 送り先が多い: Story = {
  args: {
    screen: {
      ...NOTIFICATIONS_SCREEN,
      destinations: [
        ...DESTINATIONS,
        {
          ...HOME_SLACK,
          id: 'dest-slack-2',
          name: '実家のリビングの Slack のお知らせ用チャンネル',
          tail: 'c3d4',
          enabled: false,
          lastResultAt: '2026-11-08T12:03:00Z',
          lastFailure: 'rejected',
        },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('switch', {
        name: '実家のリビングの Slack のお知らせ用チャンネル を有効にする',
      }),
    ).not.toBeChecked()
    await expect(canvas.getByText('届かなかった · 断られた')).toBeVisible()
  },
}

export const 開けない送り先: Story = {
  args: {
    screen: {
      ...NOTIFICATIONS_SCREEN,
      destinations: [{ ...HOME_SLACK, readable: false }, DISCORD_ROOM],
    },
  },
  play: async ({ canvasElement }) => {
    const slack = within(
      within(canvasElement)
        .getByRole('list', { name: '送り先' })
        .querySelector(`[data-destination="${HOME_SLACK.id}"]`) as HTMLElement,
    )

    await expect(slack.getByText('開けない')).toBeVisible()
  },
}

export const 通知ルールが上限: Story = {
  args: {
    screen: { ...NOTIFICATIONS_SCREEN, ruleSets: TWENTY_RULE_SETS },
  },
  play: async ({ canvasElement }) => {
    const ruleSets = within(canvasElement).getByRole('heading', {
      name: '通知ルール',
    }).parentElement as HTMLElement

    await expect(
      within(ruleSets).getByRole('button', { name: '追加' }),
    ).toBeDisabled()
  },
}

export const テスト送信: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    testDestination.mockClear()

    await fromTheMenu(canvasElement, '家の Slack', 'テスト送信')
    await fromTheMenu(canvasElement, 'Discord の通知部屋', 'テスト送信')

    const destinations = within(canvas.getByRole('list', { name: '送り先' }))

    await waitFor(() => expect(testDestination).toHaveBeenCalledTimes(2))
    await expect(
      await destinations.findByText('テスト送信 · 送信済み'),
    ).toBeVisible()
    await expect(
      await destinations.findByText('テスト送信 · 届かなかった · 時間切れ'),
    ).toBeVisible()
    await expect(destinations.queryByText('届いていない · 時間切れ')).toBeNull()
  },
}

export const 操作のメニュー: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '家の Slack の操作' }),
    )

    const menu = within(await screen.findByRole('menu'))

    await expect(
      menu.getAllByRole('menuitem').map((item) => item.textContent),
    ).toEqual(['テスト送信', '変更', '削除'])
  },
}

export const 操作のメニュー_このブラウザ: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', {
        name: 'iPad の Safari の操作',
      }),
    )

    const menu = within(await screen.findByRole('menu'))

    await expect(
      menu.getAllByRole('menuitem').map((item) => item.textContent),
    ).toEqual(['テスト送信', '削除'])
  },
}

export const 有効を切り替える: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const slack = canvas.getByRole('switch', {
      name: '家の Slack を有効にする',
    })

    toggleDestination.mockClear()

    await userEvent.click(slack)

    await waitFor(() =>
      expect(toggleDestination).toHaveBeenCalledWith(HOME_SLACK.id, false),
    )
    await expect(slack).not.toBeChecked()
  },
}

export const 切り替えを断られる: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onToggleRuleSet: async () => ({
        state: 'rejected',
        message: 'この通知ルールは残っていないため、変更できませんでした。',
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const away = canvas.getByRole('switch', { name: '留守の週 を有効にする' })

    await userEvent.click(away)

    await expect(
      await screen.findByText(
        saying('この通知ルールは残っていないため、変更できませんでした。'),
      ),
    ).toBeVisible()
    await waitFor(() => expect(away).not.toBeChecked())
  },
}

const NOT_REACHED_REVISING =
  '送り先を変更できませんでした。時間をおいてからもう一度お試しください。'

const NOT_REACHED_REMOVING =
  '送り先を削除できませんでした。時間をおいてからもう一度お試しください。'

const LEAD_NOT_SETTLED =
  '通知時刻を変更できませんでした。時間をおいてからもう一度お試しください。'

const TESTED_TOO_SOON =
  '続けてテスト送信はできません。1 分ほどおいてからお試しください。'

const RULE_SETS_FULL = '通知ルールは 20 本までのため、追加できませんでした。'

const CHOSEN_DESTINATION_GONE =
  '選んだ送り先が残っていないため、変更できませんでした。'

const RULE_SET_NOT_REMOVED =
  '通知ルールを削除できませんでした。時間をおいてからもう一度お試しください。'

function turnedAway(message: string) {
  return async (): Promise<NotificationWrite> => ({
    state: 'rejected',
    message,
  })
}

async function aToastSays(words: string) {
  const said = await screen.findByText(saying(words))

  await expect(said.closest('[data-slot="toast"]')).toBeVisible()
}

export const 送り先の切り替えを断られる: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onToggleDestination: turnedAway(NOT_REACHED_REVISING),
    },
  },
  play: async ({ canvasElement }) => {
    const slack = within(canvasElement).getByRole('switch', {
      name: '家の Slack を有効にする',
    })

    await expect(slack).toBeChecked()

    await userEvent.click(slack)

    await aToastSays(NOT_REACHED_REVISING)
    await waitFor(() => expect(slack).toBeChecked())
  },
}

export const 通知時刻を断られる: Story = {
  args: {
    actions: { ...ACTIONS, onSettleLead: turnedAway(LEAD_NOT_SETTLED) },
  },
  play: async ({ canvasElement }) => {
    const lead = within(
      within(canvasElement).getByRole('group', {
        name: '通知時刻',
      }),
    )

    await userEvent.click(lead.getByRole('button', { name: '5 分前' }))

    await aToastSays(LEAD_NOT_SETTLED)
    await waitFor(() =>
      expect(lead.getByRole('button', { name: '3 分前' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    )
    await expect(lead.getByRole('button', { name: '5 分前' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  },
}

export const テスト送信を断られる: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onTestDestination: async () => ({
        state: 'rejected',
        message: TESTED_TOO_SOON,
      }),
    },
  },
  play: async ({ canvasElement }) => {
    await fromTheMenu(canvasElement, '家の Slack', 'テスト送信')

    await aToastSays(TESTED_TOO_SOON)
    await expect(
      within(
        within(canvasElement).getByRole('list', { name: '送り先' }),
      ).queryByText(/^テスト送信 · /),
    ).toBeNull()
  },
}

export const 通知時刻を変える: Story = {
  play: async ({ canvasElement }) => {
    const lead = within(
      within(canvasElement).getByRole('group', {
        name: '通知時刻',
      }),
    )

    settleLead.mockClear()

    await userEvent.click(lead.getByRole('button', { name: '5 分前' }))

    await waitFor(() => expect(settleLead).toHaveBeenCalledWith(5))
    await expect(lead.getByRole('button', { name: '5 分前' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

export const 通知の履歴を送り先で絞る: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('combobox', { name: '送り先' }))
    await userEvent.click(
      await screen.findByRole('option', { name: 'Discord の通知部屋' }),
    )

    await waitFor(() =>
      expect(
        within(canvas.getByRole('list', { name: '通知の履歴' })).getAllByRole(
          'listitem',
        ),
      ).toHaveLength(3),
    )
    await waitFor(() =>
      expect(
        canvas.getByRole('combobox', { name: '送り先' }),
      ).toHaveTextContent('Discord の通知部屋'),
    )
  },
}

export const 送り先を追加_種類を選ぶ: Story = {
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheAdding(canvasElement))

    await expect(
      dialog.getByRole('button', { name: /Slack・Discord の URL に送ります/ }),
    ).toBeVisible()
    await expect(
      dialog.getByText('Windows の Chrome に通知を出します'),
    ).toBeVisible()
  },
}

export const 送り先を追加_Webhookだけ: Story = {
  args: { browser: undefined },
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheAdding(canvasElement))

    await expect(dialog.getByLabelText('Webhook の URL')).toBeVisible()
    await expect(dialog.queryByRole('button', { name: '戻る' })).toBeNull()
    await expect(
      dialog.queryByRole('button', { name: /Slack・Discord/ }),
    ).toBeNull()
  },
}

export const 送り先を追加_Slack: Story = {
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheWebhookForm(canvasElement))
    const add = dialog.getByRole('button', { name: '追加' })

    await expect(add).toBeDisabled()

    await userEvent.type(dialog.getByLabelText('名前'), '家の Slack')
    await userEvent.type(dialog.getByLabelText('Webhook の URL'), SLACK_ADDRESS)

    await expect(dialog.getByText('Slack として登録します')).toBeVisible()
    await expect(
      dialog.getByText('保存したあとは末尾だけが見えます'),
    ).toBeVisible()
    await expect(add).toBeEnabled()
  },
}

export const 送り先を追加_Discord: Story = {
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheWebhookForm(canvasElement))

    await userEvent.type(dialog.getByLabelText('名前'), 'Discord の通知部屋')
    await userEvent.type(
      dialog.getByLabelText('Webhook の URL'),
      DISCORD_ADDRESS,
    )

    await expect(dialog.getByText('Discord として登録します')).toBeVisible()
    await expect(dialog.getByRole('button', { name: '追加' })).toBeEnabled()
  },
}

export const 送り先を追加_受け付けないURL: Story = {
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheWebhookForm(canvasElement))
    const address = dialog.getByLabelText('Webhook の URL')

    await userEvent.type(dialog.getByLabelText('名前'), '自作の受け口')
    await userEvent.type(address, REFUSED)

    await expect(dialog.queryByText(REFUSED_ADDRESS)).toBeNull()

    await userEvent.tab()

    await expect(dialog.getByText(REFUSED_ADDRESS)).toBeVisible()
    await expect(address).toHaveAttribute('aria-invalid', 'true')
    await expect(dialog.getByRole('button', { name: '追加' })).toBeDisabled()
  },
}

export const 送り先を追加_戻る: Story = {
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheWebhookForm(canvasElement))

    await userEvent.click(dialog.getByRole('button', { name: '戻る' }))

    await expect(
      dialog.getByRole('button', { name: /Slack・Discord/ }),
    ).toBeVisible()
    await expect(dialog.queryByRole('button', { name: '戻る' })).toBeNull()
  },
}

export const 送り先を追加_このブラウザ: Story = {
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheBrowserForm(canvasElement))

    addBrowser.mockClear()

    await expect(dialog.getByLabelText('名前')).toHaveValue('Windows の Chrome')

    await userEvent.click(dialog.getByRole('button', { name: '許可して追加' }))

    await waitFor(() =>
      expect(addBrowser).toHaveBeenCalledWith({ name: 'Windows の Chrome' }),
    )
  },
}

export const 送り先を追加_通知を拒否している: Story = {
  args: { browser: { ...BROWSER, reason: DENIED_HERE } },
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheBrowserForm(canvasElement))

    await expect(dialog.getByText(saying(DENIED_HERE))).toBeVisible()
    await expect(
      dialog.getByRole('button', { name: '許可して追加' }),
    ).toBeDisabled()
  },
}

export const 送り先を追加_通知に対応していない: Story = {
  args: { browser: { ...BROWSER, reason: REASON_OF.unsupported } },
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheBrowserForm(canvasElement))

    await expect(
      dialog.getByText('このブラウザは通知に対応していません'),
    ).toBeVisible()
    await expect(
      dialog.getByRole('button', { name: '許可して追加' }),
    ).toBeDisabled()
  },
}

export const 送り先を追加_ホーム画面から開いていない: Story = {
  args: { browser: { ...ON_A_PHONE, reason: REASON_OF.homeScreenOnly } },
  parameters: { screen: PHONE, coarse: true },
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheBrowserForm(canvasElement))

    await expect(
      dialog.getByText('ホーム画面に追加した Vela から使えます'),
    ).toBeVisible()
    await expect(
      dialog.getByRole('button', { name: '許可して追加' }),
    ).toBeDisabled()
  },
}

export const 送り先を追加_公開のアドレスがない: Story = {
  args: {
    screen: {
      ...NOTIFICATIONS_SCREEN,
      settings: { ...NOTIFICATIONS_SCREEN.settings, publicOriginKnown: false },
    },
    browser: { ...BROWSER, reason: REASON_OF.noPublicOrigin },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheBrowserForm(canvasElement))

    await expect(
      dialog.getByText('通知を送るには公開のアドレスの設定が要ります'),
    ).toBeVisible()
    await expect(
      dialog.getByRole('button', { name: '許可して追加' }),
    ).toBeDisabled()
  },
}

export const 送り先を追加_このブラウザを断られる: Story = {
  args: {
    browser: {
      ...BROWSER,
      onAdd: async () => ({
        state: 'rejected',
        message: 'このブラウザには送れないため、追加できませんでした。',
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheBrowserForm(canvasElement))

    await userEvent.click(dialog.getByRole('button', { name: '許可して追加' }))

    await expect(
      await dialog.findByText(
        saying('このブラウザには送れないため、追加できませんでした。'),
      ),
    ).toBeVisible()
    await expect(dialog.getByLabelText('名前')).toHaveValue('Windows の Chrome')
    await expect(
      dialog.getByRole('button', { name: '許可して追加' }),
    ).toBeEnabled()
  },
}

export const この端末: Story = {
  args: { browser: ON_THE_IPAD },
  play: async ({ canvasElement }) => {
    const list = within(canvasElement).getByRole('list', { name: '送り先' })
    const own = list.querySelector<HTMLElement>(
      `[data-destination="${IPAD_SAFARI.id}"]`,
    )!

    await expect(shownIn(own, THIS_DEVICE)).toHaveLength(1)
    await expect(shownIn(list, THIS_DEVICE)).toHaveLength(1)
  },
}

export const 送り先を追加_この端末は追加済み: Story = {
  args: { browser: ON_THE_IPAD },
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheAdding(canvasElement))
    const own = dialog.getByRole('button', { name: /このブラウザ/ })

    await expect(own).toBeDisabled()
    await expect(own).toHaveTextContent('iPad の Safari は追加済みです')
    await expect(shownIn(own, THIS_DEVICE)).toHaveLength(1)
    await expect(
      dialog.getByRole('button', { name: /Slack・Discord/ }),
    ).toBeEnabled()
  },
}

export const この端末を削除: Story = {
  args: { browser: ON_THE_IPAD },
  play: async ({ canvasElement }) => {
    removeDestination.mockClear()
    forgetBrowser.mockClear()

    await fromTheMenu(canvasElement, 'iPad の Safari', '削除')
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: '削除する',
      }),
    )

    await waitFor(() =>
      expect(removeDestination).toHaveBeenCalledWith(IPAD_SAFARI.id),
    )
    await waitFor(() => expect(forgetBrowser).toHaveBeenCalledTimes(1))
  },
}

export const ほかのブラウザを削除: Story = {
  play: async ({ canvasElement }) => {
    removeDestination.mockClear()
    forgetBrowser.mockClear()

    await fromTheMenu(canvasElement, 'iPad の Safari', '削除')
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: '削除する',
      }),
    )

    await waitFor(() =>
      expect(removeDestination).toHaveBeenCalledWith(IPAD_SAFARI.id),
    )
    await expect(forgetBrowser).not.toHaveBeenCalled()
  },
}

export const 送り先を追加する: Story = {
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheWebhookForm(canvasElement))

    addWebhook.mockClear()

    await userEvent.type(dialog.getByLabelText('名前'), '家の Slack')
    await userEvent.type(dialog.getByLabelText('Webhook の URL'), SLACK_ADDRESS)
    await userEvent.click(dialog.getByRole('button', { name: '追加' }))

    await waitFor(() =>
      expect(addWebhook).toHaveBeenCalledWith({
        name: '家の Slack',
        url: SLACK_ADDRESS,
      }),
    )
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: '送り先を追加' })).toBeNull(),
    )
  },
}

export const 送り先の追加を断られる: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onAddWebhook: async () => ({
        state: 'rejected',
        message: 'この URL は受け付けられません。',
      }),
    },
  },
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheWebhookForm(canvasElement))

    await userEvent.type(dialog.getByLabelText('名前'), '家の Slack')
    await userEvent.type(dialog.getByLabelText('Webhook の URL'), SLACK_ADDRESS)
    await userEvent.click(dialog.getByRole('button', { name: '追加' }))

    await expect(
      await dialog.findByText(saying('この URL は受け付けられません。')),
    ).toBeVisible()
    await expect(dialog.getByLabelText('名前')).toHaveValue('家の Slack')
    await expect(dialog.getByLabelText('Webhook の URL')).toHaveValue(
      SLACK_ADDRESS,
    )
    await expect(dialog.getByRole('button', { name: '追加' })).toBeEnabled()
  },
}

export const 送り先を変更: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await fromTheMenu(canvasElement, '家の Slack', '変更')

    const dialog = within(
      await screen.findByRole('dialog', { name: '送り先を変更' }),
    )
    const address = dialog.getByLabelText('Webhook の URL')

    await expect(dialog.getByLabelText('名前')).toHaveValue('家の Slack')
    await expect(address).toHaveValue('')
    await expect(address).toHaveAttribute(
      'placeholder',
      '変えないときは空のまま',
    )
    await expect(dialog.getByText('Slack · 末尾 …a1b2')).toBeVisible()
    await expect(dialog.getByRole('switch', { name: '有効' })).toBeChecked()
  },
}

export const 送り先の変更を保存する: Story = {
  play: async ({ canvasElement }) => {
    reviseDestination.mockClear()

    await fromTheMenu(canvasElement, '家の Slack', '変更')

    const dialog = within(
      await screen.findByRole('dialog', { name: '送り先を変更' }),
    )

    await userEvent.click(dialog.getByRole('button', { name: '保存' }))

    await waitFor(() =>
      expect(reviseDestination).toHaveBeenCalledWith(HOME_SLACK.id, {
        name: '家の Slack',
        enabled: true,
      }),
    )
  },
}

export const 送り先の変更を断られる: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onReviseDestination: turnedAway('この URL は受け付けられません。'),
    },
  },
  play: async ({ canvasElement }) => {
    await fromTheMenu(canvasElement, '家の Slack', '変更')

    const dialog = within(
      await screen.findByRole('dialog', { name: '送り先を変更' }),
    )

    await userEvent.type(dialog.getByLabelText('名前'), '(居間)')
    await userEvent.type(
      dialog.getByLabelText('Webhook の URL'),
      DISCORD_ADDRESS,
    )
    await userEvent.click(dialog.getByRole('switch', { name: '有効' }))
    await userEvent.click(dialog.getByRole('button', { name: '保存' }))

    await expect(
      await dialog.findByText(saying('この URL は受け付けられません。')),
    ).toBeVisible()
    await expect(dialog.getByLabelText('名前')).toHaveValue('家の Slack(居間)')
    await expect(dialog.getByLabelText('Webhook の URL')).toHaveValue(
      DISCORD_ADDRESS,
    )
    await expect(dialog.getByRole('switch', { name: '有効' })).not.toBeChecked()
    await expect(dialog.getByRole('button', { name: '保存' })).toBeEnabled()
  },
}

export const 送り先の削除を断られる: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onRemoveDestination: turnedAway(NOT_REACHED_REMOVING),
    },
  },
  play: async ({ canvasElement }) => {
    await fromTheMenu(canvasElement, 'Discord の通知部屋', '削除')

    const asked = within(await screen.findByRole('alertdialog'))

    await userEvent.click(asked.getByRole('button', { name: '削除する' }))

    await expect(
      await asked.findByText(saying(NOT_REACHED_REMOVING)),
    ).toBeVisible()
    await expect(asked.getByRole('button', { name: '削除する' })).toBeEnabled()

    await userEvent.click(asked.getByRole('button', { name: 'キャンセル' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await expect(
      within(canvasElement).getByRole('button', {
        name: 'Discord の通知部屋 の操作',
      }),
    ).toBeVisible()
  },
}

export const 送り先を削除: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    removeDestination.mockClear()

    await fromTheMenu(canvasElement, 'Discord の通知部屋', '削除')

    const asked = within(await screen.findByRole('alertdialog'))

    await expect(asked.getByText('この送り先を削除します')).toBeVisible()
    await expect(asked.getByText('Discord の通知部屋')).toBeVisible()
    await expect(
      asked.getByText(saying('通知ルール「録画の記録」も削除します。')),
    ).toBeVisible()

    await userEvent.click(asked.getByRole('button', { name: '削除する' }))

    await waitFor(() =>
      expect(removeDestination).toHaveBeenCalledWith(DISCORD_ROOM.id),
    )
  },
}

const DESTINATION_GONE = 'この送り先は残っていないため、変更できませんでした。'

const DESTINATION_GONE_REMOVING =
  'この送り先は残っていないため、削除できませんでした。'

const RULE_SET_GONE = 'この通知ルールは残っていないため、変更できませんでした。'

const RULE_SET_GONE_REMOVING =
  'この通知ルールは残っていないため、削除できませんでした。'

function RemovedElsewhere(props: ComponentProps<typeof NotificationsView>) {
  const [held, setHeld] = useState(props.screen)

  const refusedAs =
    (message: string) =>
    async (id: string): Promise<NotificationWrite> => {
      setHeld((was) => ({
        ...was,
        destinations: was.destinations.filter((one) => one.id !== id),
        ruleSets: was.ruleSets.filter((one) => one.id !== id),
      }))

      return { state: 'rejected', message, gone: true }
    }

  return (
    <NotificationsView
      {...props}
      screen={held}
      actions={{
        ...props.actions,
        onReviseDestination: refusedAs(DESTINATION_GONE),
        onRemoveDestination: refusedAs(DESTINATION_GONE_REMOVING),
        onReviseRuleSet: refusedAs(RULE_SET_GONE),
        onRemoveRuleSet: refusedAs(RULE_SET_GONE_REMOVING),
      }}
    />
  )
}

async function theToastSays(words: string) {
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())

  const said = await screen.findByText(saying(words))

  await expect(said.closest('[data-slot="toast"]')).toBeVisible()
  await expect(said.scrollWidth).toBeLessThanOrEqual(said.clientWidth)
}

export const よそで消された送り先を保存する: Story = {
  render: (args) => <RemovedElsewhere {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await fromTheMenu(canvasElement, '家の Slack', '変更')

    const dialog = within(
      await screen.findByRole('dialog', { name: '送り先を変更' }),
    )

    await userEvent.type(dialog.getByLabelText('名前'), '(居間)')
    await userEvent.click(dialog.getByRole('button', { name: '保存' }))

    await theToastSays(DESTINATION_GONE)
    await expect(
      within(canvas.getByRole('list', { name: '送り先' })).getAllByRole(
        'listitem',
      ),
    ).toHaveLength(2)
  },
}

export const よそで消された送り先を削除する: Story = {
  render: (args) => <RemovedElsewhere {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await fromTheMenu(canvasElement, 'Discord の通知部屋', '削除')
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: '削除する',
      }),
    )

    await theToastSays(DESTINATION_GONE_REMOVING)
    await expect(
      canvas.queryByRole('button', { name: 'Discord の通知部屋 の操作' }),
    ).toBeNull()
  },
}

export const よそで消された通知ルールを保存する: Story = {
  render: (args) => <RemovedElsewhere {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await fromTheMenu(canvasElement, '困ったときだけ', '変更')

    const dialog = within(
      await screen.findByRole('dialog', { name: '通知ルールを変更' }),
    )

    await userEvent.click(
      within(dialog.getByRole('group', { name: '録画' })).getByRole('button', {
        name: '開始',
      }),
    )
    await userEvent.click(dialog.getByRole('button', { name: '保存' }))

    await theToastSays(RULE_SET_GONE)
    await expect(
      canvas.queryByRole('button', { name: '困ったときだけ の操作' }),
    ).toBeNull()
  },
}

export const よそで消された通知ルールを削除する: Story = {
  render: (args) => <RemovedElsewhere {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await fromTheMenu(canvasElement, '困ったときだけ', '変更')

    const dialog = within(
      await screen.findByRole('dialog', { name: '通知ルールを変更' }),
    )

    await userEvent.click(
      dialog.getByRole('button', { name: '困ったときだけ を削除' }),
    )
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: '削除する',
      }),
    )

    await theToastSays(RULE_SET_GONE_REMOVING)
    await expect(
      canvas.queryByRole('button', { name: '困ったときだけ の操作' }),
    ).toBeNull()
  },
}

export const 送り先を削除_ほかにも送る通知ルール: Story = {
  play: async ({ canvasElement }) => {
    await fromTheMenu(canvasElement, '家の Slack', '削除')

    const asked = within(await screen.findByRole('alertdialog'))

    await expect(asked.getByText('家の Slack')).toBeVisible()
    await expect(asked.queryByText(/も削除します/)).toBeNull()
  },
}

export const 通知ルールを変更: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await fromTheMenu(canvasElement, '困ったときだけ', '変更')

    const dialog = within(
      await screen.findByRole('dialog', { name: '通知ルールを変更' }),
    )
    const recording = within(dialog.getByRole('group', { name: '録画' }))
    const to = within(dialog.getByRole('group', { name: '送り先' }))

    await expect(dialog.getByLabelText('名前')).toHaveValue('困ったときだけ')
    await expect(
      recording.getByRole('button', { name: '開始' }),
    ).toHaveAttribute('aria-pressed', 'false')
    await expect(
      recording.getByRole('button', { name: '欠け' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      to.getByRole('button', { name: 'Discord の通知部屋' }),
    ).toHaveAttribute('aria-pressed', 'false')
    await expect(
      dialog.getByRole('button', { name: '困ったときだけ を削除' }),
    ).toBeVisible()

    const body = document.querySelector<HTMLElement>(
      '[role="dialog"] [data-slot="dialog-body"]',
    )!

    await expect(body.scrollHeight).toBeLessThanOrEqual(body.clientHeight)
  },
}

export const 通知ルールを保存する: Story = {
  play: async ({ canvasElement }) => {
    reviseRuleSet.mockClear()

    await fromTheMenu(canvasElement, '困ったときだけ', '変更')

    const dialog = within(
      await screen.findByRole('dialog', { name: '通知ルールを変更' }),
    )
    const recording = within(dialog.getByRole('group', { name: '録画' }))

    await userEvent.click(recording.getByRole('button', { name: '開始' }))
    await userEvent.click(dialog.getByRole('button', { name: '保存' }))

    await waitFor(() =>
      expect(reviseRuleSet).toHaveBeenCalledWith(
        'rule-trouble',
        expect.objectContaining({
          events: expect.arrayContaining(['recordingStarted']),
        }),
      ),
    )
  },
}

export const 通知ルールの保存を断られる: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onReviseRuleSet: turnedAway(CHOSEN_DESTINATION_GONE),
    },
  },
  play: async ({ canvasElement }) => {
    await fromTheMenu(canvasElement, '困ったときだけ', '変更')

    const dialog = within(
      await screen.findByRole('dialog', { name: '通知ルールを変更' }),
    )
    const recording = within(dialog.getByRole('group', { name: '録画' }))
    const to = within(dialog.getByRole('group', { name: '送り先' }))

    await userEvent.type(dialog.getByLabelText('名前'), '(夜)')
    await userEvent.click(recording.getByRole('button', { name: '開始' }))
    await userEvent.click(
      to.getByRole('button', { name: 'Discord の通知部屋' }),
    )
    await userEvent.click(dialog.getByRole('button', { name: '保存' }))

    await expect(
      await dialog.findByText(saying(CHOSEN_DESTINATION_GONE)),
    ).toBeVisible()
    await expect(dialog.getByLabelText('名前')).toHaveValue(
      '困ったときだけ(夜)',
    )
    await expect(
      recording.getByRole('button', { name: '開始' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      to.getByRole('button', { name: 'Discord の通知部屋' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.getByRole('button', { name: '保存' })).toBeEnabled()
  },
}

export const 通知ルールの削除を断られる: Story = {
  args: {
    actions: {
      ...ACTIONS,
      onRemoveRuleSet: turnedAway(RULE_SET_NOT_REMOVED),
    },
  },
  play: async ({ canvasElement }) => {
    await fromTheMenu(canvasElement, '困ったときだけ', '変更')

    const dialog = within(
      await screen.findByRole('dialog', { name: '通知ルールを変更' }),
    )

    await userEvent.click(
      dialog.getByRole('button', { name: '困ったときだけ を削除' }),
    )

    const asked = within(await screen.findByRole('alertdialog'))

    await userEvent.click(asked.getByRole('button', { name: '削除する' }))

    await expect(
      await asked.findByText(saying(RULE_SET_NOT_REMOVED)),
    ).toBeVisible()

    await userEvent.click(asked.getByRole('button', { name: 'キャンセル' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await expect(
      within(
        await screen.findByRole('dialog', { name: '通知ルールを変更' }),
      ).getByLabelText('名前'),
    ).toHaveValue('困ったときだけ')
  },
}

export const 通知ルールの追加を断られる: Story = {
  args: {
    actions: { ...ACTIONS, onAddRuleSet: turnedAway(RULE_SETS_FULL) },
  },
  play: async ({ canvasElement }) => {
    const ruleSets = within(canvasElement).getByRole('heading', {
      name: '通知ルール',
    }).parentElement as HTMLElement

    await userEvent.click(
      within(ruleSets).getByRole('button', { name: '追加' }),
    )

    const dialog = within(
      await screen.findByRole('dialog', { name: '通知ルールを追加' }),
    )
    const recording = within(dialog.getByRole('group', { name: '録画' }))
    const to = within(dialog.getByRole('group', { name: '送り先' }))

    await userEvent.type(dialog.getByLabelText('名前'), '夜中の失敗')
    await userEvent.click(recording.getByRole('button', { name: '失敗' }))
    await userEvent.click(to.getByRole('button', { name: '家の Slack' }))
    await userEvent.click(dialog.getByRole('button', { name: '保存' }))

    await expect(await dialog.findByText(saying(RULE_SETS_FULL))).toBeVisible()
    await expect(dialog.getByLabelText('名前')).toHaveValue('夜中の失敗')
    await expect(
      recording.getByRole('button', { name: '失敗' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      to.getByRole('button', { name: '家の Slack' }),
    ).toHaveAttribute('aria-pressed', 'true')
  },
}

export const 通知ルールを追加: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const ruleSets = canvas.getByRole('heading', { name: '通知ルール' })
      .parentElement as HTMLElement

    addRuleSet.mockClear()

    await userEvent.click(
      within(ruleSets).getByRole('button', { name: '追加' }),
    )

    const dialog = within(
      await screen.findByRole('dialog', { name: '通知ルールを追加' }),
    )
    const save = dialog.getByRole('button', { name: '保存' })

    await expect(save).toBeDisabled()
    await expect(dialog.queryByRole('button', { name: /を削除/ })).toBeNull()

    await userEvent.type(dialog.getByLabelText('名前'), '夜中の失敗')
    await userEvent.click(
      within(dialog.getByRole('group', { name: '録画' })).getByRole('button', {
        name: '失敗',
      }),
    )

    await expect(save).toBeDisabled()

    await userEvent.click(
      within(dialog.getByRole('group', { name: '送り先' })).getByRole(
        'button',
        { name: '家の Slack' },
      ),
    )
    await userEvent.click(save)

    await waitFor(() =>
      expect(addRuleSet).toHaveBeenCalledWith({
        name: '夜中の失敗',
        enabled: true,
        events: ['recordingFailed'],
        destinations: [HOME_SLACK.id],
      }),
    )
  },
}

export const 電話: Story = {
  parameters: { screen: PHONE, coarse: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const slack = within(
      canvas
        .getByRole('list', { name: '送り先' })
        .querySelector(`[data-destination="${HOME_SLACK.id}"]`) as HTMLElement,
    )

    await expect(slack.getByText('· …a1b2')).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: '困ったときだけ の操作' }),
    ).toBeVisible()
  },
}

export const 電話_送り先を追加: Story = {
  parameters: { screen: PHONE, coarse: true },
  args: { browser: ON_A_PHONE },
  play: async ({ canvasElement }) => {
    const dialog = await openTheAdding(canvasElement)
    const sheet = dialog.getBoundingClientRect()

    await expect(
      within(dialog).getByText('iPhone の Safari に通知を出します'),
    ).toBeVisible()
    await waitFor(() =>
      expect(Math.round(dialog.getBoundingClientRect().bottom)).toBe(
        window.innerHeight,
      ),
    )
    await expect(Math.round(sheet.width)).toBe(window.innerWidth)
  },
}

export const 電話_このブラウザ: Story = {
  parameters: { screen: PHONE, coarse: true },
  args: { browser: ON_A_PHONE },
  play: async ({ canvasElement }) => {
    const dialog = within(await openTheBrowserForm(canvasElement))

    await expect(dialog.getByLabelText('名前')).toHaveValue('iPhone の Safari')
  },
}

export const 電話_この端末: Story = {
  parameters: { screen: PHONE, coarse: true },
  args: { browser: ON_THE_IPAD },
  play: async ({ canvasElement }) => {
    const own = within(canvasElement)
      .getByRole('list', { name: '送り先' })
      .querySelector<HTMLElement>(`[data-destination="${IPAD_SAFARI.id}"]`)!

    const [chip] = shownIn(own, THIS_DEVICE)
    const result = within(own).getByText('送信済み 21:03')

    await expect(shownIn(own, THIS_DEVICE)).toHaveLength(1)
    await expect(
      Math.abs(
        chip.getBoundingClientRect().top +
          chip.getBoundingClientRect().height / 2 -
          (result.getBoundingClientRect().top +
            result.getBoundingClientRect().height / 2),
      ),
    ).toBeLessThan(2)
    await expect(within(own).getByText('iPad の Safari')).toBeVisible()
    await expect(
      within(own).getByText('iPad の Safari').scrollWidth,
    ).toBeLessThanOrEqual(within(own).getByText('iPad の Safari').clientWidth)
  },
}

export const 電話_通知ルールを変更: Story = {
  parameters: { screen: PHONE, coarse: true },
  play: async ({ canvasElement }) => {
    await fromTheMenu(canvasElement, '録画の記録', '変更')

    const dialog = await screen.findByRole('dialog', {
      name: '通知ルールを変更',
    })

    await expect(within(dialog).getByLabelText('名前')).toHaveValue(
      '録画の記録',
    )
    await waitFor(() =>
      expect(Math.round(dialog.getBoundingClientRect().bottom)).toBe(
        window.innerHeight,
      ),
    )
  },
}

const NEVER_SENT = {
  ...HOME_SLACK,
  id: 'dest-slack-new',
  name: '新しい Slack',
  tail: 'e5f6',
  lastResultAt: undefined,
  lastFailure: undefined,
}

function neverSentRow(canvasElement: HTMLElement): HTMLElement {
  return within(canvasElement)
    .getByRole('list', { name: '送り先' })
    .querySelector(`[data-destination="${NEVER_SENT.id}"]`) as HTMLElement
}

export const まだ送っていない送り先は名前が行の中央に立つ: Story = {
  args: {
    screen: {
      ...NOTIFICATIONS_SCREEN,
      destinations: [...DESTINATIONS, NEVER_SENT],
    },
  },
  play: async ({ canvasElement }) => {
    const row = neverSentRow(canvasElement)
    const room = row.getBoundingClientRect()
    const name = within(row).getByText(NEVER_SENT.name).getBoundingClientRect()
    const flip = within(row).getByRole('switch').getBoundingClientRect()

    await expect(
      Math.abs(name.top + name.height / 2 - (room.top + room.height / 2)),
    ).toBeLessThanOrEqual(1)
    await expect(
      Math.abs(flip.top + flip.height / 2 - (room.top + room.height / 2)),
    ).toBeLessThanOrEqual(1)
    await expect(within(row).getAllByText('…e5f6')[0]).toBeVisible()
    await expect(row.querySelector('[aria-live]')).not.toBeVisible()
  },
}

export const 電話_まだ送っていない送り先: Story = {
  args: {
    screen: {
      ...NOTIFICATIONS_SCREEN,
      destinations: [...DESTINATIONS, NEVER_SENT],
    },
  },
  parameters: { screen: PHONE, coarse: true },
  play: async ({ canvasElement }) => {
    const row = neverSentRow(canvasElement)
    const under = row.querySelector<HTMLElement>('[aria-live]')!

    await expect(under).toBeVisible()
    await expect(under).toHaveTextContent('…e5f6')
    await expect(under.querySelector('[data-slot="status-dot"]')).toBeNull()
  },
}

function theLog(canvasElement: HTMLElement) {
  const list = within(canvasElement).getByRole('list', { name: '通知の履歴' })
  const frame = list.closest<HTMLElement>('[data-slot="delivery-frame"]')!

  return {
    list,
    frame,
    rows: () => within(list).queryAllByRole('listitem'),
    toTheEnd: () => {
      frame.scrollTop = frame.scrollHeight
    },
  }
}

function theContent(frame: HTMLElement): HTMLElement {
  return frame.closest<HTMLElement>('[data-slot="settings-content"]')!
}

const SLACK_LOG = screenOfHistories(SLACK_HISTORY)

const BOTH_LOGS = screenOfHistories(SLACK_HISTORY, DISCORD_HISTORY)

async function narrowTo(canvasElement: HTMLElement, name: string) {
  await userEvent.click(
    await within(canvasElement).findByRole('combobox', { name: '送り先' }),
  )
  await userEvent.click(await screen.findByRole('option', { name }))
  await within(canvasElement).findByRole('combobox', { name: '送り先' })
}

export const 長い通知の履歴: Story = {
  args: {
    screen: SLACK_LOG,
    actions: { ...ACTIONS, onReadDeliveries: readSlack },
  },
  play: async ({ canvasElement }) => {
    const { frame, rows } = theLog(canvasElement)
    const header = frame.firstElementChild as HTMLElement
    const content = theContent(frame)

    await expect(rows()).toHaveLength(HISTORY_PAGE)
    await expect(frame).toHaveAttribute('tabindex', '0')
    await expect(frame.scrollHeight).toBeGreaterThan(frame.clientHeight)
    await expect(content.scrollHeight).toBeLessThan(frame.scrollHeight)

    content.scrollTop = content.scrollHeight

    await waitFor(() =>
      expect(header.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        content.getBoundingClientRect().top,
      ),
    )
    await expect(frame.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      content.getBoundingClientRect().bottom,
    )

    frame.scrollTop = 400

    await waitFor(() =>
      expect(
        Math.abs(
          header.getBoundingClientRect().top -
            frame.getBoundingClientRect().top,
        ),
      ).toBeLessThanOrEqual(1),
    )
    await expect(readSlack).not.toHaveBeenCalled()
  },
}

export const 通知の履歴の続きを読む: Story = {
  args: {
    screen: SLACK_LOG,
    actions: { ...ACTIONS, onReadDeliveries: readSlack },
  },
  play: async ({ canvasElement }) => {
    const { frame, list, rows, toTheEnd } = theLog(canvasElement)
    const content = theContent(frame)
    const pageHeight = content.scrollHeight

    toTheEnd()

    await waitFor(() => expect(rows()).toHaveLength(HISTORY_PAGE * 2))
    await expect(content.scrollHeight).toBe(pageHeight)
    await expect(readSlack).toHaveBeenCalledTimes(1)
    await expect(readSlack).toHaveBeenCalledWith(
      undefined,
      `after-${SLACK_HISTORY[HISTORY_PAGE - 1].id}`,
    )
    await expect(list).toHaveAttribute('aria-busy', 'false')
    await expect(rows()[HISTORY_PAGE]).toHaveAttribute(
      'data-delivery',
      SLACK_HISTORY[HISTORY_PAGE].id,
    )
  },
}

export const すべての送り先の続きを読む: Story = {
  args: {
    screen: BOTH_LOGS,
    actions: { ...ACTIONS, onReadDeliveries: readSlackAndDiscord },
  },
  play: async ({ canvasElement }) => {
    const { rows, toTheEnd } = theLog(canvasElement)
    const first = rows().map((row) => row.dataset.delivery)

    await expect(first).toHaveLength(HISTORY_PAGE)

    toTheEnd()

    await waitFor(() => expect(rows()).toHaveLength(HISTORY_PAGE * 2))

    const shown = rows().map((row) => row.dataset.delivery!)
    const second = shown.slice(HISTORY_PAGE)

    await expect(readSlackAndDiscord).toHaveBeenCalledTimes(1)
    await expect(readSlackAndDiscord).toHaveBeenCalledWith(
      undefined,
      `after-${first.at(-1)}`,
    )
    await expect(shown.slice(0, HISTORY_PAGE)).toEqual(first)
    await expect(second.some((id) => id.startsWith(DISCORD_ROOM.id))).toBe(true)
    await expect(second.some((id) => id.startsWith(HOME_SLACK.id))).toBe(true)
    await expect(new Set(shown).size).toBe(shown.length)
  },
}

export const 通知の履歴を読んでいる: Story = {
  args: {
    screen: SLACK_LOG,
    actions: { ...ACTIONS, onReadDeliveries: readNothingYet },
  },
  play: async ({ canvasElement }) => {
    const { frame, list, rows, toTheEnd } = theLog(canvasElement)

    toTheEnd()

    await waitFor(() => expect(list).toHaveAttribute('aria-busy', 'true'))
    await expect(within(frame).getByText('読み込み中')).toBeVisible()
    await expect(rows()).toHaveLength(HISTORY_PAGE)

    toTheEnd()

    await expect(readNothingYet).toHaveBeenCalledTimes(1)
  },
}

export const 通知の履歴の終わり: Story = {
  args: {
    screen: screenOfHistories(SHORTER_HISTORY),
    actions: { ...ACTIONS, onReadDeliveries: readShorter },
  },
  play: async ({ canvasElement }) => {
    const { frame, rows, toTheEnd } = theLog(canvasElement)

    toTheEnd()

    await waitFor(() => expect(rows()).toHaveLength(SHORTER_HISTORY.length))
    await waitFor(() =>
      expect(frame.querySelector('[data-slot="delivery-log-end"]')).toBeNull(),
    )

    toTheEnd()

    await expect(readShorter).toHaveBeenCalledTimes(1)
    await expect(within(frame).queryByText('読み込み中')).toBeNull()
    await expect(rows().at(-1)).toHaveAttribute(
      'data-delivery',
      SHORTER_HISTORY.at(-1)!.id,
    )
  },
}

export const 通知の履歴の続きを読めない: Story = {
  args: {
    screen: SLACK_LOG,
    actions: { ...ACTIONS, onReadDeliveries: readFailingOnce },
  },
  play: async ({ canvasElement }) => {
    const { frame, list, rows, toTheEnd } = theLog(canvasElement)

    toTheEnd()

    await expect(
      await within(frame).findByText(DELIVERIES_UNREAD),
    ).toBeVisible()
    await expect(list).toHaveAttribute('aria-busy', 'false')
    await expect(rows()).toHaveLength(HISTORY_PAGE)
    await expect(readFailingOnce).toHaveBeenCalledTimes(1)

    await userEvent.click(
      within(frame).getByRole('button', { name: 'もう一度' }),
    )

    await waitFor(() => expect(rows()).toHaveLength(HISTORY_PAGE * 2))
    await expect(readFailingOnce).toHaveBeenCalledTimes(2)
    await expect(readFailingOnce.mock.calls[1]).toEqual(
      readFailingOnce.mock.calls[0],
    )
    await expect(within(frame).queryByText(DELIVERIES_UNREAD)).toBeNull()
  },
}

export const 通知の履歴を絞ると最新から: Story = {
  args: {
    screen: BOTH_LOGS,
    actions: { ...ACTIONS, onReadDeliveries: readSlackAndDiscord },
  },
  play: async ({ canvasElement }) => {
    const first = theLog(canvasElement)

    first.toTheEnd()

    await waitFor(() => expect(first.rows()).toHaveLength(HISTORY_PAGE * 2))
    await expect(readSlackAndDiscord).toHaveBeenCalledTimes(1)

    await narrowTo(canvasElement, DISCORD_ROOM.name)

    await waitFor(() =>
      expect(theLog(canvasElement).rows()).toHaveLength(DISCORD_HISTORY.length),
    )

    const narrowed = theLog(canvasElement)

    await expect(narrowed.frame.scrollTop).toBe(0)
    await expect(narrowed.rows()[0]).toHaveAttribute(
      'data-delivery',
      DISCORD_HISTORY[0].id,
    )
    await expect(readSlackAndDiscord).toHaveBeenCalledTimes(2)
    await expect(readSlackAndDiscord).toHaveBeenLastCalledWith(
      DISCORD_ROOM.id,
      undefined,
    )

    await narrowTo(canvasElement, 'すべての送り先')

    const again = theLog(canvasElement)

    await waitFor(() => expect(again.rows()).toHaveLength(HISTORY_PAGE))
    await expect(again.frame.scrollTop).toBe(0)

    again.toTheEnd()

    await waitFor(() => expect(again.rows()).toHaveLength(HISTORY_PAGE * 2))
    await expect(readSlackAndDiscord).toHaveBeenCalledTimes(2)
  },
}

export const 電話_長い通知の履歴: Story = {
  args: {
    screen: SLACK_LOG,
    actions: { ...ACTIONS, onReadDeliveries: readSlack },
  },
  parameters: { screen: PHONE, coarse: true },
  play: async ({ canvasElement }) => {
    const { frame, rows, toTheEnd } = theLog(canvasElement)
    const content = theContent(frame)

    await expect(rows()).toHaveLength(HISTORY_PAGE)
    await expect(frame.scrollHeight).toBeGreaterThan(frame.clientHeight)
    await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth)

    content.scrollTop = content.scrollHeight

    await waitFor(() =>
      expect(frame.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        content.getBoundingClientRect().top,
      ),
    )
    await expect(frame.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      content.getBoundingClientRect().bottom,
    )

    toTheEnd()

    await waitFor(() => expect(rows()).toHaveLength(HISTORY_PAGE * 2))
    await expect(readSlack).toHaveBeenCalledTimes(1)
  },
}

const SENT_JUST_NOW: NotificationDelivery = {
  id: `${HOME_SLACK.id}-just-now`,
  kind: 'recordingCompleted',
  occurredAt: '2026-11-09T12:25:00Z',
  destinationId: HOME_SLACK.id,
  state: 'sent',
}

function ReadAgainAfterWrites(props: ComponentProps<typeof NotificationsView>) {
  const [held, setHeld] = useState(props.screen)

  return (
    <NotificationsView
      {...props}
      screen={held}
      actions={{
        ...props.actions,
        onToggleDestination: async (id, enabled) => {
          const result = await toggleDestination(id, enabled)

          setHeld((was) => ({
            ...was,
            deliveries: [SENT_JUST_NOW, ...was.deliveries].slice(
              0,
              HISTORY_PAGE,
            ),
          }))

          return result
        },
        onRemoveDestination: async (id) => {
          const result = await removeDestination(id)

          setHeld((was) => ({
            ...was,
            destinations: was.destinations.filter((one) => one.id !== id),
            deliveries: was.deliveries.filter(
              (one) => one.destinationId !== id,
            ),
          }))

          return result
        },
      }}
    />
  )
}

export const 書き込んだあとも読んだ行と位置が残る: Story = {
  args: {
    screen: SLACK_LOG,
    actions: { ...ACTIONS, onReadDeliveries: readSlack },
  },
  render: (args) => <ReadAgainAfterWrites {...args} />,
  play: async ({ canvasElement }) => {
    const { frame, rows, toTheEnd } = theLog(canvasElement)

    toTheEnd()

    await waitFor(() => expect(rows()).toHaveLength(HISTORY_PAGE * 2))

    frame.scrollTop = 1200

    const read = rows().map((row) => row.dataset.delivery)
    const at = frame.scrollTop

    await userEvent.click(
      within(canvasElement).getByRole('switch', {
        name: '家の Slack を有効にする',
      }),
    )

    await waitFor(() => expect(rows()).toHaveLength(HISTORY_PAGE * 2 + 1))
    await expect(rows()[0]).toHaveAttribute('data-delivery', SENT_JUST_NOW.id)
    await expect(
      rows()
        .map((row) => row.dataset.delivery)
        .slice(1),
    ).toEqual(read)
    await expect(frame.scrollTop).toBeGreaterThanOrEqual(at)
    await expect(readSlack).toHaveBeenCalledTimes(1)
  },
}

export const 絞ったまま書き込んでも記録が残る: Story = {
  args: {
    screen: BOTH_LOGS,
    actions: { ...ACTIONS, onReadDeliveries: readSlackAndDiscord },
  },
  render: (args) => <ReadAgainAfterWrites {...args} />,
  play: async ({ canvasElement }) => {
    await narrowTo(canvasElement, HOME_SLACK.name)

    await waitFor(() =>
      expect(theLog(canvasElement).rows()).toHaveLength(HISTORY_PAGE),
    )

    const { frame, rows, toTheEnd } = theLog(canvasElement)

    toTheEnd()

    await waitFor(() => expect(rows()).toHaveLength(HISTORY_PAGE * 2))

    const read = rows().map((row) => row.dataset.delivery)

    frame.scrollTop = 900

    await userEvent.click(
      within(canvasElement).getByRole('switch', {
        name: '家の Slack を有効にする',
      }),
    )

    await expect(rows().length).toBeGreaterThanOrEqual(HISTORY_PAGE * 2)
    await waitFor(() => expect(rows()).toHaveLength(HISTORY_PAGE * 2 + 1))
    await expect(
      rows()
        .map((row) => row.dataset.delivery)
        .slice(1),
    ).toEqual(read)
    await expect(frame.scrollTop).toBeGreaterThanOrEqual(900)
    await expect(readSlackAndDiscord).toHaveBeenCalledTimes(2)
  },
}

export const 絞った送り先を削除すると最新から: Story = {
  args: {
    screen: BOTH_LOGS,
    actions: { ...ACTIONS, onReadDeliveries: readSlackAndDiscord },
  },
  render: (args) => <ReadAgainAfterWrites {...args} />,
  play: async ({ canvasElement }) => {
    await narrowTo(canvasElement, DISCORD_ROOM.name)

    await waitFor(() =>
      expect(theLog(canvasElement).rows()).toHaveLength(DISCORD_HISTORY.length),
    )

    theLog(canvasElement).frame.scrollTop = 600

    await fromTheMenu(canvasElement, DISCORD_ROOM.name, '削除')
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: '削除する',
      }),
    )

    await waitFor(() =>
      expect(
        within(canvasElement).getByRole('combobox', { name: '送り先' }),
      ).toHaveTextContent('すべての送り先'),
    )

    const again = theLog(canvasElement)
    const firstOfEvery = BOTH_LOGS.deliveries.filter(
      (one) => one.destinationId !== DISCORD_ROOM.id,
    )

    await waitFor(() =>
      expect(again.rows().map((row) => row.dataset.delivery)).toEqual(
        firstOfEvery.map(({ id }) => id),
      ),
    )
    await expect(again.frame.scrollTop).toBe(0)
  },
}

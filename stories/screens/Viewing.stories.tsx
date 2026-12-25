import type { Meta, StoryObj } from '@storybook/nextjs'
import { useCallback, useRef, useState, type ComponentProps } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import { NO_RESIDENCE, type Residence } from '@/lib/bml/receiver-info'
import {
  NOT_REGISTERED,
  POSTAL_CODE_LABEL,
  POSTAL_CODE_PROBLEM,
  PREFECTURE_LABEL,
  RESIDENCE_HEADING,
} from '@/lib/residence'
import type { ResidenceWrite } from '@/repository/data-broadcast-settings'

import {
  AUTO_OPEN_LABEL,
  HYBRIDCAST_LABEL,
  LINE_LABEL,
  RECEIVER_ID_LABEL,
  SOUNDS_LABEL,
  VIEWING_DEFAULTS,
  type ViewingSettings,
  type ViewingSwitch,
  type ViewingWrite,
} from '@/lib/viewing'
import { ViewingView } from '@/components/viewing/viewing-view'
import { inTheSettings } from '@/stories/frames'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { PHONE } from '@/stories/rows-as-cards'
import { linesTaken, saying } from '@/stories/saying'

const meta = {
  title: 'Screens/設定/観る/視聴',
  component: ViewingView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/viewing' },
    },
    layout: 'fullscreen',
  },
  decorators: [inTheSettings],
  args: {
    settings: { state: 'ok', value: VIEWING_DEFAULTS },
    onSwitch: fn(async (): Promise<ViewingWrite> => ({ state: 'ok' })),
    residence: { state: 'ok', value: NO_RESIDENCE },
    onSettleResidence: fn(async (): Promise<ResidenceWrite> => ({
      state: 'ok',
    })),
  },
  render: (args) => <Kept {...args} />,
} satisfies Meta<typeof ViewingView>

export default meta
type Story = StoryObj<typeof meta>

function Kept(props: ComponentProps<typeof ViewingView>) {
  const [settings, setSettings] = useState(props.settings)
  const [residence, setResidence] = useState(props.residence)
  const calls = useRef(0)
  const written = useRef<{ order: number; change: ViewingSwitch }[]>([])

  return (
    <ViewingView
      {...props}
      settings={settings}
      residence={residence}
      onSwitch={async (change) => {
        const order = calls.current

        calls.current += 1

        const result = await props.onSwitch(change)

        if (result.state === 'ok' && props.settings.state === 'ok') {
          written.current = [...written.current, { order, change }].sort(
            (a, b) => a.order - b.order,
          )
          setSettings({
            state: 'ok',
            value: Object.assign(
              { ...props.settings.value },
              ...written.current.map((one) => one.change),
            ),
          })
        }

        return result
      }}
      onSettleResidence={async (next) => {
        const result = await props.onSettleResidence(next)

        if (result.state === 'ok') {
          setResidence({ state: 'ok', value: next })
        }

        return result
      }}
    />
  )
}

function stored(settings: Partial<ViewingSettings>) {
  return { state: 'ok' as const, value: { ...VIEWING_DEFAULTS, ...settings } }
}

export const 通常: Story = {
  args: {},
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const autoOpen = canvas.getByRole('switch', { name: AUTO_OPEN_LABEL })

    await expect(autoOpen).not.toBeChecked()

    await userEvent.click(autoOpen)

    await expect(autoOpen).toBeChecked()
    await expect(args.onSwitch).toHaveBeenLastCalledWith({
      autoOpensDataBroadcast: true,
    })

    await userEvent.click(autoOpen)

    await expect(autoOpen).not.toBeChecked()
    await expect(args.onSwitch).toHaveBeenLastCalledWith({
      autoOpensDataBroadcast: false,
    })
  },
}

export const 自動で開く: Story = {
  args: { settings: stored({ autoOpensDataBroadcast: true }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('switch', { name: AUTO_OPEN_LABEL }),
    ).toBeChecked()
  },
}

export const 通信と識別子: Story = {
  args: {},
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const line = canvas.getByRole('switch', { name: LINE_LABEL })
    const receiverId = canvas.getByRole('switch', { name: RECEIVER_ID_LABEL })

    await expect(line).not.toBeChecked()
    await expect(receiverId).not.toBeChecked()
    await expect(receiverId).toBeDisabled()

    await userEvent.click(line)

    await expect(line).toBeChecked()
    await expect(args.onSwitch).toHaveBeenLastCalledWith({
      allowsTheLine: true,
    })
    await waitFor(() => expect(receiverId).toBeEnabled())

    await userEvent.click(receiverId)

    await expect(receiverId).toBeChecked()
    await expect(args.onSwitch).toHaveBeenLastCalledWith({
      handsTheReceiverId: true,
    })

    await userEvent.click(line)

    await expect(line).not.toBeChecked()
    await expect(args.onSwitch).toHaveBeenLastCalledWith({
      allowsTheLine: false,
      handsTheReceiverId: false,
    })
    await expect(receiverId).not.toBeChecked()
    await expect(receiverId).toBeDisabled()
  },
}

export const 通信を許可している: Story = {
  args: {
    settings: stored({
      allowsTheLine: true,
      handsTheReceiverId: true,
      allowsHybridcast: true,
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByRole('switch', { name: LINE_LABEL })).toBeChecked()
    await expect(
      canvas.getByRole('switch', { name: RECEIVER_ID_LABEL }),
    ).toBeChecked()
    await expect(
      canvas.getByRole('switch', { name: HYBRIDCAST_LABEL }),
    ).toBeChecked()
  },
}

export const Hybridcast: Story = {
  args: {},
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const line = canvas.getByRole('switch', { name: LINE_LABEL })
    const hybridcast = canvas.getByRole('switch', { name: HYBRIDCAST_LABEL })

    await expect(hybridcast).not.toBeChecked()
    await expect(hybridcast).toBeDisabled()

    await userEvent.click(line)

    await waitFor(() => expect(hybridcast).toBeEnabled())

    await userEvent.click(hybridcast)

    await expect(hybridcast).toBeChecked()
    await expect(args.onSwitch).toHaveBeenLastCalledWith({
      allowsHybridcast: true,
    })

    await userEvent.click(line)

    await expect(hybridcast).not.toBeChecked()
    await expect(hybridcast).toBeDisabled()
    await expect(args.onSwitch).toHaveBeenLastCalledWith({
      allowsTheLine: false,
      allowsHybridcast: false,
    })

    await userEvent.click(line)

    await expect(hybridcast).not.toBeChecked()
    await expect(args.onSwitch).toHaveBeenLastCalledWith({
      allowsTheLine: true,
    })
  },
}

export const 効果音: Story = {
  args: {},
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const sounds = canvas.getByRole('switch', { name: SOUNDS_LABEL })
    const line = canvas.getByRole('switch', { name: LINE_LABEL })

    await expect(sounds).toBeChecked()
    await expect(sounds).toBeEnabled()

    await userEvent.click(sounds)

    await expect(sounds).not.toBeChecked()
    await expect(args.onSwitch).toHaveBeenLastCalledWith({
      playsSounds: false,
    })

    await userEvent.click(line)
    await waitFor(() => expect(line).toBeChecked())
    await userEvent.click(line)
    await waitFor(() => expect(line).not.toBeChecked())

    await expect(sounds).not.toBeChecked()
    await expect(sounds).toBeEnabled()

    await userEvent.click(sounds)

    await expect(sounds).toBeChecked()
    await expect(args.onSwitch).toHaveBeenLastCalledWith({ playsSounds: true })
  },
}

export const 効果音が切: Story = {
  args: { settings: stored({ playsSounds: false }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('switch', { name: SOUNDS_LABEL }),
    ).not.toBeChecked()
  },
}

export const 切り替えを保存できない: Story = {
  args: {
    onSwitch: fn(async (): Promise<ViewingWrite> => ({ state: 'notSaved' })),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const autoOpen = canvas.getByRole('switch', { name: AUTO_OPEN_LABEL })

    await userEvent.click(autoOpen)

    await expect(args.onSwitch).toHaveBeenCalledWith({
      autoOpensDataBroadcast: true,
    })
    await expect(
      await canvas.findByText(
        saying(
          '保存できませんでした。時間をおいてからもう一度お試しください。',
        ),
      ),
    ).toBeVisible()
    await waitFor(() => expect(autoOpen).not.toBeChecked())
  },
}

export const 切り替えを保存できない_サインインが切れている: Story = {
  args: {
    onSwitch: fn(async (): Promise<ViewingWrite> => ({
      state: 'unauthenticated',
    })),
    settings: stored({ allowsTheLine: true, allowsHybridcast: true }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const line = canvas.getByRole('switch', { name: LINE_LABEL })
    const hybridcast = canvas.getByRole('switch', { name: HYBRIDCAST_LABEL })

    await userEvent.click(line)

    await expect(
      await canvas.findByText(
        saying('サインインが切れているため、保存できませんでした。'),
      ),
    ).toBeVisible()
    await waitFor(() => expect(line).toBeChecked())
    await expect(hybridcast).toBeChecked()
    await expect(hybridcast).toBeEnabled()
  },
}

function answeringAfter(...answers: [number, ViewingWrite][]) {
  let asked = 0

  return fn(async (): Promise<ViewingWrite> => {
    const [ms, answer] = answers[Math.min(asked, answers.length - 1)]

    asked += 1
    await new Promise((resolve) => setTimeout(resolve, ms))

    return answer
  })
}

const NOT_SAVED =
  '保存できませんでした。時間をおいてからもう一度お試しください。'

export const 保存が失敗したあと次の保存が通る: Story = {
  args: {
    onSwitch: answeringAfter([0, { state: 'notSaved' }], [0, { state: 'ok' }]),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const autoOpen = canvas.getByRole('switch', { name: AUTO_OPEN_LABEL })

    await userEvent.click(autoOpen)

    await expect(await canvas.findByText(saying(NOT_SAVED))).toBeVisible()
    await waitFor(() => expect(autoOpen).not.toBeChecked())

    await userEvent.click(autoOpen)

    await waitFor(() =>
      expect(canvas.queryByText(saying(NOT_SAVED))).toBeNull(),
    )
    await expect(autoOpen).toBeChecked()
    await expect(args.onSwitch).toHaveBeenCalledTimes(2)
  },
}

export const 先の保存が遅れて失敗すると後で別の切り替えが通っても文言を出す: Story =
  {
    args: {
      onSwitch: answeringAfter(
        [800, { state: 'notSaved' }],
        [50, { state: 'ok' }],
      ),
    },
    play: async ({ args, canvasElement }) => {
      const canvas = within(canvasElement)
      const autoOpen = canvas.getByRole('switch', { name: AUTO_OPEN_LABEL })
      const sounds = canvas.getByRole('switch', { name: SOUNDS_LABEL })

      await userEvent.click(autoOpen)
      await userEvent.click(sounds)

      await waitFor(() => expect(args.onSwitch).toHaveBeenCalledTimes(2))
      await expect(args.onSwitch).toHaveBeenNthCalledWith(1, {
        autoOpensDataBroadcast: true,
      })
      await expect(args.onSwitch).toHaveBeenNthCalledWith(2, {
        playsSounds: false,
      })

      await expect(
        await canvas.findByText(saying(NOT_SAVED), {}, { timeout: 3000 }),
      ).toBeVisible()
      await waitFor(() => expect(autoOpen).not.toBeChecked())
      await expect(sounds).not.toBeChecked()
    },
  }

export const 同じ切り替えの先の保存が遅れて失敗しても後の保存が通れば文言を出さない: Story =
  {
    args: {
      onSwitch: answeringAfter(
        [800, { state: 'notSaved' }],
        [50, { state: 'ok' }],
      ),
    },
    play: async ({ args, canvasElement }) => {
      const canvas = within(canvasElement)
      const autoOpen = canvas.getByRole('switch', { name: AUTO_OPEN_LABEL })

      await userEvent.click(autoOpen)
      await userEvent.click(autoOpen)

      await waitFor(() => expect(args.onSwitch).toHaveBeenCalledTimes(2))
      await expect(args.onSwitch).toHaveBeenNthCalledWith(1, {
        autoOpensDataBroadcast: true,
      })
      await expect(args.onSwitch).toHaveBeenNthCalledWith(2, {
        autoOpensDataBroadcast: false,
      })
      await new Promise((resolve) => setTimeout(resolve, 1200))

      await expect(canvas.queryByText(saying(NOT_SAVED))).toBeNull()
      await expect(autoOpen).not.toBeChecked()
    },
  }

export const 通信を切る保存が遅れて失敗し_識別子を変え直していなければ文言を出す: Story =
  {
    args: {
      settings: stored({
        allowsTheLine: true,
        handsTheReceiverId: true,
        allowsHybridcast: true,
      }),
      onSwitch: answeringAfter(
        [800, { state: 'notSaved' }],
        [50, { state: 'ok' }],
      ),
    },
    play: async ({ args, canvasElement }) => {
      const canvas = within(canvasElement)
      const line = canvas.getByRole('switch', { name: LINE_LABEL })
      const receiverId = canvas.getByRole('switch', {
        name: RECEIVER_ID_LABEL,
      })
      const hybridcast = canvas.getByRole('switch', { name: HYBRIDCAST_LABEL })

      await userEvent.click(line)
      await userEvent.click(line)
      await userEvent.click(hybridcast)

      await waitFor(() => expect(args.onSwitch).toHaveBeenCalledTimes(3))
      await expect(args.onSwitch).toHaveBeenNthCalledWith(1, {
        allowsTheLine: false,
        handsTheReceiverId: false,
        allowsHybridcast: false,
      })
      await expect(args.onSwitch).toHaveBeenNthCalledWith(3, {
        allowsHybridcast: true,
      })

      await expect(
        await canvas.findByText(saying(NOT_SAVED), {}, { timeout: 3000 }),
      ).toBeVisible()
      await waitFor(() => expect(receiverId).toBeChecked())
      await expect(line).toBeChecked()
      await expect(hybridcast).toBeChecked()
    },
  }

export const 通信を切る保存が遅れて失敗しても_3つとも変え直していれば文言を出さない: Story =
  {
    args: {
      settings: stored({
        allowsTheLine: true,
        handsTheReceiverId: true,
        allowsHybridcast: true,
      }),
      onSwitch: answeringAfter(
        [800, { state: 'notSaved' }],
        [50, { state: 'ok' }],
      ),
    },
    play: async ({ args, canvasElement }) => {
      const canvas = within(canvasElement)
      const line = canvas.getByRole('switch', { name: LINE_LABEL })
      const receiverId = canvas.getByRole('switch', {
        name: RECEIVER_ID_LABEL,
      })
      const hybridcast = canvas.getByRole('switch', { name: HYBRIDCAST_LABEL })

      await userEvent.click(line)
      await userEvent.click(line)
      await userEvent.click(hybridcast)
      await userEvent.click(receiverId)

      await waitFor(() => expect(args.onSwitch).toHaveBeenCalledTimes(4))
      await expect(args.onSwitch).toHaveBeenNthCalledWith(4, {
        handsTheReceiverId: true,
      })
      await new Promise((resolve) => setTimeout(resolve, 1200))

      await expect(canvas.queryByText(saying(NOT_SAVED))).toBeNull()
      await expect(line).toBeChecked()
      await expect(receiverId).toBeChecked()
      await expect(hybridcast).toBeChecked()
    },
  }

export const 通信を素早く切って入れる: Story = {
  args: {
    settings: stored({
      allowsTheLine: true,
      handsTheReceiverId: true,
      allowsHybridcast: true,
    }),
    onSwitch: answeringAfter([300, { state: 'ok' }], [50, { state: 'ok' }]),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const line = canvas.getByRole('switch', { name: LINE_LABEL })
    const receiverId = canvas.getByRole('switch', { name: RECEIVER_ID_LABEL })
    const hybridcast = canvas.getByRole('switch', { name: HYBRIDCAST_LABEL })

    await userEvent.click(line)
    await userEvent.click(line)

    await waitFor(() => expect(args.onSwitch).toHaveBeenCalledTimes(2))
    await expect(args.onSwitch).toHaveBeenNthCalledWith(1, {
      allowsTheLine: false,
      handsTheReceiverId: false,
      allowsHybridcast: false,
    })
    await expect(args.onSwitch).toHaveBeenNthCalledWith(2, {
      allowsTheLine: true,
    })
    await new Promise((resolve) => setTimeout(resolve, 600))

    await expect(line).toBeChecked()
    await expect(receiverId).not.toBeChecked()
    await expect(receiverId).toBeEnabled()
    await expect(hybridcast).not.toBeChecked()
    await expect(canvas.queryByText(saying(NOT_SAVED))).toBeNull()
  },
}

export const 切り替えが読めない: Story = {
  args: { settings: { state: 'unavailable' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const switches = canvasElement.querySelector<HTMLElement>(
      '[data-slot="viewing-switches"]',
    )

    await expect(switches).not.toBeNull()
    await expect(within(switches!).getByText('状態不明')).toBeVisible()
    await expect(canvas.queryByRole('switch')).toBeNull()
  },
}

const heardWhileHydrating: string[] = []

function FromTheServer({ settings }: { settings: ViewingSettings }) {
  const hydrated = useCallback(
    (node: HTMLDivElement | null) => {
      if (node === null) {
        return
      }

      const page = (
        <ViewingView
          settings={{ state: 'ok', value: settings }}
          onSwitch={async () => ({ state: 'ok' })}
          residence={{ state: 'ok', value: NO_RESIDENCE }}
          onSettleResidence={async () => ({ state: 'ok' })}
        />
      )

      heardWhileHydrating.length = 0
      node.innerHTML = renderToString(page)
      const root = hydrateRoot(node, page, {
        onRecoverableError: (error) => {
          heardWhileHydrating.push(String(error))
        },
      })

      return () => {
        setTimeout(() => root.unmount(), 0)
      }
    },
    [settings],
  )

  return <div ref={hydrated} />
}

async function hydratedWith(
  canvasElement: HTMLElement,
  line: boolean,
  receiverId: boolean,
  hybridcast: boolean,
  sounds: boolean,
) {
  const canvas = within(canvasElement)
  const lineSwitch = await canvas.findByRole('switch', { name: LINE_LABEL })
  const receiverIdSwitch = canvas.getByRole('switch', {
    name: RECEIVER_ID_LABEL,
  })
  const hybridcastSwitch = canvas.getByRole('switch', {
    name: HYBRIDCAST_LABEL,
  })
  const soundsSwitch = canvas.getByRole('switch', { name: SOUNDS_LABEL })

  await waitFor(() =>
    expect(
      Object.keys(lineSwitch).some((key) => key.startsWith('__reactFiber')),
    ).toBe(true),
  )
  await expect(heardWhileHydrating).toEqual([])
  await expect(lineSwitch).toHaveAttribute('aria-checked', String(line))
  await expect(receiverIdSwitch).toHaveAttribute(
    'aria-checked',
    String(receiverId),
  )
  await expect(hybridcastSwitch).toHaveAttribute(
    'aria-checked',
    String(hybridcast),
  )
  await expect(soundsSwitch).toHaveAttribute('aria-checked', String(sounds))

  return { lineSwitch, receiverIdSwitch, hybridcastSwitch }
}

export const サーバの絵から組み上がる: Story = {
  args: {},
  render: () => (
    <FromTheServer
      settings={{
        ...VIEWING_DEFAULTS,
        allowsTheLine: true,
        handsTheReceiverId: true,
        allowsHybridcast: true,
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const { receiverIdSwitch, hybridcastSwitch } = await hydratedWith(
      canvasElement,
      true,
      true,
      true,
      true,
    )

    await expect(receiverIdSwitch).toBeEnabled()
    await expect(hybridcastSwitch).toBeEnabled()
  },
}

export const サーバの絵から組み上がる_通信が切: Story = {
  args: {},
  render: () => (
    <FromTheServer
      settings={{
        ...VIEWING_DEFAULTS,
        handsTheReceiverId: true,
        allowsHybridcast: true,
        playsSounds: false,
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const { receiverIdSwitch, hybridcastSwitch } = await hydratedWith(
      canvasElement,
      false,
      false,
      false,
      false,
    )

    await expect(receiverIdSwitch).toBeDisabled()
    await expect(hybridcastSwitch).toBeDisabled()
  },
}

const REGISTERED: Residence = { postalCode: '0000000', prefecture: 13 }

function residenceRows(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const panel = canvasElement.querySelector<HTMLElement>(
    '[data-slot="residence"]',
  )

  if (!panel) {
    throw new Error('the residence is not on the page')
  }

  return { canvas, panel: within(panel) }
}

export const 設置場所_未登録: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    const { canvas, panel } = residenceRows(canvasElement)

    await expect(
      canvas.getByRole('heading', { name: RESIDENCE_HEADING }),
    ).toBeVisible()
    await expect(panel.getByText(POSTAL_CODE_LABEL)).toBeVisible()
    await expect(panel.getByText(PREFECTURE_LABEL)).toBeVisible()
    await expect(panel.getAllByText(NOT_REGISTERED)).toHaveLength(2)
    await expect(panel.getByRole('button', { name: '変更' })).toBeVisible()
  },
}

export const 設置場所_登録済み: Story = {
  args: { residence: { state: 'ok', value: REGISTERED } },
  play: async ({ canvasElement }) => {
    const { panel } = residenceRows(canvasElement)

    await expect(panel.getByText('000-0000')).toBeVisible()
    await expect(panel.getByText('東京都(島部を除く)')).toBeVisible()
  },
}

export const 設置場所を登録する: Story = {
  args: {},
  play: async ({ args, canvasElement }) => {
    const { panel } = residenceRows(canvasElement)

    await userEvent.click(panel.getByRole('button', { name: '変更' }))

    const postalCode = panel.getByRole('textbox', { name: POSTAL_CODE_LABEL })

    await expect(postalCode).toHaveFocus()
    await expect(postalCode).toHaveValue('')
    await userEvent.type(postalCode, '０００－００００')
    await userEvent.click(
      panel.getByRole('combobox', { name: PREFECTURE_LABEL }),
    )
    await userEvent.click(
      await within(document.body).findByRole('option', {
        name: '東京都島部(伊豆・小笠原諸島)',
      }),
    )
    await afterTheArrival(document.body)
    await userEvent.click(panel.getByRole('button', { name: '保存する' }))

    await expect(args.onSettleResidence).toHaveBeenCalledWith({
      postalCode: '0000000',
      prefecture: 48,
    })
    await waitFor(() => expect(panel.getByText('000-0000')).toBeVisible())
    await expect(panel.getByText('東京都島部(伊豆・小笠原諸島)')).toBeVisible()
    await expect(panel.getByRole('button', { name: '変更' })).toHaveFocus()
  },
}

export const 設置場所の登録を消す: Story = {
  args: { residence: { state: 'ok', value: REGISTERED } },
  play: async ({ args, canvasElement }) => {
    const { panel } = residenceRows(canvasElement)

    await userEvent.click(panel.getByRole('button', { name: '変更' }))

    const postalCode = panel.getByRole('textbox', { name: POSTAL_CODE_LABEL })

    await expect(postalCode).toHaveValue('000-0000')
    await userEvent.clear(postalCode)
    await userEvent.click(
      panel.getByRole('combobox', { name: PREFECTURE_LABEL }),
    )
    await userEvent.click(
      await within(document.body).findByRole('option', {
        name: NOT_REGISTERED,
      }),
    )
    await afterTheArrival(document.body)
    await userEvent.click(panel.getByRole('button', { name: '保存する' }))

    await expect(args.onSettleResidence).toHaveBeenCalledWith(NO_RESIDENCE)
    await waitFor(() =>
      expect(panel.getAllByText(NOT_REGISTERED)).toHaveLength(2),
    )
  },
}

export const 設置場所_郵便番号の誤り: Story = {
  args: {},
  play: async ({ args, canvasElement }) => {
    const { panel } = residenceRows(canvasElement)

    await userEvent.click(panel.getByRole('button', { name: '変更' }))

    const postalCode = panel.getByRole('textbox', { name: POSTAL_CODE_LABEL })

    await userEvent.type(postalCode, '000-000')
    await userEvent.click(panel.getByRole('button', { name: '保存する' }))

    await expect(panel.getByText(saying(POSTAL_CODE_PROBLEM))).toBeVisible()
    await expect(postalCode).toHaveAttribute('aria-invalid', 'true')
    await expect(args.onSettleResidence).not.toHaveBeenCalled()

    await userEvent.click(panel.getByRole('button', { name: 'キャンセル' }))

    await expect(panel.getAllByText(NOT_REGISTERED)).toHaveLength(2)
  },
}

export const 設置場所_保存できない: Story = {
  args: {
    onSettleResidence: fn(async (): Promise<ResidenceWrite> => ({
      state: 'notSaved',
    })),
  },
  play: async ({ canvasElement }) => {
    const { panel } = residenceRows(canvasElement)

    await userEvent.click(panel.getByRole('button', { name: '変更' }))
    await userEvent.type(
      panel.getByRole('textbox', { name: POSTAL_CODE_LABEL }),
      '0000000',
    )
    await userEvent.click(panel.getByRole('button', { name: '保存する' }))

    await expect(
      await panel.findByText(
        saying(
          '保存できませんでした。時間をおいてからもう一度お試しください。',
        ),
      ),
    ).toBeVisible()
    await expect(
      panel.getByRole('textbox', { name: POSTAL_CODE_LABEL }),
    ).toHaveValue('0000000')
  },
}

export const 設置場所_保存できない_電話の幅: Story = {
  ...設置場所_保存できない,
  parameters: { screen: PHONE },
  play: async (context) => {
    await 設置場所_保存できない.play?.(context)

    const reason = context.canvasElement.querySelector(
      '[data-slot="field-error"] [data-slot="sentences"]',
    )

    await expect(linesTaken(reason)).toEqual([1, 1])
    await expect(
      context.canvasElement
        .querySelector('[data-slot="field-error"]')!
        .getBoundingClientRect().bottom,
    ).toBeLessThanOrEqual(
      within(context.canvasElement)
        .getByRole('button', { name: '保存する' })
        .getBoundingClientRect().top,
    )
  },
}

export const 設置場所_読めない: Story = {
  args: { residence: { state: 'unavailable' } },
  play: async ({ canvasElement }) => {
    const { canvas, panel } = residenceRows(canvasElement)

    await expect(
      canvas.getByRole('heading', { name: RESIDENCE_HEADING }),
    ).toBeVisible()
    await expect(panel.getByText('状態不明')).toBeVisible()
    await expect(panel.queryByRole('button', { name: '変更' })).toBeNull()
  },
}

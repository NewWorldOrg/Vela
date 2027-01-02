import type { Meta, StoryObj } from '@storybook/nextjs'
import { expect, within } from 'storybook/test'

import {
  SYSTEM_CENSUS,
  SYSTEM_STATUS,
  VELA_VERSION,
} from '@/repository/system.fixtures'
import { SystemView } from '@/components/system/system-view'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { inTheSettings } from '@/stories/frames'
import { saying } from '@/stories/saying'

const meta = {
  title: 'Screens/設定/システム',
  component: SystemView,
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/settings/system' },
    },
    layout: 'fullscreen',
  },
  args: {
    status: SYSTEM_STATUS,
    velaVersion: VELA_VERSION,
  },
  decorators: [inTheSettings],
} satisfies Meta<typeof SystemView>

export default meta
type Story = StoryObj<typeof meta>

type Tone = 'ok' | 'warn' | 'err' | 'off'

const HEAD: Record<Tone, string> = {
  ok: 'text-ink',
  warn: 'text-warn-text',
  err: 'text-rec-text',
  off: 'text-ink-2',
}

const PARTS = ['API', 'driver', 'チューナー', '保存先', '番組表', 'ライブ']

function tileNamed(canvasElement: HTMLElement, name: string): HTMLElement {
  const tile = [
    ...canvasElement.querySelectorAll<HTMLElement>('[data-slot="state-tile"]'),
  ].find(
    (one) =>
      one.querySelector('[data-slot="state-name"]')?.textContent?.trim() ===
      name,
  )

  if (!tile) {
    throw new Error(`no state tile is named ${name}`)
  }

  return tile
}

function inkOf(canvasElement: HTMLElement, one: string): string {
  const probe = canvasElement.ownerDocument.createElement('span')

  probe.className = one
  canvasElement.append(probe)
  const ink = getComputedStyle(probe).color

  probe.remove()

  return ink
}

async function tonesAre(
  canvasElement: HTMLElement,
  heads: Record<string, [Tone, string]>,
): Promise<void> {
  await afterTheArrival(canvasElement)

  for (const name of PARTS) {
    const [tone, head] = heads[name] ?? ['ok', '']
    const tile = tileNamed(canvasElement, name)
    const said = tile.querySelector<HTMLElement>('[data-slot="state-head"]')!

    await expect(tile).toHaveAttribute('data-tone', tone)
    await expect(getComputedStyle(tile).backgroundColor).toBe(
      'rgba(0, 0, 0, 0)',
    )
    await expect(getComputedStyle(said).color).toBe(
      inkOf(canvasElement, HEAD[tone]),
    )
    await expect(said.querySelectorAll('[data-slot="status-dot"]').length).toBe(
      tone === 'off' ? 0 : 1,
    )

    if (head !== '') {
      await expect(said.textContent).toContain(head)
    }
  }
}

export const 通常: Story = {
  args: { status: SYSTEM_STATUS },
  play: async ({ canvasElement }) => {
    await tonesAre(canvasElement, {
      API: ['ok', '応答あり'],
      driver: ['ok', '接続中'],
    })
    await expect(tileNamed(canvasElement, '保存先')).toHaveAttribute(
      'href',
      '/settings/storage',
    )
  },
}

export const サインインが必要: Story = {
  args: {
    status: {
      ...SYSTEM_CENSUS,
      api: { state: 'ok', status: 'ok', degraded: [] },
      driver: { state: 'unauthenticated' },
    },
  },
  play: async ({ canvasElement }) => {
    await tonesAre(canvasElement, { driver: ['off', '未サインイン'] })
  },
}

export const 機能が足りない: Story = {
  args: {
    status: {
      ...SYSTEM_CENSUS,
      api: { state: 'ok', status: 'ok', degraded: [] },
      driver: {
        state: 'ok',
        status: {
          connection: 'connected',
          hello: {
            protocolVersion: '1',
            instanceId: '4f1c8a926d0b4e779a351cb2e0f74d58',
            draining: false,
          },
          appProtocolVersion: '2',
          missingCapabilities: ['descrambling', 'storage'],
          driverUpdateRequired: true,
          observedAt: '2026-08-14T00:31:12.4821930+09:00',
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await tonesAre(canvasElement, { driver: ['warn', '接続中'] })

    const driver = tileNamed(canvasElement, 'driver')

    await expect(
      within(driver).getByText(saying('driver の更新が必要です。')),
    ).toBeVisible()
    await expect(driver.querySelectorAll('[data-slot="badge"]')).toHaveLength(2)
  },
}

export const プロバイダに届かない: Story = {
  args: {
    status: {
      ...SYSTEM_CENSUS,
      api: { state: 'ok', status: 'ok', degraded: ['oidc'] },
      driver: SYSTEM_STATUS.driver,
    },
  },
  play: async ({ canvasElement }) => {
    await tonesAre(canvasElement, { API: ['warn', '応答あり'] })
    await expect(
      within(tileNamed(canvasElement, 'API')).getByText('ID プロバイダー'),
    ).toBeVisible()
  },
}

export const 停止準備中: Story = {
  args: {
    status: {
      ...SYSTEM_CENSUS,
      api: { state: 'ok', status: 'ok', degraded: [] },
      driver: {
        state: 'ok',
        status: {
          connection: 'draining',
          hello: {
            protocolVersion: '1',
            instanceId: '4f1c8a926d0b4e779a351cb2e0f74d58',
            draining: true,
          },
          appProtocolVersion: '1',
          missingCapabilities: [],
          driverUpdateRequired: false,
          observedAt: '2026-08-14T00:31:12.4821930+09:00',
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await tonesAre(canvasElement, { driver: ['warn', '停止準備中'] })
  },
}

export const driver未接続: Story = {
  name: 'driver未接続',
  args: {
    status: {
      ...SYSTEM_CENSUS,
      api: { state: 'ok', status: 'ok', degraded: [] },
      driver: {
        state: 'ok',
        status: {
          connection: 'notConnected',
          hello: null,
          appProtocolVersion: '1',
          missingCapabilities: ['live'],
          driverUpdateRequired: true,
          observedAt: '2026-08-14T00:31:12.4821930+09:00',
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await tonesAre(canvasElement, { driver: ['err', '未接続'] })
  },
}

export const 保存先が書けない: Story = {
  args: {
    status: {
      ...SYSTEM_STATUS,
      tuners: {
        state: 'ok',
        value: { total: 4, busy: 2, disabled: 1, faulted: 1, drifted: false },
      },
      storage: {
        state: 'ok',
        value: {
          disks: 1,
          troubled: 1,
          unseen: 0,
          freeBytes: 0,
          totalBytes: 3_840_000_000_000,
          inFlight: 2,
          short: true,
        },
      },
      collection: { state: 'ok', value: { streams: 34, troubled: 3 } },
      live: { state: 'ok', value: { sessions: 2, viewers: 3 } },
    },
  },
  play: async ({ canvasElement }) => {
    await tonesAre(canvasElement, {
      チューナー: ['err', '2 / 4'],
      保存先: ['err', ''],
      番組表: ['warn', '31 / 34'],
    })
  },
}

export const 保存先の1台だけが使えない: Story = {
  args: {
    status: {
      ...SYSTEM_STATUS,
      storage: {
        state: 'ok',
        value: {
          disks: 3,
          troubled: 1,
          unseen: 0,
          freeBytes: 1_412_000_000_000,
          totalBytes: 3_840_000_000_000,
          inFlight: 2,
          short: false,
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await tonesAre(canvasElement, { 保存先: ['warn', ''] })
  },
}

export const 保存先の1台がCarinaから見えない: Story = {
  args: {
    status: {
      ...SYSTEM_STATUS,
      storage: {
        state: 'ok',
        value: {
          disks: 2,
          troubled: 0,
          unseen: 1,
          freeBytes: 1_412_000_000_000,
          totalBytes: 3_840_000_000_000,
          inFlight: 2,
          short: false,
        },
      },
    },
  },
  play: async ({ canvasElement }) => {
    await tonesAre(canvasElement, { 保存先: ['warn', ''] })
  },
}

export const API接続なし: Story = {
  args: {
    status: {
      api: { state: 'unreachable' },
      driver: { state: 'unreachable' },
      carinaVersion: null,
      tuners: { state: 'unavailable' },
      storage: { state: 'unavailable' },
      collection: { state: 'unavailable' },
      live: { state: 'unavailable' },
    },
  },
  play: async ({ canvasElement }) => {
    await tonesAre(canvasElement, {
      API: ['err', '応答なし'],
      driver: ['off', '状態不明'],
      チューナー: ['off', '状態不明'],
      保存先: ['off', '状態不明'],
      番組表: ['off', '状態不明'],
      ライブ: ['off', '状態不明'],
    })
    await expect(within(canvasElement).getByRole('alert')).toHaveTextContent(
      'API に接続できません',
    )
  },
}

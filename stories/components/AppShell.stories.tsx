import type { Meta, StoryObj } from '@storybook/nextjs'

import { AdminBody } from '@/components/vela/admin-body'
import { AdminMain } from '@/components/vela/admin-main'
import {
  AdminSideNav,
  AdminSideNavItem,
} from '@/components/vela/admin-side-nav'
import { AppFrame } from '@/components/vela/app-frame'
import { AppShell } from '@/components/vela/app-shell'
import { Brand } from '@/components/vela/brand'
import { Crumb, CrumbCurrent } from '@/components/vela/crumb'
import { GlobalNav, GlobalNavItem } from '@/components/vela/global-nav'
import { SettingsLink } from '@/components/vela/settings-link'
import { TopBar } from '@/components/vela/top-bar'
import { PageHeading } from '@/components/vela/page-heading'
import { TintPanel } from '@/components/vela/tint-panel'
import { Button } from '@/components/ui/button'
import {
  ChannelIcon,
  EncodeIcon,
  QualityIcon,
  SearchIcon,
  SystemIcon,
  TunerIcon,
} from '@/components/vela/icons'
import { Sentences } from '@/components/vela/sentences'

const meta = {
  title: 'Components/枠組み/アプリの枠',
  parameters: { layout: 'fullscreen' },
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const SERVICE_NAV = ['番組表', 'ライブ', 'ライブラリ', '予約']

function ServiceTopBar({ settingsActive }: { settingsActive?: boolean }) {
  return (
    <TopBar>
      <Brand />
      <GlobalNav>
        {SERVICE_NAV.map((label, index) => (
          <GlobalNavItem
            key={label}
            href="#"
            active={!settingsActive && index === 0}
          >
            {label}
          </GlobalNavItem>
        ))}
      </GlobalNav>
      <div className="flex items-center gap-[7px]">
        <SettingsLink href="#" active={settingsActive} />
      </div>
    </TopBar>
  )
}

export const サービスの画面: Story = {
  render: () => (
    <div className="p-6">
      <AppShell>
        <ServiceTopBar />
        <p className="px-[18px] py-[26px] text-center text-sub text-ink-2">
          <Sentences>
            コンテンツ最大化(番組表グリッド等)。ページ見出しは持たない
          </Sentences>
        </p>
      </AppShell>
      <p className="mt-[9px] text-note text-ink-2">
        <Sentences>
          毎日使うサービス系(番組表・ライブ・ライブラリ・録画)はトップナビ。
        </Sentences>
      </p>
    </div>
  ),
}

export const 設定の画面: Story = {
  render: () => (
    <div className="p-6">
      <AppShell>
        <ServiceTopBar settingsActive />
        <AdminBody>
          <AdminSideNav caption="管理" aria-label="管理メニュー">
            <AdminSideNavItem href="#" icon={<SystemIcon />} label="システム" />
            <AdminSideNavItem
              href="#"
              icon={<TunerIcon />}
              label="チューナー"
              active
            />
            <AdminSideNavItem
              href="#"
              icon={<ChannelIcon />}
              label="チャンネル"
            />
            <AdminSideNavItem
              href="#"
              icon={<EncodeIcon />}
              label="エンコード"
            />
            <AdminSideNavItem href="#" icon={<QualityIcon />} label="品質" />
          </AdminSideNav>
          <AdminMain>
            <Crumb>
              設定 / <CrumbCurrent>チューナー</CrumbCurrent>
            </Crumb>
            <PageHeading
              description="接続されたチューナーデバイスの一覧と稼働状態"
              action={
                <Button size="sm">
                  <SearchIcon />
                  デバイスを検出
                </Button>
              }
            >
              チューナー
            </PageHeading>
            <TintPanel
              tint="lavender"
              className="mt-3.5 flex h-[76px] items-center justify-center text-sub text-ink-2"
            >
              一覧・バナー等のコンテンツ
            </TintPanel>
          </AdminMain>
        </AdminBody>
      </AppShell>
      <p className="mt-[9px] text-note text-ink-2">
        <Sentences>
          たまに触る管理系は「設定」から入る別エリアで、
          左サイドナビ+ページ見出しと説明文を持つ落ち着いた構成。
          サービス系との行き来はトップバーで常に可能。
        </Sentences>
      </p>
    </div>
  ),
}

export const ナビをリンクで組む: Story = {
  render: () => (
    <div className="p-6">
      <AppShell>
        <TopBar>
          <Brand />
          <GlobalNav>
            <GlobalNavItem asChild active>
              <a href="#">番組表</a>
            </GlobalNavItem>
            <GlobalNavItem asChild>
              <a href="#">ライブ</a>
            </GlobalNavItem>
          </GlobalNav>
          <div className="flex items-center gap-[7px]">
            <SettingsLink asChild>
              <a href="#">設定</a>
            </SettingsLink>
          </div>
        </TopBar>
        <AdminBody>
          <AdminSideNav caption="管理">
            <AdminSideNavItem
              asChild
              label="チューナー"
              icon={<TunerIcon />}
              active
            >
              <a href="#" />
            </AdminSideNavItem>
            <AdminSideNavItem asChild label="チャンネル" icon={<ChannelIcon />}>
              <a href="#" />
            </AdminSideNavItem>
          </AdminSideNav>
          <AdminMain>
            <Crumb>
              設定 / <CrumbCurrent>チューナー</CrumbCurrent>
            </Crumb>
          </AdminMain>
        </AdminBody>
      </AppShell>
      <p className="mt-[9px] text-note text-ink-2">
        <Sentences>
          アプリ本体はこの形でルーティングのリンクを差し込む。
        </Sentences>
      </p>
    </div>
  ),
}

function AdminFrame() {
  return (
    <AppFrame>
      <ServiceTopBar settingsActive />
      <AdminBody className="min-h-0 flex-1">
        <AdminSideNav caption="管理" aria-label="管理メニュー">
          <AdminSideNavItem href="#" icon={<SystemIcon />} label="システム" />
          <AdminSideNavItem
            href="#"
            icon={<TunerIcon />}
            label="チューナー"
            active
          />
          <AdminSideNavItem
            href="#"
            icon={<ChannelIcon />}
            label="チャンネル"
          />
          <AdminSideNavItem href="#" icon={<EncodeIcon />} label="エンコード" />
          <AdminSideNavItem href="#" icon={<QualityIcon />} label="品質" />
        </AdminSideNav>
        <AdminMain>
          <Crumb>
            設定 / <CrumbCurrent>チューナー</CrumbCurrent>
          </Crumb>
          <PageHeading description="トップバーとサイドナビは画面に残り、スクロールするのはこの面だけ">
            チューナー
          </PageHeading>
          <TintPanel
            tint="lavender"
            className="mt-3.5 flex h-[1600px] items-start justify-center pt-7 text-sub text-ink-2"
          >
            背の高いコンテンツ
          </TintPanel>
        </AdminMain>
      </AdminBody>
    </AppFrame>
  )
}

export const 設定の枠: Story = {
  render: () => <AdminFrame />,
}

export const アイコンだけの設定の枠: Story = {
  render: () => <AdminFrame />,
  parameters: { screen: { width: 768, height: 1024 } },
}

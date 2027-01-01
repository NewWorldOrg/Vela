import type { ReactNode } from 'react'

import {
  ADDING_A_DISK,
  DISKS,
  DISKS_EXPLAINED,
  DISKS_SLOT,
  NEW_RECORDINGS,
  NEW_RECORDINGS_EXPLAINED,
  NO_DISKS,
  STORAGE,
  rowKeyOf,
} from '@/lib/storage'
import type {
  Placement,
  RecordingStorage,
  StorageRead,
  StorageWrite,
} from '@/repository/storage'
import { Crumb, CrumbCurrent } from '@/components/vela/crumb'
import { EmptyState } from '@/components/vela/empty-state'
import { PageHeading } from '@/components/vela/page-heading'
import { ReadAgainButton } from '@/components/vela/read-again'
import { RowTip } from '@/components/vela/row-tip'
import { SectionHeading } from '@/components/vela/section-heading'
import { SettingsGroup } from '@/components/vela/settings-group'
import { WAITING_LABEL, WaitingRows } from '@/components/vela/waiting-rows'
import type { DiskActions } from '@/components/storage/disk-controls'
import { DiskLine } from '@/components/storage/disk-line'
import { NewRecordingsPanel } from '@/components/storage/new-recordings-panel'

const NEW_RECORDINGS_NAME = 'new-recordings-name'

const DISKS_NAME = 'recording-disks-name'

const DISKS_HEADING = 'recording-disks-heading'

const LATER = 'mt-[calc(26rem/16)]'

export interface StorageActions extends DiskActions {
  onPlace: (placement: Placement) => Promise<StorageWrite>
  onCallOffMove: (from: string) => Promise<StorageWrite>
  onCloseNotMoved: (from: string) => Promise<StorageWrite>
}

function StorageFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <Crumb>
        設定 / <CrumbCurrent>{STORAGE}</CrumbCurrent>
      </Crumb>
      <PageHeading>{STORAGE}</PageHeading>
      {children}
    </>
  )
}

export function StorageWaiting() {
  return (
    <StorageFrame>
      <div aria-busy="true" data-slot="storage-waiting" className="mt-5">
        <span className="sr-only">{WAITING_LABEL}</span>
        <WaitingRows />
      </div>
    </StorageFrame>
  )
}

export function StorageView({
  read,
  actions,
}: {
  read: StorageRead
  actions: StorageActions
}) {
  return (
    <StorageFrame>
      {read.state === 'ok' ? (
        <StorageSections storage={read.storage} actions={actions} />
      ) : (
        <div className="mt-5">
          <Unread read={read} />
        </div>
      )}
    </StorageFrame>
  )
}

function Unread({ read }: { read: Exclude<StorageRead, { state: 'ok' }> }) {
  return read.state === 'unauthenticated' ? (
    <EmptyState titleLevel={2} title="サインインしないと見られません" />
  ) : (
    <EmptyState
      titleLevel={2}
      title="状態を取得できませんでした"
      action={<ReadAgainButton />}
    >
      {read.message}
    </EmptyState>
  )
}

function StorageSections({
  storage,
  actions,
}: {
  storage: RecordingStorage
  actions: StorageActions
}) {
  return (
    <>
      <section className="mt-5">
        <SectionHeading aria-labelledby={NEW_RECORDINGS_NAME}>
          <span id={NEW_RECORDINGS_NAME}>{NEW_RECORDINGS}</span>
          <RowTip name={NEW_RECORDINGS}>{NEW_RECORDINGS_EXPLAINED}</RowTip>
        </SectionHeading>
        <NewRecordingsPanel storage={storage} onPlace={actions.onPlace} />
      </section>

      <section className={LATER}>
        <SectionHeading
          id={DISKS_HEADING}
          aria-labelledby={DISKS_NAME}
          tabIndex={-1}
          className="group/disks outline-none"
        >
          <span
            id={DISKS_NAME}
            className="rounded-xs group-focus-visible/disks:shadow-ring"
          >
            {DISKS}
          </span>
          <RowTip name={DISKS}>{DISKS_EXPLAINED}</RowTip>
        </SectionHeading>
        <Disks storage={storage} actions={actions} />
      </section>
    </>
  )
}

function Disks({
  storage: { disks, choosable },
  actions,
}: {
  storage: RecordingStorage
  actions: StorageActions
}) {
  if (disks.length === 0) {
    return <EmptyState title={NO_DISKS}>{ADDING_A_DISK}</EmptyState>
  }

  return (
    <SettingsGroup data-slot={DISKS_SLOT}>
      {disks.map((disk, nth) => (
        <DiskLine
          key={rowKeyOf(disk, disks)}
          headingId={DISKS_HEADING}
          nameId={`recording-disk-${nth}`}
          disk={disk}
          disks={disks}
          choosable={choosable}
          actions={actions}
        />
      ))}
    </SettingsGroup>
  )
}

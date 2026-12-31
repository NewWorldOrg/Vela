import {
  DISKS,
  DISKS_EXPLAINED,
  DISKS_SLOT,
  NEW_RECORDINGS,
  NEW_RECORDINGS_EXPLAINED,
  STORAGE,
} from '@/lib/storage'
import type {
  Placement,
  RecordingStorage,
  StorageWrite,
} from '@/repository/storage'
import { Crumb, CrumbCurrent } from '@/components/vela/crumb'
import { PageHeading } from '@/components/vela/page-heading'
import { RowTip } from '@/components/vela/row-tip'
import { SectionHeading } from '@/components/vela/section-heading'
import { SettingsGroup } from '@/components/vela/settings-group'
import { DiskLine } from '@/components/storage/disk-line'
import { NewRecordingsPanel } from '@/components/storage/new-recordings-panel'

const NEW_RECORDINGS_NAME = 'new-recordings-name'

const DISKS_NAME = 'recording-disks-name'

const LATER = 'mt-[calc(26rem/16)]'

export interface StorageActions {
  onPlace: (placement: Placement) => Promise<StorageWrite>
  onUse: (disk: string, use: boolean) => Promise<StorageWrite>
  onMove: (from: string, to: string) => Promise<StorageWrite>
  onCallOffMove: (from: string) => Promise<StorageWrite>
}

export function StorageView({
  storage,
  actions,
}: {
  storage: RecordingStorage
  actions: StorageActions
}) {
  return (
    <>
      <Crumb>
        設定 / <CrumbCurrent>{STORAGE}</CrumbCurrent>
      </Crumb>
      <PageHeading>{STORAGE}</PageHeading>

      <section className="mt-5">
        <SectionHeading aria-labelledby={NEW_RECORDINGS_NAME}>
          <span id={NEW_RECORDINGS_NAME}>{NEW_RECORDINGS}</span>
          <RowTip name={NEW_RECORDINGS}>{NEW_RECORDINGS_EXPLAINED}</RowTip>
        </SectionHeading>
        <NewRecordingsPanel storage={storage} onPlace={actions.onPlace} />
      </section>

      <section className={LATER}>
        <SectionHeading aria-labelledby={DISKS_NAME}>
          <span id={DISKS_NAME}>{DISKS}</span>
          <RowTip name={DISKS}>{DISKS_EXPLAINED}</RowTip>
        </SectionHeading>
        <SettingsGroup data-slot={DISKS_SLOT}>
          {storage.disks.map((disk, nth) => (
            <DiskLine
              key={disk.name}
              nameId={`recording-disk-${nth}`}
              disk={disk}
              disks={storage.disks}
              choosable={storage.choosable}
              actions={actions}
            />
          ))}
        </SettingsGroup>
      </section>
    </>
  )
}

import {
  diskMarkOf,
  fullnessOf,
  movesFrom,
  reasonOf,
  recordingsSaid,
  roomSaid,
  runsShort,
  type DiskTone,
  type ReasonTone,
} from '@/lib/storage'
import type { RecordingDisk } from '@/repository/storage'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { ChipDot } from '@/components/vela/chip-dot'
import { ProgressBar } from '@/components/vela/progress-bar'
import { Phrases } from '@/components/vela/sentences'
import { DiskControls } from '@/components/storage/disk-controls'
import { MoveLine } from '@/components/storage/move-line'
import type { StorageActions } from '@/components/storage/storage-view'

const CHIP: Record<DiskTone, 'ok' | 'mute' | 'err'> = {
  ok: 'ok',
  mute: 'mute',
  err: 'err',
}

const REASON: Record<ReasonTone, string> = {
  err: 'text-rec-text',
  warn: 'text-warn-text',
  mute: 'text-ink-2',
}

const VALUE = 'text-sub leading-[1.45] text-ink-2 tabular-nums'

export function DiskLine({
  nameId,
  disk,
  disks,
  choosable,
  actions,
}: {
  nameId: string
  disk: RecordingDisk
  disks: readonly RecordingDisk[]
  choosable: boolean
  actions: StorageActions
}) {
  const mark = diskMarkOf(disk)
  const room = roomSaid(disk)
  const fullness = fullnessOf(disk)
  const reason = reasonOf(disk, disks)
  const reasonId = reason && `${nameId}-reason`

  return (
    <div
      data-slot="disk-line"
      className={cn(
        '@container/line relative',
        'before:absolute before:top-0 before:right-0 before:left-4 before:h-px before:bg-hair first:before:hidden',
      )}
    >
      <div
        className={cn(
          'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-3',
          '@[36rem]/line:grid-cols-[minmax(0,1fr)_calc(96rem/16)_calc(212rem/16)]',
        )}
      >
        <div className="col-span-2 min-w-0 @[36rem]/line:col-span-1">
          <p
            id={nameId}
            data-as-written
            className="font-code text-ui leading-5 font-medium [overflow-wrap:anywhere] text-ink"
          >
            {disk.label}
          </p>
          {room !== undefined && (
            <p data-slot="disk-room" className={cn(VALUE, 'mt-1')}>
              {room}
            </p>
          )}
          {fullness !== undefined && (
            <ProgressBar
              role="meter"
              value={fullness}
              tone={runsShort(disk) ? 'warn' : 'brand'}
              aria-labelledby={nameId}
              aria-valuetext={room}
              className="mt-1.5 max-w-[calc(240rem/16)]"
            />
          )}
          <p data-slot="disk-recordings" className={cn(VALUE, 'mt-1.5')}>
            {recordingsSaid(disk)}
          </p>
          {reason && (
            <p
              id={reasonId}
              data-slot="disk-reason"
              data-tone={reason.tone}
              className={cn(
                'mt-1.5 text-sub leading-[1.45]',
                REASON[reason.tone],
              )}
            >
              <Phrases>{reason.text}</Phrases>
            </p>
          )}
        </div>
        <div className="col-start-1 row-start-2 min-w-0 @[36rem]/line:col-start-2 @[36rem]/line:row-start-1">
          <Badge variant={CHIP[mark.tone]} className="font-bold">
            {mark.tone === 'ok' && <ChipDot />}
            {mark.word}
          </Badge>
        </div>
        {choosable && (
          <DiskControls
            nameId={nameId}
            reasonId={reasonId}
            disk={disk}
            from={movesFrom(disk, disks) ? disk.name : undefined}
            actions={actions}
            className="col-start-2 row-start-2 flex items-center justify-end gap-5 @[36rem]/line:col-start-3 @[36rem]/line:row-start-1"
          />
        )}
        {disk.move && (
          <MoveLine
            from={disk.name}
            move={disk.move}
            onCallOff={actions.onCallOffMove}
            className="col-span-full mt-2"
          />
        )}
      </div>
    </div>
  )
}

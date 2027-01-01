'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

import type {
  Recording,
  RecordingDiscarded,
  RecordingStopped,
  ThumbnailWrite,
} from '@/repository/recordings'
import type { EncodeMaking } from '@/repository/encode'
import type { RecordingPlace, StorageWrite } from '@/repository/storage'
import type { TicketWrite } from '@/repository/tickets'
import type { PlaybackPlan } from '@/repository/videos'
import { Button } from '@/components/ui/button'
import { ActionRow } from '@/components/vela/action-row'
import { RelayIcon, TrashIcon } from '@/components/vela/icons'
import { useToast } from '@/components/vela/toasts'
import { useOnAPhone } from '@/hooks/usePhone'
import { holdDeletion, releaseDeletion } from '@/hooks/useHeldDeletions'
import { ExternalPlayerOpener } from '@/components/recordings/external-player-opener'
import { DeleteRecordingDialog } from '@/components/recordings/delete-recording-dialog'
import { StopRecording } from '@/components/recordings/stop-recording'
import { UnfinishedDeletionChip } from '@/components/recordings/unfinished-deletion-chip'
import {
  EncodeButton,
  encodes,
  type QueueEncode,
} from '@/components/recordings/encode-button'
import {
  redrawsThumbnail,
  ThumbnailButton,
} from '@/components/recordings/thumbnail-button'
import { MoveDialog } from '@/components/storage/move-dialog'
import { MOVE_RECORDINGS, destinationsOf, targetsAmong } from '@/lib/storage'
import { FROM_THE_LIBRARY, backOf } from '@/lib/way-back'
import type { WayBack } from '@/lib/way-back'

export type MoveStorage = (id: string, to: string) => Promise<StorageWrite>

export function RecordingActions({
  recording,
  onStop,
  onDelete,
  onRemakeThumbnail,
  onTakeTicket,
  onQueueEncode,
  encodeMaking,
  plan,
  laid = 'page',
  way = FROM_THE_LIBRARY,
  place,
  onMoveStorage,
}: {
  place?: RecordingPlace
  onMoveStorage?: MoveStorage
  laid?: 'page' | 'face'
  way?: WayBack
  recording: Recording
  onStop: (id: string) => Promise<RecordingStopped>
  onDelete: (id: string) => Promise<RecordingDiscarded>
  onRemakeThumbnail: (id: string) => Promise<ThumbnailWrite>
  onTakeTicket: (id: string) => Promise<TicketWrite>
  onQueueEncode: QueueEncode
  encodeMaking: EncodeMaking
  plan?: PlaybackPlan
}) {
  const deletable = recording.outcome !== 'recording'
  const router = useRouter()
  const [asked, setAsked] = useState<Recording | null>(null)
  const [moving, setMoving] = useState(false)
  const destinations = place ? destinationsOf(place.disk, place.disks) : []
  const moves =
    place !== undefined &&
    onMoveStorage !== undefined &&
    deletable &&
    destinations.length > 0

  const say = useToast()
  const phone = useOnAPhone()

  const deleteWhenTheToastLeaves = (): void => {
    const { id } = recording

    holdDeletion(id)
    router.push(backOf(way).href)
    say({
      text: '録画を削除しました',
      action: { label: '元に戻す', onPress: () => releaseDeletion(id) },
      onExpire: () => {
        void onDelete(id).then((result) => {
          releaseDeletion(id)
          router.refresh()

          if (result.state === 'rejected') {
            say({ text: result.message })
          }
        })
      },
    })
  }

  const remove = async (id: string): Promise<RecordingDiscarded> => {
    const result = await onDelete(id)

    if (result.state === 'ok') {
      router.push(backOf(way).href)
    }

    return result
  }

  return (
    <>
      <div
        data-slot="recording-actions"
        className="flex flex-wrap items-center gap-[calc(9rem/16)]"
      >
        <ActionRow
          className={
            laid === 'face'
              ? 'w-full grid-flow-row grid-cols-1 [&>div]:items-stretch'
              : 'max-[900px]:w-full max-[900px]:grid-flow-row max-[900px]:grid-cols-2 max-[600px]:grid-cols-1 upright:grid-cols-2 max-[900px]:[&>:last-child:nth-child(odd)]:col-span-full upright:[&>:last-child:nth-child(odd)]:col-span-full [&>div]:items-stretch'
          }
        >
          {recording.outcome === 'recording' && (
            <StopRecording
              title={recording.title}
              onStop={() => onStop(recording.id)}
            />
          )}
          {plan && (
            <ExternalPlayerOpener
              recording={recording}
              plan={plan}
              onTakeTicket={onTakeTicket}
              look="play"
            />
          )}
          {encodes(recording) && (
            <EncodeButton
              recording={recording}
              making={encodeMaking}
              onQueue={onQueueEncode}
            />
          )}
          {redrawsThumbnail(recording) && (
            <ThumbnailButton
              recording={recording}
              onRemake={onRemakeThumbnail}
            />
          )}
          {moves && (
            <Button variant="process" onClick={() => setMoving(true)}>
              <RelayIcon />
              {MOVE_RECORDINGS}
            </Button>
          )}
          <Button
            variant="danger"
            disabled={!deletable}
            title={deletable ? undefined : '録画中のため、削除できません。'}
            onClick={() =>
              phone ? deleteWhenTheToastLeaves() : setAsked(recording)
            }
          >
            <TrashIcon />
            削除
          </Button>
        </ActionRow>
        <span className="ml-auto text-right">
          <UnfinishedDeletionChip recording={recording} />
        </span>
      </div>
      <DeleteRecordingDialog
        recording={asked}
        onOpenChange={(open) => !open && setAsked(null)}
        onDelete={remove}
      />
      {moves && moving && (
        <MoveDialog
          subject={{ bytes: place.bytes }}
          targets={targetsAmong({ bytes: place.bytes }, destinations)}
          open
          onOpenChange={setMoving}
          onMove={(to) => onMoveStorage(recording.id, to)}
        />
      )}
    </>
  )
}

'use client'

import { useState, type ReactNode } from 'react'
import type { Route } from 'next'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { cn } from '@/lib/utils'
import { formatClock } from '@/lib/format'
import { byDay, dayHeadingOf, watchStateOf } from '@/lib/library-days'
import type { Recording, RecordingDiscarded } from '@/repository/recordings'
import type { RecordingDisk } from '@/repository/storage'
import { Button } from '@/components/ui/button'
import { ChevronUpIcon, MoreIcon, TrashIcon } from '@/components/vela/icons'
import { InlineAlert } from '@/components/vela/inline-alert'
import { useToast } from '@/components/vela/toasts'
import { pressable } from '@/lib/tactile'
import { Picture } from '@/components/library/picture'
import { type Picking } from '@/lib/library-tiles'
import { PickMark } from '@/components/library/pick-mark'
import { PickShade } from '@/components/library/pick-shade'
import { DeleteRecordingDialog } from '@/components/recordings/delete-recording-dialog'
import { AttentionChips } from '@/components/library/attention-chips'
import { holdDeletion, releaseDeletion } from '@/hooks/useHeldDeletions'

function recordingHref(id: string): Route {
  return `/recordings/${id}` as Route
}

function isOnTheMove({ move }: Recording): boolean {
  return move !== undefined && move.state !== 'failed'
}

export function PhoneRecordingRows({
  recordings,
  now,
  picking,
  onDelete,
  places,
  disks,
}: {
  recordings: Recording[]
  now: Date
  picking?: Picking
  onDelete: (id: string) => Promise<RecordingDiscarded>
  places?: Readonly<Record<string, string>>
  disks?: readonly RecordingDisk[]
}) {
  const [open, setOpen] = useState<string>()
  const [asked, setAsked] = useState<Recording | null>(null)
  const say = useToast()
  const router = useRouter()

  const deleteWhenTheToastLeaves = (recording: Recording): void => {
    const { id } = recording

    setOpen(undefined)
    holdDeletion(id)
    say({
      text: '録画を削除しました',
      title: recording.title,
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

  return (
    <div data-slot="phone-recording-rows" className="-mx-3.5">
      {byDay(recordings).map(({ day, items }) => {
        const heading = dayHeadingOf(day, now)

        return (
          <section key={day} aria-label={heading.near ?? heading.date}>
            <h2 className="flex items-baseline gap-2 px-4 pt-5 pb-1 text-title font-bold tracking-[-0.015em] text-ink">
              {heading.near}
              <span
                className={cn(
                  'font-code',
                  heading.near && 'text-sub font-medium text-ink-2',
                )}
              >
                {heading.date}
              </span>
            </h2>
            <ul className="sideways:grid sideways:grid-cols-2">
              {items.map((recording) => (
                <li
                  key={recording.id}
                  data-keep={recording.id}
                  data-recording={recording.id}
                  className="min-w-0"
                >
                  {picking ? (
                    <PickedRow
                      recording={recording}
                      picking={picking}
                      disk={places?.[recording.id]}
                    />
                  ) : (
                    <div className="flex items-start">
                      <Link
                        href={recordingHref(recording.id)}
                        className="flex min-w-0 flex-1 items-start gap-3 py-3 pr-1 pl-4 text-ink no-underline outline-none focus-visible:shadow-ring"
                      >
                        <RowFace
                          recording={recording}
                          disk={places?.[recording.id]}
                        />
                      </Link>
                      <button
                        type="button"
                        aria-label="この録画の操作"
                        aria-expanded={open === recording.id}
                        onClick={() =>
                          setOpen(
                            open === recording.id ? undefined : recording.id,
                          )
                        }
                        className={cn(
                          'mt-1 mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-ink-2 outline-none focus-visible:shadow-ring [&_svg]:size-5',
                          pressable,
                        )}
                      >
                        {open === recording.id ? (
                          <ChevronUpIcon />
                        ) : (
                          <MoreIcon />
                        )}
                      </button>
                    </div>
                  )}
                  {!picking && open === recording.id && (
                    <div className="mx-4 mb-2 flex flex-wrap gap-2 rounded-md bg-surface px-3 py-3">
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={recording.outcome === 'recording'}
                        title={
                          recording.outcome === 'recording'
                            ? '録画中のため、削除できません。'
                            : undefined
                        }
                        onClick={() =>
                          isOnTheMove(recording)
                            ? setAsked(recording)
                            : deleteWhenTheToastLeaves(recording)
                        }
                      >
                        <TrashIcon />
                        削除
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      <DeleteRecordingDialog
        recording={asked}
        disks={disks}
        onOpenChange={(open) => !open && setAsked(null)}
        onDelete={onDelete}
      />
    </div>
  )
}

function RowFace({
  recording,
  mark,
  said,
  disk,
}: {
  recording: Recording
  mark?: ReactNode
  said?: string
  disk?: string
}) {
  const state = watchStateOf(recording)

  return (
    <>
      <span className="w-[calc(120rem/16)] shrink-0">
        <Picture
          recording={recording}
          pick={mark === undefined ? undefined : 'phone'}
          corner="rounded-sm"
        >
          {mark}
        </Picture>
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'line-clamp-2 text-ui leading-normal font-bold',
            state === 'watched' && 'text-ink-2',
          )}
        >
          {state === 'unwatched' && (
            <span
              data-slot="unwatched-dot"
              className="mr-1.5 mb-[0.12em] inline-block size-1.5 rounded-full bg-accent"
            >
              <span className="sr-only">未視聴</span>
            </span>
          )}
          {recording.title}
        </span>
        <span
          data-slot="recording-facts"
          className="mt-0.5 block overflow-hidden text-sub text-ink-2"
        >
          <span className="-ml-[0.9em] flex flex-wrap">
            <span className="min-w-0 pl-[0.9em]">
              {recording.channel} ·{' '}
              <span className="font-code">
                {formatClock(new Date(recording.startedAt).getTime())}
              </span>
            </span>
            {disk !== undefined && (
              <span className="flex min-w-0">
                {' '}
                <span aria-hidden="true" className="w-[0.9em] text-center">
                  ·
                </span>{' '}
                <span data-slot="recording-disk" className="min-w-0">
                  {disk}
                </span>
              </span>
            )}
          </span>
        </span>
        <AttentionChips recording={recording} className="mt-1.5" />
        {said && (
          <InlineAlert tone="warn" className="mt-1.5">
            {said}
          </InlineAlert>
        )}
      </span>
    </>
  )
}

function PickedRow({
  recording,
  picking,
  disk,
}: {
  recording: Recording
  picking: Picking
  disk?: string
}) {
  const taken = picking.picked.has(recording.id)

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={taken}
      aria-label={`${recording.title} を選択`}
      onClick={(event) => picking.onPick(recording.id, event.shiftKey)}
      className={cn(
        'flex min-w-0 cursor-pointer items-start gap-3 rounded-xl py-3 pr-[calc(44rem/16)] text-left text-ink outline-none select-none focus-visible:shadow-ring',
        'mx-2 w-[calc(100%-1rem)] pl-2 transition-[background-color] duration-[140ms] ease-toy',
        taken && 'bg-accent-tint',
      )}
    >
      <RowFace
        recording={recording}
        said={picking.said?.get(recording.id)}
        disk={disk}
        mark={
          <>
            <PickShade />
            <PickMark taken={taken} size="phone" />
          </>
        }
      />
    </button>
  )
}

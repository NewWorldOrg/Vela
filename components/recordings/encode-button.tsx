'use client'

import { useState, useTransition } from 'react'

import { signedOut } from '@/lib/signed-out'
import { cn } from '@/lib/utils'
import { wordFor } from '@/lib/not-yet-in-this-build'
import type { EncodeMaking, EncodeWrite } from '@/repository/encode'
import {
  CODEC_LABEL,
  DEINTERLACE_LABEL,
  RESOLUTION_LABEL,
} from '@/repository/encode-terms'
import type { Recording } from '@/repository/recordings'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { InlineAlert } from '@/components/vela/inline-alert'
import { EncodeIcon } from '@/components/vela/icons'
import { Spinner } from '@/components/vela/spinner'
import { Sentences } from '@/components/vela/sentences'

export type QueueEncode = (
  recordingId: string,
  makeItAgain?: boolean,
) => Promise<EncodeWrite>

const ENCODE = 'エンコード'

const AGAIN = '再エンコード'

const MAKING_IT_AGAIN = '再エンコード'

const AGAIN_CONFIRMED = '再エンコードする'

const WHAT_IT_REPLACES = 'いまのエンコード版は新しいものに置き換わります。'

function refusing(
  recording: Recording,
  making: EncodeMaking,
): string | undefined {
  if (recording.outcome === 'recording') {
    return '録画中のため、エンコードできません。'
  }

  if (making.whereArtefactsGo !== 'settled') {
    return '保存先がないため、エンコードできません。'
  }

  return undefined
}

function noticeOf(
  result: EncodeWrite,
  again: boolean,
): { queued: boolean; text: string } {
  if (result.state === 'ok') {
    return {
      queued: true,
      text: again
        ? '再エンコードを登録しました。'
        : 'エンコードを登録しました。',
    }
  }

  return {
    queued: false,
    text:
      result.state === 'unauthenticated' ? signedOut('登録') : result.message,
  }
}

export function encodes(recording: Recording): boolean {
  return recording.outcome !== 'failed'
}

export function makesItAgain(recording: Recording): boolean {
  return recording.encode === 'completed'
}

export function EncodeButton({
  recording,
  making,
  onQueue,
}: {
  recording: Recording
  making: EncodeMaking
  onQueue: QueueEncode
}) {
  const [pending, startTransition] = useTransition()
  const [notice, setNotice] = useState<{ queued: boolean; text: string }>()
  const [open, setOpen] = useState(false)
  const refused = refusing(recording, making)
  const again = makesItAgain(recording)

  const queue = () => {
    startTransition(async () => {
      setNotice(undefined)

      const result = await onQueue(recording.id, again)

      setNotice(noticeOf(result, again))
      setOpen(false)
    })
  }

  const press = () => {
    if (pending) {
      return
    }

    if (again) {
      setOpen(true)

      return
    }

    queue()
  }

  return (
    <div
      data-slot="encode-action"
      className="flex flex-col items-start gap-1.5"
    >
      <Button
        variant="process"
        disabled={refused !== undefined}
        title={refused}
        aria-disabled={pending}
        onClick={press}
      >
        {pending ? <Spinner size="control" /> : <EncodeIcon />}
        {again ? AGAIN : ENCODE}
      </Button>
      {notice && (
        <p
          role="status"
          className={cn(
            'text-note',
            notice.queued ? 'text-mint' : 'text-coral',
          )}
        >
          <Sentences>{notice.text}</Sentences>
        </p>
      )}

      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{MAKING_IT_AGAIN}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <dl
                data-slot="encode-making"
                className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-left text-ui"
              >
                <dt className="text-ink-2">番組</dt>
                <dd className="font-bold text-ink">{recording.title}</dd>
                <dt className="text-ink-2">コーデック</dt>
                <dd className="text-ink-2">
                  {wordFor(CODEC_LABEL, making.codec)}
                </dd>
                <dt className="text-ink-2">解像度</dt>
                <dd className="text-ink-2">
                  {wordFor(RESOLUTION_LABEL, making.resolution)}
                </dd>
                <dt className="text-ink-2">フレームレート</dt>
                <dd className="text-ink-2">
                  {wordFor(DEINTERLACE_LABEL, making.deinterlace)}
                </dd>
                <dt className="text-ink-2">保存先</dt>
                <dd className="text-ink-2">{making.outputRoot}</dd>
              </dl>
            </AlertDialogDescription>
          </AlertDialogHeader>

          <InlineAlert tone="warn">{WHAT_IT_REPLACES}</InlineAlert>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>キャンセル</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(event) => {
                event.preventDefault()
                queue()
              }}
            >
              <EncodeIcon />
              {AGAIN_CONFIRMED}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

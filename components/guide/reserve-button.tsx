'use client'

import type { ReactNode } from 'react'
import { useState, useTransition } from 'react'
import Link from 'next/link'

import { signedOut } from '@/lib/signed-out'
import type { ReservationWrite } from '@/repository/reservations'
import { Button } from '@/components/ui/button'
import { InlineAlert } from '@/components/vela/inline-alert'
import { programmeHrefAlong } from '@/lib/way-back'
import { useWayBack } from '@/components/vela/way-back'
import { Sentences } from '@/components/vela/sentences'

const SIGNED_OUT = signedOut('予約')

const CONTENDED =
  'チューナーに空きがないため、この予約は競合として登録されました。'

const UNREACHABLE = 'このサービスには選局先がないため、録画できません。'

const RESERVED = 'この番組を予約しました。'

export function ReserveButton({
  programmeId,
  onReserve,
  variant = 'default',
  children,
}: {
  programmeId: string
  onReserve: (programmeId: string) => Promise<ReservationWrite>
  variant?: 'default' | 'tone'
  children: ReactNode
}) {
  const [pending, startTransition] = useTransition()
  const [notice, setNotice] = useState<{
    tone: 'warn' | 'danger'
    text: string
    movedTo?: string
  }>()
  const [reserved, setReserved] = useState(false)
  const way = useWayBack()

  return (
    <>
      <Button
        variant={variant}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setNotice(undefined)
            setReserved(false)

            const result = await onReserve(programmeId)

            if (result.state === 'unauthenticated') {
              setNotice({ tone: 'danger', text: SIGNED_OUT })

              return
            }

            if (result.state === 'rejected') {
              setNotice({
                tone: 'danger',
                text: result.message,
                movedTo: result.movedTo,
              })

              return
            }

            if (result.verdict === 'unreachable') {
              setNotice({ tone: 'danger', text: UNREACHABLE })

              return
            }

            if (result.verdict === 'contended') {
              setNotice({ tone: 'warn', text: CONTENDED })

              return
            }

            setReserved(true)
          })
        }
      >
        {children}
      </Button>
      {(notice || reserved) && (
        <span aria-live="polite" className="order-last basis-full">
          {notice ? (
            <InlineAlert tone={notice.tone}>
              {notice.text}
              {notice.movedTo && (
                <Link
                  href={programmeHrefAlong(way, notice.movedTo)}
                  className="tap-target font-bold whitespace-nowrap underline underline-offset-[3px]"
                >
                  移動先へ
                </Link>
              )}
            </InlineAlert>
          ) : (
            <span className="block text-note leading-relaxed text-mint">
              <Sentences>{RESERVED}</Sentences>
            </span>
          )}
        </span>
      )}
    </>
  )
}

'use client'

import { useState, useTransition } from 'react'

import type { SweepWrite } from '@/repository/integrity'
import { Button } from '@/components/ui/button'
import { InlineAlert } from '@/components/vela/inline-alert'
import { SearchIcon } from '@/components/vela/icons'
import { Sentences } from '@/components/vela/sentences'

export function RunCheckButton({
  asOf,
  onRun,
}: {
  asOf: string
  onRun: () => Promise<SweepWrite>
}) {
  const [pending, startTransition] = useTransition()
  const [refused, setRefused] = useState<{ asOf: string; message: string }>()
  const [found, setFound] = useState<number>()
  const refusal = refused?.asOf === asOf ? refused.message : undefined

  return (
    <>
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setRefused(undefined)
            setFound(undefined)

            const result = await onRun()

            if (result.state === 'refused') {
              setRefused({ asOf, message: result.message })

              return
            }

            setFound(result.findings)
          })
        }
      >
        <SearchIcon />
        整合性チェックを実行
      </Button>
      {(refusal !== undefined || found !== undefined) && (
        <span aria-live="polite" className="mt-2 block basis-full">
          {refusal !== undefined ? (
            <InlineAlert tone="warn">{refusal}</InlineAlert>
          ) : (
            <span className="block text-note leading-relaxed text-mint">
              <Sentences>
                整合性チェックが終わりました。{found} 件見つかっています。
              </Sentences>
            </span>
          )}
        </span>
      )}
    </>
  )
}

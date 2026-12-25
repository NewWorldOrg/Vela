'use client'

import { useState } from 'react'

import {
  SIGNED_OUT_METHOD_KEY,
  SIGNED_OUT_PATH,
  signOut,
  type AuthMethod,
} from '@/repository/auth'
import { Button } from '@/components/ui/button'
import { Sentences } from '@/components/vela/sentences'

export function SignOut({ method }: { method: AuthMethod }) {
  const [pending, setPending] = useState(false)
  const [refused, setRefused] = useState(false)

  return (
    <>
      <Button
        variant="tone"
        size="sm"
        disabled={pending}
        onClick={async () => {
          setPending(true)
          setRefused(false)

          if (!(await signOut())) {
            setPending(false)
            setRefused(true)

            return
          }

          window.location.assign(
            `${SIGNED_OUT_PATH}?${SIGNED_OUT_METHOD_KEY}=${method}`,
          )
        }}
      >
        サインアウト
      </Button>
      <span aria-live="polite">
        {refused && (
          <small className="mt-1 block text-cap text-rec-text">
            <Sentences>
              サインアウトの要求が届きませんでした。もう一度お試しください。
            </Sentences>
          </small>
        )}
      </span>
    </>
  )
}

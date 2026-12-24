'use client'

import {
  createContext,
  type ReactNode,
  use,
  useEffect,
  useState,
  useTransition,
} from 'react'
import type { Route } from 'next'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { SignalWatch } from '@/lib/app-signals'
import { loginHref } from '@/repository/auth'
import type { AppEvent } from '@/repository/events'
import { Banner } from '@/components/vela/banner'
import { Sentences } from '@/components/vela/sentences'

const Refreshing = createContext(false)

export function useRefreshing(): boolean {
  return use(Refreshing)
}

export function RefreshOnSignal({
  events,
  children,
}: {
  events: readonly AppEvent[]
  children?: ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const query = useSearchParams().toString()
  const [refreshing, startTransition] = useTransition()
  const [ended, setEnded] = useState(false)
  const asked = events.join(' ')

  useEffect(() => {
    const watch = new SignalWatch(
      asked.split(' ') as AppEvent[],
      () => startTransition(() => router.refresh()),
      () => setEnded(true),
    )

    watch.listen()

    return () => watch.close()
  }, [asked, router, startTransition])

  return (
    <>
      {ended && (
        <div className="px-3.5 pt-4 min-[701px]:px-5 min-[1061px]:px-[calc(30rem/16)]">
          <SessionEndedBanner
            returnPath={query ? `${pathname}?${query}` : pathname}
          />
        </div>
      )}
      <Refreshing value={refreshing}>{children}</Refreshing>
    </>
  )
}

function SessionEndedBanner({ returnPath }: { returnPath: string }) {
  return (
    <Banner
      tone="danger"
      actions={[
        { label: 'サインインへ', href: loginHref(returnPath) as Route },
      ]}
    >
      <b className="font-bold">
        <Sentences>セッションが切れました。</Sentences>
      </b>
    </Banner>
  )
}

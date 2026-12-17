'use client'

import Form from 'next/form'
import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

import {
  slotNamed,
  nothingToFollow,
  noSlotOnTheServer,
} from '@/lib/phone-bar-slot'
import { SearchIcon } from '@/components/vela/icons'

const BAR_SEARCH = 'bar-search'

const theField = slotNamed(BAR_SEARCH)

export function BarSearch({ words }: { words?: string }) {
  return (
    <Form
      action="/search"
      role="search"
      aria-label="番組を検索"
      className="relative w-[min(calc(300*var(--px)),28vw)] max-[1100px]:hidden"
    >
      <SearchIcon className="pointer-events-none absolute top-1/2 left-4 z-[1] size-4 -translate-y-1/2 text-ink-2" />
      <label className="tap-area block">
        <span className="sr-only">番組を検索</span>
        <input
          key={words}
          type="search"
          name="q"
          defaultValue={words}
          placeholder="番組を検索"
          className="h-10 w-full rounded-full bg-surface pr-4 pl-[calc(42*var(--px))] text-body text-ink outline-none placeholder:text-ink-3 focus-visible:shadow-ring [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
    </Form>
  )
}

export function BarSearchSlot() {
  return <div id={BAR_SEARCH} data-slot="bar-search" className="contents" />
}

export function BarSearchHolding({ words }: { words: string }) {
  const slot = useSyncExternalStore(
    nothingToFollow,
    theField,
    noSlotOnTheServer,
  )

  return slot ? createPortal(<BarSearch words={words} />, slot) : null
}

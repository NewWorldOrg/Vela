'use client'

import { useEffect, useEffectEvent, useState } from 'react'

import {
  SEARCH_PREVIEW_UNREAD,
  type ReadSearchPreview,
  type SearchPreviewRead,
  type SearchWeighed,
} from '@/lib/search-preview'
import { couldNot } from '@/lib/try-again'
import { useRefreshing } from '@/components/vela/refresh-on-signal'

interface Answered {
  asked: string
  turn: number
  answer: SearchPreviewRead
}

interface Signalled {
  refreshing: boolean
  turn: number
}

function useSignalTurn(): number {
  const refreshing = useRefreshing()
  const [signalled, setSignalled] = useState<Signalled>({
    refreshing,
    turn: 0,
  })

  if (signalled.refreshing !== refreshing) {
    setSignalled({
      refreshing,
      turn: refreshing ? signalled.turn + 1 : signalled.turn,
    })
  }

  return signalled.turn
}

export function useSearchPreview(
  asked: string | undefined,
  onRead: ReadSearchPreview,
): SearchWeighed {
  const turn = useSignalTurn()
  const [answered, setAnswered] = useState<Answered | null>(null)
  const read = useEffectEvent(onRead)

  useEffect(() => {
    if (asked === undefined) {
      return
    }

    const abort = new AbortController()

    void read(asked, abort.signal)
      .catch((): SearchPreviewRead => ({
        state: 'unread',
        message: couldNot(SEARCH_PREVIEW_UNREAD),
      }))
      .then((answer) => {
        if (!abort.signal.aborted) {
          setAnswered({ asked, turn, answer })
        }
      })

    return () => abort.abort()
  }, [asked, turn])

  if (asked === undefined) {
    return { state: 'none' }
  }

  if (answered?.asked !== asked) {
    return { state: 'waiting' }
  }

  return { ...answered.answer, again: answered.turn !== turn }
}

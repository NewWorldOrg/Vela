'use client'

import { useEffect, useState } from 'react'

import {
  SEARCH_PREVIEW_UNREAD,
  type ReadSearchPreview,
  type SearchPreviewRead,
  type SearchWeighed,
  type SearchWeighing,
} from '@/lib/search-preview'
import { couldNot } from '@/lib/try-again'

interface Answered {
  weighing: SearchWeighing
  answer: SearchPreviewRead
}

export function useSearchPreview(
  weighing: SearchWeighing | undefined,
  onRead: ReadSearchPreview,
): SearchWeighed {
  const [answered, setAnswered] = useState<Answered | null>(null)

  useEffect(() => {
    if (weighing === undefined) {
      return
    }

    const abort = new AbortController()

    void onRead(weighing.asked, abort.signal)
      .catch((): SearchPreviewRead => ({
        state: 'unread',
        message: couldNot(SEARCH_PREVIEW_UNREAD),
      }))
      .then((answer) => {
        if (!abort.signal.aborted) {
          setAnswered({ weighing, answer })
        }
      })

    return () => abort.abort()
  }, [weighing, onRead])

  if (weighing === undefined) {
    return { state: 'none' }
  }

  if (answered?.weighing.asked !== weighing.asked) {
    return { state: 'waiting' }
  }

  return { ...answered.answer, again: answered.weighing !== weighing }
}

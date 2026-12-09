'use client'

import { useRef, useState } from 'react'

import {
  LOG_LINES_UNREAD,
  lastStoredLineOf,
  logBookOf,
  logsHref,
  oldestLineOf,
  withHeldShown,
  withNewerLines,
  withOlderLines,
  type LogBook,
  type LogFilter,
  type LogFrom,
  type LogPage,
  type LogPageRead,
  type LogReading,
} from '@/lib/logs'
import { signedOut } from '@/lib/signed-out'
import { useReadAgain } from '@/hooks/useReadAgain'

export type ReadLogLines = (
  filter: LogFilter,
  from: LogFrom,
) => Promise<LogPageRead>

interface Kept {
  asked: string
  book: LogBook
  reading: LogReading
  atTop: boolean
}

const IDLE: LogReading = { state: 'idle' }

export const NEWER_EVERY_MS = 10_000

const SIGNED_OUT = signedOut('続きを表示')

function fresh(asked: string, first: LogPage, atTop: boolean): Kept {
  return { asked, book: logBookOf(first), reading: IDLE, atTop }
}

function settled(kept: Kept, read: LogPageRead): Kept {
  switch (read.state) {
    case 'ok':
      return { ...kept, book: withOlderLines(kept.book, read), reading: IDLE }
    case 'unauthenticated':
      return { ...kept, reading: { state: 'failed', message: SIGNED_OUT } }
    default:
      return { ...kept, reading: { state: 'failed', message: read.message } }
  }
}

async function readOrSayUnread(
  read: ReadLogLines,
  filter: LogFilter,
  from: LogFrom,
): Promise<LogPageRead> {
  try {
    return await read(filter, from)
  } catch {
    return { state: 'unread', message: LOG_LINES_UNREAD }
  }
}

export function useLogBook(
  first: LogPage,
  filter: LogFilter,
  read: ReadLogLines,
  newerEveryMs: number = NEWER_EVERY_MS,
): {
  page: LogPage
  waiting: number
  reading: LogReading
  readMore: () => void
  showWaiting: () => void
  changeTop: (atTop: boolean) => void
} {
  const asked = logsHref(filter)
  const [kept, setKept] = useState(() => fresh(asked, first, true))
  const askingForNewer = useRef(false)
  const current = kept.asked === asked ? kept : fresh(asked, first, kept.atTop)

  if (current !== kept) {
    setKept(current)
  }

  const ours = (now: Kept) => now.asked === asked

  const readMore = () => {
    const before = oldestLineOf(current.book)

    if (
      !current.book.more ||
      before === undefined ||
      current.reading.state === 'reading'
    ) {
      return
    }

    setKept((now) =>
      ours(now) ? { ...now, reading: { state: 'reading' } } : now,
    )

    void readOrSayUnread(read, filter, { before }).then((answer) =>
      setKept((now) => (ours(now) ? settled(now, answer) : now)),
    )
  }

  const readNewer = () => {
    if (askingForNewer.current) {
      return
    }

    const after = lastStoredLineOf(current.book)

    askingForNewer.current = true

    void readOrSayUnread(read, filter, after === undefined ? {} : { after })
      .then((answer) => {
        if (answer.state !== 'ok') {
          return
        }

        setKept((now) =>
          ours(now)
            ? { ...now, book: withNewerLines(now.book, answer, now.atTop) }
            : now,
        )
      })
      .finally(() => {
        askingForNewer.current = false
      })
  }

  useReadAgain(undefined, newerEveryMs, readNewer)

  return {
    page: { lines: current.book.lines, more: current.book.more },
    waiting: current.book.held.length,
    reading: current.reading,
    readMore,
    showWaiting: () =>
      setKept((now) =>
        ours(now) ? { ...now, book: withHeldShown(now.book) } : now,
      ),
    changeTop: (atTop) =>
      setKept((now) => {
        if (!ours(now) || now.atTop === atTop) {
          return now
        }

        return {
          ...now,
          atTop,
          book: atTop ? withHeldShown(now.book) : now.book,
        }
      }),
  }
}

import type { Metadata } from 'next'
import { cookies } from 'next/headers'

import {
  ENCODE_JOBS_EVENT,
  QUALITY_EVENT,
  RECORDINGS_EVENT,
} from '@/repository/events'
import { listRecordings, type RecordingsFilter } from '@/repository/recordings'
import { getStorageInTime } from '@/repository/storage'
import { LIBRARY_LAYOUT_COOKIE, libraryViewOf } from '@/lib/library-view'
import { ReadAgain } from '@/components/vela/read-again'
import { RefreshOnSignal } from '@/components/vela/refresh-on-signal'
import { LibraryView } from '@/components/library/library-view'
import {
  throwRecordingAway,
  throwRecordingsAway,
  remakeThumbnailsTogether,
} from '@/app/(app)/library/actions'
import {
  moveRecordings,
  planMoveOf,
} from '@/app/(app)/settings/storage/actions'

export const metadata: Metadata = { title: 'ライブラリ' }

const MOVES = { onPlan: planMoveOf, onMove: moveRecordings }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const filter: RecordingsFilter = {
    q: typeof params.q === 'string' ? params.q : undefined,
    year: typeof params.year === 'string' ? params.year : undefined,
    genre: typeof params.genre === 'string' ? params.genre : undefined,
    state: typeof params.state === 'string' ? params.state : undefined,
    ch: typeof params.ch === 'string' ? params.ch : undefined,
    disk: typeof params.disk === 'string' ? params.disk : undefined,
  }
  const [result, storage, jar] = await Promise.all([
    listRecordings(filter),
    getStorageInTime(),
    cookies(),
  ])

  return (
    <>
      <RefreshOnSignal
        events={[RECORDINGS_EVENT, ENCODE_JOBS_EVENT, QUALITY_EVENT]}
      />
      {storage === undefined && <ReadAgain />}
      <LibraryView
        result={result}
        filter={result.filter}
        view={libraryViewOf(params, jar.get(LIBRARY_LAYOUT_COOKIE)?.value)}
        onDelete={throwRecordingAway}
        onDeleteAll={throwRecordingsAway}
        onRemakeThumbnails={remakeThumbnailsTogether}
        disks={storage?.disks}
        moves={storage?.choosable ? MOVES : undefined}
      />
    </>
  )
}

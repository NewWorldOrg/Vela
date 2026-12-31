import type { Metadata } from 'next'

import { RESERVATIONS_EVENT } from '@/repository/events'
import { listReservations } from '@/repository/reservations'
import { getTuners } from '@/repository/tuners'
import { listWatchedProgrammes } from '@/repository/notifications'
import { RefreshOnSignal } from '@/components/vela/refresh-on-signal'
import { ReservationsView } from '@/components/reservations/reservations-view'
import {
  bringBackReservation,
  dropReservation,
  dropReservations,
  raiseReservationPriority,
  reviseReservationDetails,
  throwReservationAway,
  throwReservationsAway,
} from '@/app/(app)/reservations/actions'
import { unwatchProgramme } from '@/app/(app)/guide/actions'
import { stopTheRecording } from '@/app/(app)/library/actions'

export const metadata: Metadata = { title: '予約' }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const [{ recordings, ...result }, tuners, watches] = await Promise.all([
    listReservations({ show: params.show === 'all' ? 'all' : undefined }),
    getTuners().catch(() => undefined),
    listWatchedProgrammes().catch(() => []),
  ])

  return (
    <>
      <RefreshOnSignal events={[RESERVATIONS_EVENT]} />
      <ReservationsView
        result={result}
        recordings={recordings}
        tuners={tuners?.state === 'ok' ? tuners.result.rows : undefined}
        actions={{
          onCancel: dropReservation,
          onRestore: bringBackReservation,
          onRaise: raiseReservationPriority,
          onRevise: reviseReservationDetails,
          onDiscard: throwReservationAway,
          onStop: stopTheRecording,
        }}
        bulk={{
          onCancelAll: dropReservations,
          onDiscardAll: throwReservationsAway,
        }}
        notices={{ watches, onCancel: unwatchProgramme }}
      />
    </>
  )
}

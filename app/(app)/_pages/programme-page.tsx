import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { PROGRAMS_EVENT, RESERVATIONS_EVENT } from '@/repository/events'
import { getProgram, primaryProgramKeyOf } from '@/repository/programs'
import { listBookings } from '@/repository/reservations'
import { readSingleNotices } from '@/repository/notifications'
import { programmeHrefAlong } from '@/lib/way-back'
import type { WayBack } from '@/lib/way-back'
import { RefreshOnSignal } from '@/components/vela/refresh-on-signal'
import { ProgramDetailView } from '@/components/guide/program-detail-view'
import {
  dropProgrammeReservation,
  reserveProgramme,
  reviseProgrammeReservation,
  unwatchProgramme,
  watchProgramme,
} from '@/app/(app)/guide/actions'
import { stopTheRecordingOf } from '@/app/(app)/library/actions'

export async function programmeMetadata(programKey: string): Promise<Metadata> {
  const detail = await getProgram(programKey)

  return { title: detail ? detail.program.title : 'ページが見つかりません' }
}

export async function ProgrammePage({
  programKey,
  way,
}: {
  programKey: string
  way: WayBack
}) {
  const notices = readSingleNotices()
  const [detail, offer] = await Promise.all([
    getProgram(programKey, new Date(), listBookings(), notices.watches),
    notices.offer,
  ])

  if (!detail) {
    const primary = await primaryProgramKeyOf(programKey)

    if (primary !== undefined) {
      redirect(programmeHrefAlong(way, primary))
    }

    notFound()
  }

  return (
    <>
      <RefreshOnSignal events={[PROGRAMS_EVENT, RESERVATIONS_EVENT]} />
      <ProgramDetailView
        detail={detail}
        way={way}
        onReserve={reserveProgramme}
        onCancel={dropProgrammeReservation}
        onRevise={reviseProgrammeReservation}
        onStop={stopTheRecordingOf}
        noticing={{
          offer,
          onWatch: watchProgramme,
          onUnwatch: unwatchProgramme,
        }}
      />
    </>
  )
}

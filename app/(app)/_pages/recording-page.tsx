import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'

import {
  getLatestEncodeJob,
  getStandingArtefact,
  getEncodeMaking,
} from '@/repository/encode'
import {
  ENCODE_JOBS_EVENT,
  QUALITY_EVENT,
  RECORDINGS_EVENT,
} from '@/repository/events'
import { getRecording, listRecordings } from '@/repository/recordings'
import { seriesNameOf } from '@/lib/library-series'
import { getSegmentModelVersion } from '@/repository/recording-segments'
import { getStorageInTime } from '@/repository/storage'
import { DECODES_COOKIE, decodesOf } from '@/lib/browser-decodes'
import { CAPTION_STYLE_COOKIE, captionStyleOf } from '@/lib/caption-style'
import { FORMAT_COOKIE, formatChoiceOf } from '@/lib/playback-format'
import {
  FOLD_SPELLING,
  RECORDING_SERIES_FOLDED,
  flagOf,
} from '@/lib/stored-flag'
import { isRecordingId } from '@/lib/recordings'
import { getViewingSettings } from '@/repository/data-broadcast-settings'
import {
  decodesCarinaTakes,
  getPlaybackPlan,
  getPlaybackProfiles,
  getUnaskedPlaybackProfile,
} from '@/repository/videos'
import {
  thePlayAsked,
  theHoldAsked,
  theSourceAsked,
} from '@/lib/playback-source'
import type { WayBack } from '@/lib/way-back'
import { ReadAgain } from '@/components/vela/read-again'
import { RefreshOnSignal } from '@/components/vela/refresh-on-signal'
import { RecordingDetailView } from '@/components/recordings/recording-detail-view'
import {
  stopTheRecording,
  throwRecordingAway,
} from '@/app/(app)/library/actions'
import { callOffJob } from '@/app/(app)/settings/encode/actions'
import {
  callOffTheMoveOf,
  moveRecordings,
  planMoveOf,
} from '@/app/(app)/settings/storage/actions'
import {
  askForTheSound,
  askWhichArtefact,
  keepThePosition,
  noteTheSeek,
  noteTheSkip,
  queueEncoding,
  redrawThumbnail,
  takeTicket,
} from '@/app/(app)/recordings/[id]/actions'

const MOVES = { onPlan: planMoveOf, onMove: moveRecordings }

export async function recordingMetadata(id: string): Promise<Metadata> {
  const detail = isRecordingId(id) ? await getRecording(id) : undefined

  return { title: detail ? detail.title : 'ページが見つかりません' }
}

export interface RecordingAsked {
  at?: string | string[]
  paused?: string | string[]
  play?: string | string[]
  source?: string | string[]
}

function secondsIn(asked: string | string[] | undefined) {
  const read = Number(Array.isArray(asked) ? asked[0] : asked)

  return Number.isFinite(read) && read >= 0 ? Math.floor(read) : undefined
}

export async function RecordingPage({
  id,
  asked,
  way,
}: {
  id: string
  asked: RecordingAsked
  way: WayBack
}) {
  const { at, paused, play, source } = asked

  if (!isRecordingId(id)) {
    notFound()
  }

  const jar = await cookies()
  const decodes = decodesOf(jar.get(DECODES_COOKIE)?.value)

  const [
    detail,
    playback,
    unaskedProfile,
    profiles,
    encodeMaking,
    encodeJob,
    artefact,
    modelVersion,
    everyRecording,
    viewing,
    storage,
  ] = await Promise.all([
    getRecording(id),
    decodesCarinaTakes(decodes).then((told) =>
      getPlaybackPlan(id, undefined, theSourceAsked(source), told),
    ),
    getUnaskedPlaybackProfile(),
    getPlaybackProfiles(),
    getEncodeMaking(),
    getLatestEncodeJob(id),
    getStandingArtefact(id).catch((error: unknown) => {
      console.warn('[recording] the standing artefact was not read', id, error)

      return undefined
    }),
    getSegmentModelVersion(id),
    listRecordings({}).catch((error: unknown) => {
      console.warn('[recording] the series was not read', id, error)

      return undefined
    }),
    getViewingSettings(),
    getStorageInTime(),
  ])

  if (!detail) {
    notFound()
  }

  const series = seriesNameOf(detail.title)
  const episodes = (everyRecording?.items ?? [])
    .filter((one) => one.id !== id && seriesNameOf(one.title) === series)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))

  return (
    <>
      <RefreshOnSignal
        events={[RECORDINGS_EVENT, ENCODE_JOBS_EVENT, QUALITY_EVENT]}
      />
      {storage === undefined && <ReadAgain />}
      <RecordingDetailView
        detail={detail}
        way={way}
        playback={playback}
        unaskedProfile={unaskedProfile}
        profiles={profiles}
        formatChoice={formatChoiceOf(jar.get(FORMAT_COOKIE)?.value)}
        startAt={secondsIn(at)}
        startsHeld={theHoldAsked(paused)}
        startsPlaying={thePlayAsked(play)}
        viewingSettings={viewing}
        captionStyle={captionStyleOf(jar.get(CAPTION_STYLE_COOKIE)?.value)}
        withLogs
        onRemakeThumbnail={redrawThumbnail}
        onStop={stopTheRecording}
        onDelete={throwRecordingAway}
        onTakeTicket={takeTicket}
        onAskForTheSound={askForTheSound}
        onKeepPosition={keepThePosition}
        artefact={artefact}
        onAskWhichArtefact={askWhichArtefact}
        onQueueEncode={queueEncoding}
        encodeMaking={encodeMaking}
        encodeJob={encodeJob}
        onCallOffEncode={callOffJob}
        modelVersion={
          modelVersion.state === 'ok' ? modelVersion.value : undefined
        }
        onNoteSkip={noteTheSkip}
        onNoteSeek={noteTheSeek}
        disks={storage?.disks}
        moves={storage?.choosable ? MOVES : undefined}
        onCallOffMove={callOffTheMoveOf}
        episodes={episodes}
        seriesFolded={flagOf(
          jar.get(RECORDING_SERIES_FOLDED)?.value,
          FOLD_SPELLING,
        )}
      />
    </>
  )
}

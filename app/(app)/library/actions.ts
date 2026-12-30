'use server'

import { revalidatePath } from 'next/cache'

import type {
  RecordingBatch,
  RecordingDiscarded,
  RecordingStopped,
  ThumbnailRemakes,
} from '@/repository/recordings'
import {
  discardRecording,
  discardRecordings,
  remakeThumbnails,
  stopRecording,
  stopRecordingOf,
} from '@/repository/recordings'

const LIBRARY = '/library'

export async function throwRecordingAway(
  id: string,
): Promise<RecordingDiscarded> {
  const result = await discardRecording(id)

  if (result.state === 'ok') {
    revalidatePath(LIBRARY)
    revalidatePath(`/recordings/${id}`)
  }

  return result
}

export async function stopTheRecording(id: string): Promise<RecordingStopped> {
  const result = await stopRecording(id)

  showItStopped()
  revalidatePath(`/recordings/${id}`)

  return result
}

export async function stopTheRecordingOf(
  reservationId: string,
): Promise<RecordingStopped> {
  const result = await stopRecordingOf(reservationId)

  showItStopped()

  return result
}

function showItStopped(): void {
  for (const path of [LIBRARY, '/reservations', '/guide', '/search']) {
    revalidatePath(path)
  }
}

export async function throwRecordingsAway(
  ids: string[],
): Promise<RecordingBatch> {
  const result = await discardRecordings(ids)

  revalidatePath(LIBRARY)

  for (const id of ids.slice(0, result.done)) {
    revalidatePath(`/recordings/${id}`)
  }

  return result
}

export async function remakeThumbnailsTogether(
  ids: string[],
): Promise<ThumbnailRemakes> {
  const result = await remakeThumbnails(ids)

  revalidatePath(LIBRARY)

  if (result.state === 'ok') {
    for (const one of result.items) {
      if (one.reason === undefined) {
        revalidatePath(`/recordings/${one.id}`)
      }
    }
  }

  return result
}

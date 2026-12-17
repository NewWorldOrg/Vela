import type { Recording } from '@/repository/recordings'
import type { Reservation } from '@/repository/reservations'

export function recordingSpanOf(
  recording: Recording,
  reservation?: Reservation,
): { startAt: string; endAt: string } | undefined {
  if (reservation?.span) {
    return reservation.span
  }

  if (recording.outcome === 'recording' && recording.expectedEndAt) {
    return { startAt: recording.startedAt, endAt: recording.expectedEndAt }
  }

  const seconds = recording.lengthSec ?? recording.expectedLengthSec

  if (seconds === undefined) {
    return undefined
  }

  return {
    startAt: recording.startedAt,
    endAt: new Date(
      new Date(recording.startedAt).getTime() + seconds * 1000,
    ).toISOString(),
  }
}

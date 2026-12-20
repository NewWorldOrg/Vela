import { shapeFor, wordFor } from '@/lib/not-yet-in-this-build'
import type {
  EncodeFallingBehind,
  EncodeJob,
  EncodeQuality,
} from '@/repository/encode'
import {
  ENCODE_JOB_STATUSES,
  FAILURE_LABEL,
  NOT_ASKED_FOR_LABEL,
  QUALITY_REASON_SAYING,
  FALLING_BEHIND_SAYING,
  SLOWER_THAN_REAL_TIME_SAYING,
  backlogSaying,
  STALLED_LABEL,
  STANDING_LABEL,
  STATUS_LABEL,
  type EncodeJobStatus,
  type EncodeQualityReason,
  type EncodeQualityState,
  type EncodeStanding,
} from '@/repository/encode-terms'

type Asked = string | string[] | undefined

export const WAITING_FOR_A_VIEWER_LABEL = '視聴者待ち'

export interface EncodeRowWords {
  main: string
  sub?: string
  cancels: boolean
}

export function standingWordOf(
  standing: EncodeStanding,
  whenRecorded: boolean,
): string {
  return standing === 'notEncoded' && !whenRecorded
    ? NOT_ASKED_FOR_LABEL
    : wordFor(STANDING_LABEL, standing)
}

export function encodeRowOf(
  job:
    | Pick<EncodeJob, 'status' | 'failure' | 'stalled' | 'waitingForAViewer'>
    | undefined,
  standing: EncodeStanding,
  whenRecorded: boolean,
): EncodeRowWords {
  const folded: EncodeRowWords = {
    main: standingWordOf(standing, whenRecorded),
    cancels: false,
  }

  if (!job) {
    return folded
  }

  if (job.status === 'cancelled') {
    return standing === 'notEncoded'
      ? { main: STATUS_LABEL.cancelled, cancels: false }
      : folded
  }

  if (job.status !== standing) {
    return folded
  }

  const told: EncodeRowWords = {
    main: wordFor(STATUS_LABEL, job.status),
    cancels: callsOff(job.status),
  }

  if (job.failure) {
    return { ...told, sub: wordFor(FAILURE_LABEL, job.failure.failure) }
  }

  if (job.waitingForAViewer) {
    return { ...told, sub: WAITING_FOR_A_VIEWER_LABEL }
  }

  if (job.stalled) {
    return { ...told, sub: STALLED_LABEL }
  }

  return told
}

function onlyOne(asked: Asked): string | undefined {
  return Array.isArray(asked) ? asked[0] : asked
}

export function jobStatusIn(asked: Asked): EncodeJobStatus | undefined {
  const raw = onlyOne(asked)

  return (ENCODE_JOB_STATUSES as string[]).includes(raw ?? '')
    ? (raw as EncodeJobStatus)
    : undefined
}

export function pageIn(asked: Asked): number {
  const raw = onlyOne(asked)

  return raw !== undefined && /^[1-9]\d*$/.test(raw) ? Number(raw) : 1
}

export function headwayPercent(
  portion: number | string | null | undefined,
): number | undefined {
  if (portion === null || portion === undefined) {
    return undefined
  }

  return Math.round(Number(portion) * 100)
}

export function secondsBetween(fromIso: string, to: Date): number {
  return Math.max(
    0,
    Math.floor((to.getTime() - new Date(fromIso).getTime()) / 1000),
  )
}

export function rerunSaying(queued: number, left: number): string {
  if (left === 0) {
    return `${queued} 件を再実行しました。`
  }

  if (queued === 0) {
    return `${left} 件を再実行できませんでした。`
  }

  return `${queued} 件を再実行、${left} 件は再実行できませんでした。`
}

export function callsOff(status: EncodeJobStatus): boolean {
  return status === 'queued' || status === 'running'
}

export function asksBeforeCallingOff(status: EncodeJobStatus): boolean {
  return status === 'running'
}

export function isBeingMeasured(
  quality: Pick<EncodeQuality, 'state' | 'reason'>,
): boolean {
  return (
    quality.state === 'measuring' ||
    (quality.state === 'waiting' && quality.reason === undefined)
  )
}

function plainSaying(state: EncodeQualityState): string {
  if (state === 'failed') {
    return '画質を測定できませんでした。'
  }

  return state === 'waiting'
    ? '画質を測定できません。'
    : '画質の測定で問題がありました。'
}

export function qualityReasonSaying(
  state: EncodeQualityState,
  reason: EncodeQualityReason | undefined,
): string | undefined {
  if (reason === undefined) {
    return undefined
  }

  return shapeFor(QUALITY_REASON_SAYING, reason, plainSaying(state))
}

export function fallingBehindSaying(
  behind: EncodeFallingBehind | undefined,
): string | undefined {
  if (behind === undefined) {
    return undefined
  }

  if (behind.reason === 'slowerThanRealTime') {
    return SLOWER_THAN_REAL_TIME_SAYING
  }

  if (behind.reason === 'backlog' && behind.backlogHours !== undefined) {
    return backlogSaying(Math.round(behind.backlogHours))
  }

  return FALLING_BEHIND_SAYING
}

import type { RecordingOutcome } from '@/repository/recordings'
import type { ReservationStanding } from '@/repository/reservations'
import {
  NOT_YET_IN_THIS_BUILD,
  NOT_YET_IN_THIS_BUILD_SAYING,
} from '@/lib/not-yet-in-this-build'

export interface StateTerm {
  label: string
  explanation: string
}

export const NOT_YET_IN_THIS_BUILD_TERM: StateTerm = {
  label: NOT_YET_IN_THIS_BUILD,
  explanation: NOT_YET_IN_THIS_BUILD_SAYING,
}

const FILLED_THE_WINDOW = '録画するはずだった時間を満たして録画が終わった状態。'
const CUT_SHORT =
  '録画は始まったが、録画するはずだった時間を満たさずに終わった状態。'
const NOTHING_KEPT = '録画が残らなかった状態。'
const IN_PROGRESS = '録画が進行中の状態。結果は録画の完了時に確定します。'
const NOTHING_STARTED = '開始時刻を過ぎても録画が始まらなかった予約。'

export const RECORDING_IN_PROGRESS_TERM: StateTerm = {
  label: '録画中',
  explanation: IN_PROGRESS,
}

export const RESERVATION_STANDING_TERMS: Record<
  ReservationStanding,
  StateTerm
> = {
  scheduled: {
    label: '確保済み',
    explanation:
      'チューナー確保済み。開始時刻に使うチューナーが、この予約のために確保されている状態。',
  },
  conflict: {
    label: '競合',
    explanation:
      '開始時点でチューナーに空きがなく、この予約は録画されない状態。',
  },
  recording: RECORDING_IN_PROGRESS_TERM,
  cancelled: {
    label: '取消済み',
    explanation:
      '取り消された予約。記録は残り、同じ番組の予約は一覧から復元できます。',
  },
  missed: { label: '録り逃し', explanation: NOTHING_STARTED },
  complete: { label: '完了', explanation: FILLED_THE_WINDOW },
  truncated: { label: '尻切れ', explanation: CUT_SHORT },
  failed: { label: '失敗', explanation: NOTHING_KEPT },
}

export const RECORDING_OUTCOME_TERMS: Record<RecordingOutcome, StateTerm> = {
  recording: RECORDING_IN_PROGRESS_TERM,
  complete: { label: '完全', explanation: FILLED_THE_WINDOW },
  truncated: { label: '尻切れ', explanation: CUT_SHORT },
  failed: { label: '失敗', explanation: NOTHING_KEPT },
}

export const SCRAMBLING_UNRESOLVED = 'スクランブル解除失敗'

export const LEFT_SCRAMBLED_IN_FULL = 'スクランブル残存'

export const LEFT_SCRAMBLED_TERM: StateTerm = {
  label: '未解除',
  explanation: `${LEFT_SCRAMBLED_IN_FULL}。録画にスクランブルが解除されないまま残っている状態。`,
}

export const END_UNDECIDED_TERM: StateTerm = {
  label: '終了未定',
  explanation: '番組の終了時刻が放送側で確定していない状態。',
}

export const RESERVATION_RECEPTION_TERM: StateTerm = {
  label: '受信不可',
  explanation: 'このサービスに選局先がないため、録画できない状態。',
}

export const RESERVATION_EPG_DIVERGED_TERM: StateTerm = {
  label: '番組変更',
  explanation: '予約したあとに番組表が変わり、予約の内容とずれている状態。',
}

export const RESERVATION_EPG_MISSING_TERM: StateTerm = {
  label: '番組消失',
  explanation:
    '予約した番組が番組表からなくなった状態。番組表に戻れば予約も戻ります。',
}

export const RESERVATION_SAME_BROADCAST_TERM: StateTerm = {
  label: '重複取消',
  explanation:
    '同じ放送の予約が別にあるため取り消された予約。記録は残り、一覧から復元できます。',
}

export const RESERVATION_RECORDING_REMOVED_TERM: StateTerm = {
  label: '削除済み',
  explanation:
    '録画削除済み。この予約からできた録画が、あとから削除された状態。',
}

export const SERVICE_NO_TUNER_TERM: StateTerm = {
  label: '受信不可',
  explanation: 'この種別を受信できる有効なチューナーがない状態。',
}

export const CANDIDATE_UNLOCKED_TERM: StateTerm = {
  label: '受信不可',
  explanation: 'この候補チャンネルで同調できなかった状態。',
}

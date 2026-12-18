import type {
  EncodeProfileDefaults,
  EncodeSubject,
} from '@/repository/encode-terms'
import type { EncodeSettings } from '@/lib/encode-settings'
import type {
  EncodeAutoRun,
  EncodeChoices,
  EncodeDestination,
  EncodeJob,
  EncodeJobsPage,
  EncodeProfile,
  EncodeRerunRow,
  EncodeScreen,
  EncodeSpells,
} from '@/repository/encode'

export const VIEWING_PROFILE: EncodeProfile = {
  id: 'pf-1',
  label: '録画再生用',
  codec: 'h264',
  resolution: 'asSource',
  deinterlace: 'everyFrame',
  rateFactor: 22,
  quantiser: 24,
  definedAt: '2026/08/09 14:30',
  retired: false,
}

export const PROFILE_DEFAULTS_WHERE_H265_IS_WRITTEN: EncodeProfileDefaults = {
  codec: 'h265',
  resolution: 'asSource',
  deinterlace: 'everyField',
  rateFactor: 20,
  quantiser: 26,
}

export const ARCHIVE_PROFILE: EncodeProfile = {
  ...VIEWING_PROFILE,
  id: 'pf-2',
  label: '保管用',
  codec: 'h265',
  rateFactor: 20,
  quantiser: 22,
  definedAt: '2026/08/09 14:33',
  retired: true,
}

export const SHELF_DESTINATION: EncodeDestination = {
  id: 'ds-1',
  label: '棚',
  outputRoot: 'encodes',
  defaultProfileId: VIEWING_PROFILE.id,
  defaultProfileLabel: VIEWING_PROFILE.label,
  definedAt: '2026/08/09 14:31',
  retired: false,
}

export const OLD_SHELF_DESTINATION: EncodeDestination = {
  ...SHELF_DESTINATION,
  id: 'ds-2',
  label: '旧棚',
  defaultProfileId: ARCHIVE_PROFILE.id,
  defaultProfileLabel: ARCHIVE_PROFILE.label,
  definedAt: '2026/08/09 14:34',
  retired: true,
}

export const ENCODE_CHOICES: EncodeChoices = {
  profiles: [{ id: VIEWING_PROFILE.id, label: VIEWING_PROFILE.label }],
  destinations: [
    {
      id: SHELF_DESTINATION.id,
      label: SHELF_DESTINATION.label,
      defaultProfileId: VIEWING_PROFILE.id,
    },
  ],
}

export const NO_ENCODE_CHOICES: EncodeChoices = {
  profiles: [],
  destinations: [],
}

export const MANY_ENCODE_CHOICES: EncodeChoices = {
  profiles: [
    { id: 'pf-1', label: '録画再生用' },
    { id: 'pf-2', label: '保管用' },
  ],
  destinations: [
    { id: 'ds-1', label: '棚', defaultProfileId: 'pf-1' },
    { id: 'ds-2', label: '外付け', defaultProfileId: 'pf-2' },
  ],
}

const ROW = {
  profileLabel: VIEWING_PROFILE.label,
  destinationLabel: SHELF_DESTINATION.label,
  made: { codec: 'h264' },
  outputRoot: 'encodes',
  attempt: 1,
  stalled: false,
  waitingForAViewer: false,
  cancellable: false,
} as const

export const QUEUED_JOB: EncodeJob = {
  ...ROW,
  id: 'job-q',
  recordingId: '1210',
  title: '海辺の駅から',
  recordedAt: '08/10(日) 21:00',
  status: 'queued',
  queuedAt: '2026/08/10 22:31',
  cancellable: true,
}

export const WAITING_FOR_A_VIEWER_JOB: EncodeJob = {
  ...QUEUED_JOB,
  id: 'job-w',
  waitingForAViewer: true,
}

export const RUNNING_JOB: EncodeJob = {
  ...ROW,
  id: 'job-r',
  recordingId: '1274',
  title: '週末キッチンの手帖',
  recordedAt: '08/09(土) 23:00',
  status: 'running',
  queuedAt: '2026/08/09 23:31',
  startedAt: '2026/08/09 23:31',
  elapsedSeconds: 461,
  headway: { percent: 42, leftSeconds: 623, at: '23:38:41' },
  route: { asked: 'software', ran: 'software' },
  made: { codec: 'h264', encoder: 'software' },
  cancellable: true,
}

export const STALLED_JOB: EncodeJob = {
  ...RUNNING_JOB,
  id: 'job-s',
  headway: { percent: 42, leftSeconds: 623, at: '23:26:07' },
  quietForSeconds: 754,
  stalled: true,
  route: { asked: 'vaapi', ran: 'software', swerved: 'theCardIsOutOfReach' },
}

export const COMPLETED_JOB: EncodeJob = {
  ...ROW,
  id: 'job-c',
  recordingId: '1199',
  title: 'コメット急行 #103',
  recordedAt: '08/08(金) 19:00',
  status: 'completed',
  queuedAt: '2026/08/08 20:01',
  startedAt: '2026/08/08 20:01',
  endedAt: '2026/08/08 20:19',
  headway: { percent: 100, leftSeconds: 0, at: '20:19:44' },
  route: { asked: 'nvenc', ran: 'nvenc' },
  made: { codec: 'h265', encoder: 'nvenc' },
  artefactName: '1199.pf-1.mp4',
}

export const REPLACED_JOB: EncodeJob = {
  ...COMPLETED_JOB,
  id: 'job-o',
  route: { asked: 'software', ran: 'software' },
  made: { codec: 'h264', encoder: 'software' },
  queuedAt: '2026/08/08 19:31',
  startedAt: '2026/08/08 19:31',
  endedAt: '2026/08/08 19:52',
  headway: { percent: 100, leftSeconds: 0, at: '19:52:10' },
  artefactName: '1199.pf-2.mp4',
  replacedAt: '08/08(土) 20:19',
}

export const REMAKING_JOB: EncodeJob = {
  ...RUNNING_JOB,
  id: 'job-a',
  headway: { percent: 18, leftSeconds: 1104, at: '23:52:16' },
  remade: 'largerThanTheSource',
}

export const REMADE_JOB: EncodeJob = {
  ...COMPLETED_JOB,
  id: 'job-m',
  remade: 'largerThanTheSource',
}

export const STILL_LARGER_JOB: EncodeJob = {
  ...COMPLETED_JOB,
  id: 'job-l',
  remade: 'stillLargerThanTheSource',
}

export const FAILED_JOB: EncodeJob = {
  ...ROW,
  id: 'job-f',
  recordingId: '1180',
  title: '金曜シネマ「星の渡り鳥」',
  recordedAt: '08/07(木) 21:00',
  status: 'failed',
  attempt: 2,
  queuedAt: '2026/08/07 23:01',
  startedAt: '2026/08/07 23:12',
  endedAt: '2026/08/07 23:13',
  headway: { percent: 3, leftSeconds: 6120, at: '23:13:02' },
  route: { asked: 'software', ran: 'software' },
  made: { codec: 'h264', encoder: 'software' },
  failure: {
    failure: 'ffmpegExitedNonZero',
    noticedAt: '2026/08/07 23:13',
  },
}

export const FAILED_FOR_ROOM_JOB: EncodeJob = {
  ...FAILED_JOB,
  id: 'job-f2',
  recordingId: '1182',
  title: '夜更けのラジオ劇場',
  recordedAt: '08/08(金) 01:00',
  attempt: 1,
  queuedAt: '2026/08/08 02:31',
  startedAt: '2026/08/08 02:40',
  endedAt: '2026/08/08 02:55',
  headway: { percent: 61, leftSeconds: 900, at: '02:55:10' },
  failure: {
    failure: 'notEnoughRoom',
    noticedAt: '2026/08/08 02:55',
  },
}

export const FAILED_WITHOUT_A_SOURCE_JOB: EncodeJob = {
  ...FAILED_JOB,
  id: 'job-f3',
  recordingId: '1184',
  title: '朝の料理手帖',
  recordedAt: '08/08(金) 08:00',
  attempt: 1,
  queuedAt: '2026/08/08 09:01',
  startedAt: '2026/08/08 09:02',
  endedAt: '2026/08/08 09:02',
  headway: undefined,
  failure: {
    failure: 'sourceMissing',
    noticedAt: '2026/08/08 09:02',
  },
}

export const GIVEN_UP_AS_INTERRUPTED_JOB: EncodeJob = {
  ...FAILED_JOB,
  id: 'job-f4',
  recordingId: '1186',
  title: '週末の天体ノート',
  recordedAt: '08/08(金) 22:00',
  attempt: 3,
  queuedAt: '2026/08/08 23:01',
  startedAt: '2026/08/08 23:20',
  endedAt: '2026/08/08 23:31',
  headway: { percent: 42, leftSeconds: 1500, at: '23:31:05' },
  failure: {
    failure: 'interrupted',
    noticedAt: '2026/08/08 23:31',
  },
}

export const FAILED_JOBS: EncodeJob[] = [
  FAILED_JOB,
  FAILED_FOR_ROOM_JOB,
  FAILED_WITHOUT_A_SOURCE_JOB,
  GIVEN_UP_AS_INTERRUPTED_JOB,
]

export const RERUN_ONE_OF_THREE: EncodeRerunRow[] = [
  { id: FAILED_JOB.id, outcome: 'queued' },
  {
    id: FAILED_FOR_ROOM_JOB.id,
    outcome: 'noSuchJob',
    reason: 'このジョブは残っていないため、再実行できませんでした。',
  },
  {
    id: FAILED_WITHOUT_A_SOURCE_JOB.id,
    outcome: 'refused',
    reason: 'この録画は残っていないため、再実行できませんでした。',
  },
]

export function rerunAll(jobs: EncodeJob[]): EncodeRerunRow[] {
  return jobs.map((job) => ({ id: job.id, outcome: 'queued' }))
}

export const CANCELLED_JOB: EncodeJob = {
  ...ROW,
  id: 'job-x',
  recordingId: '1175',
  title: undefined,
  recordedAt: undefined,
  status: 'cancelled',
  queuedAt: '2026/08/07 20:00',
  endedAt: '2026/08/07 20:00',
}

const EVERY_JOB = [
  QUEUED_JOB,
  RUNNING_JOB,
  COMPLETED_JOB,
  FAILED_JOB,
  CANCELLED_JOB,
]

export function jobsPage(
  items: EncodeJob[],
  over: Partial<EncodeJobsPage> = {},
): EncodeJobsPage {
  return {
    items,
    total: items.length,
    page: 1,
    lastPage: 1,
    perPage: 20,
    ...over,
  }
}

export const SPELLS_AVERAGED: EncodeSpells = {
  jobs: 5,
  fewestToAverage: 3,
  averageSeconds: 1523,
  from: '2026/08/07 23:13',
  to: '2026/08/10 22:49',
}

export const SPELLS_TOO_FEW: EncodeSpells = {
  jobs: 2,
  fewestToAverage: 3,
  from: '2026/08/09 20:19',
  to: '2026/08/10 22:49',
}

export const SPELLS_NONE: EncodeSpells = {
  jobs: 0,
  fewestToAverage: 3,
}

export const AUTO_RUN_AS_DEPLOYED: EncodeAutoRun = {
  automatically: true,
  mostCores: 2,
  coresThisMachineHas: 6,
  subject: ['complete', 'truncated'],
  stored: false,
  whereArtefactsGo: 'settled',
}

export const AUTO_RUN_ON_A_LATER_BUILD: EncodeAutoRun = {
  ...AUTO_RUN_AS_DEPLOYED,
  subject: [
    'complete',
    'anOutcomeThisBuildHasNeverSeen' as unknown as EncodeSubject,
  ],
}

export const AUTO_RUN_WITH_NOTHING_NAMED: EncodeAutoRun = {
  ...AUTO_RUN_AS_DEPLOYED,
  subject: [],
}

export const AUTO_RUN_SETTLED: EncodeAutoRun = {
  ...AUTO_RUN_AS_DEPLOYED,
  automatically: false,
  mostCores: 4,
  stored: true,
  updatedAt: '2026/08/10 22:52',
}

export const ENCODE_SETTINGS: EncodeSettings = {
  codec: 'h265',
  encoder: 'auto',
  encoderInUse: 'nvenc',
  resolution: 'asSource',
  deinterlace: 'everyField',
  outputRoot: 'encodes',
  offered: {
    codecs: ['h264', 'h265'],
    encoders: ['software', 'nvenc'],
    outputRoots: ['encodes'],
  },
  quality: { rateFactor: 20, quantiser: 24, measuredAt: '2026/08/10 03:12' },
}

export const ENCODE_SETTINGS_WITHOUT_A_CARD: EncodeSettings = {
  ...ENCODE_SETTINGS,
  codec: 'h264',
  encoderInUse: 'software',
  offered: {
    codecs: ['h264'],
    encoders: ['software'],
    outputRoots: ['encodes'],
  },
}

export const ENCODE_SETTINGS_WITH_TWO_ROOTS: EncodeSettings = {
  ...ENCODE_SETTINGS,
  offered: { ...ENCODE_SETTINGS.offered, outputRoots: ['encodes', 'archive'] },
}

export const ENCODE_SETTINGS_NOT_YET_MEASURED: EncodeSettings = {
  ...ENCODE_SETTINGS,
  quality: { rateFactor: 20, quantiser: 26 },
}

export const ENCODE_SETTINGS_WITH_THE_ENCODER_NAMED: EncodeSettings = {
  ...ENCODE_SETTINGS,
  encoder: 'software',
  encoderInUse: 'software',
  codec: 'h264',
}

export const ENCODE_SCREEN: EncodeScreen = {
  profiles: [VIEWING_PROFILE],
  profileDefaults: PROFILE_DEFAULTS_WHERE_H265_IS_WRITTEN,
  destinations: [SHELF_DESTINATION],
  roots: ['encodes'],
  jobs: jobsPage(EVERY_JOB),
  running: RUNNING_JOB,
  waiting: 1,
  failed: 1,
  spells: SPELLS_AVERAGED,
  autoRun: AUTO_RUN_AS_DEPLOYED,
}

export const EMPTY_ENCODE_SCREEN: EncodeScreen = {
  profiles: [],
  profileDefaults: PROFILE_DEFAULTS_WHERE_H265_IS_WRITTEN,
  destinations: [],
  roots: ['encodes'],
  jobs: jobsPage([]),
  running: null,
  waiting: 0,
  failed: 0,
  spells: SPELLS_NONE,
  autoRun: AUTO_RUN_AS_DEPLOYED,
}

export function screenWith(
  job: EncodeJob,
  over: Partial<EncodeScreen> = {},
): EncodeScreen {
  return {
    ...ENCODE_SCREEN,
    jobs: jobsPage([job]),
    running: job.status === 'running' ? job : null,
    waiting: job.status === 'queued' ? 1 : 0,
    failed: job.status === 'failed' ? 1 : 0,
    ...over,
  }
}

export const FAILED_JOBS_SCREEN: EncodeScreen = {
  ...ENCODE_SCREEN,
  running: null,
  waiting: 0,
  failed: FAILED_JOBS.length,
  jobs: jobsPage(FAILED_JOBS, { status: 'failed' }),
}

export const MORE_JOBS_THAN_FIT: EncodeScreen = {
  ...ENCODE_SCREEN,
  running: null,
  waiting: 0,
  failed: 0,
  jobs: jobsPage(
    Array.from({ length: 24 }, (_, index) => ({
      ...COMPLETED_JOB,
      id: `job-c-${index + 1}`,
      queuedAt: `2026/08/${String(1 + (index % 28)).padStart(2, '0')} 20:01`,
    })),
    { total: 64, lastPage: 3, page: 2 },
  ),
}

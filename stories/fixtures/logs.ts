import type { LogLine, LogRecording } from '@/lib/logs'

export const EVENING_NEWS: LogRecording = {
  id: '00000000000000000000000000000a01',
  label: '夜のニュース',
}

export const WEEKEND_DRAMA: LogRecording = {
  id: '00000000000000000000000000000a02',
  label: '週末ドラマ 第5話',
}

export const FAILED_LINE: LogLine = {
  id: 81230,
  at: '2026-12-04T10:14:59.402Z',
  source: 'api',
  level: 'error',
  category: 'Example.Recordings.StreamSupervisor',
  message:
    'Recording 3a7d... has lost its stream and 3 attempts to open it again were refused; the recording stays interrupted and is judged when it ends.',
  exception: [
    'Example.Driver.SessionRefused: the session was refused (no-signal)',
    '   at Example.Driver.DriverClient.StartSessionAsync(StartSessionRequest request, CancellationToken ct)',
    '   at Example.Recordings.StreamSupervisor.ReopenAsync(Recording recording, CancellationToken ct)',
  ].join('\n'),
  subjects: [
    {
      kind: 'recording',
      id: WEEKEND_DRAMA.id,
      label: WEEKEND_DRAMA.label,
      recordingId: null,
    },
  ],
}

export const LONG_NAMED: LogRecording = {
  id: '00000000000000000000000000000a03',
  label:
    '各駅停車で行く架空の旅スペシャル 北の岬から南の港まで途中下車しながら進む三時間の記録【完全版】',
}

export const LONG_NAMED_LINES: LogLine[] = [
  {
    ...FAILED_LINE,
    id: 81310,
    message: `Recording ${LONG_NAMED.id} has lost its stream and 3 attempts to open it again were refused.`,
    subjects: [
      {
        kind: 'recording',
        id: LONG_NAMED.id,
        label: LONG_NAMED.label,
        recordingId: null,
      },
    ],
  },
  {
    id: 81309,
    at: '2026-12-04T10:14:12.118Z',
    source: 'api',
    level: 'information',
    category: 'Example.Encodings.EncodeDispatch',
    message: `The encode job 00000000-0000-0000-0000-000000000b03 of recording ${LONG_NAMED.id} starts attempt 1.`,
    exception: null,
    subjects: [
      {
        kind: 'encodeJob',
        id: '00000000-0000-0000-0000-000000000b03',
        label: LONG_NAMED.label,
        recordingId: LONG_NAMED.id,
      },
    ],
  },
]

export const LOG_LINES: LogLine[] = [
  {
    id: 81234,
    at: '2026-12-04T10:24:05.118Z',
    source: 'driver',
    level: 'information',
    category: 'Example.Driver.Sessions',
    message:
      'Session 7 on adapter5 was tuned again to the next channel without closing the tuner.',
    exception: null,
    subjects: [],
  },
  {
    id: 81233,
    at: '2026-12-04T10:24:04.020Z',
    source: 'api',
    level: 'information',
    category: 'Example.Live.Sessions',
    message:
      'A live session on channel 27 showed its first picture. Milliseconds into the session: tuner secured 600, channel locked 800, first picture 1000.',
    exception: null,
    subjects: [],
  },
  {
    id: 81232,
    at: '2026-12-04T10:20:31.402Z',
    source: 'driver',
    level: 'warning',
    category: 'Example.Driver.Descrambling',
    message: 'The card answered an ECM after 412 ms; the key in use is kept.',
    exception: null,
    subjects: [],
  },
  {
    id: 81231,
    at: '2026-12-04T10:15:01.774Z',
    source: 'api',
    level: 'information',
    category: 'Example.Encoding.Runner',
    message:
      'Recording 5b1f... starts encode attempt 1 on the nvenc over 8 core(s).',
    exception: null,
    subjects: [
      {
        kind: 'encodeJob',
        id: 'job-evening-news-1',
        label: EVENING_NEWS.label,
        recordingId: EVENING_NEWS.id,
      },
    ],
  },
  FAILED_LINE,
  {
    id: 81229,
    at: '2026-12-04T10:02:11.009Z',
    source: 'api',
    level: 'warning',
    category: 'Example.Reservations.Starter',
    message:
      'A reservation that was due did not start: tuner (no terrestrial tuner is free).',
    exception: null,
    subjects: [
      {
        kind: 'reservation',
        id: 'res-travel',
        label: '旅の番組',
        recordingId: null,
      },
    ],
  },
  {
    id: 81228,
    at: '2026-12-04T09:59:40.551Z',
    source: 'driver',
    level: 'information',
    category: 'Example.Driver.Tuners',
    message: 'Opened adapter6 frontend0 for terrestrial.',
    exception: null,
    subjects: [],
  },
  {
    id: 81227,
    at: '2026-12-04T09:58:12.300Z',
    source: 'api',
    level: 'critical',
    category: 'Example.Storage.Space',
    message:
      'The recording folder has 0.4 GB left, under the 2 GB it needs to start.',
    exception: null,
    subjects: [
      {
        kind: 'recording',
        id: '00000000000000000000000000000a03',
        label: null,
        recordingId: null,
      },
    ],
  },
]

export const LONG_LOG: LogLine[] = Array.from({ length: 50 }, (_, nth) => {
  const line = LOG_LINES[nth % LOG_LINES.length]

  return {
    ...line,
    id: 90000 - nth,
    at: new Date(
      Date.parse('2026-12-04T10:30:00.000Z') - nth * 47_000,
    ).toISOString(),
  }
})

import type { LogLine, LogRecording } from '@/lib/logs'

export const EVENING_NEWS: LogRecording = {
  id: 'rec-evening-news',
  label: '夜のニュース',
}

export const WEEKEND_DRAMA: LogRecording = {
  id: 'rec-weekend-drama-5',
  label: '週末ドラマ 第5話',
}

export const FAILED_LINE: LogLine = {
  id: 81230,
  at: '2026-12-04T10:14:59.402Z',
  source: 'Api',
  level: 'Error',
  category: 'Example.Recordings.StreamSupervisor',
  message:
    'Recording 3a7d... has lost its stream and 3 attempts to open it again were refused; the recording stays interrupted and is judged when it ends.',
  exception: [
    'Example.Driver.SessionRefused: the session was refused (no-signal)',
    '   at Example.Driver.DriverClient.StartSessionAsync(StartSessionRequest request, CancellationToken ct)',
    '   at Example.Recordings.StreamSupervisor.ReopenAsync(Recording recording, CancellationToken ct)',
  ].join('\n'),
  subjects: [
    { kind: 'recording', id: WEEKEND_DRAMA.id, label: WEEKEND_DRAMA.label },
  ],
}

export const LOG_LINES: LogLine[] = [
  {
    id: 81234,
    at: '2026-12-04T10:24:05.118Z',
    source: 'Driver',
    level: 'Information',
    category: 'Example.Driver.Sessions',
    message:
      'Session 7 on adapter5 was tuned again to the next channel without closing the tuner.',
    exception: null,
    subjects: null,
  },
  {
    id: 81233,
    at: '2026-12-04T10:24:04.020Z',
    source: 'Api',
    level: 'Information',
    category: 'Example.Live.Sessions',
    message:
      'A live session on channel 27 showed its first picture. Milliseconds into the session: tuner secured 600, channel locked 800, first picture 1000.',
    exception: null,
    subjects: null,
  },
  {
    id: 81232,
    at: '2026-12-04T10:20:31.402Z',
    source: 'Driver',
    level: 'Warning',
    category: 'Example.Driver.Descrambling',
    message: 'The card answered an ECM after 412 ms; the key in use is kept.',
    exception: null,
    subjects: null,
  },
  {
    id: 81231,
    at: '2026-12-04T10:15:01.774Z',
    source: 'Api',
    level: 'Information',
    category: 'Example.Encoding.Runner',
    message:
      'Recording 5b1f... starts encode attempt 1 on the nvenc over 8 core(s).',
    exception: null,
    subjects: [
      { kind: 'recording', id: EVENING_NEWS.id, label: EVENING_NEWS.label },
    ],
  },
  FAILED_LINE,
  {
    id: 81229,
    at: '2026-12-04T10:02:11.009Z',
    source: 'Api',
    level: 'Warning',
    category: 'Example.Reservations.Starter',
    message:
      'A reservation that was due did not start: tuner (no terrestrial tuner is free).',
    exception: null,
    subjects: [{ kind: 'reservation', id: 'res-travel', label: '旅の番組' }],
  },
  {
    id: 81228,
    at: '2026-12-04T09:59:40.551Z',
    source: 'Driver',
    level: 'Information',
    category: 'Example.Driver.Tuners',
    message: 'Opened adapter6 frontend0 for terrestrial.',
    exception: null,
    subjects: null,
  },
  {
    id: 81227,
    at: '2026-12-04T09:58:12.300Z',
    source: 'Api',
    level: 'Critical',
    category: 'Example.Storage.Space',
    message:
      'The recording folder has 0.4 GB left, under the 2 GB it needs to start.',
    exception: null,
    subjects: [{ kind: 'recording', id: 'rec-gone', label: null }],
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

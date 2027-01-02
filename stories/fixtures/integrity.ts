import type { IntegrityResult } from '@/repository/integrity'

const CHECK = {
  ranAt: '08/08 03:10',
  rootsWalked: 2,
  rootsOutOfReach: 0,
  filesRead: 214,
  ledgerRowsRead: 212,
  ledgerRowsJudged: 211,
  ledgerRowsStillWriting: 1,
  ledgerRowsInRootsOutOfReach: 0,
}

const ROOTS = [
  {
    name: 'primary',
    label: 'primary',
    free: '118.3 GB',
    total: '448.4 GB',
    writable: true,
    recordingsInFlight: 1,
  },
]

export const INTEGRITY_FIXTURE: IntegrityResult = {
  check: CHECK,
  total: 5,
  roots: ROOTS,
  findings: [
    {
      key: 'primary/recording-4812.m2ts.tmp',
      id: '00000000-0000-4000-8000-000000000001',
      fault: 'noLedgerRow',
      reason: '録画の記録に対応する行がない',
      root: 'primary',
      path: 'recording-4812.m2ts.tmp',
      size: '2,000,000,000 B',
      noticedAt: '08/08 03:10',
    },
    {
      key: 'primary/recording-4790.m2ts',
      id: '00000000-0000-4000-8000-000000000002',
      fault: 'sizeDisagrees',
      reason: '録画の記録とサイズが食い違う',
      root: 'primary',
      path: 'recording-4790.m2ts',
      recordingId: '4790',
      size: '8,142,336 B',
      sizeNote: '録画の記録では 22,331,551,744 B',
      noticedAt: '08/08 03:10',
    },
    {
      key: 'primary/recording-4771.m2ts',
      id: '00000000-0000-4000-8000-000000000003',
      fault: 'fileEmpty',
      reason: '0 バイト',
      root: 'primary',
      path: 'recording-4771.m2ts',
      recordingId: '4771',
      size: '0 B',
      sizeNote: '録画の記録では 20,796,506,112 B',
      noticedAt: '08/08 03:10',
    },
    {
      key: 'primary/recording-4768.m2ts',
      id: '00000000-0000-4000-8000-000000000004',
      fault: 'emptyThoughComplete',
      reason: '0 バイト(録画は完走している)',
      root: 'primary',
      path: 'recording-4768.m2ts',
      recordingId: '4768',
      size: '0 B',
      sizeNote: '録画の記録では 18,203,443,200 B',
      noticedAt: '08/08 03:10',
    },
    {
      key: 'secondary/recording-4702.m2ts',
      id: '00000000-0000-4000-8000-000000000005',
      fault: 'fileMissing',
      reason: '録画の記録に行があるが実ファイルがない',
      root: 'secondary',
      path: 'recording-4702.m2ts',
      recordingId: '4702',
      size: '—',
      sizeNote: '録画の記録では 15,032,385,536 B',
      noticedAt: '08/08 03:10',
    },
  ],
}

export const INTEGRITY_CLEAR_FIXTURE: IntegrityResult = {
  check: CHECK,
  total: 0,
  roots: ROOTS,
  findings: [],
}

export const INTEGRITY_MORE_THAN_FIT_FIXTURE: IntegrityResult = {
  ...INTEGRITY_FIXTURE,
  total: INTEGRITY_FIXTURE.findings.length * 10,
  findings: Array.from({ length: 10 }, (_, round) =>
    INTEGRITY_FIXTURE.findings.map((finding) => ({
      ...finding,
      key: `${finding.key}-${round}`,
      path: finding.path.replace(/\d+/, (id) => String(Number(id) - round)),
    })),
  ).flat(),
}

export const INTEGRITY_THUMBNAIL_MISSING_FIXTURE: IntegrityResult = {
  check: CHECK,
  total: 2,
  roots: ROOTS,
  findings: [
    {
      key: 'thumbnails/recording-4755.jpg',
      id: '00000000-0000-4000-8000-000000000011',
      fault: 'thumbnailMissing',
      reason: 'サムネイルは作成済みだが画像ファイルがない',
      root: 'thumbnails',
      path: 'recording-4755.jpg',
      recordingId: '4755',
      size: '—',
      noticedAt: '08/08 03:10',
    },
    {
      key: 'thumbnails/recording-4812.jpg',
      id: '00000000-0000-4000-8000-000000000012',
      fault: 'noLedgerRow',
      reason: '録画の記録に対応する行がない',
      root: 'thumbnails',
      path: 'recording-4812.jpg',
      size: '31,204 B',
      noticedAt: '08/08 03:10',
    },
  ],
}

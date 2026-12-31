import type {
  DiskMove,
  RecordingDisk,
  RecordingPlace,
  RecordingStorage,
} from '@/repository/storage'

const GB = 1024 ** 3

const TB = 1024 ** 4

const PRIMARY: RecordingDisk = {
  name: 'primary',
  state: 'found',
  inUse: false,
  short: true,
  freeBytes: 31 * GB,
  totalBytes: 1 * TB,
  recordings: 20,
  recordingBytes: 82 * GB,
}

const HDD: RecordingDisk = {
  name: 'hdd',
  state: 'found',
  inUse: true,
  short: false,
  freeBytes: 797 * GB,
  totalBytes: 3.7 * TB,
  recordings: 22,
  recordingBytes: 96 * GB,
}

const SSD: RecordingDisk = {
  name: 'ssd',
  state: 'found',
  inUse: false,
  short: false,
  freeBytes: 178 * GB,
  totalBytes: 466 * GB,
  recordings: 0,
  recordingBytes: 0,
}

const THREE_MOVED: Pick<DiskMove, 'to' | 'total' | 'done'> = {
  to: 'hdd',
  total: 20,
  done: 3,
}

function moving(waiting: boolean): RecordingStorage {
  return {
    disks: [
      {
        ...PRIMARY,
        recordings: 17,
        recordingBytes: 70 * GB,
        freeBytes: 43 * GB,
        move: { ...THREE_MOVED, waiting },
      },
      {
        ...HDD,
        recordings: 25,
        recordingBytes: 108 * GB,
        freeBytes: 785 * GB,
      },
      SSD,
    ],
    placement: { mode: 'auto' },
    next: 'hdd',
    choosable: true,
  }
}

export const ONE_DISK: RecordingStorage = {
  disks: [{ ...PRIMARY, inUse: true }],
  placement: { mode: 'auto' },
  next: 'primary',
  choosable: true,
}

export const THREE_DISKS: RecordingStorage = {
  disks: [PRIMARY, HDD, SSD],
  placement: { mode: 'auto' },
  next: 'hdd',
  choosable: true,
}

export const FIXED_ON_HDD: RecordingStorage = {
  ...THREE_DISKS,
  placement: { mode: 'fixed', disk: 'hdd' },
}

export const MOVE_RUNNING = moving(false)

export const MOVE_WAITING = moving(true)

export const DISK_NOT_FOUND: RecordingStorage = {
  disks: [
    { ...PRIMARY, inUse: true },
    {
      name: 'hdd',
      state: 'missing',
      inUse: true,
      short: false,
      recordings: 22,
      recordingBytes: 96 * GB,
    },
    SSD,
  ],
  placement: { mode: 'auto' },
  next: 'primary',
  choosable: true,
}

export const DISK_NOT_WRITABLE: RecordingStorage = {
  disks: [{ ...PRIMARY, inUse: true }, { ...HDD, state: 'unwritable' }, SSD],
  placement: { mode: 'auto' },
  next: 'primary',
  choosable: true,
}

export const TOO_LITTLE_ROOM: RecordingStorage = {
  disks: [PRIMARY, { ...SSD, inUse: true, freeBytes: 70 * GB, short: true }],
  placement: { mode: 'auto' },
  next: 'ssd',
  choosable: true,
}

export const OLD_DRIVER: RecordingStorage = {
  disks: [{ ...PRIMARY, inUse: true }],
  placement: { mode: 'auto' },
  next: 'primary',
  choosable: false,
}

export const ON_PRIMARY: RecordingPlace = {
  disk: 'primary',
  bytes: 3.4 * GB,
  disks: THREE_DISKS.disks,
}

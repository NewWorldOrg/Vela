import type {
  DiskMove,
  MovePlan,
  RecordingDisk,
  RecordingStorage,
} from '@/repository/storage'

const GB = 1024 ** 3

const TB = 1024 ** 4

const PRIMARY: RecordingDisk = {
  name: 'primary',
  label: 'primary',
  state: 'notInUse',
  inUse: false,
  freeBytes: 31 * GB,
  totalBytes: 1 * TB,
  recordings: 20,
  recordingBytes: 82 * GB,
}

const PRIMARY_IN_USE: RecordingDisk = {
  ...PRIMARY,
  state: 'inUse',
  inUse: true,
}

const HDD: RecordingDisk = {
  name: 'hdd-00000001',
  folder: 'hdd',
  label: 'hdd',
  state: 'inUse',
  inUse: true,
  freeBytes: 797 * GB,
  totalBytes: 3.7 * TB,
  recordings: 22,
  recordingBytes: 96 * GB,
}

const SSD: RecordingDisk = {
  folder: 'ssd',
  label: 'ssd',
  state: 'notInUse',
  inUse: false,
  freeBytes: 178 * GB,
  totalBytes: 466 * GB,
  recordings: 0,
  recordingBytes: 0,
}

const SSD_IN_USE: RecordingDisk = {
  ...SSD,
  name: 'ssd-00000002',
  state: 'inUse',
  inUse: true,
}

const MOVED_SO_FAR: RecordingDisk[] = [
  {
    ...PRIMARY,
    recordings: 17,
    recordingBytes: 70 * GB,
    freeBytes: 43 * GB,
  },
  {
    ...HDD,
    recordings: 25,
    recordingBytes: 108 * GB,
    freeBytes: 785 * GB,
  },
  SSD,
]

function moving(move: Pick<DiskMove, 'state'>): RecordingStorage {
  const [from, ...others] = MOVED_SO_FAR

  return {
    disks: [
      { ...from, move: { to: 'hdd', total: 20, done: 3, failed: 0, ...move } },
      ...others,
    ],
    placement: { mode: 'auto' },
    next: 'hdd',
    choosable: true,
  }
}

export const ONE_DISK: RecordingStorage = {
  disks: [PRIMARY_IN_USE],
  placement: { mode: 'auto' },
  next: 'primary',
  choosable: true,
}

export const NO_DISK: RecordingStorage = {
  disks: [],
  placement: { mode: 'auto' },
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
  placement: { mode: 'fixed', disk: 'hdd-00000001' },
}

export const MOVE_RUNNING = moving({ state: 'moving' })

export const MOVE_WAITING = moving({ state: 'waitingForRecording' })

export const MOVE_LEFT_SOME: RecordingStorage = {
  ...THREE_DISKS,
  disks: [
    {
      ...PRIMARY,
      recordings: 2,
      recordingBytes: 9 * GB,
      freeBytes: 104 * GB,
      move: { to: 'hdd', total: 20, done: 18, failed: 2, state: 'ended' },
    },
    HDD,
    SSD,
  ],
}

export const DISK_NOT_FOUND: RecordingStorage = {
  disks: [
    PRIMARY_IN_USE,
    {
      ...HDD,
      state: 'missing',
      freeBytes: undefined,
      totalBytes: undefined,
    },
    SSD,
  ],
  placement: { mode: 'auto' },
  next: 'primary',
  choosable: true,
}

export const DISK_NOT_WRITABLE: RecordingStorage = {
  disks: [
    PRIMARY_IN_USE,
    { ...HDD, state: 'notWritable', reason: 'notWritable' },
    SSD,
  ],
  placement: { mode: 'auto' },
  next: 'primary',
  choosable: true,
}

export const DISK_FULL: RecordingStorage = {
  disks: [
    {
      ...PRIMARY_IN_USE,
      state: 'notWritable',
      reason: 'noRoomLeft',
      freeBytes: 0,
    },
    HDD,
  ],
  placement: { mode: 'auto' },
  next: 'hdd',
  choosable: true,
}

export const DISKS_THAT_CANNOT_BE_USED: RecordingStorage = {
  disks: [
    PRIMARY_IN_USE,
    { ...HDD, reason: 'hiddenFromTheApp' },
    { ...SSD, folder: 'usb1', label: 'usb1', reason: 'filesUpTo4GB' },
    { ...SSD, folder: 'usb2', label: 'usb2', reason: 'sharesADisk' },
  ],
  placement: { mode: 'auto' },
  next: 'primary',
  choosable: true,
}

export const OLD_DRIVER: RecordingStorage = {
  disks: [PRIMARY_IN_USE],
  placement: { mode: 'auto' },
  next: 'primary',
  choosable: false,
}

export const PLAN_TO_HDD: MovePlan = {
  asked: 20,
  targets: [
    {
      name: 'hdd-00000001',
      label: 'hdd',
      freeBytes: 797 * GB,
      recordings: 20,
      bytes: 82 * GB,
      shortBytes: 0,
    },
  ],
}

export const TWO_TARGETS: RecordingStorage = {
  ...THREE_DISKS,
  disks: [PRIMARY, HDD, { ...SSD_IN_USE, freeBytes: 70 * GB }],
}

export const PLAN_WITH_A_SHORTAGE: MovePlan = {
  asked: 20,
  targets: [
    {
      name: 'ssd-00000002',
      label: 'ssd',
      freeBytes: 70 * GB,
      recordings: 20,
      bytes: 82 * GB,
      shortBytes: 12 * GB,
    },
    ...PLAN_TO_HDD.targets,
  ],
}

export const TOO_LITTLE_ROOM: RecordingStorage = {
  disks: [PRIMARY, { ...SSD_IN_USE, freeBytes: 70 * GB }],
  placement: { mode: 'auto' },
  next: 'ssd',
  choosable: true,
}

export const PLAN_TOO_LARGE: MovePlan = {
  asked: 20,
  targets: PLAN_WITH_A_SHORTAGE.targets.slice(0, 1),
}

export const PLAN_TO_ONE_DISK: MovePlan = {
  asked: 1,
  targets: [{ ...PLAN_TO_HDD.targets[0], recordings: 1, bytes: 3.4 * GB }],
}

export const PLAN_ALREADY_MOVING: MovePlan = {
  asked: 1,
  targets: [{ ...PLAN_TO_HDD.targets[0], recordings: 0, bytes: 0 }],
}

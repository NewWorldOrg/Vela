export type DiskState = 'found' | 'missing' | 'unwritable'

export interface DiskMove {
  to: string
  total: number
  done: number
  waiting: boolean
}

export interface RecordingDisk {
  name: string
  state: DiskState
  inUse: boolean
  short: boolean
  freeBytes?: number
  totalBytes?: number
  recordings: number
  recordingBytes: number
  move?: DiskMove
}

export type Placement = { mode: 'auto' } | { mode: 'fixed'; disk: string }

export interface RecordingStorage {
  disks: RecordingDisk[]
  placement: Placement
  next?: string
  choosable: boolean
}

export interface RecordingPlace {
  disk: string
  bytes: number
  disks: RecordingDisk[]
}

export interface LibraryPlaces {
  disks: RecordingDisk[]
  places: Record<string, string>
  only?: string
}

export type StorageWrite =
  | { state: 'ok' }
  | { state: 'unauthenticated' }
  | { state: 'rejected'; message: string }

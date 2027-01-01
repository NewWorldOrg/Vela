import type { LibraryPlaces, RecordingDisk } from '@/repository/storage'
import { ONE_DISK, THREE_DISKS } from '@/repository/storage.fixtures'
import { RECORDING_FIXTURES } from '@/stories/fixtures/recordings'

const ON_HDD = new Set(['1291', '1247', '0906', '1198'])

function calledByLabel(disks: readonly RecordingDisk[]): RecordingDisk[] {
  return disks.map((one) => ({ ...one, name: one.label }))
}

export const SHELVED_ON_THREE_DISKS: LibraryPlaces = {
  disks: calledByLabel(THREE_DISKS.disks),
  places: Object.fromEntries(
    RECORDING_FIXTURES.map(({ id }) => [
      id,
      ON_HDD.has(id) ? 'hdd' : 'primary',
    ]),
  ),
}

export const SHELVED_ON_ONE_DISK: LibraryPlaces = {
  disks: ONE_DISK.disks,
  places: Object.fromEntries(
    RECORDING_FIXTURES.map(({ id }) => [id, 'primary']),
  ),
}

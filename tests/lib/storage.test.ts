import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  AUTO,
  destinationSaid,
  destinationsOf,
  diskMarkOf,
  formatDiskSize,
  fullnessOf,
  moveAsked,
  moveSaid,
  moveStartedSaid,
  movesChosen,
  movesFrom,
  movingTo,
  onlyDiskOf,
  nextSaid,
  oldDriverSaid,
  placementChoices,
  placementOf,
  placementValueOf,
  recordingsSaid,
  roomSaid,
  shortageOf,
  shortageSaid,
  sortsByDisk,
  stayingSaid,
  storageWriteRefusalOf,
} from '@/lib/storage'
import type { LibraryPlaces, RecordingDisk } from '@/repository/storage'

const GB = 1024 ** 3
const TB = 1024 ** 4

function disk(changed: Partial<RecordingDisk> = {}): RecordingDisk {
  return {
    name: 'hdd',
    state: 'found',
    inUse: true,
    short: false,
    freeBytes: 797 * GB,
    totalBytes: 3.7 * TB,
    recordings: 22,
    recordingBytes: 96 * GB,
    ...changed,
  }
}

test('a size under ten of its unit keeps one decimal, and from ten up none', () => {
  assert.equal(formatDiskSize(3.9 * GB), '3.9 GB')
  assert.equal(formatDiskSize(1 * TB), '1.0 TB')
  assert.equal(formatDiskSize(3.7 * TB), '3.7 TB')
  assert.equal(formatDiskSize(12 * GB), '12 GB')
  assert.equal(formatDiskSize(797 * GB), '797 GB')
  assert.equal(formatDiskSize(796.6 * GB), '797 GB')
})

test('a size is counted in steps of 1024 and never says 1024 of a unit', () => {
  assert.equal(formatDiskSize(0), '0 B')
  assert.equal(formatDiskSize(512), '512 B')
  assert.equal(formatDiskSize(1536), '1.5 KB')
  assert.equal(formatDiskSize(307 * 1024 ** 2), '307 MB')
  assert.equal(formatDiskSize(9.96 * GB), '10 GB')
  assert.equal(formatDiskSize(1023.7 * GB), '1.0 TB')
  assert.equal(formatDiskSize(5000 * TB), '5000 TB')
})

test('a disk says one state, and a failure is said before whether it is used', () => {
  assert.deepEqual(diskMarkOf(disk()), { word: '録画可', tone: 'ok' })
  assert.deepEqual(diskMarkOf(disk({ inUse: false })), {
    word: '使わない',
    tone: 'mute',
  })
  assert.deepEqual(diskMarkOf(disk({ state: 'missing' })), {
    word: '未接続',
    tone: 'err',
  })
  assert.deepEqual(diskMarkOf(disk({ state: 'unwritable', inUse: false })), {
    word: '書込不可',
    tone: 'err',
  })
})

test('the room on a disk is said with its units, and not at all when the disk is not there', () => {
  assert.equal(roomSaid(disk()), '空き 797 GB / 3.7 TB')
  assert.equal(
    roomSaid(disk({ freeBytes: 31 * GB, totalBytes: 1 * TB })),
    '空き 31 GB / 1.0 TB',
  )
  assert.equal(roomSaid(disk({ state: 'missing' })), undefined)
  assert.equal(roomSaid(disk({ freeBytes: undefined })), undefined)
  assert.equal(roomSaid(disk({ totalBytes: undefined })), undefined)
})

test('how full a disk is runs from 0 to 100', () => {
  assert.equal(
    fullnessOf(disk({ freeBytes: 25 * GB, totalBytes: 100 * GB })),
    75,
  )
  assert.equal(fullnessOf(disk({ freeBytes: 0, totalBytes: 100 * GB })), 100)
  assert.equal(
    fullnessOf(disk({ freeBytes: 200 * GB, totalBytes: 100 * GB })),
    0,
  )
  assert.equal(fullnessOf(disk({ freeBytes: 0, totalBytes: 0 })), undefined)
  assert.equal(fullnessOf(disk({ state: 'missing' })), undefined)
})

test('the recordings on a disk are counted and sized', () => {
  assert.equal(recordingsSaid(disk()), '録画 22 件・96 GB')
  assert.equal(
    recordingsSaid(disk({ recordings: 0, recordingBytes: 0 })),
    '録画 0 件',
  )
})

test('recordings move to another disk that is found and in use', () => {
  const primary = disk({ name: 'primary', inUse: false })
  const hdd = disk()
  const ssd = disk({ name: 'ssd', inUse: false })
  const gone = disk({ name: 'gone', state: 'missing' })
  const sealed = disk({ name: 'sealed', state: 'unwritable' })
  const all = [primary, hdd, ssd, gone, sealed]

  assert.deepEqual(destinationsOf('primary', all), [hdd])
  assert.deepEqual(destinationsOf('hdd', all), [])
  assert.deepEqual(destinationsOf(undefined, all), [hdd])
})

test('the destination with the most room comes first', () => {
  const small = disk({ name: 'small', freeBytes: 10 * GB })
  const large = disk({ name: 'large', freeBytes: 900 * GB })

  assert.deepEqual(
    destinationsOf('primary', [small, large]).map(({ name }) => name),
    ['large', 'small'],
  )
})

test('moving is offered from a disk that is found, holds recordings, is not moving, and has somewhere to move to', () => {
  const primary = disk({ name: 'primary', inUse: false })
  const hdd = disk()

  assert.equal(movesFrom(primary, [primary, hdd]), true)
  assert.equal(movesFrom(primary, [primary]), false)
  assert.equal(movesFrom(hdd, [primary, hdd]), false)
  assert.equal(movesFrom({ ...primary, recordings: 0 }, [primary, hdd]), false)
  assert.equal(
    movesFrom({ ...primary, state: 'missing' }, [primary, hdd]),
    false,
  )
  assert.equal(
    movesFrom({ ...primary, state: 'unwritable' }, [primary, hdd]),
    false,
  )
  assert.equal(
    movesFrom(
      { ...primary, move: { to: 'hdd', total: 20, done: 3, waiting: false } },
      [primary, hdd],
    ),
    false,
  )
})

test('a move says where it goes and how far it is, also while it waits for a programme being recorded', () => {
  assert.equal(
    moveSaid({ to: 'hdd', total: 20, done: 3, waiting: false }),
    'hdd へ移動中（20 件中 3 件が済み）',
  )
  assert.equal(
    moveSaid({ to: 'hdd', total: 20, done: 3, waiting: true }),
    '番組を録画中のため、hdd への移動を待っています（20 件中 3 件が済み）',
  )
})

test('the dialog says what it moves', () => {
  assert.deepEqual(
    moveAsked({ from: 'primary', recordings: 20, bytes: 82 * GB }),
    { name: 'primary', rest: ' の録画 20 件（82 GB）を移動します。' },
  )
  assert.deepEqual(moveAsked({ bytes: 3.9 * GB }), {
    rest: 'この録画（3.9 GB）を移動します。',
  })
  assert.deepEqual(
    moveAsked({
      chosen: [
        { disk: 'primary', bytes: 3.4 * GB },
        { disk: 'primary', bytes: 3.3 * GB },
        { disk: 'hdd', bytes: 4.2 * GB },
      ],
    }),
    { rest: '選んだ録画 3 件（11 GB）を移動します。' },
  )
})

test('what moves to a disk leaves out the chosen recordings already on it', () => {
  const chosen = [
    { disk: 'primary', bytes: 3 * GB },
    { disk: 'primary', bytes: 4 * GB },
    { disk: 'hdd', bytes: 5 * GB },
  ]

  assert.deepEqual(movingTo({ chosen }, 'hdd'), {
    recordings: 2,
    bytes: 7 * GB,
    staying: 1,
  })
  assert.deepEqual(movingTo({ chosen }, 'ssd'), {
    recordings: 3,
    bytes: 12 * GB,
    staying: 0,
  })
  assert.deepEqual(
    movingTo({ from: 'primary', recordings: 20, bytes: 82 * GB }, 'hdd'),
    { recordings: 20, bytes: 82 * GB, staying: 0 },
  )
  assert.deepEqual(movingTo({ bytes: 3.9 * GB }, 'hdd'), {
    recordings: 1,
    bytes: 3.9 * GB,
    staying: 0,
  })
})

test('the chosen recordings that stay are said together with how many move and how large they are', () => {
  assert.equal(
    stayingSaid({ recordings: 2, bytes: 7 * GB, staying: 1 }, 'hdd'),
    '1 件は、もう hdd にあります。移動するのは 2 件（7.0 GB）です。',
  )
  assert.equal(moveStartedSaid(2, 'hdd'), '2 件を hdd へ移動します。')
})

test('chosen recordings move when each is on a disk that is found and there is somewhere else to go', () => {
  const primary = disk({ name: 'primary', inUse: false })
  const hdd = disk()
  const gone = disk({ name: 'gone', state: 'missing' })
  const all = [primary, hdd, gone]
  const onPrimary = { disk: 'primary', bytes: 3 * GB }
  const onHdd = { disk: 'hdd', bytes: 3 * GB }

  assert.equal(movesChosen([onPrimary], all), true)
  assert.equal(movesChosen([onPrimary, onHdd], all), true)
  assert.equal(movesChosen([onHdd], all), false)
  assert.equal(movesChosen([], all), false)
  assert.equal(movesChosen([{ disk: 'gone', bytes: 3 * GB }], all), false)
  assert.equal(movesChosen([{ bytes: 3 * GB }], all), false)
  assert.equal(movesChosen([onPrimary, { bytes: 3 * GB }], all), false)
})

test('chosen recordings share a disk only when every one of them is on it', () => {
  assert.equal(
    onlyDiskOf([
      { disk: 'primary', bytes: GB },
      { disk: 'primary', bytes: GB },
    ]),
    'primary',
  )
  assert.equal(
    onlyDiskOf([
      { disk: 'primary', bytes: GB },
      { disk: 'hdd', bytes: GB },
    ]),
    undefined,
  )
  assert.equal(onlyDiskOf([]), undefined)
})

test('the library sorts by disk only when there is more than one disk', () => {
  const places: LibraryPlaces = { disks: [disk()], places: {} }

  assert.equal(sortsByDisk(undefined), false)
  assert.equal(sortsByDisk(places), false)
  assert.equal(
    sortsByDisk({ ...places, disks: [disk(), disk({ name: 'ssd' })] }),
    true,
  )
})

test('a destination says its name and its room', () => {
  assert.equal(destinationSaid(disk()), 'hdd（空き 797 GB）')
  assert.equal(destinationSaid(disk({ freeBytes: undefined })), 'hdd')
})

test('too little room is said by how much is missing', () => {
  assert.equal(shortageOf(82 * GB, disk({ freeBytes: 70 * GB })), 12 * GB)
  assert.equal(shortageOf(82 * GB, disk({ freeBytes: 82 * GB })), undefined)
  assert.equal(shortageOf(82 * GB, disk()), undefined)
  assert.equal(shortageOf(82 * GB, disk({ freeBytes: undefined })), undefined)
  assert.equal(shortageSaid(12 * GB), '空きが 12 GB 足りません')
})

test('where new recordings go is chosen from automatic and the disks in use', () => {
  const primary = disk({ name: 'primary', inUse: false })
  const hdd = disk()

  assert.deepEqual(placementChoices([primary, hdd], { mode: 'auto' }), [
    { value: AUTO, label: '自動（空きがいちばん多いディスク）' },
    { value: 'fixed:hdd', label: 'hdd に固定' },
  ])
})

test('a disk new recordings are fixed on stays a choice after it is switched off', () => {
  const primary = disk({ name: 'primary', inUse: false })
  const hdd = disk()

  assert.deepEqual(
    placementChoices([primary, hdd], { mode: 'fixed', disk: 'primary' }).map(
      ({ value }) => value,
    ),
    [AUTO, 'fixed:primary', 'fixed:hdd'],
  )
})

test('a choice and a placement turn into each other, whatever a disk is called', () => {
  assert.equal(placementValueOf({ mode: 'auto' }), AUTO)
  assert.equal(placementValueOf({ mode: 'fixed', disk: 'hdd' }), 'fixed:hdd')
  assert.deepEqual(placementOf(AUTO), { mode: 'auto' })
  assert.deepEqual(placementOf('fixed:hdd'), { mode: 'fixed', disk: 'hdd' })
  assert.deepEqual(placementOf('fixed:auto'), { mode: 'fixed', disk: 'auto' })
  assert.deepEqual(
    placementOf(placementValueOf({ mode: 'fixed', disk: 'fixed:a' })),
    { mode: 'fixed', disk: 'fixed:a' },
  )
})

test('the next recording and an old driver are said in one line each', () => {
  assert.equal(nextSaid('hdd'), '次の録画は hdd に録ります')
  assert.equal(
    oldDriverSaid('primary'),
    'driver が古いため、保存先は primary だけです',
  )
})

test('a refused write says why in the words the other settings use', () => {
  assert.equal(
    storageWriteRefusalOf({ state: 'unauthenticated' }, '保存'),
    'サインインが切れているため、保存できませんでした。',
  )
  assert.equal(
    storageWriteRefusalOf(
      {
        state: 'rejected',
        message: '録画中のため、切り替えられませんでした。',
      },
      '保存',
    ),
    '録画中のため、切り替えられませんでした。',
  )
})

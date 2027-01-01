import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import {
  AUTO,
  destinationSaid,
  destinationsOf,
  diskChoicesOf,
  diskMarkOf,
  diskSaid,
  formatDiskSize,
  fullnessOf,
  mayBeMoving,
  moveAsked,
  moveSaid,
  moveStartedSaid,
  moveToneOf,
  movesChosen,
  movesFrom,
  onlyDiskOf,
  nextSaid,
  notMovedBecause,
  oldDriverSaid,
  placementChoices,
  placementOf,
  placementValueOf,
  reasonOf,
  recordingMoveSaid,
  recordingMoveToneOf,
  recordingsSaid,
  roomSaid,
  runsShort,
  shelvesOf,
  shortageSaid,
  sortsByDisk,
  stayingSaid,
  storageWriteRefusalOf,
  targetsOf,
  switchable,
} from '@/lib/storage'
import type {
  DiskMove,
  DiskMoveState,
  DiskReason,
  DiskState,
  MoveTarget,
  RecordingDisk,
} from '@/repository/storage'
import type {
  RecordingMoveFailure,
  RecordingMoveState,
} from '@/repository/recordings'

const SCHEMAS = (
  JSON.parse(
    readFileSync(
      new URL('../../repository/client/carina.json', import.meta.url),
      'utf8',
    ),
  ) as { components: { schemas: Record<string, { enum?: string[] }> } }
).components.schemas

function valuesOf<T extends string>(schema: string): T[] {
  const values = (SCHEMAS[schema].enum ?? []).filter((one) => one !== null)

  assert.ok(values.length > 0, `${schema} holds no value`)

  return values as T[]
}

const GB = 1024 ** 3
const TB = 1024 ** 4

function disk(changed: Partial<RecordingDisk> = {}): RecordingDisk {
  const name = changed.name ?? 'hdd'

  return {
    name,
    label: name,
    state: changed.inUse === false ? 'notInUse' : 'inUse',
    inUse: true,
    freeBytes: 797 * GB,
    totalBytes: 3.7 * TB,
    recordings: 22,
    recordingBytes: 96 * GB,
    ...changed,
  }
}

function target(changed: Partial<MoveTarget> = {}): MoveTarget {
  return {
    name: 'hdd',
    label: 'hdd',
    freeBytes: 797 * GB,
    recordings: 20,
    bytes: 82 * GB,
    shortBytes: 0,
    ...changed,
  }
}

function moving(changed: Partial<DiskMove> = {}): DiskMove {
  return {
    to: 'hdd',
    total: 20,
    done: 3,
    failed: 0,
    state: 'moving',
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

test('a disk says the one state the API gives it', () => {
  assert.deepEqual(diskMarkOf(disk()), { word: '録画可', tone: 'ok' })
  assert.deepEqual(diskMarkOf(disk({ inUse: false })), {
    word: '使わない',
    tone: 'mute',
  })
  assert.deepEqual(diskMarkOf(disk({ state: 'missing' })), {
    word: '未接続',
    tone: 'err',
  })
  assert.deepEqual(diskMarkOf(disk({ state: 'notWritable' })), {
    word: '書込不可',
    tone: 'err',
  })
})

test('every state of the contract has a word, and a state of a later version is an unknown value', () => {
  const words = valuesOf<DiskState>('DiskState').map(
    (state) => diskMarkOf(disk({ state })).word,
  )

  assert.equal(new Set(words).size, words.length)
  assert.ok(!words.includes('未知の値'))
  assert.deepEqual(diskMarkOf(disk({ state: 'somethingNewer' as DiskState })), {
    word: '未知の値',
    tone: 'mute',
  })
})

const CONFIGURED = disk({ name: 'primary', label: 'primary' })

test('every reason of the contract has words of its own', () => {
  const words = valuesOf<DiskReason>('DiskReason').map(
    (reason) =>
      reasonOf(disk({ folder: 'hdd', reason }), [CONFIGURED])?.text ?? '',
  )

  assert.ok(words.length >= 11)
  assert.ok(!words.includes(''))
  assert.equal(new Set(words).size, words.length)
})

test('a disk without a reason says none, and a reason of a later version is said without guessing it', () => {
  assert.equal(reasonOf(disk(), [CONFIGURED]), undefined)
  assert.equal(
    reasonOf(disk({ reason: 'somethingNewer' as DiskReason }), [CONFIGURED])
      ?.text,
    'driver がこのディスクを使えないと答えています',
  )
})

test('a disk that is a place already set up says which, when only one can be meant', () => {
  const shared = disk({ folder: 'hdd', reason: 'sharesADisk' })
  const inside = disk({ folder: 'hdd', reason: 'insideAnotherPlace' })
  const other = disk({ name: 'second', label: 'second' })

  assert.equal(
    reasonOf(shared, [CONFIGURED, shared])?.text,
    'primary と同じディスクです',
  )
  assert.equal(
    reasonOf(shared, [CONFIGURED, other, shared])?.text,
    'ほかの保存先と同じディスクです',
  )
  assert.equal(
    reasonOf(inside, [CONFIGURED, inside])?.text,
    'primary のフォルダの中にあります',
  )
  assert.equal(
    reasonOf(inside, [CONFIGURED, other, inside])?.text,
    'ほかの保存先のフォルダの中にあります',
  )
})

test('a reason is red where recording stopped, amber where it goes on, and quiet on a disk not in use', () => {
  const all = [CONFIGURED]

  assert.equal(
    reasonOf(disk({ state: 'notWritable', reason: 'unmeasured' }), all)?.tone,
    'err',
  )
  assert.equal(
    reasonOf(disk({ reason: 'hiddenFromTheApp' }), all)?.tone,
    'warn',
  )
  assert.equal(
    reasonOf(disk({ inUse: false, reason: 'filesUpTo4GB' }), all)?.tone,
    'mute',
  )
})

test('a disk is switched on unless something stands in the way, and always switched off', () => {
  assert.equal(switchable(disk({ inUse: false })), true)
  assert.equal(switchable(disk({ inUse: false, reason: 'folderTaken' })), false)
  assert.equal(switchable(disk({ state: 'missing' })), true)
  assert.equal(
    switchable(disk({ state: 'notWritable', reason: 'noRoomLeft' })),
    true,
  )
})

test('a disk runs short under a tenth of its room', () => {
  assert.equal(
    runsShort(disk({ freeBytes: 9 * GB, totalBytes: 100 * GB })),
    true,
  )
  assert.equal(
    runsShort(disk({ freeBytes: 10 * GB, totalBytes: 100 * GB })),
    false,
  )
  assert.equal(runsShort(disk({ freeBytes: 0 })), true)
  assert.equal(
    runsShort(disk({ freeBytes: undefined, totalBytes: undefined })),
    false,
  )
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
  const sealed = disk({ name: 'sealed', state: 'notWritable' })
  const hidden = disk({ name: 'hidden', reason: 'hiddenFromTheApp' })
  const all = [primary, hdd, ssd, gone, sealed, hidden]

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

test('moving is offered from a disk that can be read, holds recordings, is not moving, and has somewhere to move to', () => {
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
    movesFrom({ ...primary, state: 'notWritable', reason: 'unmeasured' }, [
      primary,
      hdd,
    ]),
    false,
  )
  assert.equal(
    movesFrom({ ...primary, name: undefined }, [primary, hdd]),
    false,
  )
  assert.equal(movesFrom({ ...primary, move: moving() }, [primary, hdd]), false)
  assert.equal(
    movesFrom({ ...primary, move: moving({ state: 'waitingForRecording' }) }, [
      primary,
      hdd,
    ]),
    false,
  )
})

test('a disk nobody measured is not offered as a source, whatever state it says', () => {
  const absent = disk({
    name: 'primary',
    inUse: false,
    freeBytes: undefined,
    totalBytes: undefined,
  })
  const hdd = disk()

  assert.equal(movesFrom(absent, [absent, hdd]), false)
  assert.equal(
    movesChosen([{ disk: 'primary', bytes: GB }], [absent, hdd]),
    false,
  )
})

test('a full disk can be emptied, and a move that left recordings behind can be asked again', () => {
  const full = disk({
    name: 'primary',
    state: 'notWritable',
    reason: 'noRoomLeft',
    freeBytes: 0,
  })
  const hdd = disk()

  assert.equal(movesFrom(full, [full, hdd]), true)
  assert.equal(
    movesFrom({ ...full, move: moving({ failed: 2, state: 'ended' }) }, [
      full,
      hdd,
    ]),
    true,
  )
})

test('a move says where it goes and how far it is, also while it waits for a programme being recorded', () => {
  assert.equal(moveSaid(moving()), 'hdd へ移動中（20 件中 3 件が済み）')
  assert.equal(
    moveSaid(moving({ state: 'waitingForRecording' })),
    '番組を録画中のため、hdd への移動を待っています（20 件中 3 件が済み）',
  )
  assert.equal(
    moveSaid(moving({ done: 18, failed: 2, state: 'ended' })),
    '移動できなかった録画が 2 件あります',
  )
})

test('every state a move can be in has words, and a state of a later version is said as moving', () => {
  const words = valuesOf<DiskMoveState>('DiskMoveState').map((state) =>
    moveSaid(moving({ state })),
  )

  assert.equal(new Set(words).size, words.length)
  assert.equal(
    moveSaid(moving({ state: 'somethingNewer' as DiskMoveState })),
    'hdd へ移動中（20 件中 3 件が済み）',
  )
})

test('a move that left recordings behind is over, and a state of a later version is still going', () => {
  assert.equal(moveToneOf(moving()), 'working')
  assert.equal(moveToneOf(moving({ state: 'waitingForRecording' })), 'waiting')
  assert.equal(moveToneOf(moving({ failed: 2, state: 'ended' })), 'failed')
  assert.equal(
    moveToneOf(moving({ state: 'somethingNewer' as DiskMoveState })),
    'working',
  )
})

test('the dialog says what it moves', () => {
  assert.deepEqual(moveAsked({ from: 'primary' }, target()), {
    name: 'primary',
    rest: ' の録画 20 件（82 GB）を移動します。',
  })
  assert.deepEqual(moveAsked({ bytes: 3.9 * GB }, target()), {
    rest: 'この録画（3.9 GB）を移動します。',
  })
  assert.deepEqual(
    moveAsked(
      {
        chosen: [
          { disk: 'primary', bytes: 3.4 * GB },
          { disk: 'primary', bytes: 3.3 * GB },
          { disk: 'hdd', bytes: 4.2 * GB },
        ],
      },
      target(),
    ),
    { rest: '選んだ録画 3 件（11 GB）を移動します。' },
  )
})

test('a plan offers the disks something would move to, the one with the most room first', () => {
  const small = target({ name: 'small', freeBytes: 10 * GB, shortBytes: GB })
  const large = target({ name: 'large', freeBytes: 900 * GB })
  const already = target({ name: 'already', recordings: 0, bytes: 0 })

  assert.deepEqual(
    targetsOf({ asked: 20, targets: [small, already, large] }).map(
      ({ name }) => name,
    ),
    ['large', 'small'],
  )
})

test('a dialog about recordings nobody knows the size of leaves the size out', () => {
  assert.deepEqual(moveAsked({}, target()), { rest: 'この録画を移動します。' })
  assert.deepEqual(
    moveAsked(
      {
        chosen: [{ disk: 'primary', bytes: 3 * GB }, { disk: 'primary' }],
      },
      target(),
    ),
    { rest: '選んだ録画 2 件を移動します。' },
  )
})

test('a plan that moves nothing says whether there was nowhere to go or the moves were already asked for', () => {
  assert.equal(
    notMovedBecause({ asked: 1, targets: [] }),
    '移動先のディスクが見つからないため、移動できませんでした。',
  )
  assert.equal(
    notMovedBecause({
      asked: 1,
      targets: [target({ recordings: 0, bytes: 0 })],
    }),
    'もう移動待ちか移動中のため、移動できませんでした。',
  )
})

test('the chosen recordings that stay are said together with how many move and how large they are', () => {
  const onPrimary = { disk: 'primary', bytes: 3 * GB }
  const onHdd = { disk: 'hdd', bytes: 4 * GB }
  const two = target({ recordings: 2, bytes: 7 * GB })

  assert.equal(
    stayingSaid({ chosen: [onPrimary, onPrimary, onHdd] }, two),
    '1 件は、もう hdd にあります。移動するのは 2 件（7.0 GB）です。',
  )
  assert.equal(
    stayingSaid({ chosen: [onPrimary, onPrimary, onPrimary] }, two),
    '1 件は、もう移動待ちか移動中です。移動するのは 2 件（7.0 GB）です。',
  )
  assert.equal(
    stayingSaid({ chosen: [onPrimary, onPrimary, onPrimary, onHdd] }, two),
    '1 件は、もう hdd にあります。1 件は、もう移動待ちか移動中です。移動するのは 2 件（7.0 GB）です。',
  )
  assert.equal(moveStartedSaid(2, 'hdd'), '2 件を hdd へ移動します。')
})

test('nothing is said to stay when everything chosen moves, or nothing was chosen one by one', () => {
  const onPrimary = { disk: 'primary', bytes: 3 * GB }

  assert.equal(
    stayingSaid({ chosen: [onPrimary] }, target({ recordings: 1 })),
    undefined,
  )
  assert.equal(
    stayingSaid(
      { chosen: [{ disk: 'hdd', bytes: GB }] },
      target({ recordings: 1 }),
    ),
    undefined,
  )
  assert.equal(stayingSaid({ from: 'primary' }, target()), undefined)
  assert.equal(stayingSaid({ bytes: GB }, target({ recordings: 1 })), undefined)
})

test('one recording says where it is going and whether it waits, moves, or stayed behind', () => {
  const shelf = disk({ name: 'shelf-00000001', label: 'shelf' })
  const to = 'shelf-00000001'

  assert.equal(
    recordingMoveSaid({ to, state: 'waiting' }, [shelf]),
    'shelf への移動を待っています',
  )
  assert.equal(
    recordingMoveSaid({ to, state: 'moving' }, [shelf]),
    'shelf へ移動中',
  )
  assert.equal(
    recordingMoveSaid({ to, state: 'failed', reason: 'noRoomLeft' }, [shelf]),
    '移動先の空きが足りないため、shelf へ移動できませんでした',
  )
  assert.equal(
    recordingMoveSaid({ to, state: 'failed' }, [shelf]),
    'shelf へ移動できませんでした',
  )
})

test('every reason a recording was not moved has words of its own, and a later one is said without a reason', () => {
  const said = (reason: RecordingMoveFailure) =>
    recordingMoveSaid({ to: 'hdd', state: 'failed', reason }, [])
  const words = valuesOf<RecordingMoveFailure>('RecordingMoveFailure').map(said)

  assert.ok(words.length >= 10)
  assert.equal(new Set(words).size, words.length)

  for (const one of words.filter((w) => w !== 'hdd へ移動できませんでした')) {
    assert.match(one, /ため、hdd へ移動できませんでした$/)
  }

  assert.equal(
    said('somethingNewer' as RecordingMoveFailure),
    'hdd へ移動できませんでした',
  )
})

test('every state the move of one recording can be in has words and a tone, and a later one is still going', () => {
  const states = valuesOf<RecordingMoveState>('RecordingMoveState')
  const words = states.map((state) =>
    recordingMoveSaid({ to: 'hdd', state }, []),
  )

  assert.equal(new Set(words).size, states.length)
  assert.deepEqual(
    states.map((state) => recordingMoveToneOf({ to: 'hdd', state })),
    ['waiting', 'working', 'failed'],
  )

  const later = { to: 'hdd', state: 'somethingNewer' as RecordingMoveState }

  assert.equal(recordingMoveSaid(later, []), 'hdd へ移動中')
  assert.equal(recordingMoveToneOf(later), 'working')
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
  assert.equal(
    movesChosen([onPrimary, { disk: 'forgotten', bytes: 3 * GB }], all),
    false,
  )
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

test('the library sorts by disk only when recordings can be on more than one', () => {
  const found = disk({ name: undefined, label: 'new', inUse: false })

  assert.equal(sortsByDisk(undefined), false)
  assert.equal(sortsByDisk([disk()]), false)
  assert.equal(sortsByDisk([disk(), found]), false)
  assert.equal(sortsByDisk([disk(), disk({ name: 'ssd' })]), true)
})

test('a recording is said to be on a disk by the folder of the disk, and by its name when the disk is not among them', () => {
  const shelf = disk({ name: 'shelf-00000001', label: 'shelf' })

  assert.equal(diskSaid('shelf-00000001', [shelf]), 'shelf')
  assert.equal(diskSaid('gone-00000002', [shelf]), 'gone-00000002')
  assert.equal(diskSaid('shelf-00000001'), 'shelf-00000001')
  assert.deepEqual(
    shelvesOf(
      [
        { id: 'a1', disk: 'shelf-00000001' },
        { id: 'a2', disk: 'gone-00000002' },
      ],
      [shelf],
    ),
    { a1: 'shelf', a2: 'gone-00000002' },
  )
})

test('a recording may be moving only while its disk is being moved from', () => {
  const primary = disk({ name: 'primary' })

  assert.equal(mayBeMoving('primary', [primary]), false)
  assert.equal(
    mayBeMoving('primary', [{ ...primary, move: moving() }, disk()]),
    true,
  )
  assert.equal(
    mayBeMoving('hdd', [{ ...primary, move: moving() }, disk()]),
    false,
  )
  assert.equal(
    mayBeMoving('primary', [
      { ...primary, move: moving({ failed: 2, state: 'ended' }) },
    ]),
    false,
  )
  assert.equal(mayBeMoving('primary'), false)
})

test('the disks to sort by are the ones with a name, shown by their folders', () => {
  assert.deepEqual(
    diskChoicesOf([
      disk({ name: 'shelf-00000001', label: 'shelf' }),
      disk({ name: undefined, label: 'new', inUse: false }),
    ]),
    [{ value: 'shelf-00000001', label: 'shelf' }],
  )
})

test('a destination says its name and its room', () => {
  assert.equal(destinationSaid(target()), 'hdd（空き 797 GB）')
})

test('too little room is said by how much is missing', () => {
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

test('a disk is fixed on by the name the API gave it and shown by its folder', () => {
  const shelf = disk({ name: 'shelf-00000001', label: 'shelf' })
  const unused = disk({ name: undefined, label: 'new', inUse: false })

  assert.deepEqual(placementChoices([shelf, unused], { mode: 'auto' }), [
    { value: AUTO, label: '自動（空きがいちばん多いディスク）' },
    { value: 'fixed:shelf-00000001', label: 'shelf に固定' },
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

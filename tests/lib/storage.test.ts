import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import {
  AUTO,
  MOST_MOVED_AT_ONCE,
  TOO_MANY_TO_MOVE,
  arrivalSaid,
  blockedByAFileOfNoRecording,
  destinationSaid,
  destinationsOf,
  diskChoicesOf,
  diskMarkOf,
  diskSaid,
  formatDiskSize,
  fullnessOf,
  leavesTheList,
  moveAsked,
  moveSaid,
  moveStartedSaid,
  movesChosen,
  movesFrom,
  narrowingOf,
  nextSaid,
  nothingMovedSaid,
  notMovableBecause,
  notMovedBecause,
  oldDriverSaid,
  onlyDiskOf,
  placementChoices,
  placementOf,
  placementValueOf,
  reasonOf,
  recordingMoveSaid,
  recordingsSaid,
  roomSaid,
  rowKeyOf,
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
  RecordingMove,
  RecordingMoveFailure,
  RecordingMoveState,
} from '@/repository/recordings'

interface Schema {
  enum?: string[]
  properties?: Record<string, { maxItems?: number }>
}

const SCHEMAS = (
  JSON.parse(
    readFileSync(
      new URL('../../repository/client/carina.json', import.meta.url),
      'utf8',
    ),
  ) as { components: { schemas: Record<string, Schema> } }
).components.schemas

function valuesOf<T extends string>(schema: string): T[] {
  const values = (SCHEMAS[schema].enum ?? []).filter((one) => one !== null)

  assert.ok(values.length > 0, `${schema} holds no value`)

  return values as T[]
}

test('no more recordings are asked to move at once than the API takes', () => {
  const asking = Object.entries(SCHEMAS).filter(([name]) =>
    /Recording.*Moves?Request$/.test(name),
  )

  assert.equal(asking.length, 4)
  assert.deepEqual(
    asking.map(([, { properties }]) => properties?.ids.maxItems),
    asking.map(() => MOST_MOVED_AT_ONCE),
  )
  assert.equal(TOO_MANY_TO_MOVE, '一度に移動できるのは 1,000 件までです。')
})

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
    recordingsInFlight: 0,
    ...changed,
  }
}

const CONFIGURED = disk({ name: 'primary', label: 'primary' })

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
    stopping: false,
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

test('a disk that is only full is not called one that cannot be written to', () => {
  assert.deepEqual(
    diskMarkOf(disk({ state: 'notWritable', reason: 'noRoomLeft' })),
    { word: '空きなし', tone: 'err' },
  )
})

test('a disk Carina cannot see is not marked as one it records to', () => {
  assert.deepEqual(diskMarkOf(disk({ reason: 'hiddenFromTheApp' })), {
    word: '要確認',
    tone: 'warn',
  })
  assert.deepEqual(
    diskMarkOf(disk({ inUse: false, reason: 'hiddenFromTheApp' })),
    { word: '使わない', tone: 'mute' },
  )
  assert.equal(
    reasonOf(disk({ reason: 'hiddenFromTheApp' }), [CONFIGURED])?.text,
    'Carina からこのフォルダが見えません。使えるほかのディスクに録ります。',
  )
  assert.equal(
    reasonOf(disk({ inUse: false, reason: 'hiddenFromTheApp' }), [CONFIGURED])
      ?.text,
    'Carina からこのフォルダが見えません',
  )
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
    'このディスクは使えません',
  )
})

test('a disk that is a place already set up says which, when only one can be meant', () => {
  const shared = disk({ folder: 'hdd', reason: 'sharesADisk' })
  const inside = disk({ folder: 'hdd', reason: 'insideAnotherPlace' })
  const other = disk({ name: 'second', label: 'second' })

  assert.equal(
    reasonOf(shared, [CONFIGURED, shared])?.text,
    'primary と同じディスクのため使えません',
  )
  assert.equal(
    reasonOf(shared, [CONFIGURED, other, shared])?.text,
    'ほかの保存先と同じディスクのため使えません',
  )
  assert.equal(
    reasonOf(inside, [CONFIGURED, inside])?.text,
    'primary のフォルダの中にあるため使えません',
  )
  assert.equal(
    reasonOf(inside, [CONFIGURED, other, inside])?.text,
    'ほかの保存先のフォルダの中にあるため使えません',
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
  assert.equal(switchable(disk({ inUse: false, state: 'missing' })), false)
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

test('a recording still being written is counted as one, and a size nobody knows is not said to be none', () => {
  assert.equal(
    recordingsSaid(disk({ recordingsInFlight: 1 })),
    '録画 22 件（録画中 1 件）・96 GB',
  )
  assert.equal(
    recordingsSaid(
      disk({ recordings: 1, recordingBytes: 0, recordingsInFlight: 1 }),
    ),
    '録画 1 件（録画中）',
  )
  assert.equal(
    recordingsSaid(disk({ recordings: 2, recordingBytes: 0 })),
    '録画 2 件',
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

test('a disk only Carina cannot see can be emptied, since the driver does the copying, but is never moved to', () => {
  const hidden = disk({ name: 'hidden', reason: 'hiddenFromTheApp' })
  const hdd = disk()
  const all = [hidden, hdd]

  assert.equal(movesFrom(hidden, all), true)
  assert.equal(movesChosen([{ disk: 'hidden', bytes: GB }], all), true)
  assert.equal(
    notMovableBecause([{ disk: 'hidden', recording: false }], all),
    undefined,
  )
  assert.equal(movesFrom(hdd, all), false)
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

const SHELF = disk({ name: 'shelf-00000001', folder: 'shelf', label: 'shelf' })

const TO_SHELF = moving({ to: 'shelf-00000001' })

test('a move says where it goes and how far it is', () => {
  assert.deepEqual(moveSaid(TO_SHELF, CONFIGURED, [CONFIGURED, SHELF]), {
    text: 'shelf へ移動中（20 件中 3 件が済み）',
    tone: 'working',
  })
  assert.deepEqual(
    moveSaid({ ...TO_SHELF, done: 18, failed: 2, state: 'ended' }, CONFIGURED, [
      CONFIGURED,
      SHELF,
    ]),
    { text: '移動できなかった録画が 2 件あります', tone: 'failed' },
  )
})

const WAITS_BECAUSE: Record<
  Exclude<DiskMoveState, 'moving' | 'ended' | 'waitingForDisk'>,
  string
> = {
  waitingForRecording: '番組を録画中です。',
  waitingForAStart: 'まもなく番組の録画が始まります。',
  waitingForUse: 'エンコードか解析が終わっていません。',
  waitingForCheck: '整合性チェック中です。',
  waitingForAnotherMove: 'ほかのディスクの録画を移動中です。',
}

for (const [state, because] of Object.entries(WAITS_BECAUSE)) {
  test(`a move that is held up says by what: ${state}`, () => {
    assert.deepEqual(
      moveSaid(
        { ...TO_SHELF, state: state as keyof typeof WAITS_BECAUSE },
        CONFIGURED,
        [CONFIGURED, SHELF],
      ),
      {
        text: `${because}shelf への移動を待っています（20 件中 3 件が済み）`,
        tone: 'waiting',
      },
    )
  })
}

test('a move that waits for a disk says which one is away', () => {
  const held = { ...TO_SHELF, state: 'waitingForDisk' } as const
  const unplugged = { ...SHELF, state: 'missing' } as const
  const away = { ...CONFIGURED, state: 'missing' } as const
  const waits = (name: string) => ({
    text: `${name} が未接続です。移動を待っています（20 件中 3 件が済み）`,
    tone: 'waiting',
  })

  assert.deepEqual(
    moveSaid(held, CONFIGURED, [CONFIGURED, unplugged]),
    waits('shelf'),
  )
  assert.deepEqual(moveSaid(held, CONFIGURED, [CONFIGURED]), waits('shelf'))
  assert.deepEqual(moveSaid(held, away, [away, SHELF]), waits('primary'))
})

test('a move that waits for a disk the list shows as connected says that a disk cannot be read or written, and not where to', () => {
  assert.deepEqual(
    moveSaid({ ...TO_SHELF, state: 'waitingForDisk' }, CONFIGURED, [
      CONFIGURED,
      SHELF,
    ]),
    {
      text: 'ディスクを読み書きできません。移動を待っています（20 件中 3 件が済み）',
      tone: 'waiting',
    },
  )
})

test('every state a move can be in has words, and a state of a later version is said as waiting', () => {
  const said = (state: DiskMoveState) =>
    moveSaid({ ...TO_SHELF, state }, CONFIGURED, [CONFIGURED, SHELF])
  const words = valuesOf<DiskMoveState>('DiskMoveState').map(
    (state) => said(state).text,
  )

  assert.equal(new Set(words).size, words.length)
  assert.deepEqual(said('somethingNewer' as DiskMoveState), {
    text: 'shelf への移動を待っています（20 件中 3 件が済み）',
    tone: 'waiting',
  })
})

test('only a move that goes on is drawn as going on', () => {
  const all = [CONFIGURED, SHELF]
  const working = valuesOf<DiskMoveState>('DiskMoveState').filter((state) =>
    [false, true].some(
      (stopping) =>
        moveSaid({ ...TO_SHELF, state, stopping }, CONFIGURED, all).tone ===
        'working',
    ),
  )

  assert.deepEqual(working, ['moving'])
})

test('a move that was called off says so, without a count, until nothing is under way', () => {
  const said = (state: DiskMoveState) =>
    moveSaid({ ...TO_SHELF, state, stopping: true }, CONFIGURED, [
      CONFIGURED,
      SHELF,
    ])
  const stopping = '移動を中止しています'

  assert.deepEqual(said('moving'), { text: stopping, tone: 'working' })
  assert.deepEqual(said('waitingForUse'), { text: stopping, tone: 'waiting' })
  assert.equal(said('ended').tone, 'failed')
})

test('a disk that is away leaves the list when it is switched off, unless a move still needs it', () => {
  const away = { ...SHELF, state: 'missing' } as const
  const ended = moving({ ...TO_SHELF, state: 'ended', failed: 2 })

  assert.equal(leavesTheList(away, [CONFIGURED, away]), true)
  assert.equal(
    leavesTheList(away, [{ ...CONFIGURED, move: TO_SHELF }, away]),
    false,
  )
  assert.equal(leavesTheList({ ...away, move: moving() }, [away]), false)
  assert.equal(
    leavesTheList(away, [{ ...CONFIGURED, move: ended }, away]),
    true,
  )
  assert.equal(leavesTheList(CONFIGURED, [CONFIGURED]), false)
})

test('a disk that is away stays on the list while recordings could not be moved from it, until that is closed', () => {
  const away = { ...SHELF, state: 'missing' } as const
  const ended = moving({ to: 'primary', state: 'ended', failed: 2 })

  assert.equal(
    leavesTheList({ ...away, move: ended }, [CONFIGURED, away]),
    false,
  )
  assert.equal(leavesTheList(away, [CONFIGURED, away]), true)
})

test('the dialog says what it moves', () => {
  assert.deepEqual(moveAsked({ from: 'primary', bytes: 82 * GB }, target()), {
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

test('a plan that counts more than the row knows says it is the most it can be', () => {
  assert.deepEqual(moveAsked({ from: 'primary', bytes: 74 * GB }, target()), {
    name: 'primary',
    rest: ' の録画 20 件（最大 82 GB）を移動します。',
  })
})

test('a plan calls its disks what the screen calls them', () => {
  const labelled = disk({ name: 'hdd', label: 'hdd（追加したディスク）' })

  assert.deepEqual(
    targetsOf({ asked: 20, targets: [target()] }, [labelled]).map(
      ({ label }) => label,
    ),
    ['hdd（追加したディスク）'],
  )
  assert.deepEqual(
    targetsOf({ asked: 20, targets: [target()] }).map(({ label }) => label),
    ['hdd'],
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

test('a move that started nothing says why instead of counting none', () => {
  assert.equal(
    nothingMovedSaid(0),
    'もう移動待ちか移動中のため、移動できませんでした。',
  )
  assert.equal(
    nothingMovedSaid(2),
    'もう移動先にあるか移動中のため、移動できませんでした。',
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
  assert.equal(
    stayingSaid({ from: 'primary', bytes: 82 * GB }, target()),
    undefined,
  )
  assert.equal(stayingSaid({ bytes: GB }, target({ recordings: 1 })), undefined)
})

function oneMove(
  move: Partial<RecordingMove> & Pick<RecordingMove, 'state'>,
): RecordingMove {
  return {
    from: 'primary',
    to: 'shelf-00000001',
    stopping: false,
    ...move,
  }
}

function saidOfOne(
  move: RecordingMove,
  disks: readonly RecordingDisk[] | undefined,
  disk = move.from,
) {
  return recordingMoveSaid(move, disk, disks)
}

test('one recording says where it is going and whether it waits, moves, or stayed behind', () => {
  const all = [CONFIGURED, SHELF]

  assert.deepEqual(saidOfOne(oneMove({ state: 'waiting' }), all), {
    text: 'この録画は shelf への移動を待っています',
    tone: 'waiting',
  })
  assert.deepEqual(saidOfOne(oneMove({ state: 'moving' }), all), {
    text: 'この録画を shelf へ移動中',
    tone: 'working',
  })
  assert.deepEqual(
    saidOfOne(oneMove({ state: 'failed', reason: 'noRoomLeft' }), all),
    {
      text: '移動先の空きが足りないため、shelf へ移動できませんでした',
      tone: 'failed',
    },
  )
  assert.equal(
    saidOfOne(oneMove({ state: 'failed' }), all).text,
    'shelf へ移動できませんでした',
  )
})

test('the move of one recording is said from its own state, whatever the disks are at', () => {
  const unplugged = { ...SHELF, state: 'missing' } as const
  const away = { ...CONFIGURED, state: 'missing' } as const

  for (const state of ['waiting', 'moving'] as const) {
    const alone = saidOfOne(oneMove({ state }), undefined)

    for (const disks of [
      [CONFIGURED, SHELF],
      [CONFIGURED, unplugged],
      [away, SHELF],
      [SHELF],
      [],
    ]) {
      assert.deepEqual(saidOfOne(oneMove({ state }), disks), alone)
    }
  }
})

test('the move of one recording that was called off says so', () => {
  assert.deepEqual(
    saidOfOne(oneMove({ state: 'moving', stopping: true }), undefined),
    { text: 'この録画の移動を中止しています', tone: 'working' },
  )
  assert.deepEqual(
    saidOfOne(oneMove({ state: 'waiting', stopping: true }), undefined),
    { text: 'この録画の移動を中止しています', tone: 'waiting' },
  )
})

test('a file nobody recorded that stands in the way is said to belong to no recording', () => {
  assert.deepEqual(
    saidOfOne(oneMove({ state: 'failed', reason: 'targetHoldsAnotherFile' }), [
      CONFIGURED,
      SHELF,
    ]),
    {
      text: 'shelf に、どの録画のものでもない同じ名前のファイルがあるため、移動できませんでした',
      tone: 'failed',
    },
  )
})

test('a recording that is on a third disk by now is said to be on another disk, and no file is said to be missing', () => {
  assert.deepEqual(
    saidOfOne(
      oneMove({ state: 'failed', reason: 'recordingNotOnEitherDisk' }),
      [CONFIGURED, SHELF],
    ),
    {
      text: '録画がもうほかのディスクにあるため、shelf へ移動できませんでした',
      tone: 'failed',
    },
  )
})

test('a move that failed after the recording came to its new disk is said not to be finished, and never that the recording was not moved', () => {
  const said = (reason?: RecordingMoveFailure) =>
    saidOfOne(
      oneMove({ state: 'failed', reason }),
      [CONFIGURED, SHELF],
      'shelf-00000001',
    )

  assert.deepEqual(said('targetNotInPlace'), {
    text: '移動先へコピーしたファイルが見つからないため、shelf への移動を終えられませんでした',
    tone: 'failed',
  })
  assert.equal(said().text, 'shelf への移動を終えられませんでした')

  for (const reason of valuesOf<RecordingMoveFailure>('RecordingMoveFailure')) {
    assert.match(
      said(reason).text,
      /^(.+ため、)?shelf への移動を終えられませんでした$/,
    )
  }
})

test('a file of the recording itself on its new disk is never said to belong to no recording', () => {
  const blocked = oneMove({ state: 'failed', reason: 'targetHoldsAnotherFile' })

  assert.equal(blockedByAFileOfNoRecording(blocked, 'primary'), true)
  assert.equal(blockedByAFileOfNoRecording(blocked, 'shelf-00000001'), false)
  assert.equal(
    saidOfOne(blocked, undefined, 'shelf-00000001').text,
    'shelf への移動を終えられませんでした',
  )
  assert.equal(blockedByAFileOfNoRecording(undefined, 'primary'), false)
})

test('the move that was shown is said to be over once it has gone and the recording is where it went', () => {
  const [from, to] = ['primary', 'shelf-00000001']
  const all = [CONFIGURED, SHELF]
  const moving = oneMove({ state: 'moving' })
  const over = { text: 'この録画を shelf へ移動しました', tone: 'ok' }

  assert.deepEqual(arrivalSaid(moving, to, all), over)
  assert.deepEqual(arrivalSaid(oneMove({ state: 'waiting' }), to, all), over)
  assert.deepEqual(arrivalSaid({ ...moving, stopping: true }, to, all), over)
  assert.deepEqual(arrivalSaid(moving, to, undefined), over)
  assert.equal(arrivalSaid(moving, from, all), undefined)
  assert.equal(arrivalSaid({ ...moving, stopping: true }, from, all), undefined)
  assert.equal(arrivalSaid(moving, 'third-00000003', all), undefined)
})

test('nothing is said to be over when no move was shown, or the one that was shown had failed', () => {
  const to = 'shelf-00000001'

  assert.equal(arrivalSaid(undefined, to, [CONFIGURED, SHELF]), undefined)
  assert.equal(
    arrivalSaid(oneMove({ state: 'failed', reason: 'other' }), to, undefined),
    undefined,
  )
})

test('every reason a recording was not moved has words of its own, and a later one is said without a reason', () => {
  const said = (reason: RecordingMoveFailure) =>
    saidOfOne(oneMove({ state: 'failed', reason }), undefined).text
  const words = valuesOf<RecordingMoveFailure>('RecordingMoveFailure').map(said)

  assert.ok(words.length >= 10)
  assert.equal(new Set(words).size, words.length)

  for (const one of words.filter((w) => w !== 'shelf へ移動できませんでした')) {
    assert.match(one, /shelf.*移動できませんでした$/)
    assert.match(one, /ため、(shelf へ)?移動できませんでした$/)
  }

  assert.equal(
    said('somethingNewer' as RecordingMoveFailure),
    'shelf へ移動できませんでした',
  )
})

test('every state the move of one recording can be in has words and a tone, and a later one is still going', () => {
  const said = (state: RecordingMoveState) =>
    saidOfOne(oneMove({ state }), undefined)
  const states = valuesOf<RecordingMoveState>('RecordingMoveState')

  assert.equal(new Set(states.map((one) => said(one).text)).size, states.length)
  assert.deepEqual(
    states.map((one) => said(one).tone),
    ['waiting', 'working', 'failed'],
  )
  assert.deepEqual(said('somethingNewer' as RecordingMoveState), said('moving'))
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

test('chosen recordings that cannot be moved together say why', () => {
  const primary = disk({ name: 'primary', inUse: false })
  const hdd = disk()
  const gone = disk({ name: 'gone', state: 'missing' })
  const unread = disk({
    name: 'unread',
    state: 'notWritable',
    reason: 'unmeasured',
  })
  const all = [primary, hdd, gone, unread]
  const on = (name: string, recording = false) => ({ disk: name, recording })

  assert.equal(notMovableBecause([on('primary')], all), undefined)
  assert.equal(notMovableBecause([], all), undefined)
  assert.equal(
    notMovableBecause([on('primary'), on('primary', true)], all),
    '録画中のものを選んでいるため、移動できません。',
  )
  assert.equal(
    notMovableBecause([on('primary'), on('gone')], all),
    'gone が未接続のため、移動できません。',
  )
  assert.equal(
    notMovableBecause([on('primary'), on('left-00000009')], all),
    'left が未接続のため、移動できません。',
  )
  assert.equal(
    notMovableBecause([on('unread')], all),
    'unread の録画を読み取れないため、移動できません。',
  )
  assert.equal(
    notMovableBecause([on('hdd')], all),
    'ほかに移動できるディスクがないため、移動できません。',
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

test('a recording is said to be on a disk by the folder of the disk, also when the disk is not among them', () => {
  const shelf = disk({ name: 'shelf-00000001', label: 'shelf' })

  assert.equal(diskSaid('shelf-00000001', [shelf]), 'shelf')
  assert.equal(diskSaid('gone-00000002', [shelf]), 'gone')
  assert.equal(diskSaid('shelf-00000001'), 'shelf')
  assert.equal(diskSaid('primary'), 'primary')
  assert.equal(diskSaid('shelf-00000002', [shelf]), 'shelf-00000002')
  assert.deepEqual(
    shelvesOf(
      [
        { id: 'a1', disk: 'shelf-00000001' },
        { id: 'a2', disk: 'gone-00000002' },
      ],
      [shelf],
    ),
    { a1: 'shelf', a2: 'gone' },
  )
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

test('the recordings are narrowed by every disk they are on, listed or not', () => {
  const primary = disk({ name: 'primary' })
  const onPrimary = { value: 'primary', label: 'primary' }
  const onGone = { value: 'gone-00000002', label: 'gone' }

  assert.equal(narrowingOf([primary], ['primary'], undefined), undefined)
  assert.deepEqual(
    narrowingOf([primary], ['primary', 'gone-00000002'], undefined),
    [onPrimary, onGone],
  )
  assert.deepEqual(narrowingOf([primary], [], 'gone-00000002'), [
    onPrimary,
    onGone,
  ])
})

test('a row keeps its place when its disk is given a name', () => {
  const found = disk({ name: undefined, folder: 'shelf' })
  const named = disk({ name: 'shelf-00000001', folder: 'shelf' })
  const unplugged = disk({ ...named, state: 'missing' })

  assert.equal(rowKeyOf(found, [found]), rowKeyOf(named, [named]))
  assert.equal(rowKeyOf(unplugged, [unplugged]), rowKeyOf(named, [named]))
})

test('no two rows share a key, also when two disks were seen in one folder', () => {
  const away = disk({
    name: 'shelf-00000001',
    folder: 'shelf',
    state: 'missing',
  })
  const here = disk({ name: 'shelf-00000002', folder: 'shelf' })
  const place = disk({ name: 'shelf', folder: undefined })
  const all = [place, away, here]

  assert.equal(new Set(all.map((one) => rowKeyOf(one, all))).size, 3)
  assert.equal(rowKeyOf(here, all), rowKeyOf(here, [here]))
})

test('a list narrowed by a disk says so even when the disks were not read', () => {
  assert.equal(narrowingOf(undefined, ['primary'], undefined), undefined)
  assert.deepEqual(narrowingOf(undefined, ['primary'], 'primary'), [
    { value: 'primary', label: 'primary' },
  ])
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

test('the next recording says the disk it goes to, also one Carina cannot see', () => {
  const on = (changed: Partial<RecordingDisk>) =>
    nextSaid({
      disks: [CONFIGURED, { ...SHELF, ...changed }],
      next: SHELF.name,
    })

  assert.deepEqual(on({}), {
    text: '次の録画は shelf に録ります',
    recordable: true,
  })
  assert.deepEqual(on({ reason: 'hiddenFromTheApp' }), on({}))
})

test('no disk is named for the next recording when none can be recorded to', () => {
  const nowhere = {
    text: '録画できるディスクがありません',
    recordable: false,
  }
  const on = (changed: Partial<RecordingDisk>) =>
    nextSaid({ disks: [{ ...SHELF, ...changed }], next: SHELF.name })

  assert.deepEqual(on({ state: 'missing' }), nowhere)
  assert.deepEqual(on({ state: 'notWritable', reason: 'noRoomLeft' }), nowhere)
  assert.deepEqual(nextSaid({ disks: [CONFIGURED], next: undefined }), nowhere)
  assert.equal(nextSaid({ disks: [], next: undefined }), undefined)
})

test('an old driver is said together with what to do about it', () => {
  assert.equal(
    oldDriverSaid('primary'),
    'driver を更新するまで、保存先は primary だけです',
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

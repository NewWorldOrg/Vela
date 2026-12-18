import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  DAY_MIN,
  addressOfDay,
  dayAt,
  dayNamed,
  dayNumberOf,
  daysOver,
  dayUnderNow,
  heldDaysOf,
  joinedDaysOf,
  standingOf,
  unreadDaysOf,
  withDayAskedAgain,
  withDayRead,
  withDayUnread,
  withGuideRead,
} from '@/lib/guide-days'

const cell = (
  id: string,
  startMin: number,
  durationMin: number,
  more: {
    channelId?: string
    endUndecided?: boolean
    booking?: string
  } = {},
) => ({ id, channelId: 'a-1', startMin, durationMin, ...more })

const read = (programs: ReturnType<typeof cell>[], turn = 1) => ({
  programs,
  turn,
})

test('the minute in the middle belongs to the broadcast day it falls in', () => {
  assert.equal(dayAt(0, 15), 0)
  assert.equal(dayAt(DAY_MIN * 7 + 600, 15), 7)
})

test('four in the morning sharp belongs to the day that starts there', () => {
  assert.equal(dayAt(DAY_MIN * 7, 15), 7)
  assert.equal(dayAt(DAY_MIN * 7 - 0.5, 15), 6)
})

test('a minute past either end belongs to the day at that end', () => {
  assert.equal(dayAt(-30, 15), 0)
  assert.equal(dayAt(DAY_MIN * 15, 15), 14)
  assert.equal(dayAt(DAY_MIN * 15 + 30, 15), 14)
})

test('days are numbered one after another, over the end of a month as well', () => {
  assert.equal(dayNumberOf('2030-03-01') - dayNumberOf('2030-02-28'), 1)
  assert.equal(dayNumberOf('2030-01-02') - dayNumberOf('2030-01-09'), -7)
})

test('the days a range reaches are named once each, and none past the ends', () => {
  assert.deepEqual(daysOver({ from: 600, to: 900 }, 15), [0])
  assert.deepEqual(
    daysOver({ from: DAY_MIN - 60, to: DAY_MIN + 60 }, 15),
    [0, 1],
  )
  assert.deepEqual(daysOver({ from: DAY_MIN, to: DAY_MIN * 2 }, 15), [1])
  assert.deepEqual(daysOver({ from: -300, to: 100 }, 15), [0])
  assert.deepEqual(
    daysOver({ from: DAY_MIN * 15 - 10, to: DAY_MIN * 15 + 300 }, 15),
    [14],
  )
})

const DAYS = [
  { date: '2030-01-01', label: '1/1(火)', isToday: false },
  { date: '2030-01-02', label: '1/2(水)', isToday: true },
  { date: '2030-01-03', label: '1/3(木)', isToday: false },
]

test('an address that names no day, or a day out of reach, is an address of today', () => {
  assert.equal(dayNamed(DAYS, '2030-01-03')?.date, '2030-01-03')
  assert.equal(dayNamed(DAYS, null)?.date, '2030-01-02')
  assert.equal(dayNamed(DAYS, '2029-12-01')?.date, '2030-01-02')
  assert.equal(dayNamed(DAYS, 'yesterday')?.date, '2030-01-02')
})

test('the address names the day being looked at, and leaves today unnamed', () => {
  assert.equal(
    addressOfDay('http://vela.test/guide?kind=bs', DAYS[2]),
    '/guide?kind=bs&date=2030-01-03',
  )
  assert.equal(
    addressOfDay('http://vela.test/guide?date=2030-01-03&kind=bs', DAYS[1]),
    '/guide?kind=bs',
  )
  assert.equal(
    addressOfDay('http://vela.test/guide?date=2030-01-03', DAYS[1]),
    '/guide',
  )
})

test('the date at four gives way while the time of now is drawn over it', () => {
  assert.equal(dayUnderNow(undefined), undefined)
  assert.equal(dayUnderNow(7 * DAY_MIN + 4), undefined)
  assert.equal(dayUnderNow(7 * DAY_MIN + 5), 7)
  assert.equal(dayUnderNow(7 * DAY_MIN + 29), 7)
  assert.equal(dayUnderNow(7 * DAY_MIN + 30), undefined)
})

test('each day is laid where it falls in the whole span', () => {
  assert.deepEqual(
    joinedDaysOf([read([cell('one', 60, 30)]), read([cell('two', 60, 30)])]),
    [cell('one', 60, 30), cell('two', DAY_MIN + 60, 30)],
  )
})

test('a day not read leaves its hours empty without moving the next', () => {
  assert.deepEqual(
    joinedDaysOf([undefined, undefined, read([cell('two', 60, 30)])]),
    [cell('two', DAY_MIN * 2 + 60, 30)],
  )
})

test('a programme cut at four is one programme when both days are read', () => {
  assert.deepEqual(
    joinedDaysOf([
      read([cell('late', DAY_MIN - 45, 45)]),
      read([cell('late', 0, 75), cell('dawn', 75, 30)]),
    ]),
    [cell('late', DAY_MIN - 45, 120), cell('dawn', DAY_MIN + 75, 30)],
  )
})

test('a programme that runs over a whole day stays one through all of them', () => {
  assert.deepEqual(
    joinedDaysOf([
      read([cell('marathon', DAY_MIN - 60, 60)]),
      read([cell('marathon', 0, DAY_MIN)]),
      read([cell('marathon', 0, 120)]),
    ]),
    [cell('marathon', DAY_MIN - 60, DAY_MIN + 180)],
  )
})

test('the same programme on another channel is not joined to it', () => {
  const joined = joinedDaysOf([
    read([cell('late', DAY_MIN - 45, 45)]),
    read([cell('late', 0, 75, { channelId: 'a-2' })]),
  ])

  assert.equal(joined.length, 2)
})

test('another programme starting at four is not joined to the one that ended there', () => {
  const joined = joinedDaysOf([
    read([cell('late', DAY_MIN - 45, 45)]),
    read([cell('dawn', 0, 75)]),
  ])

  assert.equal(joined.length, 2)
})

test('a joined programme carries the marks of whichever day was read last', () => {
  const [earlierRead] = joinedDaysOf([
    read([cell('late', DAY_MIN - 45, 45)], 1),
    read([cell('late', 0, 75, { booking: 'r-1' })], 2),
  ])
  const [laterRead] = joinedDaysOf([
    read([cell('late', DAY_MIN - 45, 45, { booking: 'r-1' })], 3),
    read([cell('late', 0, 75)], 2),
  ])

  assert.deepEqual(
    earlierRead,
    cell('late', DAY_MIN - 45, 120, { booking: 'r-1' }),
  )
  assert.deepEqual(
    laterRead,
    cell('late', DAY_MIN - 45, 120, { booking: 'r-1' }),
  )
})

test('a programme of undecided end is not drawn again at the start of the next day', () => {
  assert.deepEqual(
    joinedDaysOf([
      read([cell('open', DAY_MIN - 360, 30, { endUndecided: true })]),
      read([cell('open', 0, 30, { endUndecided: true })]),
    ]),
    [cell('open', DAY_MIN - 360, 30, { endUndecided: true })],
  )
})

test('a day already laid keeps its programmes when another day arrives', () => {
  const today = read([cell('one', 60, 30)])
  const [before] = joinedDaysOf([undefined, today])
  const after = joinedDaysOf([read([cell('zero', 60, 30)]), today])

  assert.equal(after[1], before)
})

const guideOf = (
  date: string,
  programs: ReturnType<typeof cell>[],
  { kind = 'terrestrial', days = DAYS } = {},
) => ({ kind, days, day: { date }, programs })

const nextAnswer = () => [...DAYS]

const OPENED = [cell('one', 60, 30)]

test('the day the server answered with is held, and the days beside it are not', () => {
  const held = heldDaysOf(guideOf('2030-01-02', OPENED), false)

  assert.equal(standingOf(held.days['2030-01-02']), 'held')
  assert.equal(standingOf(held.days['2030-01-01']), 'waiting')
  assert.deepEqual(
    unreadDaysOf(held, ['2030-01-01', '2030-01-02', '2030-01-03']),
    ['2030-01-01', '2030-01-03'],
  )
})

test('a day read is held and not asked for again', () => {
  const held = withDayRead(
    heldDaysOf(guideOf('2030-01-02', OPENED), false),
    { kind: 'terrestrial', date: '2030-01-03', turn: 1 },
    [cell('two', 60, 30)],
  )

  assert.equal(standingOf(held.days['2030-01-03']), 'held')
  assert.deepEqual(unreadDaysOf(held, ['2030-01-03']), [])
})

test('a day read with nothing in it is empty, not waiting', () => {
  const held = withDayRead(
    heldDaysOf(guideOf('2030-01-02', OPENED), false),
    { kind: 'terrestrial', date: '2030-01-03', turn: 1 },
    [],
  )

  assert.equal(standingOf(held.days['2030-01-03']), 'empty')
})

test('a day that could not be read says why, and the others stay', () => {
  const held = withDayUnread(
    heldDaysOf(guideOf('2030-01-02', OPENED), false),
    { kind: 'terrestrial', date: '2030-01-03', turn: 1 },
    '番組表を読めませんでした',
  )

  assert.equal(standingOf(held.days['2030-01-03']), 'failed')
  assert.equal(held.days['2030-01-03'].failed, '番組表を読めませんでした')
  assert.equal(standingOf(held.days['2030-01-02']), 'held')
  assert.deepEqual(unreadDaysOf(held, ['2030-01-03']), [])
})

test('asked again, a day that could not be read waits for its answer', () => {
  const failed = withDayUnread(
    heldDaysOf(guideOf('2030-01-02', OPENED), false),
    { kind: 'terrestrial', date: '2030-01-03', turn: 1 },
    '番組表を読めませんでした',
  )
  const held = withDayAskedAgain(failed, '2030-01-03')

  assert.equal(standingOf(held.days['2030-01-03']), 'waiting')
  assert.deepEqual(unreadDaysOf(held, ['2030-01-03']), ['2030-01-03'])
})

test('once the server answers again the days beside are read again, and stay drawn until they are', () => {
  const was = withDayRead(
    heldDaysOf(guideOf('2030-01-02', OPENED), false),
    { kind: 'terrestrial', date: '2030-01-03', turn: 1 },
    [cell('two', 60, 30)],
  )
  const held = withGuideRead(
    was,
    guideOf('2030-01-02', OPENED, { days: nextAnswer() }),
    false,
  )

  assert.equal(held.turn, 2)
  assert.equal(standingOf(held.days['2030-01-03']), 'held')
  assert.deepEqual(unreadDaysOf(held, ['2030-01-02', '2030-01-03']), [
    '2030-01-03',
  ])
})

test('a day that fails to be read again keeps what it was showing', () => {
  const was = withDayRead(
    heldDaysOf(guideOf('2030-01-02', OPENED), false),
    { kind: 'terrestrial', date: '2030-01-03', turn: 1 },
    [cell('two', 60, 30)],
  )
  const held = withDayUnread(
    was,
    { kind: 'terrestrial', date: '2030-01-03', turn: 1 },
    '番組表を読めませんでした',
  )

  assert.equal(standingOf(held.days['2030-01-03']), 'held')
})

test('the rest of the opened day arriving is not another answer', () => {
  const was = heldDaysOf(guideOf('2030-01-02', OPENED), true)
  const whole = [...OPENED, cell('late', 1200, 60)]
  const held = withGuideRead(was, guideOf('2030-01-02', whole), false)

  assert.equal(held.turn, was.turn)
  assert.equal(held.days['2030-01-02'].programs, whole)
})

test('the same answer read again changes nothing', () => {
  const guide = guideOf('2030-01-02', OPENED)
  const held = heldDaysOf(guide, false)

  assert.equal(withGuideRead(held, guide, false), held)
})

test('a day already held whole is not cut back to the hours the server sends first', () => {
  const whole = [...OPENED, cell('late', 1200, 60)]
  const was = withDayRead(
    heldDaysOf(guideOf('2030-01-02', OPENED), false),
    { kind: 'terrestrial', date: '2030-01-03', turn: 1 },
    whole,
  )
  const days = nextAnswer()
  const held = withGuideRead(was, guideOf('2030-01-03', OPENED, { days }), true)

  assert.equal(held.days['2030-01-03'].programs, whole)
  assert.deepEqual(unreadDaysOf(held, ['2030-01-03']), [])

  const fresh = [...whole]

  assert.equal(
    withGuideRead(held, guideOf('2030-01-03', fresh, { days }), false).days[
      '2030-01-03'
    ].programs,
    fresh,
  )
})

test('the day opened before stays held when the server answers with another', () => {
  const held = withGuideRead(
    heldDaysOf(guideOf('2030-01-02', OPENED), false),
    guideOf('2030-01-03', [cell('two', 60, 30)], { days: nextAnswer() }),
    false,
  )

  assert.equal(held.days['2030-01-02'].programs, OPENED)
})

test('an answer asked for before a newer one is dropped', () => {
  const fresh = [cell('two', 60, 30, { booking: 'r-1' })]
  const was = withGuideRead(
    heldDaysOf(guideOf('2030-01-02', OPENED), false),
    guideOf('2030-01-03', fresh, { days: nextAnswer() }),
    false,
  )
  const asked = { kind: 'terrestrial', date: '2030-01-03', turn: 1 }

  assert.equal(withDayRead(was, asked, [cell('two', 60, 30)]), was)
  assert.equal(withDayUnread(was, asked, '番組表を読めませんでした'), was)
})

test('an answer for the kind shown before is not taken for this one', () => {
  const was = withGuideRead(
    heldDaysOf(guideOf('2030-01-02', OPENED), false),
    guideOf('2030-01-02', [cell('bs', 60, 30)], {
      kind: 'bs',
      days: nextAnswer(),
    }),
    false,
  )

  assert.deepEqual(Object.keys(was.days), ['2030-01-02'])
  assert.equal(
    withDayRead(was, { kind: 'terrestrial', date: '2030-01-03', turn: 2 }, [
      cell('two', 60, 30),
    ]),
    was,
  )
})

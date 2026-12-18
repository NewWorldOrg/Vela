import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  ScrollPace,
  drawnMinutesOf,
  keptLeftOf,
  nearMinutesOf,
  seenMinutesOf,
} from '@/lib/guide-scroll'

const DAY = 24 * 60

test('what is seen runs from below the headings to the foot, and its middle is halfway', () => {
  assert.deepEqual(
    seenMinutesOf({ scrollTop: 1200, clientHeight: 640, headingPx: 40 }, 120),
    { from: 600, to: 900, middle: 750 },
  )
})

test('the hours drawn hold what is seen with room on both sides', () => {
  const drawn = drawnMinutesOf({ from: 3000, to: 3300 }, DAY * 15)

  assert.ok(drawn.from <= 3000 - 360)
  assert.ok(drawn.to >= 3300 + 360)
  assert.ok(drawn.to - drawn.from < DAY * 1.5)
})

test('the hours drawn stay the same while the scroll moves a little', () => {
  assert.deepEqual(
    drawnMinutesOf({ from: 3010, to: 3310 }, DAY * 15),
    drawnMinutesOf({ from: 3030, to: 3330 }, DAY * 15),
  )
})

test('the hours drawn stop at either end', () => {
  assert.equal(drawnMinutesOf({ from: 0, to: 300 }, DAY * 15).from, 0)
  assert.equal(
    drawnMinutesOf({ from: DAY * 15 - 300, to: DAY * 15 }, DAY * 15).to,
    DAY * 15,
  )
})

test('a day is near before it comes into view', () => {
  const near = nearMinutesOf({ from: DAY + 300, to: DAY + 600 })

  assert.ok(near.from < DAY)
  assert.ok(near.to < DAY * 2)
})

test('a scroll is slow enough to read by when it moves less than half a view in a tenth of a second', () => {
  const pace = new ScrollPace()

  assert.equal(pace.slow(0, 0, 700), false)
  assert.equal(pace.slow(60, 50, 700), false)
  assert.equal(pace.slow(120, 100, 700), true)
  assert.equal(pace.slow(240, 200, 700), true)
})

test('a drag that flies past days is never slow enough to read by', () => {
  const pace = new ScrollPace()
  const read = Array.from({ length: 60 }, (_, nth) =>
    pace.slow(nth * 300, nth * 16, 700),
  )

  assert.equal(read.includes(true), false)
})

test('a scroll taken up again after a rest is measured from where it rested', () => {
  const pace = new ScrollPace()

  pace.slow(0, 0, 700)
  pace.slow(20_000, 100, 700)
  pace.rested()

  assert.equal(pace.slow(20_000, 5000, 700), false)
  assert.equal(pace.slow(20_100, 5100, 700), true)
})

const VIEW = { clientWidth: 1046, columnMinPx: 220 }

const columns = (count: number, prefix = 'c') =>
  Array.from({ length: count }, (_, nth) => `${prefix}${nth}`)

test('a column added to the left leaves the column being looked at where it was', () => {
  const before = columns(10)
  const after = ['c0', 'new', ...before.slice(1)]

  assert.equal(
    keptLeftOf({ ...VIEW, before, after, scrollLeft: 4 * 220 + 30 }),
    5 * 220 + 30,
  )
})

test('a column added to the right moves nothing', () => {
  const before = columns(10)

  assert.equal(
    keptLeftOf({ ...VIEW, before, after: [...before, 'new'], scrollLeft: 910 }),
    910,
  )
})

test('at the left edge the grid stays at the left edge', () => {
  const before = columns(10)

  assert.equal(
    keptLeftOf({
      ...VIEW,
      before,
      after: ['c0', 'new', ...before.slice(1)],
      scrollLeft: 0,
    }),
    0,
  )
})

test('a column taken away hands its place to the one before it', () => {
  const before = ['c0', 'sub', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6']

  assert.equal(
    keptLeftOf({
      ...VIEW,
      before,
      after: before.filter((id) => id !== 'sub'),
      scrollLeft: 220 + 100,
    }),
    100,
  )
})

test('columns that had shared out a wide screen are kept by the width they had', () => {
  assert.equal(
    keptLeftOf({
      clientWidth: 1046,
      columnMinPx: 220,
      before: columns(4),
      after: columns(5),
      scrollLeft: 0,
    }),
    0,
  )
})

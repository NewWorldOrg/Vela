export const DAY_STARTS_AT_HOUR = 4

export const JST_OFFSET_MS = 9 * 60 * 60 * 1000

export const WINDOW_HOURS = 24

export function broadcastDateOf(at: Date): string {
  const shifted = new Date(
    at.getTime() + JST_OFFSET_MS - DAY_STARTS_AT_HOUR * 60 * 60 * 1000,
  )

  return shifted.toISOString().slice(0, 10)
}

export function windowStartOf(date: string): Date {
  return new Date(
    new Date(`${date}T00:00:00Z`).getTime() +
      DAY_STARTS_AT_HOUR * 60 * 60 * 1000 -
      JST_OFFSET_MS,
  )
}

export function nowMinOf(now: Date, windowStart: Date): number | undefined {
  const into = now.getTime() - windowStart.getTime()

  if (into < 0 || into >= WINDOW_HOURS * 60 * 60 * 1000) {
    return undefined
  }

  return Math.floor(into / 60_000)
}

export function isOnAir(
  program: { startMin: number; durationMin: number },
  nowMin: number | undefined,
): boolean {
  if (nowMin === undefined) {
    return false
  }

  return (
    program.startMin <= nowMin &&
    nowMin < program.startMin + program.durationMin
  )
}

export function openingScrollTopOf(
  nowMin: number | undefined,
  hourPx: number,
  viewPx: number,
): number {
  if (nowMin === undefined) {
    return 0
  }

  return Math.max(0, (nowMin / 60) * hourPx - viewPx / 2)
}

export interface GuideOpensAt {
  minute: number
  centred: boolean
}

export function scrollTopFor(
  at: GuideOpensAt,
  hourPx: number,
  viewPx: number,
): number {
  return at.centred
    ? openingScrollTopOf(at.minute, hourPx, viewPx)
    : (at.minute / 60) * hourPx
}

export const NOW_LINE_THICKNESS_PX = 2

export function nowLineTopOf(
  nowMin: number,
  hourRem: number,
  windowHours: number,
): string {
  return `min(${(nowMin / 60) * hourRem}rem, calc(${windowHours * hourRem}rem - ${NOW_LINE_THICKNESS_PX}px))`
}

export function openingScrollScriptOf(
  nowMin: number,
  hourRem: number,
  centred = true,
): string {
  const nowRem = (nowMin / 60) * hourRem
  const above = centred ? '(s.clientHeight-h)/2' : '0'

  return `(function(s){var r=16;try{r=parseFloat(getComputedStyle(document.documentElement).fontSize)||16}catch(e){}var h=s.querySelector('[data-guide-heading]');h=h&&h.parentElement?h.parentElement.offsetHeight:0;var d=s.querySelector('[data-guide-days]');d=d&&d.offsetTop||0;s.scrollTop=Math.max(0,${nowRem}*r+d-${above})})(document.currentScript.closest('[data-guide-scroll]'))`
}

export interface GuideService {
  networkId: number
  serviceId: number
}

export type GuideRelationKind = 'shared' | 'relayed' | 'moved'

export interface GuideRelation extends GuideService {
  kind: GuideRelationKind
}

export function sharesWith(
  broadcast: { related: readonly GuideRelation[] },
  service: GuideService,
): boolean {
  return broadcast.related.some(
    (relation) =>
      relation.kind === 'shared' &&
      relation.networkId === service.networkId &&
      relation.serviceId === service.serviceId,
  )
}

export interface GuideRun {
  startsAt: string
  endsAt?: string
}

export interface SettledGuide<S, B> {
  services: { service: S; sub: boolean; whole: S }[]
  carried: { service: S; broadcast: B }[]
}

export function servicesSettled<
  S extends GuideService,
  B extends GuideService & GuideRun & { related: readonly GuideRelation[] },
>(services: readonly S[], broadcasts: readonly B[]): SettledGuide<S, B> {
  const wholes = wholeServicesOf(services)
  const drawn: { service: S; sub: boolean; whole: S }[] = []
  const carried: { service: S; broadcast: B }[] = []

  for (const service of services) {
    const own = broadcasts.filter((broadcast) => isOf(broadcast, service))
    const shared = broadcasts.filter(
      (broadcast) =>
        !isOf(broadcast, service) &&
        sharesWith(broadcast, service) &&
        !own.some((mine) => runsOver(mine, broadcast)),
    )
    const whole = wholes.get(service.networkId)

    drawn.push({
      service,
      sub: whole !== undefined && whole.serviceId !== service.serviceId,
      whole: whole ?? service,
    })
    carried.push(
      ...[...own, ...shared].map((broadcast) => ({ service, broadcast })),
    )
  }

  return { services: drawn, carried }
}

function isOf(broadcast: GuideService, service: GuideService): boolean {
  return (
    broadcast.networkId === service.networkId &&
    broadcast.serviceId === service.serviceId
  )
}

function runsOver(one: GuideRun, other: GuideRun): boolean {
  const [from, to] = runOf(one)
  const [start, end] = runOf(other)

  return from === start || (from < end && start < to)
}

function runOf(run: GuideRun): [number, number] {
  const from = new Date(run.startsAt).getTime()

  return [
    from,
    run.endsAt === undefined ? from : new Date(run.endsAt).getTime(),
  ]
}

function wholeServicesOf<S extends GuideService>(
  services: readonly S[],
): Map<number, S> {
  const wholes = new Map<number, S>()

  for (const service of services) {
    const whole = wholes.get(service.networkId)

    if (!whole || service.serviceId < whole.serviceId) {
      wholes.set(service.networkId, service)
    }
  }

  return wholes
}

export interface GuideSpan {
  startMin: number
  durationMin: number
}

export interface FoldableColumn {
  id: string
  sub?: boolean
  whole?: string
}

export interface FoldableCell {
  channelId: string
  startMin: number
  durationMin: number
  title: string
}

export interface FoldedGuide<C, P> {
  channels: C[]
  programs: P[]
}

function drawnAs(cell: FoldableCell): string {
  return `${cell.startMin}|${cell.durationMin}|${cell.title}`
}

export function foldedGuideOf<C extends FoldableColumn, P extends FoldableCell>(
  channels: readonly C[],
  programs: readonly P[],
): FoldedGuide<C, P> {
  const drawnOn = new Map<string, Set<string>>()

  for (const cell of programs) {
    const column = drawnOn.get(cell.channelId)

    if (column) {
      column.add(drawnAs(cell))
    } else {
      drawnOn.set(cell.channelId, new Set([drawnAs(cell)]))
    }
  }

  const splitFrom = new Map<string, string>()

  for (const channel of channels) {
    if (channel.sub && channel.whole && channel.whole !== channel.id) {
      splitFrom.set(channel.id, channel.whole)
    }
  }

  const kept = programs.filter((cell) => {
    const whole = splitFrom.get(cell.channelId)

    return whole === undefined || !drawnOn.get(whole)?.has(drawnAs(cell))
  })

  return {
    channels: channels.filter(
      (channel) =>
        !splitFrom.has(channel.id) ||
        kept.some((cell) => cell.channelId === channel.id),
    ),
    programs: kept,
  }
}

export interface GuideCell extends FoldableCell {
  id: string
}

export interface GuidePiece<P> {
  program: P
  column: number
  span: number
  startMin: number
  durationMin: number
  head: boolean
}

export interface GuideGroup<C, P> {
  first: number
  columns: C[]
  pieces: GuidePiece<P>[]
}

export interface GuideLayout<C, P> {
  channels: C[]
  groups: GuideGroup<C, P>[]
  foldable: boolean
}

interface GuideRunOfColumns {
  column: number
  span: number
}

function endOf(span: GuideSpan): number {
  return span.startMin + span.durationMin
}

function overlaps(one: GuideSpan, other: GuideSpan): boolean {
  return (
    one.startMin === other.startMin ||
    (one.startMin < endOf(other) && other.startMin < endOf(one))
  )
}

function nameOf(cell: FoldableCell): string {
  return cell.title.normalize('NFKC')
}

class SpansInOrder<S extends GuideSpan> {
  private readonly spans: readonly S[]

  private readonly endsBy: number[] = []

  constructor(spans: readonly S[]) {
    this.spans = [...spans].sort((one, other) => one.startMin - other.startMin)

    let reached = -Infinity

    for (const span of this.spans) {
      reached = Math.max(reached, endOf(span))
      this.endsBy.push(reached)
    }
  }

  around(span: GuideSpan): S[] {
    const found: S[] = []

    for (
      let nth = this.firstEndingFrom(span.startMin);
      nth < this.spans.length && this.spans[nth].startMin <= endOf(span);
      nth++
    ) {
      if (endOf(this.spans[nth]) >= span.startMin) {
        found.push(this.spans[nth])
      }
    }

    return found
  }

  private firstEndingFrom(minute: number): number {
    let low = 0
    let high = this.endsBy.length

    while (low < high) {
      const middle = (low + high) >> 1

      if (this.endsBy[middle] < minute) {
        low = middle + 1
      } else {
        high = middle
      }
    }

    return low
  }
}

function isSplit<P extends GuideCell>(
  program: P,
  station: SpansInOrder<P>,
): boolean {
  return !station
    .around(program)
    .some(
      (mine) =>
        overlaps(mine, program) &&
        (mine.id === program.id || nameOf(mine) === nameOf(program)),
    )
}

function carriedOn<P extends FoldableCell>(
  programs: readonly P[],
): Map<string, P[]> {
  const carried = new Map<string, P[]>()

  for (const program of programs) {
    const held = carried.get(program.channelId)

    if (held) {
      held.push(program)
    } else {
      carried.set(program.channelId, [program])
    }
  }

  return carried
}

function runsOf(
  lanes: readonly (readonly GuideSpan[])[],
  from: number,
  to: number,
): GuideRunOfColumns[] {
  const runs: GuideRunOfColumns[] = [{ column: 0, span: 1 }]

  for (const [nth, lane] of lanes.entries()) {
    const column = nth + 1
    const last = runs[runs.length - 1]

    if (lane.some((split) => split.startMin < to && endOf(split) > from)) {
      continue
    }

    if (last.column + last.span === column) {
      last.span += 1
    } else {
      runs.push({ column, span: 1 })
    }
  }

  return runs
}

function sameRuns(
  one: readonly GuideRunOfColumns[],
  other: readonly GuideRunOfColumns[],
): boolean {
  return (
    one.length === other.length &&
    one.every(
      (run, nth) =>
        run.column === other[nth].column && run.span === other[nth].span,
    )
  )
}

function piecesCutFrom<P extends GuideSpan>(
  program: P,
  lanes: readonly (readonly GuideSpan[])[],
): GuidePiece<P>[] {
  const end = endOf(program)
  const cuts = [
    ...new Set([
      program.startMin,
      end,
      ...lanes
        .flat()
        .flatMap((split) => [split.startMin, endOf(split)])
        .filter((at) => at > program.startMin && at < end),
    ]),
  ].sort((one, other) => one - other)
  const pieces: GuidePiece<P>[] = []
  const lay = (runs: readonly GuideRunOfColumns[], from: number, to: number) =>
    pieces.push(
      ...runs.map((run) => ({
        program,
        column: run.column,
        span: run.span,
        startMin: from,
        durationMin: to - from,
        head: run.column === 0 && from === program.startMin,
      })),
    )

  if (cuts.length < 2) {
    lay([{ column: 0, span: 1 }], program.startMin, program.startMin)

    return pieces
  }

  let runs = runsOf(lanes, cuts[0], cuts[1])
  let from = cuts[0]

  for (let nth = 1; nth + 1 < cuts.length; nth++) {
    const next = runsOf(lanes, cuts[nth], cuts[nth + 1])

    if (!sameRuns(next, runs)) {
      lay(runs, from, cuts[nth])
      from = cuts[nth]
      runs = next
    }
  }

  lay(runs, from, end)

  return pieces
}

function piecesOf<P extends GuideSpan>(
  own: readonly P[],
  lanes: readonly (readonly P[])[],
): GuidePiece<P>[] {
  const inOrder = lanes.map((lane) => new SpansInOrder(lane))

  return [
    ...own.flatMap((program) =>
      piecesCutFrom(
        program,
        inOrder.map((lane) => lane.around(program)),
      ),
    ),
    ...lanes.flatMap((lane, nth) =>
      lane.map((split) => ({
        program: split,
        column: nth + 1,
        span: 1,
        startMin: split.startMin,
        durationMin: split.durationMin,
        head: true,
      })),
    ),
  ].sort(
    (one, other) => one.column - other.column || one.startMin - other.startMin,
  )
}

export const NONE_SHOWN_BEFORE: ReadonlySet<string> = new Set()

export function guideLayoutOf<C extends FoldableColumn, P extends GuideCell>(
  channels: readonly C[],
  programs: readonly P[],
  folded: boolean,
  shownBefore: ReadonlySet<string> = NONE_SHOWN_BEFORE,
): GuideLayout<C, P> {
  const listed = new Set(channels.map((channel) => channel.id))
  const stationOf = (channel: C): string | undefined =>
    channel.sub &&
    channel.whole !== undefined &&
    channel.whole !== channel.id &&
    listed.has(channel.whole)
      ? channel.whole
      : undefined
  const carried = carriedOn(programs)
  const splits = new Map<string, P[]>()
  const stations = new Map<string, SpansInOrder<P>>()
  const inOrderOn = (station: string): SpansInOrder<P> => {
    const known =
      stations.get(station) ?? new SpansInOrder(carried.get(station) ?? [])

    stations.set(station, known)

    return known
  }

  for (const channel of channels) {
    const station = stationOf(channel)
    const split =
      station === undefined
        ? []
        : (carried.get(channel.id) ?? []).filter((program) =>
            isSplit(program, inOrderOn(station)),
          )

    if (split.length > 0) {
      splits.set(channel.id, split)
    }
  }

  const groups: GuideGroup<C, P>[] = []
  let first = 0

  for (const station of channels) {
    if (stationOf(station) !== undefined) {
      continue
    }

    const subs = folded
      ? []
      : channels.filter(
          (channel) =>
            stationOf(channel) === station.id &&
            (splits.has(channel.id) || shownBefore.has(channel.id)),
        )

    groups.push({
      first,
      columns: [station, ...subs],
      pieces: piecesOf(
        carried.get(station.id) ?? [],
        subs.map((sub) => splits.get(sub.id) ?? []),
      ),
    })
    first += subs.length + 1
  }

  return {
    channels: groups.flatMap((group) => group.columns),
    groups,
    foldable:
      splits.size > 0 ||
      channels.some(
        (channel) =>
          stationOf(channel) !== undefined && shownBefore.has(channel.id),
      ),
  }
}

export interface ShownColumns {
  kind: string
  ids: ReadonlySet<string>
}

export function withColumnsShown(
  before: ShownColumns,
  kind: string,
  columns: readonly FoldableColumn[],
): ShownColumns {
  const known = before.kind === kind ? before.ids : NONE_SHOWN_BEFORE
  const subs = columns.filter((column) => column.sub && !known.has(column.id))

  return before.kind === kind && subs.length === 0
    ? before
    : { kind, ids: new Set([...known, ...subs.map((column) => column.id)]) }
}

export type BookingMark = 'booked' | 'recording' | 'conflict'

export function bookingMarkOf(
  booking: { standing: string } | undefined,
): BookingMark | undefined {
  if (booking === undefined) {
    return undefined
  }

  if (booking.standing === 'recording' || booking.standing === 'conflict') {
    return booking.standing
  }

  return 'booked'
}

export interface GuideRelated {
  key: string
  kind: GuideRelationKind
  channelId: string
  shadow: boolean
}

export type RelationDestination =
  | { to: 'programme'; key: string }
  | { to: 'live'; channelId: string }
  | { to: 'nowhere' }

export function relationDestinationOf(
  related: GuideRelated,
  onAir: boolean,
): RelationDestination {
  if (related.kind !== 'shared' && !related.shadow) {
    return { to: 'programme', key: related.key }
  }

  return onAir
    ? { to: 'live', channelId: related.channelId }
    : { to: 'nowhere' }
}

export function primaryKeyOfShadow(
  shadow: { related: readonly (GuideRelation & { eventId: number })[] },
  isShadow: (key: string) => boolean | undefined,
): string | undefined {
  for (const relation of shadow.related) {
    if (relation.kind !== 'shared') {
      continue
    }

    const key = `${relation.networkId}-${relation.serviceId}-${relation.eventId}`

    if (isShadow(key) === false) {
      return key
    }
  }

  return undefined
}

export const GUTTER_PX = 46

export const GUTTER_WIDTH = `calc(${GUTTER_PX} * var(--px))`

const SEAM_SLACK_PX = 1

export interface OpeningSeam {
  top: number
  line: boolean
}

export function openingSeamOf({
  nowMin,
  hourPx,
  scrollTop,
  headingPx,
  viewPx,
}: {
  nowMin: number | undefined
  hourPx: number
  scrollTop: number
  headingPx: number
  viewPx: number
}): OpeningSeam {
  const middle = (headingPx + viewPx) / 2

  if (nowMin !== undefined) {
    const top = headingPx + (nowMin / 60) * hourPx - scrollTop

    if (Math.abs(top - middle) <= SEAM_SLACK_PX) {
      return { top, line: true }
    }
  }

  return { top: middle, line: false }
}

export const COLUMN_MIN_REM = 13.75

export function gridMinWidthOf(columns: number): string {
  return `calc(${GUTTER_WIDTH} + ${columns * COLUMN_MIN_REM}rem)`
}

export const COLUMNS_DRAWN_BEFORE_MEASURING = 12

export const COLUMNS_DRAWN_AROUND = 2

export interface ColumnRange {
  from: number
  to: number
}

export interface GuideScroll {
  scrollLeft: number
  clientWidth: number
  scrollWidth: number
}

export function columnsBeforeMeasuringOf(columns: number): ColumnRange {
  return { from: 0, to: Math.min(columns, COLUMNS_DRAWN_BEFORE_MEASURING) }
}

export function drawnColumnsOf(
  view: GuideScroll,
  columns: number,
): ColumnRange {
  const width = (view.scrollWidth - GUTTER_PX) / columns

  if (columns <= 0 || !(width > 0) || view.clientWidth <= GUTTER_PX) {
    return columnsBeforeMeasuringOf(Math.max(0, columns))
  }

  const first = Math.min(
    columns - 1,
    Math.max(0, Math.floor(view.scrollLeft / width)),
  )
  const pastLast = Math.ceil(
    (view.scrollLeft + view.clientWidth - GUTTER_PX) / width,
  )

  return {
    from: Math.max(0, first - COLUMNS_DRAWN_AROUND),
    to: Math.min(columns, Math.max(first + 1, pastLast) + COLUMNS_DRAWN_AROUND),
  }
}

export function groupIsDrawn(
  range: ColumnRange,
  first: number,
  columns: number,
): boolean {
  return range.from < first + columns && first < range.to
}

export function joinedColumnsOf(
  one: ColumnRange,
  other: ColumnRange,
): ColumnRange {
  return {
    from: Math.min(one.from, other.from),
    to: Math.max(one.to, other.to),
  }
}

export function grownColumnsOf(
  range: ColumnRange,
  columns: number,
): ColumnRange {
  return {
    from: Math.max(0, range.from - 1),
    to: Math.min(columns, range.to + 1),
  }
}

export function holdsEveryColumn(range: ColumnRange, columns: number): boolean {
  return range.from <= 0 && range.to >= columns
}

export interface MinuteRange {
  from: number
  to: number
}

export function wholeDayOf<
  P extends { id: string; channelId: string; startMin: number },
>(opening: readonly P[], rest: readonly P[]): P[] {
  const opened = new Set(opening.map((cell) => `${cell.channelId}|${cell.id}`))

  return [
    ...opening,
    ...rest.filter((cell) => !opened.has(`${cell.channelId}|${cell.id}`)),
  ].sort((one, other) => one.startMin - other.startMin)
}

export const HOURS_DRAWN_BEFORE_MEASURING = 12

export function minutesBeforeMeasuringOf(
  nowMin: number | undefined,
  windowMin: number,
): MinuteRange {
  const span = HOURS_DRAWN_BEFORE_MEASURING * 60

  if (windowMin <= span) {
    return { from: 0, to: windowMin }
  }

  const from = Math.min(Math.max(0, (nowMin ?? 0) - span / 2), windowMin - span)

  return { from, to: from + span }
}

export function fallsWithin(
  range: MinuteRange,
  span: { startMin: number; durationMin: number },
): boolean {
  return (
    span.startMin < range.to && span.startMin + span.durationMin > range.from
  )
}

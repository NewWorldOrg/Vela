import type { ComponentProps, CSSProperties } from 'react'
import { useEffect, useState } from 'react'
import type { Meta, StoryObj } from '@storybook/nextjs'
import { getRouter } from '@storybook/nextjs/navigation.mock'
import { SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import {
  expect,
  screen,
  spyOn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import {
  captionCanvasPayload,
  captionPayload,
  endingPayload,
  frameOf,
  progressPayload,
  refusalPayload,
  type LiveRefusal,
  type LiveRefusalDetail,
  type LiveStartup,
  type LiveSupplyEnd,
  type TranscodeCeiling,
} from '@/lib/live-wire'
import { afterTheArrival } from '@/stories/after-the-arrival'
import { askedForLessMotion } from '@/stories/asked-for-less-motion'
import { slidOutWhole } from '@/stories/slid-out-whole'
import {
  AN_IPAD,
  browsingAs,
  handedTo,
  namedWithTheTicket,
  openTheHandoverMenu,
  pressInTheHandoverMenu,
  waysToHandOver,
  whatIsHanded,
  whatWasCopied,
  whereItLeftFor,
} from '@/stories/handed-over'
import type { AudioMode } from '@/repository/announced'
import type { LiveScreen } from '@/repository/live'
import type { TicketWrite } from '@/repository/tickets'
import type { LiveBacklog } from '@/repository/live-sessions'
import {
  LIVE_CHANNEL_FIXTURES,
  LIVE_LONG_WORDS_FIXTURE,
  LIVE_NOW_FIXTURE,
  LIVE_PROFILE_FIXTURES,
  LIVE_PROFILE_FIXTURES_EVERY_FORMAT,
  LIVE_PROFILE_FIXTURES_SOFTWARE,
  LIVE_SCREEN_FIXTURE,
} from '@/repository/live.fixtures'
import { FORMAT_COOKIE } from '@/lib/playback-format'
import {
  PLAYS_AV1_IN_SOFTWARE,
  PLAYS_EVERY_FORMAT_LIGHTLY,
  PLAYS_ONLY_H264,
  TAKES_EVERY_TYPE,
  answeringWhenTold,
} from '@/stories/fixtures/format-probes'
import {
  LIVE_CHANNELS_FOLDED,
  LIVE_SUB_CHANNELS_FOLDED,
  cookieIn,
  forgettingCookie,
  storingCookie,
} from '@/lib/stored-flag'
import {
  CAPTION_CANVAS_FIXTURE,
  CAPTION_PICTURE_FIXTURE,
} from '@/stories/fixtures/captions'
import { STILL_FIXTURE, STILL_FIXTURE_SIZE } from '@/stories/fixtures/stills'
import type { AskBacklog, LiveSocket, OpenSocket } from '@/lib/live-session'
import { LiveView } from '@/components/live/live-view'
import type { OpenPlaylist } from '@/lib/live-playlist'
import { CAPTION_STYLE_COOKIE } from '@/lib/caption-style'
import type { TakeCapture } from '@/lib/take-capture'
import { inTheApp } from '@/stories/frames'
import { withoutAMediaSource } from '@/stories/fixtures/without-a-media-source'
import { fillsTheWindowWithoutElementFullscreen } from '@/stories/fills-the-window'
import {
  noNameStaysAfterTheFaceCloses,
  tabNamesTheGear,
} from '@/stories/names-after-a-face'
import { saying } from '@/stories/saying'

class ScriptedSocket implements LiveSocket {
  binaryType: BinaryType = 'blob'
  readyState = 0
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  readonly sent: Uint8Array[] = []

  constructor(
    readonly href: string,
    script: (socket: ScriptedSocket) => void,
  ) {
    setTimeout(() => {
      this.readyState = 1
      this.onopen?.(new Event('open'))
      script(this)
    }, 0)
  }

  send(data: ArrayBuffer | ArrayBufferView) {
    this.sent.push(
      data instanceof ArrayBuffer
        ? new Uint8Array(data)
        : new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
    )
  }

  close(code = 1000) {
    this.drop(code)
  }

  say(frame: Uint8Array) {
    const copy = frame.slice()

    this.onmessage?.(new MessageEvent('message', { data: copy.buffer }))
  }

  drop(code: number) {
    if (this.readyState === 3) {
      return
    }

    this.readyState = 3
    this.onclose?.(new CloseEvent('close', { code }))
  }
}

const opened: ScriptedSocket[] = []

function scripted(script: (socket: ScriptedSocket) => void): OpenSocket {
  return (href) => {
    const socket = new ScriptedSocket(href, script)

    opened.push(socket)

    return socket
  }
}

function progress(startup: LiveStartup): Uint8Array {
  return frameOf('control', 0, progressPayload(startup))
}

const SECURED: LiveStartup = { tunerSecured: 496, transcoderStarted: 511 }

const LOCKED: LiveStartup = { ...SECURED, channelLocked: 751 }

const starting = scripted((socket) => {
  socket.say(progress(SECURED))
  setTimeout(() => socket.say(progress(LOCKED)), 255)
})

const securing = scripted((socket) => socket.say(progress(SECURED)))

function refusing(
  refusal: LiveRefusal,
  over: { ceiling?: TranscodeCeiling; detail?: LiveRefusalDetail } = {},
) {
  return scripted((socket) => {
    socket.say(frameOf('control', 0, refusalPayload(refusal, over)))
    socket.drop(1008)
  })
}

function ending(why: LiveSupplyEnd) {
  return scripted((socket) => {
    socket.say(frameOf('control', 0, endingPayload(why)))
    socket.drop(1000)
  })
}

const dropping = scripted((socket) => socket.drop(1006))

const droppingOnce = scripted((socket) => {
  if (opened.length === 1) {
    socket.drop(1006)
  } else {
    socket.say(progress(SECURED))
  }
})

const PICTURED = frameOf(
  'picture',
  0,
  new Uint8Array([0, 0, 0, 8, 0x6d, 0x6f, 0x6f, 0x66]),
)

const stalling = scripted((socket) => {
  socket.say(progress(LOCKED))
  socket.say(PICTURED)
})

const CAPTION_CANVAS = frameOf(
  'captionHeader',
  0,
  captionCanvasPayload(CAPTION_CANVAS_FIXTURE),
)

const CAPTION_SHOWN = frameOf(
  'caption',
  0,
  captionPayload(CAPTION_PICTURE_FIXTURE),
)

const CAPTION_CLEARED = frameOf('caption', 0, new Uint8Array(0))

const captioned = scripted((socket) => {
  socket.say(progress(SECURED))
  socket.say(CAPTION_CANVAS)
  socket.say(CAPTION_SHOWN)
})

const STILL = frameOf('still', 0, STILL_FIXTURE)

const stillFirst = scripted((socket) => {
  socket.say(progress(LOCKED))
  socket.say(STILL)
})

const stillUnderACaption = scripted((socket) => {
  socket.say(progress(SECURED))
  socket.say(STILL)
  socket.say(CAPTION_CANVAS)
  socket.say(CAPTION_SHOWN)
})

const stillOnTheFirstWireOnly = scripted((socket) => {
  socket.say(progress(LOCKED))

  if (opened.length === 1) {
    socket.say(STILL)
  }
})

const uncaptioned = scripted((socket) => {
  socket.say(progress(SECURED))
  socket.say(CAPTION_CANVAS)
  socket.say(CAPTION_SHOWN)
  socket.say(CAPTION_CLEARED)
})

const HEADERLESS = frameOf(
  'pictureHeader',
  0,
  new Uint8Array([0, 0, 0, 8, 0x66, 0x74, 0x79, 0x70]),
)

const undecodable = scripted((socket) => socket.say(HEADERLESS))

function box(type: string, ...payload: (Uint8Array | number[])[]): Uint8Array {
  const parts = payload.map((part) =>
    part instanceof Uint8Array ? part : new Uint8Array(part),
  )
  const bytes = new Uint8Array(
    8 + parts.reduce((sum, part) => sum + part.length, 0),
  )

  new DataView(bytes.buffer).setUint32(0, bytes.length)
  bytes.set(
    [...type].map((char) => char.charCodeAt(0)),
    4,
  )

  let at = 8

  for (const part of parts) {
    bytes.set(part, at)
    at += part.length
  }

  return bytes
}

const CODECS_BUT_NO_TRACK = frameOf(
  'pictureHeader',
  0,
  box(
    'moov',
    box(
      'trak',
      box(
        'mdia',
        box(
          'minf',
          box(
            'stbl',
            box(
              'stsd',
              [0, 0, 0, 0, 0, 0, 0, 1],
              box('avc1', new Uint8Array(78), box('avcC', [1, 0x64, 0, 0x1f])),
            ),
          ),
        ),
      ),
    ),
  ),
)

const unappendable = scripted((socket) => {
  socket.say(progress(SECURED))
  socket.say(CODECS_BUT_NO_TRACK)
})

const closingCleanly = scripted((socket) => socket.drop(1000))

const nothingToWatch = () => {
  throw new Error('no channel was chosen, so no wire is opened')
}

const stillSignedIn = async () => false

const probed: string[] = []

const probing = async () => {
  probed.push('whether the session is still ours')

  return false
}

const signedOut = async () => true

const theProbe: { answers?: (signedOut: boolean) => void } = {}

const answeredLater = () =>
  new Promise<boolean>((settle) => {
    theProbe.answers = settle
  })

const uncounted: AskBacklog = async () => undefined

function losing(lostOnTheWayIn: number): AskBacklog {
  return async () => ({
    dropped: 18,
    queued: 0,
    droppedByThoseStillWatching: 12,
    lostOnTheWayIn,
  })
}

function counting(dropped: number[]): AskBacklog {
  let asked = 0

  return async () => {
    const read: LiveBacklog = {
      dropped: dropped[Math.min(asked, dropped.length - 1)],
      queued: 0,
    }

    asked += 1

    return read
  }
}

const A_TICKET = 'Kk3Zq7Xm-a-ticket-that-lapses-in-thirty-secs'

async function ticketed(): Promise<TicketWrite> {
  return {
    state: 'ok',
    ticket: { inTheClear: A_TICKET, lapsesAt: '2026-08-08T12:04:30Z' },
  }
}

async function refusingTheTicket(): Promise<TicketWrite> {
  return {
    state: 'refused',
    message:
      'このチャンネルは一覧にないため、外部プレイヤーの札を発行できませんでした。',
  }
}

async function noLongerSignedIn(): Promise<TicketWrite> {
  return { state: 'unauthenticated' }
}

async function neverReachingTheServer(): Promise<TicketWrite> {
  throw new TypeError('Failed to fetch')
}

const CHOSEN: LiveScreen = LIVE_SCREEN_FIXTURE

const UNCHOSEN: LiveScreen = { ...LIVE_SCREEN_FIXTURE, watching: undefined }

const LONG_WORDS: LiveScreen = LIVE_LONG_WORDS_FIXTURE

const LONG_WORDS_UNCHOSEN: LiveScreen = {
  ...LIVE_LONG_WORDS_FIXTURE,
  watching: undefined,
}

const IN_TWO_LANGUAGES: LiveScreen = {
  ...CHOSEN,
  watching: {
    ...CHOSEN.watching!,
    channel: {
      ...CHOSEN.watching!.channel,
      now: { ...CHOSEN.watching!.channel.now!, sounds: 2 },
    },
  },
}

function following(nth: number, sounds: number): LiveScreen {
  return {
    ...IN_TWO_LANGUAGES,
    watching: {
      ...IN_TWO_LANGUAGES.watching!,
      channel: {
        ...IN_TWO_LANGUAGES.watching!.channel,
        now: {
          ...IN_TWO_LANGUAGES.watching!.channel.now!,
          id: `${IN_TWO_LANGUAGES.watching!.channel.now!.id}-${nth}`,
          sounds,
        },
      },
    },
  }
}

function airing(nth: number, sounds: number, audio: AudioMode): LiveScreen {
  return {
    ...CHOSEN,
    watching: {
      ...CHOSEN.watching!,
      channel: {
        ...CHOSEN.watching!.channel,
        now: {
          ...CHOSEN.watching!.channel.now!,
          id: `${CHOSEN.watching!.channel.now!.id}-${nth}`,
          sounds,
          audio,
        },
      },
    },
  }
}

const BILINGUAL_ON_ONE_SOUND = airing(0, 1, 'dualMono')

const STEREO_ON_ONE_SOUND = airing(0, 1, 'stereo')

const BILINGUAL_BESIDE_A_SECOND_SOUND = airing(0, 2, 'dualMono')

const STEREO_ON_TWO_SOUNDS = airing(0, 2, 'stereo')

const MANY: LiveScreen = {
  ...LIVE_SCREEN_FIXTURE,
  channels: Array.from({ length: 34 }, (unused, nth) => ({
    ...LIVE_CHANNEL_FIXTURES[nth % LIVE_CHANNEL_FIXTURES.length],
    id: nth === 0 ? LIVE_CHANNEL_FIXTURES[0].id : `32800-${2000 + nth}`,
    serviceId: 2000 + nth,
    no: `${nth + 1}`,
    kind: 'terrestrial' as const,
    sub: false,
    whole: undefined,
  })),
}

const CENTRAL = LIVE_CHANNEL_FIXTURES[3]

const ANSWERS: Record<string, LiveScreen> = {
  [CHOSEN.watching!.channel.id]: CHOSEN,
  [CENTRAL.id]: {
    ...CHOSEN,
    watching: { ...CHOSEN.watching!, channel: CENTRAL },
  },
}

const HARNESS_BUTTON: CSSProperties = {
  minWidth: '48px',
  minHeight: '48px',
  padding: '0 12px',
  background: '#ffffff',
  color: '#111111',
  border: '1px solid #111111',
  borderRadius: '4px',
}

function harnessButton(shut: boolean): CSSProperties {
  return { ...HARNESS_BUTTON, cursor: shut ? 'not-allowed' : 'pointer' }
}

function Wandering(args: ComponentProps<typeof LiveView>) {
  const [visited, setVisited] = useState<string[]>([
    CHOSEN.watching!.channel.id,
  ])
  const [at, setAt] = useState(0)
  const [answered, setAnswered] = useState(CHOSEN.watching!.channel.id)

  getRouter().push.mockImplementation((href: string) => {
    const ch = new URLSearchParams(href.slice(href.indexOf('?') + 1)).get('ch')

    if (ch === null) {
      return
    }

    setVisited((kept) => [...kept.slice(0, at + 1), ch])
    setAt((standing) => standing + 1)
  })

  return (
    <SearchParamsContext.Provider
      value={new URLSearchParams({ ch: visited[at] })}
    >
      <div style={{ display: 'flex', gap: '12px', padding: '16px' }}>
        <button
          type="button"
          style={harnessButton(at === 0)}
          disabled={at === 0}
          onClick={() => setAt((standing) => standing - 1)}
        >
          ブラウザの戻る
        </button>
        <button
          type="button"
          style={harnessButton(answered === visited[at])}
          disabled={answered === visited[at]}
          onClick={() => setAnswered(visited[at])}
        >
          答えが届く
        </button>
      </div>
      <LiveView {...args} screen={ANSWERS[answered]} />
    </SearchParamsContext.Provider>
  )
}

function Choosing({
  from,
  answers = ANSWERS,
  ...args
}: ComponentProps<typeof LiveView> & {
  from: string | null
  answers?: Record<string, LiveScreen>
}) {
  const [asked, setAsked] = useState(from)
  const [going, setGoing] = useState<string | null>(null)

  getRouter().push.mockImplementation((href: string) => {
    setGoing(new URLSearchParams(href.slice(href.indexOf('?') + 1)).get('ch'))
  })

  return (
    <SearchParamsContext.Provider
      value={new URLSearchParams(asked === null ? undefined : { ch: asked })}
    >
      <div style={{ display: 'flex', gap: '12px', padding: '16px' }}>
        <button
          type="button"
          style={harnessButton(going === null)}
          disabled={going === null}
          onClick={() => {
            setAsked(going)
            setGoing(null)
          }}
        >
          答えが届く
        </button>
      </div>
      <LiveView {...args} screen={asked === null ? UNCHOSEN : answers[asked]} />
    </SearchParamsContext.Provider>
  )
}

const meta = {
  title: 'Screens/ライブ/ライブ',
  component: LiveView,
  parameters: {
    layout: 'fullscreen',
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/live', query: { ch: '32736-1024' } },
    },
  },
  args: {
    screen: CHOSEN,
    onTakeTicket: ticketed,
    clockHeldAt: new Date(LIVE_NOW_FIXTURE),
    openSocket: starting,
    askSignedOut: stillSignedIn,
    askBacklog: uncounted,
    onRecord: recordIt,
    onTakeTheRecordingBack: takeItBack,
  },
  decorators: [inTheApp],
  beforeEach: () => {
    opened.length = 0
    probed.length = 0
    theProbe.answers = undefined
    document.cookie = forgettingCookie(LIVE_CHANNELS_FOLDED)
    document.cookie = forgettingCookie(LIVE_SUB_CHANNELS_FOLDED)
    document.cookie = forgettingCookie(FORMAT_COOKIE)
  },
} satisfies Meta<typeof LiveView>

export default meta
type Story = StoryObj<typeof meta>

export const 選局前: Story = {
  args: { screen: UNCHOSEN },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const canvas = within(canvasElement)

    await expect(canvas.queryByText('生放送')).toBeNull()
    await expect(canvas.getByRole('heading', { level: 1 })).toHaveTextContent(
      'ライブ',
    )
    await expect(
      canvasElement.querySelector('[data-slot="live-player"]'),
    ).toBeNull()
    await expect(
      canvas.queryByRole('button', { name: '外部プレイヤーで再生' }),
    ).toBeNull()
    await expect(
      canvasElement.querySelector('[data-slot="channel-grid"]'),
    ).toBeVisible()

    await expect(canvas.getAllByText('ニュースの視点9')[0]).toBeVisible()
    await expect(canvas.getAllByText('21:00 – 22:00')[0]).toBeVisible()
    await expect(canvas.getAllByText(/クローズアップ列島/)[0]).toBeVisible()

    await expect(
      canvasElement.querySelector('[data-slot="screen-main"]'),
    ).toHaveAttribute('data-width', 'default')
    await expect(opened).toHaveLength(0)

    await userEvent.click(canvas.getByRole('button', { name: /みなと教育1/ }))

    await expect(getRouter().push).toHaveBeenCalledWith('/live?ch=32737-1032', {
      scroll: false,
    })
    await expect(getRouter().replace).not.toHaveBeenCalled()
  },
}

export const 現れ方: Story = {
  args: { screen: UNCHOSEN, openSocket: nothingToWatch },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    const cards = [
      ...canvasElement.querySelectorAll<HTMLElement>(
        '[data-slot="channel-grid"] > li',
      ),
    ]

    await expect(cards.length).toBeGreaterThan(3)

    const first = getComputedStyle(cards[0])

    await expect(first.animationName).toBe('swell')
    await expect(first.animationDuration).toBe('0.56s')
    await expect(Number.parseFloat(first.animationDelay)).toBe(0)

    const delays = cards.map((card) =>
      Number.parseFloat(getComputedStyle(card).animationDelay),
    )

    await expect(Math.max(...delays)).toBeGreaterThan(0)
    await expect(Math.max(...delays)).toBeLessThanOrEqual(0.36)

    const across = cards.filter(
      (card) =>
        Math.round(card.getBoundingClientRect().top) ===
        Math.round(cards[0].getBoundingClientRect().top),
    )

    if (across.length > 1) {
      await expect(
        Number.parseFloat(getComputedStyle(across[1]).animationDelay),
      ).toBeCloseTo(0.045, 3)
    }

    for (const card of cards) {
      await expect(
        Math.round(card.getBoundingClientRect().width),
      ).toBeLessThanOrEqual(360)
    }

    document.documentElement.classList.add('dark')

    try {
      await expect(getComputedStyle(cards[0]).animationName).toBe('swell')
    } finally {
      document.documentElement.classList.remove('dark')
    }
  },
}

export const 副チャンネルを出している: Story = {
  args: { screen: UNCHOSEN, openSocket: nothingToWatch },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('button', { name: '副チャンネル' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      canvas.getByRole('button', { name: /みなと総合2/ }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: /湾岸放送2/ }),
    ).toBeVisible()

    const middleOf = (element: HTMLElement) => {
      const box = element.getBoundingClientRect()

      return box.top + box.height / 2
    }

    const toggle = canvas.getByRole('button', { name: '副チャンネル' })
    const kinds = canvas.getByRole('group', { name: '放送の種別' })

    await expect(Math.abs(middleOf(toggle) - middleOf(kinds))).toBeLessThan(4)
    await expect(toggle.getBoundingClientRect().left).toBeGreaterThan(
      kinds.getBoundingClientRect().right,
    )
    await expect(toggle.getBoundingClientRect().top).toBeGreaterThan(
      canvas.getByRole('heading', { name: 'ライブ' }).getBoundingClientRect()
        .bottom,
    )
  },
}

export const 副チャンネルを畳んでいる: Story = {
  args: { screen: UNCHOSEN, openSocket: nothingToWatch },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const canvas = within(canvasElement)
    const fold = canvas.getByRole('button', { name: '副チャンネル' })

    await userEvent.click(fold)

    await expect(fold).toHaveAttribute('aria-pressed', 'false')
    await expect(
      canvas.queryByRole('button', { name: /みなと総合2/ }),
    ).toBeNull()
    await expect(
      canvas.getByRole('button', { name: /みなと総合1/ }),
    ).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: /湾岸放送2/ }),
    ).toBeVisible()
    await expect(cookieIn(document.cookie, LIVE_SUB_CHANNELS_FOLDED)).toBe(
      'folded',
    )

    await userEvent.click(fold)
    await expect(fold).toHaveAttribute('aria-pressed', 'true')

    const back = canvas
      .getByRole('button', { name: /みなと総合2/ })
      .closest('li') as HTMLElement
    const stayed = canvas
      .getByRole('button', { name: /みなと総合1/ })
      .closest('li') as HTMLElement

    await expect(getComputedStyle(back).animationName).toBe('swell')
    await expect(getComputedStyle(stayed).animationName).toBe('none')
  },
}

export const 畳む先が無いときは出さない: Story = {
  args: {
    screen: {
      ...UNCHOSEN,
      channels: UNCHOSEN.channels.filter(
        (channel) => channel.id !== '32736-1025',
      ),
    },
    openSocket: nothingToWatch,
  },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.queryByRole('button', { name: '副チャンネル' }),
    ).toBeNull()
  },
}

export const 選局は履歴に積む: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await userEvent.click(canvas.getByRole('button', { name: /みなと教育1/ }))
    await expect(getRouter().push).toHaveBeenCalledWith('/live?ch=32737-1032', {
      scroll: false,
    })

    await userEvent.click(canvas.getByRole('button', { name: 'BS' }))
    await expect(getRouter().push).toHaveBeenCalledWith(
      '/live?ch=32736-1024&kind=bs',
      { scroll: false },
    )

    await expect(getRouter().replace).not.toHaveBeenCalled()
  },
}

export const 観ているチャンネルの印は押した瞬間に移る: Story = {
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector<HTMLElement>(
      '[data-slot="channel-list"]',
    )!
    const rows = within(list)
    const marked = () =>
      [...list.querySelectorAll('[data-slot="watching-mark"]')].map(
        (mark) => mark.closest('button')?.textContent,
      )

    const watched = rows.getByRole('button', { name: /みなと総合1/ })
    const other = rows.getByRole('button', { name: /中央テレビ1/ })

    await expect(watched).toHaveAttribute('aria-pressed', 'true')
    await expect(marked()).toEqual([watched.textContent])

    await userEvent.click(other)

    await expect(other).toHaveAttribute('aria-pressed', 'true')
    await expect(watched).toHaveAttribute('aria-pressed', 'false')
    await expect(marked()).toEqual([other.textContent])
  },
}

export const 印は視聴者の数ではない: Story = {
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector<HTMLElement>(
      '[data-slot="channel-list"]',
    )!
    const rows = within(list)
    const watched = rows.getByRole('button', { name: /みなと総合1/ })
    const crowded = rows.getByRole('button', { name: /中央テレビ1/ })

    await expect(
      CHOSEN.channels.find((channel) => channel.name === '中央テレビ1')!
        .viewers,
    ).toBeGreaterThan(
      CHOSEN.channels.find((channel) => channel.name === 'みなと総合1')!
        .viewers,
    )

    await expect(
      watched.querySelector('[data-slot="watching-mark"]'),
    ).not.toBeNull()
    await expect(
      crowded.querySelector('[data-slot="watching-mark"]'),
    ).toBeNull()
    await expect(rows.queryByLabelText(/^視聴者 /)).toBeNull()
  },
}

export const 答えに従い古い選択は蘇らない: Story = {
  render: (args) => <Wandering {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const list = canvasElement.querySelector<HTMLElement>(
      '[data-slot="channel-list"]',
    )!
    const rows = within(list)
    const marked = () =>
      [...list.querySelectorAll('[data-slot="watching-mark"]')].map(
        (mark) => mark.closest('button')?.textContent,
      )
    const watched = () => rows.getByRole('button', { name: /みなと総合1/ })
    const other = () => rows.getByRole('button', { name: /中央テレビ1/ })
    const back = canvas.getByRole('button', { name: 'ブラウザの戻る' })
    const answer = canvas.getByRole('button', { name: '答えが届く' })

    await expect(marked()).toEqual([watched().textContent])

    await userEvent.click(other())
    await expect(marked()).toEqual([other().textContent])

    await userEvent.click(back)
    await expect(marked()).toEqual([watched().textContent])

    await userEvent.click(other())
    await userEvent.click(answer)
    await expect(marked()).toEqual([other().textContent])
    await expect(other()).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(back)
    await expect(marked()).toEqual([watched().textContent])
  },
}

export const 切れた線の後始末は選び直したチャンネルに触れない: Story = {
  render: (args) => <Wandering {...args} />,
  args: { openSocket: droppingOnce, askSignedOut: answeredLater },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const list = canvasElement.querySelector<HTMLElement>(
      '[data-slot="channel-list"]',
    )!
    const transcoder = () =>
      canvas.getByText('トランスコーダー起動').closest('li')

    await waitFor(() => expect(theProbe.answers).toBeDefined())

    await userEvent.click(
      within(list).getByRole('button', { name: /中央テレビ1/ }),
    )
    await userEvent.click(canvas.getByRole('button', { name: '答えが届く' }))

    await waitFor(() => expect(opened).toHaveLength(2))
    await waitFor(() =>
      expect(transcoder()).toHaveAttribute('data-startup', 'done'),
    )

    theProbe.answers?.(false)
    await new Promise((rest) => setTimeout(rest, 300))

    await expect(canvas.queryByText('接続が切れました')).toBeNull()
    await expect(transcoder()).toHaveAttribute('data-startup', 'done')
    await expect(opened).toHaveLength(2)
  },
}

const CENTRAL_WIRE =
  '/api/live/ws?network=32738&service=1040&profile=1080p60&sound=main&format=h264'

function askedOf(socket: ScriptedSocket): URLSearchParams {
  return new URLSearchParams(socket.href.slice(socket.href.indexOf('?') + 1))
}

function wireAskedFor(socket: ScriptedSocket): string {
  const asked = askedOf(socket)

  asked.delete('wireId')
  asked.delete('replacesWireId')

  return `${socket.href.slice(0, socket.href.indexOf('?'))}?${asked.toString()}`
}

async function theAnswerArrives(canvasElement: HTMLElement) {
  const answer = within(canvasElement).getByRole('button', {
    name: '答えが届く',
  })

  await expect(answer).toBeEnabled()
  await userEvent.click(answer)
  await new Promise((settled) => setTimeout(settled, 300))
}

export const 選んだチャンネルは答えを待たずに開く: Story = {
  render: (args) => <Choosing {...args} from={null} />,
  play: async ({ canvasElement }) => {
    const grid = canvasElement.querySelector<HTMLElement>(
      '[data-slot="channel-grid"]',
    )!

    await expect(opened).toHaveLength(0)

    await userEvent.click(
      within(grid).getByRole('button', { name: /中央テレビ1/ }),
    )

    await waitFor(() => expect(opened).toHaveLength(1))
    await expect(wireAskedFor(opened[0])).toBe(CENTRAL_WIRE)
    await expect(askedOf(opened[0]).get('wireId')).toMatch(/^[0-9a-f]{32}$/)
    await expect(askedOf(opened[0]).get('replacesWireId')).toBeNull()
    await expect(
      canvasElement.querySelector('[data-slot="live-title"]'),
    ).toHaveTextContent('中央テレビ1')
    await expect(
      within(
        canvasElement.querySelector<HTMLElement>('[data-slot="now-next"]')!,
      ).getByText('news zero'),
    ).toBeVisible()

    await theAnswerArrives(canvasElement)

    await expect(opened).toHaveLength(1)
    await expect(opened[0].readyState).toBe(1)
  },
}

export const 観ている間に選び直すと押した瞬間に前の線を閉じる: Story = {
  render: (args) => <Choosing {...args} from={CHOSEN.watching!.channel.id} />,
  play: async ({ canvasElement }) => {
    const list = canvasElement.querySelector<HTMLElement>(
      '[data-slot="channel-list"]',
    )!

    await waitFor(() => expect(opened[0]?.readyState).toBe(1))

    await userEvent.click(
      within(list).getByRole('button', { name: /中央テレビ1/ }),
    )

    await waitFor(() => expect(opened).toHaveLength(2))
    await expect(opened[0].readyState).toBe(3)
    await expect(wireAskedFor(opened[1])).toBe(CENTRAL_WIRE)
    await expect(askedOf(opened[1]).get('wireId')).toMatch(/^[0-9a-f]{32}$/)
    await expect(askedOf(opened[1]).get('replacesWireId')).toBe(
      askedOf(opened[0]).get('wireId'),
    )

    await theAnswerArrives(canvasElement)

    await expect(opened).toHaveLength(2)
    await expect(opened[1].readyState).toBe(1)
  },
}

export const 答えを待つ間の断りは答えが届いても残る: Story = {
  args: { openSocket: refusing('noTunerFree') },
  render: (args) => <Choosing {...args} from={null} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const grid = canvasElement.querySelector<HTMLElement>(
      '[data-slot="channel-grid"]',
    )!

    await userEvent.click(
      within(grid).getByRole('button', { name: /中央テレビ1/ }),
    )
    await expect(
      await canvas.findByText('空いているチューナーがありません'),
    ).toBeVisible()

    await theAnswerArrives(canvasElement)

    await expect(
      canvas.getByText('空いているチューナーがありません'),
    ).toBeVisible()
    await expect(opened).toHaveLength(1)
  },
}

export const 答えを待つ間にセッションが切れたらサインインの後は選んだチャンネルへ戻る: Story =
  {
    args: { openSocket: dropping, askSignedOut: signedOut },
    render: (args) => <Choosing {...args} from={null} />,
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement)

      await userEvent.click(canvas.getByRole('button', { name: /中央テレビ1/ }))

      await expect(
        await canvas.findByText('セッションが切れました'),
      ).toBeVisible()
      await expect(
        canvas.getByRole('link', { name: 'サインインへ' }),
      ).toHaveAttribute('href', '/login?next=%2Flive%3Fch%3D32738-1040')
    },
  }

export const 答えで二か国語に分かれたら一度だけ張り直す: Story = {
  render: (args) => (
    <Choosing
      {...args}
      from={null}
      answers={{
        [CENTRAL.id]: {
          ...CHOSEN,
          watching: {
            ...CHOSEN.watching!,
            channel: {
              ...CENTRAL,
              now: { ...CENTRAL.now!, sounds: 1, audio: 'dualMono' },
            },
          },
        },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const grid = canvasElement.querySelector<HTMLElement>(
      '[data-slot="channel-grid"]',
    )!

    await userEvent.click(
      within(grid).getByRole('button', { name: /中央テレビ1/ }),
    )
    await waitFor(() => expect(opened).toHaveLength(1))

    await theAnswerArrives(canvasElement)

    await expect(opened).toHaveLength(2)
    await expect(opened[0].readyState).toBe(3)
    await expect(wireAskedFor(opened[1])).toBe(CENTRAL_WIRE)
    await expect(askedOf(opened[1]).get('replacesWireId')).toBeNull()
  },
}

const FIFTY_MINUTES_IN = new Date('2026-08-08T12:50:00Z')

export const 時計が進めば進行と残りが動く: Story = {
  args: { clockHeldAt: FIFTY_MINUTES_IN },
  play: async ({ canvasElement }) => {
    const panel = canvasElement.querySelector('[data-slot="now-next"]')

    await expect(panel).toBeVisible()

    const shown = within(panel as HTMLElement)

    await expect(shown.getByText(/残り\s*10\s*分/)).toBeVisible()
    await expect(
      shown.getByRole('progressbar', { name: '番組の進行' }),
    ).toHaveAttribute('aria-valuenow', '83')
  },
}

export const 選局前も時計で進行が動く: Story = {
  args: {
    screen: UNCHOSEN,
    openSocket: nothingToWatch,
    clockHeldAt: FIFTY_MINUTES_IN,
  },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    const gauges = Array.from(
      canvasElement.querySelectorAll(
        '[data-slot="channel-grid"] [role="progressbar"]',
      ),
    ).map((one) => one.getAttribute('aria-valuenow'))

    await expect(gauges).toEqual([
      '83',
      '83',
      '100',
      '85',
      '71',
      '83',
      '83',
      '89',
    ])
  },
}

export const 起動中: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      await canvas.findByText('チャンネルを準備しています'),
    ).toBeVisible()
    await expect(canvas.getByText('準備中')).toBeVisible()
    await waitFor(() => expect(canvas.getByText('0.3 秒')).toBeVisible())
    await expect(canvas.getByText('0.5 秒')).toBeVisible()
    await expect(canvas.getByText('0.0 秒')).toBeVisible()
    await expect(canvas.getByText(/^経過 /)).toBeVisible()
    await expect(canvas.getByText('最初の絵').closest('li')).toHaveAttribute(
      'data-startup',
      'now',
    )

    await expect(wireAskedFor(opened[0])).toBe(
      '/api/live/ws?network=32736&service=1024&profile=1080p60&sound=main&format=h264',
    )
    await expect(askedOf(opened[0]).get('replacesWireId')).toBeNull()

    await expect(canvas.getByRole('button', { name: '再生' })).toBeDisabled()
  },
}

export const キーの印: Story = {
  args: { openSocket: stalling },
  play: async ({ canvasElement }) => {
    const player = livePlayer(canvasElement)
    const said = () =>
      canvasElement.querySelector('[data-slot="player-center-bezel-text"]')

    await expect(said()).toBeNull()

    aim(player)
    press(player, 'ArrowDown')
    await waitFor(() => expect(said()).toHaveTextContent('95%'))

    press(player, 'm')
    await waitFor(() => expect(said()).toHaveTextContent('0%'))

    press(player, 'm')
    await waitFor(() => expect(said()).toHaveTextContent('95%'))

    press(player, 'ArrowRight')
    await expect(
      canvasElement.querySelector('[data-slot="player-seek-flash"]'),
    ).toBeNull()
  },
}

export const 起動中_選局を待つ: Story = {
  args: { openSocket: securing },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => expect(canvas.getByText('0.5 秒')).toBeVisible())
    await expect(canvas.getByText('選局').closest('li')).toHaveAttribute(
      'data-startup',
      'now',
    )
    await expect(
      canvas.getByText('トランスコーダー起動').closest('li'),
    ).toHaveAttribute('data-startup', 'done')
    await expect(canvas.getByText('0.0 秒')).toBeVisible()
    await expect(canvas.getByText('最初の絵').closest('li')).toHaveAttribute(
      'data-startup',
      'ahead',
    )
  },
}

export const 画質は_API_が既定と言うもので開く: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await expect(opened[0].href).toContain('profile=1080p60')

    await userEvent.click(canvas.getByRole('button', { name: '設定' }))

    const quality = await screen.findByRole('group', { name: '画質' })

    await expect(
      within(quality).getByRole('button', { name: '1080p60' }),
    ).toHaveAttribute('aria-pressed', 'true')
  },
}

export const 画質は機械が変われば変わる: Story = {
  args: {
    screen: { ...CHOSEN, profiles: LIVE_PROFILE_FIXTURES_SOFTWARE },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await expect(opened[0].href).toContain('profile=720p30')

    await userEvent.click(canvas.getByRole('button', { name: '設定' }))

    const quality = await screen.findByRole('group', { name: '画質' })

    await expect(
      within(quality).getByRole('button', { name: '720p30' }),
    ).toHaveAttribute('aria-pressed', 'true')
  },
}

export const 画質が一つも無ければ開かない: Story = {
  args: {
    screen: { ...CHOSEN, profiles: [] },
    openSocket: nothingToWatch,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(livePlayer(canvasElement)).toBeVisible()
    await expect(opened).toHaveLength(0)
    await expect(canvas.queryByRole('button', { name: '設定' })).toBeNull()
  },
}

const ON_A_CARD: LiveScreen = {
  ...CHOSEN,
  profiles: LIVE_PROFILE_FIXTURES_EVERY_FORMAT,
}

async function theFormats(canvasElement: HTMLElement): Promise<HTMLElement> {
  const canvas = within(canvasElement)

  await canvas.findByText('チャンネルを準備しています')
  await userEvent.click(canvas.getByRole('button', { name: '設定' }))

  return screen.findByRole('group', { name: '形式' })
}

function namesIn(group: HTMLElement): (string | null)[] {
  return within(group)
    .getAllByRole('button')
    .map((one) => one.textContent)
}

export const 形式は_Carina_が出せてブラウザが再生できるものから選ぶ: Story = {
  args: { screen: ON_A_CARD, askBrowser: PLAYS_EVERY_FORMAT_LIGHTLY },
  play: async ({ canvasElement }) => {
    const formats = await theFormats(canvasElement)

    await expect(namesIn(formats)).toEqual(['自動', 'H.264', 'H.265', 'AV1'])
    await expect(
      within(formats).getByRole('button', { name: '自動' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() =>
      expect(opened[0]?.href).toContain(
        'profile=1080p60&sound=main&format=av1',
      ),
    )

    const gear = await screen.findByRole('dialog', { name: '設定' })
    const rows = within(gear)
      .getAllByRole('group')
      .map((one) => one.getAttribute('aria-label'))

    await expect(rows.slice(0, 2)).toEqual(['画質', '形式'])
  },
}

export const 自動はハードウェアで再生できない_AV1_を選ばない: Story = {
  name: '自動はハードウェアで再生できない AV1 を選ばない',
  args: { screen: ON_A_CARD, askBrowser: PLAYS_AV1_IN_SOFTWARE },
  play: async ({ canvasElement }) => {
    const formats = await theFormats(canvasElement)

    await waitFor(() => expect(opened[0]?.href).toContain('format=h265'))
    await expect(namesIn(formats)).toEqual(['自動', 'H.264', 'H.265', 'AV1'])
  },
}

export const 聞く手立ての無いブラウザは_AV1_を自動で選ばない: Story = {
  name: '聞く手立ての無いブラウザは AV1 を自動で選ばない',
  args: { screen: ON_A_CARD, askBrowser: TAKES_EVERY_TYPE },
  play: async ({ canvasElement }) => {
    const formats = await theFormats(canvasElement)

    await waitFor(() => expect(opened[0]?.href).toContain('format=h265'))
    await expect(namesIn(formats)).toEqual(['自動', 'H.264', 'H.265', 'AV1'])
  },
}

export const 形式を選び直すと線を張り直してブラウザが覚える: Story = {
  args: { screen: ON_A_CARD, askBrowser: PLAYS_EVERY_FORMAT_LIGHTLY },
  play: async ({ canvasElement }) => {
    const formats = await theFormats(canvasElement)

    await waitFor(() => expect(opened[0]?.readyState).toBe(1))
    await userEvent.click(
      within(formats).getByRole('button', { name: 'H.264' }),
    )

    await waitFor(() => expect(opened).toHaveLength(2))
    await expect(opened[0].readyState).toBe(3)
    await expect(opened[1].href).toContain('format=h264')
    await expect(
      within(formats).getByRole('button', { name: 'H.264' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(cookieIn(document.cookie, FORMAT_COOKIE)).toBe('h264')

    await userEvent.click(within(formats).getByRole('button', { name: '自動' }))

    await waitFor(() => expect(opened).toHaveLength(3))
    await expect(opened[2].href).toContain('format=av1')
    await expect(cookieIn(document.cookie, FORMAT_COOKIE)).toBe('auto')
  },
}

export const 覚えた形式が使えなくなっていたら黙って自動で開く: Story = {
  args: {
    screen: {
      ...CHOSEN,
      profiles: LIVE_PROFILE_FIXTURES.map((one) => ({
        ...one,
        formats: ['h264', 'h265'],
      })),
    },
    askBrowser: PLAYS_EVERY_FORMAT_LIGHTLY,
    formatChoice: 'av1',
  },
  play: async ({ canvasElement }) => {
    const formats = await theFormats(canvasElement)

    await waitFor(() => expect(opened[0]?.href).toContain('format=h265'))
    await expect(namesIn(formats)).toEqual(['自動', 'H.264', 'H.265'])
    await expect(
      within(formats).getByRole('button', { name: '自動' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(cookieIn(document.cookie, FORMAT_COOKIE)).toBeUndefined()
  },
}

export const H264_しか出せない機械に形式の行は無い: Story = {
  name: 'H.264 しか出せない機械に形式の行は無い',
  args: { askBrowser: PLAYS_EVERY_FORMAT_LIGHTLY, formatChoice: 'h265' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await waitFor(() => expect(opened[0]?.href).toContain('format=h264'))
    await userEvent.click(canvas.getByRole('button', { name: '設定' }))
    await screen.findByRole('group', { name: '画質' })
    await expect(screen.queryByRole('group', { name: '形式' })).toBeNull()
  },
}

export const H264_しか再生できないブラウザに形式の行は無い: Story = {
  name: 'H.264 しか再生できないブラウザに形式の行は無い',
  args: { screen: ON_A_CARD, askBrowser: PLAYS_ONLY_H264 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await waitFor(() => expect(opened[0]?.href).toContain('format=h264'))
    await userEvent.click(canvas.getByRole('button', { name: '設定' }))
    await screen.findByRole('group', { name: '画質' })
    await expect(screen.queryByRole('group', { name: '形式' })).toBeNull()
  },
}

const handedPlaylists: string[] = []

const holdingThePlaylist: OpenPlaylist = (_video, href) => {
  handedPlaylists.push(href)

  return { leave: () => {} }
}

const forgetThePlaylists = () => {
  handedPlaylists.length = 0
}

export const MSE_の無いブラウザは_HLS_のプレイリストで開き字幕と形式を置かない: Story =
  {
    args: {
      screen: ON_A_CARD,
      askBrowser: PLAYS_EVERY_FORMAT_LIGHTLY,
      openPlaylist: holdingThePlaylist,
    },
    beforeEach: withoutAMediaSource('maybe', forgetThePlaylists),
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement)

      await canvas.findByText('チャンネルを準備しています')
      await waitFor(() =>
        expect(handedPlaylists).toEqual([
          '/api/live/32736-1024/hls.m3u8?profile=1080p60&sound=main',
        ]),
      )
      await expect(opened).toHaveLength(0)
      await expect(canvas.queryByRole('button', { name: '字幕' })).toBeNull()

      await userEvent.click(canvas.getByRole('button', { name: '設定' }))
      await screen.findByRole('group', { name: '画質' })
      await expect(screen.queryByRole('group', { name: '形式' })).toBeNull()
      await expect(
        screen.queryByRole('button', { name: '字幕を変更' }),
      ).toBeNull()
    },
  }

export const MSE_も_HLS_も無いブラウザは再生できないと言う: Story = {
  args: { openPlaylist: holdingThePlaylist },
  beforeEach: withoutAMediaSource('', forgetThePlaylists),
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText(
        'このブラウザーでは再生できません',
      ),
    ).toBeVisible()
    await expect(handedPlaylists).toHaveLength(0)
    await expect(opened).toHaveLength(0)
  },
}

const theBrowser: { answer?: () => void } = {}

function AskedAnew(args: ComponentProps<typeof LiveView>) {
  const [asked] = useState(answeringWhenTold)

  useEffect(() => {
    theBrowser.answer = asked.answer
  }, [asked])

  return <LiveView {...args} askBrowser={asked.probe} />
}

export const 形式はブラウザが答えてから線を開く: Story = {
  args: { screen: ON_A_CARD },
  render: (args) => <AskedAnew {...args} />,
  play: async ({ canvasElement }) => {
    await expect(livePlayer(canvasElement)).toBeVisible()
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(opened).toHaveLength(0)

    theBrowser.answer?.()

    await waitFor(() => expect(opened).toHaveLength(1))
    await waitFor(() => expect(opened[0]?.href).toContain('format=av1'))
  },
}

export const 二重音声の番組は音声を選べる: Story = {
  args: { screen: IN_TWO_LANGUAGES },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await expect(opened[0].href).toContain('sound=main')

    await userEvent.click(canvas.getByRole('button', { name: '設定' }))

    const sounds = await screen.findByRole('group', { name: '音声' })

    await expect(
      within(sounds)
        .getAllByRole('button')
        .map((one) => one.textContent),
    ).toEqual(['主音声', '副音声'])
    await expect(
      within(sounds).getByRole('button', { name: '主音声' }),
    ).toHaveAttribute('aria-pressed', 'true')
  },
}

export const 副音声を選ぶと副音声で開き直す: Story = {
  args: { screen: IN_TWO_LANGUAGES },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await userEvent.click(canvas.getByRole('button', { name: '設定' }))

    const sounds = await screen.findByRole('group', { name: '音声' })

    await userEvent.click(
      within(sounds).getByRole('button', { name: '副音声' }),
    )

    await waitFor(() => expect(opened).toHaveLength(2))
    await expect(opened[1].href).toContain('sound=secondary')
    await expect(
      within(await screen.findByRole('group', { name: '音声' })).getByRole(
        'button',
        { name: '副音声' },
      ),
    ).toHaveAttribute('aria-pressed', 'true')
  },
}

const THE_PROGRAMME_CHANGES = 'live-story-the-programme-changes'

function WhenTheProgrammeChanges({
  following: coming,
  ...args
}: ComponentProps<typeof LiveView> & { following: LiveScreen[] }) {
  const [nth, setNth] = useState(0)

  useEffect(() => {
    const change = () => setNth((was) => Math.min(was + 1, coming.length))

    window.addEventListener(THE_PROGRAMME_CHANGES, change)

    return () => window.removeEventListener(THE_PROGRAMME_CHANGES, change)
  }, [coming.length])

  return (
    <LiveView {...args} screen={nth === 0 ? args.screen : coming[nth - 1]} />
  )
}

async function chooseTheSecondSound(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)

  await canvas.findByText('チャンネルを準備しています')
  await userEvent.click(canvas.getByRole('button', { name: '設定' }))
  await userEvent.click(
    within(await screen.findByRole('group', { name: '音声' })).getByRole(
      'button',
      { name: '副音声' },
    ),
  )
  await waitFor(() => expect(opened).toHaveLength(2))
  await expect(opened[1].href).toContain('sound=secondary')
}

function theProgrammeChanges() {
  window.dispatchEvent(new Event(THE_PROGRAMME_CHANGES))
}

export const 二重音声が続く限り副音声の線は張り直さない: Story = {
  args: { screen: IN_TWO_LANGUAGES },
  render: (args) => (
    <WhenTheProgrammeChanges {...args} following={[following(1, 2)]} />
  ),
  play: async ({ canvasElement }) => {
    await chooseTheSecondSound(canvasElement)

    theProgrammeChanges()

    await waitFor(async () =>
      expect(
        within(await screen.findByRole('group', { name: '音声' })).getByRole(
          'button',
          { name: '副音声' },
        ),
      ).toHaveAttribute('aria-pressed', 'true'),
    )

    await expect(opened).toHaveLength(2)
    await expect(opened[1].readyState).toBe(1)
  },
}

export const 副音声を運ばない番組に変わったら主音声へ戻り蘇らない: Story = {
  args: { screen: IN_TWO_LANGUAGES },
  render: (args) => (
    <WhenTheProgrammeChanges
      {...args}
      following={[following(1, 1), following(2, 2)]}
    />
  ),
  play: async ({ canvasElement }) => {
    await chooseTheSecondSound(canvasElement)

    theProgrammeChanges()

    await waitFor(() => expect(opened).toHaveLength(3))
    await expect(opened[2].href).toContain('sound=main')
    await expect(screen.queryByRole('group', { name: '音声' })).toBeNull()

    theProgrammeChanges()

    await waitFor(async () =>
      expect(
        within(await screen.findByRole('group', { name: '音声' })).getByRole(
          'button',
          { name: '主音声' },
        ),
      ).toHaveAttribute('aria-pressed', 'true'),
    )

    await expect(opened).toHaveLength(3)
  },
}

export const 二か国語の番組は音声が1本でも副音声を選べる: Story = {
  args: { screen: BILINGUAL_ON_ONE_SOUND },
  play: async ({ canvasElement }) => {
    await chooseTheSecondSound(canvasElement)

    await expect(
      within(await screen.findByRole('group', { name: '音声' })).getByRole(
        'button',
        { name: '副音声' },
      ),
    ).toHaveAttribute('aria-pressed', 'true')
  },
}

export const 二か国語から二か国語でない番組に変わったら一度だけ張り直す: Story =
  {
    args: { screen: BILINGUAL_ON_ONE_SOUND },
    render: (args) => (
      <WhenTheProgrammeChanges
        {...args}
        following={[airing(1, 1, 'stereo'), airing(2, 1, 'mono')]}
      />
    ),
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement)

      await canvas.findByText('チャンネルを準備しています')
      await expect(opened).toHaveLength(1)

      theProgrammeChanges()

      await waitFor(() => expect(opened).toHaveLength(2))
      await expect(opened[1].href).toContain('sound=main')

      theProgrammeChanges()

      await new Promise((settled) => setTimeout(settled, 300))
      await expect(opened).toHaveLength(2)
    },
  }

export const 副音声のまま二か国語でない番組に変わっても張り直しは一度: Story = {
  args: { screen: BILINGUAL_ON_ONE_SOUND },
  render: (args) => (
    <WhenTheProgrammeChanges {...args} following={[airing(1, 1, 'stereo')]} />
  ),
  play: async ({ canvasElement }) => {
    await chooseTheSecondSound(canvasElement)

    theProgrammeChanges()

    await waitFor(() => expect(opened).toHaveLength(3))
    await expect(opened[2].href).toContain('sound=main')
    await new Promise((settled) => setTimeout(settled, 300))
    await expect(opened).toHaveLength(3)
  },
}

export const 二か国語の番組に変わったら一度だけ張り直す: Story = {
  args: { screen: STEREO_ON_ONE_SOUND },
  render: (args) => (
    <WhenTheProgrammeChanges {...args} following={[airing(1, 1, 'dualMono')]} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await expect(opened).toHaveLength(1)

    theProgrammeChanges()

    await waitFor(() => expect(opened).toHaveLength(2))
    await expect(opened[1].href).toContain('sound=main')

    await userEvent.click(canvas.getByRole('button', { name: '設定' }))
    await expect(
      within(await screen.findByRole('group', { name: '音声' }))
        .getAllByRole('button')
        .map((one) => one.textContent),
    ).toEqual(['主音声', '副音声'])
  },
}

async function chooseTheThirdSound(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)

  await canvas.findByText('チャンネルを準備しています')
  await userEvent.click(canvas.getByRole('button', { name: '設定' }))
  await userEvent.click(
    within(await screen.findByRole('group', { name: '音声' })).getByRole(
      'button',
      { name: '第2音声' },
    ),
  )
  await waitFor(() => expect(opened).toHaveLength(2))
  await expect(opened[1].href).toContain('sound=third')
}

export const 二か国語の主音声と別の音声を持つ番組は音声を三つから選べる: Story =
  {
    args: { screen: BILINGUAL_BESIDE_A_SECOND_SOUND },
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement)

      await canvas.findByText('チャンネルを準備しています')
      await expect(opened[0].href).toContain('sound=main')

      await userEvent.click(canvas.getByRole('button', { name: '設定' }))

      const sounds = await screen.findByRole('group', { name: '音声' })

      await expect(
        within(sounds)
          .getAllByRole('button')
          .map((one) => one.textContent),
      ).toEqual(['主音声', '副音声', '第2音声'])
      await expect(
        within(sounds).getByRole('button', { name: '主音声' }),
      ).toHaveAttribute('aria-pressed', 'true')
    },
  }

export const 第2音声を選ぶと第2音声で開き直す: Story = {
  args: { screen: BILINGUAL_BESIDE_A_SECOND_SOUND },
  play: async ({ canvasElement }) => {
    await chooseTheThirdSound(canvasElement)

    await expect(
      within(screen.getByRole('group', { name: '音声' })).getByRole('button', {
        name: '第2音声',
      }),
    ).toHaveAttribute('aria-pressed', 'true')
  },
}

export const 第2音声のまま二か国語でない番組に変わったら主音声で一度だけ張り直す: Story =
  {
    args: { screen: BILINGUAL_BESIDE_A_SECOND_SOUND },
    render: (args) => (
      <WhenTheProgrammeChanges {...args} following={[airing(1, 2, 'stereo')]} />
    ),
    play: async ({ canvasElement }) => {
      await chooseTheThirdSound(canvasElement)

      theProgrammeChanges()

      await waitFor(() => expect(opened).toHaveLength(3))
      await expect(opened[2].href).toContain('sound=main')
      await new Promise((settled) => setTimeout(settled, 300))
      await expect(opened).toHaveLength(3)
    },
  }

export const 二つの音声の番組が二か国語の主音声と別の音声の番組に変わったら一度だけ張り直す: Story =
  {
    args: { screen: STEREO_ON_TWO_SOUNDS },
    render: (args) => (
      <WhenTheProgrammeChanges
        {...args}
        following={[airing(1, 2, 'dualMono')]}
      />
    ),
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement)

      await canvas.findByText('チャンネルを準備しています')
      await expect(opened).toHaveLength(1)

      theProgrammeChanges()

      await waitFor(() => expect(opened).toHaveLength(2))
      await expect(opened[1].href).toContain('sound=main')
      await new Promise((settled) => setTimeout(settled, 300))
      await expect(opened).toHaveLength(2)

      await userEvent.click(canvas.getByRole('button', { name: '設定' }))
      await expect(
        within(await screen.findByRole('group', { name: '音声' }))
          .getAllByRole('button')
          .map((one) => one.textContent),
      ).toEqual(['主音声', '副音声', '第2音声'])
    },
  }

export const 二重音声でない番組に音声の行は無い: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await expect(opened[0].href).toContain('sound=main')

    await userEvent.click(canvas.getByRole('button', { name: '設定' }))
    await screen.findByRole('group', { name: '画質' })

    await expect(screen.queryByRole('group', { name: '音声' })).toBeNull()
  },
}

export const 画質を選ぶ: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await userEvent.click(canvas.getByRole('button', { name: '設定' }))

    const quality = await screen.findByRole('group', { name: '画質' })

    await expect(
      within(quality)
        .getAllByRole('button')
        .map((one) => one.textContent),
    ).toEqual(['1080p60', '1080p30', '720p60', '720p30'])

    await userEvent.click(
      within(quality).getByRole('button', { name: '1080p30' }),
    )

    await waitFor(() => expect(opened).toHaveLength(2))
    await expect(opened[1].href).toContain('profile=1080p30')

    await expect(opened[0].sent.map((frame) => [...frame])).toContainEqual([
      0x40, 0, 0, 0, 0, 0, 0, 0, 0, 0x03,
    ])
    await expect(opened[0].readyState).toBe(3)
  },
}

export const ドロップを数える: Story = {
  args: { openSocket: stalling, askBacklog: counting([18, 19]) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await userEvent.click(canvas.getByRole('button', { name: '設定' }))

    const gear = await screen.findByRole('dialog', { name: '設定' })
    const dropped = () =>
      gear.querySelector('[data-slot="live-dropped"]')?.textContent

    await waitFor(() => expect(dropped()).toBe('18 件'))
    await expect(within(gear).getByText('ドロップ')).toBeVisible()
    await expect(within(gear).queryByText(/捨てた/)).toBeNull()
    await expect(within(gear).queryByText('受信')).toBeNull()
    await expect(
      gear.querySelector('[data-slot="live-dropped-still-watching"]'),
    ).toBeNull()

    await waitFor(() => expect(dropped()).toBe('19 件'), { timeout: 5000 })
  },
}

export const 受信で取りこぼした分を出す: Story = {
  args: { openSocket: stalling, askBacklog: losing(328) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await userEvent.click(canvas.getByRole('button', { name: '設定' }))

    const gear = await screen.findByRole('dialog', { name: '設定' })
    const seen = (slot: string) =>
      gear.querySelector(`[data-slot="${slot}"]`)?.textContent

    await waitFor(() =>
      expect(seen('live-lost-on-the-way-in')).toBe('取りこぼし 328 件'),
    )
    await expect(within(gear).getByText('受信')).toBeVisible()
    await expect(seen('live-dropped')).toBe('18 件')
    await expect(seen('live-dropped-still-watching')).toBe('視聴中 12 件')
  },
}

export const 受信で何も落ちていなくても出す: Story = {
  args: { openSocket: stalling, askBacklog: losing(0) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await userEvent.click(canvas.getByRole('button', { name: '設定' }))

    const gear = await screen.findByRole('dialog', { name: '設定' })

    await waitFor(() =>
      expect(
        gear.querySelector('[data-slot="live-lost-on-the-way-in"]')
          ?.textContent,
      ).toBe('取りこぼし 0 件'),
    )
  },
}

export const ドロップが読めなければ出さない: Story = {
  args: { openSocket: stalling, askBacklog: uncounted },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await userEvent.click(canvas.getByRole('button', { name: '設定' }))

    const gear = await screen.findByRole('dialog', { name: '設定' })

    await afterTheArrival(canvasElement)
    await expect(
      within(gear).getByRole('group', { name: '画質' }),
    ).toBeVisible()
    await expect(within(gear).queryByText('ドロップ')).toBeNull()
  },
}

function refused(
  refusal: LiveRefusal,
  title: string,
  over: {
    ceiling?: TranscodeCeiling
    detail?: LiveRefusalDetail
    retries?: boolean
    looks?: boolean
  } = {},
): Story {
  return {
    args: {
      openSocket: refusing(refusal, {
        ceiling: over.ceiling,
        detail: over.detail,
      }),
    },
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement)

      await expect(await canvas.findByText(title)).toBeVisible()

      if (over.retries === false) {
        await expect(
          canvas.queryByRole('button', { name: '再試行' }),
        ).toBeNull()
      } else {
        await expect(
          canvas.getByRole('button', { name: '再試行' }),
        ).toBeEnabled()
      }

      if (over.looks) {
        await expect(
          canvas.getByRole('link', { name: 'チューナーへ' }),
        ).toHaveAttribute('href', '/settings/tuners')
      } else {
        await expect(
          canvas.queryByRole('link', { name: 'チューナーへ' }),
        ).toBeNull()
      }

      for (const control of ['再生', '字幕', '消音', '全画面']) {
        await expect(canvas.queryByRole('button', { name: control })).toBeNull()
      }
    },
  }
}

export const 断り_チャンネルなし: Story = refused(
  'noSuchChannel',
  'チャンネルが見つかりません',
  { retries: false },
)

export const 断り_チューナー枯渇: Story = refused(
  'noTunerFree',
  '空いているチューナーがありません',
  { looks: true },
)

export const 断り_チューナー枯渇_録画: Story = refused(
  'noTunerFree',
  'チューナーは録画に使われています',
  { detail: { of: 'heldBy', holder: 'aRecording' }, looks: true },
)

export const 断り_チューナー枯渇_別の視聴: Story = refused(
  'noTunerFree',
  'チューナーは別の視聴に使われています',
  { detail: { of: 'heldBy', holder: 'anotherViewer' }, looks: true },
)

export const 断り_選局失敗: Story = refused(
  'wouldNotTune',
  '選局できませんでした',
)

export const 断り_選局失敗_信号を掴めない: Story = refused(
  'wouldNotTune',
  '信号を掴めませんでした',
  { detail: { of: 'tuneFailure', failure: 'noLock' }, retries: false },
)

export const 断り_driver未接続: Story = refused(
  'driverUnavailable',
  'チューナーに接続できません',
)

export const 断り_同時本数上限: Story = {
  ...refused('tooManyAlready', '同時に配信できる本数の上限です', {
    ceiling: { running: 4, atOnce: 4 },
    looks: true,
  }),
  play: async (context) => {
    await refused('tooManyAlready', '同時に配信できる本数の上限です', {
      ceiling: { running: 4, atOnce: 4 },
      looks: true,
    }).play?.(context)

    await expect(
      within(context.canvasElement).getByText('実行中 4 本 / 上限 4 本'),
    ).toBeVisible()
  },
}

export const 断り_トランスコーダ起動失敗: Story = refused(
  'transcoderWouldNotStart',
  '再生を開始できませんでした',
)

function ended(why: LiveSupplyEnd, title: string): Story {
  return {
    args: { openSocket: ending(why) },
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement)

      await expect(await canvas.findByText(title)).toBeVisible()
      await expect(canvas.getByRole('button', { name: '再試行' })).toBeEnabled()
      await expect(canvas.queryByText('生放送')).toBeNull()
    },
  }
}

export const 撤収_録画に奪われた: Story = ended(
  'takenForARecording',
  '録画のために切れました',
)

export const 撤収_driver停止処理: Story = ended(
  'driverDraining',
  'サーバーが停止処理に入りました',
)

export const 撤収_視聴時間の上限: Story = ended(
  'windowClosed',
  '視聴時間の上限に達しました',
)

export const 撤収_チューナー停止: Story = ended(
  'tunerFailed',
  'チューナーが停止しました',
)

export const 撤収_別の操作で停止: Story = ended(
  'stoppedByAnother',
  '別の操作で停止されました',
)

export const 撤収_driver消失: Story = ended(
  'driverLost',
  'チューナーとの接続が切れました',
)

export const 撤収_映像が届かない: Story = ended(
  'wentQuiet',
  '映像が届かなくなりました',
)

export const 撤収_トランスコーダ追いつけず: Story = ended(
  'transcoderFellBehind',
  '配信が追いつきませんでした',
)

export const 撤収_配信終了: Story = ended('letGo', '配信が終了しました')

export const セッション切れ: Story = {
  args: { openSocket: dropping, askSignedOut: signedOut },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      await canvas.findByText('セッションが切れました'),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'サインインへ' }),
    ).toHaveAttribute('href', '/login?next=%2Flive%3Fch%3D32736-1024')
    await expect(canvas.queryByRole('button', { name: '再試行' })).toBeNull()

    await expect(opened).toHaveLength(1)
  },
}

export const 接続が切れた: Story = {
  args: { openSocket: dropping },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(await canvas.findByText('接続が切れました')).toBeVisible()
    await expect(opened).toHaveLength(1)

    await userEvent.click(canvas.getByRole('button', { name: '再試行' }))

    await waitFor(() => expect(opened).toHaveLength(2))
  },
}

export const 再接続中: Story = {
  args: { openSocket: droppingOnce },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(await canvas.findByText('接続が切れました')).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: '再試行' }))

    await expect(await canvas.findByText('再接続中')).toBeVisible()
    await expect(canvas.getByText('1 回目')).toBeVisible()
    await expect(canvas.queryByText('チャンネルを準備しています')).toBeNull()
    await expect(canvas.getByText('準備中')).toBeVisible()
    await waitFor(() => expect(canvas.getByText('0.5 秒')).toBeVisible())
    await expect(opened).toHaveLength(2)
  },
}

export const バッファリング: Story = {
  args: { openSocket: stalling },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(await canvas.findByText('バッファリング中')).toBeVisible()
    await expect(canvas.getByText('生放送')).toBeVisible()
    await expect(canvas.queryByText('チャンネルを準備しています')).toBeNull()
    await expect(
      canvasElement.querySelector('[data-slot="live-player"]'),
    ).toHaveAttribute('data-phase', 'buffering')
  },
}

function captionLayer(canvasElement: HTMLElement): HTMLElement {
  const layer = canvasElement.querySelector('[data-slot="live-captions"]')

  if (!(layer instanceof HTMLElement)) {
    throw new Error('the caption layer is not on the screen')
  }

  return layer
}

function theStill(canvasElement: HTMLElement): HTMLImageElement | null {
  return canvasElement.querySelector<HTMLImageElement>(
    '[data-slot="live-still"]',
  )
}

async function stillShown(canvasElement: HTMLElement): Promise<string> {
  const still = await waitFor(() => {
    const found = theStill(canvasElement)

    if (!found) {
      throw new Error('no still is on the screen yet')
    }

    return found
  })

  await waitFor(() => expect(still.naturalWidth).toBe(STILL_FIXTURE_SIZE.width))

  return still.src
}

const framesAwaited: VideoFrameRequestCallback[] = []

function presentingFramesByHand() {
  framesAwaited.length = 0

  const framing = spyOn(
    HTMLVideoElement.prototype,
    'requestVideoFrameCallback',
  ).mockImplementation((callback) => {
    framesAwaited.push(callback)

    return framesAwaited.length
  })
  const freeing = spyOn(URL, 'revokeObjectURL')

  return () => {
    framing.mockRestore()
    freeing.mockRestore()
  }
}

function aFrameIsPresented() {
  for (const callback of framesAwaited.splice(0)) {
    callback(performance.now(), {} as VideoFrameCallbackMetadata)
  }
}

export const 静止画が先に届き映像が出たら外す: Story = {
  args: { openSocket: stillFirst },
  beforeEach: presentingFramesByHand,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const href = await stillShown(canvasElement)
    const still = theStill(canvasElement)!
    const video = canvasElement.querySelector('video')!

    await expect(livePlayer(canvasElement)).toHaveAttribute(
      'data-phase',
      'starting',
    )
    await expect(
      canvasElement.querySelector('[data-slot="live-startup-brief"]'),
    ).toHaveTextContent(/を準備しています/)
    await expect(canvas.queryByText('最初の絵')).toBeNull()
    await expect(still.getBoundingClientRect().toJSON()).toEqual(
      video.getBoundingClientRect().toJSON(),
    )
    await expect(getComputedStyle(still).objectFit).toBe(
      getComputedStyle(video).objectFit,
    )

    await userEvent.click(canvas.getByRole('button', { name: '消音' }))
    await expect(canvas.getByRole('button', { name: '消音' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    opened[0].say(PICTURED)

    await waitFor(() =>
      expect(livePlayer(canvasElement)).toHaveAttribute(
        'data-phase',
        'buffering',
      ),
    )
    await expect(canvas.getByText('バッファリング中')).toBeVisible()
    await expect(theStill(canvasElement)).not.toBeNull()
    await expect(URL.revokeObjectURL).not.toHaveBeenCalled()

    aFrameIsPresented()

    await waitFor(() => expect(theStill(canvasElement)).toBeNull())
    await expect(URL.revokeObjectURL).toHaveBeenCalledWith(href)
  },
}

export const 静止画は字幕の下: Story = {
  args: { openSocket: stillUnderACaption },
  play: async ({ canvasElement }) => {
    await stillShown(canvasElement)
    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'shown',
      ),
    )

    const still = theStill(canvasElement)!
    const layer = captionLayer(canvasElement)

    await expect(still.parentElement).toBe(layer.parentElement)
    await expect(
      still.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    await expect(getComputedStyle(still).zIndex).toBe('auto')
    await expect(getComputedStyle(layer).zIndex).toBe('auto')
  },
}

export const 静止画は局を替えたら外す: Story = {
  args: { openSocket: stillOnTheFirstWireOnly },
  beforeEach: presentingFramesByHand,
  render: (args) => <Choosing {...args} from={CHOSEN.watching!.channel.id} />,
  play: async ({ canvasElement }) => {
    const href = await stillShown(canvasElement)
    const list = canvasElement.querySelector<HTMLElement>(
      '[data-slot="channel-list"]',
    )!

    await userEvent.click(
      within(list).getByRole('button', { name: /中央テレビ1/ }),
    )

    await waitFor(() => expect(opened).toHaveLength(2))
    await waitFor(() => expect(theStill(canvasElement)).toBeNull())
    await expect(URL.revokeObjectURL).toHaveBeenCalledWith(href)
  },
}

export const 静止画は撤収で外す: Story = {
  args: { openSocket: stillFirst },
  beforeEach: presentingFramesByHand,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const href = await stillShown(canvasElement)

    opened[0].say(frameOf('control', 0, endingPayload('wentQuiet')))

    await expect(
      await canvas.findByText('映像が届かなくなりました'),
    ).toBeVisible()
    await expect(theStill(canvasElement)).toBeNull()
    await expect(URL.revokeObjectURL).toHaveBeenCalledWith(href)
  },
}

export const 静止画が届かなければ今までどおり: Story = {
  args: { openSocket: stalling },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(await canvas.findByText('バッファリング中')).toBeVisible()
    await expect(theStill(canvasElement)).toBeNull()
  },
}

export const 字幕あり: Story = {
  args: { openSocket: captioned },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'shown',
      ),
    )
    await expect(canvas.getByRole('button', { name: '字幕' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

export const ライブの歯車でも字幕の見た目を変える: Story = {
  args: { openSocket: captioned },
  beforeEach: () => {
    const forget = () => {
      document.cookie = `${CAPTION_STYLE_COOKIE}=;path=/;max-age=0`
    }

    forget()

    return forget
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'shown',
      ),
    )
    await expect(captionLayer(canvasElement)).toHaveAttribute(
      'data-look',
      'as-broadcast',
    )

    await userEvent.click(canvas.getByRole('button', { name: '設定' }))
    await userEvent.click(
      await screen.findByRole('button', { name: '字幕を変更' }),
    )
    await userEvent.click(
      within(screen.getByRole('group', { name: '背景' })).getByRole('button', {
        name: 'なし',
      }),
    )
    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-look',
        'restyled',
      ),
    )
    await expect(cookieIn(document.cookie, CAPTION_STYLE_COOKIE)).toBe('bn')
    await userEvent.click(canvas.getByRole('button', { name: '設定' }))
    await waitFor(() =>
      expect(screen.queryByRole('group', { name: '背景' })).toBeNull(),
    )
  },
}

export const 字幕なし: Story = {
  args: { openSocket: uncaptioned },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByText('チャンネルを準備しています')
    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'none',
      ),
    )
  },
}

export const 字幕を消す: Story = {
  args: { openSocket: captioned },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'shown',
      ),
    )

    const toggle = canvas.getByRole('button', { name: '字幕' })

    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(captionLayer(canvasElement)).toHaveAttribute(
      'data-caption',
      'off',
    )

    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(captionLayer(canvasElement)).toHaveAttribute(
      'data-caption',
      'shown',
    )
  },
}

export const 再生不能: Story = {
  args: { openSocket: undecodable },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      await canvas.findByText('このブラウザーでは再生できません'),
    ).toBeVisible()
    await expect(canvas.queryByRole('button', { name: '再試行' })).toBeNull()
  },
}

export const 映像を受け付けられない: Story = {
  args: { openSocket: unappendable },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      await canvas.findByText('映像を再生できなくなりました'),
    ).toBeVisible()
    await expect(
      canvas.queryByText('このブラウザーでは再生できません'),
    ).toBeNull()
    await expect(canvas.getByRole('button', { name: '再試行' })).toBeEnabled()
    await waitFor(() => expect(opened[0]?.readyState).toBe(3))
  },
}

export const 何も言わずに閉じた: Story = {
  args: { openSocket: closingCleanly, askSignedOut: probing },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(await canvas.findByText('配信が終了しました')).toBeVisible()
    await expect(canvas.queryByText('接続が切れました')).toBeNull()
    await expect(canvas.getByRole('button', { name: '再試行' })).toBeEnabled()
    await expect(probed).toHaveLength(0)
  },
}

export const 失敗すれば字幕は残らない: Story = {
  args: { openSocket: captioned },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'shown',
      ),
    )

    opened[0].say(frameOf('control', 0, endingPayload('takenForARecording')))
    opened[0].drop(1000)

    await expect(
      await canvas.findByText('録画のために切れました'),
    ).toBeVisible()
    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute('data-drawn', 'no'),
    )
    await expect(captionLayer(canvasElement)).toHaveAttribute(
      'data-caption',
      'off',
    )
  },
}

export const 起動が終わらない: Story = {
  args: { openSocket: securing, startupDeadlineMs: 700 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      await canvas.findByText('チャンネルを準備しています'),
    ).toBeVisible()

    await expect(
      await canvas.findByText('映像が始まりませんでした', undefined, {
        timeout: 4000,
      }),
    ).toBeVisible()
    await expect(canvas.queryByText('チャンネルを準備しています')).toBeNull()
    await expect(canvas.getByRole('button', { name: '再試行' })).toBeVisible()

    await waitFor(() => expect(opened[0]?.readyState).toBe(3))
    await expect(opened[0]?.sent.length).toBeGreaterThan(0)
  },
}

export const 断りは時間で書き換わらない: Story = {
  args: { openSocket: refusing('noSuchChannel'), startupDeadlineMs: 300 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      await canvas.findByText('チャンネルが見つかりません'),
    ).toBeVisible()

    await new Promise((rest) => setTimeout(rest, 1200))

    await expect(canvas.getByText('チャンネルが見つかりません')).toBeVisible()
    await expect(canvas.queryByText('映像が始まりませんでした')).toBeNull()
    await expect(canvas.queryByRole('button', { name: '再試行' })).toBeNull()
  },
}

export const 空状態: Story = {
  args: {
    screen: { ...UNCHOSEN, kind: 'terrestrial', kinds: [], channels: [] },
    openSocket: nothingToWatch,
  },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByText('視聴できるチャンネルがありません'),
    ).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'チャンネルへ' }),
    ).toHaveAttribute('href', '/settings/channels')
    await expect(canvas.queryByRole('group', { name: '放送の種別' })).toBeNull()

    await expect(
      canvasElement.querySelector('[data-slot="channel-grid"]'),
    ).toBeNull()
  },
}

export const 空状態_この種別にチャンネルが無い: Story = {
  args: {
    screen: {
      ...UNCHOSEN,
      kind: 'cs110',
      kinds: ['terrestrial'],
      channels: [],
    },
    openSocket: nothingToWatch,
  },
  parameters: {
    nextjs: {
      appDirectory: true,
      navigation: { pathname: '/live', query: { kind: 'cs110' } },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByText('CS110のチャンネルがありません'),
    ).toBeVisible()
    await expect(
      canvas.queryByText('視聴できるチャンネルがありません'),
    ).toBeNull()
    await expect(
      canvas.queryByRole('link', { name: 'チャンネルへ' }),
    ).toBeNull()

    await userEvent.click(
      canvas.getByRole('button', { name: '地上波のチャンネルへ' }),
    )
    await waitFor(() => expect(getRouter().push).toHaveBeenCalled())
    await expect(getRouter().push.mock.calls[0][0] as string).not.toContain(
      'kind=',
    )
  },
}

export const 種別が1つなら帯を出さない: Story = {
  args: {
    screen: { ...UNCHOSEN, kinds: ['terrestrial'] },
    openSocket: nothingToWatch,
  },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.queryByRole('group', { name: '放送の種別' })).toBeNull()
    await expect(
      canvasElement.querySelector('[data-slot="channel-grid"]'),
    ).not.toBeNull()
  },
}

export const 空状態_チューナーなし: Story = {
  args: {
    screen: { ...UNCHOSEN, tuners: 0 },
    openSocket: nothingToWatch,
  },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByText('チューナーがありません')).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: 'チューナーへ' }),
    ).toHaveAttribute('href', '/settings/tuners')

    await expect(
      canvasElement.querySelector('[data-slot="channel-grid"]'),
    ).toBeNull()
    await expect(canvas.queryByRole('button', { name: '地上波' })).toBeNull()
  },
}

export const 空状態_チューナーが数えられない: Story = {
  args: {
    screen: { ...UNCHOSEN, tuners: undefined },
    openSocket: nothingToWatch,
  },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.queryByText('チューナーがありません')).toBeNull()
    await expect(
      canvasElement.querySelector('[data-slot="channel-grid"]'),
    ).not.toBeNull()
  },
}

export const 空状態_番組情報なし: Story = {
  args: {
    screen: {
      ...UNCHOSEN,
      channels: UNCHOSEN.channels.map((channel) => ({
        ...channel,
        now: undefined,
        next: undefined,
        progressPct: undefined,
      })),
    },
    openSocket: nothingToWatch,
  },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvasElement.querySelectorAll('[data-slot="channel-grid"] > li').length,
    ).toBe(UNCHOSEN.channels.length)
    await expect(canvas.getAllByText('番組情報がありません').length).toBe(
      UNCHOSEN.channels.length,
    )

    await expect(canvas.getByText('まだ番組情報がありません')).toBeVisible()
    await expect(
      canvas.getByRole('link', { name: '番組表へ' }),
    ).toHaveAttribute('href', '/guide')
  },
}

export const 番組情報が一部だけ無いときは言わない: Story = {
  args: {
    screen: {
      ...UNCHOSEN,
      channels: UNCHOSEN.channels.map((channel, at) =>
        at === 0
          ? { ...channel, now: undefined, progressPct: undefined }
          : channel,
      ),
    },
    openSocket: nothingToWatch,
  },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const silent = canvas.getAllByText('番組情報がありません')

    await expect(silent.length).toBeLessThan(UNCHOSEN.channels.length)
    await expect(silent.length).toBeGreaterThan(0)
    await expect(canvas.queryByText('まだ番組情報がありません')).toBeNull()
  },
}

function asideWidth(canvasElement: HTMLElement): number {
  return canvasElement.querySelector('main aside')?.clientWidth ?? 0
}

function foldPhaseOf(canvasElement: HTMLElement): string | null {
  return (
    canvasElement
      .querySelector('[data-slot="channel-list"]')
      ?.getAttribute('data-fold') ?? null
  )
}

function rowDelaysOf(canvasElement: HTMLElement): string[] {
  return [
    ...canvasElement.querySelectorAll<HTMLElement>(
      '[data-slot="channel-list"] li',
    ),
  ].map((one) => one.style.transitionDelay)
}

function listWidth(canvasElement: HTMLElement): number {
  return (
    canvasElement.querySelector('[data-slot="channel-list"]')?.clientWidth ?? 0
  )
}

function columnRunning(canvasElement: HTMLElement): string[] {
  const aside = canvasElement.querySelector('main aside')

  return (aside?.getAnimations() ?? []).map((one) =>
    one instanceof CSSTransition ? one.transitionProperty : '',
  )
}

function transitionOn(
  element: Element | null,
  property: string,
): CSSTransition | undefined {
  return (element?.getAnimations() ?? []).find(
    (one): one is CSSTransition =>
      one instanceof CSSTransition && one.transitionProperty === property,
  )
}

function runsFor(element: Element | null, property: string): number {
  const took = transitionOn(element, property)?.effect?.getComputedTiming()
    .duration

  return typeof took === 'number' ? took : 0
}

function waitsFor(element: Element | null, property: string): number {
  const held = transitionOn(element, property)?.effect?.getComputedTiming()
    .delay

  return typeof held === 'number' ? held : 0
}

function firstRow(canvasElement: HTMLElement): Element | null {
  return canvasElement.querySelector('[data-slot="channel-list"] li')
}

function foldLengths(canvasElement: HTMLElement): {
  column: number
  band: number
} {
  return {
    column: runsFor(canvasElement.querySelector('main aside'), 'width'),
    band: runsFor(firstRow(canvasElement), 'translate'),
  }
}

function rowTravelOf(canvasElement: HTMLElement): number {
  const row = firstRow(canvasElement)
  const listed = canvasElement.querySelector('[data-slot="channel-list"] ul')

  if (row === null || listed === null) {
    return Number.NaN
  }

  return Math.round(
    row.getBoundingClientRect().left -
      listed.getBoundingClientRect().left -
      parseFloat(getComputedStyle(listed).paddingLeft),
  )
}

function pageScrollsSideways(): boolean {
  const page = document.documentElement

  return page.scrollWidth > page.clientWidth
}

function foldRunning(canvasElement: HTMLElement): Animation[] {
  const listed = canvasElement.querySelector('[data-slot="channel-list"]')
  const press = listed?.querySelector('button[aria-label="チャンネル一覧"]')

  return (listed?.getAnimations({ subtree: true }) ?? []).filter((one) => {
    const moved =
      one.effect instanceof KeyframeEffect ? one.effect.target : null

    return moved !== null && press?.contains(moved) !== true
  })
}

export const 一覧を畳む: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const fold = canvas.getByRole('button', { name: 'チャンネル一覧' })

    await expect(fold).toHaveAttribute('aria-expanded', 'true')
    await expect(canvas.getByRole('button', { name: '地上波' })).toBeVisible()

    const wide = asideWidth(canvasElement)

    await userEvent.click(fold)
    await slidOutWhole(fold.closest('aside')!)

    await expect(fold).toHaveAttribute('aria-expanded', 'false')
    await expect(cookieIn(document.cookie, LIVE_CHANNELS_FOLDED)).toBe('folded')

    await waitFor(async () => {
      await expect(canvas.queryByRole('button', { name: '地上波' })).toBeNull()
      await expect(asideWidth(canvasElement)).toBeLessThan(wide)
    })

    await userEvent.click(fold)

    await expect(fold).toHaveAttribute('aria-expanded', 'true')
    await expect(canvas.getByRole('button', { name: '地上波' })).toBeVisible()

    await waitFor(async () => {
      await expect(foldPhaseOf(canvasElement)).toBe('still')
      await expect(asideWidth(canvasElement)).toBe(wide)
    })
  },
}

export const 畳んだまま開く: Story = {
  args: { channelsFolded: true },
  beforeEach: () => {
    opened.length = 0
    document.cookie = storingCookie(LIVE_CHANNELS_FOLDED, 'folded')
    document.cookie = forgettingCookie(LIVE_SUB_CHANNELS_FOLDED)
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('button', { name: 'チャンネル一覧' }),
    ).toHaveAttribute('aria-expanded', 'false')
    await expect(canvas.queryByRole('button', { name: '地上波' })).toBeNull()
    await expect(foldPhaseOf(canvasElement)).toBe('still')
    await expect(foldRunning(canvasElement)).toHaveLength(0)
    await expect(columnRunning(canvasElement)).toHaveLength(0)
  },
}

export const 選局前は畳めない: Story = {
  args: {
    screen: UNCHOSEN,
    openSocket: nothingToWatch,
    channelsFolded: true,
  },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  beforeEach: () => {
    opened.length = 0
    document.cookie = storingCookie(LIVE_CHANNELS_FOLDED, 'folded')
    document.cookie = forgettingCookie(LIVE_SUB_CHANNELS_FOLDED)
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.queryByRole('button', { name: 'チャンネル一覧' }),
    ).toBeNull()
    await expect(canvas.getByRole('button', { name: '地上波' })).toBeVisible()
  },
}

export const 一覧を開いたまま: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(canvas.getByRole('button', { name: '地上波' })).toBeVisible()
    await expect(foldPhaseOf(canvasElement)).toBe('still')
    await expect(foldRunning(canvasElement)).toHaveLength(0)
    await expect(rowDelaysOf(canvasElement).join('')).toBe('')
    await expect(rowTravelOf(canvasElement)).toBe(0)
  },
}

export const 一覧が開くあいだ: Story = {
  args: { channelsFolded: true },
  beforeEach: () => {
    opened.length = 0
    document.cookie = storingCookie(LIVE_CHANNELS_FOLDED, 'folded')
    document.cookie = forgettingCookie(LIVE_SUB_CHANNELS_FOLDED)
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const fold = canvas.getByRole('button', { name: 'チャンネル一覧' })

    await userEvent.click(fold)

    const phase = foldPhaseOf(canvasElement)
    const delays = rowDelaysOf(canvasElement)
    const running = foldRunning(canvasElement).length

    await expect(phase).toBe('opening')
    await expect(running).toBeGreaterThan(0)
    await expect(columnRunning(canvasElement)).toEqual(['width'])
    await expect(listWidth(canvasElement)).toBe(372)
    await expect(foldLengths(canvasElement)).toEqual({ column: 300, band: 300 })
    await expect(
      waitsFor(canvasElement.querySelector('main aside'), 'width'),
    ).toBe(0)
    await expect(delays).toHaveLength(9)
    await expect(delays[0]).toBe('44ms')
    await expect(delays[1]).toBe('66ms')
    await expect(delays.at(-1)).toBe('220ms')
    await expect(pageScrollsSideways()).toBe(false)

    await waitFor(async () => {
      await expect(foldPhaseOf(canvasElement)).toBe('still')
    })
    await expect(foldRunning(canvasElement)).toHaveLength(0)
  },
}

export const 一覧が閉じるあいだ: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const fold = canvas.getByRole('button', { name: 'チャンネル一覧' })
    const wide = asideWidth(canvasElement)

    await userEvent.click(fold)

    const phase = foldPhaseOf(canvasElement)
    const delays = rowDelaysOf(canvasElement)
    const column = columnRunning(canvasElement)
    const inside = listWidth(canvasElement)

    await expect(phase).toBe('closing')
    await expect(column).toEqual(['width'])
    await expect(inside).toBe(wide)
    await expect(foldLengths(canvasElement)).toEqual({ column: 300, band: 300 })
    await expect(
      waitsFor(canvasElement.querySelector('main aside'), 'width'),
    ).toBe(220)
    await expect(delays).toHaveLength(9)
    await expect(delays[0]).toBe('176ms')
    await expect(delays[1]).toBe('154ms')
    await expect(delays.at(-1)).toBe('0ms')
    await expect(pageScrollsSideways()).toBe(false)

    await waitFor(async () => {
      await expect(asideWidth(canvasElement)).toBeLessThan(wide)
    })
    await waitFor(async () => {
      await expect(foldPhaseOf(canvasElement)).toBe('still')
    })
    await expect(columnRunning(canvasElement)).toHaveLength(0)
  },
}

export const 畳みかけて開き直す: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const fold = canvas.getByRole('button', { name: 'チャンネル一覧' })
    const wide = asideWidth(canvasElement)

    await userEvent.click(fold)
    await expect(foldPhaseOf(canvasElement)).toBe('closing')

    await userEvent.click(fold)

    const phase = foldPhaseOf(canvasElement)
    const delays = rowDelaysOf(canvasElement)

    await expect(phase).toBe('opening')
    await expect(delays.join('')).toBe('')
    await expect(
      waitsFor(canvasElement.querySelector('main aside'), 'width'),
    ).toBe(0)

    await waitFor(async () => {
      await expect(foldPhaseOf(canvasElement)).toBe('still')
    })
    await expect(canvas.getByRole('button', { name: '地上波' })).toBeVisible()
    await expect(asideWidth(canvasElement)).toBe(wide)
    await expect(foldRunning(canvasElement)).toHaveLength(0)
  },
}

export const 動きを減らす設定では一息で畳む: Story = {
  beforeEach: () => {
    opened.length = 0
    document.cookie = forgettingCookie(LIVE_CHANNELS_FOLDED)
    document.cookie = forgettingCookie(LIVE_SUB_CHANNELS_FOLDED)

    return askedForLessMotion()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const fold = canvas.getByRole('button', { name: 'チャンネル一覧' })
    const wide = asideWidth(canvasElement)

    await userEvent.click(fold)

    await expect(foldPhaseOf(canvasElement)).toBe('still')
    await expect(canvas.queryByRole('button', { name: '地上波' })).toBeNull()
    await expect(asideWidth(canvasElement)).toBeLessThan(wide)
    await expect(foldRunning(canvasElement)).toHaveLength(0)
    await expect(columnRunning(canvasElement)).toHaveLength(0)

    await userEvent.click(fold)

    await expect(foldPhaseOf(canvasElement)).toBe('still')
    await expect(canvas.getByRole('button', { name: '地上波' })).toBeVisible()
    await expect(asideWidth(canvasElement)).toBe(wide)
    await expect(foldRunning(canvasElement)).toHaveLength(0)
  },
}

export const 表示の設定で動きを切っていると一息で畳む: Story = {
  beforeEach: () => {
    opened.length = 0
    document.cookie = forgettingCookie(LIVE_CHANNELS_FOLDED)
    document.cookie = forgettingCookie(LIVE_SUB_CHANNELS_FOLDED)
    document.documentElement.dataset.motion = 'still'

    return () => {
      delete document.documentElement.dataset.motion
    }
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const fold = canvas.getByRole('button', { name: 'チャンネル一覧' })
    const wide = asideWidth(canvasElement)

    await userEvent.click(fold)

    await expect(foldPhaseOf(canvasElement)).toBe('still')
    await expect(canvas.queryByRole('button', { name: '地上波' })).toBeNull()
    await expect(asideWidth(canvasElement)).toBeLessThan(wide)
    await expect(foldRunning(canvasElement)).toHaveLength(0)
    await expect(columnRunning(canvasElement)).toHaveLength(0)
  },
}

export const 動きを入に選んでいれば端末が減らしていても流れて畳む: Story = {
  beforeEach: () => {
    opened.length = 0
    document.cookie = forgettingCookie(LIVE_CHANNELS_FOLDED)
    document.cookie = forgettingCookie(LIVE_SUB_CHANNELS_FOLDED)
    document.documentElement.dataset.motion = 'moves'
    const restore = askedForLessMotion()

    return () => {
      restore()
      delete document.documentElement.dataset.motion
    }
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const fold = canvas.getByRole('button', { name: 'チャンネル一覧' })

    await userEvent.click(fold)

    await expect(foldPhaseOf(canvasElement)).toBe('closing')
    await expect(columnRunning(canvasElement)).toEqual(['width'])

    await waitFor(async () => {
      await expect(foldPhaseOf(canvasElement)).toBe('still')
    })
  },
}

export const 長い一覧でも畳みの長さは変わらない: Story = {
  args: { screen: MANY, channelsFolded: true },
  beforeEach: () => {
    opened.length = 0
    document.cookie = storingCookie(LIVE_CHANNELS_FOLDED, 'folded')
    document.cookie = forgettingCookie(LIVE_SUB_CHANNELS_FOLDED)
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const fold = canvas.getByRole('button', { name: 'チャンネル一覧' })

    await userEvent.click(fold)

    const delays = rowDelaysOf(canvasElement)

    await expect(delays).toHaveLength(MANY.channels.length)
    await expect(delays[0]).toBe('44ms')
    await expect(delays[8]).toBe('220ms')
    await expect(new Set(delays.slice(8)).size).toBe(1)

    await waitFor(async () => {
      await expect(foldPhaseOf(canvasElement)).toBe('still')
    })
    await expect(foldRunning(canvasElement)).toHaveLength(0)
  },
}

function livePlayer(canvasElement: HTMLElement): HTMLElement {
  const found = canvasElement.querySelector('[data-slot="live-player"]')

  if (!(found instanceof HTMLElement)) {
    throw new Error('the live player is not on the screen')
  }

  return found
}

function aim(on: HTMLElement) {
  on.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
}

function press(on: HTMLElement, key: string) {
  on.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
}

export const キーで音量と消音: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const level = canvas.getByRole('slider', { name: '音量' })
    const quiet = canvas.getByRole('button', { name: '消音' })
    const player = livePlayer(canvasElement)

    aim(player)
    press(player, 'ArrowDown')
    press(player, 'ArrowDown')
    await waitFor(() => expect(level).toHaveValue('90'))

    press(player, 'm')
    await waitFor(() => expect(quiet).toHaveAttribute('aria-pressed', 'true'))

    press(player, 'm')
    await waitFor(() => expect(quiet).toHaveAttribute('aria-pressed', 'false'))
    await expect(level).toHaveValue('90')
  },
}

export const 送りと戻しはライブに無い: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const player = livePlayer(canvasElement)

    await expect(canvas.queryByRole('slider', { name: '再生位置' })).toBeNull()

    const level = canvas.getByRole('slider', { name: '音量' })

    aim(player)
    press(player, 'ArrowLeft')
    press(player, 'ArrowRight')

    await expect(level).toHaveValue('100')
    await expect(canvas.getByRole('button', { name: '消音' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  },
}

export const 映像の上だけが押せる: Story = {
  args: { openSocket: stalling },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-slot="player-press"]'),
      ).not.toBeNull(),
    )
  },
}

export const 失敗中は映像を押せない: Story = {
  args: { openSocket: ending('takenForARecording') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByRole('button', { name: '再試行' })
    await expect(
      canvasElement.querySelector('[data-slot="player-press"]'),
    ).toBeNull()
  },
}

export const 操作列は透かしの上: Story = {
  args: { openSocket: stalling },
  play: async ({ canvasElement }) => {
    const chrome = canvasElement.querySelector('[data-slot="player-chrome"]')
    const title = canvasElement.querySelector('[data-slot="live-title"]')

    await waitFor(() => expect(chrome).toHaveAttribute('data-up', 'true'))
    await expect(getComputedStyle(chrome as Element).backgroundImage).toContain(
      'linear-gradient',
    )
    await expect(getComputedStyle(title as Element).backgroundImage).toContain(
      'linear-gradient',
    )
    await expect(title).toHaveAttribute('data-up', 'true')
  },
}

export const 停止中は中央に印: Story = {
  args: { openSocket: stalling },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-slot="player-press"]'),
      ).not.toBeNull(),
    )

    const video = canvasElement.querySelector('video') as HTMLVideoElement

    video.dispatchEvent(new Event('playing'))
    video.dispatchEvent(new Event('pause'))

    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-slot="player-center-standing"]'),
      ).not.toBeNull(),
    )

    const bar = canvasElement.querySelector(
      '[data-slot="player-chrome"]',
    ) as HTMLElement

    await userEvent.click(
      await within(bar).findByRole('button', { name: '再生' }),
    )
    await waitFor(() =>
      expect(
        canvasElement.querySelector('[data-slot="player-center-bezel"] span'),
      ).not.toBeNull(),
    )
  },
}

export const 指で映像を叩くと操作列が出入りし止まらない: Story = {
  args: { openSocket: stalling },
  play: async ({ canvasElement }) => {
    const area = await waitFor(() => {
      const found = canvasElement.querySelector('[data-slot="player-press"]')

      if (!(found instanceof HTMLElement)) {
        throw new Error('the picture has nothing to press yet')
      }

      return found
    })
    const chrome = canvasElement.querySelector('[data-slot="player-chrome"]')
    const video = canvasElement.querySelector('video') as HTMLVideoElement

    video.dispatchEvent(new Event('playing'))
    await waitFor(() => expect(chrome).toHaveAttribute('data-up', 'true'))

    const paused = spyOn(HTMLMediaElement.prototype, 'pause')
    const played = spyOn(HTMLMediaElement.prototype, 'play')

    try {
      await userEvent.pointer({ keys: '[TouchA]', target: area })
      await waitFor(() => expect(chrome).not.toHaveAttribute('data-up'))

      await new Promise((rest) => setTimeout(rest, 400))
      await userEvent.pointer({ keys: '[TouchA]', target: area })
      await waitFor(() => expect(chrome).toHaveAttribute('data-up', 'true'))

      await expect(paused).not.toHaveBeenCalled()
      await expect(played).not.toHaveBeenCalled()
      await expect(
        canvasElement.querySelector('[data-slot="player-center-bezel"] span'),
      ).toBeNull()
    } finally {
      paused.mockRestore()
      played.mockRestore()
    }
  },
}

export const 鍵で字幕: Story = {
  args: { openSocket: captioned },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const player = livePlayer(canvasElement)
    const toggle = await canvas.findByRole('button', { name: '字幕' })

    await expect(toggle).toHaveAttribute('aria-pressed', 'true')

    press(player, 'c')
    await waitFor(() => expect(toggle).toHaveAttribute('aria-pressed', 'false'))

    press(player, 'c')
    await waitFor(() => expect(toggle).toHaveAttribute('aria-pressed', 'true'))
  },
}

export const 断られたらバーごと消える: Story = {
  args: { openSocket: ending('takenForARecording') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await canvas.findByRole('button', { name: '再試行' })
    await expect(canvas.queryByRole('button', { name: '全画面' })).toBeNull()
    await expect(canvas.queryByRole('button', { name: '字幕' })).toBeNull()
    await expect(canvas.queryByRole('slider', { name: '音量' })).toBeNull()
  },
}

const withAPicture = scripted((socket) => {
  socket.say(progress(LOCKED))
  socket.say(CAPTION_CANVAS)
  socket.say(CAPTION_SHOWN)
  socket.say(PICTURED)
})

interface Laid {
  name: string
  lit: number
}

const laid: Laid[] = []

const OVER_A_BROADCAST = { width: 1440, height: 1080 }

const capturing: TakeCapture = async ({ name, over }) => {
  const plate = document.createElement('canvas')

  plate.width = OVER_A_BROADCAST.width
  plate.height = OVER_A_BROADCAST.height

  const context = plate.getContext('2d') as CanvasRenderingContext2D

  over?.(context, OVER_A_BROADCAST)

  const pixels = context.getImageData(0, 0, plate.width, plate.height).data
  let lit = 0

  for (let at = 3; at < pixels.length; at += 4) {
    if (pixels[at] > 0) {
      lit += 1
    }
  }

  laid.push({ name, lit })

  return 'saved'
}

const CAPTURED_NAME = /^みなと総合1 \d{4}-\d{2}-\d{2} \d{2}-\d{2}-\d{2}\.png$/

export const キャプチャは画面のとおり字幕ごと: Story = {
  args: { openSocket: withAPicture, takeCapture: capturing },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'shown',
      ),
    )

    laid.length = 0
    await userEvent.click(canvas.getByRole('button', { name: 'キャプチャ' }))
    await waitFor(() => expect(laid).toHaveLength(1))

    await expect(laid[0].name).toMatch(CAPTURED_NAME)
    await expect(laid[0].lit).toBeGreaterThan(0)
    await expect(
      canvas.getByText(saying('キャプチャを保存しました。')),
    ).toBeVisible()
  },
}

export const 字幕を消したキャプチャに字幕は入らない: Story = {
  args: { openSocket: withAPicture, takeCapture: capturing },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'shown',
      ),
    )

    await userEvent.click(canvas.getByRole('button', { name: '字幕' }))
    await expect(captionLayer(canvasElement)).toHaveAttribute(
      'data-caption',
      'off',
    )

    laid.length = 0
    await userEvent.click(canvas.getByRole('button', { name: 'キャプチャ' }))
    await waitFor(() => expect(laid).toHaveLength(1))

    await expect(laid[0].lit).toBe(0)
  },
}

export const ピクチャーインピクチャー: Story = {
  args: { openSocket: withAPicture },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'shown',
      ),
    )

    const picture = canvasElement.querySelector('video') as HTMLVideoElement
    const control = canvas.getByRole('button', {
      name: 'ピクチャーインピクチャー',
    })

    await expect(control).toHaveAttribute('aria-pressed', 'false')

    const outIs = (out: boolean) => {
      Object.defineProperty(document, 'pictureInPictureElement', {
        value: out ? picture : null,
        configurable: true,
      })
      picture.dispatchEvent(
        new Event(out ? 'enterpictureinpicture' : 'leavepictureinpicture', {
          bubbles: true,
        }),
      )
    }

    try {
      outIs(true)

      await waitFor(() =>
        expect(control).toHaveAttribute('aria-pressed', 'true'),
      )
      await expect(
        canvas.getByText('ピクチャーインピクチャーで再生中'),
      ).toBeVisible()
      await waitFor(() =>
        expect(captionLayer(canvasElement)).toHaveAttribute(
          'data-caption',
          'off',
        ),
      )

      outIs(false)

      await waitFor(() =>
        expect(control).toHaveAttribute('aria-pressed', 'false'),
      )
      await waitFor(() =>
        expect(captionLayer(canvasElement)).toHaveAttribute(
          'data-caption',
          'shown',
        ),
      )
      await expect(
        canvas.queryByText('ピクチャーインピクチャーで再生中'),
      ).toBeNull()
    } finally {
      Reflect.deleteProperty(document, 'pictureInPictureElement')
    }
  },
}

export const 要素の全画面が無いときはページの中で窓いっぱいに: Story = {
  args: { openSocket: withAPicture },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'shown',
      ),
    )
    await fillsTheWindowWithoutElementFullscreen(
      canvasElement,
      'live-player',
      'live-captions',
      'missing',
    )
  },
}

export const 要素の全画面を断られたらページの中で窓いっぱいに: Story = {
  args: { openSocket: withAPicture },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'shown',
      ),
    )
    await fillsTheWindowWithoutElementFullscreen(
      canvasElement,
      'live-player',
      'live-captions',
      'refused',
    )
  },
}

export const ピクチャーインピクチャーを断る映像: Story = {
  args: { openSocket: withAPicture },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() =>
      expect(captionLayer(canvasElement)).toHaveAttribute(
        'data-caption',
        'shown',
      ),
    )

    const picture = canvasElement.querySelector('video') as HTMLVideoElement

    Object.defineProperty(picture, 'webkitSupportsPresentationMode', {
      value: (mode: string) => mode !== 'picture-in-picture',
      configurable: true,
    })
    picture.dispatchEvent(new Event('leavepictureinpicture', { bubbles: true }))

    await waitFor(() =>
      expect(
        canvas.queryByRole('button', { name: 'ピクチャーインピクチャー' }),
      ).toBeNull(),
    )
    await expect(canvas.getByRole('button', { name: '全画面' })).toBeVisible()
  },
}

function liveTipOf(
  canvasElement: HTMLElement,
  name: string | RegExp,
): HTMLElement {
  const bar = canvasElement.querySelector('[data-slot="player-chrome"]')

  if (!(bar instanceof HTMLElement)) {
    throw new Error('the bar is not on the screen')
  }

  const control = within(bar).getByRole('button', { name })
  const held = control.closest('[data-slot="player-tip"]')

  if (!(held instanceof HTMLElement)) {
    throw new Error(`${name} is not held by anything that names it`)
  }

  return held
}

function liveNamed(canvasElement: HTMLElement): HTMLElement | null {
  return canvasElement.querySelector('[data-slot="player-tip-name"]')
}

function liveCapsOn(said: HTMLElement): string[] {
  return [...said.querySelectorAll('kbd')].map((cap) => cap.textContent ?? '')
}

async function liveRestOn(canvasElement: HTMLElement, name: string | RegExp) {
  await userEvent.hover(liveTipOf(canvasElement, name))
  await waitFor(() => expect(liveNamed(canvasElement)).not.toBeNull(), {
    timeout: 3000,
  })

  return liveNamed(canvasElement) as HTMLElement
}

export const 設定の面を外を押して閉じても名札は残らない: Story = {
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('チャンネルを準備しています')
    await noNameStaysAfterTheFaceCloses(canvasElement)
  },
}

export const Tabで焦点を当てた操作子には名札が出る: Story = {
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('チャンネルを準備しています')
    await tabNamesTheGear(canvasElement)
  },
}

export const 操作子の名前が出る: Story = {
  args: { openSocket: captioned },
  play: async ({ canvasElement }) => {
    const captions = await liveRestOn(canvasElement, '字幕')

    await expect(captions).toHaveTextContent('字幕')
    await expect(liveCapsOn(captions)).toEqual(['C'])

    await userEvent.unhover(liveTipOf(canvasElement, '字幕'))
    await waitFor(() => expect(liveNamed(canvasElement)).toBeNull())

    const capture = await liveRestOn(canvasElement, 'キャプチャ')

    await expect(capture).toHaveTextContent('キャプチャ')
    await expect(liveCapsOn(capture)).toEqual([])
  },
}

export const 送り戻しの鍵は名前にも出ない: Story = {
  args: { openSocket: captioned },
  play: async ({ canvasElement }) => {
    const said = await liveRestOn(canvasElement, /^(再生|一時停止)$/)

    await expect(liveCapsOn(said)).toEqual(['Space'])
    await expect(said).not.toHaveTextContent('←')
    await expect(said).not.toHaveTextContent('→')
  },
}

const THE_CHANNEL_BY_TICKET = new RegExp(
  `^https?://:${A_TICKET}@[^/]+/api/live/32736-1024/stream$`,
)

const THE_CHANNEL_NAMED_BY_WHAT_IS_ON = namedWithTheTicket(
  '/api/live/32736-1024',
  A_TICKET,
  `${CHOSEN.watching?.channel.name} ${CHOSEN.watching?.channel.now?.title}.m3u8`,
)

export const 外部プレイヤーへ渡す: Story = {
  args: { openSocket: withAPicture },
  play: async ({ canvasElement }) => {
    await expect(await openTheHandoverMenu(canvasElement)).toBeVisible()
    await expect(whatIsHanded()).toEqual([])
    await expect(waysToHandOver()).toEqual(['URL をコピー'])

    const copied = await whatWasCopied(async (taken) => {
      await pressInTheHandoverMenu(canvasElement, 'URL をコピー')
      await waitFor(() => expect(taken).toHaveLength(1))
    })

    await expect(copied[0]).toMatch(THE_CHANNEL_BY_TICKET)
    await expect(
      await within(canvasElement).findByText(saying('URL をコピーしました。')),
    ).toBeVisible()
  },
}

export const 外部プレイヤーの札を断られたらその場で言う: Story = {
  args: { openSocket: withAPicture, onTakeTicket: refusingTheTicket },
  play: async ({ canvasElement }) => {
    const copied = await whatWasCopied(async () => {
      await pressInTheHandoverMenu(canvasElement, 'URL をコピー')
      await expect(
        await within(canvasElement).findByText(
          saying(
            'このチャンネルは一覧にないため、外部プレイヤーの札を発行できませんでした。',
          ),
        ),
      ).toBeVisible()
    })

    await expect(copied).toEqual([])
    await expect(
      within(canvasElement).queryByText(
        saying('URL をコピーできませんでした。'),
      ),
    ).toBeNull()
  },
}

export const アプリで開く前に札を断られたらその場で言う: Story = {
  args: { openSocket: withAPicture, onTakeTicket: refusingTheTicket },
  beforeEach: browsingAs(AN_IPAD),
  play: async ({ canvasElement }) => {
    const left = await whereItLeftFor(async () => {
      await pressInTheHandoverMenu(canvasElement, 'VLC で再生')
      await expect(
        await within(canvasElement).findByText(
          saying(
            'このチャンネルは一覧にないため、外部プレイヤーの札を発行できませんでした。',
          ),
        ),
      ).toBeVisible()
    })

    await expect(left).toEqual([])
  },
}

export const 札を頼んだらサインインが切れていた: Story = {
  args: { openSocket: withAPicture, onTakeTicket: noLongerSignedIn },
  play: async ({ canvasElement }) => {
    await whatWasCopied(async () => {
      await pressInTheHandoverMenu(canvasElement, 'URL をコピー')
      await expect(
        await within(canvasElement).findByText(
          saying(
            'サインインが切れているため、外部プレイヤーの札を発行できませんでした。',
          ),
        ),
      ).toBeVisible()
    })
  },
}

export const 札を頼む通信が落ちたらその場で言う: Story = {
  args: { openSocket: withAPicture, onTakeTicket: neverReachingTheServer },
  play: async ({ canvasElement }) => {
    const copied = await whatWasCopied(async () => {
      await pressInTheHandoverMenu(canvasElement, 'URL をコピー')
      await expect(
        await within(canvasElement).findByText(
          saying(
            '外部プレイヤーの札を発行できませんでした。時間をおいてからもう一度お試しください。',
          ),
        ),
      ).toBeVisible()
    })

    await expect(copied).toEqual([])
  },
}

export const AirPlay_はライブに描かない: Story = {
  name: 'AirPlay はライブに描かない',
  args: { openSocket: withAPicture },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvasElement.querySelector('[data-slot="live-player"]'),
    ).toBeVisible()
    await expect(canvas.queryByRole('button', { name: 'AirPlay' })).toBeNull()
    await expect(
      canvas.getByRole('button', { name: '外部プレイヤーで再生' }),
    ).toBeVisible()
  },
}

export const 観ている番組の説明を読める: Story = {
  args: { screen: LONG_WORDS, openSocket: withAPicture },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const panel = canvasElement.querySelector('[data-slot="now-next"]')

    await expect(panel).toBeVisible()
    await expect(
      canvas.getByText(
        /いまも変わらず回り続ける灯りの下で夜明けまで見届ける。/,
      ),
    ).toBeVisible()
    await expect(canvas.getByText('出演')).toBeVisible()
  },
}

export const 選局の一覧は見切れた題名を全文で言う: Story = {
  args: { screen: LONG_WORDS_UNCHOSEN, openSocket: nothingToWatch },
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
}

export const iPad_では外部プレイヤーのアプリで開く: Story = {
  name: 'iPad では外部プレイヤーのアプリで開く',
  args: { openSocket: withAPicture },
  beforeEach: browsingAs(AN_IPAD),
  play: async ({ canvasElement }) => {
    await expect(await openTheHandoverMenu(canvasElement)).toBeVisible()
    await expect(whatIsHanded()).toEqual([])
    await expect(waysToHandOver()).toEqual([
      'VLC で再生',
      'Infuse で再生',
      'URL をコピー',
    ])

    const left = await whereItLeftFor(async (sent) => {
      await pressInTheHandoverMenu(canvasElement, 'VLC で再生')
      await waitFor(() => expect(sent).toHaveLength(1))

      await pressInTheHandoverMenu(canvasElement, 'Infuse で再生')
      await waitFor(() => expect(sent).toHaveLength(2))
    })

    await expect(
      handedTo('vlc-x-callback://x-callback-url/stream?url=', left[0]),
    ).toMatch(THE_CHANNEL_BY_TICKET)
    await expect(
      handedTo('infuse://x-callback-url/play?url=', left[1]),
    ).toMatch(THE_CHANNEL_NAMED_BY_WHAT_IS_ON)
  },
}

export const 広い画面では番組の右から録画し次の番組も1回で予約する: Story = {
  args: { openSocket: withAPicture },
  beforeEach: () => {
    recorded.length = 0
  },
  play: async ({ canvasElement }) => {
    const panel = within(slotted(canvasElement, 'now-next'))

    await userEvent.click(panel.getByRole('button', { name: 'この番組を録画' }))
    await expect(await screen.findByText('録画予約しました')).toBeVisible()
    await expect(recorded).toHaveLength(1)

    const next = slotted(canvasElement, 'live-next')

    await expect(next).toHaveTextContent('クローズアップ列島')
    await userEvent.click(
      within(next).getByRole('button', { name: 'クローズアップ列島を予約' }),
    )
    await waitFor(() => expect(recorded).toHaveLength(2))
    await expect(recorded[1]).not.toBe(recorded[0])
    await expect(
      panel.getByRole('button', { name: /外部プレイヤーで再生/ }),
    ).toBeVisible()
  },
}

function liveFit(canvasElement: HTMLElement): string | null {
  return (
    canvasElement
      .querySelector('[data-slot="player-chrome"]')
      ?.getAttribute('data-fit') ?? null
  )
}

function liveLayer(canvasElement: HTMLElement, slot: string): HTMLElement {
  const found = canvasElement.querySelector(`[data-slot="${slot}"]`)

  if (!(found instanceof HTMLElement)) {
    throw new Error(`${slot} is not on the screen`)
  }

  return found
}

export const 電話の幅では再生を真ん中に置き歯車の仲間を上に置く: Story = {
  args: { openSocket: withAPicture },
  parameters: { screen: { width: 390, height: 844 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => expect(liveFit(canvasElement)).toBe('compact'))

    const player = livePlayer(canvasElement)
    const top = liveLayer(canvasElement, 'player-top')
    const line = liveLayer(canvasElement, 'player-line')
    const sends = canvasElement.querySelector('[data-slot="player-sends"]')
    const frame = player.getBoundingClientRect()

    await expect(
      within(line).queryByRole('button', { name: /^(再生|一時停止)$/ }),
    ).toBeNull()

    if (sends instanceof HTMLElement) {
      const middle = within(sends)
        .getByRole('button', { name: /^(再生|一時停止)$/ })
        .getBoundingClientRect()

      await expect(
        Math.abs(
          middle.left + middle.width / 2 - (frame.left + frame.width / 2),
        ),
      ).toBeLessThan(1)
    } else {
      await expect(canvas.getByRole('status')).toHaveTextContent(
        /^(バッファリング中|.+を準備しています)$/,
      )
    }

    for (const name of ['消音', '字幕', '設定']) {
      await expect(
        within(top).getByRole('button', { name }),
      ).toBeInTheDocument()
    }

    await expect(
      canvas.queryByRole('button', { name: 'キャプチャ' }),
    ).toBeNull()
    await expect(canvas.queryByRole('slider', { name: '音量' })).toBeNull()

    player.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))
    await userEvent.click(within(top).getByRole('button', { name: '設定' }))

    const gear = await canvas.findByRole('region', { name: '設定' })
    const dock = liveLayer(canvasElement, 'player-dock')
    const under = dock.getBoundingClientRect()
    const frame2 = livePlayer(canvasElement).getBoundingClientRect()

    await expect(dock.contains(gear)).toBe(true)
    await expect(dock).toHaveAttribute('data-side', 'under')
    await expect(under.top).toBeGreaterThanOrEqual(frame2.bottom - 0.5)
    await expect(under.top - frame2.bottom).toBeLessThan(16)
    await expect(Math.abs(under.left - frame2.left)).toBeLessThan(1)
    await expect(Math.abs(under.right - frame2.right)).toBeLessThan(1)
    await expect(
      within(gear).getByRole('button', { name: 'キャプチャ' }),
    ).toBeVisible()
    await userEvent.click(within(gear).getByRole('button', { name: '閉じる' }))
    await waitFor(() =>
      expect(canvas.queryByRole('region', { name: '設定' })).toBeNull(),
    )
  },
}

export const 机の幅のライブは今までどおり一行に並べる: Story = {
  args: { openSocket: withAPicture },
  parameters: { screen: { width: 1280, height: 800 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => expect(liveFit(canvasElement)).toBe('wide'))
    await expect(
      canvas.getByRole('button', { name: 'キャプチャ' }),
    ).toBeVisible()
    await expect(canvas.getByRole('slider', { name: '音量' })).toBeVisible()
    await expect(
      canvasElement.querySelector('[data-slot="player-sends"]'),
    ).toBeNull()
  },
}

async function liveMarkStandsWhereThePlayWould(
  canvasElement: HTMLElement,
  plate: HTMLElement,
) {
  const frame = livePlayer(canvasElement).getBoundingClientRect()
  const box = plate.getBoundingClientRect()
  const middle = (one: DOMRect) => ({
    x: one.left + one.width / 2,
    y: one.top + one.height / 2,
  })

  await expect(
    canvasElement.querySelector('[data-slot="player-sends"]'),
  ).toBeNull()
  await expect(Math.abs(middle(box).x - middle(frame).x)).toBeLessThan(1)
  await expect(Math.abs(middle(box).y - (middle(frame).y - 4))).toBeLessThan(1)

  for (const button of livePlayer(canvasElement).querySelectorAll('button')) {
    const one = button.getBoundingClientRect()

    if (one.width === 0) {
      continue
    }

    await expect(
      one.right <= box.left ||
        box.right <= one.left ||
        one.bottom <= box.top ||
        box.bottom <= one.top,
    ).toBe(true)
  }
}

export const 電話の幅ではバッファリングの印を真ん中の再生の位置に出す: Story = {
  args: { openSocket: stalling },
  parameters: { screen: { width: 360, height: 800 } },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(liveFit(canvasElement)).toBe('compact'))

    const plate = await within(canvasElement).findByText('バッファリング中', {
      exact: false,
    })

    await liveMarkStandsWhereThePlayWould(
      canvasElement,
      plate.closest('[role="status"]') as HTMLElement,
    )
  },
}

export const 電話の幅では準備中の印を真ん中の再生の位置に出す: Story = {
  parameters: { screen: { width: 360, height: 800 } },
  play: async ({ canvasElement }) => {
    await waitFor(() => expect(liveFit(canvasElement)).toBe('compact'))

    const plate = await within(canvasElement).findByText(
      'みなと総合1を準備しています',
      { exact: false },
    )

    await liveMarkStandsWhereThePlayWould(
      canvasElement,
      plate.closest('[role="status"]') as HTMLElement,
    )
  },
}

function seen(element: Element | null): boolean {
  if (!(element instanceof HTMLElement)) {
    return false
  }

  const box = element.getBoundingClientRect()

  return (
    getComputedStyle(element).display !== 'none' &&
    box.height > 0 &&
    box.bottom > 0 &&
    box.top < window.innerHeight
  )
}

export const 縦の電話では歯車を開いて送っても下のタブが見えている: Story = {
  args: { openSocket: withAPicture },
  parameters: { screen: { width: 390, height: 844 } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => expect(liveFit(canvasElement)).toBe('compact'))
    livePlayer(canvasElement).dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true }),
    )
    await userEvent.click(canvas.getByRole('button', { name: '設定' }))
    await canvas.findByRole('region', { name: '設定' })

    for (const down of [0, 400, 4000]) {
      window.scrollTo(0, down)
      await waitFor(() =>
        expect(seen(document.querySelector('[data-slot="tab-bar"]'))).toBe(
          true,
        ),
      )
    }

    window.scrollTo(0, 0)
    await userEvent.click(
      within(canvas.getByRole('region', { name: '設定' })).getByRole('button', {
        name: '閉じる',
      }),
    )
  },
}

const ON_ITS_SIDE = { width: 844, height: 390 }

function sidewaysStrip(canvasElement: HTMLElement): HTMLElement {
  const found = canvasElement.querySelector('[data-slot="player-strip"]')

  if (!(found instanceof HTMLElement)) {
    throw new Error("the column at the picture's right is not on the screen")
  }

  return found
}

export const 横向きの電話では観ている間は上の帯も行き先の列も出さず映像を窓の高さいっぱいにする: Story =
  {
    args: { openSocket: withAPicture },
    parameters: { screen: ON_ITS_SIDE, coarse: true },
    play: async ({ canvasElement }) => {
      await waitFor(() => expect(liveFit(canvasElement)).toBe('compact'))
      await expect(seen(document.querySelector('[data-slot="top-bar"]'))).toBe(
        false,
      )
      await expect(seen(document.querySelector('[data-slot="tab-bar"]'))).toBe(
        false,
      )

      const board = livePlayer(canvasElement).getBoundingClientRect()
      const strip = sidewaysStrip(canvasElement).getBoundingClientRect()

      await expect(Math.abs(board.height - window.innerHeight)).toBeLessThan(1)
      await expect(board.right).toBeLessThanOrEqual(strip.left + 0.5)
      await expect(Math.abs(strip.right - window.innerWidth)).toBeLessThan(1)
      await expect(strip.height).toBe(window.innerHeight)
      await expect(
        within(sidewaysStrip(canvasElement)).getByRole('button', {
          name: '番組',
        }),
      ).toBeVisible()
    },
  }

export const 横向きの電話では右の列の局を押すと映像を閉じずに替える: Story = {
  args: { openSocket: withAPicture },
  parameters: { screen: ON_ITS_SIDE, coarse: true },
  play: async ({ canvasElement }) => {
    const strip = within(sidewaysStrip(canvasElement))
    const other = strip.getByRole('button', { name: /中央テレビ1/ })

    await userEvent.click(other)

    await expect(other).toHaveAttribute('aria-pressed', 'true')
    await expect(livePlayer(canvasElement)).toBeVisible()
    await expect(strip.getAllByRole('button', { pressed: true })).toHaveLength(
      1,
    )
  },
}

export const 横向きの電話では番組を右の列の場所に開き映像は残りに縮む: Story = {
  args: { openSocket: withAPicture },
  parameters: { screen: ON_ITS_SIDE, coarse: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const wide = livePlayer(canvasElement).getBoundingClientRect().width

    await userEvent.click(
      within(sidewaysStrip(canvasElement)).getByRole('button', {
        name: '番組',
      }),
    )

    const face = await canvas.findByRole('region', { name: '番組' })
    const dock = canvasElement.querySelector('[data-slot="player-dock"]')!
    const box = dock.getBoundingClientRect()
    const board = livePlayer(canvasElement).getBoundingClientRect()

    await expect(dock.contains(face)).toBe(true)
    await expect(sidewaysStrip(canvasElement)).not.toBeVisible()
    await expect(within(face).getByRole('heading')).toHaveTextContent(
      'ニュースの視点9',
    )
    await expect(Math.abs(box.width - 300)).toBeLessThan(1)
    await expect(box.height).toBe(window.innerHeight)
    await expect(board.right).toBeLessThanOrEqual(box.left - 11.5)
    await expect(board.width).toBeLessThan(wide)

    livePlayer(canvasElement).dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true }),
    )
    await userEvent.click(canvas.getByRole('button', { name: '設定' }))
    await canvas.findByRole('region', { name: '設定' })
    await expect(canvas.queryByRole('region', { name: '番組' })).toBeNull()

    await userEvent.click(
      within(canvas.getByRole('region', { name: '設定' })).getByRole('button', {
        name: '閉じる',
      }),
    )
    await waitFor(() => expect(sidewaysStrip(canvasElement)).toBeVisible())
  },
}

const UPRIGHT = { width: 390, height: 844 }
const NARROW_UPRIGHT = { width: 360, height: 800 }

const recorded: string[] = []
const takenBack: string[] = []

async function recordIt(programmeId: string) {
  recorded.push(programmeId)

  return { state: 'ok' as const, reservationId: 'r-made' }
}

async function takeItBack(reservationId: string) {
  takenBack.push(reservationId)

  return { state: 'ok' as const }
}

function slotted(canvasElement: HTMLElement, slot: string): HTMLElement {
  const found = canvasElement.querySelector(`[data-slot="${slot}"]`)

  if (!(found instanceof HTMLElement)) {
    throw new Error(`nothing is drawn as ${slot}`)
  }

  return found
}

export const 電話_選局前は局を全幅の行で並べる: Story = {
  args: { screen: UNCHOSEN },
  parameters: {
    screen: UPRIGHT,
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const rows = slotted(canvasElement, 'phone-channel-rows')

    await expect(rows).toBeVisible()
    await expect(
      canvasElement.querySelector('[data-slot="channel-grid"]'),
    ).not.toBeVisible()
    await expect(rows.getBoundingClientRect().left).toBe(0)
    await expect(rows.getBoundingClientRect().width).toBe(window.innerWidth)

    const first = within(rows).getAllByRole('button')[0]

    await expect(first.getBoundingClientRect().height).toBeGreaterThanOrEqual(
      80,
    )

    await userEvent.click(
      within(rows).getByRole('button', { name: /みなと教育1/ }),
    )
    await expect(getRouter().push).toHaveBeenCalledWith('/live?ch=32737-1032', {
      scroll: false,
    })
  },
}

export const 電話_観ている間は映像を上に全幅で置き局を下に続ける: Story = {
  args: { onRecord: recordIt, onTakeTheRecordingBack: takeItBack },
  parameters: { screen: UPRIGHT },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const board = slotted(canvasElement, 'live-player')
    const box = board.getBoundingClientRect()

    await expect(box.left).toBe(0)
    await expect(box.width).toBe(window.innerWidth)
    await expect(box.top).toBeLessThanOrEqual(1)
    await expect(
      canvasElement.querySelector('[data-slot="top-bar"]'),
    ).not.toBeVisible()

    const info = slotted(canvasElement, 'phone-live-info')
    const rows = slotted(canvasElement, 'phone-watched-rows')

    await expect(info.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      box.bottom - 1,
    )
    await expect(rows.getBoundingClientRect().top).toBeGreaterThan(
      info.getBoundingClientRect().top,
    )
    await expect(
      canvasElement.querySelector('[data-slot="channel-list"]'),
    ).not.toBeVisible()

    const watched = within(rows).getByRole('button', { pressed: true })

    await expect(watched).toHaveTextContent('みなと総合1')
    await expect(
      within(canvasElement).getByRole('button', { name: '閉じる' }),
    ).toBeInTheDocument()
  },
}

export const 電話_観ている番組を1回で録画予約して知らせで取り消す: Story = {
  args: { onRecord: recordIt, onTakeTheRecordingBack: takeItBack },
  parameters: { screen: UPRIGHT },
  beforeEach: () => {
    recorded.length = 0
    takenBack.length = 0
  },
  play: async ({ canvasElement }) => {
    const info = within(slotted(canvasElement, 'phone-live-info'))

    await userEvent.click(info.getByRole('button', { name: 'この番組を録画' }))
    await waitFor(() => expect(recorded).toHaveLength(1))

    const toast = await waitFor(() => slotted(canvasElement, 'toast'))

    await expect(toast).toHaveTextContent('録画予約しました')

    const tabs = canvasElement
      .querySelector('[data-slot="tab-bar"]')!
      .getBoundingClientRect()

    await expect(toast.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      tabs.top,
    )

    await userEvent.click(
      within(toast).getByRole('button', { name: '取り消す' }),
    )
    await expect(takenBack).toEqual(['r-made'])
    await expect(canvasElement.querySelector('[data-slot="toast"]')).toBeNull()
  },
}

export const 電話_閉じると局の一覧に戻る: Story = {
  parameters: { screen: NARROW_UPRIGHT },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: '閉じる' }),
    )
    await expect(getRouter().push).toHaveBeenCalledWith('/live', {
      scroll: false,
    })
  },
}

export const 電話_観ている間に別の局を押すと映像を閉じずに替える: Story = {
  parameters: { screen: NARROW_UPRIGHT },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const rows = within(slotted(canvasElement, 'phone-watched-rows'))
    const other = rows.getByRole('button', { name: /中央テレビ1/ })

    await userEvent.click(other)

    await expect(other).toHaveAttribute('aria-pressed', 'true')
    await expect(other).toHaveTextContent(/準備中|視聴中/)
    await expect(slotted(canvasElement, 'live-player')).toBeVisible()
    await expect(window.scrollY).toBe(0)
  },
}

export const 横向きの電話_選局前は局を2列の行で並べる: Story = {
  args: { screen: UNCHOSEN },
  parameters: {
    screen: { width: 844, height: 390 },
    coarse: true,
    nextjs: { appDirectory: true, navigation: { pathname: '/live' } },
  },
  play: async ({ canvasElement }) => {
    await afterTheArrival(canvasElement)

    const rows = slotted(canvasElement, 'phone-channel-rows')
    const [first, second] = within(rows).getAllByRole('button')

    await expect(
      Math.abs(
        first.getBoundingClientRect().top - second.getBoundingClientRect().top,
      ),
    ).toBeLessThan(1)
    await expect(second.getBoundingClientRect().left).toBeGreaterThan(
      first.getBoundingClientRect().right - 1,
    )
    await expect(
      within(
        canvasElement.querySelector<HTMLElement>('[data-slot="top-bar"]')!,
      ).getByRole('group', { name: '放送の種別' }),
    ).toBeVisible()
  },
}

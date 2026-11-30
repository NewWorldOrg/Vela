import { controlFrame } from '@/lib/live-wire'
import type { FormatSettled } from '@/lib/playback-format'
import { liveWireHrefWithIds } from '@/repository/live-paths'

import type { LiveSocket } from '@/lib/live-session'

export const WIRE_KEPT_AHEAD_MS = 5000

const OPEN = 1

const CLOSED_CLEANLY = 1000

type Heard =
  | { kind: 'open'; event: Event }
  | { kind: 'message'; event: MessageEvent }
  | { kind: 'close'; event: CloseEvent }
  | { kind: 'error'; event: Event }

class KeptWire implements LiveSocket {
  onopen: ((event: Event) => void) | null = null

  private readonly socket: LiveSocket

  private readonly heard: Heard[] = []

  private listening: {
    message: ((event: MessageEvent) => void) | null
    close: ((event: CloseEvent) => void) | null
    error: ((event: Event) => void) | null
  } = { message: null, close: null, error: null }

  private handing = false

  private taken = false

  constructor(socket: LiveSocket) {
    this.socket = socket
    socket.binaryType = 'arraybuffer'
    socket.onopen = (event) => this.hear({ kind: 'open', event })
    socket.onmessage = (event) => this.hear({ kind: 'message', event })
    socket.onclose = (event) => this.hear({ kind: 'close', event })
    socket.onerror = (event) => this.hear({ kind: 'error', event })
  }

  get binaryType(): BinaryType {
    return this.socket.binaryType
  }

  set binaryType(type: BinaryType) {
    this.socket.binaryType = type
  }

  get readyState(): number {
    return this.socket.readyState
  }

  get onmessage(): ((event: MessageEvent) => void) | null {
    return this.listening.message
  }

  set onmessage(listener: ((event: MessageEvent) => void) | null) {
    this.listening.message = listener
    this.taken ||= listener !== null
    this.handOn()
  }

  get onclose(): ((event: CloseEvent) => void) | null {
    return this.listening.close
  }

  set onclose(listener: ((event: CloseEvent) => void) | null) {
    this.listening.close = listener
    this.taken ||= listener !== null
    this.handOn()
  }

  get onerror(): ((event: Event) => void) | null {
    return this.listening.error
  }

  set onerror(listener: ((event: Event) => void) | null) {
    this.listening.error = listener
    this.taken ||= listener !== null
    this.handOn()
  }

  send(data: ArrayBuffer | ArrayBufferView<ArrayBuffer>): void {
    this.socket.send(data)
  }

  close(code?: number, reason?: string): void {
    this.socket.close(code, reason)
  }

  private hear(heard: Heard) {
    this.heard.push(heard)
    this.handOn()
  }

  private handOn() {
    if (!this.taken || this.handing || this.heard.length === 0) {
      return
    }

    this.handing = true
    queueMicrotask(() => {
      this.handing = false
      this.handOnNow()
    })
  }

  private handOnNow() {
    for (let next = this.heard.shift(); next; next = this.heard.shift()) {
      const listener =
        next.kind === 'open'
          ? this.onopen
          : (this.listening[next.kind] as ((event: Event) => void) | null)

      listener?.(next.event)
    }
  }
}

const WIRE_ID_BYTES = 16

export function newWireId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(WIRE_ID_BYTES))

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  )
}

export interface IdentifiedWire {
  socket: LiveSocket
  id: string
}

export function openIdentifiedWire(
  href: string,
  open: (href: string) => LiveSocket,
  replacesWireId?: string,
): IdentifiedWire {
  const id = newWireId()

  return { socket: open(liveWireHrefWithIds(href, id, replacesWireId)), id }
}

let ahead: {
  href: string
  wire: KeptWire
  id: string
  expiry: ReturnType<typeof setTimeout>
} | null = null

export function openWireAhead(
  href: string,
  open: (href: string) => LiveSocket,
  replacesWireId?: string,
  keptMs: number = WIRE_KEPT_AHEAD_MS,
): void {
  letGoOfTheWireAhead()

  const { socket, id } = openIdentifiedWire(href, open, replacesWireId)

  ahead = {
    href,
    wire: new KeptWire(socket),
    id,
    expiry: setTimeout(letGoOfTheWireAhead, keptMs),
  }
}

export function takeWireAhead(href: string): IdentifiedWire | undefined {
  if (!ahead || ahead.href !== href) {
    return undefined
  }

  const { wire, id, expiry } = ahead

  clearTimeout(expiry)
  ahead = null

  return { socket: wire, id }
}

function letGoOfTheWireAhead() {
  if (!ahead) {
    return
  }

  const { wire, expiry } = ahead

  clearTimeout(expiry)
  ahead = null
  wire.onmessage = null
  wire.onclose = null
  wire.onerror = null

  try {
    if (wire.readyState === OPEN) {
      wire.send(controlFrame('leaving'))
    }

    wire.close(CLOSED_CLEANLY)
  } catch {}
}

export interface WatchedWire {
  id: () => string
  leave: () => void
}

let watched: WatchedWire | null = null

export function watchWire(wire: WatchedWire): () => void {
  watched = wire

  return () => {
    if (watched === wire) {
      watched = null
    }
  }
}

export function leaveTheWatchedWire(): string | undefined {
  if (!watched) {
    return undefined
  }

  const wire = watched
  const id = wire.id()

  watched = null
  wire.leave()

  return id
}

let profileInUse: string | undefined

export function holdWireProfile(profile: string | undefined): () => void {
  profileInUse = profile

  return () => {
    if (profileInUse === profile) {
      profileInUse = undefined
    }
  }
}

export function wireProfileInUse(): string | undefined {
  return profileInUse
}

let formatInUse: FormatSettled | undefined

export function holdWireFormat(format: FormatSettled): () => void {
  formatInUse = format

  return () => {
    if (formatInUse === format) {
      formatInUse = undefined
    }
  }
}

export function wireFormatInUse(): FormatSettled | undefined {
  return formatInUse
}

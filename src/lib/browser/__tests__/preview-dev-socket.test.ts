import { afterEach, describe, expect, it, vi } from 'vitest'
import { isDroppedDevServerMessage, isRemoteDevPage, keepRemoteDevPagesStill } from '../preview-dev-socket'

/** Calls its onmessage the way a browser's WebSocket does: from the prototype's handler slot. */
class FakeSocket extends EventTarget {
  #on: ((ev: MessageEvent) => unknown) | null = null
  get onmessage() {
    return this.#on
  }
  set onmessage(fn) {
    this.#on = fn
  }
  constructor(public url: string) {
    super()
    this.addEventListener('message', (ev) => {
      this.#on?.(ev as MessageEvent)
    })
  }
}

function fakeWindow(hostname: string, protocol = 'https:') {
  return { location: { hostname, protocol }, WebSocket: FakeSocket } as unknown as Window & typeof globalThis
}

function send(socket: WebSocket, data: unknown) {
  socket.dispatchEvent(new MessageEvent('message', { data }))
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('isDroppedDevServerMessage', () => {
  it('drops the orders to reload, refresh or swap code', () => {
    expect(isDroppedDevServerMessage(JSON.stringify({ type: 'reloadPage', data: 'HMR hash mismatch' }))).toBe(true)
    expect(isDroppedDevServerMessage(JSON.stringify({ type: 'turbopack-message', data: [] }))).toBe(true)
    expect(isDroppedDevServerMessage(JSON.stringify({ type: 'serverComponentChanges' }))).toBe(true)
  })

  it('keeps the build state, errors and binary debug data', () => {
    expect(isDroppedDevServerMessage(JSON.stringify({ type: 'sync', errors: [] }))).toBe(false)
    expect(isDroppedDevServerMessage(JSON.stringify({ type: 'serverError' }))).toBe(false)
    expect(isDroppedDevServerMessage(new ArrayBuffer(4))).toBe(false)
    expect(isDroppedDevServerMessage('not json')).toBe(false)
  })
})

describe('isRemoteDevPage', () => {
  it('is a development page over https from another host', () => {
    expect(isRemoteDevPage('development', { protocol: 'https:', hostname: 'app.example.se' })).toBe(true)
  })

  it('is not localhost, plain http or a production build', () => {
    expect(isRemoteDevPage('development', { protocol: 'https:', hostname: 'localhost' })).toBe(false)
    expect(isRemoteDevPage('development', { protocol: 'http:', hostname: '192.168.1.20' })).toBe(false)
    expect(isRemoteDevPage('production', { protocol: 'https:', hostname: 'app.example.se' })).toBe(false)
  })
})

describe('keepRemoteDevPagesStill', () => {
  it("passes the dev server's other messages to Next's handler and leaves out the reload orders", () => {
    vi.stubEnv('NODE_ENV', 'development')
    const win = fakeWindow('app.example.se')
    keepRemoteDevPagesStill(win)

    const socket = new win.WebSocket('wss://app.example.se/_next/hmr?id=1')
    const seen: unknown[] = []
    socket.onmessage = (ev) => {
      seen.push(ev.data)
    }
    send(socket, JSON.stringify({ type: 'reloadPage', data: 'HMR hash mismatch' }))
    send(socket, JSON.stringify({ type: 'sync', errors: [] }))
    const debugChunk = new ArrayBuffer(2)
    send(socket, debugChunk)

    expect(seen).toEqual([JSON.stringify({ type: 'sync', errors: [] }), debugChunk])
    expect(socket.onmessage).not.toBeNull()
  })

  it('leaves every other socket alone', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const win = fakeWindow('app.example.se')
    keepRemoteDevPagesStill(win)

    const socket = new win.WebSocket('wss://app.example.se/api/live')
    const seen: unknown[] = []
    socket.onmessage = (ev) => {
      seen.push(ev.data)
    }
    send(socket, JSON.stringify({ type: 'reloadPage' }))
    expect(seen).toEqual([JSON.stringify({ type: 'reloadPage' })])
  })

  it('changes nothing for a developer on localhost', () => {
    vi.stubEnv('NODE_ENV', 'development')
    const win = fakeWindow('localhost', 'http:')
    keepRemoteDevPagesStill(win)
    expect(win.WebSocket).toBe(FakeSocket)
  })
})

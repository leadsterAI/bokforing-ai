/**
 * A page served by `next dev` to someone on another machine stays still.
 *
 * Bokföring.ai's public preview runs the development server (its box has no
 * room for a production build yet). Next's development client keeps a socket
 * to that server and reloads or refreshes the page when the server says its
 * code changed. On the preview the server said so on every page load: each
 * new subscription answered with a Turbopack "restart", which moved the
 * server's hot-update version, so the page's next message was out of date
 * and the server ordered a reload ("HMR hash mismatch"). Every page reloaded
 * itself about twice a second, and a form could not be filled in.
 *
 * The socket itself must stay open: React's development debug data travels
 * on it, and without it the page never hydrates. So the page keeps the socket
 * and drops only the server's orders to reload, refresh or swap code. Errors,
 * debug data and the build state still arrive. A person on such a page gets
 * new code on their next navigation or reload, as from a production server.
 *
 * Only on a development server reached over https from another host: a
 * developer on localhost keeps hot reloading. instrumentation-client.ts
 * installs it once, before Next opens the socket.
 */
export const DROPPED_DEV_SERVER_MESSAGES: ReadonlySet<string> = new Set([
  'reloadPage',
  'turbopack-message',
  'serverComponentChanges',
  'staticParamsChanged',
  'addedPage',
  'removedPage',
])

const LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|\[::1\])$/

/** Whether a message from the development server is one this page ignores. */
export function isDroppedDevServerMessage(data: unknown): boolean {
  if (typeof data !== 'string') return false
  try {
    const parsed = JSON.parse(data) as { type?: unknown }
    return typeof parsed.type === 'string' && DROPPED_DEV_SERVER_MESSAGES.has(parsed.type)
  } catch {
    // Not JSON: not one of the messages this filter drops, so it goes through untouched.
    return false
  }
}

/** Whether this page is a development server's page seen from another machine. */
export function isRemoteDevPage(env: string | undefined, location: Pick<Location, 'protocol' | 'hostname'>): boolean {
  return env === 'development' && location.protocol === 'https:' && !LOCAL_HOSTS.test(location.hostname)
}

export function keepRemoteDevPagesStill(win: Window & typeof globalThis): void {
  if (!isRemoteDevPage(process.env.NODE_ENV, win.location)) return
  const Native = win.WebSocket
  win.WebSocket = new Proxy(Native, {
    construct(target, args: ConstructorParameters<typeof WebSocket>, newTarget) {
      const socket = Reflect.construct(target, args, newTarget) as WebSocket
      if (!String(args[0]).includes('/_next/hmr')) return socket
      // Next sets onmessage; its handler is kept here and called from a
      // listener that leaves out the dropped orders.
      let handler: ((this: WebSocket, ev: MessageEvent) => unknown) | null = null
      Object.defineProperty(socket, 'onmessage', {
        configurable: true,
        get: () => handler,
        set: (fn: typeof handler) => {
          handler = fn
        },
      })
      socket.addEventListener('message', (ev: MessageEvent) => {
        if (handler && !isDroppedDevServerMessage(ev.data)) handler.call(socket, ev)
      })
      return socket
    },
  })
}

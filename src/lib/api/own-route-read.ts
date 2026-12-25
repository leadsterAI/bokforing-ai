import 'server-only'
import { createLogger } from '@/lib/logger'

const log = createLogger('own-route-read')

/** The longest a page waits for one of these reads; past it the page reads it in the browser, as before. */
const DEFAULT_WAIT_MS = 1500

type RouteHandler<P> = (request: Request, context: { params: Promise<P> }) => Promise<Response>

/**
 * bokföring.ai: one of our own API routes read by a page on the server, for
 * its first picture: the route's own handler, called in this request (its
 * withRouteContext reads the session from the request's cookies and resolves
 * the active company), so the answer is exactly the browser's. The body's
 * JSON, or null when the route refuses, fails or takes longer than `waitMs`
 * (the page then reads it itself).
 */
export async function readOwnRoute<P extends Record<string, string> = Record<string, never>>(
  handler: RouteHandler<P>,
  path: string,
  params: P = {} as P,
  waitMs: number = DEFAULT_WAIT_MS,
): Promise<unknown | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const read = (async () => {
    try {
      const res = await handler(new Request(`http://localhost${path}`), { params: Promise.resolve(params) })
      return res.ok ? ((await res.json()) as unknown) : null
    } catch (err) {
      log.warn('a read for the page failed', err as Error)
      return null
    }
  })()
  return Promise.race([
    read,
    new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), waitMs)
    }),
  ]).finally(() => clearTimeout(timer))
}

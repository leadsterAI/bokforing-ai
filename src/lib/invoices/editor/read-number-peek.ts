import 'server-only'
import { GET as peekNextNumberRoute } from '@/app/api/invoices/next-number/route'
import { createLogger } from '@/lib/logger'
import type { InvoiceDocumentType } from '@/types'

const log = createLogger('invoice-number-peek')

/**
 * The longest a page waits for the next number; past it the editor reads it
 * itself. Short: the editor waited for nothing before, and a move in the app
 * shows the page's loading shape for this long at most.
 */
const PEEK_WAIT_MS = 500

/**
 * bokföring.ai: the next number a new document (or a draft saved without one)
 * will get, as GET /api/invoices/next-number answers it: the route's own
 * handler, called in this request (its withRouteContext reads the session
 * from the request's cookies), so the editor's seed is the browser's answer.
 * Null when it fails or takes longer than PEEK_WAIT_MS.
 */
export async function readNumberPeek(
  documentType: InvoiceDocumentType,
): Promise<{ documentType: InvoiceDocumentType; answer: unknown } | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const read = (async () => {
    try {
      const res = await peekNextNumberRoute(
        new Request(`http://localhost/api/invoices/next-number?document_type=${encodeURIComponent(documentType)}`),
        { params: Promise.resolve({}) },
      )
      if (!res.ok) return null
      return { documentType, answer: (await res.json()) as unknown }
    } catch (err) {
      log.warn('next number read for the page failed', err as Error)
      return null
    }
  })()
  return Promise.race([
    read,
    new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), PEEK_WAIT_MS)
    }),
  ]).finally(() => clearTimeout(timer))
}

import { headers } from 'next/headers'
import { ApiSettingsContent } from '@/components/settings/sections/ApiSettingsContent'
import type { ApiKeysSeed } from '@/components/settings/useApiKeys'
import { GET as readApiKeysRoute } from '@/app/api/settings/api-keys/route'
import { createLogger } from '@/lib/logger'
import { getDashboardAuthContext } from '../../request-context'

const log = createLogger('settings/api')

/**
 * bokföring.ai: what is connected (GET /api/settings/api-keys) is read here,
 * so the page's first picture is the page: a settings page is never kept by
 * the browser (lib/kept-page), and every visit and reload stood as the hero
 * card's and tiles' waiting shapes until the browser's read came. The read is
 * the route's own handler, called in this request (its withRouteContext reads
 * the session from the request's cookies), so the answer is the route's.
 * Opened from the byrå cockpit (?ctx=byra) the page lists the person's own
 * connections in every client and reads them itself, as before; so does a
 * read that fails.
 */
export default async function ApiSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const initial = params.ctx === 'byra' ? null : await readApiKeysSeed()
  return <ApiSettingsContent initial={initial} serverOrigin={await requestOrigin()} />
}

/**
 * bokföring.ai: the address this page was asked for (behind the proxy:
 * x-forwarded-host and -proto), so the connect link is ready in the server's
 * picture; null when the host does not look like one.
 */
async function requestOrigin(): Promise<string | null> {
  const store = await headers()
  const host = store.get('x-forwarded-host') ?? store.get('host') ?? ''
  const proto = store.get('x-forwarded-proto') === 'http' ? 'http' : 'https'
  return /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) ? `${proto}://${host}` : null
}

async function readApiKeysSeed(): Promise<ApiKeysSeed | null> {
  const { user } = await getDashboardAuthContext()
  if (!user) return null
  try {
    const res = await readApiKeysRoute(new Request('http://localhost/api/settings/api-keys'), {
      params: Promise.resolve({}),
    })
    if (!res.ok) return null
    const json = (await res.json()) as { data?: ApiKeysSeed['keys']; meta?: { companies?: ApiKeysSeed['companies'] } }
    if (!Array.isArray(json.data)) return null
    return {
      keys: json.data.filter((key) => !key.revoked_at),
      companies: Array.isArray(json.meta?.companies) ? json.meta.companies : [],
    }
  } catch (err) {
    log.warn('api keys read for the page failed', err as Error)
    return null
  }
}

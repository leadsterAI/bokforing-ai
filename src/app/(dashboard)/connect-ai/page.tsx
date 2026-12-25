import { Suspense } from 'react'
import { headers } from 'next/headers'
import { ConnectAiPage } from '@/components/connect-ai/ConnectAiPage'
import { createLogger } from '@/lib/logger'
import { getDashboardAuthContext } from '../request-context'
import { readHemAiConnection } from '../hem-reads'

const log = createLogger('connect-ai')

/**
 * bokföring.ai: Koppla din AI, where Hem's first step leads (Rasmus, 25 Dec:
 * "Connecting your AI should be the first thing to do", and any AI, never
 * straight into another site's box). What is connected and the address are
 * read here, so the first picture is the page.
 */
export default async function Page() {
  const { user } = await getDashboardAuthContext()
  const [origin, connection] = await Promise.all([
    requestOrigin(),
    user
      ? readHemAiConnection(user.id).catch((err: unknown) => {
          log.warn('ai connection read for the page failed', err as Error)
          return null
        })
      : null,
  ])
  return (
    <Suspense>
      <ConnectAiPage origin={origin} connected={connection?.clients ?? []} />
    </Suspense>
  )
}

/** The address this page was asked for (behind the proxy: x-forwarded-host and -proto); null when the host does not look like one. */
async function requestOrigin(): Promise<string | null> {
  const store = await headers()
  const host = store.get('x-forwarded-host') ?? store.get('host') ?? ''
  const proto = store.get('x-forwarded-proto') === 'http' ? 'http' : 'https'
  return /^[a-z0-9.-]+(:\d{1,5})?$/i.test(host) ? `${proto}://${host}` : null
}

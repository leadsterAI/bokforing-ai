import type { ReactNode } from 'react'
import { headers } from 'next/headers'
import { GET as readSIEImportsRoute } from '@/app/api/import/sie/route'
import { SIEHistorySeedProvider, type SIEHistorySeed } from '@/components/import/sie-history-seed'
import { SIE_HISTORY_PAGE_SIZE } from '@/lib/import/sie-history-page'
import { readOwnRoute } from '@/lib/api/own-route-read'
import { getDashboardAuthContext } from '../request-context'

/**
 * bokföring.ai: Import och flytt's SIE history (its first page) is read here
 * on a full load, through the route's own handler in this request
 * (lib/api/own-route-read), so the page's first picture has the list
 * (sie-history-seed.tsx). The router's own requests skip it: the list reads
 * it there, as before; so does a read that fails or is slow.
 */
export default async function ImportLayout({ children }: { children: ReactNode }) {
  const seed = (await headers()).get('rsc') === '1' ? null : await readSIEHistorySeed()
  return <SIEHistorySeedProvider seed={seed}>{children}</SIEHistorySeedProvider>
}

async function readSIEHistorySeed(): Promise<SIEHistorySeed | null> {
  const { user } = await getDashboardAuthContext()
  if (!user) return null
  const body = (await readOwnRoute(readSIEImportsRoute, `/api/import/sie?limit=${SIE_HISTORY_PAGE_SIZE}&offset=0`)) as
    | { data?: unknown; count?: unknown }
    | null
  return body && Array.isArray(body.data) ? { rows: body.data, count: typeof body.count === 'number' ? body.count : 0 } : null
}

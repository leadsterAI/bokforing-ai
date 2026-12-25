import { headers } from 'next/headers'
import { FiscalYearsSettingsContent } from '@/components/settings/sections/FiscalYearsSettingsContent'
import { GET as readEntryCountRoute } from '@/app/api/bookkeeping/fiscal-periods/[id]/entry-count/route'
import type { FirstYearSeed } from '@/components/settings/FiscalPeriodEditor'
import { readOwnRoute } from '@/lib/api/own-route-read'
import { getDashboardAuthContext, getDashboardFiscalPeriods } from '../../request-context'

/**
 * bokföring.ai: on a full load the first räkenskapsår's posted verifikat are
 * counted here (the route's own handler, called in this request:
 * lib/api/own-route-read), so Första räkenskapsår draws its dates in the
 * first picture: a settings page is never kept by the browser, and every
 * reload stood with both date fields empty and greyed until the browser's
 * count came. The router's own requests skip it (the editor counts there, as
 * before), and so does a read that fails or is slow.
 */
export default async function FiscalYearsSettingsPage() {
  const fullLoad = (await headers()).get('rsc') !== '1'
  return <FiscalYearsSettingsContent firstYear={fullLoad ? await readFirstYearSeed() : null} />
}

async function readFirstYearSeed(): Promise<FirstYearSeed | null> {
  const [{ user }, { data: periods, error }] = await Promise.all([getDashboardAuthContext(), getDashboardFiscalPeriods()])
  if (!user || error || !periods || periods.length === 0) return null
  // The earliest year, as the editor picks it.
  const first = [...periods].sort((a, b) => a.period_start.localeCompare(b.period_start))[0]
  const body = await readOwnRoute(readEntryCountRoute, `/api/bookkeeping/fiscal-periods/${first.id}/entry-count`, { id: first.id })
  const count = (body as { data?: { posted_count?: unknown } } | null)?.data?.posted_count
  return typeof count === 'number' ? { period: first, postedCount: count } : null
}

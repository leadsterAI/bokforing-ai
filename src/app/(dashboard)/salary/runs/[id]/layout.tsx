import type { ReactNode } from 'react'
import { createLogger } from '@/lib/logger'
import { GET as readSalaryRunRoute } from '@/app/api/salary/runs/[id]/route'
import { getDashboardAuthContext, redirectInvoicerOffPage } from '../../../request-context'
import { RunSeedProvider } from './run-seed'

const log = createLogger('salary-run')

/**
 * bokföring.ai: the run (GET /api/salary/runs/[id]) read on the server, so
 * the run page's first picture is the run and not a bar and grey boxes (a
 * salary page is never kept by the browser, lib/kept-page).
 *
 * The read is the route's own handler, called in this request (its
 * withRouteContext reads the person's session from the request's cookies,
 * as for the browser's call): upstream changes that route's answer often,
 * and a copy of its body here would drift from it. A run the company does
 * not have, a refusal or a failure is not seeded: the page reads the run
 * itself and says so, as before.
 *
 * A layout beside upstream's client page, so the page merges from theirs as
 * it is. It also stands over the run's payslip pages (employees/[employeeId]),
 * which read the same run; the read happens there too.
 */
export default async function SalaryRunLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ id: string }>
}) {
  // Before any read: the invoicing-only role is sent to its own pages.
  await redirectInvoicerOffPage()
  const [{ id }, { user }] = await Promise.all([params, getDashboardAuthContext()])
  if (!user) return children
  const run = await readRun(id)
  return <RunSeedProvider seed={run ? { id, run } : null}>{children}</RunSeedProvider>
}

async function readRun(id: string): Promise<unknown | null> {
  try {
    const res = await readSalaryRunRoute(new Request(`http://localhost/api/salary/runs/${encodeURIComponent(id)}`), {
      params: Promise.resolve({ id }),
    })
    if (!res.ok) return null
    const body = (await res.json()) as { data?: unknown }
    return body.data ?? null
  } catch (err) {
    log.warn('salary run read for the page failed', err as Error)
    return null
  }
}

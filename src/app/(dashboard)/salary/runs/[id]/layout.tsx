import type { ReactNode } from 'react'
import { createLogger } from '@/lib/logger'
import { GET as readSalaryRunRoute } from '@/app/api/salary/runs/[id]/route'
import { GET as readRunReviewRoute } from '@/app/api/salary/runs/[id]/kontroll/route'
import { GET as readRunPreviewRoute } from '@/app/api/salary/runs/[id]/preview/route'
import { RunSeedProvider } from '@/components/salary/run/run-seed'
import { getDashboardAuthContext, redirectInvoicerOffPage } from '../../../request-context'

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
 * The run's Kontroll and its verifikat preview are read beside it the same
 * way, so "N av M kontrollerade", the rows' check boxes and "Beräkning och N
 * verifikat" are in the first picture too.
 *
 * A layout beside upstream's client page, so the page merges from theirs as
 * it is. It also stands over the run's payslip pages (employees/[employeeId]),
 * which read the same run; the reads happen there too.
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
  // Side by side: the run, its Kontroll and its verifikat preview (the last
  // two answer a refusal for a run that cannot have them: not seeded then).
  const [run, review, preview] = await Promise.all([
    readRunPart(readSalaryRunRoute, id, ''),
    readRunPart(readRunReviewRoute, id, '/kontroll'),
    readRunPart(readRunPreviewRoute, id, '/preview'),
  ])
  return <RunSeedProvider seed={run ? { id, run, review, preview } : null}>{children}</RunSeedProvider>
}

type RunRoute = (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>

/** One of the run's GET routes, its handler called in this request; its data, or null. */
async function readRunPart(route: RunRoute, id: string, path: string): Promise<unknown | null> {
  try {
    const res = await route(new Request(`http://localhost/api/salary/runs/${encodeURIComponent(id)}${path}`), {
      params: Promise.resolve({ id }),
    })
    if (!res.ok) return null
    const body = (await res.json()) as { data?: unknown }
    return body.data ?? null
  } catch (err) {
    log.warn('salary run read for the page failed', { path, err: err instanceof Error ? err.message : String(err) })
    return null
  }
}

import type { ReactNode } from 'react'
import { createLogger } from '@/lib/logger'
import { GET as readRunEmployeeRoute } from '@/app/api/salary/runs/[id]/employees/[employeeId]/route'
import { getDashboardAuthContext, redirectInvoicerOffPage } from '../../../../../request-context'
import { PayslipSeedProvider } from './payslip-seed'

const log = createLogger('salary-payslip')

/**
 * bokföring.ai: the employee's row in the run (GET
 * /api/salary/runs/[id]/employees/[employeeId], the employee masked as
 * there) read on the server, so with the run the run's layout reads
 * (../../layout.tsx) the payslip page's first picture is the payslip: a
 * salary page is never kept by the browser (lib/kept-page). The read is the
 * route's own handler, called in this request, as the run's. Nothing is
 * seeded for a row the run does not have, a refusal or a failure: the page
 * reads it and says so, as before.
 */
export default async function PayslipLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ id: string; employeeId: string }>
}) {
  // Before any read: the invoicing-only role is sent to its own pages.
  await redirectInvoicerOffPage()
  const [{ id, employeeId }, { user }] = await Promise.all([params, getDashboardAuthContext()])
  if (!user) return children
  const runEmployee = await readRunEmployee(id, employeeId)
  return (
    <PayslipSeedProvider seed={runEmployee ? { runId: id, employeeId, runEmployee } : null}>{children}</PayslipSeedProvider>
  )
}

async function readRunEmployee(id: string, employeeId: string): Promise<unknown | null> {
  try {
    const res = await readRunEmployeeRoute(
      new Request(`http://localhost/api/salary/runs/${encodeURIComponent(id)}/employees/${encodeURIComponent(employeeId)}`),
      { params: Promise.resolve({ id, employeeId }) },
    )
    if (!res.ok) return null
    const body = (await res.json()) as { data?: unknown }
    return body.data ?? null
  } catch (err) {
    log.warn('payslip run row read for the page failed', err as Error)
    return null
  }
}

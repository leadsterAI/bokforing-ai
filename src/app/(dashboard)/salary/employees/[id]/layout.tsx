import type { ReactNode } from 'react'
import { createLogger } from '@/lib/logger'
import { readEmployee } from '@/lib/salary/employee-register'
import { getDashboardAuthContext, getDashboardCompanyId, redirectInvoicerOffPage } from '../../../request-context'
import { EmployeeSeedProvider } from './employee-seed'

const log = createLogger('salary-employee')

/**
 * bokföring.ai: the employee (GET /api/salary/employees/[id], masked the same
 * way) read on the server, so the page's first picture is the employee and
 * not two grey boxes (a salary page is never kept by the browser,
 * lib/kept-page). The page is upstream's client component and stays as it
 * is beside this; it reads the employee again behind the seed. A read that
 * fails, or an employee this company does not have, is not seeded: the page
 * reads it itself and says so, as before.
 * Read through the person's own session after the invoicer redirect, as
 * the route reads it; a salary permission the route may ask for one day
 * (lib/permissions, in shadow today) must be asked here too.
 */
export default async function EmployeeLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ id: string }>
}) {
  // Before any read: the invoicing-only role is sent to its own pages.
  await redirectInvoicerOffPage()
  const [{ id }, { supabase, user }, companyId] = await Promise.all([
    params,
    getDashboardAuthContext(),
    getDashboardCompanyId(),
  ])
  if (!user || !companyId) return children
  const read = await readEmployee(supabase, companyId, id).catch((err) => {
    log.warn('employee read for the page failed', err as Error)
    return null
  })
  return <EmployeeSeedProvider seed={read?.data ? { id, employee: read.data } : null}>{children}</EmployeeSeedProvider>
}

import type { ReactNode } from 'react'
import { ReferenceDataSeed } from '@/components/providers/ReferenceDataSeed'
import { createLogger } from '@/lib/logger'
import { readEmployeeRegister } from '@/lib/salary/employee-register'
import { getDashboardAuthContext, getDashboardCompanyId, redirectInvoicerOffPage } from '../../../request-context'

const log = createLogger('salary-employees')

/**
 * bokföring.ai: Anställda's register (GET /api/salary/employees, inactive
 * rows included) read on the server and handed to the page's own read
 * (useEmployees) as its first answer, so the first picture is the list. A
 * salary page is never kept by the browser (lib/kept-page): every visit and
 * every reload drew waiting rows first. The page reads the register again
 * behind it; a read that fails here is not seeded and the page reads it
 * itself, as before.
 *
 * A layout in a route group, not the page: the page is upstream's client
 * component, and in this folder it merges from theirs as it is.
 * Read through the person's own session after the invoicer redirect, as
 * the route reads it; a salary permission the route may ask for one day
 * (lib/permissions, in shadow today) must be asked here too.
 */
export default async function EmployeeListLayout({ children }: { children: ReactNode }) {
  // Before any read: the invoicing-only role is sent to its own pages.
  await redirectInvoicerOffPage()
  const [{ supabase, user }, companyId] = await Promise.all([getDashboardAuthContext(), getDashboardCompanyId()])
  if (!user || !companyId) return children
  const register = await readEmployeeRegister(supabase, companyId, { activeOnly: false }).catch((err) => {
    log.warn('employee register read for the page failed', err as Error)
    return null
  })
  if (register?.error) log.warn('employee register read for the page failed')
  return (
    <ReferenceDataSeed companyId={companyId} employees={register?.data ?? undefined}>
      {children}
    </ReferenceDataSeed>
  )
}

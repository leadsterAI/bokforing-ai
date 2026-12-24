import type { ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ReferenceDataSeed } from '@/components/providers/ReferenceDataSeed'
import type { PayInputListRow } from '@/components/salary/pay-import/types'
import { todayIsoStockholm } from '@/lib/dates/iso'
import { createLogger } from '@/lib/logger'
import { monthWindow } from '@/lib/salary/deviation-period'
import { readEmployeeRegister } from '@/lib/salary/employee-register'
import { listCompanyPayInputs, toPayInputResource } from '@/lib/salary/pay-inputs'
import { getDashboardAuthContext, getDashboardCompanyId, redirectInvoicerOffPage } from '../../request-context'
import { PayInputsMonthSeedProvider, type PayInputsMonthSeed } from './month-seed'

const log = createLogger('salary-pay-inputs')

/** As GET /api/salary/pay-inputs: PostgREST answers at most 1000 rows, one past the page tells a cut list. */
const MAX_ROWS = 999

/**
 * bokföring.ai: Löneunderlag's first month (the month today falls in, on the
 * Swedish calendar, as the page opens) read on the server as GET
 * /api/salary/pay-inputs?from&to reads it, with the employee register its
 * rows are named from, so the page's first picture is the month's list. A
 * salary page is never kept by the browser (lib/kept-page): every visit and
 * every reload drew waiting rows first. The page is upstream's client
 * component and stays as it is beside this; it reads the month again behind
 * the seed. A read that fails is not seeded: the page reads it itself.
 * Read through the person's own session after the invoicer redirect, as
 * the route reads it; a salary permission the route may ask for one day
 * (lib/permissions, in shadow today) must be asked here too.
 */
export default async function PayInputsLayout({ children }: { children: ReactNode }) {
  // Before any read: the invoicing-only role is sent to its own pages.
  await redirectInvoicerOffPage()
  const [{ supabase, user }, companyId] = await Promise.all([getDashboardAuthContext(), getDashboardCompanyId()])
  if (!user || !companyId) return children
  const [seed, register] = await Promise.all([
    readMonthSeed(supabase, companyId),
    readEmployeeRegister(supabase, companyId, { activeOnly: false }).catch((err) => {
      log.warn('employee register read for the page failed', err as Error)
      return null
    }),
  ])
  if (register?.error) log.warn('employee register read for the page failed')
  return (
    <ReferenceDataSeed companyId={companyId} employees={register?.data ?? undefined}>
      <PayInputsMonthSeedProvider seed={seed}>{children}</PayInputsMonthSeedProvider>
    </ReferenceDataSeed>
  )
}

async function readMonthSeed(supabase: SupabaseClient, companyId: string): Promise<PayInputsMonthSeed | null> {
  const today = todayIsoStockholm()
  const { start, end } = monthWindow(Number(today.slice(0, 4)), Number(today.slice(5, 7)))
  try {
    const result = await listCompanyPayInputs(supabase, {
      companyId,
      from: start,
      to: end,
      page: { limit: MAX_ROWS, cursor: null, updatedSince: null },
    })
    if (!result.ok) {
      log.warn('pay inputs read for the page failed')
      return null
    }
    const rows: PayInputListRow[] = result.data.slice(0, MAX_ROWS).map((row) => toPayInputResource(row, result.payTypeCodes))
    return { from: start, to: end, rows }
  } catch (err) {
    log.warn('pay inputs read for the page failed', err as Error)
    return null
  }
}

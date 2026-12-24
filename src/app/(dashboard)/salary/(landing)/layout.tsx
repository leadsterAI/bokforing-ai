import type { ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ReferenceDataSeed } from '@/components/providers/ReferenceDataSeed'
import { createLogger } from '@/lib/logger'
import { isSalaryExtraRunsEnabled } from '@/lib/env/salary-extra-runs-switch'
import { readEmployeeRegister } from '@/lib/salary/employee-register'
import { readLandingSalaryRuns } from '@/lib/salary/landing-runs'
import { loadPayrollCycle } from '@/lib/salary/payroll-cycle'
import { getDashboardAuthContext, getDashboardCompanyId, redirectInvoicerOffPage } from '../../request-context'
import type { EmployeeMasked } from '@/types'
import { SalaryLandingSeedProvider, type SalaryLandingSeed } from './landing-seed'

const log = createLogger('salary-landing')

/**
 * bokföring.ai: the Löner landing's reads, on the server, so the page's first
 * picture is the page: the run list (GET /api/salary/runs), the month's
 * checklist (GET /api/salary/cycle) and the active employees the start card
 * counts (GET /api/salary/employees). A salary page is never kept by the
 * browser (lib/kept-page), so before this every visit and every reload drew
 * an empty panel, then the list, then the checklist above it.
 *
 * Why a layout in a route group and not the page: the page is upstream's
 * client component, and in this folder it merges from theirs as it is (git
 * follows the move). A read that fails is not seeded: the page reads that
 * part itself, as before. The reads go through the person's own session
 * (row security), after the invoicer redirect, as the routes do; should the
 * routes ever ask for a salary permission of their own (lib/permissions,
 * in shadow today), these reads must ask for it too.
 */
export default async function SalaryLandingLayout({ children }: { children: ReactNode }) {
  // Before any read: the invoicing-only role is sent to its own pages.
  await redirectInvoicerOffPage()
  const [{ supabase, user }, companyId] = await Promise.all([getDashboardAuthContext(), getDashboardCompanyId()])
  if (!user || !companyId) return children

  const { seed, register } = await readSalaryLandingSeed(supabase, companyId)
  return (
    <ReferenceDataSeed companyId={companyId} activeEmployees={register ?? undefined}>
      <SalaryLandingSeedProvider seed={seed}>{children}</SalaryLandingSeedProvider>
    </ReferenceDataSeed>
  )
}

/** The three reads side by side, with the clock they were read at; a part whose read failed is null. */
async function readSalaryLandingSeed(
  supabase: SupabaseClient,
  companyId: string,
): Promise<{ seed: SalaryLandingSeed; register: EmployeeMasked[] | null }> {
  const readAt = Date.now()
  const [runs, cycle, register] = await Promise.all([
    readLandingSalaryRuns(supabase, companyId).catch((err) => {
      log.warn('salary run list read for the page failed', err as Error)
      return null
    }),
    // Throws when a read fails: not seeded, the checklist reads it itself.
    loadPayrollCycle(supabase, companyId, new Date(readAt)).catch((err) => {
      log.warn('payroll cycle read for the page failed', err as Error)
      return null
    }),
    // The active employees only: the start card counts them, and nothing of
    // the former ones belongs in this page's markup.
    readEmployeeRegister(supabase, companyId, { activeOnly: true }).catch((err) => {
      log.warn('employee register read for the page failed', err as Error)
      return null
    }),
  ])
  if (runs?.error) log.warn('salary run list read for the page failed', { message: runs.error.message })
  if (register?.error) log.warn('employee register read for the page failed')
  return {
    seed: {
      readAt,
      runs: runs && !runs.error ? (runs.data ?? []) : null,
      extraRuns: isSalaryExtraRunsEnabled(companyId),
      cycle,
    },
    register: register?.data ?? null,
  }
}

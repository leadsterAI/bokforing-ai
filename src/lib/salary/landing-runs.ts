import type { SupabaseClient } from '@supabase/supabase-js'
import type { SalaryRun } from '@/types'

/**
 * bokföring.ai: the Löner landing's run list, the read GET /api/salary/runs
 * answers with, moved here unchanged so the page can read it on the server
 * and draw its first picture with it (a salary page is never kept by the
 * browser, lib/kept-page): every run of the company, newest period first,
 * with its employee count. `year` narrows it to one payroll year.
 */
export type LandingSalaryRun = SalaryRun & { employee_count?: { count: number }[] }

export async function readLandingSalaryRuns(
  supabase: SupabaseClient,
  companyId: string,
  year?: number,
): Promise<{ data: LandingSalaryRun[] | null; error: { message: string } | null }> {
  // employee_count feeds the Anställda column on the Löner landing; the
  // embedded count avoids shipping the per-employee rows with the list.
  let query = supabase
    .from('salary_runs')
    .select('*, employee_count:salary_run_employees(count)')
    .eq('company_id', companyId)

  if (year !== undefined) {
    query = query.eq('period_year', year)
  }

  const { data, error } = await query
    .order('period_year', { ascending: false })
    .order('period_month', { ascending: false })
  return { data: (data as LandingSalaryRun[] | null) ?? null, error }
}

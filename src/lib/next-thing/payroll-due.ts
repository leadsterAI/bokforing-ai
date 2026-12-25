import type { SupabaseClient } from '@supabase/supabase-js'
import { defaultRunPaymentDate } from '@/lib/salary/next-run-period'

/** This month's salaries, when they are the thing to do: how many are paid, on which day, for which month. */
export interface PayrollDue {
  /** Active employees with a salary in the month. */
  employees: number
  /** The day the salaries are paid: the month's run's own date, else the company's pay day (banking day before a holiday). */
  payday: string
  /** YYYY-MM. */
  month: string
}

const daysBetween = (fromIso: string, toIso: string): number =>
  Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000)

/** The last day of a YYYY-MM month. */
export function monthEnd(month: string): string {
  const [year, m] = month.split('-').map(Number)
  return new Date(Date.UTC(year, m, 0)).toISOString().slice(0, 10)
}

/**
 * The month's salaries are due (bokföring.ai: "gör nästa" runs them as it
 * books and declares): the company pays salaries, employees with a salary
 * are registered here, the month's salary run is not booked, and its payday
 * is within `soonDays` or has passed. Null otherwise: a company that runs
 * its salaries in another system has no employees here, and a booked run is
 * done (its arbetsgivardeklaration is the deadline's to bring). Throws on a
 * failed read; the caller decides what that means.
 */
export async function readPayrollDue(
  supabase: SupabaseClient,
  input: { companyId: string; today: string; paysSalaries: boolean; payDay: number | null; soonDays: number },
): Promise<PayrollDue | null> {
  const { companyId, today, paysSalaries, payDay, soonDays } = input
  if (!paysSalaries) return null
  const month = today.slice(0, 7)
  const start = `${month}-01`
  const end = monthEnd(month)
  const [year, monthNumber] = month.split('-').map(Number)

  const [employees, runs] = await Promise.all([
    supabase
      .from('employees')
      .select('employment_start, employment_end, monthly_salary, hourly_rate')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .limit(1000),
    supabase
      .from('salary_runs')
      .select('status, payment_date')
      .eq('company_id', companyId)
      .eq('period_year', year)
      .eq('period_month', monthNumber)
      .neq('status', 'corrected'),
  ])
  if (employees.error) throw employees.error
  if (runs.error) throw runs.error
  // Employed in the month, with a salary to pay.
  const count = ((employees.data ?? []) as Array<{ employment_start: string | null; employment_end: string | null; monthly_salary: number | string | null; hourly_rate: number | string | null }>)
    .filter((e) => (!e.employment_start || e.employment_start <= end) && (!e.employment_end || e.employment_end >= start))
    .filter((e) => Number(e.monthly_salary ?? 0) > 0 || Number(e.hourly_rate ?? 0) > 0).length
  if (count === 0) return null
  const run = (runs.data ?? [])[0] as { status: string | null; payment_date: string | null } | undefined
  if (run?.status === 'booked') return null

  const payday = run?.payment_date ?? defaultRunPaymentDate({ period_year: year, period_month: monthNumber }, payDay)
  if (daysBetween(today, payday) > soonDays) return null
  return { employees: count, payday, month }
}

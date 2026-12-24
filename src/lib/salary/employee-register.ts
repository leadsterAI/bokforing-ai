import type { SupabaseClient } from '@supabase/supabase-js'
import { maskEmployeeForResponse } from '@/lib/salary/personnummer'
import type { EmployeeMasked } from '@/types'

/**
 * bokföring.ai: the employee register as GET /api/salary/employees answers
 * it, moved here unchanged so Löner and Anställda can read it on the server
 * and draw their first picture with it (a salary page is never kept by the
 * browser, lib/kept-page). Ordered by last name; `activeOnly` leaves out the
 * inactive. Every row masked: the birth date shows, the four last digits
 * never (maskEmployeeForResponse also strips personnummer_last4, which with
 * the mask would make the whole number).
 */
export async function readEmployeeRegister(
  supabase: SupabaseClient,
  companyId: string,
  { activeOnly }: { activeOnly: boolean },
): Promise<{ data: EmployeeMasked[]; error: null } | { data: null; error: unknown }> {
  let query = supabase
    .from('employees')
    .select('*')
    .eq('company_id', companyId)

  if (activeOnly) {
    query = query.eq('is_active', true)
  }

  const { data, error } = await query.order('last_name')
  if (error) return { data: null, error }
  return { data: (data || []).map((emp) => maskEmployeeForResponse(emp) as unknown as EmployeeMasked), error: null }
}

/**
 * bokföring.ai: one employee of the company as GET
 * /api/salary/employees/[id] answers it (masked the same way), for the
 * employee page's first picture. `data` is null when the company has no
 * such employee or the read failed (`error` tells them apart).
 */
export async function readEmployee(
  supabase: SupabaseClient,
  companyId: string,
  id: string,
): Promise<{ data: EmployeeMasked | null; error: unknown }> {
  const { data: employee, error } = await supabase
    .from('employees')
    .select('*')
    .eq('id', id)
    .eq('company_id', companyId)
    .single()
  if (error || !employee) return { data: null, error }
  return { data: maskEmployeeForResponse(employee) as unknown as EmployeeMasked, error: null }
}

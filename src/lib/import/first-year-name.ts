import type { SupabaseClient } from '@supabase/supabase-js'
import { fiscalYearName } from '@/lib/bookkeeping/suggest-fiscal-period'
import { isDeclaredFirstFiscalYearName } from '@/lib/company/compute-fiscal-period'
import { createLogger } from '@/lib/logger'

const log = createLogger('import/first-year-name')

/** The day after an ISO day, in UTC. */
function dayAfter(iso: string): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
}

/**
 * bokföring.ai: the year set up as the company's first ("Första räkenskapsåret
 * 2025/2026") is no first year once the year before it is moved in from the
 * old program: it takes the plain name every other year has ("Räkenskapsår
 * 2025/2026"). The name is what says "first" to the deadlines and the annual
 * report (isDeclaredFirstFiscalYearName), and the report printed "Årsredovisning
 * Första räkenskapsåret" on every page of the second year. Run once an import
 * into the earlier year has completed, so a failed or never-run import leaves
 * the name as it was. Locked report versions keep the name they were frozen
 * with. Never throws: the import is done either way.
 */
export async function renameFirstYearAfterImport(supabase: SupabaseClient, companyId: string, importedPeriodId: string): Promise<boolean> {
  try {
    const year = await supabase.from('fiscal_periods').select('period_end').eq('company_id', companyId).eq('id', importedPeriodId).maybeSingle()
    const end = (year.data as { period_end?: string } | null)?.period_end
    if (year.error || !end) return false
    const next = await supabase
      .from('fiscal_periods')
      .select('id, name, period_start, period_end')
      .eq('company_id', companyId)
      .eq('period_start', dayAfter(end))
      .maybeSingle()
    const after = next.data as { id: string; name: string | null; period_start: string; period_end: string } | null
    if (next.error || !after || !isDeclaredFirstFiscalYearName(after.name)) return false
    const renamed = await supabase
      .from('fiscal_periods')
      .update({ name: fiscalYearName(after.period_start, after.period_end) })
      .eq('company_id', companyId)
      .eq('id', after.id)
    if (renamed.error) {
      log.warn('the first year keeps its name after an earlier year was imported', { companyId, fiscalPeriodId: after.id, error: renamed.error.message })
      return false
    }
    return true
  } catch (err) {
    log.warn('the first year keeps its name after an earlier year was imported', { companyId, error: err instanceof Error ? err.message : String(err) })
    return false
  }
}

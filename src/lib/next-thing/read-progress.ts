import type { SupabaseClient } from '@supabase/supabase-js'
import { isEntityType, preparesArsredovisning } from '@/lib/company/entity-type'
import { hasEnded, todayIsoStockholm } from '@/lib/dates/iso'
import { getWorklistCounts } from '@/lib/worklist'
import { listReconciliationDue } from '@/lib/worklist/categories'
import type { WorklistCounts } from '@/lib/worklist/types'
import type { ProgressFacts } from './progress'
import { readVatStanding } from './vat-standing'
import { readYearToFile } from './annual-standing'
import { readReceiptsWaitingEntries } from './receipts-waiting'

const VAT_TYPES = ['moms_monthly', 'moms_quarterly', 'moms_yearly']
/** The filings after the year-end: the annual report and the income tax return, of every form. */
const ANNUAL_TYPES = [
  'arsredovisning',
  'arsredovisning_ekonomisk_forening',
  'inkomstdeklaration_ab',
  'inkomstdeklaration_ekonomisk_forening',
  'inkomstdeklaration_ideell_forening',
]

/** The days after a year's end its last VAT return can fall due on (a yearly return: 26 Feb, or 12 May). */
const VAT_AFTER_YEAR_DAYS = 140

const addDays = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/**
 * Reads how far one financial year's books are (progress.ts), counted from
 * the books: the year the person works in is the oldest one that has ended
 * and is not closed, else a year closed here whose annual report is still to
 * hand in (annual-standing.ts), else the one today falls in. Null when the company has
 * no such year, or a read fails: the bar is never drawn from a guess.
 * Server only. `worklist` lets a page that already reads the counts share them.
 */
export async function readProgressFacts(
  supabase: SupabaseClient,
  input: { companyId: string; now: Date; worklist?: Promise<WorklistCounts> },
): Promise<ProgressFacts | null> {
  const { companyId, now } = input
  const today = todayIsoStockholm(now)
  const [ended, current, settings] = await Promise.all([
    supabase
      .from('fiscal_periods')
      .select('id, period_start, period_end, is_closed')
      .eq('company_id', companyId)
      .eq('is_closed', false)
      .lt('period_end', today)
      .order('period_end', { ascending: true })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('fiscal_periods')
      .select('id, period_start, period_end, is_closed')
      .eq('company_id', companyId)
      .lte('period_start', today)
      .gte('period_end', today)
      .limit(1)
      .maybeSingle(),
    supabase.from('company_settings').select('vat_registered, entity_type, moms_period, fiscal_year_start_month').eq('company_id', companyId).maybeSingle(),
  ])
  if (ended.error || current.error || settings.error) return null
  // With no ended year open, a year closed here stays the bar's year until its annual report is handed in.
  const filing = ended.data ? null : ((await readYearToFile(supabase, { companyId, today, entityType: settings.data?.entity_type })) ?? null)
  const period = ended.data ?? (filing ? { id: filing.periodId, period_start: filing.start, period_end: filing.end, is_closed: true } : null) ?? current.data
  if (!period) return null
  const { period_start: start, period_end: end } = period
  // The annual report step is there for a form that files one (lib/company/entity-type.ts).
  const entityType = settings.data?.entity_type
  const filesAnnualReport = isEntityType(entityType) && preparesArsredovisning(entityType)

  // Once the year has ended, the bank check is of its last day: the accounts not signed off through it.
  const yearEnded = hasEnded(end, today)
  const [worklist, booked, bankRows, vat, annual, vatStanding, matchDue, signoffs, receiptsWaiting] = await Promise.all([
    input.worklist ?? getWorklistCounts(supabase, companyId),
    supabase
      .from('journal_entries')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', companyId)
      .in('status', ['posted', 'reversed'])
      .gte('entry_date', start)
      .lte('entry_date', end),
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', companyId)
      .is('is_business', null)
      .eq('is_ignored', false)
      .gte('date', start)
      .lte('date', end),
    settings.data?.vat_registered
      ? supabase
          .from('deadlines')
          .select('due_date, is_completed, dismissed_at')
          .eq('company_id', companyId)
          .in('tax_deadline_type', VAT_TYPES)
          .gt('due_date', start)
          .lte('due_date', addDays(end, VAT_AFTER_YEAR_DAYS))
      : null,
    filesAnnualReport
      ? supabase
          .from('deadlines')
          .select('due_date, is_completed, dismissed_at')
          .eq('company_id', companyId)
          .in('tax_deadline_type', ANNUAL_TYPES)
          .gt('due_date', end)
          .lte('due_date', addDays(end, 400))
      : null,
    // The year's VAT periods from the books, against the returns on record as filed (vat-standing.ts).
    settings.data?.vat_registered
      ? readVatStanding(supabase, {
          companyId,
          years: [{ period_start: start, period_end: end }],
          today,
          momsPeriod: (settings.data.moms_period ?? null) as 'monthly' | 'quarterly' | 'yearly' | null,
          fiscalYearStartMonth: settings.data.fiscal_year_start_month ?? null,
        })
      : null,
    // Asked as on the 15th of the month after the year: due through the end of the month before, the year's last day.
    yearEnded ? listReconciliationDue(supabase, companyId, new Date(`${addDays(end, 15)}T12:00:00Z`)).catch(() => null) : null, // safe: an unread check is never drawn as done
    supabase.from('account_reconciliations').select('id', { count: 'exact', head: true }).eq('company_id', companyId).is('reopened_at', null),
    // Receipts that have come in a waiting proposal are not missing (Kvitton counts them under Väntar på ditt ja).
    readReceiptsWaitingEntries(supabase, companyId),
  ])
  if (booked.error || bankRows.error || vat?.error || annual?.error) return null
  // The bank check of an ended year, or the sign-offs, unread: no bar rather than a made-up count.
  if ((yearEnded && matchDue === null) || signoffs.error) return null

  // A dismissed deadline is one the person said does not apply: it is neither filed nor waiting.
  const vatRows = (vat?.data ?? []).filter((row) => !row.dismissed_at)
  const annualRows = (annual?.data ?? []).filter((row) => !row.dismissed_at)
  const counts = worklist.counts
  return {
    year: { periodId: period.id, start, end, closed: period.is_closed === true },
    booked: booked.count ?? 0,
    toBook: (bankRows.count ?? 0) + (counts.book_skattekonto ?? 0) + (counts.inbox_document ?? 0),
    receiptsMissing: Math.max(0, (counts.verifikat_missing_document ?? 0) - receiptsWaiting.size),
    vat: settings.data?.vat_registered
      ? {
          // Counted from the year's periods where they can be read, else from its deadline rows.
          filed: vatStanding ? vatStanding.filed : vatRows.filter((row) => row.is_completed).length,
          total: vatStanding ? vatStanding.total : vatRows.length,
          nextDue: vatRows.filter((row) => !row.is_completed).map((row) => row.due_date).sort()[0] ?? null,
        }
      : null,
    toMatch: yearEnded && matchDue ? matchDue.account_keys.length : (counts.reconciliation_due ?? 0),
    matchAdopted: (signoffs.count ?? 0) > 0,
    annualReport:
      filesAnnualReport
        ? {
            filed: annualRows.length > 0 && annualRows.every((row) => row.is_completed),
            due: annualRows.filter((row) => !row.is_completed).map((row) => row.due_date).sort()[0] ?? null,
          }
        : null,
    today,
  }
}

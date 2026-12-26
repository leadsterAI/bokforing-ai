import type { SupabaseClient } from '@supabase/supabase-js'
import { ARSREDOVISNING_HANDLING_TYPES } from '@/lib/bokslut/arsredovisning/bolagsverket-submissions'
import { byEntityType, isEntityType, preparesArsredovisning } from '@/lib/company/entity-type'
import { filterOpenDeadlines } from '@/lib/deadlines/open'
import { createLogger } from '@/lib/logger'

/**
 * The annual report of a year closed here: after the year-end it is the
 * next thing, until it is handed in (next-thing.ts, Hem's bar). Server only.
 */

/** The annual report deadlines (deadlines.tax_deadline_type), of both forms that file one. */
const ANNUAL_REPORT_DEADLINES = ['arsredovisning', 'arsredovisning_ekonomisk_forening']

/**
 * Handed in: Bolagsverket has received it and handles it, or has registered it
 * (status-next-step.ts). Uploaded and not yet signed, a föreläggande to
 * answer, or an upload whose outcome is unknown still wait for the person.
 */
const HANDED_IN: ReadonlySet<string> = new Set<string>(['inkommen', 'komplettering', 'registrerad'])

/** The days after a year's end its annual report deadline falls within. */
const DUE_WITHIN_DAYS = 400

const addDays = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** The annual report's last day by law: seven months after the year's last day, at that month's end (2025-12-31 gives 2026-07-31). */
export function legalAnnualReportDue(yearEnd: string): string {
  const [y, m] = yearEnd.split('-').map(Number)
  // Day 0 of the month after the seventh: the seventh month's last day.
  const last = new Date(Date.UTC(y, m - 1 + 7 + 1, 0))
  return last.toISOString().slice(0, 10)
}

export interface YearToFile {
  periodId: string
  start: string
  end: string
  /** The last day to file it: its deadline's due date. */
  due: string
}

/**
 * The newest year closed by its year-end here (not one closed in the books it
 * came from) whose annual report is still to hand in: the company's form files
 * one, its deadline is open (not marked done, nor as not applying), and no
 * filing of it is with Bolagsverket. An aktiebolag's year with no deadline
 * row at all (a first year closed here after its last day had passed: the
 * deadline generator never makes past rows) is named with the legal last day,
 * seven months after the year's end (ÅRL 8 kap. 3 §), so "gör nästa" goes on
 * to it after the close; a row marked done or not applying keeps it off. Null when
 * there is none; undefined when a read failed (never read as "nothing to file").
 */
export async function readYearToFile(
  supabase: SupabaseClient,
  input: { companyId: string; today: string; entityType: unknown },
): Promise<YearToFile | null | undefined> {
  const { companyId, today, entityType } = input
  if (!isEntityType(entityType) || !preparesArsredovisning(entityType)) return null
  const year = await supabase
    .from('fiscal_periods')
    .select('id, period_start, period_end, closed_externally')
    .eq('company_id', companyId)
    .eq('is_closed', true)
    .lt('period_end', today)
    .order('period_end', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (year.error) return undefined
  if (!year.data || year.data.closed_externally === true) return null
  const { id, period_start: start, period_end: end } = year.data as { id: string; period_start: string; period_end: string }
  const [deadlines, anyDeadline, submissions] = await Promise.all([
    filterOpenDeadlines(
      supabase.from('deadlines').select('due_date').eq('company_id', companyId).in('tax_deadline_type', ANNUAL_REPORT_DEADLINES),
    )
      .gt('due_date', end)
      .lte('due_date', addDays(end, DUE_WITHIN_DAYS))
      .order('due_date', { ascending: true })
      .limit(1),
    // Whether the year has a deadline row at all, open or not.
    supabase
      .from('deadlines')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', companyId)
      .in('tax_deadline_type', ANNUAL_REPORT_DEADLINES)
      .gt('due_date', end)
      .lte('due_date', addDays(end, DUE_WITHIN_DAYS)),
    supabase.from('arsredovisning_submissions').select('status, handling_typ').eq('company_id', companyId).eq('fiscal_period_id', id),
  ])
  if (deadlines.error || anyDeadline.error || submissions.error) return undefined
  // The fallback is an aktiebolag's (ÅRL 8 kap. 3 §, the year's own seven months): an ekonomisk
  // förening or a BRF has some years with no row on purpose (deadline-config.ts), and keeps none.
  const legalDayStandsIn = byEntityType(entityType, {
    aktiebolag: true,
    enskild_firma: false,
    ideell_forening: false,
    ekonomisk_forening: false,
    bostadsrattsforening: false,
  })
  const fallback = legalDayStandsIn && anyDeadline.count === 0 ? legalAnnualReportDue(end) : undefined
  const due = ((deadlines.data ?? [])[0]?.due_date as string | undefined) ?? fallback
  if (!due) return null
  const handedIn = ((submissions.data ?? []) as { status: string; handling_typ: string }[]).some(
    (row) => (ARSREDOVISNING_HANDLING_TYPES as readonly string[]).includes(row.handling_typ) && HANDED_IN.has(row.status),
  )
  return handedIn ? null : { periodId: id, start, end, due }
}

const log = createLogger('annual-standing')

/** How far a year's annual report has come once the AI's part is done: locked for signing, signed, or handed in. */
export type AnnualReportState = 'ready_for_signature' | 'signed' | 'filed'

/**
 * The newest annual report of a year by how far it has come (annual_report_versions, superseded ones aside).
 * Null for one still being made, for none, and on a failed read: the words then read as before. Hem's step
 * and the AI's 'next' answer read it alike.
 */
export async function readAnnualReportState(supabase: SupabaseClient, companyId: string, periodId: string): Promise<AnnualReportState | null> {
  const { data, error } = await supabase
    .from('annual_report_versions')
    .select('status')
    .eq('company_id', companyId)
    .eq('fiscal_period_id', periodId)
    .neq('status', 'superseded')
    .order('version_number', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) {
    log.warn('annual report version unreadable for the next thing: its words read as before', { companyId, error: error.message })
    return null
  }
  const status = (data as { status?: string } | null)?.status
  if (status === 'ready_for_signature' || status === 'signed') return status
  return status === 'filed' || status === 'registered' ? 'filed' : null
}

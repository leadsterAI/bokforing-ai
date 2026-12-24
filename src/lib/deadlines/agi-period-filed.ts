/**
 * Whether an AGI redovisningsperiod's first declaration is filed. It lives in
 * the deadlines block beside AGI_RECEIPT_STATUSES (agi-filed.ts), below
 * payroll and payments in the module layers (lib/modules/README.md).
 *
 * Filed means Skatteverket's kvittens for the month is on record. The
 * period's declaration carries it (AGI_RECEIPT_STATUSES) until a correction
 * takes the row over; after that agi_kvittenser keeps every kvittens, and the
 * run whose declaration was signed keeps its agi_submitted_at stamp. A
 * declaration awaiting signature is not filed: it is sent in when it is
 * signed.
 *
 * Only a kvittens counts, never an AGI deadline ticked off by hand. The AGI
 * generator reads this to leave every frånvarouppgift out of a rättelse
 * (Kontroller ba_824, lib/salary/agi/xml-generator.ts), and a first
 * declaration left without its frånvarouppgifter can never get them
 * (Teknisk beskrivning 1.1.18.2, 9.3), while a file ba_824 refuses says so at
 * upload. The late-day gate (correctionPeriodFiled, lib/salary/late-days.ts)
 * is broader on purpose: a declaration awaiting signature or a deadline
 * marked done keeps a late day out of a correction. The deadline generator
 * reads the same kvittens and receipt status for whole years at once
 * (fetchFiledAgiPeriods, lib/tax/deadline-generator.ts).
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { addMonthsIso, previousMonthEndIso, todayIsoStockholm } from '@/lib/dates/iso'
import { AGI_RECEIPT_STATUSES } from './agi-filed'
import { agiReportingPeriod, formatAgiPeriodDashed, type AgiReportingPeriod } from './agi-reporting-period'

/**
 * `declaration`: the period's agi_declarations row as the caller read it, or
 * null. A receipt status on it answers without a query; an unreadable answer
 * is an error, never "not filed".
 */
export async function agiPeriodFiled(
  supabase: SupabaseClient,
  companyId: string,
  period: AgiReportingPeriod,
  declaration: { status: string } | null,
): Promise<{ ok: true; filed: boolean } | { ok: false; error: unknown }> {
  if (declaration && AGI_RECEIPT_STATUSES.includes(declaration.status)) return { ok: true, filed: true }
  // payment_date is NOT NULL, so the payout month is exactly this range
  // (as readOtherRunsPaidInPeriod reads it).
  const monthStart = `${formatAgiPeriodDashed(period)}-01`
  const monthEnd = previousMonthEndIso(addMonthsIso(monthStart, 1))
  const [kvittenser, filedRuns] = await Promise.all([
    supabase
      .from('agi_kvittenser')
      .select('id')
      .eq('company_id', companyId)
      .eq('period_year', period.periodYear)
      .eq('period_month', period.periodMonth)
      .limit(1),
    supabase
      .from('salary_runs')
      .select('period_year, period_month, payment_date')
      .eq('company_id', companyId)
      .gte('payment_date', monthStart)
      .lte('payment_date', monthEnd)
      .not('agi_submitted_at', 'is', null),
  ])
  const error = kvittenser.error ?? filedRuns.error
  if (error) return { ok: false, error }
  const runs = (filedRuns.data ?? []) as Array<{ period_year: number; period_month: number; payment_date: string }>
  const runFiled = runs.some((run) => {
    const runPeriod = agiReportingPeriod(run)
    return runPeriod.periodYear === period.periodYear && runPeriod.periodMonth === period.periodMonth
  })
  return { ok: true, filed: ((kvittenser.data ?? []) as unknown[]).length > 0 || runFiled }
}

/**
 * Whether the company has recorded that the AGI with this pay was filed
 * outside Accounted: the period's AGI deadline is marked done
 * (agi-filings.mark, or the mark in Viktiga datum), and the pay had been paid
 * out (`paidAt`, the run's paid_at) when the mark was made. Pay paid out after
 * it was not in the declaration the mark stands for, so it is still asked for;
 * marking the period again covers it.
 *
 * No kvittens stands behind a mark, so it answers one question only: whether
 * to go on asking for the filing (the payroll checklist, and the run page
 * through readAgiFilingMark). agiPeriodFiled stays the rule for what a
 * declaration may hold. A correction run declares the month anew, so its
 * caller does not ask this.
 */
export async function agiPeriodMarkedFiled(
  supabase: SupabaseClient,
  companyId: string,
  period: AgiReportingPeriod,
  paidAt: string | null,
  // bokföring.ai: a correction run's caller (no Skatteverket connection here)
  // asks with markStandsForCorrection's stricter reading.
  options: { correction?: boolean } = {},
): Promise<{ ok: true; marked: boolean } | { ok: false; error: unknown }> {
  if (!paidAt) return { ok: true, marked: false }
  const { data, error } = await supabase
    .from('deadlines')
    .select('completed_at, status_changed_at')
    .eq('company_id', companyId)
    .eq('tax_deadline_type', 'arbetsgivardeklaration')
    .eq('tax_period', formatAgiPeriodDashed(period))
    .eq('is_completed', true)
    .is('dismissed_at', null)
  if (error) return { ok: false, error }
  const stands = options.correction ? markStandsForCorrection : markStandsForPay
  const marked = ((data ?? []) as AgiDeadlineMark[]).some((row) => stands(row, paidAt))
  return { ok: true, marked }
}

/** The month's AGI deadline as the run page shows the mark and sets it (POST /api/deadlines/:id/complete). */
export interface AgiFilingMark {
  deadline_id: string
  /** Marked as filed outside Accounted, for this pay: agiPeriodMarkedFiled's rule. */
  marked: boolean
  /** The day on the tick: the filing date given with it, or the day it was made. */
  completed_at: string | null
}

/**
 * The mark with the deadline that carries it, for a run paid out at `paidAt`.
 * Null when there is none to show or set: the pay is not out, the company has
 * no AGI deadline for the month, or Skatteverket's kvittens confirmed it (what
 * is filed then is the kvittens' to say, never a mark's). bokföring.ai: a mark
 * stands for the pay by markStandsForPay, and for a correction run
 * (`correction`, where no Skatteverket connection files the rättelse) by
 * markStandsForCorrection, as agiPeriodMarkedFiled reads them.
 */
export async function readAgiFilingMark(
  supabase: SupabaseClient,
  companyId: string,
  period: AgiReportingPeriod,
  paidAt: string | null,
  options: { correction?: boolean } = {},
): Promise<{ ok: true; mark: AgiFilingMark | null } | { ok: false; error: unknown }> {
  if (!paidAt) return { ok: true, mark: null }
  const { data, error } = await supabase
    .from('deadlines')
    .select('id, status, is_completed, completed_at, status_changed_at')
    .eq('company_id', companyId)
    .eq('tax_deadline_type', 'arbetsgivardeklaration')
    .eq('tax_period', formatAgiPeriodDashed(period))
    .is('dismissed_at', null)
    .order('due_date', { ascending: true })
  if (error) return { ok: false, error }
  const rows = (data ?? []) as Array<AgiDeadlineMark & { id: string; status: string | null; is_completed: boolean }>
  if (rows.length === 0 || rows.some((row) => row.status === 'confirmed')) return { ok: true, mark: null }
  const stands = options.correction ? markStandsForCorrection : markStandsForPay
  const covering = rows.find((row) => row.is_completed && stands(row, paidAt))
  const row = covering ?? rows[0]
  return {
    ok: true,
    mark: { deadline_id: row.id, marked: covering !== undefined, completed_at: row.is_completed ? row.completed_at : null },
  }
}

/** The two stamps of a marked AGI deadline that say when the mark was made. */
export interface AgiDeadlineMark {
  completed_at: string | null
  status_changed_at: string | null
}

/** Midday UTC: a filing day given with a mark is stored at this time of its day. */
const DAY_STAMP_MS = 12 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * The moment a mark was made (bokföring.ai). A mark that gives the filing day
 * (agi-filings.mark, a tick with doneOn) stores that day at midday UTC in
 * completed_at and the moment of the press in status_changed_at; a plain tick
 * stores its own moment in completed_at and leaves status_changed_at as it
 * was. The later of the two read a mark pressed at 09:00 with that day's date
 * as made at 13:00, so it stood for pay booked in between.
 */
function markMadeAt(mark: AgiDeadlineMark): number | null {
  const completed = mark.completed_at !== null ? Date.parse(mark.completed_at) : Number.NaN
  const changed = mark.status_changed_at !== null ? Date.parse(mark.status_changed_at) : Number.NaN
  const dayStamp = Number.isFinite(completed) && ((completed % DAY_MS) + DAY_MS) % DAY_MS === DAY_STAMP_MS
  if (dayStamp && Number.isFinite(changed)) return changed
  if (Number.isFinite(completed)) return completed
  return Number.isFinite(changed) ? changed : null
}

/**
 * Whether one mark of a month's AGI deadline stands for pay paid out at
 * `paidAt`: it was made then or later (markMadeAt). Pay not paid out yet is in
 * no declaration. agiPeriodMarkedFiled reads the marks by this, and so does
 * the run page (bokföring.ai, useAgiFiledOutside).
 */
export function markStandsForPay(mark: AgiDeadlineMark, paidAt: string | null): boolean {
  if (!paidAt) return false
  const made = markMadeAt(mark)
  return made !== null && made >= Date.parse(paidAt)
}

/**
 * Whether a mark of the month stands for a correction run's AGI (bokföring.ai,
 * where no Skatteverket connection files the rättelse): made once the
 * correction was paid, as any mark (markStandsForPay), and with a filing day
 * on or after the day it was. A tick that records the month's first filing
 * late, with that filing's earlier day, stands for the first declaration
 * only; the correction is still asked for.
 */
export function markStandsForCorrection(mark: AgiDeadlineMark, paidAt: string | null): boolean {
  if (!paidAt || !markStandsForPay(mark, paidAt)) return false
  if (!mark.completed_at) return true
  return todayIsoStockholm(new Date(mark.completed_at)) >= todayIsoStockholm(new Date(paidAt))
}

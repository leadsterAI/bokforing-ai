import type { SupabaseClient } from '@supabase/supabase-js'
import { listVatFilings } from '@/lib/vat/filing-record-store'
import { addDaysIso } from '@/lib/dates/iso'
import { vatFilingKey, vatFilingPeriodRange, vatPeriodsOfBooks, type VatFilingPeriodType, type VatPeriodKey } from '@/lib/vat/filing-record'
import type { MomsPeriod } from '@/types'

/**
 * The VAT returns of a company's open years, counted from the books: every
 * VAT period the years cover (vatPeriodsOfBooks, the momsdeklaration page's
 * own periods) against the returns on record as filed (the filing record on
 * the period's deadline, listVatFilings). A period with no deadline row (a
 * year that began before the company came here) still counts, so a past year
 * is never closed with its VAT unaccounted for. Server only.
 */
export interface VatStanding {
  /** Periods of the year, and of them filed. */
  total: number
  filed: number
  /** Ended periods with no filed return, and the oldest one's last day. */
  unfiled: number
  oldestUnfiledEnd: string | null
  /**
   * The ended periods with no filed return as one span, when they follow one another with none filed
   * between (the usual case: a company new here, or the latest few): the first one's first day, the last
   * one's last day and the kind of period, so they are named by their months ("januari till november").
   * Null when there are none, or when a filed one stands between them.
   */
  unfiledSpan: { periodType: VatFilingPeriodType; start: string; end: string } | null
}

/** The month a räkenskapsår starting in `startMonth` ends in. */
const endMonthOf = (startMonth: number) => ((startMonth + 10) % 12) + 1

export function vatStandingOf(
  periodType: VatFilingPeriodType,
  years: ReadonlyArray<{ period_start: string; period_end: string }>,
  filedKeys: ReadonlySet<string>,
  today: string,
  fiscalYearEndMonth: number,
): VatStanding {
  const last = years.reduce((max, y) => (y.period_end > max ? y.period_end : max), '0000-00-00')
  if (years.length === 0) return { total: 0, filed: 0, unfiled: 0, oldestUnfiledEnd: null, unfiledSpan: null }
  const month = Number(last.slice(5, 7))
  const through: VatPeriodKey = {
    year: Number(last.slice(0, 4)),
    period: periodType === 'monthly' ? month : periodType === 'quarterly' ? Math.ceil(month / 3) : 1,
  }
  const periods = vatPeriodsOfBooks(periodType, years, through)
  const isFiled = (p: VatPeriodKey) => filedKeys.has(vatFilingKey(periodType, p.year, p.period))
  // A yearly period is the räkenskapsår ending in its year, by its own days: a first year is often not twelve months
  // (the filing record puts its own first day on it too). Monthly and quarterly periods are calendar ones.
  const yearEnding = (year: number) => years.find((y) => Number(y.period_end.slice(0, 4)) === year)
  const rangeOf = (p: VatPeriodKey) => {
    const own = periodType === 'yearly' ? yearEnding(p.year) : undefined
    return own ? { start: own.period_start, end: own.period_end } : vatFilingPeriodRange(periodType, p.year, p.period, fiscalYearEndMonth)
  }
  const unfiled = periods.filter((p) => !isFiled(p) && rangeOf(p).end < today)
  // One span when each starts the day after the one before it ended.
  const inARow = unfiled.every((p, i) => i === 0 || rangeOf(p).start === addDaysIso(rangeOf(unfiled[i - 1]).end, 1))
  return {
    total: periods.length,
    filed: periods.filter(isFiled).length,
    unfiled: unfiled.length,
    oldestUnfiledEnd: unfiled.length > 0 ? rangeOf(unfiled[0]).end : null,
    unfiledSpan:
      unfiled.length > 0 && inARow ? { periodType, start: rangeOf(unfiled[0]).start, end: rangeOf(unfiled[unfiled.length - 1]).end } : null,
  }
}

/** Reads it for the given years; null without VAT, or when a read fails. */
export async function readVatStanding(
  supabase: SupabaseClient,
  input: {
    companyId: string
    years: ReadonlyArray<{ period_start: string; period_end: string }>
    today: string
    momsPeriod: MomsPeriod | null
    fiscalYearStartMonth: number | null
  },
): Promise<VatStanding | null> {
  if (!input.momsPeriod || input.years.length === 0) return null
  const filings = await listVatFilings(supabase, input.companyId).catch(() => null) // safe: no standing is drawn from a failed read
  if (!filings) return null
  const filedKeys = new Set(filings.map((record) => vatFilingKey(record.period_type, record.year, record.period)))
  return vatStandingOf(input.momsPeriod, input.years, filedKeys, input.today, endMonthOf(input.fiscalYearStartMonth ?? 1))
}

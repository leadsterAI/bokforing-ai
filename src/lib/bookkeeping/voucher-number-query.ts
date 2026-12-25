/**
 * bokföring.ai: what a verifikat form asks for its next number (GET
 * /api/bookkeeping/voucher-sequences/next) and the series the standalone form
 * opens on, in one place. A page that reads the number on the server for its
 * first picture (/bokfor) asks exactly what the form will ask, and the form
 * knows an answer is its own by the query it was read for.
 */
import { resolveDefaultSeriesForSource, type VoucherSeriesMap } from '@/lib/bookkeeping/voucher-series-resolver'
import type { JournalEntrySourceType } from '@/types'

export interface VoucherNumberAsk {
  /** The verifikat's date: numbers run per räkenskapsår, which the date decides. */
  date: string
  /** The series is the form's own (the standalone form, a pick): it is asked by series. */
  seriesResolved: boolean
  series: string
  sourceType?: string | null
  cashAccountId?: string | null
  /** The underlag held, while the receipts series can apply; null when it cannot. */
  receiptUnderlagKey: string | null
  /** The bank row being booked, whose own underlag the server reads for the receipts series. */
  receiptRowId: string | null
}

/**
 * The query string, as the form builds it: by series once the series is the
 * form's own; before that by source type and bank account (and the underlag,
 * while the receipts series can apply), so the answer names the series the
 * booking would get.
 */
export function voucherNumberQuery(ask: VoucherNumberAsk): string {
  const qs = new URLSearchParams({ date: ask.date })
  if (ask.seriesResolved) {
    qs.set('series', ask.series)
  } else {
    if (ask.sourceType) qs.set('source_type', ask.sourceType)
    if (ask.cashAccountId) qs.set('cash_account_id', ask.cashAccountId)
    if (ask.receiptUnderlagKey !== null) {
      if (ask.receiptRowId) qs.set('transaction_id', ask.receiptRowId)
      if (ask.receiptUnderlagKey) qs.set('document_ids', ask.receiptUnderlagKey)
    }
  }
  return qs.toString()
}

/**
 * The series the standalone form opens on for a source type: the company's
 * series for that type, else its default series, else A.
 */
export function formDefaultSeries(
  settings: { default_voucher_series_per_source_type?: VoucherSeriesMap | null; default_voucher_series?: string | null } | null | undefined,
  sourceType: JournalEntrySourceType,
): string {
  const perSource = resolveDefaultSeriesForSource(settings?.default_voucher_series_per_source_type ?? null, sourceType)
  return perSource !== 'A' ? perSource : settings?.default_voucher_series || 'A'
}

/** A next number read for a form before it reads one itself (the page's, on the server). */
export interface VoucherNumberSeed {
  /** The query it was read for (voucherNumberQuery). */
  query: string
  next: number | null
  /** The series the answer names: the one the booking gets. */
  series: string
}

/** The date a typed verifikat opens on and the verifikat it is taken from, read for the form (suggested-date's answer). */
export interface VoucherDateSeed {
  /** The series and räkenskapsår the date was asked for. */
  series: string
  periodId: string | null
  date: string
  sameAs: string | null
}

/** What the booking screen's form starts from on a full load (bokfor/page.tsx reads it). */
export interface BookingFormSeed {
  number?: VoucherNumberSeed
  date?: VoucherDateSeed
}

import 'server-only'
import { GET as nextNumberRoute } from '@/app/api/bookkeeping/voucher-sequences/next/route'
import { GET as suggestedDateRoute } from '@/app/api/bookkeeping/voucher-sequences/suggested-date/route'
import { createLogger } from '@/lib/logger'
import { todayIsoStockholm } from '@/lib/dates/iso'
import { effectiveFiscalScope, prepareFiscalPeriods, resolveAppFiscalChoice } from '@/lib/reference-data/fiscal-scope'
import {
  formDefaultSeries,
  voucherNumberQuery,
  type BookingFormSeed,
  type VoucherDateSeed,
  type VoucherNumberSeed,
} from '@/lib/bookkeeping/voucher-number-query'
import type { CompanySettings, FiscalPeriod, Transaction } from '@/types'

const log = createLogger('voucher-form-seed')

/**
 * The longest the booking screen waits for both reads; past it the form
 * reads what is missing itself, as it did before. Short: a full load waits
 * for nothing else from these, and next dev answers slower than production.
 */
const SEED_WAIT_MS = 600

type RouteHandler = (request: Request, context: { params: Promise<Record<string, never>> }) => Promise<Response>

/** One of our own routes, called in this request (it reads the session from the request's cookies), before the deadline. */
async function askRoute(handler: RouteHandler, path: string, deadline: number): Promise<unknown | undefined> {
  const left = deadline - Date.now()
  if (left <= 0) return undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const read = (async () => {
    try {
      const res = await handler(new Request(`http://localhost${path}`), { params: Promise.resolve({}) })
      if (!res.ok) return undefined
      return (await res.json()) as unknown
    } catch (err) {
      log.warn('a read for the booking screen failed', err as Error)
      return undefined
    }
  })()
  return Promise.race([
    read,
    new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), left)
    }),
  ]).finally(() => clearTimeout(timer))
}

function numberSeedOf(query: string, answer: unknown): VoucherNumberSeed | undefined {
  const data = (answer as { data?: { next?: unknown; series?: unknown } } | undefined)?.data
  if (!data || typeof data.series !== 'string' || !/^[A-Z]$/.test(data.series)) return undefined
  return { query, next: typeof data.next === 'number' ? data.next : null, series: data.series }
}

/**
 * bokföring.ai: a new verifikat (no bank row). The form opens on the
 * company's series for a typed verifikat and asks which date to open on
 * (suggestDate) for the year the app shows: the person's pick as the
 * layout read it from its cookie (`stored`; undefined when the cookie does
 * not know it, and the form then asks for itself once the browser has read
 * it), and the next number for that date. Each answer is the route's own,
 * so the seed is what the browser would read.
 */
export async function readVoucherFormSeed(
  settings: CompanySettings | null,
  periods: FiscalPeriod[],
  stored: string | null | undefined,
): Promise<BookingFormSeed> {
  const deadline = Date.now() + SEED_WAIT_MS
  const series = formDefaultSeries(settings, 'manual')
  // The year the form asks for, as useVoucherDate's useFiscalScope() resolves it.
  const prepared = prepareFiscalPeriods(periods, false)
  const periodId = effectiveFiscalScope(prepared, resolveAppFiscalChoice(prepared, stored ?? null)).periodId
  const dateQuery = new URLSearchParams({ series })
  if (periodId) dateQuery.set('period_id', periodId)
  const today = todayIsoStockholm()
  const numberQueryFor = (date: string) =>
    voucherNumberQuery({ date, seriesResolved: true, series, receiptUnderlagKey: null, receiptRowId: null })
  const askNumber = (query: string) =>
    askRoute(nextNumberRoute as unknown as RouteHandler, `/api/bookkeeping/voucher-sequences/next?${query}`, deadline).then(
      (answer) => numberSeedOf(query, answer),
    )
  // Side by side: the suggestion is usually today (no answer), and the
  // number is then today's. A suggested other date asks its number after.
  const [suggested, todaysNumber] = await Promise.all([
    stored === undefined
      ? Promise.resolve(undefined)
      : askRoute(
          suggestedDateRoute as unknown as RouteHandler,
          `/api/bookkeeping/voucher-sequences/suggested-date?${dateQuery}`,
          deadline,
        ),
    askNumber(numberQueryFor(today)),
  ])
  const answer = (suggested as { data?: { date?: unknown; voucher?: unknown } | null } | undefined)?.data
  const date: VoucherDateSeed | undefined =
    stored === undefined || suggested === undefined || answer === undefined
      ? undefined
      : answer && typeof answer.date === 'string'
        ? { series, periodId, date: answer.date, sameAs: typeof answer.voucher === 'string' ? answer.voucher : null }
        : { series, periodId, date: today, sameAs: null }
  const number = !date || date.date === today ? todaysNumber : await askNumber(numberQueryFor(date.date))
  return { ...(number ? { number } : {}), ...(date ? { date } : {}) }
}

/**
 * bokföring.ai: a bank row. The embedded form asks by source type and the
 * row's bank account (with the row itself while the receipts series can
 * apply), and the answer names the series the booking gets.
 */
export async function readBankRowFormSeed(
  settings: CompanySettings | null,
  transaction: Pick<Transaction, 'id' | 'date' | 'cash_account_id'>,
): Promise<BookingFormSeed> {
  const receiptSeriesSet = /^[A-Z]$/.test(settings?.receipt_voucher_series ?? '')
  const query = voucherNumberQuery({
    date: transaction.date,
    seriesResolved: false,
    series: 'A',
    sourceType: 'bank_transaction',
    cashAccountId: transaction.cash_account_id ?? null,
    receiptUnderlagKey: receiptSeriesSet ? '' : null,
    receiptRowId: transaction.id,
  })
  const number = numberSeedOf(
    query,
    await askRoute(nextNumberRoute as unknown as RouteHandler, `/api/bookkeeping/voucher-sequences/next?${query}`, Date.now() + SEED_WAIT_MS),
  )
  return number ? { number } : {}
}

/**
 * What a proposal is about, said the way to someone who keeps no books
 * (our own design, the approve page): who, what, when and how much. A row in
 * Att godkänna and the head of a review read these first; the accounts,
 * debit and credit come behind one click (Visa bokföringen).
 *
 * Pure and client-safe. Nothing here changes what the proposal books: it
 * only reads its preview, its parameters and its title.
 */
import type { PendingOperation } from '@/types'
import { isLedgerCurrency } from '@/lib/bookkeeping/currency-utils'
import { readableBankName } from '@/lib/bookkeeping/readable-bank-name'
import { withoutBookWords } from '@/lib/pending-operations/book-words'
import { roundOre } from '@/lib/money'
import { spokenDate } from '@/lib/dates/spoken'
import { isCashLedger } from '@/lib/bookkeeping/bank-leg'
import { importBasisAccounts, isBasisOffsetAccount, isDeclarationVatAccount, reverseChargeBasisAccounts } from '@/lib/vat/moms-box-mapping'
import { isBasResultAccount } from '@/lib/bookkeeping/result-account-ranges'
import { headlineAmount, movedAmount, stagedPostingLines } from './review-model'

type Data = Record<string, unknown>

function record(value: unknown): Data {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Data) : {}
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

function finite(value: unknown): number | null {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) ? n : null
}

/** What the proposal is, in plain words: the cost or income it books, or the kind of proposal. */
export type PlainWhat =
  /** A bank row's category ("Programvara"), as tx_categories names it. */
  | { kind: 'category'; category: string }
  /** The account it books on, named by the company's own chart. */
  | { kind: 'account'; number: string }
  /** A customer's payment matched to its invoice, by the invoice's number ("Betalning av faktura 002"). */
  | { kind: 'invoice_paid'; number: string }
  /** The kind of proposal ("Ny kund", "Bokslut"), as operationLabel names it. */
  | { kind: 'type' }

export interface PlainMoney {
  value: number
  currency: string
}

/**
 * What a proposal that names no one is about, for PlainFacts.tsx to say in
 * the viewer's words: the account checked, the VAT period, the year-end, a
 * month's salary or its employer declaration, a year's depreciation. Dates
 * are yyyy-mm-dd, months yyyy-mm.
 */
/** Whose account a proposal names when the books give it no name of its own: the tax account, a bank account. */
export type PlainAccountKind = 'tax' | 'bank' | null

export type PlainSubject =
  /** An account marked as matching its bank or its paper through a day. `account` is its name as the books call it. */
  | { kind: 'account_checked'; account: string | null; accountKind: PlainAccountKind; through: string; difference: number }
  /** A VAT return marked as filed with Skatteverket, outside the app. */
  | { kind: 'vat_filed'; start: string; end: string; filedOn: string | null }
  /** Rows of the tax account booked. */
  | { kind: 'tax_rows'; count: number }
  /** Rows of an account matched to the bookings already there. */
  | { kind: 'rows_matched'; account: string | null; accountKind: PlainAccountKind; count: number }
  /** Posted verifikat marked as needing no receipt (a year-end posting, a fee with only the statement). */
  | { kind: 'no_receipt'; count: number; reason: string | null }
  /** The VAT of a period booked over to the account it is paid from; `net` is to pay (+) or to get back (-). */
  | { kind: 'vat'; start: string; end: string; net: number | null }
  /** The year closed: its result, + profit or - loss, where the proposal says it. */
  | { kind: 'year_end'; start: string | null; end: string; result: number | null }
  /** A month's salary (made or booked) and its employer declaration. */
  | { kind: 'salary'; month: string; employees: number | null; paidOn: string | null }
  | { kind: 'agi'; month: string; paidOn: string | null }
  /** A year's planned depreciation of what the company owns. */
  | { kind: 'depreciation'; start: string | null; end: string | null; year: string | null; count: number | null }

export interface PlainFacts {
  /** Who it concerns: the company paid or paying, the customer, the supplier, the employee. Null when it names no one. */
  who: string | null
  /** What a proposal that names no one is about, where its kind has words of its own; else null. */
  subject: PlainSubject | null
  what: PlainWhat
  /** The day it concerns (yyyy-mm-dd), or null. */
  date: string | null
  /** What was paid or is asked, unsigned: in kronor where the proposal says so. Never a debit or credit sum. */
  paid: PlainMoney | null
  /** The same money in the currency of the receipt or the bank row, when that is not kronor. */
  foreign: PlainMoney | null
}

// Proposals about a bank row, whose title names the row by the bank's own text.
const BANK_ROW_TYPES = new Set([
  'categorize_transaction',
  'uncategorize_transaction',
  'ignore_transaction',
  'attach_document_to_transaction',
  'detach_document_from_transaction',
  'mark_no_document_required',
])

// Where a preview names who it concerns, in the order a person means it.
const WHO_KEYS = [
  'supplier_name',
  'extracted_supplier_name',
  'customer_name',
  'counterparty_name',
  'merchant_name',
  'employee_name',
  'payee_name',
] as const

// Where a preview names the day it concerns.
const DATE_KEYS = [
  'date',
  'transaction_date',
  'payment_date',
  'entry_date',
  'invoice_date',
  'voucher_date',
  'tx_date',
  'acquisition_date',
  'period_end',
] as const

// The types whose name is the thing made: a new customer, supplier, article.
const NAMED_BY_NAME = new Set(['create_customer', 'update_customer', 'create_supplier', 'update_supplier', 'create_article', 'update_article', 'create_asset'])

// A bank's text as a name a person reads: lib/bookkeeping/readable-bank-name.ts.
export { readableBankName }

// A verifikat made by hand: named by its own text, its what by the account it books the cost or the income on.
const HAND_MADE_TYPES = new Set(['create_voucher', 'post_draft_entry'])

// The two legs a basis for the moms is booked on beside the cost: never the cost itself.
const BASIS_LEGS: ReadonlySet<string> = new Set([...reverseChargeBasisAccounts(), ...importBasisAccounts()])

// An agent's text without the words a person cannot read: lib/pending-operations/book-words.ts.
export { withoutBookWords }

/** The account a hand-made verifikat books its cost or its income on: the largest such line, never a basis leg. */
function handMadeAccount(data: Data): string | null {
  let best: { account: string; amount: number } | null = null
  for (const line of stagedPostingLines(data).map(postingOf)) {
    if (!isBasResultAccount(line.account) || BASIS_LEGS.has(line.account) || isBasisOffsetAccount(line.account)) continue
    const amount = Math.abs(line.debit - line.credit)
    if (amount > 0 && (best === null || amount > best.amount)) best = { account: line.account, amount }
  }
  return best?.account ?? null
}

/** The part of a rendered title after its leading kind ("Kategorisera: "), or the whole title. */
export function titleName(title: string): string {
  const cut = title.indexOf(': ')
  return cut > 0 && cut <= 30 && cut + 2 < title.length ? title.slice(cut + 2) : title
}

/** Whether a title opens with its kind ("Kategorisera: …"). */
export function titleHasKind(title: string): boolean {
  return titleName(title) !== title
}

/** A posting line's account, debit and credit, whatever shape the preview gives it. */
function postingOf(line: Data): { account: string; debit: number; credit: number } {
  return {
    account: String(line.account_number ?? line.account ?? ''),
    debit: Number(line.debit_amount ?? line.debit) || 0,
    credit: Number(line.credit_amount ?? line.credit) || 0,
  }
}

/** The kronor a bank, cash or card account moves in these lines, unsigned; null when none moves. */
export function moneyLinesAmount(lines: readonly Data[]): number | null {
  const net = lines.map(postingOf).filter((line) => isCashLedger(line.account)).reduce((sum, line) => sum + line.debit - line.credit, 0)
  const value = roundOre(Math.abs(net))
  return value > 0 ? value : null
}

function whoOf(op: Pick<PendingOperation, 'operation_type' | 'preview_data' | 'params'>, title: string): string | null {
  const data = record(op.preview_data)
  const params = record(op.params)
  if (BANK_ROW_TYPES.has(op.operation_type)) {
    const named = text(data.merchant_name) ?? text(data.transaction_description) ?? (titleHasKind(title) ? titleName(title) : null)
    return named ? readableBankName(named) : null
  }
  if (NAMED_BY_NAME.has(op.operation_type)) return text(data.name) ?? text(params.name)
  // A verifikat made by hand is named by its own text ("Serverhall Europa GmbH, serverhyra december").
  if (HAND_MADE_TYPES.has(op.operation_type)) {
    const named = text(data.description) ?? text(params.description)
    return named ? withoutBookWords(named) : null
  }
  for (const key of WHO_KEYS) {
    const value = text(data[key])
    if (value) return value
  }
  const first = text(data.first_name)
  const last = text(data.last_name)
  if (first || last) return [first, last].filter(Boolean).join(' ')
  return null
}

function whatOf(op: Pick<PendingOperation, 'operation_type' | 'preview_data' | 'params'>): PlainWhat {
  const data = record(op.preview_data)
  const params = record(op.params)
  if (op.operation_type === 'categorize_transaction') {
    const category = text(data.category) ?? text(params.category)
    const override = text(data.account_override) ?? text(params.account_override)
    // An account the agent picked over the category says more than "Övrigt".
    if (category && !category.endsWith('_other') && !override && category !== 'private') return { kind: 'category', category }
    const lines = stagedPostingLines(data).map(postingOf)
    const moneyOut = lines.some((line) => isCashLedger(line.account) && line.credit > 0)
    const account = moneyOut ? text(data.debit_account) : text(data.credit_account)
    // The account of the cost or the income, never the bank's own or the moms.
    const own =
      account ??
      lines.find((line) => !isCashLedger(line.account) && !isDeclarationVatAccount(line.account) && (moneyOut ? line.debit > 0 : line.credit > 0))
        ?.account ??
      null
    if (own) return { kind: 'account', number: own }
    if (category) return { kind: 'category', category }
  }
  if (HAND_MADE_TYPES.has(op.operation_type)) {
    const account = handMadeAccount(data)
    if (account) return { kind: 'account', number: account }
  }
  if (op.operation_type === 'match_transaction_invoice') {
    const number = text(data.invoice_number)
    if (number) return { kind: 'invoice_paid', number }
  }
  return { kind: 'type' }
}

function dateOf(op: Pick<PendingOperation, 'preview_data' | 'params'>): string | null {
  const data = record(op.preview_data)
  for (const key of DATE_KEYS) {
    const value = text(data[key])
    if (value && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  }
  const params = record(op.params)
  for (const key of DATE_KEYS) {
    const value = text(params[key])
    if (value && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10)
  }
  return null
}

function moneyOf(op: Pick<PendingOperation, 'operation_type' | 'preview_data'>): { paid: PlainMoney | null; foreign: PlainMoney | null } {
  const data = record(op.preview_data)
  if (BANK_ROW_TYPES.has(op.operation_type) || op.operation_type === 'match_transaction_invoice') {
    const amount = finite(data.amount) ?? finite(data.transaction_amount)
    const currency = text(data.currency) ?? text(data.transaction_currency) ?? 'SEK'
    if (amount !== null && amount !== 0) {
      const row = { value: Math.abs(amount), currency }
      if (!isLedgerCurrency(currency)) {
        // A bank row in another currency: the kronor are what its bank line moves.
        const kronor = moneyLinesAmount(stagedPostingLines(data))
        return kronor !== null ? { paid: { value: kronor, currency: 'SEK' }, foreign: row } : { paid: row, foreign: null }
      }
      // A receipt in another currency paid from a krona account: the receipt's own sum beside it.
      const underlag = record(data.underlag)
      const receiptTotal = finite(underlag.total)
      const receiptCurrency = text(underlag.currency)
      const foreign =
        receiptTotal !== null && receiptTotal !== 0 && receiptCurrency && !isLedgerCurrency(receiptCurrency)
          ? { value: Math.abs(receiptTotal), currency: receiptCurrency }
          : null
      return { paid: row, foreign }
    }
  }
  const headline = headlineAmount(op)
  if (!headline) return { paid: null, foreign: null }
  const currency = headline.currency ?? 'SEK'
  const value = Math.abs(headline.value)
  if (value === 0) return { paid: null, foreign: null }
  if (!isLedgerCurrency(currency)) {
    // Stated in another currency: the kronor where its rows say them.
    const lines = stagedPostingLines(data)
    const kronor = lines.length > 0 ? movedAmount(lines) : null
    if (kronor !== null) return { paid: { value: kronor, currency: 'SEK' }, foreign: { value, currency } }
  }
  return { paid: { value, currency }, foreign: null }
}

const YEAR_OF_PERIOD_NAME = /\b(\d{4})(?:\/(\d{2,4}))?\b/

// The title messages that name an account by words of ours, not by the books' own name (reconciliation-titles.ts).
const TAX_ACCOUNT_TITLES = new Set(['skattekonto', 'skattekonto_account'])
const BANK_ACCOUNT_TITLES = new Set(['the_bank_account', 'bank_account_number'])

/**
 * The account a reconciliation title names, without its currency and number:
 * "Företagskonto (SEK) (1930)" is "Företagskonto". A title that names it by
 * our own words ("Skattekonto (1630)", "bankkontot") gives its kind instead.
 */
function titledAccount(titleI18n: unknown, key: string): { account: string | null; accountKind: PlainAccountKind } {
  const message = record(titleI18n)
  if (message.key !== key || !Array.isArray(message.values)) return { account: null, accountKind: null }
  for (const value of message.values) {
    if (typeof value === 'string') {
      // A value of ours beside it, as the match title's row count, is not the account.
      if (key === 'reconciliation_match') continue
      const name = value.replace(/\s*\((?:[A-Z]{3}|\d{4})\)/g, '').trim()
      return { account: name === '' ? null : name, accountKind: null }
    }
    const nested = text(record(value).key)
    if (nested && TAX_ACCOUNT_TITLES.has(nested)) return { account: null, accountKind: 'tax' }
    if (nested && BANK_ACCOUNT_TITLES.has(nested)) return { account: null, accountKind: 'bank' }
  }
  return { account: null, accountKind: null }
}

/** The account's kind as the proposal's account_key says it, where its title gave none. */
function keyedAccountKind(accountKey: unknown): PlainAccountKind {
  if (accountKey === 'skattekonto') return 'tax'
  return typeof accountKey === 'string' && accountKey.startsWith('bank:') ? 'bank' : null
}

function subjectOf(op: Pick<PendingOperation, 'operation_type' | 'preview_data' | 'params'> & { title_i18n?: unknown }): PlainSubject | null {
  const data = record(op.preview_data)
  const day = (value: unknown) => {
    const read = text(value)
    return read && /^\d{4}-\d{2}-\d{2}/.test(read) ? read.slice(0, 10) : null
  }
  const month = (value: unknown) => {
    const read = text(value)
    return read && /^\d{4}-\d{2}$/.test(read) ? read : null
  }
  switch (op.operation_type) {
    case 'reconciliation_signoff': {
      const through = day(data.through_date) ?? day(record(op.params).through_date)
      if (!through) return null
      const named = titledAccount(op.title_i18n, 'reconciliation_signoff')
      return {
        kind: 'account_checked',
        account: named.account,
        accountKind: named.accountKind ?? keyedAccountKind(data.account_key),
        through,
        difference: finite(data.unexplained_difference) ?? 0,
      }
    }
    case 'reconciliation_match': {
      const count = finite(data.pair_count)
      if (count === null || count <= 0) return null
      const named = titledAccount(op.title_i18n, 'reconciliation_match')
      return { kind: 'rows_matched', account: named.account, accountKind: named.accountKind ?? keyedAccountKind(data.account_key), count }
    }
    case 'mark_vat_period_filed': {
      const marked = record(data.would_mark)
      const start = day(marked.period_start)
      const end = day(marked.period_end)
      return start && end ? { kind: 'vat_filed', start, end, filedOn: day(marked.filed_on) ?? day(record(op.params).filed_on) } : null
    }
    case 'book_skattekonto_rows': {
      const count = finite(data.row_count)
      return count !== null && count > 0 ? { kind: 'tax_rows', count } : null
    }
    case 'mark_no_document_required': {
      const ids = record(op.params).journal_entry_ids
      const count = finite(data.would_exempt) ?? (Array.isArray(ids) ? ids.length : null)
      return count !== null && count > 0 ? { kind: 'no_receipt', count, reason: text(data.reason) ?? text(record(op.params).reason) } : null
    }
    case 'book_vat_settlement': {
      const period = record(data.period)
      const start = day(period.start)
      const end = day(period.end)
      return start && end ? { kind: 'vat', start, end, net: finite(data.filed_net) } : null
    }
    case 'run_year_end': {
      const end = day(data.period_end)
      if (!end) return null
      const appropriation = record(data.result_appropriation)
      const amount = finite(appropriation.amount)
      const result = amount === null ? null : appropriation.direction === 'loss' ? -Math.abs(amount) : Math.abs(amount)
      return { kind: 'year_end', start: day(data.period_start), end, result }
    }
    case 'create_salary_run':
    case 'book_salary_run':
    case 'approve_salary_run': {
      const paidMonth = month(data.period)
      return paidMonth ? { kind: 'salary', month: paidMonth, employees: finite(data.employee_count), paidOn: day(data.payment_date) } : null
    }
    case 'generate_agi': {
      const paidMonth = month(data.period) ?? month(data.earned_period)
      return paidMonth ? { kind: 'agi', month: paidMonth, paidOn: day(data.payment_date) } : null
    }
    case 'post_annual_depreciation': {
      const named = text(data.period_name)?.match(YEAR_OF_PERIOD_NAME)
      const start = day(data.period_start)
      const end = day(data.period_end)
      const year = named ? named[0] : null
      if (!(start && end) && !year) return null
      return { kind: 'depreciation', start, end, year, count: finite(data.item_count) }
    }
    default:
      return null
  }
}

/** The kronor a salary run pays out to the employees, for a run to book; else null. */
function salaryPaidOut(op: Pick<PendingOperation, 'operation_type' | 'preview_data'>): PlainMoney | null {
  if (op.operation_type !== 'book_salary_run' && op.operation_type !== 'approve_salary_run') return null
  const net = finite(record(op.preview_data).total_net)
  return net !== null && net !== 0 ? { value: Math.abs(net), currency: 'SEK' } : null
}

/** Who, what, when and how much a proposal is about. `title` is its rendered title (useProposalTitle). */
export function plainFactsOf(op: Pick<PendingOperation, 'operation_type' | 'preview_data' | 'params'> & { title_i18n?: unknown }, title: string): PlainFacts {
  const { paid, foreign } = moneyOf(op)
  return { who: whoOf(op, title), subject: subjectOf(op), what: whatOf(op), date: dateOf(op), paid: paid ?? salaryPaidOut(op), foreign }
}

// A day as a person says it: lib/dates/spoken.ts, re-exported for this module's callers.
export { spokenDate }

/**
 * The days of several proposals as a person says them: one day ("21
 * december"), two in one month ("21–22 december"), else from the first to
 * the last ("30 november – 2 december").
 */
export function spokenDateRange(dates: readonly string[], locale: string, now: Date = new Date()): string | null {
  const days = [...new Set(dates.filter((date) => /^\d{4}-\d{2}-\d{2}/.test(date)).map((date) => date.slice(0, 10)))].sort()
  if (days.length === 0) return null
  const first = days[0]
  const last = days[days.length - 1]
  if (first === last) return spokenDate(first, locale, now)
  if (first.slice(0, 7) === last.slice(0, 7)) {
    return `${Number(first.slice(8, 10))}–${spokenDate(last, locale, now)}`
  }
  return `${spokenDate(first, locale, now)} – ${spokenDate(last, locale, now)}`
}

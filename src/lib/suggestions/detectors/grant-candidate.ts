/**
 * "Ska <motpart> bokföras av sig själv från och med nu, upp till X kr?": the
 * same counterparty booked the same way twice, proposed as a company grant
 * (lib/grants), the autonomy half of Phase 3.
 *
 * Behind GRANT_SUGGESTIONS (off unless `true` or `1`): the master
 * switch for the whole feature. With it off this detector never runs, the
 * create_grant executor refuses, and the staging door never asks the claim
 * gate, so nothing changes for anyone.
 *
 * Wakes on transaction.categorized (every categorize door,
 * lib/transactions/categorize-core.ts). company_grant_candidate (migration
 * 20261017100500) reads the evidence in SQL: the company's latest
 * GRANT_SUGGESTION_MIN_BOOKINGS staged categorizations of that counterparty
 * that a person approved (never one a grant let through), still posted and
 * touching exactly the accounts they showed, all with the identical booking
 * pattern, none with anything a grant never covers; no active grant for the
 * counterparty and grants not paused. The proposal is a create_grant
 * operation for exactly that pattern, any key credential of the company,
 * and a limit a little above the largest of those bookings, rounded up. It
 * is high risk and web-only: an owner or admin accepts it in the app,
 * never their agent, and nothing books unattended before that yes.
 *
 * The dedupe key is the counterparty's (hashed: the key itself has spaces
 * and Swedish letters the key format does not allow), so "Visa aldrig"
 * holds for that counterparty whatever pattern comes next.
 *
 * Slice 2, the same rules for a known supplier's invoices from the inbox:
 * it also wakes on supplier_invoice.registered (the executor of every
 * approved gnubok_create_supplier_invoice_from_inbox emits it), and
 * company_supplier_grant_candidate (migration 20261018100300) reads the
 * latest five staged inbox invoices of that supplier a person approved,
 * still posted, never credited, never one a grant let through, all with the
 * identical pattern (VAT treatment, reverse-charge kind, every line's
 * account and VAT rate, the verifikat's accounts) and nothing a grant never
 * covers. The proposal is a create_grant for that supplier by id, with the
 * limit on the invoice total (incl. VAT) by the same rule. Its key is the
 * supplier's id (create_grant:supplier-<uuid>). A database without the
 * function yet (deploy order) proposes nothing, quietly.
 */
import { createHash } from 'node:crypto'
import { multiplyOre, roundOre } from '@/lib/money'
import { grantsEnabled } from '@/lib/grants/flag'
import {
  GrantPatternSchema,
  SupplierInvoiceGrantPatternSchema,
  type CreateGrantParams,
  type GrantPattern,
  type SupplierInvoiceGrantPattern,
} from '@/lib/grants/types'
import { stagedTitle } from '@/lib/pending-operations/staged-title'
import { readableBankName } from '@/components/pending-operations/plain-facts'
import { SUGGESTION_RANKS } from '../package-proposals'
import type { Detector, DetectorContext, SuggestionProposal } from '../types'

/**
 * GRANT_SUGGESTIONS (lib/grants/flag.ts), the master switch for the
 * whole grants feature: the detector runs only while it is on.
 */
export const grantSuggestionsEnabled = grantsEnabled

/**
 * bokföring.ai: a seller's name without the reference numbers the bank put after it, for the question and the
 * rule's label ("Ska Skatteverket bokföras av sig själv?", it said "Skatteverket 16 5599900056"). Only what
 * the person reads: the rule matches by its key, as before. A name that is only numbers stays as it is.
 */
export function sellerLabelOf(bankName: string): string {
  const cleaned = bankName.replace(/(?:\s+\d[\d\s-]*)+$/u, '').trim()
  return cleaned.length >= 2 ? cleaned : bankName
}

/**
 * How many approved bookings in a row, all the same way, before a grant is
 * proposed. bokföring.ai: two, so the owner is asked after the second same
 * booking; the SQL takes no fewer.
 */
export const GRANT_SUGGESTION_MIN_BOOKINGS = 2

const COUNT_WORDS = ['noll', 'en', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio', 'elva', 'tolv']

/** "två gånger": a count said as a person says it, in words up to twelve. */
export function timesInWords(count: number): string {
  const word = Number.isInteger(count) && count >= 0 && count < COUNT_WORDS.length ? COUNT_WORDS[count] : `${count}`
  return `${count === 1 ? 'en' : word} ${count === 1 ? 'gång' : 'gånger'}`
}

export interface GrantCandidate {
  counterpartyKey: string
  counterpartyLabel: string
  /** The booked account's own name ("Mobiltelefon"), when the chart has it: said beside its number. */
  accountName?: string | null
  pattern: GrantPattern
  bookingCount: number
  maxAmountSek: number
  lastBooked: string | null
}

/** A supplier whose inbox invoices were booked the same way again and again. */
export interface SupplierInvoiceGrantCandidate {
  supplierId: string
  supplierLabel: string
  pattern: SupplierInvoiceGrantPattern
  bookingCount: number
  maxAmountSek: number
  lastBooked: string | null
}

type Subject = { candidate: GrantCandidate } | { supplierCandidate: SupplierInvoiceGrantCandidate }

interface SupplierCandidateRow {
  candidate: boolean
  reason?: string
  supplier_id?: string
  counterparty_label?: string
  pattern?: unknown
  booking_count?: number
  max_amount_sek?: number | string | null
  last_booked?: string | null
}

/** Codes meaning "this database does not have the function yet" (deploy order). */
const NOT_IN_DATABASE_CODES: ReadonlySet<string> = new Set(['42883', '42P01', 'PGRST202', 'PGRST205'])

interface CandidateRow {
  candidate: boolean
  reason?: string
  counterparty_key?: string
  counterparty_label?: string
  pattern?: unknown
  booking_count?: number
  max_amount_sek?: number | string | null
  last_booked?: string | null
}

/**
 * The proposed limit: the largest booking plus a tenth, rounded up to a
 * round number (100 kr steps up to 1 000 kr, 500 kr steps up to 10 000 kr,
 * then 1 000 kr steps). A price that creeps up a little still fits; a
 * different kind of purchase from the same counterparty does not.
 */
export function suggestedGrantLimit(maxAmountSek: number): number {
  const target = multiplyOre(maxAmountSek, 1.1)
  const step = target <= 1000 ? 100 : target <= 10000 ? 500 : 1000
  return Math.max(step, Math.ceil(roundOre(target / step)) * step)
}

/** "5 000 kr": whole kronor, Swedish grouping. */
export function formatKronor(amount: number): string {
  return `${new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 }).format(Math.round(amount))} kr`
}

// The rate and its % held together (no break between them on a phone).
const VAT_PHRASES: Record<string, string> = {
  standard_25: 'moms 25\u00a0%',
  reduced_12: 'moms 12\u00a0%',
  reduced_6: 'moms 6\u00a0%',
  // Plain words for an owner who keeps no books, not the legal term: who counts the VAT, and why.
  reverse_charge: 'momsen räknas här, köpt från utlandet',
  exempt: 'ingen moms',
  export: 'export utan moms',
}

/** "konto 6540, moms 25 %": the booking a grant permits, said plainly. */
export function describeGrantPattern(pattern: Pick<GrantPattern, 'account_number' | 'vat_treatment'>): string {
  const vat = pattern.vat_treatment ? (VAT_PHRASES[pattern.vat_treatment] ?? pattern.vat_treatment) : 'momsen som kategorin anger'
  return `konto ${pattern.account_number}, ${vat}`
}

/** The suggestion key per counterparty: create_grant:cp-<16 hex of its SHA-256>. */
export function grantSuggestionKey(counterpartyKey: string): string {
  return `create_grant:cp-${createHash('sha256').update(counterpartyKey, 'utf8').digest('hex').slice(0, 16)}`
}

/** "betalning till Telia" or "inbetalning från Byggfirman": what the rule books next, by the money's way. */
function nextPayment(direction: GrantPattern['direction'], label: string): string {
  return direction === 'in' ? `nästa inbetalning från ${label}` : `nästa betalning till ${label}`
}

export function grantProposal(candidate: GrantCandidate): SuggestionProposal {
  const limit = suggestedGrantLimit(candidate.maxAmountSek)
  const plain = describeGrantPattern(candidate.pattern)
  // "Mobiltelefon (konto 6212), moms 25 %": the account by its name first, its number for the one who knows it.
  const booking = candidate.accountName
    ? plain.replace(`konto ${candidate.pattern.account_number}`, `${candidate.accountName} (konto\u00a0${candidate.pattern.account_number})`)
    : plain
  const params: CreateGrantParams = {
    operation_type: 'categorize_transaction',
    counterparty_key: candidate.counterpartyKey,
    counterparty_label: candidate.counterpartyLabel,
    pattern: candidate.pattern,
    amount_limit_sek: limit,
    monthly_limit_sek: null,
    credential: { kind: 'any' },
    evidence: {
      booking_count: candidate.bookingCount,
      max_amount_sek: candidate.maxAmountSek,
      last_booked: candidate.lastBooked,
    },
    source: 'suggestion',
  }
  return {
    key: grantSuggestionKey(candidate.counterpartyKey),
    operationType: 'create_grant',
    params: params as unknown as Record<string, unknown>,
    title: stagedTitle('suggest_grant')`Ska ${candidate.counterpartyLabel} bokföras av sig själv från och med nu, upp till ${formatKronor(limit)}?`,
    reason:
      `Du har sagt ja till ${candidate.counterpartyLabel} bokfört likadant ${timesInWords(candidate.bookingCount)} (${booking}). ` +
      `Säger du ja bokför din AI ${nextPayment(candidate.pattern.direction, candidate.counterpartyLabel)} på samma sätt utan att fråga, upp till ${formatKronor(limit)}. ` +
      'Allt annat väntar på dig som i dag, och du kan stänga av det när du vill under Bokföringsregler.',
    rank: SUGGESTION_RANKS.grant,
    preview: {
      counterparty: candidate.counterpartyLabel,
      booking,
      account_number: candidate.pattern.account_number,
      vat_treatment: candidate.pattern.vat_treatment,
      line_accounts: candidate.pattern.line_accounts,
      amount_limit_sek: limit,
      booking_count: candidate.bookingCount,
      max_amount_sek: candidate.maxAmountSek,
      credential: 'Alla nycklar i företaget',
    },
  }
}

/** "konton 6211 och 6212": the accounts a supplier-invoice rule books the lines on, said plainly. */
function describeAccounts(accounts: string[]): string {
  if (accounts.length === 1) return `konto ${accounts[0]}`
  return `konton ${accounts.slice(0, -1).join(', ')} och ${accounts[accounts.length - 1]}`
}

/** "konto 6212, moms 25 %": what a supplier-invoice rule permits, said plainly. */
export function describeSupplierInvoiceGrantPattern(pattern: Pick<SupplierInvoiceGrantPattern, 'item_lines' | 'vat_treatment'>): string {
  const accounts = [...new Set(pattern.item_lines.map((l) => l.split(':')[0]))]
  return `${describeAccounts(accounts)}, ${VAT_PHRASES[pattern.vat_treatment] ?? pattern.vat_treatment}`
}

/** The suggestion key per supplier: create_grant:supplier-<its id>. */
export function supplierGrantSuggestionKey(supplierId: string): string {
  return `create_grant:supplier-${supplierId.toLowerCase()}`
}

export function supplierInvoiceGrantProposal(candidate: SupplierInvoiceGrantCandidate): SuggestionProposal {
  const limit = suggestedGrantLimit(candidate.maxAmountSek)
  const booking = describeSupplierInvoiceGrantPattern(candidate.pattern)
  const params: CreateGrantParams = {
    operation_type: 'create_supplier_invoice_from_inbox',
    supplier_id: candidate.supplierId,
    counterparty_label: candidate.supplierLabel,
    pattern: candidate.pattern,
    amount_limit_sek: limit,
    monthly_limit_sek: null,
    credential: { kind: 'any' },
    evidence: {
      booking_count: candidate.bookingCount,
      max_amount_sek: candidate.maxAmountSek,
      last_booked: candidate.lastBooked,
    },
    source: 'suggestion',
  }
  return {
    key: supplierGrantSuggestionKey(candidate.supplierId),
    operationType: 'create_grant',
    params: params as unknown as Record<string, unknown>,
    title: stagedTitle('suggest_grant')`Ska ${candidate.supplierLabel} bokföras av sig själv från och med nu, upp till ${formatKronor(limit)}?`,
    reason:
      `Du har sagt ja till fakturor från ${candidate.supplierLabel} bokförda likadant ${timesInWords(candidate.bookingCount)} (${booking}). ` +
      `Säger du ja bokför din AI nästa faktura från ${candidate.supplierLabel} på samma sätt utan att fråga, upp till ${formatKronor(limit)} med moms. ` +
      'Allt annat väntar på dig som i dag, och du kan stänga av det när du vill under Bokföringsregler.',
    rank: SUGGESTION_RANKS.grant,
    preview: {
      supplier: candidate.supplierLabel,
      supplier_id: candidate.supplierId,
      booking,
      item_lines: candidate.pattern.item_lines,
      vat_treatment: candidate.pattern.vat_treatment,
      reverse_charge_kind: candidate.pattern.reverse_charge_kind,
      line_accounts: candidate.pattern.line_accounts,
      amount_limit_sek: limit,
      booking_count: candidate.bookingCount,
      max_amount_sek: candidate.maxAmountSek,
      credential: 'Alla nycklar i företaget',
    },
  }
}

/** The candidate for the supplier of the invoice just registered, or null. */
export async function readSupplierGrantCandidate(ctx: DetectorContext, supplierId: string): Promise<SupplierInvoiceGrantCandidate | null> {
  const { data, error } = await ctx.supabase.rpc('company_supplier_grant_candidate', {
    p_company_id: ctx.companyId,
    p_supplier_id: supplierId,
    p_min_count: GRANT_SUGGESTION_MIN_BOOKINGS,
  })
  if (error) {
    // Before migration 20261018100300 there is nothing to read: no suggestion, nothing to log.
    if (!(error.code && NOT_IN_DATABASE_CODES.has(error.code))) {
      ctx.log.warn('supplier grant candidate could not be read; no grant suggestion', { companyId: ctx.companyId, code: error.code, error: error.message })
    }
    return null
  }
  const row = (data ?? null) as SupplierCandidateRow | null
  if (!row?.candidate || !row.supplier_id) return null
  const pattern = SupplierInvoiceGrantPatternSchema.safeParse(row.pattern)
  const maxAmount = Number(row.max_amount_sek)
  if (!pattern.success || !Number.isFinite(maxAmount) || maxAmount <= 0) return null
  return {
    supplierId: row.supplier_id,
    supplierLabel: (row.counterparty_label ?? '').trim().slice(0, 120) || 'Leverantören',
    pattern: pattern.data,
    bookingCount: Number(row.booking_count ?? 0),
    maxAmountSek: maxAmount,
    lastBooked: row.last_booked ?? null,
  }
}

/** The account's name in the company's chart; null when it has none or the read fails (the number alone is said then). */
async function accountName(ctx: DetectorContext, accountNumber: string | null | undefined): Promise<string | null> {
  if (!accountNumber) return null
  const { data, error } = await ctx.supabase
    .from('chart_of_accounts')
    .select('account_name')
    .eq('company_id', ctx.companyId)
    .eq('account_number', accountNumber)
    .maybeSingle()
  if (error) {
    ctx.log.warn('account name unavailable for a grant suggestion', { companyId: ctx.companyId, code: error.code })
    return null
  }
  return (data?.account_name as string | null | undefined)?.trim() || null
}

/**
 * Money in booked as a sale: a customer paying. bokföring.ai: never a rule.
 * A customer's payment is matched to the invoice it pays, and a rule would
 * book the next one as a new sale with its VAT beside that invoice.
 */
const SALE_CATEGORIES: ReadonlySet<string> = new Set(['income_services', 'income_products'])
export function isCustomerPayment(pattern: Pick<GrantPattern, 'direction' | 'category'>): boolean {
  return pattern.direction === 'in' && SALE_CATEGORIES.has(pattern.category)
}

/**
 * bokföring.ai: one rule question at a time. While the person has one open
 * (on Att godkänna), the next bank line's question waits for that
 * counterparty's next booking, so an AI that books a year at once leaves one
 * question, not a list of them. A failed read asks as before. The question
 * right after the person's own approval (lib/grants/offer.ts) is asked
 * whatever stands open: it is about what they just did.
 */
export async function ruleQuestionOpen(ctx: DetectorContext): Promise<boolean> {
  const { count, error } = await ctx.supabase
    .from('pending_operations')
    .select('id', { count: 'exact', head: true })
    .eq('company_id', ctx.companyId)
    .eq('operation_type', 'create_grant')
    .eq('status', 'pending')
  if (error) {
    ctx.log.warn('open rule questions unavailable; the grant suggestion is asked as before', { companyId: ctx.companyId, code: error.code })
    return false
  }
  return (count ?? 0) > 0
}

/** The candidate for the bank line just booked, or null (no evidence, unreadable, or the database lacks the function). */
export async function readGrantCandidate(ctx: DetectorContext, transactionId: string): Promise<GrantCandidate | null> {
  const { data, error } = await ctx.supabase.rpc('company_grant_candidate', {
    p_company_id: ctx.companyId,
    p_transaction_id: transactionId,
    p_min_count: GRANT_SUGGESTION_MIN_BOOKINGS,
  })
  if (error) {
    ctx.log.warn('grant candidate could not be read; no grant suggestion', { companyId: ctx.companyId, code: error.code, error: error.message })
    return null
  }
  const row = (data ?? null) as CandidateRow | null
  if (!row?.candidate || !row.counterparty_key) return null
  const pattern = GrantPatternSchema.safeParse(row.pattern)
  const maxAmount = Number(row.max_amount_sek)
  if (!pattern.success || !Number.isFinite(maxAmount) || maxAmount <= 0) return null
  if (isCustomerPayment(pattern.data)) return null
  return {
    accountName: await accountName(ctx, pattern.data.account_number),
    counterpartyKey: row.counterparty_key,
    // The name a person knows ("Clas Ohlson"), never the bank's raw text ("Kortköp 241220 CLAS OHLSON 112 ...").
    counterpartyLabel: sellerLabelOf(readableBankName(row.counterparty_label ?? row.counterparty_key)).slice(0, 120) || row.counterparty_key,
    pattern: pattern.data,
    bookingCount: Number(row.booking_count ?? 0),
    maxAmountSek: maxAmount,
    lastBooked: row.last_booked ?? null,
  }
}

export const grantCandidateDetector: Detector<Subject> = {
  id: 'grant-candidate',
  trigger: { kind: 'event', eventTypes: ['transaction.categorized', 'supplier_invoice.registered'] },
  enabled: grantSuggestionsEnabled,
  subjects: async (ctx, event) => {
    if (event?.type === 'supplier_invoice.registered') {
      const invoice = event.payload.supplierInvoice
      // A credit note is never evidence for a rule.
      if (!invoice || invoice.is_credit_note === true) return []
      const supplierId = invoice.supplier_id
      if (typeof supplierId !== 'string' || !supplierId) return []
      const supplierCandidate = await readSupplierGrantCandidate(ctx, supplierId)
      return supplierCandidate ? [{ supplierCandidate }] : []
    }
    if (event?.type !== 'transaction.categorized') return []
    const transactionId = event.payload.transaction?.id
    if (typeof transactionId !== 'string' || !transactionId) return []
    const candidate = await readGrantCandidate(ctx, transactionId)
    return candidate ? [{ candidate }] : []
  },
  // The evidence was read in one statement with the subject; what is left to
  // hold is that it is enough to stand behind a limit, and that no other
  // rule question stands open (ruleQuestionOpen).
  condition: async (ctx, subject) => {
    const evidence = 'candidate' in subject ? subject.candidate : subject.supplierCandidate
    if (!(evidence.bookingCount >= GRANT_SUGGESTION_MIN_BOOKINGS && evidence.maxAmountSek > 0)) return false
    return !(await ruleQuestionOpen(ctx))
  },
  propose: (subject) => ('candidate' in subject ? grantProposal(subject.candidate) : supplierInvoiceGrantProposal(subject.supplierCandidate)),
}

import type { AccountCandidate } from './select-account'
import type { ReverseChargeKind } from '@/lib/bookkeeping/vat-entries'
import { underlagKeyFor } from '@/lib/transactions/underlag-key'
import { BOOKING_TEMPLATES, type BookingTemplate } from '@/lib/bookkeeping/booking-templates'
import type { Transaction, TransactionCategory, VatTreatment } from '@/types'

/**
 * The stored shape of the assistant's read and the pure helpers on it.
 * Client-safe: no database, no model. The server half is ./read.ts.
 */
export interface AssistantRead {
  transaction_id: string
  underlag_key: string | null
  has_underlag: boolean
  account: string | null
  category: TransactionCategory | null
  vat_treatment: VatTreatment | null
  reverse_charge: boolean
  /**
   * Which reverse-charge purchase the read says it is (the basis box, ruta
   * 21 or 22). Null on any other treatment, on a reverse charge taken from
   * a candidate's history, and on reads stored before it was kept: those
   * book as an EU service, the engine's default.
   */
  reverse_charge_kind?: ReverseChargeKind | null
  confidence: number
  model_confidence: string | null
  agreement: number | null
  from_candidate: boolean
  reasoning: string
  candidates: AccountCandidate[]
  model: string | null
  /** Which prompt produced the read (select-account's promptSha256); null on reads stored before it was kept. */
  prompt_sha256?: string | null
  updated_at?: string
}

/** A read is fresh while the transaction still has the document it was read with. */
export function readIsFresh(read: Pick<AssistantRead, 'underlag_key'>, tx: Pick<Transaction, 'document_id'>): boolean {
  return (read.underlag_key ?? null) === underlagKeyFor(tx)
}

/**
 * bokföring.ai: when the assistant's closed list of choices last changed
 * (select-account.ts BUSINESS_CATEGORIES, CATEGORY_LABEL_SV and
 * CATEGORY_SPLITS). A read stored before it was chosen from a list that may
 * have lacked the option that fits the row (a landlord's rent read as office
 * supplies before the premises had theirs), and it stood for as long as the
 * row kept its document. Move it forward with each change to that list, to
 * the time the change is committed: never ahead of it. A time still to come
 * when the code runs makes every read made before it outdated, the new ones
 * too, so the sweep would read the same rows again on every run until then
 * (read.test.ts holds it to the past).
 */
export const ASSISTANT_CHOICES_CHANGED_AT = '2026-12-25T12:45:00Z'
const CHOICES_CHANGED_MS = Date.parse(ASSISTANT_CHOICES_CHANGED_AT)

/**
 * bokföring.ai: whether a read was chosen from the list of choices as it is
 * now. One that was not still stands for its row (its proposal, and what it
 * contests) until a new read takes its place: the ten-minute sweep reads it
 * again once the day's newer rows are read (plan-reads.ts), and so does the
 * list's read-ahead and an open that asks for a read. A read without its time
 * (just made, not stored yet) is current.
 */
export function readIsCurrent(read: { updated_at?: string | null }): boolean {
  const madeAt = read.updated_at ? Date.parse(read.updated_at) : Number.NaN
  return Number.isNaN(madeAt) || madeAt >= CHOICES_CHANGED_MS
}

/**
 * bokföring.ai: the catalog template behind a category pick that deducts
 * only part of its moms (input_vat_share: half on a personbil's leasing or
 * hire, select-account.ts), when the read books that template's own moms.
 * Such a pick books through the template, which keeps the rest in the cost:
 * booked on the account at the rate it deducted all of it. Undefined for a
 * pick of the company's own history, a purchase abroad or with reverse
 * charge (another treatment than the template's), and any other account.
 */
export function partMomsTemplateOfRead(
  read: Pick<AssistantRead, 'account' | 'vat_treatment' | 'from_candidate'>,
): BookingTemplate | undefined {
  if (read.from_candidate || !read.account || read.vat_treatment == null) return undefined
  return BOOKING_TEMPLATES.find(
    (t) =>
      t.direction === 'expense' &&
      t.debit_account === read.account &&
      t.input_vat_share !== undefined &&
      t.input_vat_share < 1 &&
      t.vat_treatment === read.vat_treatment,
  )
}

/** The first sentence of the model's reasoning; the rest waits behind "Mer". */
export function firstSentence(text: string): string {
  const m = text.trim().match(/^.*?[.!?](?=\s|$)/)
  return m ? m[0] : text.trim()
}

/**
 * Whether the read picked a candidate whose moms is unknown (vatUnknown) and
 * read nothing in its place (no reverse charge, no purchase abroad): its null
 * treatment is no reading of none. Such a pick books through a review with
 * the underlag's moms (withUnknownVat), never as exempt.
 */
export function readLeavesMomsUnknown(
  read: Pick<AssistantRead, 'account' | 'from_candidate' | 'vat_treatment' | 'candidates'>,
): boolean {
  if (!read.account || !read.from_candidate || read.vat_treatment != null) return false
  return read.candidates.find((c) => c.account === read.account)?.vatUnknown === true
}

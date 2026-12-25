import type { AccountCandidate } from './select-account'
import type { ReverseChargeKind } from '@/lib/bookkeeping/vat-entries'
import { underlagKeyFor } from '@/lib/transactions/underlag-key'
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

/**
 * bokföring.ai: when the assistant's closed list of choices last changed
 * (select-account.ts BUSINESS_CATEGORIES, CATEGORY_LABEL_SV and
 * CATEGORY_SPLITS). A read stored before it was chosen from a list that may
 * have lacked the option that fits the row (a landlord's rent read as office
 * supplies before the premises had theirs), and it stood for as long as the
 * row kept its document. Move it forward with each change to that list: a
 * row still unbooked is then read again, by the ten-minute sweep or when it
 * is opened.
 */
export const ASSISTANT_CHOICES_CHANGED_AT = '2026-12-25T12:20:00Z'
const CHOICES_CHANGED_MS = Date.parse(ASSISTANT_CHOICES_CHANGED_AT)

/**
 * A read is fresh while the transaction still has the document it was read
 * with, and (bokföring.ai) it was made from today's list of choices. A read
 * without its time (just made, not stored yet) is taken as made now.
 */
export function readIsFresh(
  read: Pick<AssistantRead, 'underlag_key'> & { updated_at?: string | null },
  tx: Pick<Transaction, 'document_id'>,
): boolean {
  if ((read.underlag_key ?? null) !== underlagKeyFor(tx)) return false
  const madeAt = read.updated_at ? Date.parse(read.updated_at) : Number.NaN
  return Number.isNaN(madeAt) || madeAt >= CHOICES_CHANGED_MS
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

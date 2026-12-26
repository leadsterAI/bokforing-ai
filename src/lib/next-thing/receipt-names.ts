/**
 * Who a booked purchase that misses its receipt is about, as Hem names it:
 * the seller, never the verifikat's own wording ("Leverantörsfaktura 7802,
 * Kontorsgrossisten Väst AB (ankomstnr 11)" is Kontorsgrossisten Väst AB,
 * "Fastighets AB Kvarnen: · Lokalhyra december 2026" is Fastighets AB
 * Kvarnen). Null for what has no receipt to find: a dividend, the tax
 * account, a salary, a loan, a transfer between the company's own accounts,
 * an imported verifikat. That is read the way the receipt hunt reads it
 * (nextStepKind, or the kind verifikatNextStepKinds read on the verifikat's
 * lines), so Hem and the AI's list agree.
 */
import { nextStepKind, type NextStepKind } from '@/lib/receipt-hunt/agent-worklist'
import { readableBankName } from '@/lib/bookkeeping/readable-bank-name'

/** The kinds with a receipt somewhere to fetch: behind a login, in Kivra, on paper, in the mail. */
const RECEIPT_ERRANDS: ReadonlySet<NextStepKind> = new Set(['portal', 'kivra', 'paper', 'mail'])

/**
 * A supplier invoice's own verifikat text and its payment's, under either
 * method: "(Utbetalning|Kontantbetalning) Leverantörsfaktura|Självfaktura
 * <nr>, <leverantör> (ankomstnr <n>)".
 */
const SUPPLIER_TEXT = /^(?:(?:utbetalning|kontantbetalning)\s+)?(?:leverantörsfaktura|självfaktura)\b[^,]*,\s*(.+?)(?:\s*\(ankomstnr\s+\d+\))?$/iu

/** A bank row's verifikat text: who was paid, then " · " and what it was. */
const WHO_THEN_WHAT = /^(.+?):?\s+·\s/u

/**
 * `kind`: the errand read on the verifikat's lines (verifikatNextStepKinds).
 * Both must say a receipt is to be found: the lines catch a transfer or a
 * share issue whatever it is called, the words a loan payment or a salary
 * whose interest or cost line looks like a purchase.
 */
export function missingReceiptWho(description: string | null | undefined, sourceType?: string | null, kind?: NextStepKind): string | null {
  const text = description?.trim()
  if (!text) return null
  if (!RECEIPT_ERRANDS.has(nextStepKind(text, [], undefined, sourceType))) return null
  if (kind && !RECEIPT_ERRANDS.has(kind)) return null
  const who = SUPPLIER_TEXT.exec(text)?.[1] ?? WHO_THEN_WHAT.exec(text)?.[1] ?? text.replace(/:\s*$/u, '')
  const name = readableBankName(who.trim()).trim()
  // A name has letters: ":" or "123456" names nobody.
  return /\p{L}/u.test(name) ? name : null
}

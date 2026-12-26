/**
 * Who a booked purchase that misses its receipt is about, as Hem names it:
 * the seller, never the verifikat's own wording ("Leverantörsfaktura 7802,
 * Kontorsgrossisten Väst AB (ankomstnr 11)" is Kontorsgrossisten Väst AB,
 * "Fastighets AB Kvarnen: · Lokalhyra december 2026" is Fastighets AB
 * Kvarnen). Null for what has no receipt to find: a dividend, the tax
 * account, a salary, a loan, an imported verifikat. That is read the way the
 * receipt hunt reads it (nextStepKind), so Hem and the AI's list agree.
 */
import { nextStepKind, type NextStepKind } from '@/lib/receipt-hunt/agent-worklist'
import { readableBankName } from '@/lib/bookkeeping/readable-bank-name'

/** The kinds with a receipt somewhere to fetch: behind a login, in Kivra, on paper, in the mail. */
const RECEIPT_ERRANDS: ReadonlySet<NextStepKind> = new Set(['portal', 'kivra', 'paper', 'mail'])

/** A supplier invoice's own verifikat text and its payment's: "(Utbetalning) Leverantörsfaktura <nr>, <leverantör> (ankomstnr <n>)". */
const SUPPLIER_TEXT = /^(?:utbetalning\s+)?leverantörsfaktura\b[^,]*,\s*(.+?)(?:\s*\(ankomstnr\s+\d+\))?$/iu

/** A bank row's verifikat text: who was paid, then " · " and what it was. */
const WHO_THEN_WHAT = /^(.+?):?\s+·\s/u

export function missingReceiptWho(description: string | null | undefined, sourceType?: string | null): string | null {
  const text = description?.trim()
  if (!text) return null
  if (!RECEIPT_ERRANDS.has(nextStepKind(text, [], undefined, sourceType))) return null
  const who = SUPPLIER_TEXT.exec(text)?.[1] ?? WHO_THEN_WHAT.exec(text)?.[1] ?? text.replace(/:\s*$/u, '')
  return readableBankName(who.trim()).trim() || null
}

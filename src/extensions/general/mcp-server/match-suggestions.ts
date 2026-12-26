import { isOwedInvoiceStatus } from '@/lib/bookkeeping/matchable-statuses'
import type { SupabaseClient } from '@supabase/supabase-js'
import { formatVoucher } from '@/lib/bookkeeping/voucher-series-resolver'
import { dbError } from '@/lib/errors/db-error'

/**
 * Accounted's own match suggestion on an unbooked bank row (crm#1510).
 *
 * The invoice matchers write a pointer (potential_supplier_invoice_id,
 * potential_invoice_id) and the bank matcher another
 * (potential_journal_entry_id); Att göra shows them to a person as the
 * match to approve. gnubok_list_uncategorized_transactions read none of
 * them, so an agent saw the row without its suggestion, called the supplier
 * invoice it paid overdue and staged its own booking beside Accounted's.
 *
 * A pointer is a suggestion only while its target is still open: an invoice
 * paid or credited since (the pointer is cleared on settlement, but not on
 * every path) or a verifikat that is no longer posted is left out.
 *
 * An invoice suggestion names whose invoice it is, as the match dialog does
 * beside the bank row's own text. A match on the amount and the credit period
 * alone can point at another party's invoice of the same amount, and an agent
 * that saw only the number and the amount could not tell.
 */

export interface SuggestionPointerRow {
  id: string
  potential_supplier_invoice_id?: string | null
  potential_invoice_id?: string | null
  potential_journal_entry_id?: string | null
  potential_match_confidence?: number | string | null
}

export type SuggestedMatch =
  | { kind: 'supplier_invoice'; supplier_invoice_id: string; invoice_number: string | null; supplier_name: string | null; remaining_amount: number | null }
  | { kind: 'customer_invoice'; invoice_id: string; invoice_number: string | null; customer_name: string | null; remaining_amount: number | null }
  | { kind: 'journal_entry'; journal_entry_id: string; voucher: string | null; confidence: number | null }

// The statuses the match routes accept (match-supplier-invoice and
// match-invoice): anything else is settled, credited or not yet sent.
const OPEN_SUPPLIER_STATUSES = new Set(['registered', 'approved', 'partially_paid', 'overdue'])

/** The SELECT columns the pointers live in, to add to a transactions read. */
export const SUGGESTION_POINTER_COLUMNS =
  'potential_supplier_invoice_id, potential_invoice_id, potential_journal_entry_id, potential_match_confidence'

const amountOrNull = (v: unknown): number | null => (v === null || v === undefined || v === '' ? null : Number(v))

type PartyRead = { name: string | null } | Array<{ name: string | null }> | null | undefined
/** The embedded party's name, whichever shape PostgREST gives the to-one relation. */
const partyName = (party: PartyRead): string | null => (Array.isArray(party) ? party[0]?.name : party?.name) ?? null

/**
 * One read per pointer kind for the whole page, only for the kinds a row on
 * the page carries. A supplier invoice wins over a customer invoice, and an
 * invoice over a verifikat, as on the Att göra card. Throws on a failed read:
 * a silently missing suggestion is the bug this exists to fix.
 */
export async function loadSuggestedMatches(
  supabase: SupabaseClient,
  companyId: string,
  rows: readonly SuggestionPointerRow[],
): Promise<Map<string, SuggestedMatch>> {
  const out = new Map<string, SuggestedMatch>()
  const ids = (key: 'potential_supplier_invoice_id' | 'potential_invoice_id' | 'potential_journal_entry_id') => [
    ...new Set(rows.map((r) => r[key]).filter((v): v is string => typeof v === 'string' && v.length > 0)),
  ]
  const supplierIds = ids('potential_supplier_invoice_id')
  const invoiceIds = ids('potential_invoice_id')
  const entryIds = ids('potential_journal_entry_id')

  const suppliers = new Map<string, { supplier_invoice_number: string | null; remaining_amount: unknown; party?: PartyRead }>()
  if (supplierIds.length > 0) {
    const { data, error } = await supabase
      .from('supplier_invoices')
      .select('id, supplier_invoice_number, remaining_amount, status, party:suppliers(name)')
      .eq('company_id', companyId)
      .in('id', supplierIds)
    if (error) throw dbError(error)
    for (const s of (data ?? []) as Array<{ id: string; supplier_invoice_number: string | null; remaining_amount: unknown; status: string; party?: PartyRead }>) {
      if (OPEN_SUPPLIER_STATUSES.has(s.status)) suppliers.set(s.id, s)
    }
  }

  const invoices = new Map<string, { invoice_number: string | null; remaining_amount: unknown; party?: PartyRead }>()
  if (invoiceIds.length > 0) {
    const { data, error } = await supabase
      .from('invoices')
      .select('id, invoice_number, remaining_amount, status, party:customers(name)')
      .eq('company_id', companyId)
      .in('id', invoiceIds)
    if (error) throw dbError(error)
    for (const i of (data ?? []) as Array<{ id: string; invoice_number: string | null; remaining_amount: unknown; status: string; party?: PartyRead }>) {
      if (isOwedInvoiceStatus(i.status)) invoices.set(i.id, i)
    }
  }

  const entries = new Map<string, { voucher_series: string | null; voucher_number: number | null }>()
  if (entryIds.length > 0) {
    const { data, error } = await supabase
      .from('journal_entries')
      .select('id, voucher_series, voucher_number, status')
      .eq('company_id', companyId)
      .in('id', entryIds)
    if (error) throw dbError(error)
    for (const e of (data ?? []) as Array<{ id: string; voucher_series: string | null; voucher_number: number | null; status: string }>) {
      if (e.status === 'posted') entries.set(e.id, e)
    }
  }

  for (const row of rows) {
    const si = row.potential_supplier_invoice_id ? suppliers.get(row.potential_supplier_invoice_id) : undefined
    if (si && row.potential_supplier_invoice_id) {
      out.set(row.id, {
        kind: 'supplier_invoice',
        supplier_invoice_id: row.potential_supplier_invoice_id,
        invoice_number: si.supplier_invoice_number ?? null,
        supplier_name: partyName(si.party),
        remaining_amount: amountOrNull(si.remaining_amount),
      })
      continue
    }
    const inv = row.potential_invoice_id ? invoices.get(row.potential_invoice_id) : undefined
    if (inv && row.potential_invoice_id) {
      out.set(row.id, {
        kind: 'customer_invoice',
        invoice_id: row.potential_invoice_id,
        invoice_number: inv.invoice_number ?? null,
        customer_name: partyName(inv.party),
        remaining_amount: amountOrNull(inv.remaining_amount),
      })
      continue
    }
    const je = row.potential_journal_entry_id ? entries.get(row.potential_journal_entry_id) : undefined
    if (je && row.potential_journal_entry_id) {
      out.set(row.id, {
        kind: 'journal_entry',
        journal_entry_id: row.potential_journal_entry_id,
        voucher: je.voucher_number ? formatVoucher(je) : null,
        confidence: amountOrNull(row.potential_match_confidence),
      })
    }
  }
  return out
}

/**
 * bokföring.ai: the match Bokföring.ai already suggests for a row, as the
 * first proposal in gnubok_suggest_categories (it carried none, and called
 * a customer's exact payment of an open invoice a row with no signal). Never
 * a booking of its own: the tool and the arguments that settle it.
 */
export function readyMatchProposal(transactionId: string, match: SuggestedMatch): Record<string, unknown> {
  if (match.kind === 'customer_invoice') {
    const what = `faktura ${match.invoice_number ?? ''}`.trim()
    return {
      id: 'match_customer_invoice',
      source: 'suggested_match',
      label: `Betalning av ${what}${match.customer_name ? ` från ${match.customer_name}` : ''}`,
      why: `Raden betalar kundfakturan ${match.invoice_number ?? ''}${match.customer_name ? ` (${match.customer_name})` : ''}: Bokföring.ai:s eget förslag, samma som Att göra visar. Matcha den med gnubok_match_transaction_to_invoice. Bokför den aldrig som ny försäljning: fakturan är redan bokförd.`.replace(/\s+/g, ' '),
      match_args: { transaction_id: transactionId, invoice_id: match.invoice_id },
      books_without_review: false,
    }
  }
  if (match.kind === 'supplier_invoice') {
    return {
      id: 'match_supplier_invoice',
      source: 'suggested_match',
      label: `Betalning av leverantörsfakturan ${match.invoice_number ?? ''}${match.supplier_name ? ` till ${match.supplier_name}` : ''}`.replace(/\s+/g, ' '),
      why: 'Raden betalar en leverantörsfaktura som redan är bokförd: Bokföring.ai:s eget förslag. Betalar den fakturan exakt: gnubok_match_ready_supplier_payments (genom gnubok_stage_tool), annars gnubok_match_batch_allocate. Bokför den aldrig som en ny kostnad.',
      match_args: { transaction_id: transactionId, supplier_invoice_id: match.supplier_invoice_id },
      books_without_review: false,
    }
  }
  return {
    id: 'link_journal_entry',
    source: 'suggested_match',
    label: `Redan bokförd${match.voucher ? ` i verifikat ${match.voucher}` : ''}`,
    why: `Händelsen ser ut att redan vara bokförd${match.voucher ? ` i verifikat ${match.voucher}` : ''}: koppla raden till den med gnubok_link_transaction_to_journal_entry (genom gnubok_stage_tool) i stället för att bokföra den igen.`,
    link_args: { transaction_id: transactionId, journal_entry_id: match.journal_entry_id },
    books_without_review: false,
  }
}

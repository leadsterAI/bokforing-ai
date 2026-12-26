/**
 * The booked verifikat whose receipt has come and waits in a proposal (your
 * AI matched the file to the bank row: lib/receipt-hunt/receipt-waits.ts).
 * Kvitton counts them under Väntar på ditt ja, not as missing, and Hem says
 * the same: its receipts step, its names and the bar's count leave them out.
 * The yes itself is Hem's approve step. Read-only; a failed read leaves
 * nothing out (the step says missing rather than hide one).
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { readReceiptWaits } from '@/lib/receipt-hunt/receipt-waits'

export async function readReceiptsWaitingEntries(supabase: SupabaseClient, companyId: string): Promise<ReadonlySet<string>> {
  const waits = await readReceiptWaits(supabase, companyId).catch(() => null) // safe: nothing is left out of the missing count
  if (!waits || waits.size === 0) return new Set()
  const { data, error } = await supabase
    .from('transactions')
    .select('id, journal_entry_id')
    .eq('company_id', companyId)
    .in('id', [...waits.keys()].slice(0, 1000))
  if (error) return new Set()
  const entries = new Set<string>()
  for (const row of (data ?? []) as { id: string; journal_entry_id: string | null }[]) if (row.journal_entry_id) entries.add(row.journal_entry_id)
  return entries
}

/**
 * A reading that arrives after the upload (the provider retry, the own-text
 * re-read), written onto its inbox item only while the item is as it was
 * selected: still received, never booked or registered, and untouched since
 * (updated_at), so a person's edit meanwhile wins and the reading is dropped.
 * Only a positive supplier match is written: a supplier picked by hand stays.
 */
import type { SupabaseClient } from '@supabase/supabase-js'

export interface LateReadingRow {
  id: string
  company_id: string
  updated_at: string
  matched_supplier_id: string | null
}

/** True when the reading was written; false when the item changed meanwhile, or the write failed (its error then). */
export async function writeLateReading(
  supabase: SupabaseClient,
  row: LateReadingRow,
  extracted: Record<string, unknown>,
  matchedSupplierId: string | null,
): Promise<{ written: boolean; error: string | null }> {
  const { data, error } = await supabase
    .from('invoice_inbox_items')
    .update({
      extracted_data: extracted,
      matched_supplier_id: matchedSupplierId ?? row.matched_supplier_id,
    })
    .eq('id', row.id)
    .eq('company_id', row.company_id)
    .eq('status', 'received')
    .eq('updated_at', row.updated_at)
    .is('created_supplier_invoice_id', null)
    .is('created_journal_entry_id', null)
    .select('id')
  return { written: !error && Array.isArray(data) && data.length > 0, error: error?.message ?? null }
}

import type { SupabaseClient } from '@supabase/supabase-js'
import { previousSystemEntries } from '@/lib/bookkeeping/imported-entries'

/**
 * bokföring.ai: what the AI is told about rows no source has a proposal for, in
 * a company whose books were moved in from another program. The old program
 * booked its counterparties in verifikat that have no bank row here, and none
 * of the suggestion's sources reads those: a customer that paid in a month the
 * bank file and the old books do not share came back with no signal, and the
 * AI asked the owner what a payment was that the old books had booked a dozen
 * times. It looks there first, and asks only when they say nothing.
 */
export const MOVED_IN_NO_SIGNAL_NOTE =
  'These books were moved in from another program, whose verifikat have no bank rows here, so no source above reads them. For each row in no_signal_transaction_ids, look for its counterparty there first: gnubok_query_journal with text set to the name\'s most telling word (not AB) and source_type "import". When the old program booked it the same way more than once (the same account against the bank, the same VAT), book the row that way. Ask the person only when nothing is found or the bookings differ.'

/** Whether the company holds books moved in from another program (an SIE import or a migration, not a mailed file). A failed read answers no: the note is only a pointer. */
export async function hasMovedInBooks(supabase: SupabaseClient, companyId: string): Promise<boolean> {
  const { count, error } = await previousSystemEntries(supabase, 'id', { count: 'exact', head: true }).eq('company_id', companyId)
  return !error && (count ?? 0) > 0
}

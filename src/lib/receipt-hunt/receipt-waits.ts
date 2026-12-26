/**
 * Bank rows whose receipt has come and waits in a proposal: your AI matched a
 * file to the row (attach_document_to_transaction) or books the row with it
 * (categorize_transaction with a document_id). Kvitton lists such a row under
 * Saknar kvitto with the proposal to say yes to, so nobody uploads the same
 * receipt again beside it. Read-only.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { isUuid } from '@/lib/invariants/uuid'

/** The kinds of proposal that bring a receipt to a bank row. */
export const RECEIPT_BRINGING_TYPES: readonly string[] = ['attach_document_to_transaction', 'categorize_transaction']

/** The bank row and the receipt a waiting proposal brings to it, or null when it brings none. */
export function receiptBroughtTo(op: { operation_type: string; params: unknown }): { transactionId: string; documentId: string } | null {
  if (!RECEIPT_BRINGING_TYPES.includes(op.operation_type)) return null
  const params = op.params != null && typeof op.params === 'object' ? (op.params as Record<string, unknown>) : {}
  return isUuid(params.transaction_id) && isUuid(params.document_id) ? { transactionId: params.transaction_id, documentId: params.document_id } : null
}

/** A waiting receipt: the proposal that brings it and the file. */
export interface ReceiptWait {
  operationId: string
  documentId: string
}

/** For each bank row, the oldest waiting proposal that brings its receipt, from proposals read oldest first. */
export function receiptWaitsByRow(ops: ReadonlyArray<{ id: string; operation_type: string; params: unknown }>): Map<string, ReceiptWait> {
  const byRow = new Map<string, ReceiptWait>()
  for (const op of ops) {
    const brought = receiptBroughtTo(op)
    if (brought && !byRow.has(brought.transactionId)) byRow.set(brought.transactionId, { operationId: op.id, documentId: brought.documentId })
  }
  return byRow
}

/**
 * The company's waiting proposals that bring a receipt to a bank row, by row:
 * the oldest 1000 of these kinds (one page), as the by-row read of Bankrader
 * takes them; a row behind them reads as missing its receipt until they are
 * decided.
 */
export async function readReceiptWaits(supabase: SupabaseClient, companyId: string): Promise<Map<string, ReceiptWait>> {
  const { data, error } = await supabase
    .from('pending_operations')
    .select('id, operation_type, params')
    .eq('company_id', companyId)
    .eq('status', 'pending')
    .in('operation_type', [...RECEIPT_BRINGING_TYPES])
    .order('created_at', { ascending: true })
    .limit(1000)
  if (error) throw new Error(error.message)
  return receiptWaitsByRow((data ?? []) as Array<{ id: string; operation_type: string; params: unknown }>)
}

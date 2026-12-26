/**
 * A bank row's proposal whose receipt has not come (our own design, item 1:
 * a row that needs a real look says why). Att godkänna reads the receipt
 * page's own answer, the purchases without underlag
 * (lib/receipt-hunt/purchases-without-underlag.ts, GET
 * /api/extensions/ext/invoice-inbox/purchases), so the row says it where
 * Kvitton lists it; a proposal that brings its receipt along (the AI staged
 * it with document_id) is not missing one. Pure and client-safe.
 */
import type { PendingOperation } from '@/types'

type Data = Record<string, unknown>
const record = (value: unknown): Data => (value && typeof value === 'object' ? (value as Data) : {})
const id = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null)

/** Whether the proposal books a bank row that Kvitton lists as missing its receipt. */
export function receiptMissingOnRow(
  op: Pick<PendingOperation, 'operation_type' | 'params' | 'preview_data'>,
  rowsWithoutReceipt: ReadonlySet<string> | null,
): boolean {
  if (!rowsWithoutReceipt || op.operation_type !== 'categorize_transaction') return false
  const params = record(op.params)
  const transactionId = id(params.transaction_id)
  if (!transactionId || !rowsWithoutReceipt.has(transactionId)) return false
  const data = record(op.preview_data)
  const staged = id(params.document_id) ?? id(record(data.underlag).document_id) ?? id(data.attach_document)
  return staged === null
}

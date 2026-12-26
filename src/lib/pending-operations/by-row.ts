/**
 * The proposals that book a bank row, as Bankrader names them: a row your AI
 * has already proposed opens that proposal on Att godkänna instead of being
 * booked by hand beside it. The rows are the ones approving would take off the
 * list (claimed-rows.ts), so this says what Att bokföra's list says. Pure and
 * client-safe.
 */
import { CLAIMING_TYPES, ROW_SETTLING_TYPES, settledTransactionIds } from './claimed-rows'

/** The kinds whose approval books or settles bank rows. */
export const ROW_BOOKING_PROPOSAL_TYPES: readonly string[] = [...CLAIMING_TYPES, ...ROW_SETTLING_TYPES]

/** The oldest waiting proposal for each row, from proposals read oldest first. */
export function firstProposalByRow(
  ops: ReadonlyArray<{ id: string; operation_type: string; params: Record<string, unknown> | null }>,
): Record<string, string> {
  const byRow: Record<string, string> = {}
  for (const op of ops) {
    for (const transactionId of settledTransactionIds(op.operation_type, op.params)) {
      if (typeof transactionId === 'string' && !(transactionId in byRow)) byRow[transactionId] = op.id
    }
  }
  return byRow
}

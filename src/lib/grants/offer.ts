import type { SupabaseClient } from '@supabase/supabase-js'
import { createServiceClientNoCookies } from '@/lib/auth/api-keys'
import { createLogger } from '@/lib/logger'
import { grantsEnabled } from '@/lib/grants/flag'
import { createDetectorContext } from '@/lib/suggestions/run'
import { stageSuggestion } from '@/lib/suggestions/stage'
import {
  describeGrantPattern,
  GRANT_SUGGESTION_MIN_BOOKINGS,
  grantProposal,
  readGrantCandidate,
} from '@/lib/suggestions/detectors/grant-candidate'

const log = createLogger('grants/offer')

/**
 * bokföring.ai: the question right after an approval, whether the booking
 * should be done by itself from now on, the same way. Asked of the proposal
 * the person just approved: when it is the second time that counterparty was
 * booked the same way, the rule's proposal (a create_grant pending
 * operation, the same one the detector stages on the event) is staged now
 * if it is not there yet, and named here, so the approve page can ask at
 * once, in one line, with yes and no.
 *
 * Yes is the approval of that proposal (the commit route, as any proposal);
 * no is its rejection with the reason "Visa aldrig", which the suggestion
 * keeps for good (migration 20261016200600), so it is asked once. A
 * suggestion already answered (declined, or "Inte nu" for 30 days) is not
 * asked again here either.
 */
export type GrantOffer =
  | { ask: false }
  | {
      ask: true
      /** The rule's proposal: approve it for yes, reject it with "Visa aldrig" for no. */
      operation_id: string
      /** "Ska Uber bokföras av sig själv från och med nu, upp till 500 kr?" */
      question: string
      /** What the rule does and what stays as today, in plain words. */
      reason: string
      counterparty: string
      /** "konto 5800, moms 6 %" */
      booking: string
      limit_sek: number
      times: number
    }

/** The reason a no is kept for good under (sync_company_suggestion_decision). */
export const NEVER_ASK_AGAIN_REASON = 'Visa aldrig'

export async function grantOfferAfterApproval(
  supabase: SupabaseClient,
  input: { companyId: string; userId: string; operationId: string },
): Promise<GrantOffer> {
  if (!grantsEnabled()) return { ask: false }
  const { companyId, userId, operationId } = input
  // The person's own read: an operation of another company answers nothing.
  const { data: operation, error } = await supabase
    .from('pending_operations')
    .select('id, operation_type, status, params')
    .eq('id', operationId)
    .eq('company_id', companyId)
    .maybeSingle()
  if (error) throw error
  if (!operation || operation.status !== 'committed' || operation.operation_type !== 'categorize_transaction') return { ask: false }
  const transactionId = (operation.params as Record<string, unknown> | null)?.transaction_id
  if (typeof transactionId !== 'string' || !transactionId) return { ask: false }

  // The detector's own reads and staging, which are the system's (service role), as on the event.
  const service = createServiceClientNoCookies()
  const ctx = createDetectorContext({ supabase: service, companyId, userId, log })
  const candidate = await readGrantCandidate(ctx, transactionId)
  if (!candidate || candidate.bookingCount < GRANT_SUGGESTION_MIN_BOOKINGS || candidate.maxAmountSek <= 0) return { ask: false }

  const proposal = grantProposal(candidate)
  const outcome = await stageSuggestion(ctx, 'grant-candidate', proposal)
  let proposalId: string | null = outcome.staged ? outcome.pendingOperationId : null
  // The words and the limit asked about are those of the rule a yes approves:
  // an open proposal staged earlier keeps its own (its limit came from the
  // bookings then), so it is read back rather than asked with today's.
  let asked: { question: string; limit: number; reason: string } | null = outcome.staged
    ? { question: proposal.title.text, limit: Number((proposal.params as { amount_limit_sek?: number }).amount_limit_sek ?? 0), reason: proposal.reason }
    : null
  if (!outcome.staged) {
    // Staged already, by the event or another tab: ask about that one. Answered: never again here.
    if (outcome.reason !== 'open') return { ask: false }
    const { data: open, error: openError } = await service
      .from('company_suggestions')
      .select('pending_operation_id')
      .eq('company_id', companyId)
      .eq('suggestion_key', proposal.key)
      .eq('state', 'open')
      .maybeSingle()
    if (openError) throw openError
    proposalId = (open?.pending_operation_id as string | null | undefined) ?? null
    if (proposalId) {
      const { data: staged, error: stagedError } = await service
        .from('pending_operations')
        .select('title, params, status, preview_data')
        .eq('id', proposalId)
        .eq('company_id', companyId)
        .maybeSingle()
      if (stagedError) throw stagedError
      if (!staged || staged.status !== 'pending') return { ask: false }
      asked = {
        question: String(staged.title ?? proposal.title.text),
        limit: Number((staged.params as { amount_limit_sek?: number } | null)?.amount_limit_sek ?? 0),
        reason: String((staged.preview_data as { reason?: unknown } | null)?.reason ?? '') || proposal.reason,
      }
    }
  }
  if (!proposalId || !asked) return { ask: false }
  const limit = asked.limit
  return {
    ask: true,
    operation_id: proposalId,
    question: asked.question,
    reason: asked.reason,
    counterparty: candidate.counterpartyLabel,
    booking: describeGrantPattern(candidate.pattern),
    limit_sek: limit,
    times: candidate.bookingCount,
  }
}

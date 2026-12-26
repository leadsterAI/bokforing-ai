import type { SupabaseClient } from '@supabase/supabase-js'
import { grantOfferAfterApproval } from '@/lib/grants/offer'
import { createLogger } from '@/lib/logger'
import { appUrl } from './file-links'

const log = createLogger('mcp-rule-question')

/**
 * bokföring.ai: the question the approve page asks after the second booking
 * of a seller approved the same way (lib/grants/offer.ts), asked in the chat
 * too when the person says yes there and their AI approves. A rule is only
 * ever accepted by a person in the app (GRANT_NEEDS_PERSON), so the AI asks,
 * and on a yes sends them there; a no it can answer itself, for good.
 */
export const RULE_QUESTION_HOW =
  'Ask the person this once the approvals are done, in one line, with yes or no, and nothing else about it; several (rule_questions) are asked together, one line each. ' +
  'Yes: only they can accept a rule, in Bokföring.ai on Att godkänna, where this question waits for them (give app_url). ' +
  'No: gnubok_reject_pending_operation with this operation_id and reason "Visa aldrig", and it is never asked again.'

/** How many sellers of one batch approval are asked about (one booking each): the approve page asks the rest. */
export const RULE_QUESTION_SELLERS = 8

export interface RuleQuestion {
  /** "Ska Uber bokföras av sig själv från och med nu, upp till 500 kr?" */
  question: string
  /** The rule's proposal (create_grant): the person accepts it in the app; a no rejects it with "Visa aldrig". */
  operation_id: string
  /** What the rule does and what stays as today, in plain words. */
  reason: string
  app_url: string
  how: string
}

/**
 * The rule question after an approval through the chat, or nothing: only a
 * committed approval can ask, and a failed read asks nothing (the approval
 * stands either way; the approve page asks the same question later).
 */
export async function ruleQuestionAfterApproval(
  supabase: SupabaseClient,
  input: { companyId: string; userId: string; operationId: string; status: unknown },
): Promise<{ rule_question?: RuleQuestion }> {
  if (input.status !== 'committed') return {}
  try {
    const offer = await grantOfferAfterApproval(supabase, input)
    if (!offer.ask) return {}
    return {
      rule_question: {
        question: offer.question,
        operation_id: offer.operation_id,
        reason: offer.reason,
        app_url: appUrl('/pending'),
        how: RULE_QUESTION_HOW,
      },
    }
  } catch (err) {
    log.warn('rule question after an approval could not be read; the approval stands', {
      companyId: input.companyId,
      operationId: input.operationId,
      error: err instanceof Error ? err.message : String(err),
    })
    return {}
  }
}

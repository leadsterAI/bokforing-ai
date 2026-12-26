import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

vi.mock('@/lib/grants/offer', () => ({ grantOfferAfterApproval: vi.fn() }))

import { grantOfferAfterApproval } from '@/lib/grants/offer'
import { RULE_QUESTION_HOW, ruleQuestionAfterApproval } from '../rule-question'

/*
 * bokföring.ai: the approve tool asks, after the second booking of a seller
 * approved the same way, whether it is done by itself from now on, as the
 * approve page does.
 */
const supabase = {} as SupabaseClient
const input = { companyId: 'company-1', userId: 'user-1', operationId: 'op-1' }

describe('ruleQuestionAfterApproval', () => {
  beforeEach(() => vi.mocked(grantOfferAfterApproval).mockReset())

  it('carries the question, the rule proposal and how to answer it', async () => {
    vi.mocked(grantOfferAfterApproval).mockResolvedValue({
      ask: true,
      operation_id: 'grant-op',
      question: 'Ska Exempelbolaget AB bokföras av sig själv från och med nu, upp till 500 kr?',
      reason: 'Två gånger på samma sätt.',
      counterparty: 'Exempelbolaget AB',
      booking: 'konto 5800, moms 6 %',
      limit_sek: 500,
      times: 2,
    })
    const { rule_question } = await ruleQuestionAfterApproval(supabase, { ...input, status: 'committed' })
    expect(rule_question).toMatchObject({
      question: 'Ska Exempelbolaget AB bokföras av sig själv från och med nu, upp till 500 kr?',
      operation_id: 'grant-op',
      how: RULE_QUESTION_HOW,
    })
    expect(rule_question?.app_url).toMatch(/\/pending$/)
    // Only a person accepts a rule; a no is the AI's to give, for good.
    expect(RULE_QUESTION_HOW).toContain('Att godkänna')
    expect(RULE_QUESTION_HOW).toContain('"Visa aldrig"')
    expect(grantOfferAfterApproval).toHaveBeenCalledWith(supabase, expect.objectContaining({ operationId: 'op-1', companyId: 'company-1', userId: 'user-1' }))
  })

  it('asks nothing after an approval that did not commit, and reads nothing', async () => {
    expect(await ruleQuestionAfterApproval(supabase, { ...input, status: 'failed' })).toEqual({})
    expect(grantOfferAfterApproval).not.toHaveBeenCalled()
  })

  it('asks nothing when there is nothing to ask', async () => {
    vi.mocked(grantOfferAfterApproval).mockResolvedValue({ ask: false })
    expect(await ruleQuestionAfterApproval(supabase, { ...input, status: 'committed' })).toEqual({})
  })
})

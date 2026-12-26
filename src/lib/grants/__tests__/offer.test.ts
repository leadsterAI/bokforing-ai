import { beforeEach, describe, expect, it, vi } from 'vitest'

const serviceRows: Record<string, unknown> = {}
vi.mock('@/lib/auth/api-keys', () => ({
  createServiceClientNoCookies: () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {}
      chain.select = () => chain
      chain.eq = () => chain
      chain.maybeSingle = async () => ({ data: serviceRows[table] ?? null, error: null })
      return chain
    },
  }),
}))
const readGrantCandidate = vi.fn()
vi.mock('@/lib/suggestions/detectors/grant-candidate', async (original) => ({ ...(await original<object>()), readGrantCandidate: (...args: unknown[]) => readGrantCandidate(...args) }))
const stageSuggestion = vi.fn()
vi.mock('@/lib/suggestions/stage', () => ({ stageSuggestion: (...args: unknown[]) => stageSuggestion(...args) }))

import { grantOfferAfterApproval } from '../offer'

/*
 * bokföring.ai: right after an approval, "Ska Uber bokföras av sig själv från
 * och med nu?" once the same booking was approved the same way twice.
 */
const COMPANY = '11111111-1111-4111-8111-111111111111'
const OPERATION = '22222222-2222-4222-8222-222222222222'
const TX = '33333333-3333-4333-8333-333333333333'

function db(operation: Record<string, unknown> | null) {
  return {
    from: () => {
      const chain: Record<string, unknown> = {}
      chain.select = () => chain
      chain.eq = () => chain
      chain.maybeSingle = async () => ({ data: operation, error: null })
      return chain
    },
  } as never
}

const APPROVED = { id: OPERATION, operation_type: 'categorize_transaction', status: 'committed', params: { transaction_id: TX } }
const UBER = {
  counterpartyKey: 'uber',
  counterpartyLabel: 'Uber',
  pattern: { direction: 'out', category: 'expense_travel', vat_treatment: 'reduced_6', account_number: '5800', line_accounts: ['1930', '2640', '5800'] },
  bookingCount: 2,
  maxAmountSek: 412,
  lastBooked: '2026-12-20',
}

const ask = (operation: Record<string, unknown> | null = APPROVED) =>
  grantOfferAfterApproval(db(operation), { companyId: COMPANY, userId: 'user-1', operationId: OPERATION })

describe('the question after an approval', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.unstubAllEnvs()
    for (const key of Object.keys(serviceRows)) delete serviceRows[key]
  })

  it('asks the second time, in plain words, with the rule\'s proposal to say yes or no to', async () => {
    readGrantCandidate.mockResolvedValue(UBER)
    stageSuggestion.mockResolvedValue({ staged: true, suggestionId: 's1', pendingOperationId: 'grant-op' })
    expect(await ask()).toEqual({
      ask: true,
      operation_id: 'grant-op',
      question: 'Ska Uber bokföras av sig själv från och med nu, upp till 500 kr?',
      reason: expect.stringMatching(/^Du har sagt ja till Uber bokfört likadant två gånger \(konto 5800, moms 6\u00a0%\)\. Säger du ja bokför din AI nästa betalning till Uber på samma sätt utan att fråga, upp till 500 kr\./),
      counterparty: 'Uber',
      booking: 'konto 5800, moms 6\u00a0%',
      limit_sek: 500,
      times: 2,
    })
  })

  it('names the proposal the event already staged, with its own words and limit', async () => {
    readGrantCandidate.mockResolvedValue(UBER)
    stageSuggestion.mockResolvedValue({ staged: false, reason: 'open' })
    serviceRows.company_suggestions = { pending_operation_id: 'grant-op' }
    // bokföring.ai: the rule a yes approves was staged with the bookings then; it is asked as it stands.
    serviceRows.pending_operations = {
      title: 'Ska Uber bokföras av sig själv från och med nu, upp till 500 kr?',
      params: { amount_limit_sek: 500 },
      status: 'pending',
      preview_data: { reason: 'Två gånger på samma sätt.' },
    }
    expect(await ask()).toMatchObject({
      ask: true,
      operation_id: 'grant-op',
      question: 'Ska Uber bokföras av sig själv från och med nu, upp till 500 kr?',
      limit_sek: 500,
      reason: 'Två gånger på samma sätt.',
    })
    // An open suggestion whose proposal is no longer waiting asks nothing.
    serviceRows.pending_operations = { title: 'x', params: {}, status: 'rejected', preview_data: null }
    expect(await ask()).toEqual({ ask: false })
    delete serviceRows.pending_operations
  })

  it('asks once: an answered question is not asked again', async () => {
    readGrantCandidate.mockResolvedValue(UBER)
    for (const reason of ['declined', 'snoozed']) {
      stageSuggestion.mockResolvedValue({ staged: false, reason })
      expect(await ask()).toEqual({ ask: false })
    }
  })

  it('asks nothing the first time, for another kind of proposal, one not approved, or with the rules switched off', async () => {
    readGrantCandidate.mockResolvedValue(null)
    expect(await ask()).toEqual({ ask: false })
    readGrantCandidate.mockResolvedValue(UBER)
    expect(await ask({ ...APPROVED, operation_type: 'create_invoice' })).toEqual({ ask: false })
    expect(await ask({ ...APPROVED, status: 'pending' })).toEqual({ ask: false })
    expect(await ask(null)).toEqual({ ask: false })
    vi.stubEnv('GRANT_SUGGESTIONS', 'false')
    expect(await ask()).toEqual({ ask: false })
    expect(stageSuggestion).not.toHaveBeenCalled()
  })
})

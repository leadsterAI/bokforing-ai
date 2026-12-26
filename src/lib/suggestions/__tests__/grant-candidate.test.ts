import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTableMockSupabase } from '@/tests/helpers'
import { createLogger } from '@/lib/logger'
import type { CoreEvent } from '@/lib/events/types'
import type { SupplierInvoice, Transaction } from '@/types'

const clientMock = vi.hoisted(() => vi.fn())
vi.mock('@/lib/auth/api-keys', () => ({
  createServiceClientNoCookies: (...args: unknown[]) => clientMock(...args),
}))

import {
  describeGrantPattern,
  grantCandidateDetector,
  grantProposal,
  grantSuggestionKey,
  grantSuggestionsEnabled,
  readGrantCandidate,
  describeSupplierInvoiceGrantPattern,
  suggestedGrantLimit,
  supplierGrantSuggestionKey,
  supplierInvoiceGrantProposal,
  type GrantCandidate,
  type SupplierInvoiceGrantCandidate,
} from '../detectors/grant-candidate'
import { runEventDetectors } from '../handler'
import { createDetectorContext, runDetector } from '../run'
import { CreateGrantParamsSchema } from '@/lib/grants/types'

const COMPANY = 'c0000000-0000-4000-8000-000000000001'
const USER = 'u0000000-0000-4000-8000-000000000001'
const TX = 't0000000-0000-4000-8000-000000000001'

const categorized: CoreEvent = {
  type: 'transaction.categorized',
  payload: { transaction: { id: TX } as Transaction, account: '5420', taxCode: '2641', userId: USER, companyId: COMPANY },
}

const CANDIDATE_ROW = {
  candidate: true,
  counterparty_key: 'spotify',
  counterparty_label: 'Spotify AB',
  pattern: {
    direction: 'out',
    category: 'expense_software',
    vat_treatment: 'standard_25',
    reverse_charge_kind: null,
    account_number: '5420',
    line_accounts: ['1930', '2641', '5420'],
  },
  booking_count: 5,
  max_amount_sek: 139,
  last_booked: '2026-05-03',
}

const candidate: GrantCandidate = {
  counterpartyKey: 'spotify',
  counterpartyLabel: 'Spotify AB',
  pattern: CANDIDATE_ROW.pattern as GrantCandidate['pattern'],
  bookingCount: 5,
  maxAmountSek: 139,
  lastBooked: '2026-05-03',
}

function context(row: { data?: unknown; error?: unknown }) {
  const mock = createTableMockSupabase({
    'rpc:company_grant_candidate': row,
    'rpc:stage_company_suggestion': { data: { staged: true, suggestion_id: 's1', pending_operation_id: 'p1' } },
  })
  return { mock, ctx: createDetectorContext({ supabase: mock.supabase as never, companyId: COMPANY, userId: USER, log: createLogger('test') }) }
}

beforeEach(() => {
  vi.clearAllMocks()
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('GRANT_SUGGESTIONS', () => {
  it('is on unless false or 0 (bokföring.ai: asked after two)', () => {
    vi.stubEnv('GRANT_SUGGESTIONS', '')
    expect(grantSuggestionsEnabled()).toBe(true)
    for (const value of ['false', '0', ' FALSE ']) {
      vi.stubEnv('GRANT_SUGGESTIONS', value)
      expect(grantSuggestionsEnabled()).toBe(false)
    }
    for (const value of ['true', '1', 'yes']) {
      vi.stubEnv('GRANT_SUGGESTIONS', value)
      expect(grantSuggestionsEnabled()).toBe(true)
    }
  })

  it('switched off, an event reads and stages nothing, and no client is even made', async () => {
    vi.stubEnv('GRANT_SUGGESTIONS', 'false')
    await runEventDetectors(categorized, [grantCandidateDetector])
    expect(clientMock).not.toHaveBeenCalled()
  })
})

describe('the proposal', () => {
  it('rounds the limit up from a tenth above the largest booking', () => {
    expect(suggestedGrantLimit(139)).toBe(200)
    expect(suggestedGrantLimit(50)).toBe(100)
    expect(suggestedGrantLimit(909.09)).toBe(1000)
    expect(suggestedGrantLimit(950)).toBe(1500)
    expect(suggestedGrantLimit(4500)).toBe(5000)
    expect(suggestedGrantLimit(12000)).toBe(14000)
  })

  it('stages create_grant for exactly the booking seen, any key of the company, with a plain Swedish question', () => {
    const proposal = grantProposal(candidate)
    expect(proposal).toMatchObject({
      key: grantSuggestionKey('spotify'),
      operationType: 'create_grant',
      title: expect.objectContaining({
        text: 'Ska Spotify AB bokföras av sig själv från och med nu, upp till 200 kr?',
        message: { key: 'suggest_grant', values: ['Spotify AB', '200 kr'] },
      }),
      reason: expect.stringMatching(/^Du har sagt ja till Spotify AB bokfört likadant fem gånger \(konto 5420, moms 25\u00a0%\)\. /),
      rank: 15,
    })
    expect(proposal.key).toMatch(/^create_grant:cp-[0-9a-f]{16}$/)
    const params = CreateGrantParamsSchema.parse(proposal.params)
    expect(params).toMatchObject({
      counterparty_key: 'spotify',
      pattern: CANDIDATE_ROW.pattern,
      amount_limit_sek: 200,
      monthly_limit_sek: null,
      credential: { kind: 'any' },
      evidence: { booking_count: 5, max_amount_sek: 139, last_booked: '2026-05-03' },
      source: 'suggestion',
    })
  })

  it('says what comes next by the money\'s way, and the account by its name', () => {
    expect(grantProposal({ ...candidate, accountName: 'Programvaror' }).reason).toContain('nästa betalning till Spotify AB')
    expect(grantProposal({ ...candidate, accountName: 'Programvaror' }).reason).toContain('(Programvaror (konto\u00a05420), moms 25\u00a0%)')
    const income = grantProposal({ ...candidate, pattern: { ...candidate.pattern, direction: 'in' } })
    expect(income.reason).toContain('nästa inbetalning från Spotify AB')
  })

  it('says the booking plainly, whatever the VAT treatment', () => {
    expect(describeGrantPattern({ account_number: '5420', vat_treatment: 'reverse_charge' })).toBe('konto 5420, momsen räknas här, köpt från utlandet')
    expect(describeGrantPattern({ account_number: '6570', vat_treatment: null })).toBe('konto 6570, momsen som kategorin anger')
  })
})

describe('grantCandidateDetector', () => {
  it('names the counterparty as a person knows it, never by the bank\'s raw text', async () => {
    const { ctx } = context({ data: { ...CANDIDATE_ROW, counterparty_key: 'clas ohlson 112 göteborg kungsgatan', counterparty_label: 'Kortköp 241220 CLAS OHLSON 112 GÖTEBORG KUNGSGATAN' } })
    const found = await readGrantCandidate(ctx, TX)
    expect(found?.counterpartyLabel).toBe('Clas Ohlson')
    expect(grantProposal(found!).title.text).toBe('Ska Clas Ohlson bokföras av sig själv från och med nu, upp till 200 kr?')
    // The bank's reference after the name is not said (bokföring.ai): the rule still matches by its key.
    const { ctx: tax } = context({ data: { ...CANDIDATE_ROW, counterparty_key: 'skatteverket 16 5599900056', counterparty_label: 'SKATTEVERKET 16 5599900056' } })
    const taxFound = await readGrantCandidate(tax, TX)
    expect(taxFound?.counterpartyLabel).toBe('Skatteverket')
    expect(taxFound?.counterpartyKey).toBe('skatteverket 16 5599900056')
  })

  it('stages the suggestion when the candidate holds', async () => {
    vi.stubEnv('GRANT_SUGGESTIONS', 'true')
    const { mock, ctx } = context({ data: CANDIDATE_ROW })
    const results = await runDetector(grantCandidateDetector, ctx, categorized)
    expect(results).toEqual([{ detector: 'grant-candidate', key: grantSuggestionKey('spotify'), outcome: { staged: true, suggestionId: 's1', pendingOperationId: 'p1' } }])
    expect(mock.findCall('rpc:company_grant_candidate', 'rpc')?.[0]).toEqual({ p_company_id: COMPANY, p_transaction_id: TX, p_min_count: 2 })
    expect(mock.findCall('rpc:stage_company_suggestion', 'rpc')?.[0]).toMatchObject({
      p_operation_type: 'create_grant',
      p_detector: 'grant-candidate',
      p_risk_level: 'high',
    })
  })

  it('never asks for a customer\'s payment: money in booked as a sale is matched to its invoice', async () => {
    for (const category of ['income_services', 'income_products']) {
      const { ctx } = context({ data: { ...CANDIDATE_ROW, pattern: { ...CANDIDATE_ROW.pattern, direction: 'in', category, line_accounts: ['1930', '2611', '3001'], account_number: '3001' } } })
      expect(await readGrantCandidate(ctx, TX)).toBeNull()
    }
    // Money in that is not a sale (a refund, interest) may still be a rule.
    const { ctx } = context({ data: { ...CANDIDATE_ROW, pattern: { ...CANDIDATE_ROW.pattern, direction: 'in', category: 'income_other' } } })
    expect(await readGrantCandidate(ctx, TX)).not.toBeNull()
  })

  it('asks one rule question at a time: while one stands open, the next waits; a failed read asks as before', async () => {
    vi.stubEnv('GRANT_SUGGESTIONS', 'true')
    const open = createTableMockSupabase({
      'rpc:company_grant_candidate': { data: CANDIDATE_ROW },
      pending_operations: { data: null, count: 1 },
      'rpc:stage_company_suggestion': { data: { staged: true, suggestion_id: 's1', pending_operation_id: 'p1' } },
    })
    const openCtx = createDetectorContext({ supabase: open.supabase as never, companyId: COMPANY, userId: USER, log: createLogger('test') })
    expect(await runDetector(grantCandidateDetector, openCtx, categorized)).toEqual([])
    expect(open.findCall('rpc:stage_company_suggestion', 'rpc')).toBeUndefined()

    const failed = createTableMockSupabase({
      'rpc:company_grant_candidate': { data: CANDIDATE_ROW },
      pending_operations: { error: { code: 'XX000', message: 'boom' } },
      'rpc:stage_company_suggestion': { data: { staged: true, suggestion_id: 's1', pending_operation_id: 'p1' } },
    })
    const failedCtx = createDetectorContext({ supabase: failed.supabase as never, companyId: COMPANY, userId: USER, log: createLogger('test') })
    expect(await runDetector(grantCandidateDetector, failedCtx, categorized)).toHaveLength(1)
  })

  it('stages nothing without a candidate, on an unreadable one, or on a read error', async () => {
    vi.stubEnv('GRANT_SUGGESTIONS', 'true')
    for (const row of [
      { data: { candidate: false, reason: 'not_enough', booking_count: 3 } },
      { data: { ...CANDIDATE_ROW, pattern: { ...CANDIDATE_ROW.pattern, line_accounts: ['1930'] } } },
      { data: { ...CANDIDATE_ROW, max_amount_sek: 0 } },
      { error: { code: 'PGRST202', message: 'no function' } },
    ]) {
      const { mock, ctx } = context(row)
      expect(await runDetector(grantCandidateDetector, ctx, categorized)).toEqual([])
      expect(mock.findCall('rpc:stage_company_suggestion', 'rpc')).toBeUndefined()
    }
  })

  it('wakes on a bank line categorized and a supplier invoice registered, nothing else', async () => {
    const { ctx } = context({ data: CANDIDATE_ROW })
    expect(await grantCandidateDetector.subjects(ctx, { type: 'employee.created', payload: {} } as unknown as CoreEvent)).toEqual([])
    expect(grantCandidateDetector.trigger).toEqual({ kind: 'event', eventTypes: ['transaction.categorized', 'supplier_invoice.registered'] })
  })
})

describe('the supplier-invoice suggestion (slice 2)', () => {
  const SUPPLIER = '55555555-5555-4555-8555-555555555555'
  const SUPPLIER_ROW = {
    candidate: true,
    supplier_id: SUPPLIER,
    counterparty_label: 'Telia Sverige AB',
    pattern: { vat_treatment: 'standard_25', reverse_charge_kind: null, item_lines: ['6212:25'], line_accounts: ['2440', '2641', '6212'] },
    booking_count: 5,
    max_amount_sek: 1349,
    last_booked: '2026-05-03',
  }
  const registered: CoreEvent = {
    type: 'supplier_invoice.registered',
    payload: { supplierInvoice: { id: 'si-1', supplier_id: SUPPLIER, is_credit_note: false } as SupplierInvoice, userId: USER, companyId: COMPANY },
  }
  const supplierCandidate: SupplierInvoiceGrantCandidate = {
    supplierId: SUPPLIER,
    supplierLabel: 'Telia Sverige AB',
    pattern: SUPPLIER_ROW.pattern as SupplierInvoiceGrantCandidate['pattern'],
    bookingCount: 5,
    maxAmountSek: 1349,
    lastBooked: '2026-05-03',
  }

  function supplierContext(row: { data?: unknown; error?: unknown }) {
    const mock = createTableMockSupabase({
      'rpc:company_supplier_grant_candidate': row,
      'rpc:stage_company_suggestion': { data: { staged: true, suggestion_id: 's1', pending_operation_id: 'p1' } },
    })
    return { mock, ctx: createDetectorContext({ supabase: mock.supabase as never, companyId: COMPANY, userId: USER, log: createLogger('test') }) }
  }

  it('asks "Ska <leverantör> bokföras av sig själv från och med nu, upp till X kr?" for exactly the lines seen, by the supplier\'s id', () => {
    const proposal = supplierInvoiceGrantProposal(supplierCandidate)
    expect(proposal).toMatchObject({
      key: `create_grant:supplier-${SUPPLIER}`,
      operationType: 'create_grant',
      title: expect.objectContaining({
        text: 'Ska Telia Sverige AB bokföras av sig själv från och med nu, upp till 1\u00a0500 kr?',
        message: { key: 'suggest_grant', values: ['Telia Sverige AB', '1\u00a0500 kr'] },
      }),
      reason: expect.stringMatching(/^Du har sagt ja till fakturor från Telia Sverige AB bokförda likadant fem gånger \(konto 6212, moms 25\u00a0%\)\. .*med moms/),
      rank: 15,
    })
    expect(proposal.key).toBe(supplierGrantSuggestionKey(SUPPLIER.toUpperCase()))
    expect(CreateGrantParamsSchema.parse(proposal.params)).toMatchObject({
      operation_type: 'create_supplier_invoice_from_inbox',
      supplier_id: SUPPLIER,
      pattern: SUPPLIER_ROW.pattern,
      amount_limit_sek: 1500,
      monthly_limit_sek: null,
      credential: { kind: 'any' },
      evidence: { booking_count: 5, max_amount_sek: 1349, last_booked: '2026-05-03' },
      source: 'suggestion',
    })
  })

  it('says the lines plainly', () => {
    expect(describeSupplierInvoiceGrantPattern({ item_lines: ['6212:25'], vat_treatment: 'standard_25' })).toBe('konto 6212, moms 25\u00a0%')
    expect(describeSupplierInvoiceGrantPattern({ item_lines: ['3740:0', '6211:25', '6212:25'], vat_treatment: 'standard_25' })).toBe(
      'konton 3740, 6211 och 6212, moms 25\u00a0%',
    )
    expect(describeSupplierInvoiceGrantPattern({ item_lines: ['6540:0'], vat_treatment: 'reverse_charge' })).toBe('konto 6540, momsen räknas här, köpt från utlandet')
  })

  it('stages the suggestion when the candidate holds', async () => {
    vi.stubEnv('GRANT_SUGGESTIONS', 'true')
    const { mock, ctx } = supplierContext({ data: SUPPLIER_ROW })
    const results = await runDetector(grantCandidateDetector, ctx, registered)
    expect(results).toEqual([{ detector: 'grant-candidate', key: `create_grant:supplier-${SUPPLIER}`, outcome: { staged: true, suggestionId: 's1', pendingOperationId: 'p1' } }])
    expect(mock.findCall('rpc:company_supplier_grant_candidate', 'rpc')?.[0]).toEqual({ p_company_id: COMPANY, p_supplier_id: SUPPLIER, p_min_count: 2 })
    expect(mock.findCall('rpc:stage_company_suggestion', 'rpc')?.[0]).toMatchObject({ p_operation_type: 'create_grant', p_risk_level: 'high' })
  })

  it('stages nothing without a candidate, on an unreadable one, on a read error, before the function exists, or for a credit note', async () => {
    vi.stubEnv('GRANT_SUGGESTIONS', 'true')
    for (const row of [
      { data: { candidate: false, reason: 'not_consistent', booking_count: 5 } },
      { data: { ...SUPPLIER_ROW, pattern: { ...SUPPLIER_ROW.pattern, item_lines: ['6212:19'] } } },
      { data: { ...SUPPLIER_ROW, pattern: { ...SUPPLIER_ROW.pattern, line_accounts: ['2440', '2641'] } } },
      { data: { ...SUPPLIER_ROW, max_amount_sek: 0 } },
      { error: { code: 'XX000', message: 'boom' } },
      { error: { code: 'PGRST202', message: 'no function' } },
    ]) {
      const { mock, ctx } = supplierContext(row)
      expect(await runDetector(grantCandidateDetector, ctx, registered)).toEqual([])
      expect(mock.findCall('rpc:stage_company_suggestion', 'rpc')).toBeUndefined()
    }
    const { mock, ctx } = supplierContext({ data: SUPPLIER_ROW })
    const creditNote: CoreEvent = {
      type: 'supplier_invoice.registered',
      payload: { supplierInvoice: { id: 'si-2', supplier_id: SUPPLIER, is_credit_note: true } as SupplierInvoice, userId: USER, companyId: COMPANY },
    }
    expect(await runDetector(grantCandidateDetector, ctx, creditNote)).toEqual([])
    expect(mock.findCall('rpc:company_supplier_grant_candidate', 'rpc')).toBeUndefined()
  })

  it('switched off, a registration reads and stages nothing, and no client is even made', async () => {
    vi.stubEnv('GRANT_SUGGESTIONS', 'false')
    await runEventDetectors(registered, [grantCandidateDetector])
    expect(clientMock).not.toHaveBeenCalled()
  })
})

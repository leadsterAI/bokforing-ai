import { describe, it, expect, vi, beforeEach } from 'vitest'

const rows: Array<Record<string, unknown>> = []
const supabase = {
  from: (table: string) => {
    const chain: Record<string, unknown> = {}
    chain.select = () => chain
    chain.eq = () => chain
    chain.is = () => chain
    chain.order = () => chain
    chain.limit = async () => ({ data: rows, error: null })
    chain.in = async () => ({ data: table === 'chart_of_accounts' ? [{ account_number: '5800', account_name: 'Resekostnader' }] : [], error: null })
    return chain
  },
}
vi.mock('@/lib/auth/require-auth', () => ({ requireAuth: vi.fn(async () => ({ user: { id: 'user-1' }, supabase, error: null })) }))
vi.mock('@/lib/company/context', () => ({
  getActiveCompanyId: vi.fn().mockResolvedValue('company-1'),
  requireCompanyId: vi.fn().mockResolvedValue('company-1'),
}))

import { GET } from '../route'

/* bokföring.ai: the rules page's "Bokförs av sig själv", each rule in plain words. */
describe('GET /api/grants', () => {
  beforeEach(() => {
    rows.length = 0
  })

  it('lists the rules that are on, in the words the question used', async () => {
    rows.push(
      { id: 'g1', operation_type: 'categorize_transaction', counterparty_label: 'Uber', vat_treatment: 'reduced_6', account_number: '5800', item_lines: null, amount_limit_sek: '500', accepted_at: '2026-12-25T16:00:00Z' },
      // A rule made before the question named the seller kept the bank's text: the list names the seller.
      { id: 'g3', operation_type: 'categorize_transaction', counterparty_label: 'Kortköp 241220 CLAS OHLSON 112 GÖTEBORG KUNGSGATAN', vat_treatment: 'standard_25', account_number: '5460', item_lines: null, amount_limit_sek: 200, accepted_at: null },
      { id: 'g2', operation_type: 'create_supplier_invoice_from_inbox', counterparty_label: 'Telia Sverige AB', vat_treatment: 'standard_25', account_number: null, item_lines: ['6212:25'], amount_limit_sek: 1500, accepted_at: null },
    )
    const res = await GET(new Request('http://localhost/api/grants'), { params: Promise.resolve({}) })
    expect(res.status).toBe(200)
    expect((await res.json()).data).toEqual([
      { grant_id: 'g1', counterparty: 'Uber', booking: 'Resekostnader (konto\u00a05800), moms 6\u00a0%', kind: 'bank', limit_sek: 500, since: '2026-12-25T16:00:00Z' },
      { grant_id: 'g3', counterparty: 'Clas Ohlson', booking: expect.stringContaining('konto\u00a05460'), kind: 'bank', limit_sek: 200, since: null },
      { grant_id: 'g2', counterparty: 'Telia Sverige AB', booking: 'konto 6212, moms 25\u00a0%', kind: 'supplier_invoice', limit_sek: 1500, since: null },
    ])
  })
})

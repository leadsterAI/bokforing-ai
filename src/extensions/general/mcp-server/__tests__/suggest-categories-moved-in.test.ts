/**
 * bokföring.ai: books moved in from another program book their counterparties
 * in verifikat without bank rows here. A row no source has a proposal for, in
 * such a company, points the AI at those verifikat before it asks the person.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createQueuedMockSupabase, makeTransaction } from '@/tests/helpers'

const proposeMock = vi.fn()
vi.mock('@/lib/transactions/propose', () => ({
  proposeForTransactions: (...args: unknown[]) => proposeMock(...args),
}))
vi.mock('@/lib/bookkeeping/counterparty-templates', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/bookkeeping/counterparty-templates')>()),
  findCounterpartyTemplatesBatch: vi.fn().mockResolvedValue(new Map()),
}))
vi.mock('@/lib/transactions/salary-run-payouts', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/transactions/salary-run-payouts')>()),
  findSalaryRunPayouts: vi.fn().mockResolvedValue({ links: new Map(), without_run: new Set() }),
}))
vi.mock('../moved-in-note', async (importActual) => ({
  ...(await importActual<typeof import('../moved-in-note')>()),
  hasMovedInBooks: vi.fn(),
}))

import { tools } from '../server'
import { MOVED_IN_NO_SIGNAL_NOTE, hasMovedInBooks } from '../moved-in-note'
import { proposalFromTemplate } from '@/lib/bookkeeping/proposal'
import { getTemplateById } from '@/lib/bookkeeping/booking-templates'

const actual = await vi.importActual<typeof import('../moved-in-note')>('../moved-in-note')
const suggest = tools.find((t) => t.name === 'gnubok_suggest_categories')!

// A customer's payment no keyword, rule or earlier bank row knows.
const payment = makeTransaction({ id: 'tx-pay', amount: 31250, description: 'Zqxw Kustb', original_description: 'Zqxw Kustb', merchant_name: null })

function run(proposals: Record<string, unknown[]> = {}) {
  proposeMock.mockResolvedValue({ proposals, assistant_reads: {}, direct_booking: { enabled: true } })
  const { supabase, enqueue } = createQueuedMockSupabase()
  enqueue({ data: [payment], error: null }) // transactions
  enqueue({ data: [], error: null }) // mapping rules
  enqueue({ data: [], error: null }) // categorized history
  enqueue({ data: { entity_type: 'aktiebolag' }, error: null }) // companies
  return suggest.execute({ transaction_ids: ['tx-pay'] }, 'company-1', 'user-1', supabase as never) as Promise<{
    no_signal_transaction_ids: string[]
    no_signal_note?: string
  }>
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('gnubok_suggest_categories: books moved in from another program', () => {
  it('points the AI at the old program\'s verifikat for a row with no signal, before it asks the person', async () => {
    vi.mocked(hasMovedInBooks).mockResolvedValue(true)
    const out = await run()
    expect(out.no_signal_transaction_ids).toEqual(['tx-pay'])
    expect(out.no_signal_note).toBe(MOVED_IN_NO_SIGNAL_NOTE)
    expect(out.no_signal_note).toContain('gnubok_query_journal')
    expect(out.no_signal_note).toContain('source_type "import"')
    expect(hasMovedInBooks).toHaveBeenCalledWith(expect.anything(), 'company-1')
  })

  it('says nothing more for a company that kept its books here from the start', async () => {
    vi.mocked(hasMovedInBooks).mockResolvedValue(false)
    const out = await run()
    expect(out.no_signal_transaction_ids).toEqual(['tx-pay'])
    expect(out.no_signal_note).toBeUndefined()
  })

  it('never reads the old books when every row has a proposal', async () => {
    const catalog = proposalFromTemplate(getTemplateById('it_saas_eu')!, 'catalog', 0.16)
    const out = await run({ 'tx-pay': [catalog] })
    expect(out.no_signal_transaction_ids).toEqual([])
    expect(out.no_signal_note).toBeUndefined()
    expect(hasMovedInBooks).not.toHaveBeenCalled()
  })
})

describe('hasMovedInBooks', () => {
  function counting(count: number | null, error: unknown = null) {
    const seen: unknown[][] = []
    const chain: Record<string, unknown> = {}
    for (const method of ['select', 'not', 'eq']) {
      chain[method] = (...args: unknown[]) => {
        seen.push([method, ...args])
        return chain
      }
    }
    chain.then = (resolve: (value: unknown) => unknown) => resolve({ data: null, count, error })
    return { supabase: { from: (table: string) => (seen.push(['from', table]), chain) }, seen }
  }

  it('counts the previous system\'s imported verifikat of the company, never a mailed file\'s', async () => {
    const { supabase, seen } = counting(132)
    await expect(actual.hasMovedInBooks(supabase as never, 'company-1')).resolves.toBe(true)
    expect(seen).toContainEqual(['from', 'imported_entries'])
    expect(seen).toContainEqual(['not', 'mailed_file', 'is', true])
    expect(seen).toContainEqual(['eq', 'company_id', 'company-1'])
  })

  it('answers no for none, and for a failed read', async () => {
    await expect(actual.hasMovedInBooks(counting(0).supabase as never, 'company-1')).resolves.toBe(false)
    await expect(actual.hasMovedInBooks(counting(null, { message: 'down' }).supabase as never, 'company-1')).resolves.toBe(false)
  })
})

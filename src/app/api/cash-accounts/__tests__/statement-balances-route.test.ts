import { describe, it, expect, vi, beforeEach } from 'vitest'
import { parseJsonResponse, createQueuedMockSupabase, createMockRouteParams } from '@/tests/helpers'

// bokföring.ai: GET /api/cash-accounts?statement_balances=true gives each account its latest
// statement's balance where no bank reports one (the Bankrader picker); without the flag the
// list is read as before and no statement is asked for.

const { supabase: mockSupabase, reset } = createQueuedMockSupabase()
vi.mock('@/lib/supabase/server', () => ({
  createClient: () => Promise.resolve(mockSupabase),
}))

vi.mock('@/lib/company/context', () => ({
  requireCompanyId: vi.fn().mockResolvedValue('company-1'),
  getActiveCompanyId: vi.fn().mockResolvedValue('company-1'),
}))

vi.mock('@/lib/auth/require-auth', () => ({
  requireAuth: vi.fn(),
}))

const listForCompanyMock = vi.fn()
vi.mock('@/lib/cash-accounts/service', () => ({
  listForCompany: (...args: unknown[]) => listForCompanyMock(...args),
  findFreeLedgerAccount: vi.fn(),
}))

const readStatementBalanceMock = vi.fn()
vi.mock('@/lib/reconciliation/service', () => ({
  readStatementBalance: (...args: unknown[]) => readStatementBalanceMock(...args),
}))

const supersededTwinsMock = vi.fn()
vi.mock('@/lib/cash-accounts/twins', () => ({
  supersededTwins: (...args: unknown[]) => supersededTwinsMock(...args),
}))

import { GET } from '../route'
import { requireAuth } from '@/lib/auth/require-auth'

const FILE_FED = { id: 'ca-file', ledger_account: '1930', currency: 'SEK', is_primary: true, balance: null, balance_updated_at: null }
const SYNCED = { id: 'ca-sync', ledger_account: '1931', currency: 'SEK', is_primary: false, balance: 500, balance_updated_at: '2026-12-20T08:00:00Z' }

const getReq = (query: string) => new Request(`http://localhost/api/cash-accounts${query}`)

describe('GET /api/cash-accounts statement balances', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    reset()
    vi.mocked(requireAuth).mockResolvedValue({
      user: { id: 'user-1', email: 'test@test.se' } as never,
      supabase: mockSupabase as never,
      error: null,
    })
    listForCompanyMock.mockResolvedValue([FILE_FED, SYNCED])
    supersededTwinsMock.mockResolvedValue(new Map())
    readStatementBalanceMock.mockImplementation(async (_s: unknown, _c: unknown, account: { id: string }) =>
      account.id === 'ca-file' ? { balance: 152434, date: '2026-12-14' } : null,
    )
  })

  it('reads no statement without the flag', async () => {
    const { status, body } = await parseJsonResponse<{ data: Array<Record<string, unknown>> }>(
      await GET(getReq('?enabled_only=true'), createMockRouteParams({})),
    )
    expect(status).toBe(200)
    expect(body.data).toHaveLength(2)
    expect(body.data[0]).not.toHaveProperty('statement_balance')
    expect(readStatementBalanceMock).not.toHaveBeenCalled()
  })

  it('gives a file-fed account its statement balance and date, and the others null', async () => {
    const { status, body } = await parseJsonResponse<{ data: Array<Record<string, unknown>> }>(
      await GET(getReq('?enabled_only=true&statement_balances=true'), createMockRouteParams({})),
    )
    expect(status).toBe(200)
    expect(body.data[0]).toMatchObject({ id: 'ca-file', statement_balance: 152434, statement_balance_date: '2026-12-14' })
    expect(body.data[1]).toMatchObject({ id: 'ca-sync', balance: 500, statement_balance: null, statement_balance_date: null })
    expect(listForCompanyMock).toHaveBeenCalledWith(expect.anything(), 'company-1', { enabledOnly: true })
  })

  it('tells the read which account is a reconnect duplicate', async () => {
    supersededTwinsMock.mockResolvedValue(new Map([['ca-file', 'ca-sync']]))
    await GET(getReq('?statement_balances=true'), createMockRouteParams({}))
    const call = readStatementBalanceMock.mock.calls.find((c) => (c[2] as { id: string }).id === 'ca-file')
    expect(call?.[4]).toBe(true)
  })

  it('keeps the list when a statement read fails', async () => {
    readStatementBalanceMock.mockRejectedValue(new Error('read failed'))
    const { status, body } = await parseJsonResponse<{ data: Array<Record<string, unknown>> }>(
      await GET(getReq('?statement_balances=true'), createMockRouteParams({})),
    )
    expect(status).toBe(200)
    expect(body.data.map((a) => a.statement_balance)).toEqual([null, null])
  })
})

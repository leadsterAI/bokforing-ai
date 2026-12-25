import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextResponse } from 'next/server'
import { createQueuedMockSupabase } from '@/tests/helpers'

const { supabase: mockSupabase, reset } = createQueuedMockSupabase()

const requireAuthMock = vi.fn()
vi.mock('@/lib/auth/require-auth', () => ({
  requireAuth: (...args: unknown[]) => requireAuthMock(...args),
}))
vi.mock('@/lib/company/context', () => ({
  getActiveCompanyId: vi.fn().mockResolvedValue('company-1'),
  requireCompanyId: vi.fn().mockResolvedValue('company-1'),
}))
const requireWritePermissionMock = vi.fn()
vi.mock('@/lib/auth/require-write', () => ({
  requireWritePermission: (...args: unknown[]) => requireWritePermissionMock(...args),
}))
const offerMock = vi.fn()
vi.mock('@/lib/grants/offer', () => ({
  grantOfferAfterApproval: (...args: unknown[]) => offerMock(...args),
}))

import { POST } from '../route'

const OPERATION = '22222222-2222-4222-8222-222222222222'

function call(body: unknown) {
  return POST(
    new Request('http://localhost/api/grants/offer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    { params: Promise.resolve({}) },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  reset()
  requireAuthMock.mockResolvedValue({ user: { id: 'user-1' }, supabase: mockSupabase, error: null })
  requireWritePermissionMock.mockResolvedValue({ ok: true })
})

describe('POST /api/grants/offer', () => {
  it('returns 401 when not authenticated', async () => {
    requireAuthMock.mockResolvedValue({ user: null, supabase: mockSupabase, error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) })
    expect((await call({ operation_id: OPERATION })).status).toBe(401)
  })

  it('returns 400 without an operation id that is a uuid', async () => {
    expect((await call({})).status).toBe(400)
    expect((await call({ operation_id: 'x' })).status).toBe(400)
    expect(offerMock).not.toHaveBeenCalled()
  })

  it('answers with the offer for the approved proposal of the active company and the signed-in person', async () => {
    offerMock.mockResolvedValue({ ask: false })
    const res = await call({ operation_id: OPERATION })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ data: { ask: false } })
    expect(offerMock).toHaveBeenCalledWith(mockSupabase, { companyId: 'company-1', userId: 'user-1', operationId: OPERATION })
  })
})

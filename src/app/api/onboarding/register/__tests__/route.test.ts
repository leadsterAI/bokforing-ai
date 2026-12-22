import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('server-only', () => ({}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(),
  createServiceClient: vi.fn(),
}))

const lookup = vi.fn()
const search = vi.fn()
const provider = { name: 'fixture', lookup, search }
let configured = true
vi.mock('@/lib/register/provider', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/register/provider')>()
  return { ...actual, registerProvider: vi.fn(() => (configured ? provider : null)) }
})

import { createClient } from '@/lib/supabase/server'
import { hashPersonalNumber } from '@/lib/auth/bankid'
import { POST } from '../route'

const mockCreateClient = vi.mocked(createClient)

// Synthetic numbers: made-up 559100-06xx and Skatteverket's test personnummer 900101-2385.
function buildSupabase(user: { id: string } | null) {
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user } }),
      mfa: { listFactors: async () => ({ data: { all: [], totp: [], phone: [] }, error: null }) },
    },
    from: vi.fn(() => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
    })),
  }
}

function post(body: unknown) {
  return new Request('http://localhost/api/onboarding/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const company = { orgNumber: '5591000624', name: 'Exempelbolaget Sextiotre AB', entityType: 'aktiebolag' }

beforeEach(() => {
  vi.clearAllMocks()
  configured = true
  mockCreateClient.mockResolvedValue(buildSupabase({ id: 'user-1' }) as never)
})

describe('POST /api/onboarding/register', () => {
  it('answers 401 without a signed-in person', async () => {
    mockCreateClient.mockResolvedValue(buildSupabase(null) as never)
    const res = await POST(post({ kind: 'lookup', orgNumber: '559100-0624' }))
    expect(res.status).toBe(401)
    expect(lookup).not.toHaveBeenCalled()
  })

  it('looks a valid number up in its ten-digit form', async () => {
    lookup.mockResolvedValue({ status: 'found', company })
    const res = await POST(post({ kind: 'lookup', orgNumber: '559100-0624' }))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'found', company })
    expect(lookup).toHaveBeenCalledWith('5591000624', expect.anything())
    expect(res.headers.get('Cache-Control')).toBe('no-store')
  })

  it('refuses a number with a wrong check digit without asking the register', async () => {
    const res = await POST(post({ kind: 'lookup', orgNumber: '559100-0625' }))
    expect(await res.json()).toEqual({ status: 'invalid' })
    expect(lookup).not.toHaveBeenCalled()
  })

  it('says not_configured when no register is set up here', async () => {
    configured = false
    const res = await POST(post({ kind: 'lookup', orgNumber: '559100-0624' }))
    expect(await res.json()).toEqual({ status: 'unavailable', reason: 'not_configured' })
    const searched = await POST(post({ kind: 'search', query: 'Exempel' }))
    expect(await searched.json()).toEqual({ status: 'unavailable', reason: 'not_configured' })
  })

  it("never offers someone else's enskild firma by name", async () => {
    search.mockResolvedValue({
      status: 'found',
      hits: [
        { orgNumber: '5591000624', name: 'Exempelbolaget AB', city: 'Stockholm', entityType: 'aktiebolag', legalFormName: 'Aktiebolag' },
        { orgNumber: '9001012385', name: 'Exempel Snickeri', city: 'Uppsala', entityType: 'enskild_firma', legalFormName: 'Enskild firma' },
      ],
    })
    const res = await POST(post({ kind: 'search', query: 'Exempel' }))
    const body = await res.json()
    expect(body.status).toBe('found')
    expect(body.hits.map((h: { orgNumber: string }) => h.orgNumber)).toEqual(['5591000624'])
    expect(JSON.stringify(body)).not.toContain('9001012385')
  })

  it('says when a name matched only enskilda firmor it does not offer, never their numbers', async () => {
    search.mockResolvedValue({
      status: 'found',
      hits: [{ orgNumber: '9001012385', name: 'Exempel Snickeri', city: 'Uppsala', entityType: 'enskild_firma', legalFormName: 'Enskild firma' }],
    })
    const body = await (await POST(post({ kind: 'search', query: 'Exempel Snickeri' }))).json()
    expect(body).toEqual({ status: 'not_found', soleTradersOnly: true })
  })

  it("offers the person's own enskild firma (their BankID personnummer, e-mail confirmed)", async () => {
    const own = hashPersonalNumber('199001012385')
    mockCreateClient.mockResolvedValue({
      ...buildSupabase({ id: 'user-1' }),
      from: vi.fn(() => ({
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { personal_number_hash: own, email_verified_at: '2026-12-01T00:00:00Z' }, error: null }) }) }),
      })),
    } as never)
    search.mockResolvedValue({
      status: 'found',
      hits: [{ orgNumber: '9001012385', name: 'Exempel Snickeri', city: 'Uppsala', entityType: 'enskild_firma', legalFormName: 'Enskild firma' }],
    })
    const body = await (await POST(post({ kind: 'search', query: 'Exempel' }))).json()
    expect(body).toEqual({ status: 'found', hits: [expect.objectContaining({ orgNumber: '9001012385' })] })
  })

  it('does not search numbers or short words', async () => {
    expect(await (await POST(post({ kind: 'search', query: '5591' }))).json()).toEqual({ status: 'not_found' })
    expect(await (await POST(post({ kind: 'search', query: 'Ex' }))).json()).toEqual({ status: 'not_found' })
    // A number pasted with an en dash or a minus sign is a number too.
    expect(await (await POST(post({ kind: 'search', query: '900101\u20132385' }))).json()).toEqual({ status: 'not_found' })
    expect(await (await POST(post({ kind: 'search', query: '900101\u22122385' }))).json()).toEqual({ status: 'not_found' })
    expect(search).not.toHaveBeenCalled()
  })

  it('lists a name that starts with the search first, from a wider page of the register', async () => {
    search.mockResolvedValue({
      status: 'found',
      hits: [
        { orgNumber: '5591000624', name: 'TaktExempel i Perserud AB', city: 'Arvika', entityType: 'aktiebolag', legalFormName: 'Aktiebolag' },
        { orgNumber: '5591000632', name: 'Exempel Produktion AB', city: 'Stockholm', entityType: 'aktiebolag', legalFormName: 'Aktiebolag' },
      ],
    })
    const body = await (await POST(post({ kind: 'search', query: 'exempel' }))).json()
    expect(body.hits.map((h: { name: string }) => h.name)).toEqual(['Exempel Produktion AB', 'TaktExempel i Perserud AB'])
    expect(search).toHaveBeenCalledWith('exempel', expect.objectContaining({ limit: 20 }))
  })

  it('holds one person to a few calls a minute', async () => {
    mockCreateClient.mockResolvedValue(buildSupabase({ id: 'user-burst' }) as never)
    lookup.mockResolvedValue({ status: 'not_found' })
    const answers = []
    for (let i = 0; i < 11; i++) answers.push(await (await POST(post({ kind: 'lookup', orgNumber: '559100-0624' }))).json())
    expect(answers.slice(0, 10).every((a) => a.status === 'not_found')).toBe(true)
    expect(answers[10]).toEqual({ status: 'unavailable', reason: 'rate_limited' })
    expect(lookup).toHaveBeenCalledTimes(10)
  })

  it('answers 400 to anything else', async () => {
    expect((await POST(post({ kind: 'other' }))).status).toBe(400)
  })
})

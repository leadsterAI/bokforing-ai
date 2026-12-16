import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { claimsPinnedToAuthServer, resetDeclaredAuthIssuer, verifiedSessionAal } from '../claims'

const CLAIMS = {
  iss: 'https://project.supabase.co/auth/v1',
  sub: 'user-1',
  aud: 'authenticated',
  exp: 9999999999,
  iat: 0,
  role: 'authenticated',
  aal: 'aal2',
  session_id: 'sess-1',
}

function openidConfiguration(issuer: string) {
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
    new Response(JSON.stringify({ issuer }), { status: 200, headers: { 'content-type': 'application/json' } }),
  )
}

function clientWith(claims: Record<string, unknown>) {
  return { auth: { getClaims: vi.fn().mockResolvedValue({ data: { claims }, error: null }) } } as never
}

describe('claimsPinnedToAuthServer', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://project.supabase.co/')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    resetDeclaredAuthIssuer()
  })

  it('pins a token signed with the project URL without asking the auth server', async () => {
    const fetchMock = openidConfiguration('http://127.0.0.1:54321/auth/v1')
    vi.stubGlobal('fetch', fetchMock)

    expect(await claimsPinnedToAuthServer(CLAIMS)).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('pins a token signed with the issuer the auth server declares, and asks once', async () => {
    const fetchMock = openidConfiguration('http://127.0.0.1:54321/auth/v1/')
    vi.stubGlobal('fetch', fetchMock)
    const claims = { ...CLAIMS, iss: 'http://127.0.0.1:54321/auth/v1' }

    expect(await claimsPinnedToAuthServer(claims)).toBe(true)
    expect(await claimsPinnedToAuthServer(claims)).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'https://project.supabase.co/auth/v1/.well-known/openid-configuration',
    )
  })

  it('refuses any other issuer', async () => {
    vi.stubGlobal('fetch', openidConfiguration('http://127.0.0.1:54321/auth/v1'))

    expect(await claimsPinnedToAuthServer({ ...CLAIMS, iss: 'https://evil.example.com/auth/v1' })).toBe(false)
    const { iss: _iss, ...withoutIssuer } = CLAIMS
    expect(await claimsPinnedToAuthServer(withoutIssuer as never)).toBe(false)
  })

  it('refuses the declared issuer on a token that is not an end-user access token', async () => {
    const fetchMock = openidConfiguration('http://127.0.0.1:54321/auth/v1')
    vi.stubGlobal('fetch', fetchMock)

    expect(
      await claimsPinnedToAuthServer({ ...CLAIMS, iss: 'http://127.0.0.1:54321/auth/v1', aud: 'service' }),
    ).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('stays strict when the document cannot be read, and asks again only after a minute', async () => {
    vi.useFakeTimers()
    try {
      const fetchMock = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response('nope', { status: 404 }))
      vi.stubGlobal('fetch', fetchMock)
      const claims = { ...CLAIMS, iss: 'http://127.0.0.1:54321/auth/v1' }

      expect(await claimsPinnedToAuthServer(claims)).toBe(false)
      expect(await claimsPinnedToAuthServer(claims)).toBe(false)
      expect(fetchMock).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(61_000)
      fetchMock.mockImplementation(async () =>
        new Response(JSON.stringify({ issuer: 'http://127.0.0.1:54321/auth/v1' }), { status: 200 }),
      )
      expect(await claimsPinnedToAuthServer(claims)).toBe(true)
      expect(fetchMock).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('verifiedSessionAal', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://project.supabase.co')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    resetDeclaredAuthIssuer()
  })

  it('reads aal2 from a token signed with the declared issuer (a person who just typed the code)', async () => {
    vi.stubGlobal('fetch', openidConfiguration('http://127.0.0.1:54321/auth/v1'))

    expect(await verifiedSessionAal(clientWith({ ...CLAIMS, iss: 'http://127.0.0.1:54321/auth/v1' }))).toBe('aal2')
  })

  it('fails closed for a token from another issuer', async () => {
    vi.stubGlobal('fetch', openidConfiguration('http://127.0.0.1:54321/auth/v1'))

    expect(await verifiedSessionAal(clientWith({ ...CLAIMS, iss: 'https://evil.example.com/auth/v1' }))).toBeNull()
  })
})

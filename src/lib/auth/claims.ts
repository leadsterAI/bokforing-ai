import type { JwtPayload, SupabaseClient, User } from '@supabase/supabase-js'

/**
 * Local JWT claims to a User: shared by the API route guard (require-auth),
 * the dashboard request context and, once adopted, the auth proxy.
 *
 * getClaims() verifies signature and expiry locally against the cached JWKS
 * (asymmetric signing keys; HS256 projects fall back to a server call inside
 * getClaims itself). These helpers add the pinning and the User mapping.
 */

/**
 * Defense-in-depth pinning on top of getClaims' signature/expiry verification:
 * the token must come from THIS project's auth server (iss) and be an
 * end-user access token (aud 'authenticated'; anonymous sign-ins share it).
 * A mismatch is not treated as unauthenticated: callers fall back to the
 * server-side getUser() check, which is authoritative.
 */
export function claimsPinned(claims: JwtPayload): boolean {
  const supabaseUrl = configuredSupabaseUrl()
  // Without a configured URL (unit tests) there is nothing to pin against.
  const issOk = !supabaseUrl || claims.iss === `${supabaseUrl}/auth/v1`
  return issOk && audienceAuthenticated(claims)
}

function configuredSupabaseUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '')
}

function audienceAuthenticated(claims: JwtPayload): boolean {
  const aud = claims.aud
  return Array.isArray(aud) ? aud.includes('authenticated') : aud === 'authenticated'
}

/**
 * claimsPinned, also accepting the issuer this project's auth server names
 * itself in its own OpenID configuration. Hosted Supabase signs with the
 * public URL, so the first check passes there and nothing is fetched. A
 * self-hosted auth server may sign with its internal address instead (the
 * Supabase CLI writes http://127.0.0.1:<port>/auth/v1): every token then
 * failed the pinning, and the MFA gates, which fail closed, sent a person who
 * had just typed a correct code back to /mfa/verify for good. The document
 * comes from NEXT_PUBLIC_SUPABASE_URL, the same server getClaims() takes its
 * signing keys from, so it trusts nothing new: the token must still come from
 * THIS project's auth server.
 */
export async function claimsPinnedToAuthServer(claims: JwtPayload): Promise<boolean> {
  if (claimsPinned(claims)) return true
  if (!audienceAuthenticated(claims) || typeof claims.iss !== 'string') return false
  const declared = await declaredAuthIssuer()
  return declared !== null && claims.iss.replace(/\/+$/, '') === declared
}

const DECLARED_ISSUER_TTL_MS = 10 * 60_000
const DECLARED_ISSUER_RETRY_MS = 60_000
let declaredIssuer: { value: string | null; until: number } | null = null
let declaredIssuerLookup: Promise<string | null> | null = null

/**
 * The `issuer` of {NEXT_PUBLIC_SUPABASE_URL}/auth/v1/.well-known/openid-configuration,
 * kept for ten minutes (a minute when it could not be read, so a down auth
 * server is not asked on every request). Null without a configured URL or a
 * readable document, which leaves the pinning as strict as before.
 */
export async function declaredAuthIssuer(): Promise<string | null> {
  const supabaseUrl = configuredSupabaseUrl()
  if (!supabaseUrl) return null
  if (declaredIssuer && declaredIssuer.until > Date.now()) return declaredIssuer.value
  declaredIssuerLookup ??= (async () => {
    let value: string | null = null
    try {
      const response = await fetch(`${supabaseUrl}/auth/v1/.well-known/openid-configuration`, {
        signal: AbortSignal.timeout(3000),
      })
      if (response.ok) {
        const body = (await response.json()) as { issuer?: unknown }
        if (typeof body.issuer === 'string' && body.issuer) value = body.issuer.replace(/\/+$/, '')
      } else {
        console.warn('[auth] the auth server\'s OpenID configuration answered', response.status)
      }
    } catch (error) {
      // Unreadable: pin against the configured URL alone.
      console.warn('[auth] the auth server\'s OpenID configuration could not be read:', String(error))
    }
    declaredIssuer = { value, until: Date.now() + (value ? DECLARED_ISSUER_TTL_MS : DECLARED_ISSUER_RETRY_MS) }
    return value
  })().finally(() => {
    declaredIssuerLookup = null
  })
  return declaredIssuerLookup
}

/** Forgets the cached issuer (tests). */
export function resetDeclaredAuthIssuer(): void {
  declaredIssuer = null
  declaredIssuerLookup = null
}

/**
 * Maps verified JWT claims onto the User subset server code actually consumes
 * (id, email, is_anonymous, app_metadata, user_metadata, role, phone).
 *
 * Server-only fields (identities, factors, created_at timestamps) are absent
 * from the token and verified unused by any route (2026-07-23 audit);
 * created_at is set to '' only to satisfy the type.
 */
export function userFromClaims(claims: JwtPayload): User {
  return {
    id: claims.sub,
    aud: Array.isArray(claims.aud) ? (claims.aud[0] ?? 'authenticated') : (claims.aud ?? 'authenticated'),
    role: claims.role,
    email: claims.email,
    phone: claims.phone,
    app_metadata: claims.app_metadata ?? {},
    user_metadata: claims.user_metadata ?? {},
    is_anonymous: claims.is_anonymous ?? false,
    created_at: '',
  }
}

/**
 * The session's assurance level from the signature-verified, iss/aud-pinned
 * access token claims; null on any failure, so callers fail closed. Same
 * source the proxy's MFA gate uses (never the cookie's session object).
 */
export async function verifiedSessionAal(supabase: Pick<SupabaseClient, 'auth'>): Promise<string | null> {
  if (typeof supabase.auth.getClaims !== 'function') return null
  try {
    const { data, error } = await supabase.auth.getClaims()
    const claims = data?.claims
    if (error || !claims || !(await claimsPinnedToAuthServer(claims))) return null
    return typeof claims.aal === 'string' ? claims.aal : null
  } catch {
    // Fails closed, as the docstring says: null is never aal2, so every
    // caller treats a claims read that throws as a session without MFA.
    return null
  }
}

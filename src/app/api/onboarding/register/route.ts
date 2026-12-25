import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/require-auth'
import { usesPersonnummerAsOrgNumber } from '@/lib/company/entity-type'
import { registerProvider, takeRegisterCall } from '@/lib/register/provider'
import { rankHitsByName } from '@/lib/register/rank'
import { addressCase } from '@/lib/register/answers'
import { REGISTER_SEARCH_MAX, REGISTER_SEARCH_MIN_CHARS, type RegisterHit } from '@/lib/register/types'
import { offerableSearchHits, ownPersonalNumberHash } from '@/lib/company-lookup/own-firm'
import { normalizeOrgNumber } from '@/lib/invariants/org-number'
import { readOrgFieldText } from '@/lib/onboarding-journey/org-number-hint'

/**
 * POST /api/onboarding/register: the way in's one register door.
 *
 *   { kind: 'lookup', orgNumber }  the company behind an org number
 *   { kind: 'search', query }      companies whose name matches, to pick from
 *
 * The register's key stays here; the browser only ever calls this route. An
 * enskild firma's org number is the owner's personnummer, so it travels in
 * the body only and nothing here logs it. The name search never offers
 * someone else's enskild firma (offerableSearchHits): a name is no proof of
 * whose firm it is, and the hit would hand over their personnummer.
 *
 * Without a register set up here every answer is
 * { status: 'unavailable', reason: 'not_configured' } and the page asks for
 * what the register would have filled.
 */
export const dynamic = 'force-dynamic'

/** Rows asked of the register for one name search (the provider's most), before ranking. */
const REGISTER_SEARCH_FETCH = 20

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const { user, supabase, error } = await requireAuth()
  if (error) return error

  const body = (await request.json().catch(() => null)) as { kind?: unknown; orgNumber?: unknown; query?: unknown } | null
  if (!body || (body.kind !== 'lookup' && body.kind !== 'search')) {
    return json({ status: 'invalid' }, 400)
  }

  const provider = registerProvider()

  if (body.kind === 'lookup') {
    const key = typeof body.orgNumber === 'string' ? normalizeOrgNumber(body.orgNumber) : null
    if (!key) return json({ status: 'invalid' })
    if (!provider) return json({ status: 'unavailable', reason: 'not_configured' })
    if (!takeRegisterCall(user.id, 'lookup')) return json({ status: 'unavailable', reason: 'rate_limited' })
    return json(await provider.lookup(key, { signal: request.signal }))
  }

  const query = typeof body.query === 'string' ? body.query.trim().slice(0, 120) : ''
  // A number is never searched as a name (an enskild firma's is a
  // personnummer), also one pasted with an en dash or a minus sign.
  if (query.length < REGISTER_SEARCH_MIN_CHARS || /^[\d\s+-]+$/.test(readOrgFieldText(query))) return json({ status: 'not_found' })
  if (!provider) return json({ status: 'unavailable', reason: 'not_configured' })
  if (!takeRegisterCall(user.id, 'search')) return json({ status: 'unavailable', reason: 'rate_limited' })
  // The register lists by revenue: a wider page of it, so the name that
  // starts with what was typed is among the rows ranked first.
  const [found, ownHash] = await Promise.all([
    provider.search(query, { signal: request.signal, limit: REGISTER_SEARCH_FETCH }),
    ownPersonalNumberHash(supabase, user.id),
  ])
  if (found.status !== 'found') return json(found)
  const offerable = offerableSearchHits<RegisterHit>(
    found.hits,
    (hit) => ({ orgNumber: hit.orgNumber, legalForm: hit.entityType && usesPersonnummerAsOrgNumber(hit.entityType) ? 'EF' : hit.legalFormName }),
    ownHash,
  )
  // bokföring.ai: a register's capitals ("GÖTEBORG") read as the review writes them, whichever register answered.
  const hits = rankHitsByName(query, offerable)
    .slice(0, REGISTER_SEARCH_MAX)
    .map((hit) => (hit.city ? { ...hit, city: addressCase(hit.city) ?? hit.city } : hit))
  if (hits.length > 0) return json({ status: 'found', hits })
  // Only someone's enskild firma matched: said, so the page never claims the
  // register does not know the name (a sole trader finds their own by number).
  return json(found.hits.length > 0 ? { status: 'not_found', soleTradersOnly: true } : { status: 'not_found' })
}

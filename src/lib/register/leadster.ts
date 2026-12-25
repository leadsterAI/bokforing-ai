import type { EntityType } from '@/types'
import { mapSetupEntityType } from '@/lib/company-lookup/entity-type-map'
import { formFromScbCode } from './forms'
import { normalizeOrgNumber, orgNumberKey } from '@/lib/invariants/org-number'
import {
  REGISTER_SEARCH_MAX,
  type RegisterCompany,
  type RegisterHit,
  type RegisterLookup,
  type RegisterProvider,
  type RegisterSearch,
  type RegisterUnavailable,
} from './types'

/**
 * Leadster (leadster.ai): our own copy of the Swedish company register, one
 * POST per company (/api/v1/companies) and a name search (/api/v1/search
 * with keywords, one row per company). The key stays on the server.
 *
 * Privacy: an enskild firma's org number is the owner's personnummer. It goes
 * to Leadster in a POST body only, never in a URL, and nothing here logs a
 * number or a body.
 */

export const LEADSTER_BASE = 'https://leadster.ai/api/v1'
const LOOKUP_TIMEOUT_MS = 8000
const SEARCH_TIMEOUT_MS = 5000

type Json = Record<string, unknown>

function obj(value: unknown): Json | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : null
}

function str(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function bool(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function isoDate(value: unknown): string | null {
  const s = str(value)
  return s && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null
}

/** The form, from the register's common name, its name, then its code; null when this app does not set it up. */
export function leadsterEntityType(legalForm: unknown): EntityType | null {
  const form = obj(legalForm)
  if (!form) return mapSetupEntityType(str(legalForm))
  for (const label of [str(form.commonName), str(form.name)]) {
    const mapped = mapSetupEntityType(label)
    if (mapped) return mapped
  }
  return formFromScbCode(str(form.code))
}

function legalFormName(legalForm: unknown): string | null {
  const form = obj(legalForm)
  if (!form) return str(legalForm)
  return str(form.commonName) ?? str(form.name)
}

/** One company of /api/v1/companies, or null when the row cannot be read. */
export function parseLeadsterCompany(raw: unknown): RegisterCompany | null {
  const row = obj(raw)
  if (!row) return null
  const orgNumber = orgNumberKey(str(row.orgNumber) ?? str(row.orgNr))
  const name = str(row.name)
  if (!orgNumber || !name) return null
  const address = obj(row.address)
  const financials = obj(row.financials)
  const registrations = obj(row.registrations)
  const industries = Array.isArray(row.industries) ? row.industries : []
  const street = address ? str(address.street) : null
  const postalCode = address ? str(address.postalCode) : null
  const city = address ? str(address.city) : null
  const coAddress = address ? str(address.coAddress) : null
  return {
    orgNumber,
    name,
    entityType: leadsterEntityType(row.legalForm),
    legalFormName: legalFormName(row.legalForm),
    active: bool(row.active) ?? true,
    statusLabel: str(row.status),
    address: street || postalCode || city ? { street, postalCode, city, coAddress } : null,
    municipality: str(row.municipality),
    registrationDate: isoDate(row.registrationDate),
    startDate: isoDate(row.startDate),
    industries: industries
      .map((i) => obj(i))
      .filter((i): i is Json => !!i && !!str(i.code))
      .map((i) => ({ code: str(i.code) as string, name: str(i.name) ?? '' })),
    registrations: {
      vat: registrations ? bool(registrations.vat) : null,
      fTax: registrations ? bool(registrations.fTax) : null,
      employer: registrations ? bool(registrations.employer) : null,
    },
    fiscalYearEnd: financials ? isoDate(financials.fiscalYearEnd) : null,
    revenueSek: financials ? num(financials.revenueSek) : null,
    revenueBand: financials ? str(financials.revenueBand) : null,
    website: str(row.website),
  }
}

/**
 * One row of /api/v1/search (view "companies"). Read loosely: the town is the
 * address's city, else the register's municipality.
 */
export function parseLeadsterHit(raw: unknown): RegisterHit | null {
  // A company row, or a row that carries its company beside its people.
  const outer = obj(raw)
  const row = outer && obj(outer.company) ? obj(outer.company) : outer
  if (!row) return null
  const orgNumber = orgNumberKey(str(row.orgNumber) ?? str(row.orgNr))
  const name = str(row.name) ?? str(row.companyName)
  if (!orgNumber || !name) return null
  const address = obj(row.address)
  return {
    orgNumber,
    name,
    city: (address ? str(address.city) : null) ?? str(row.city) ?? str(row.postalTown) ?? str(row.municipality),
    entityType: leadsterEntityType(row.legalForm),
    legalFormName: legalFormName(row.legalForm),
  }
}

/** bokföring.ai: a body that names an error and carries no rows (a refused key answered with 200). */
function saysError(body: unknown): boolean {
  const root = obj(body)
  if (!root || rowsOf(body).length > 0) return false
  return typeof root.error === 'string' || !!obj(root.error) || root.ok === false || root.success === false
}

function rowsOf(body: unknown): unknown[] {
  const root = obj(body)
  if (!root) return []
  for (const key of ['companies', 'results', 'rows']) {
    const rows = root[key]
    if (Array.isArray(rows)) return rows
  }
  return []
}

function failure(status: number): RegisterUnavailable {
  // bokföring.ai: a refused key (401 "Unknown, revoked or expired API key.",
  // 403) is the register failing as it is set up here, never "no register":
  // the way in then says the register is not answering (Rasmus, 25 Dec, whose
  // number read as unknown while the key was refused).
  if (status === 429) return 'rate_limited'
  return 'error'
}

async function post(
  fetchImpl: typeof fetch,
  apiKey: string,
  path: string,
  body: Json,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<{ ok: true; body: unknown } | { ok: false; reason: RegisterUnavailable }> {
  const timer = new AbortController()
  const timeout = setTimeout(() => timer.abort(), timeoutMs)
  const onAbort = () => timer.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    const res = await fetchImpl(`${LEADSTER_BASE}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal: timer.signal,
      cache: 'no-store',
    })
    if (!res.ok) return { ok: false, reason: failure(res.status) }
    return { ok: true, body: await res.json() }
  } catch (err) {
    return { ok: false, reason: (err as Error)?.name === 'AbortError' ? 'timeout' : 'error' }
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', onAbort)
  }
}

export function createLeadsterProvider(opts: { apiKey: string; fetch?: typeof fetch }): RegisterProvider {
  const fetchImpl = opts.fetch ?? fetch
  return {
    name: 'leadster',
    async lookup(orgNumber, lookupOpts): Promise<RegisterLookup> {
      const key = normalizeOrgNumber(orgNumber)
      if (!key) return { status: 'not_found' }
      const answer = await post(
        fetchImpl,
        opts.apiKey,
        '/companies',
        { orgNumbers: [key], includeHistory: false, peoplePerCompany: 0 },
        LOOKUP_TIMEOUT_MS,
        lookupOpts?.signal,
      )
      if (!answer.ok) return { status: 'unavailable', reason: answer.reason }
      // An error said in a 200 answer, with no rows, is no answer about the number.
      if (saysError(answer.body)) return { status: 'unavailable', reason: 'error' }
      const company = rowsOf(answer.body)
        .map(parseLeadsterCompany)
        .find((c): c is RegisterCompany => !!c && c.orgNumber === key)
      return company ? { status: 'found', company } : { status: 'not_found' }
    },
    async search(query, searchOpts): Promise<RegisterSearch> {
      const words = query.trim().split(/\s+/).filter(Boolean).slice(0, 5)
      if (words.length === 0) return { status: 'not_found' }
      const limit = Math.min(searchOpts?.limit ?? REGISTER_SEARCH_MAX, 20)
      const answer = await post(
        fetchImpl,
        opts.apiKey,
        '/search',
        {
          // Leadster's own advice: company names are searched with keywords.
          keywords: [words.join(' ')],
          view: 'companies',
          peoplePerCompany: 1,
          hasEmail: false,
          isActive: true,
          limit,
          showOnDashboard: false,
        },
        SEARCH_TIMEOUT_MS,
        searchOpts?.signal,
      )
      if (!answer.ok) return { status: 'unavailable', reason: answer.reason }
      if (saysError(answer.body)) return { status: 'unavailable', reason: 'error' }
      const hits = rowsOf(answer.body)
        .map(parseLeadsterHit)
        .filter((h): h is RegisterHit => !!h)
        .slice(0, limit)
      return hits.length > 0 ? { status: 'found', hits } : { status: 'not_found' }
    },
  }
}

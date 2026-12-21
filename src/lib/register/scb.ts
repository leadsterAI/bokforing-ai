import { createScbClient, type ScbCandidate, type ScbClient } from '@/lib/parties/scb/client'
import type { ScbConfig } from '@/lib/parties/scb/config'
import type { ScbFact } from '@/lib/parties/scb/map'
import { isLegalPersonOrgNumber, normalizeOrgNumber, orgNumberKey } from '@/lib/invariants/org-number'
import { formFromScbCode } from './forms'
import {
  REGISTER_SEARCH_MAX,
  type RegisterCompany,
  type RegisterHit,
  type RegisterLookup,
  type RegisterProvider,
  type RegisterSearch,
} from './types'

/**
 * SCB's Företagsregister as the way in's register, beside Leadster
 * (./leadster.ts). Reached with SCB's client certificate (lib/parties/scb).
 * SCB looks up legal persons only: a personnummer (an enskild firma) is not
 * sent there, and the way in asks for that firm by hand.
 *
 * SCB knows no räkenskapsår and no exact revenue: the way in defaults those
 * (the calendar year; the momsperiod from SCB's turnover band when it has one).
 */

type Coded = { code?: string; label?: string }

function factValue(facts: ScbFact[], field: string): unknown {
  return facts.find((f) => f.field === field)?.value
}

function code(facts: ScbFact[], field: string): string | null {
  const v = factValue(facts, field) as Coded | undefined
  return v && typeof v.code === 'string' ? v.code : null
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

/** A register's yes or no from SCB's status codes; null when SCB has no column for it. */
function registered(statusCode: string | null, yes: string[]): boolean | null {
  if (statusCode === null) return null
  return yes.includes(statusCode)
}

/** One company from SCB's facts for it (factsFromScbCompany), or null without a name. */
export function registerCompanyFromScbFacts(orgNumber: string, facts: ScbFact[]): RegisterCompany | null {
  const key = orgNumberKey(orgNumber)
  const name = text(factValue(facts, 'legal_name'))
  if (!key || !name) return null
  const legalForm = factValue(facts, 'legal_form') as Coded | undefined
  const address = factValue(facts, 'postal_address') as { street?: string | null; co?: string | null; postal_code?: string | null; city?: string | null } | undefined
  const seat = factValue(facts, 'seat') as { municipality?: string | null } | undefined
  const industry = factValue(facts, 'industry') as { code?: string; label?: string | null } | undefined
  const turnover = factValue(facts, 'turnover_band') as { label?: string | null } | undefined
  const street = text(address?.street)
  const postalCode = text(address?.postal_code)
  const city = text(address?.city)
  const status = code(facts, 'company_status')
  return {
    orgNumber: key,
    name,
    entityType: formFromScbCode(legalForm?.code ?? null),
    legalFormName: text(legalForm?.label),
    // 9 is "Ej verksamt"; 0 ("Har aldrig varit verksamt") is a new company
    // that has not started yet, not a ceased one.
    active: status !== '9',
    address: street || postalCode || city ? { street, postalCode, city, coAddress: text(address?.co) } : null,
    municipality: text(seat?.municipality),
    registrationDate: text(factValue(facts, 'registered_at')),
    startDate: text(factValue(facts, 'active_since')),
    industries: industry?.code ? [{ code: industry.code, name: industry.label ?? '' }] : [],
    registrations: {
      vat: registered(code(facts, 'vat_registration'), ['1', '3']),
      fTax: registered(code(facts, 'f_tax'), ['1']),
      employer: registered(code(facts, 'employer_registration'), ['1', '2', '3', '4']),
    },
    fiscalYearEnd: null,
    revenueSek: null,
    revenueBand: text(turnover?.label),
    website: null,
  }
}

function hitFrom(candidate: ScbCandidate): RegisterHit | null {
  const key = orgNumberKey(candidate.orgNumber)
  if (!key) return null
  return {
    orgNumber: key,
    name: candidate.name,
    city: candidate.city,
    entityType: formFromScbCode(candidate.legalFormCode),
    legalFormName: candidate.legalForm,
  }
}

export function createScbRegisterProvider(opts: { config?: ScbConfig; client?: ScbClient }): RegisterProvider {
  const client = opts.client ?? createScbClient(opts.config as ScbConfig)
  return {
    name: 'scb',
    async lookup(orgNumber): Promise<RegisterLookup> {
      const key = normalizeOrgNumber(orgNumber)
      if (!key) return { status: 'not_found' }
      // A personnummer is not SCB's to look up: the firm is asked by hand
      // (the name search goes on working).
      if (!isLegalPersonOrgNumber(key)) return { status: 'unavailable', reason: 'not_supported' }
      try {
        const result = await client.lookupByOrgNumber(key)
        const company = result.found ? registerCompanyFromScbFacts(key, result.facts) : null
        return company ? { status: 'found', company } : { status: 'not_found' }
      } catch {
        return { status: 'unavailable', reason: 'error' }
      }
    },
    async search(query, searchOpts): Promise<RegisterSearch> {
      try {
        const result = await client.searchByName(query, { includeSoleTraders: true })
        const hits = result.candidates
          .map(hitFrom)
          .filter((h): h is RegisterHit => !!h)
          .slice(0, searchOpts?.limit ?? REGISTER_SEARCH_MAX)
        return hits.length > 0 ? { status: 'found', hits } : { status: 'not_found' }
      } catch {
        return { status: 'unavailable', reason: 'error' }
      }
    },
  }
}

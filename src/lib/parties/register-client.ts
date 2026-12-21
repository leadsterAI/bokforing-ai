import 'server-only'
import { addressCase } from '@/lib/register/answers'
import { registerProvider, takeRegisterCall } from '@/lib/register/provider'
import { rankHitsByName } from '@/lib/register/rank'
import type { RegisterCompany, RegisterProvider } from '@/lib/register/types'
import { createScbClient, type ScbCandidate, type ScbClient, type ScbLookupResult, type ScbSearchResult } from './scb/client'
import { isScbConfigured, scbConfigFromEnv } from './scb/config'
import type { ScbFact } from './scb/map'
import { toPeOrgNr } from './scb/org-number'
import { isLegalPersonOrgNumber } from '@/lib/invariants/org-number'
import { displayNameFromRegistry } from './registry-name'

/**
 * The register the parties block reads (the customer and supplier forms'
 * lookup, a party's Hämta uppgifter and its name picker): SCB's own client
 * where its certificate is set up, otherwise our register (lib/register,
 * Leadster, LEADSTER_API_KEY), which holds the same Företagsregistret and
 * answers here in SCB's shape: the same facts (source registry_scb, the
 * reference saying it came through our register), so every reader of the
 * facts works unchanged. Null when neither is set up.
 */
export type PartyRegisterClient = Pick<ScbClient, 'lookupByOrgNumber' | 'searchByName'>

export function partyRegisterClient(env: NodeJS.ProcessEnv = process.env): PartyRegisterClient | null {
  if (isScbConfigured(env)) return createScbClient(scbConfigFromEnv(env))
  const provider = registerProvider(env)
  return provider ? registerAsPartyClient(provider) : null
}

/** Whether a party register is set up here (the routes answer 503 before anything else when not). */
export function partyRegisterConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return isScbConfigured(env) || registerProvider(env) !== null
}

/**
 * One call of a signed-in person through our register: a few a minute
 * (lib/register takeRegisterCall). SCB's own client has its own limits.
 */
export function takePartyRegisterCall(userId: string, env: NodeJS.ProcessEnv = process.env): boolean {
  return isScbConfigured(env) || takeRegisterCall(userId, 'party')
}

// SCB codes its registrations 1 (registered) and 0/9 (never, deregistered);
// our register says yes or no, so a no carries a code of its own.
const NO = 'nej'

function registration(field: string, value: boolean | null, yes: string, no: string): ScbFact | null {
  if (value === null) return null
  return { field, value: value ? { code: '1', label: yes } : { code: NO, label: no } }
}

/** The c/o line holds a name: "c/o Pronordic Admin AB" (our register gives the name alone). */
function coName(value: string | null | undefined): string | null {
  const name = value?.replace(/^\s*c\/o\s*/i, '').trim()
  return name ? `c/o ${displayNameFromRegistry(name)}` : null
}

/** A company of our register as the facts SCB's client records (lib/parties/scb/map.ts factsFromScbCompany). Pure. */
export function factsFromRegister(company: RegisterCompany): ScbFact[] {
  const reference = { via: 'leadster', layout: null }
  const out: ScbFact[] = []
  const push = (fact: ScbFact | null) => {
    if (fact) out.push({ ...fact, reference })
  }
  push({ field: 'legal_name', value: company.name })
  push(registration('f_tax', company.registrations.fTax, 'Godkänd för F-skatt', 'Inte godkänd för F-skatt'))
  push(registration('vat_registration', company.registrations.vat, 'Momsregistrerad', 'Inte momsregistrerad'))
  push(registration('employer_registration', company.registrations.employer, 'Registrerad som arbetsgivare', 'Inte registrerad som arbetsgivare'))
  push({
    field: 'company_status',
    value: company.active ? { code: '1', label: company.statusLabel ?? 'Verksamt' } : { code: '9', label: company.statusLabel ?? 'Ej verksamt' },
  })
  if (company.legalFormName) push({ field: 'legal_form', value: { code: null, label: company.legalFormName } })
  // A Swedish legal person registered for moms has SE + its ten digits + 01.
  if (company.registrations.vat === true) push({ field: 'vat_number', value: `SE${company.orgNumber}01` })
  const industry = company.industries[0]
  if (industry) push({ field: 'industry', value: { code: industry.code, label: industry.name || null } })
  const address = company.address
  if (address && (address.street || address.postalCode || address.city)) {
    push({
      field: 'postal_address',
      value: {
        street: addressCase(address.street) ?? null,
        co: coName(address.coAddress),
        postal_code: address.postalCode,
        city: addressCase(address.city) ?? null,
      },
    })
  }
  if (company.municipality) push({ field: 'seat', value: { municipality_code: null, county_code: null, municipality: company.municipality, county: null } })
  if (company.revenueBand) push({ field: 'turnover_band', value: { code: null, label: company.revenueBand, year: company.fiscalYearEnd?.slice(0, 4) ?? null } })
  if (company.registrationDate) push({ field: 'registered_at', value: company.registrationDate })
  if (company.startDate) push({ field: 'active_since', value: company.startDate })
  return out
}

/** Our register behind the parties block's two questions, in SCB's shapes. A register that does not answer throws, as SCB's client does. */
export function registerAsPartyClient(provider: RegisterProvider): PartyRegisterClient {
  return {
    async lookupByOrgNumber(orgNumber: string): Promise<ScbLookupResult> {
      const answer = await provider.lookup(orgNumber)
      const fetchedAt = new Date().toISOString()
      if (answer.status === 'unavailable') throw new Error(`register lookup ${answer.reason}`)
      if (answer.status === 'not_found') return { found: false, peOrgNr: toPeOrgNr(orgNumber), row: null, facts: [], fetchedAt }
      return { found: true, peOrgNr: toPeOrgNr(answer.company.orgNumber), row: null, facts: factsFromRegister(answer.company), fetchedAt }
    },
    async searchByName(raw: string, opts = {}): Promise<ScbSearchResult> {
      const query = raw.replace(/\s+/g, ' ').trim()
      if (query.length < 2) return { query, mode: 'contains', total: 0, truncated: false, candidates: [] }
      const answer = await provider.search(query, { limit: 20 })
      if (answer.status === 'unavailable') throw new Error(`register search ${answer.reason}`)
      if (answer.status === 'not_found') return { query, mode: 'contains', total: 0, truncated: false, candidates: [] }
      // A number that is a person's (a sole trader's firm, an estate, a form the register names oddly)
      // only where the caller asks for sole traders, as SCB's client leaves out codes 10 and 91: read
      // off the number itself, so no personnummer reaches the picker by name.
      const hits = answer.hits.filter((hit) => opts.includeSoleTraders === true || isLegalPersonOrgNumber(hit.orgNumber))
      const candidates: ScbCandidate[] = rankHitsByName(query, hits).map((hit) => ({
        orgNumber: hit.orgNumber,
        name: displayNameFromRegistry(hit.name),
        city: hit.city,
        industry: null,
        legalForm: hit.legalFormName,
        legalFormCode: null,
        status: null,
        active: true,
      }))
      return { query, mode: 'contains', total: candidates.length, truncated: false, candidates }
    },
  }
}

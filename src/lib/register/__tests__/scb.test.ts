import { describe, expect, it, vi } from 'vitest'
import volvo from '@/lib/parties/scb/__tests__/fixtures/volvo-je.json'
import { factsFromScbCompany, type ScbCompanyRow } from '@/lib/parties/scb/map'
import type { ScbClient } from '@/lib/parties/scb/client'
import { createScbRegisterProvider, registerCompanyFromScbFacts } from '../scb'
import { answersFromRegister } from '../answers'

const facts = factsFromScbCompany(volvo as unknown as ScbCompanyRow)

function client(over: Partial<ScbClient> = {}): ScbClient {
  return {
    variables: vi.fn(),
    categories: vi.fn(),
    lookupByOrgNumber: vi.fn(async () => ({ found: true, peOrgNr: '165560125790', row: null, facts, fetchedAt: '2026-12-21T00:00:00Z' })),
    searchByName: vi.fn(async () => ({ query: 'volvo', mode: 'starts_with' as const, total: 0, truncated: false, candidates: [] })),
    ...over,
  }
}

describe('registerCompanyFromScbFacts', () => {
  it("reads SCB's row as the way in's company", () => {
    const c = registerCompanyFromScbFacts('5560125790', facts)!
    expect(c).toMatchObject({
      orgNumber: '5560125790',
      name: 'AKTIEBOLAGET VOLVO',
      entityType: 'aktiebolag',
      legalFormName: 'Övriga aktiebolag',
      active: true,
      municipality: 'Göteborg',
      registrationDate: '1972-01-01',
      fiscalYearEnd: null,
      revenueSek: null,
    })
    expect(c.address).toMatchObject({ postalCode: '405 08', city: 'GÖTEBORG' })
    expect(c.industries[0]).toMatchObject({ code: '70100' })
  })

  it('takes only "Ej verksamt" (9) for a company no longer active: a new one (0) has not started yet', () => {
    const withStatus = (code: string) =>
      facts.map((f) => (f.field === 'company_status' ? { ...f, value: { ...(f.value as object), code } } : f))
    expect(facts.some((f) => f.field === 'company_status')).toBe(true)
    expect(registerCompanyFromScbFacts('5560125790', withStatus('0'))!.active).toBe(true)
    expect(registerCompanyFromScbFacts('5560125790', withStatus('1'))!.active).toBe(true)
    expect(registerCompanyFromScbFacts('5560125790', withStatus('9'))!.active).toBe(false)
  })

  it('fills the säte from SCB and leaves the year to the default', () => {
    const a = answersFromRegister(registerCompanyFromScbFacts('5560125790', facts)!, '2026-12-21')
    expect(a.settings).toMatchObject({ entity_type: 'aktiebolag', registered_office: 'Göteborg', fiscal_year_start_month: 1, is_first_fiscal_year: false })
    expect(a.fromRegister).not.toContain('fiscal_year')
  })
})

describe('createScbRegisterProvider', () => {
  it('looks a legal person up', async () => {
    const c = client()
    const out = await createScbRegisterProvider({ client: c }).lookup('556012-5790')
    expect(out.status).toBe('found')
    expect(c.lookupByOrgNumber).toHaveBeenCalledWith('5560125790')
  })

  it('never sends a personnummer to SCB: the firm is asked by hand', async () => {
    const c = client()
    expect(await createScbRegisterProvider({ client: c }).lookup('800101-1231')).toEqual({ status: 'unavailable', reason: 'not_supported' })
    expect(c.lookupByOrgNumber).not.toHaveBeenCalled()
  })

  it('answers not_found and errors without throwing', async () => {
    const missing = client({ lookupByOrgNumber: vi.fn(async () => ({ found: false, peOrgNr: '', row: null, facts: [], fetchedAt: '' })) })
    expect(await createScbRegisterProvider({ client: missing }).lookup('5560125790')).toEqual({ status: 'not_found' })
    const broken = client({ lookupByOrgNumber: vi.fn(async () => { throw new Error('tls') }) })
    expect(await createScbRegisterProvider({ client: broken }).lookup('5560125790')).toEqual({ status: 'unavailable', reason: 'error' })
  })

  it("lists SCB's name matches as hits", async () => {
    const c = client({
      searchByName: vi.fn(async () => ({
        query: 'volvo', mode: 'starts_with' as const, total: 1, truncated: false,
        candidates: [{ orgNumber: '5560125790', name: 'AKTIEBOLAGET VOLVO', city: 'GÖTEBORG', industry: null, legalForm: 'Övriga aktiebolag', legalFormCode: '49', status: 'Är verksam', active: true }],
      })),
    })
    const out = await createScbRegisterProvider({ client: c }).search('volvo')
    expect(out).toEqual({ status: 'found', hits: [{ orgNumber: '5560125790', name: 'AKTIEBOLAGET VOLVO', city: 'GÖTEBORG', entityType: 'aktiebolag', legalFormName: 'Övriga aktiebolag' }] })
  })
})

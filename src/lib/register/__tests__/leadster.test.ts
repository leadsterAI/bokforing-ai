import { describe, expect, it, vi } from 'vitest'
import { createLeadsterProvider, leadsterEntityType, parseLeadsterCompany, parseLeadsterHit } from '../leadster'

// Made-up companies in the shape Leadster's /api/v1/companies answers with
// (requested, found, companies[], rowsUsed). The personnummer 900101-2385 is
// the suite's synthetic one.
const AB = {
  orgNumber: '5591000624',
  name: 'Exempelbolaget Sextiotre AB',
  address: { street: 'STORGATAN 1', coAddress: null, postalCode: '111 22', city: 'STOCKHOLM' },
  municipality: 'Stockholm',
  county: 'Stockholm',
  industries: [{ code: '62010', name: 'Dataprogrammering' }],
  legalForm: { code: '49', name: 'Övriga aktiebolag', commonName: 'Aktiebolag' },
  active: true,
  status: 'Är verksam',
  registrationDate: '2014-03-10',
  startDate: '2014-04-01',
  employees: { exact: 2, band: '1-4 anställda' },
  financials: { fiscalYearEnd: '2025-12-31', revenueSek: 1_058_275, revenueBand: '1 000 - 2 499 tkr' },
  registrations: { employer: true, vat: true, fTax: true },
  website: 'https://exempel.example',
}

const EF = {
  orgNumber: '9001012385',
  name: 'Exempel Snickeri',
  address: { street: 'BYVÄGEN 2', postalCode: '753 20', city: 'UPPSALA' },
  municipality: 'Uppsala',
  legalForm: { code: '10', name: 'Enskild näringsidkare', commonName: 'Enskild firma' },
  active: true,
  registrationDate: '2019-05-02',
  financials: { fiscalYearEnd: '2025-12-31', revenueSek: null, revenueBand: '500 - 999 tkr' },
  registrations: { employer: false, vat: true, fTax: true },
}

function answer(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('parseLeadsterCompany', () => {
  it('reads every field the way in uses', () => {
    const c = parseLeadsterCompany(AB)!
    expect(c).toMatchObject({
      orgNumber: '5591000624',
      name: 'Exempelbolaget Sextiotre AB',
      entityType: 'aktiebolag',
      legalFormName: 'Aktiebolag',
      active: true,
      address: { street: 'STORGATAN 1', postalCode: '111 22', city: 'STOCKHOLM' },
      municipality: 'Stockholm',
      registrationDate: '2014-03-10',
      startDate: '2014-04-01',
      registrations: { vat: true, fTax: true, employer: true },
      fiscalYearEnd: '2025-12-31',
      revenueSek: 1_058_275,
      revenueBand: '1 000 - 2 499 tkr',
      website: 'https://exempel.example',
    })
    expect(c.industries).toEqual([{ code: '62010', name: 'Dataprogrammering' }])
  })

  it('reads a sole trader and keeps unknowns as null', () => {
    const c = parseLeadsterCompany(EF)!
    expect(c.entityType).toBe('enskild_firma')
    expect(c.revenueSek).toBeNull()
    expect(c.startDate).toBeNull()
    expect(c.website).toBeNull()
  })

  it('refuses a row without a number or a name', () => {
    expect(parseLeadsterCompany({ name: 'X' })).toBeNull()
    expect(parseLeadsterCompany({ orgNumber: '5591000624' })).toBeNull()
    expect(parseLeadsterCompany(null)).toBeNull()
  })

  it('maps a form by its code when the names are not ours', () => {
    expect(leadsterEntityType({ code: '49', name: 'Något annat' })).toBe('aktiebolag')
    expect(leadsterEntityType({ code: '31', name: 'Handelsbolag' })).toBeNull()
  })
})

describe('parseLeadsterHit', () => {
  it('takes the town from the address, else the municipality', () => {
    expect(parseLeadsterHit(AB)).toEqual({ orgNumber: '5591000624', name: 'Exempelbolaget Sextiotre AB', city: 'STOCKHOLM', entityType: 'aktiebolag', legalFormName: 'Aktiebolag' })
    expect(parseLeadsterHit({ orgNumber: '556527-7752', name: 'Y AB', municipality: 'Täby' })?.city).toBe('Täby')
  })

  it('reads a row that carries its company beside its people', () => {
    expect(parseLeadsterHit({ company: AB, people: [{ name: 'X' }] })?.name).toBe('Exempelbolaget Sextiotre AB')
  })
})

describe('createLeadsterProvider', () => {
  it('looks a number up in a POST body, the key in the header, never the number in the URL', async () => {
    const fetchImpl = vi.fn(async () => answer({ requested: 1, found: 1, companies: [AB], rowsUsed: 1 }))
    const provider = createLeadsterProvider({ apiKey: 'ls_test', fetch: fetchImpl as unknown as typeof fetch })
    const out = await provider.lookup('559100-0624')
    expect(out.status).toBe('found')
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://leadster.ai/api/v1/companies')
    expect(url).not.toContain('5591000624')
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer ls_test')
    expect(JSON.parse(init.body as string)).toEqual({ orgNumbers: ['5591000624'], includeHistory: false, peoplePerCompany: 0 })
  })

  it('answers not_found when the register has no such company, or the number is not valid', async () => {
    const fetchImpl = vi.fn(async () => answer({ requested: 1, found: 0, companies: [], rowsUsed: 0 }))
    const provider = createLeadsterProvider({ apiKey: 'k', fetch: fetchImpl as unknown as typeof fetch })
    expect(await provider.lookup('5591000624')).toEqual({ status: 'not_found' })
    expect(await provider.lookup('5591000625')).toEqual({ status: 'not_found' })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  // bokföring.ai: a refused key is the register failing as set up here (Rasmus, 25 Dec), never "no register".
  it('says why the register gave no answer', async () => {
    for (const [status, reason] of [[401, 'error'], [403, 'error'], [429, 'rate_limited'], [500, 'error']] as const) {
      const provider = createLeadsterProvider({ apiKey: 'k', fetch: (async () => answer({ error: 'x' }, status)) as unknown as typeof fetch })
      expect(await provider.lookup('5591000624')).toEqual({ status: 'unavailable', reason })
    }
    const thrown = createLeadsterProvider({ apiKey: 'k', fetch: (async () => { throw new TypeError('network') }) as unknown as typeof fetch })
    expect(await thrown.lookup('5591000624')).toEqual({ status: 'unavailable', reason: 'error' })
  })

  it('reads an error said in a 200 answer as no answer, never as "not known"', async () => {
    const provider = createLeadsterProvider({ apiKey: 'k', fetch: (async () => answer({ error: 'Unknown, revoked or expired API key.' })) as unknown as typeof fetch })
    expect(await provider.lookup('5591000624')).toEqual({ status: 'unavailable', reason: 'error' })
    expect(await provider.search('Exempel')).toEqual({ status: 'unavailable', reason: 'error' })
  })

  it('searches names with keywords, one row per company', async () => {
    const fetchImpl = vi.fn(async () => answer({ companies: [AB, { orgNumber: '5560125790', name: 'Annat AB', address: { city: 'GÖTEBORG' } }] }))
    const provider = createLeadsterProvider({ apiKey: 'k', fetch: fetchImpl as unknown as typeof fetch })
    const out = await provider.search('  Exempel   bolaget ')
    expect(out.status).toBe('found')
    if (out.status === 'found') expect(out.hits.map((h) => h.name)).toEqual(['Exempelbolaget Sextiotre AB', 'Annat AB'])
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://leadster.ai/api/v1/search')
    expect(JSON.parse(init.body as string)).toMatchObject({ keywords: ['Exempel bolaget'], view: 'companies', hasEmail: false, isActive: true, showOnDashboard: false })
  })
})

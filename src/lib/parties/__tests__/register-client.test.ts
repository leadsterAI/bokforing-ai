import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { factsFromRegister, registerAsPartyClient } from '../register-client'
import { fieldListSentence, registrySummary } from '../registry-summary'
import type { RegisterCompany, RegisterProvider } from '@/lib/register/types'

// Synthetic: a made-up company written in capitals, as a register writes it.
const company: RegisterCompany = {
  orgNumber: '5599900007',
  name: 'EXEMPELBOLAGET NOLLSJU AB',
  entityType: 'aktiebolag',
  legalFormName: 'Aktiebolag',
  active: true,
  statusLabel: 'Är verksam',
  address: { street: 'STORGATAN 12', postalCode: '413 01', city: 'GÖTEBORG', coAddress: 'EXEMPEL ADMIN AB' },
  municipality: 'Göteborg',
  registrationDate: '2020-05-04',
  startDate: '2020-06-01',
  industries: [{ code: '62010', name: 'Dataprogrammering' }],
  registrations: { vat: true, fTax: true, employer: false },
  fiscalYearEnd: '2025-12-31',
  revenueSek: null,
  revenueBand: '1 000 - 2 499 tkr',
  website: null,
}

function provider(over: Partial<RegisterProvider> = {}): RegisterProvider {
  return {
    name: 'fixture',
    lookup: vi.fn(async () => ({ status: 'found' as const, company })),
    search: vi.fn(async () => ({ status: 'not_found' as const })),
    ...over,
  }
}

describe('factsFromRegister', () => {
  it('reads back through the same summary SCB facts go through', () => {
    const summary = registrySummary(factsFromRegister(company).map((f) => ({ ...f, source: 'registry_scb' })))
    expect(summary).toMatchObject({
      legal_name: 'EXEMPELBOLAGET NOLLSJU AB',
      legal_form: 'Aktiebolag',
      status: { label: 'Är verksam', active: true },
      registrations: { f_tax: true, vat: true, employer: false },
      industry: { code: '62010', label: 'Dataprogrammering' },
      seat: 'Göteborg',
      registered_at: '2020-05-04',
      active_since: '2020-06-01',
      turnover: { band: '1 000 - 2 499 tkr', year: '2025' },
      vat_number: 'SE559990000701',
      contact: { email: null, phone: null, address: { co: 'c/o Exempel Admin AB', street: 'Storgatan 12', postal_code: '413 01', city: 'Göteborg' } },
    })
  })

  it('says where each fact came from, and gives no momsnummer to a company outside moms', () => {
    const facts = factsFromRegister({ ...company, registrations: { vat: false, fTax: null, employer: null }, active: false, statusLabel: null })
    expect(facts.every((f) => f.reference?.via === 'leadster')).toBe(true)
    expect(facts.find((f) => f.field === 'vat_number')).toBeUndefined()
    const summary = registrySummary(facts.map((f) => ({ ...f, source: 'registry_scb' })))
    expect(summary?.registrations).toEqual({ f_tax: null, vat: false, employer: null })
    expect(summary?.status).toEqual({ label: 'Ej verksamt', active: false })
  })
})

describe('registerAsPartyClient', () => {
  it('answers a lookup in SCB shape, a number it does not hold as not found, and throws when the register does not answer', async () => {
    const found = await registerAsPartyClient(provider()).lookupByOrgNumber('5599900007')
    expect(found).toMatchObject({ found: true, peOrgNr: '165599900007', row: null })
    expect(found.facts.length).toBeGreaterThan(5)
    const missing = await registerAsPartyClient(provider({ lookup: vi.fn(async () => ({ status: 'not_found' as const })) })).lookupByOrgNumber('5599900007')
    expect(missing).toMatchObject({ found: false, facts: [] })
    await expect(
      registerAsPartyClient(provider({ lookup: vi.fn(async () => ({ status: 'unavailable' as const, reason: 'timeout' as const })) })).lookupByOrgNumber('5599900007'),
    ).rejects.toThrow()
  })

  it('lists names that start with the search first, and leaves out sole traders unless asked', async () => {
    const hits = [
      { orgNumber: '5599900015', name: 'TAKTEXEMPEL AB', city: 'Arvika', entityType: 'aktiebolag' as const, legalFormName: 'Aktiebolag' },
      { orgNumber: '8001011231', name: 'Exempel Snickeri', city: 'Uppsala', entityType: 'enskild_firma' as const, legalFormName: 'Enskild firma' },
      { orgNumber: '5599900007', name: 'EXEMPEL PRODUKTION AB', city: 'Stockholm', entityType: 'aktiebolag' as const, legalFormName: 'Aktiebolag' },
    ]
    const client = registerAsPartyClient(provider({ search: vi.fn(async () => ({ status: 'found' as const, hits })) }))
    const result = await client.searchByName('exempel')
    expect(result.candidates.map((c) => c.name)).toEqual(['Exempel Produktion AB', 'Taktexempel AB'])
    expect(JSON.stringify(result)).not.toContain('8001011231')
    const withFirms = await client.searchByName('exempel', { includeSoleTraders: true })
    expect(withFirms.candidates.map((c) => c.orgNumber)).toContain('8001011231')
  })

  it('never lists a person-numbered row by name, whatever form the register gives it', async () => {
    const hits = [
      { orgNumber: '8001011231', name: 'Dödsbo efter Exempel', city: 'Uppsala', entityType: null, legalFormName: 'Dödsbon' },
      { orgNumber: '5599900007', name: 'Exempel AB', city: 'Stockholm', entityType: 'aktiebolag' as const, legalFormName: 'Aktiebolag' },
    ]
    const client = registerAsPartyClient(provider({ search: vi.fn(async () => ({ status: 'found' as const, hits })) }))
    const result = await client.searchByName('exempel')
    expect(result.candidates.map((c) => c.orgNumber)).toEqual(['5599900007'])
  })
})

describe('fieldListSentence', () => {
  it('lists row labels and short forms as one sentence start', () => {
    expect(fieldListSentence(['adress', 'Momsnr'], 'och')).toBe('Adress och momsnr')
    expect(fieldListSentence(['E-post', 'Telefon', 'adress'], 'och')).toBe('E-post, telefon och adress')
    expect(fieldListSentence(['adress'], 'och')).toBe('Adress')
  })
})

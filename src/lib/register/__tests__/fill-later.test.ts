import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { FILL_MAX_TRIES, fillCompaniesFromRegister, fillPatch, nameKey, type StoredCompanySettings } from '../fill-later'
import type { RegisterCompany, RegisterLookup, RegisterProvider } from '../types'

/*
 * bokföring.ai: a company made while the register could not answer is filled
 * in from it once it answers (a company typed by hand in small letters while
 * the register refused the key).
 */
const REGISTERED: RegisterCompany = {
  orgNumber: '5560000001',
  name: 'Exempelbolaget AB',
  entityType: 'aktiebolag',
  legalFormName: 'Övriga aktiebolag',
  active: true,
  address: { street: 'STORGATAN 1', postalCode: '111 22', city: 'STOCKHOLM' },
  municipality: 'Stockholm',
  registrationDate: '2019-05-14',
  startDate: null,
  industries: [],
  registrations: { vat: true, fTax: true, employer: true },
  fiscalYearEnd: null,
  revenueSek: null,
  revenueBand: null,
  website: null,
}

/** What the way in stores when the register did not answer and the person typed only the name. */
const TYPED: StoredCompanySettings = {
  company_name: 'exempelbolaget ab',
  address_line1: null,
  postal_code: null,
  city: null,
  registered_office: null,
  f_skatt: true,
  vat_registered: false,
  moms_period: null,
  vat_number: null,
  pays_salaries: false,
  employer_registered: null,
  website: null,
  org_number: '5560000001',
}

describe('what the register fills', () => {
  it('fills his company: the registered name, address, säte, moms and the employer', () => {
    expect(fillPatch(TYPED, REGISTERED, '2026-12-25')).toEqual({
      company_name: 'Exempelbolaget AB',
      address_line1: 'Storgatan 1',
      postal_code: '111 22',
      city: 'Stockholm',
      registered_office: 'Stockholm',
      vat_registered: true,
      moms_period: 'quarterly',
      vat_number: 'SE556000000101',
      employer_registered: true,
      pays_salaries: true,
    })
  })

  it('keeps a name of the person\'s own and an address they gave', () => {
    const own = { ...TYPED, company_name: 'Leadster Labs', address_line1: 'Box 12', postal_code: '411 01', city: 'Stockholm' }
    const patch = fillPatch(own, REGISTERED, '2026-12-25')
    expect(patch.company_name).toBeUndefined()
    expect(patch.address_line1).toBeUndefined()
    expect(patch.city).toBeUndefined()
  })

  it('reads one name in its case, spacing and form suffix', () => {
    expect(nameKey('exempelbolaget ab')).toBe(nameKey('Exempelbolaget AB'))
    expect(nameKey('Exempelbolaget')).toBe(nameKey('Exempelbolaget AB'))
    expect(nameKey(' Lövdals  Snickeri AB ')).toBe(nameKey('LÖVDALS SNICKERI AKTIEBOLAG'))
    expect(nameKey('Exempelbolaget Labs')).not.toBe(nameKey('Exempelbolaget AB'))
  })

  it('changes nothing the register agrees with', () => {
    const done = { ...TYPED, company_name: 'Exempelbolaget AB', address_line1: 'Storgatan 1', postal_code: '111 22', city: 'Stockholm', registered_office: 'Stockholm', vat_registered: true, moms_period: 'monthly', vat_number: 'SE556000000101', employer_registered: true, pays_salaries: true }
    expect(fillPatch(done, REGISTERED, '2026-12-25')).toEqual({})
  })
})

/** A service client with what the run reads and writes, in memory. */
function fakeService(companies: Array<Record<string, unknown>>, settings: Array<Record<string, unknown>>) {
  const writes: Array<{ table: string; values: Record<string, unknown>; id: string }> = []
  const from = (table: string) => {
    const rows = table === 'companies' ? companies : settings
    const query = {
      select: () => query,
      is: () => query,
      not: () => query,
      gte: () => query,
      order: () => query,
      limit: () => Promise.resolve({ data: rows, error: null }),
      in: () => Promise.resolve({ data: rows, error: null }),
      update: (values: Record<string, unknown>) => ({
        eq: (_column: string, id: string) => {
          writes.push({ table, values, id })
          return Promise.resolve({ error: null })
        },
      }),
    }
    return query
  }
  return { service: { from } as never, writes }
}

function provider(answer: RegisterLookup): RegisterProvider & { asked: number } {
  const p = {
    name: 'fake',
    asked: 0,
    async lookup() {
      p.asked++
      return answer
    },
    async search() {
      return { status: 'not_found' as const }
    },
  }
  return p
}

const ROW = { company_id: 'c1', ...TYPED, register_fill_tried_at: null, register_fill_attempts: 0, register_filled_at: null }
const COMPANY = { id: 'c1', name: 'exempelbolaget ab', org_number: '5560000001', created_at: '2026-12-25T14:05:00Z' }

describe('a run', () => {
  it('fills the company, stores the snapshot and takes the registered name for the menu too', async () => {
    const { service, writes } = fakeService([COMPANY], [ROW])
    const run = await fillCompaniesFromRegister(service, provider({ status: 'found', company: REGISTERED }), { now: new Date('2026-12-25T15:30:00Z') })
    expect(run).toEqual({ asked: 1, filled: 1, notKnown: 0, otherName: 0, unanswered: 0, failed: 0 })
    const settingsWrite = writes.find((w) => w.table === 'company_settings')!
    expect(settingsWrite.values).toMatchObject({ company_name: 'Exempelbolaget AB', city: 'Stockholm', register_filled_at: '2026-12-25T15:30:00.000Z' })
    const companyWrite = writes.find((w) => w.table === 'companies')!
    expect(companyWrite.values).toMatchObject({ name: 'Exempelbolaget AB' })
    expect(companyWrite.values.tic_snapshot).toBeTruthy()
  })

  it('spends no try when the register does not answer, one when it does not know the number', async () => {
    const down = fakeService([COMPANY], [ROW])
    expect(await fillCompaniesFromRegister(down.service, provider({ status: 'unavailable', reason: 'error' }), { now: new Date('2026-12-25T15:30:00Z') })).toMatchObject({ unanswered: 1 })
    expect(down.writes[0].values).toEqual({ register_fill_tried_at: '2026-12-25T15:30:00.000Z' })
    const unknown = fakeService([COMPANY], [ROW])
    expect(await fillCompaniesFromRegister(unknown.service, provider({ status: 'not_found' }), { now: new Date('2026-12-25T15:30:00Z') })).toMatchObject({ notKnown: 1 })
    expect(unknown.writes[0].values).toEqual({ register_fill_tried_at: '2026-12-25T15:30:00.000Z', register_fill_attempts: 1 })
  })

  it('fills nothing when the register holds the number under another name, and never asks again', async () => {
    const { service, writes } = fakeService([{ ...COMPANY, name: 'Sextiofyra Test AB' }], [{ ...ROW, company_name: 'Sextiofyra Test AB' }])
    const run = await fillCompaniesFromRegister(service, provider({ status: 'found', company: REGISTERED }), { now: new Date('2026-12-25T15:30:00Z') })
    expect(run).toMatchObject({ asked: 1, filled: 0, otherName: 1 })
    expect(writes).toEqual([
      { table: 'company_settings', id: 'c1', values: { register_fill_tried_at: '2026-12-25T15:30:00.000Z', register_fill_attempts: FILL_MAX_TRIES } },
    ])
  })

  it('leaves a filled company, one asked a moment ago and one asked enough times', async () => {
    for (const row of [
      { ...ROW, register_filled_at: '2026-12-25T15:00:00Z' },
      { ...ROW, register_fill_tried_at: '2026-12-25T15:25:00Z' },
      { ...ROW, register_fill_attempts: FILL_MAX_TRIES },
    ]) {
      const { service } = fakeService([COMPANY], [row])
      const p = provider({ status: 'found', company: REGISTERED })
      expect(await fillCompaniesFromRegister(service, p, { now: new Date('2026-12-25T15:30:00Z') })).toMatchObject({ asked: 0 })
      expect(p.asked).toBe(0)
    }
  })
})

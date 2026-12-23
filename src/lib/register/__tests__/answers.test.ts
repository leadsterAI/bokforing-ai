import { describe, expect, it } from 'vitest'
import {
  addressCase,
  answersFromRegister,
  defaultAccountingMethod,
  firstYearFromRegistration,
  firstYearWithStartMonth,
  fiscalYearAround,
  momsPeriodFromRevenue,
  registerSnapshot,
  revenueRange,
  startMonthFromYearEnd,
  revenueOver40m,
} from '../answers'
import type { RegisterCompany } from '../types'

// Synthetic: made-up 559100-06xx numbers and Skatteverket's test personnummer 900101-2385.
function company(overrides: Partial<RegisterCompany> = {}): RegisterCompany {
  return {
    orgNumber: '5591000624',
    name: 'Exempelbolaget Sextiotre AB',
    entityType: 'aktiebolag',
    legalFormName: 'Aktiebolag',
    active: true,
    address: { street: 'STORGATAN 1', postalCode: '111 22', city: 'STOCKHOLM' },
    municipality: 'Stockholm',
    registrationDate: '2014-03-10',
    startDate: '2014-04-01',
    industries: [{ code: '62010', name: 'Dataprogrammering' }],
    registrations: { vat: true, fTax: true, employer: true },
    fiscalYearEnd: '2025-12-31',
    revenueSek: 1_058_275,
    revenueBand: '1 000 - 2 499 tkr',
    website: null,
    ...overrides,
  }
}

describe('revenueRange and momsPeriodFromRevenue', () => {
  it('reads bands in tkr', () => {
    expect(revenueRange('1 000 - 2 499 tkr')).toEqual({ min: 1_000_000, max: 2_499_000 })
    expect(revenueRange('500 - 999 tkr')).toEqual({ min: 500_000, max: 999_000 })
    expect(revenueRange('Över 1 000 000 tkr')).toEqual({ min: 1_000_000_000, max: null })
    expect(revenueRange(null)).toBeNull()
    expect(revenueRange('Saknas')).toBeNull()
  })

  it('follows Skatteverket: a year up to 1 miljon, a quarter up to 40, then a month', () => {
    expect(momsPeriodFromRevenue(1_000_000)).toBe('yearly')
    expect(momsPeriodFromRevenue(1_000_001)).toBe('quarterly')
    expect(momsPeriodFromRevenue(40_000_000)).toBe('quarterly')
    expect(momsPeriodFromRevenue(40_000_001)).toBe('monthly')
    expect(momsPeriodFromRevenue(null, '0 - 499 tkr')).toBe('yearly')
    expect(momsPeriodFromRevenue(null, '1 000 - 2 499 tkr')).toBe('quarterly')
    expect(momsPeriodFromRevenue(null, '50 000 - 99 999 tkr')).toBe('monthly')
    expect(momsPeriodFromRevenue(null, null)).toBeNull()
  })

  it('reads the smallest bands and open ones', () => {
    expect(revenueRange('<1 tkr')).toEqual({ min: 0, max: 1000 })
    expect(revenueRange('Mindre än 1 tkr')).toEqual({ min: 0, max: 1000 })
    expect(revenueRange('0 tkr')).toEqual({ min: 0, max: 0 })
    expect(revenueRange('10 000 000 tkr eller mer')).toEqual({ min: 10_000_000_000, max: null })
    // A company with no turnover yet reports for the whole year, and a sole trader keeps kontantmetoden.
    expect(momsPeriodFromRevenue(null, '<1 tkr')).toBe('yearly')
    expect(momsPeriodFromRevenue(null, '0 tkr')).toBe('yearly')
    expect(defaultAccountingMethod('enskild_firma', null, '<1 tkr')).toBe('cash')
    // Open upward below the limit says nothing about it: the default stands.
    expect(momsPeriodFromRevenue(null, 'Över 1 000 tkr')).toBeNull()
    expect(momsPeriodFromRevenue(null, 'Över 40 000 tkr')).toBe('monthly')
  })

  it('reads a band by its upper end: past a limit, the shorter period (always allowed)', () => {
    expect(momsPeriodFromRevenue(null, '10 000 - 19 999 tkr')).toBe('quarterly')
    expect(momsPeriodFromRevenue(null, '20 000 - 49 999 tkr')).toBe('monthly')
    expect(momsPeriodFromRevenue(null, 'Över 1 000 000 tkr')).toBe('monthly')
  })
})

describe('addressCase', () => {
  it("writes a register's capitals the usual way, entrance letters kept", () => {
    expect(addressCase('KLÖVJEVÄGEN 41')).toBe('Klövjevägen 41')
    expect(addressCase('TÄBY')).toBe('Täby')
    expect(addressCase('STORA NYGATAN 5 B')).toBe('Stora Nygatan 5 B')
    expect(addressCase('GÄRDETS VÄG-NORRA 2')).toBe('Gärdets Väg-Norra 2')
    expect(addressCase('C/O NICHLAS EXEMPEL')).toBe('c/o Nichlas Exempel')
    expect(addressCase('BYVÄGEN 2 LGH 1102')).toBe('Byvägen 2 lgh 1102')
  })

  it('leaves mixed case and nothing alone', () => {
    expect(addressCase('Storgatan 1')).toBe('Storgatan 1')
    expect(addressCase(null)).toBeUndefined()
  })
})

describe('defaultAccountingMethod', () => {
  it('is kontantmetoden for a small enskild firma, faktureringsmetoden otherwise', () => {
    expect(defaultAccountingMethod('enskild_firma', 600_000)).toBe('cash')
    expect(defaultAccountingMethod('enskild_firma', null, null)).toBe('cash')
    expect(defaultAccountingMethod('enskild_firma', 3_500_000)).toBe('accrual')
    expect(defaultAccountingMethod('aktiebolag', 100_000)).toBe('accrual')
  })

  it('reads a band by its upper end: kontantmetoden only when the whole band is under 3 miljoner', () => {
    expect(defaultAccountingMethod('enskild_firma', null, '1 000 - 2 499 tkr')).toBe('cash')
    expect(defaultAccountingMethod('enskild_firma', null, '2 500 - 4 999 tkr')).toBe('accrual')
  })
})

describe('the räkenskapsår', () => {
  it('starts the month after the last year ended', () => {
    expect(startMonthFromYearEnd('2025-12-31')).toBe(1)
    expect(startMonthFromYearEnd('2025-06-30')).toBe(7)
    expect(startMonthFromYearEnd(null)).toBeNull()
  })

  it('knows the year running on a day', () => {
    expect(fiscalYearAround('2026-12-20', 1)).toEqual({ start: '2026-01-01', end: '2026-12-31' })
    expect(fiscalYearAround('2026-12-20', 7)).toEqual({ start: '2026-07-01', end: '2027-06-30' })
    expect(fiscalYearAround('2026-03-01', 7)).toEqual({ start: '2025-07-01', end: '2026-06-30' })
  })

  it('makes a company registered this year a first year from its registration day', () => {
    expect(firstYearFromRegistration('2026-09-01', 1, '2026-12-20', { noClosedYear: true })).toEqual({ start: '2026-09-01', end: '2026-12-31' })
    // Registered on the day the year starts: still the first year, with no year before it.
    expect(firstYearFromRegistration('2026-01-01', 1, '2026-12-20', { noClosedYear: true })).toEqual({ start: '2026-01-01', end: '2026-12-31' })
    expect(firstYearFromRegistration('2026-09-01', 9, '2026-12-20', { noClosedYear: true })).toEqual({ start: '2026-09-01', end: '2027-08-31' })
  })

  it('counts the 18 months as the server does (a started month counts whole)', () => {
    expect(firstYearFromRegistration('2025-07-02', 1, '2026-12-20', { noClosedYear: true })).toEqual({ start: '2025-07-02', end: '2026-12-31' })
    expect(firstYearFromRegistration('2025-06-30', 1, '2026-12-20', { noClosedYear: true })).toBeNull()
  })

  it('keeps a first year when its start month changes, ending where the new year runs out', () => {
    expect(firstYearWithStartMonth('2026-09-15', 1)).toEqual({ start: '2026-09-15', end: '2026-12-31' })
    expect(firstYearWithStartMonth('2026-09-15', 7)).toEqual({ start: '2026-09-15', end: '2027-06-30' })
    expect(firstYearWithStartMonth('2026-09-01', 9)).toEqual({ start: '2026-09-01', end: '2027-08-31' })
  })

  it('keeps a first year that runs on past the first year end while nothing is closed, within 18 months', () => {
    expect(firstYearFromRegistration('2025-11-15', 1, '2026-12-20', { noClosedYear: true })).toEqual({ start: '2025-11-15', end: '2026-12-31' })
    expect(firstYearFromRegistration('2025-11-15', 1, '2026-12-20', { noClosedYear: false })).toBeNull()
    expect(firstYearFromRegistration('2025-05-02', 1, '2026-12-20', { noClosedYear: true })).toBeNull()
    expect(firstYearFromRegistration(null, 1, '2026-12-20', { noClosedYear: true })).toBeNull()
  })
})

describe('answersFromRegister', () => {
  it('fills everything for an aktiebolag the register knows', () => {
    const a = answersFromRegister(company(), '2026-12-20')
    expect(a.settings).toEqual({
      company_name: 'Exempelbolaget Sextiotre AB',
      org_number: '5591000624',
      entity_type: 'aktiebolag',
      address_line1: 'Storgatan 1',
      postal_code: '111 22',
      city: 'Stockholm',
      registered_office: 'Stockholm',
      f_skatt: true,
      vat_registered: true,
      vat_number: 'SE559100062401',
      moms_period: 'quarterly',
      accounting_method: 'accrual',
      pays_salaries: true,
      employer_registered: true,
      fiscal_year_start_month: 1,
      is_first_fiscal_year: false,
    })
    expect(a.momsPeriodBasis).toBe('revenue')
    const boxed = answersFromRegister(company({ address: { street: 'BOX 12', postalCode: '111 22', city: 'STOCKHOLM', coAddress: 'EXEMPEL REDOVISNING' } }), '2026-12-20').settings
    expect(boxed).toMatchObject({ address_line1: 'Box 12', city: 'Stockholm' })
    expect(boxed).not.toHaveProperty('address_line2')
    expect(a.fromRegister).toEqual(
      expect.arrayContaining(['company_name', 'entity_type', 'address', 'registered_office', 'f_skatt', 'vat_registered', 'employer', 'fiscal_year']),
    )
  })

  it('gives a small enskild firma the year, the calendar and kontantmetoden, and no säte', () => {
    const a = answersFromRegister(
      company({ orgNumber: '9001012385', entityType: 'enskild_firma', municipality: 'Uppsala', revenueSek: null, revenueBand: '500 - 999 tkr', registrations: { vat: true, fTax: true, employer: false } }),
      '2026-12-20',
    )
    expect(a.settings).toMatchObject({ entity_type: 'enskild_firma', moms_period: 'yearly', accounting_method: 'cash', fiscal_year_start_month: 1, pays_salaries: false })
    expect(a.settings.registered_office).toBeUndefined()
  })

  it('reads a broken year and a first year from the register', () => {
    const a = answersFromRegister(company({ fiscalYearEnd: null, registrationDate: '2026-09-01', revenueSek: null, revenueBand: null }), '2026-12-20')
    expect(a.settings).toMatchObject({ fiscal_year_start_month: 1, is_first_fiscal_year: true, first_year_start: '2026-09-01', first_year_end: '2026-12-31', moms_period: 'quarterly' })
    expect(a.momsPeriodBasis).toBe('default')
    const broken = answersFromRegister(company({ fiscalYearEnd: '2026-06-30' }), '2026-12-20')
    expect(broken.settings.fiscal_year_start_month).toBe(7)
  })

  it('marks a company over 40 miljoner, whose monthly momsdeklaration is due the 26th of the next month (bokföring.ai)', () => {
    const big = answersFromRegister(company({ revenueSek: 8_891_000_000 }), '2026-12-20')
    expect(big.settings).toMatchObject({ moms_period: 'monthly', vat_taxable_base_over_40m: true })
    const banded = answersFromRegister(company({ revenueSek: null, revenueBand: '5 000 000 - 9 999 999 tkr' }), '2026-12-20')
    expect(banded.settings).toMatchObject({ moms_period: 'monthly', vat_taxable_base_over_40m: true })
    expect(answersFromRegister(company(), '2026-12-20').settings).not.toHaveProperty('vat_taxable_base_over_40m')
  })

  it('gives a band that straddles 40 miljoner the monthly period but not the over-40-million rule, whose AGI date would be late under it (bokföring.ai)', () => {
    // SCB's 20 000 - 49 999 tkr holds a 22 miljoner company: monthly moms is allowed
    // at any size, but its AGI is due the 12th, not the 26th.
    const straddling = answersFromRegister(company({ revenueSek: null, revenueBand: '20 000 - 49 999 tkr' }), '2026-12-20')
    expect(straddling.settings.moms_period).toBe('monthly')
    expect(straddling.settings).not.toHaveProperty('vat_taxable_base_over_40m')
    // The exact revenue decides when the register has it, whatever the band says.
    const exactUnder = answersFromRegister(company({ revenueSek: 39_000_000, revenueBand: '20 000 - 49 999 tkr' }), '2026-12-20')
    expect(exactUnder.settings).toMatchObject({ moms_period: 'quarterly' })
    expect(exactUnder.settings).not.toHaveProperty('vat_taxable_base_over_40m')
    const exactOver = answersFromRegister(company({ revenueSek: 41_000_000, revenueBand: '20 000 - 49 999 tkr' }), '2026-12-20')
    expect(exactOver.settings).toMatchObject({ moms_period: 'monthly', vat_taxable_base_over_40m: true })
    // A band that starts at the limit, closed or open upward, is sure.
    const fromLimit = answersFromRegister(company({ revenueSek: null, revenueBand: '50 000 - 99 999 tkr' }), '2026-12-20')
    expect(fromLimit.settings).toMatchObject({ moms_period: 'monthly', vat_taxable_base_over_40m: true })
    const openUp = answersFromRegister(company({ revenueSek: null, revenueBand: 'Över 40 000 tkr' }), '2026-12-20')
    expect(openUp.settings).toMatchObject({ moms_period: 'monthly', vat_taxable_base_over_40m: true })
  })

  it('reads the over-40-million rule from the exact revenue, else from where the band starts', () => {
    expect(revenueOver40m(40_000_001, null)).toBe(true)
    expect(revenueOver40m(40_000_000, null)).toBe(false)
    expect(revenueOver40m(null, '20 000 - 49 999 tkr')).toBe(false)
    expect(revenueOver40m(null, '50 000 - 99 999 tkr')).toBe(true)
    expect(revenueOver40m(null, null)).toBe(false)
    expect(revenueOver40m(null, 'okänt')).toBe(false)
  })

  it('keeps the revenue period when the company is not momsregistrerad (the screen sends none while the answer is Nej)', () => {
    const a = answersFromRegister(company({ registrations: { vat: false, fTax: true, employer: null } }), '2026-12-20')
    expect(a.settings.vat_registered).toBe(false)
    expect(a.settings.moms_period).toBe('quarterly')
    const small = answersFromRegister(company({ registrations: { vat: false, fTax: true, employer: null }, revenueSek: 600_000 }), '2026-12-20')
    expect(small.settings.moms_period).toBe('yearly')
    expect(small.momsPeriodBasis).toBe('revenue')
    expect(a.settings.vat_number).toBeUndefined()
    expect(a.fromRegister).not.toContain('employer')
  })

  it('keeps what the agents read in the original snapshot shape', () => {
    expect(registerSnapshot(company())).toMatchObject({
      companyName: 'Exempelbolaget Sextiotre AB',
      isCeased: false,
      registration: { fTax: true, vat: true },
      sniCodes: [{ code: '62010', name: 'Dataprogrammering' }],
      fiscalYear: { startMonthDay: '01-01', endMonthDay: '12-31' },
      legalEntityType: 'AB',
    })
  })

  it('writes the snapshot as Bolagsuppgifter shows it: the address cased, the employer, the net revenue', () => {
    const snap = registerSnapshot(company())
    expect(snap.address).toEqual({ street: 'Storgatan 1', postalCode: '111 22', city: 'Stockholm' })
    expect(snap.registration).toEqual({ fTax: true, vat: true, payroll: true })
    expect(snap.financials).toEqual({ netSalesK: 1058, operatingProfitK: null })
    expect(registerSnapshot(company({ revenueSek: null })).financials).toBeNull()
  })
})

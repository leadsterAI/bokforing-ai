import type { AccountingMethod, CompanySettings, EntityType, MomsPeriod } from '@/types'
import type { CompanyLookupResult } from '@/lib/company-lookup/types'
import { deriveSwedishVatNumber } from '@/lib/vat/vat-number'
import { companyLaw, defaultAccountingMethod as formAccountingMethod, fiscalYearLockedToCalendar } from '@/lib/company/entity-type'
import { exceedsFiscalYearCap } from '@/lib/bookkeeping/validate-period-duration'
import type { RegisterCompany } from './types'

/**
 * The way in's answers, read from a register where it knows them and
 * defaulted by the rules where it does not (the momsperiod and the
 * bokföringsmetod are in no register). Pure: the page shows each answer as a
 * row the person can change, and only asks what nothing here could answer.
 */

/** What the one screen sends to createCompanyFromOnboarding, in its settings. */
export type QuickSettings = Partial<
  Pick<
    CompanySettings,
    | 'entity_type'
    | 'company_name'
    | 'org_number'
    | 'address_line1'
    | 'postal_code'
    | 'city'
    | 'registered_office'
    | 'f_skatt'
    | 'vat_registered'
    | 'vat_number'
    | 'moms_period'
    | 'vat_taxable_base_over_40m'
    | 'accounting_method'
    | 'fiscal_year_start_month'
    | 'is_first_fiscal_year'
    | 'first_year_start'
    | 'first_year_end'
    | 'pays_salaries'
    | 'employer_registered'
    | 'website'
  >
>

/** Which answers came from the register (shown as found), the rest are defaults or asked. */
export type QuickField =
  | 'company_name'
  | 'entity_type'
  | 'address'
  | 'registered_office'
  | 'f_skatt'
  | 'vat_registered'
  | 'moms_period'
  | 'accounting_method'
  | 'fiscal_year'
  | 'employer'

export interface QuickAnswers {
  settings: QuickSettings
  fromRegister: QuickField[]
  /** Why the momsperiod is what it is: the register's revenue, or a plain default. */
  momsPeriodBasis: 'revenue' | 'default'
}

const MSEK = 1_000_000

/**
 * The kronor a band such as "1 000 - 2 499 tkr" spans, or null when it cannot
 * be read. "<1 tkr" (or under, mindre än) spans from nothing up to it; "Över
 * 1 000 000 tkr" (or mer än, minst, eller mer) is open upward; one plain
 * number is that amount.
 */
export function revenueRange(band: string | null | undefined): { min: number; max: number | null } | null {
  if (!band) return null
  const text = band.replace(/\u00a0/g, ' ')
  const numbers = text
    .match(/\d[\d ]*/g)
    ?.map((n) => Number(n.replace(/ /g, '')))
    .filter((n) => Number.isFinite(n))
  if (!numbers || numbers.length === 0) return null
  const unit = /mkr|msek|miljon/i.test(text) ? MSEK : 1000
  if (/^\s*(<|under\b|mindre än|upp till)/i.test(text)) return { min: 0, max: numbers[0] * unit }
  if (/^\s*(>|över\b|mer än|minst)/i.test(text) || /(eller mer|och mer|och uppåt)/i.test(text)) return { min: numbers[0] * unit, max: null }
  if (numbers.length === 1) return { min: numbers[0] * unit, max: numbers[0] * unit }
  return { min: numbers[0] * unit, max: numbers[1] * unit }
}

/**
 * The momsperiod Skatteverket gives by the size of the business (SFL 26 kap.):
 * up to 1 miljon kr a year is reported for the whole year, up to 40 miljoner
 * every quarter, above that every month. Read from the register's net revenue
 * (the momspliktig turnover is close to it); null when the register has none.
 * A band is read by its upper end: one that reaches past a limit gets the
 * shorter period, which is always allowed (a month is allowed at any size).
 */
export function momsPeriodFromRevenue(revenueSek: number | null | undefined, band?: string | null): MomsPeriod | null {
  if (typeof revenueSek === 'number' && Number.isFinite(revenueSek)) {
    if (revenueSek <= MSEK) return 'yearly'
    if (revenueSek <= 40 * MSEK) return 'quarterly'
    return 'monthly'
  }
  const range = revenueRange(band)
  if (!range) return null
  if (range.max !== null) {
    if (range.max <= MSEK) return 'yearly'
    if (range.max <= 40 * MSEK) return 'quarterly'
    return 'monthly'
  }
  // Open upward: a month only when it starts above the limit; else not known.
  return range.min >= 40 * MSEK ? 'monthly' : null
}

/**
 * Whether the register shows a business over 40 miljoner kr a year: the limit
 * above which the momsdeklaration and the arbetsgivardeklaration are due the
 * 26th of the next month (SFL 26 kap. 3 and 33 §§, getVatDeadlineForPeriod).
 * Only when it is sure: the exact revenue, or a band that starts at the limit.
 * A band that straddles it ("20 000 - 49 999 tkr") gets the monthly period,
 * which is allowed at any size, but never this: under the limit the AGI is due
 * the 12th, and the 26th would be late (bokföring.ai).
 */
export function revenueOver40m(revenueSek: number | null | undefined, band?: string | null): boolean {
  if (typeof revenueSek === 'number' && Number.isFinite(revenueSek)) return revenueSek > 40 * MSEK
  const range = revenueRange(band)
  return range !== null && range.min >= 40 * MSEK
}

/**
 * Kontantmetoden for an enskild firma, as the journey explained it, while the
 * business stays under 3 miljoner kr (BFL 5 kap. 2 §); faktureringsmetoden for
 * every other form and above that. A band is read by its upper end:
 * faktureringsmetoden is allowed at any size, kontantmetoden only below it.
 */
export function defaultAccountingMethod(entityType: EntityType | null | undefined, revenueSek?: number | null, band?: string | null): AccountingMethod {
  if (!entityType || formAccountingMethod(entityType) === 'accrual') return 'accrual'
  const range = revenueRange(band)
  const size = typeof revenueSek === 'number' ? revenueSek : range ? (range.max ?? Number.POSITIVE_INFINITY) : null
  return size !== null && size > 3 * MSEK ? 'accrual' : 'cash'
}

/** The month a räkenskapsår starts in, from the end date of one: the month after it. */
export function startMonthFromYearEnd(fiscalYearEnd: string | null | undefined): number | null {
  const m = fiscalYearEnd ? /^\d{4}-(\d{2})-\d{2}$/.exec(fiscalYearEnd) : null
  if (!m) return null
  const month = Number(m[1])
  if (month < 1 || month > 12) return null
  return month === 12 ? 1 : month + 1
}

function iso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function lastDay(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

/** The räkenskapsår running on `day` for a year that starts in `startMonth`. */
export function fiscalYearAround(day: string, startMonth: number): { start: string; end: string } {
  const [y, m] = day.split('-').map(Number)
  const startYear = m >= startMonth ? y : y - 1
  const endMonth = startMonth === 1 ? 12 : startMonth - 1
  const endYear = startMonth === 1 ? startYear : startYear + 1
  return { start: iso(startYear, startMonth, 1), end: iso(endYear, endMonth, lastDay(endYear, endMonth)) }
}

/**
 * Whether the company is in its first räkenskapsår today, from its
 * registration: the first year starts on the registration day (BFL 3 kap.)
 * and ends where the year runs out, or, while no year has been closed in the
 * register, at the end of the year running today when that keeps it within
 * the 18 months (counted as the server counts them, exceedsFiscalYearCap).
 * A company registered on the day its year starts is in its first year too:
 * there is no year before it to close or declare.
 */
export function firstYearFromRegistration(
  registrationDate: string | null | undefined,
  startMonth: number,
  today: string,
  opts: { noClosedYear: boolean },
): { start: string; end: string } | null {
  if (!registrationDate || registrationDate > today) return null
  const running = fiscalYearAround(today, startMonth)
  if (registrationDate >= running.start) return { start: registrationDate, end: running.end }
  if (!opts.noClosedYear) return null
  return exceedsFiscalYearCap(registrationDate, running.end) ? null : { start: registrationDate, end: running.end }
}

/**
 * A first year kept when its start month changes: it still starts where it
 * did and now ends where the year with the new start month that it starts in
 * runs out (the person may move the end later, within the 18 months).
 */
export function firstYearWithStartMonth(start: string, startMonth: number): { start: string; end: string } {
  return { start, end: fiscalYearAround(start, startMonth).end }
}

/**
 * A register writes addresses in capitals ("KLÖVJEVÄGEN 41", "TÄBY"). An
 * all-capital address part is written the usual way for the company's
 * invoices and letters: each word capitalised, an entrance letter ("5 B")
 * kept. Mixed case is left as it is. Company names are never changed: the
 * registered name is the name.
 */
export function addressCase(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  if (/\p{Ll}/u.test(value)) return value
  return value
    .toLowerCase()
    .replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase())
    .replace(/\b(\d+)\s+(\p{L})\b/gu, (_, n: string, ch: string) => `${n} ${ch.toUpperCase()}`)
    .replace(/^C\/o\b/i, 'c/o')
    // A flat number is written "lgh 1102".
    .replace(/\bLgh\b/g, 'lgh')
}

/** The answers a register gives, with the defaults beside them. `today` is YYYY-MM-DD in Stockholm. */
export function answersFromRegister(company: RegisterCompany, today: string): QuickAnswers {
  const fromRegister: QuickField[] = ['company_name']
  const entityType = company.entityType
  const settings: QuickSettings = {
    company_name: company.name,
    org_number: company.orgNumber,
  }
  if (entityType) {
    settings.entity_type = entityType
    fromRegister.push('entity_type')
  }
  if (company.address) {
    // A c/o line stays in the register's snapshot: Företagsuppgifter has no
    // field for a second address line, so one stored here could not be seen
    // or removed there, yet every invoice would print it.
    settings.address_line1 = addressCase(company.address.street)
    settings.postal_code = company.address.postalCode ?? undefined
    settings.city = addressCase(company.address.city)
    fromRegister.push('address')
  }
  if (entityType && companyLaw(entityType) === 'ABL' && company.municipality) {
    settings.registered_office = addressCase(company.municipality)
    fromRegister.push('registered_office')
  }
  if (company.registrations.fTax !== null) {
    settings.f_skatt = company.registrations.fTax
    fromRegister.push('f_skatt')
  }
  if (company.registrations.vat !== null) {
    settings.vat_registered = company.registrations.vat
    fromRegister.push('vat_registered')
  }
  if (company.registrations.employer !== null) {
    settings.pays_salaries = company.registrations.employer
    settings.employer_registered = company.registrations.employer
    fromRegister.push('employer')
  }
  if (company.website) settings.website = company.website

  // The period the revenue gives, kept even when the register says the
  // company is not momsregistrerad: a person who answers Ja instead gets the
  // period that fits the business. The screen sends none while the answer is Nej.
  const registerPeriod = momsPeriodFromRevenue(company.revenueSek, company.revenueBand)
  settings.moms_period = registerPeriod ?? 'quarterly'
  // bokföring.ai: over 40 miljoner the momsdeklaration is due the 26th of the next
  // month, not the 12th of the second, and the AGI the 26th, not the 12th: the
  // deadlines follow this flag. Set only when the register is sure (revenueOver40m);
  // a band that reaches past the limit gives monthly alone.
  if (registerPeriod === 'monthly' && revenueOver40m(company.revenueSek, company.revenueBand)) {
    settings.vat_taxable_base_over_40m = true
  }
  if (settings.vat_registered) settings.vat_number = deriveSwedishVatNumber(company.orgNumber) ?? undefined
  settings.accounting_method = defaultAccountingMethod(entityType, company.revenueSek, company.revenueBand)

  // Räkenskapsåret: an enskild firma follows the calendar; others the year
  // the register's last report ended.
  const locked = entityType ? fiscalYearLockedToCalendar(entityType) : false
  const startMonth = locked ? 1 : (startMonthFromYearEnd(company.fiscalYearEnd) ?? 1)
  settings.fiscal_year_start_month = startMonth
  if (company.fiscalYearEnd || locked) fromRegister.push('fiscal_year')
  const first = firstYearFromRegistration(company.registrationDate, startMonth, today, { noClosedYear: !company.fiscalYearEnd })
  settings.is_first_fiscal_year = !!first
  if (first) {
    settings.first_year_start = first.start
    settings.first_year_end = first.end
  }
  return { settings, fromRegister, momsPeriodBasis: registerPeriod ? 'revenue' : 'default' }
}

/**
 * The same facts in the shape the original lookup stored on the company
 * (companies.tic_snapshot), which the agents, the briefing and Inställningar ›
 * Företagsuppgifter's Bolagsuppgifter read: the address in the usual case,
 * as the company's own fields have it, the employer registration, and the
 * last year's net revenue where the register gives it (no operating result:
 * the register's profit figure is not that one).
 */
export type RegisterSnapshot = CompanyLookupResult & {
  registration: CompanyLookupResult['registration'] & { payroll: boolean }
  financials: { netSalesK: number | null; operatingProfitK: null } | null
}

/** The short name the original lookup stored for the two forms it named so (legalEntityType); other forms keep the register's own name. */
const SHORT_FORM_NAME: Partial<Record<EntityType, string>> = { aktiebolag: 'AB', enskild_firma: 'EF' }

export function registerSnapshot(company: RegisterCompany): RegisterSnapshot {
  const endMonth = company.fiscalYearEnd ? company.fiscalYearEnd.slice(5) : null
  const startMonth = startMonthFromYearEnd(company.fiscalYearEnd)
  const address = company.address
  return {
    companyName: company.name,
    isCeased: !company.active,
    address: address
      ? { street: addressCase(address.street) ?? null, postalCode: address.postalCode, city: addressCase(address.city) ?? null }
      : null,
    registration: {
      fTax: company.registrations.fTax === true,
      vat: company.registrations.vat === true,
      payroll: company.registrations.employer === true,
    },
    financials: company.revenueSek !== null ? { netSalesK: Math.round(company.revenueSek / 1000), operatingProfitK: null } : null,
    bankAccounts: [],
    email: null,
    phone: null,
    sniCodes: company.industries,
    fiscalYear: endMonth && startMonth ? { startMonthDay: `${String(startMonth).padStart(2, '0')}-01`, endMonthDay: endMonth } : null,
    legalEntityType: (company.entityType && SHORT_FORM_NAME[company.entityType]) || company.legalFormName,
    registrationDate: company.registrationDate ? Date.parse(`${company.registrationDate}T00:00:00Z`) : null,
  }
}

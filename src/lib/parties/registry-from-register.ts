/**
 * Parties: a company our own register knows (lib/register, Leadster), in the
 * shape the customer and supplier forms fill from (RegistryLookupFound).
 *
 * GET /api/parties/registry asks SCB's own client where its certificate is
 * set up; where it is not and our register is, the register answers instead
 * (both hold the same Företagsregistret). Only what the register gives: no
 * e-mail or phone, no employee band or workplaces. A register's capitals in
 * the address read the usual way (addressCase), the name as the parties
 * block shows names (displayNameFromRegistry). Pure.
 */
import { addressCase } from '@/lib/register/answers'
import type { RegisterCompany } from '@/lib/register/types'
import { displayNameFromRegistry } from './registry-name'
import type { RegistryLookupFound } from './registry-form-fill'
import type { RegistrySummary } from './registry-summary'

/**
 * The register's c/o line as post writes it: "c/o Anna Andersson",
 * "c/o Pronordic Admin AB". What follows c/o is a name, so it is cased as
 * the parties block cases names (AB stays AB); Leadster gives it without
 * the c/o.
 */
function coLine(value: string | null | undefined): string | null {
  const name = value?.replace(/^\s*c\/o\s*/i, '').trim()
  return name ? `c/o ${displayNameFromRegistry(name)}` : null
}

export function registryLookupFromRegister(company: RegisterCompany, fetchedAt: string): RegistryLookupFound {
  const address = company.address
  const industry = company.industries[0]
  const registry: RegistrySummary = {
    legal_name: company.name,
    legal_form: company.legalFormName,
    status: { label: company.statusLabel ?? '', active: company.active },
    warning: null,
    registrations: { f_tax: company.registrations.fTax, vat: company.registrations.vat, employer: company.registrations.employer },
    industry: industry ? { code: industry.code, label: industry.name } : null,
    seat: company.municipality,
    registered_at: company.registrationDate,
    active_since: company.startDate,
    active_until: null,
    employees_band: null,
    turnover: company.revenueBand ? { band: company.revenueBand, year: company.fiscalYearEnd?.slice(0, 4) ?? null } : null,
    workplaces: null,
    contact: {
      email: null,
      phone: null,
      address: address
        ? {
            co: coLine(address.coAddress),
            street: addressCase(address.street) ?? null,
            postal_code: address.postalCode,
            city: addressCase(address.city) ?? null,
          }
        : null,
    },
    // A legal person's momsregistreringsnummer is SE, its ten digits and 01.
    vat_number: company.registrations.vat === true ? `SE${company.orgNumber}01` : null,
    fetched_at: fetchedAt,
  }
  return { found: true, orgNumber: company.orgNumber, name: displayNameFromRegistry(company.name), registry }
}

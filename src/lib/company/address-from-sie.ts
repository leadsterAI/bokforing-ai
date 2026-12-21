/**
 * A moved company's own address from its SIE file (#ADRESS).
 *
 * The original fills the company's address at sign-up from the company
 * lookup. Where that lookup does not run (lib/launch, companyLookup), a
 * company that left its address for later meets it only at its first
 * invoice ("Företagets namn eller adress saknas"), though the file it moved
 * its books in with names it: #ADRESS kontakt utdelningsadr postadr tel, e.g.
 * "Verkstadsgatan 4" and "411 05 Göteborg".
 *
 * So when an SIE import is submitted, a company without a postal address
 * takes the street, postnummer and ort from the file, and the phone when it
 * has none. Only when the file names the company's own org number (a file
 * without #ORGNR, or one the person imported into another organisation
 * despite the warning, fills nothing), only fields that are empty, and only
 * a whole postal address (a street with a Swedish "postnummer ort" line, or
 * that line alone). An address the company already has is never touched.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { SourceOrgNumberCheck } from '@/lib/company/org-number'
import type { SIEAddressParts } from '@/lib/import/types'

/**
 * A whole postal address: a street with a postnummer or ort, or both of
 * those. The same rule as invoicing's hasPostalAddress (invoice-parties.ts),
 * kept here because the ledger's company code reaches no block.
 */
function isWholePostalAddress(a: { address_line1: string | null; address_line2: string | null; postal_code: string | null; city: string | null }): boolean {
  const street = !!a.address_line1?.trim() || !!a.address_line2?.trim()
  const postalCode = !!a.postal_code?.trim()
  const town = !!a.city?.trim()
  return (street && (postalCode || town)) || (postalCode && town)
}

export interface CompanyAddressFields {
  address_line1: string | null
  address_line2: string | null
  postal_code: string | null
  city: string | null
  phone: string | null
}

export type CompanyAddressFill = Partial<Pick<CompanyAddressFields, 'address_line1' | 'postal_code' | 'city' | 'phone'>>

/**
 * "411 05 Göteborg", "41105 GÖTEBORG" or "SE-411 05 Göteborg" as the
 * postnummer ("411 05") and the ort as written. Null for anything else (a
 * foreign postal line, a town alone).
 */
export function splitSwedishPostalLine(line: string): { postalCode: string; city: string } | null {
  const match = line.trim().match(/^(?:S(?:E)?-?\s*)?(\d{3})\s?(\d{2})\s+(\S.*)$/i)
  if (!match) return null
  const city = match[3].trim()
  if (!city) return null
  return { postalCode: `${match[1]} ${match[2]}`, city }
}

const empty = (value: string | null | undefined): boolean => !value?.trim()

/**
 * The fields to write: null when the company has a postal address already,
 * or the file gives no whole Swedish one. Pure.
 */
export function addressFillFromSie(current: CompanyAddressFields, parts: SIEAddressParts | null | undefined): CompanyAddressFill | null {
  if (!parts || isWholePostalAddress(current)) return null
  const place = parts.postal ? splitSwedishPostalLine(parts.postal) : null
  if (!place) return null
  const fill: CompanyAddressFill = {}
  if (parts.street && empty(current.address_line1) && empty(current.address_line2)) fill.address_line1 = parts.street
  if (empty(current.postal_code)) fill.postal_code = place.postalCode
  if (empty(current.city)) fill.city = place.city
  // Never a half address: what is written must make the company's whole.
  if (!isWholePostalAddress({ ...current, ...fill })) return null
  if (parts.phone && empty(current.phone)) fill.phone = parts.phone
  return Object.keys(fill).length > 0 ? fill : null
}

/**
 * Fills the company's empty address from the file, as above. Returns what it
 * wrote, or null. Best effort: a failed read or write is logged by the caller
 * and never stops the import.
 */
export async function fillCompanyAddressFromSie(
  supabase: SupabaseClient,
  companyId: string,
  parts: SIEAddressParts | null | undefined,
  orgCheck: SourceOrgNumberCheck,
): Promise<CompanyAddressFill | null> {
  if (!parts || !orgCheck.fileOrgNumber || !orgCheck.companyOrgNumber || orgCheck.mismatch) return null
  const { data, error } = await supabase
    .from('company_settings')
    .select('address_line1, address_line2, postal_code, city, phone')
    .eq('company_id', companyId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const fill = addressFillFromSie(data as CompanyAddressFields, parts)
  if (!fill) return null
  const { error: writeError } = await supabase.from('company_settings').update(fill).eq('company_id', companyId)
  if (writeError) throw writeError
  return fill
}

import type { EntityType } from '@/types'

/**
 * A company as a register knows it, in one shape whatever the source
 * (Leadster today; SCB's API-key API or Bolagsverket can answer the same way
 * later). Everything the way in fills from it; a field the source does not
 * know is null and is asked instead.
 *
 * An enskild firma's orgNumber is the owner's personnummer: it is never
 * logged and never put in a URL.
 */
export interface RegisterCompany {
  /** Ten digits, no hyphen. */
  orgNumber: string
  name: string
  /** The form this app sets up, or null when the register names another. */
  entityType: EntityType | null
  /** The register's own words for the form ("Aktiebolag", "Enskild näringsidkare"). */
  legalFormName: string | null
  /** False once the company is struck off or has ceased. */
  active: boolean
  /** The register's own words for that ("Är verksam"), where it gives them. */
  statusLabel?: string | null
  address: { street: string | null; postalCode: string | null; city: string | null; coAddress?: string | null } | null
  /** The kommun the register files the company under: an aktiebolag's säte. */
  municipality: string | null
  /** YYYY-MM-DD. */
  registrationDate: string | null
  /** YYYY-MM-DD: when the business started, where the register says. */
  startDate: string | null
  industries: { code: string; name: string }[]
  registrations: { vat: boolean | null; fTax: boolean | null; employer: boolean | null }
  /** YYYY-MM-DD of the last räkenskapsår the register holds a report for. */
  fiscalYearEnd: string | null
  /** Net revenue of that year, in kronor. */
  revenueSek: number | null
  /** The register's revenue band when the exact figure is not given ("1 000 - 2 499 tkr"). */
  revenueBand: string | null
  website: string | null
}

/** One row of the name search: enough to recognise the company and pick it. */
export interface RegisterHit {
  orgNumber: string
  name: string
  city: string | null
  entityType: EntityType | null
  legalFormName: string | null
}

/**
 * not_supported: this register does not look up this kind of number (SCB and
 * a personnummer); the page asks by hand, and the register still searches names.
 */
export type RegisterUnavailable = 'not_configured' | 'not_supported' | 'rate_limited' | 'timeout' | 'error'

export type RegisterLookup =
  | { status: 'found'; company: RegisterCompany }
  | { status: 'not_found' }
  | { status: 'unavailable'; reason: RegisterUnavailable }

export type RegisterSearch =
  | { status: 'found'; hits: RegisterHit[] }
  /**
   * soleTradersOnly: the register knows the name, but only as other people's
   * enskilda firmor, which the way in never offers by name (their number is a
   * personnummer). The page says how a sole trader finds their own instead of
   * "not known".
   */
  | { status: 'not_found'; soleTradersOnly?: boolean }
  | { status: 'unavailable'; reason: RegisterUnavailable }

/** A source of register data. Never throws for the source's own failures. */
export interface RegisterProvider {
  readonly name: string
  lookup(orgNumber: string, opts?: { signal?: AbortSignal }): Promise<RegisterLookup>
  search(query: string, opts?: { signal?: AbortSignal; limit?: number }): Promise<RegisterSearch>
}

/** Rows the name search shows. */
export const REGISTER_SEARCH_MAX = 6
/** Shortest name the search looks for. */
export const REGISTER_SEARCH_MIN_CHARS = 3

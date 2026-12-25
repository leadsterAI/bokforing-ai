/**
 * bokföring.ai: the person's pick of the app-wide year for the company being
 * looked at, mirrored in one small cookie beside its localStorage copy
 * (FiscalScopeProvider), so the dashboard layout can hand it to the provider
 * and the server's picture names the year the page then shows. Before it, the
 * sidebar's chip and every page scoped to the year waited for the browser to
 * read localStorage after hydration: a person who works in last year saw
 * "2026" on every full load, then "2025". Our rule: a reload changes nothing
 * on the screen.
 *
 * One cookie, for one company at a time (the one last restored or picked in
 * this browser), so it stays a few dozen bytes however many companies a byrå
 * opens: another company's value says nothing, and the provider then reads
 * localStorage first, as it did before the cookie. Its value names the
 * company and the pick: a period id, ALL_YEARS_VALUE, or nothing (the current
 * year). localStorage stays the person's own copy: the provider still reads
 * it once per company, follows it, and writes the cookie to match.
 *
 * Shared by the layout (server) and the provider (browser): pure apart from
 * keepFiscalChoice, which writes the cookie in the browser only.
 */
import { ALL_YEARS_VALUE } from '@/components/common/fiscal-year-storage'

export const FISCAL_CHOICE_COOKIE = 'bf_fy'

/** A year: the pick is kept as long as localStorage keeps it, so a long life, renewed on every restore. */
const MAX_AGE_SECONDS = 365 * 24 * 60 * 60

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** A stored pick as it may stand: a period id or "all years"; anything else counts as none. */
function storedPick(value: string | null | undefined): string | null {
  return value && (value === ALL_YEARS_VALUE || UUID_RE.test(value)) ? value : null
}

/**
 * The pick kept for `companyId`: a period id, ALL_YEARS_VALUE, or null (the
 * current year); undefined when the cookie holds another company's, nothing,
 * or something this module did not write.
 */
export function parseFiscalChoiceCookie(raw: string | null | undefined, companyId: string): string | null | undefined {
  if (!raw || !companyId) return undefined
  let value: string
  try {
    value = decodeURIComponent(raw)
  } catch {
    // Cut or edited by hand: unknown, and the provider follows localStorage once it has read it.
    return undefined
  }
  const dot = value.indexOf('.')
  if (dot < 0 || value.slice(0, dot) !== companyId) return undefined
  const pick = value.slice(dot + 1)
  return pick === '' ? null : (storedPick(pick) ?? undefined)
}

/** The browser: keep the company's pick (null: the current year) for the server. */
export function keepFiscalChoice(companyId: string, stored: string | null): void {
  if (typeof document === 'undefined' || !UUID_RE.test(companyId)) return
  const value = `${companyId}.${storedPick(stored) ?? ''}`
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${FISCAL_CHOICE_COOKIE}=${encodeURIComponent(value)}; Path=/; Max-Age=${MAX_AGE_SECONDS}; SameSite=Lax${secure}`
  } catch {
    // Cookies may be blocked: the year is then read in the browser, as before.
  }
}

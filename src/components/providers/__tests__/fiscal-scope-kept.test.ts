/**
 * bokföring.ai: the person's pick of the app-wide year, kept in one cookie
 * (for the company last restored) beside localStorage, so the server's
 * picture names the year a page then shows (fiscal-choice-cookie.ts). The provider is rendered on the
 * "server" (renderToStaticMarkup runs no effects), as the first picture is.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FiscalPeriod } from '@/types'

const COMPANY = '11111111-2222-4333-8444-555555555555'
const Y2026 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'
const Y2025 = 'aaaaaaaa-bbbb-4ccc-8ddd-ffffffffffff'
const period = (id: string, year: number) =>
  ({ id, name: `Räkenskapsår ${year}`, period_start: `${year}-01-01`, period_end: `${year}-12-31` }) as FiscalPeriod
let periodsLoading = false

vi.mock('@/contexts/CompanyContext', () => ({ useCompanyOptional: () => ({ company: { id: COMPANY } }) }))
vi.mock('@/lib/reference-data/hooks', () => ({
  useFiscalPeriods: () => ({ periods: [period(Y2026, 2026), period(Y2025, 2025)], isLoading: periodsLoading }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: () => {} }) }))

const { FiscalScopeProvider, useFiscalScope } = await import('../FiscalScopeProvider')
const { FISCAL_CHOICE_COOKIE, keepFiscalChoice, parseFiscalChoiceCookie } = await import('@/lib/reference-data/fiscal-choice-cookie')

function Probe() {
  const scope = useFiscalScope({ allowAll: false })
  return createElement('p', null, `${scope.ready ? 'ready' : 'waiting'} ${scope.period?.name ?? '-'}`)
}

const serverPicture = (kept?: { companyId: string; stored: string | null }) =>
  renderToStaticMarkup(createElement(FiscalScopeProvider, { kept }, createElement(Probe)))

afterEach(() => {
  periodsLoading = false
  vi.unstubAllGlobals()
})

describe('the kept year in the first picture', () => {
  it('draws the kept pick, ready, when the periods are seeded', () => {
    expect(serverPicture({ companyId: COMPANY, stored: Y2025 })).toBe('<p>ready Räkenskapsår 2025</p>')
    expect(serverPicture({ companyId: COMPANY, stored: null })).toBe('<p>ready Räkenskapsår 2026</p>')
  })

  it('waits as before without a kept pick, for another company, or before the periods', () => {
    expect(serverPicture()).toBe('<p>waiting Räkenskapsår 2026</p>')
    expect(serverPicture({ companyId: '99999999-2222-4333-8444-555555555555', stored: Y2025 })).toBe('<p>waiting Räkenskapsår 2026</p>')
    periodsLoading = true
    expect(serverPicture({ companyId: COMPANY, stored: Y2025 })).toBe('<p>waiting Räkenskapsår 2026</p>')
  })
})

describe('the cookie', () => {
  it('reads the pick for its own company only', () => {
    expect(parseFiscalChoiceCookie(`${COMPANY}.${Y2025}`, COMPANY)).toBe(Y2025)
    expect(parseFiscalChoiceCookie(encodeURIComponent(`${COMPANY}.__all__`), COMPANY)).toBe('__all__')
    expect(parseFiscalChoiceCookie(`${COMPANY}.`, COMPANY)).toBeNull()
    // Unknown: another company's, none, or not this module's.
    expect(parseFiscalChoiceCookie(`99999999-2222-4333-8444-555555555555.${Y2025}`, COMPANY)).toBeUndefined()
    expect(parseFiscalChoiceCookie(undefined, COMPANY)).toBeUndefined()
    expect(parseFiscalChoiceCookie(`${COMPANY}.2025`, COMPANY)).toBeUndefined()
    expect(parseFiscalChoiceCookie('%E0%A4%A', COMPANY)).toBeUndefined()
  })

  it('is one cookie, for the company last kept', () => {
    const writes: string[] = []
    vi.stubGlobal('document', {
      set cookie(value: string) {
        writes.push(value)
      },
    })
    vi.stubGlobal('window', { location: { protocol: 'https:' } })
    keepFiscalChoice(COMPANY, Y2025)
    keepFiscalChoice(COMPANY, null)
    expect(writes[0]).toBe(`${FISCAL_CHOICE_COOKIE}=${encodeURIComponent(`${COMPANY}.${Y2025}`)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`)
    expect(writes[1]).toBe(`${FISCAL_CHOICE_COOKIE}=${encodeURIComponent(`${COMPANY}.`)}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`)
  })
})

// API docs start page, plus the shared docs layout (left nav, code blocks with
// copy, code tabs) that the other docs pages import from here.
// Facts come from the app itself: the v1 endpoint registry, the scope list,
// the error registry and the handle registry.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from 'react'
import { useLocation, useRoute } from 'wouter'
import { Link, appLink, BRAND, GitHubMark, StartButton, copyText } from '../ui'
import { REF_GROUPS, RESOURCES, refHref, resourceBySlug, API_GUIDES, apiGuideHref } from './apiResources'
import { SUMMARIES } from './endpointSummaries'
import { loadRef, refLoaded, type RefEndpoint, type RefRow } from './refData'
import { keepsPlace, restoringLoad } from '../keepPlace'

import { API_HOST, OPENAPI_URL } from '../brand'
import { SOURCE_REPO } from '../brand-core'
export { API_HOST }
export const API_BASE = `${API_HOST}/api/v1`
export const API_VERSION = '2026-05-12'

/* ------------------------------------------------------------------ */
/* Shared building blocks for every docs page                          */
/* ------------------------------------------------------------------ */

const isExternal = (href: string) => /^https?:\/\//.test(href)

/** Link that knows about #anchors: same page uses a plain anchor, other pages use the router. */
export function DocLink({ href, className, children, current }: { href: string; className?: string; children: ReactNode; current?: boolean }) {
  const [loc] = useLocation()
  if (isExternal(href)) return <a href={href} className={className}>{children}</a>
  const i = href.indexOf('#')
  const path = i === -1 ? href : href.slice(0, i)
  const hash = i === -1 ? '' : href.slice(i)
  if (hash && (path === '' || path === loc)) return <a href={hash} className={className}>{children}</a>
  return <Link href={href} className={className} aria-current={current ? 'page' : undefined}>{children}</Link>
}

/**
 * Scrolls to the #anchor in the address after the page has drawn, and on every
 * later hash change. onHash may return another element id to scroll to.
 */
export function useHashTarget(onHash?: (hash: string) => string | void) {
  const cb = useRef(onHash)
  useLayoutEffect(() => {
    cb.current = onHash
  })
  useEffect(() => {
    const go = () => {
      const h = decodeURIComponent(window.location.hash.slice(1))
      if (!h || keepsPlace()) return
      const target = cb.current?.(h) || h
      requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ block: 'start' }))
    }
    // After the app's own scroll-to-top on route change.
    const t = window.setTimeout(go, 0)
    window.addEventListener('hashchange', go)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('hashchange', go)
    }
  }, [])
}

export function CopyButton({ text, className = '' }: { text: string; className?: string }) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return
    const t = window.setTimeout(() => setDone(false), 1600)
    return () => window.clearTimeout(t)
  }, [done])
  return (
    <button
      type="button"
      onClick={async () => setDone(await copyText(text))}
      className={`tap inline-flex h-6 items-center gap-1.5 rounded-md px-2 font-mono text-[11px] text-white/60 transition hover:bg-white/10 hover:text-white ${className}`}
    >
      {done ? (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      ) : (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>
      )}
      {done ? 'Kopierad' : 'Kopiera'}
    </button>
  )
}

/**
 * Dark code block as theirs: square corners, no bar, 12.5 px at 1.65 with 1em 1.15em around it.
 * The copy button sits in the corner and shows on hover, or when the block has focus (a tap on a
 * phone focuses it), so at rest the block looks as theirs.
 */
export function CodeBlock({ code }: { code: string; label?: string }) {
  return (
    <div className="group relative my-[15px]">
      <pre tabIndex={0} className="overflow-x-auto bg-ink px-[1.15em] py-[1em] font-mono text-[12.5px] leading-[1.65] text-paper"><code>{code}</code></pre>
      <span className="absolute right-1.5 top-1.5 rounded-md bg-ink opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        <CopyButton text={code} />
      </span>
    </div>
  )
}

// One language choice for every tab group on the page: pick Python once, see Python everywhere.
let prefLang = 'curl'
const langSubs = new Set<() => void>()
function setPrefLang(key: string) {
  prefLang = key
  langSubs.forEach((f) => f())
}
function usePrefLang() {
  return useSyncExternalStore(
    (cb) => {
      langSubs.add(cb)
      return () => {
        langSubs.delete(cb)
      }
    },
    () => prefLang,
  )
}

export type Sample = { key: 'curl' | 'js' | 'py' | 'json' | 'text'; label: string; code: string }

/** Code with tabs (curl / JavaScript / Python) and a copy button for the tab you see. */
export function CodeTabs({ samples, title }: { samples: Sample[]; title?: string }) {
  const pref = usePrefLang()
  const found = samples.findIndex((s) => s.key === pref)
  const idx = found === -1 ? 0 : found
  const cur = samples[idx]
  return (
    <div className="my-[15px] bg-ink text-paper">
      <div className="flex min-h-10 items-center gap-1 border-b border-white/10 py-1 pl-2 pr-2">
        <div role="tablist" className="flex gap-0.5">
          {samples.map((s, i) => (
            <button
              key={s.key + s.label}
              type="button"
              role="tab"
              aria-selected={i === idx}
              onClick={() => setPrefLang(s.key)}
              className={`tap h-7 rounded-md px-2.5 text-[12px] transition ${i === idx ? 'bg-white/12 font-medium text-white' : 'text-white/55 hover:text-white'}`}
            >
              {s.label}
            </button>
          ))}
        </div>
        {/* Whole, wrapping where the panel is narrow (the bar grows), never cut with a "…" (our rule). */}
        {title && <span className="ml-3 hidden min-w-0 font-mono text-[11px] leading-[1.35] text-white/50 [overflow-wrap:anywhere] sm:block">{title}</span>}
        <CopyButton text={cur.code} className="ml-auto" />
      </div>
      <pre tabIndex={0} className="overflow-x-auto px-[1.15em] py-[1em] font-mono text-[12.5px] leading-[1.65]"><code>{cur.code}</code></pre>
    </div>
  )
}

export function H1({ children }: { children: ReactNode }) {
  return <h1 id="top" className="serif mt-[6.4px] scroll-mt-28 text-[32px] leading-[1.05] tracking-[-0.015em] xl:mt-[7.7px] xl:text-[38.4px]">{children}</h1>
}

// Theirs is a quote under the h1 drawn as a plain paragraph; code in it takes the page's own
// colour instead of the grey chip, and never breaks.
export function Lead({ children }: { children: ReactNode }) {
  return <p className="mt-[19px] text-[17px] leading-[1.6] text-ink-2 [&_code]:whitespace-nowrap [&_code]:bg-paper">{children}</p>
}

export function H2({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="group serif mt-[54px] scroll-mt-24 border-b border-line pb-[9px] text-[22.4px] leading-[1.15] tracking-[-0.01em] xl:mt-[64.5px] xl:pb-[10.75px] xl:text-[26.88px]">
      <a href={`#${id}`} className="tap inline-flex items-baseline gap-2">
        {children}
        <span className="text-[0.7em] text-muted opacity-0 transition group-hover:opacity-100">#</span>
      </a>
    </h2>
  )
}

export function H3({ id, children }: { id?: string; children: ReactNode }) {
  return <h3 id={id} className="serif mt-[33px] scroll-mt-24 text-[18.4px] font-semibold leading-[1.2] tracking-[-0.005em] text-ink xl:text-[19.2px]">{children}</h3>
}

export function P({ children }: { children: ReactNode }) {
  return <p className="mt-[17px] text-[15.5px] leading-[1.7] text-ink">{children}</p>
}

/** Inline code. */
export function C({ children }: { children: ReactNode }) {
  return <code className="rounded-[4px] border border-[rgb(26_20_16/0.06)] bg-[#eceae7] px-[0.4em] py-[0.12em] font-mono text-[0.88em] text-ink [overflow-wrap:anywhere]">{children}</code>
}

export function B({ children }: { children: ReactNode }) {
  return <b className="font-semibold text-ink">{children}</b>
}

export function A({ href, children }: { href: string; children: ReactNode }) {
  return (
    <DocLink href={href} className="text-ink underline decoration-ink/30 underline-offset-[3px] hover:decoration-ink has-[>code]:no-underline [&:hover>code]:border-[rgb(26_20_16/0.18)] [&:hover>code]:bg-[#dedcd6]">
      {children}
    </DocLink>
  )
}

export function UL({ children }: { children: ReactNode }) {
  return <ul className="mt-[17px] list-disc pl-[1.4em] text-[15.5px] leading-[1.7] text-ink marker:text-muted-2 [&>li+li]:mt-[5.4px]">{children}</ul>
}

export function OL({ children }: { children: ReactNode }) {
  return <ol className="mt-[17px] list-decimal pl-[1.4em] text-[15.5px] leading-[1.7] text-ink marker:text-muted-2 [&>li+li]:mt-[5.4px]">{children}</ol>
}

// A plain table on hairlines, as theirs: small spaced capitals over the columns, 14 px rows.
// Code in a cell stays whole; where the columns need more room than a phone has, the table
// scrolls sideways instead of breaking a name letter by letter. A table with long text in
// three columns can stack instead: under 640 px each row is a block, its first cell on top
// and every other cell under it, led by its column's name.
export function DocTable({ head, rows, stack = false }: { head: ReactNode[]; rows: ReactNode[][]; stack?: boolean }) {
  const label = 'mr-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-muted'
  // A table wider than the column scrolls sideways; then the keyboard can reach and scroll it too.
  const box = useRef<HTMLDivElement>(null)
  const [scrolls, setScrolls] = useState(false)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const check = () => setScrolls(el.scrollWidth > el.clientWidth + 1)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div
      ref={box}
      tabIndex={scrolls ? 0 : undefined}
      role={scrolls ? 'region' : undefined}
      aria-label={scrolls ? 'Tabell, rulla i sidled' : undefined}
      className="my-[1.6em] overflow-x-auto text-[14px] leading-[1.7] [&_code]:[overflow-wrap:normal]"
    >
      <table className="w-full border-collapse text-left">
        <thead className={stack ? 'max-[639px]:sr-only' : undefined}>
          <tr>
            {head.map((h, i) => (
              <th key={i} className="border-b border-[rgb(26_20_16/0.18)] px-3 py-2.5 text-left align-bottom font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-muted">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={stack ? 'max-[639px]:block max-[639px]:border-b max-[639px]:border-line max-[639px]:py-3' : undefined}>
              {r.map((c, j) => (
                <td
                  key={j}
                  className={`border-b border-line p-3 align-top text-ink ${stack ? `max-[639px]:block max-[639px]:border-b-0 max-[639px]:p-0 ${j ? 'max-[639px]:mt-1.5' : 'max-[639px]:font-medium'}` : ''}`}
                >
                  {stack && j > 0 && (
                    <span aria-hidden="true" className={`${label} hidden max-[639px]:inline`}>
                      {head[j]}
                    </span>
                  )}
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Inline code for a long snake_case name in a narrow place: it breaks only after an underscore. */
export function K({ children }: { children: string }) {
  const parts = children.split(/(?<=_)/)
  return (
    <code className="rounded-[4px] border border-[rgb(26_20_16/0.06)] bg-[#eceae7] px-[0.4em] py-[0.12em] font-mono text-[0.88em] text-ink">
      {parts.flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]))}
    </code>
  )
}

/** Light note box. */
export function Note({ children }: { children: ReactNode }) {
  return <div className="mt-5 rounded-xl border border-line bg-[#fbfaf8] px-4 py-3 text-[14.5px] leading-[1.7] text-ink-2">{children}</div>
}

/* ------------------------------------------------------------------ */
/* API reference resources (same groups and matchers as the app)       */
/* ------------------------------------------------------------------ */

const FEATURED = ['companies', 'customers', 'invoices', 'suppliers', 'supplier-invoices', 'transactions', 'journal-entries', 'reports']

// Every v1 endpoint, from the app's endpoint registry: "METHOD path scope flags".
// Paths start after /api/v1. Flags: d = dry-run, s = can be staged for approval.
const ENDPOINTS: Record<string, string[]> = {
  "accounts": [
    "GET /companies/{companyId}/accounts reports:read -",
    "POST /companies/{companyId}/accounts bookkeeping:write ds",
    "POST /companies/{companyId}/accounts/activate bookkeeping:write ds",
    "POST /companies/{companyId}/accounts/deactivate bookkeeping:write ds",
    "POST /companies/{companyId}/accounts/oss-countries bookkeeping:write ds",
    "PATCH /companies/{companyId}/accounts/{number} bookkeeping:write ds",
    "DELETE /companies/{companyId}/accounts/{number} bookkeeping:write ds",
  ],
  "accrual-schedules": [
    "POST /companies/{companyId}/accrual-schedules bookkeeping:write ds",
    "POST /companies/{companyId}/accrual-schedules/{id}/cancel bookkeeping:write ds",
    "POST /companies/{companyId}/accrual-schedules/{id}/replan bookkeeping:write ds",
  ],
  "api-key": [
    "GET /api-key authenticated -",
  ],
  "articles": [
    "GET /companies/{companyId}/articles invoices:read -",
    "POST /companies/{companyId}/articles articles:write d",
  ],
  "bank-accounts": [
    "GET /companies/{companyId}/bank-connections companies:read -",
    "POST /companies/{companyId}/bank-connections/{connectionId}/sync transactions:write -",
    "GET /companies/{companyId}/bank-feed transactions:read -",
    "GET /companies/{companyId}/bank-feed/banks transactions:read -",
    "GET /companies/{companyId}/bank-feed/banks/{bic} transactions:read -",
    "POST /companies/{companyId}/bank-feed/invites transactions:bank_invite ds",
    "GET /companies/{companyId}/bank-feed/switch-progress transactions:read -",
    "GET /companies/{companyId}/cash-accounts transactions:read -",
    "POST /companies/{companyId}/cash-accounts companies:write ds",
    "POST /companies/{companyId}/cash-accounts/change-ledgers companies:write ds",
    "PUT /companies/{companyId}/cash-accounts/payee-defaults companies:write ds",
    "PATCH /companies/{companyId}/cash-accounts/{id} companies:write ds",
    "POST /companies/{companyId}/cash-accounts/{id}/set-primary companies:write ds",
  ],
  "budgets": [
    "GET /companies/{companyId}/budgets reports:read -",
    "POST /companies/{companyId}/budgets bookkeeping:write ds",
    "GET /companies/{companyId}/budgets/{id} reports:read -",
    "PATCH /companies/{companyId}/budgets/{id} bookkeeping:write ds",
    "DELETE /companies/{companyId}/budgets/{id} bookkeeping:write ds",
    "POST /companies/{companyId}/budgets/{id}/copy-actuals bookkeeping:write ds",
    "POST /companies/{companyId}/budgets/{id}/import bookkeeping:write d",
    "POST /companies/{companyId}/budgets/{id}/lines bookkeeping:write ds",
    "POST /companies/{companyId}/budgets/{id}/spread bookkeeping:write ds",
  ],
  "byra-invoicing": [
    "GET /companies/{companyId}/byra-agreements time:read -",
    "PUT /companies/{companyId}/byra-agreements time:write d",
    "GET /companies/{companyId}/byra-invoicing/earnings time:read -",
    "POST /companies/{companyId}/byra-invoicing/invoices invoices:write ds",
    "GET /companies/{companyId}/byra-invoicing/to-invoice time:read -",
  ],
  "byra-tasks": [
    "GET /byra/tasks companies:read -",
    "POST /companies/{companyId}/byra-tasks tasks:write d",
    "PATCH /companies/{companyId}/byra-tasks/{id} tasks:write d",
    "DELETE /companies/{companyId}/byra-tasks/{id} tasks:write d",
    "POST /companies/{companyId}/byra-tasks/{id}/complete tasks:write d",
  ],
  "byra-time": [
    "GET /byra/time-entries time:read -",
    "POST /byra/time-entries time:write d",
    "PATCH /byra/time-entries/{id} time:write d",
    "DELETE /byra/time-entries/{id} time:write d",
    "GET /byra/time-weeks time:read -",
    "PUT /byra/time-weeks/{week} time:write d",
    "GET /byra/work-without-time time:read -",
  ],
  "capabilities": [
    "GET /companies/{companyId}/capabilities companies:read -",
  ],
  "capital-events": [
    "POST /companies/{companyId}/capital-changes companies:write ds",
    "POST /companies/{companyId}/capital-changes/{id}/book bookkeeping:write ds",
    "GET /companies/{companyId}/capital-events companies:read -",
    "POST /companies/{companyId}/dividends companies:write ds",
    "POST /companies/{companyId}/dividends/{id}/book bookkeeping:write ds",
    "POST /companies/{companyId}/dividends/{id}/cancel bookkeeping:write ds",
    "POST /companies/{companyId}/dividends/{id}/pay bookkeeping:write ds",
    "GET /companies/{companyId}/ku31/{year} companies:read -",
    "POST /companies/{companyId}/shareholder-contributions bookkeeping:write ds",
  ],
  "cash-forecast": [
    "GET /companies/{companyId}/cash-forecast reports:read -",
    "GET /companies/{companyId}/cash-forecast-rows reports:read -",
    "POST /companies/{companyId}/cash-forecast-rows forecast:write d",
    "POST /companies/{companyId}/cash-forecast-rows/cancel forecast:write d",
  ],
  "client-links": [
    "POST /companies/{companyId}/client-links companies:write d",
  ],
  "collections": [
    "GET /companies/{companyId}/collections/candidates invoices:read -",
    "POST /companies/{companyId}/collections/payments/{paymentId}/book invoices:write ds",
    "GET /companies/{companyId}/collections/settlements invoices:read -",
    "POST /companies/{companyId}/collections/settlements/{settlementId}/book bookkeeping:write ds",
    "GET /companies/{companyId}/invoices/{id}/collection invoices:read -",
    "POST /companies/{companyId}/invoices/{id}/collection invoices:write ds",
    "POST /companies/{companyId}/invoices/{id}/collection/actions invoices:write ds",
  ],
  "commitments": [
    "GET /companies/{companyId}/agreement-obligations companies:read -",
    "GET /companies/{companyId}/agreements companies:read -",
    "POST /companies/{companyId}/agreements companies:write ds",
    "PATCH /companies/{companyId}/agreements/{id} companies:write ds",
    "POST /companies/{companyId}/agreements/{id}/end companies:write ds",
    "GET /companies/{companyId}/group-links companies:read -",
    "POST /companies/{companyId}/group-links companies:write ds",
    "PATCH /companies/{companyId}/group-links/{id} companies:write ds",
    "GET /companies/{companyId}/securities companies:read -",
    "POST /companies/{companyId}/securities companies:write ds",
    "PATCH /companies/{companyId}/securities/{id} companies:write ds",
  ],
  "companies": [
    "GET /companies companies:read -",
    "POST /companies companies:write d",
    "GET /companies/{companyId}/settings companies:read -",
    "PATCH /companies/{companyId}/settings companies:write ds",
    "PATCH /companies/{companyId}/settings/bookkeeping-lock companies:write ds",
    "GET /companies/{companyId}/settings/skattekonto-account companies:read -",
    "PATCH /companies/{companyId}/settings/skattekonto-account companies:write d",
    "PATCH /companies/{companyId}/settings/tax-profile companies:write ds",
  ],
  "company-lookup": [
    "POST /companies/{companyId}/company-lookup companies:read -",
  ],
  "company-registers": [
    "GET /companies/{companyId}/beneficial-owners companies:read -",
    "POST /companies/{companyId}/beneficial-owners/assessments companies:write ds",
    "GET /companies/{companyId}/company-roles companies:read -",
    "POST /companies/{companyId}/company-roles companies:write ds",
    "DELETE /companies/{companyId}/company-roles/{id} companies:write ds",
    "POST /companies/{companyId}/company-roles/{id}/correct companies:write ds",
    "POST /companies/{companyId}/company-roles/{id}/end companies:write ds",
    "GET /companies/{companyId}/corporate-meetings companies:read -",
    "POST /companies/{companyId}/corporate-meetings companies:write ds",
    "GET /companies/{companyId}/corporate-meetings/{id} companies:read -",
    "PATCH /companies/{companyId}/corporate-meetings/{id} companies:write ds",
    "POST /companies/{companyId}/corporate-meetings/{id}/decisions companies:write ds",
    "POST /companies/{companyId}/corporate-meetings/{id}/hold companies:write ds",
    "POST /companies/{companyId}/share-classes companies:write ds",
    "PATCH /companies/{companyId}/share-classes/{id} companies:write ds",
    "GET /companies/{companyId}/share-register companies:read -",
    "GET /companies/{companyId}/share-register/events companies:read -",
    "POST /companies/{companyId}/share-register/events companies:write ds",
    "POST /companies/{companyId}/signatory-rules companies:write ds",
  ],
  "compliance": [
    "GET /companies/{companyId}/compliance/check compliance:read -",
  ],
  "customers": [
    "GET /companies/{companyId}/customers customers:read -",
    "POST /companies/{companyId}/customers customers:write d",
    "POST /companies/{companyId}/customers/bulk-create customers:write d",
    "POST /companies/{companyId}/customers/merge customers:write ds",
    "POST /companies/{companyId}/customers/merges/{mergeId}/undo customers:write d",
    "GET /companies/{companyId}/customers/{id} customers:read -",
    "PATCH /companies/{companyId}/customers/{id} customers:write d",
    "DELETE /companies/{companyId}/customers/{id} customers:write d",
  ],
  "deadlines": [
    "GET /companies/{companyId}/deadlines reports:read -",
    "GET /companies/{companyId}/deadlines/fyllnadsinbetalning reports:read -",
    "POST /companies/{companyId}/deadlines/{id}/complete bookkeeping:write ds",
  ],
  "dimensions": [
    "GET /companies/{companyId}/dimensions dimensions:read -",
    "POST /companies/{companyId}/dimensions bookkeeping:write ds",
    "POST /companies/{companyId}/dimensions/retag bookkeeping:write d",
    "GET /companies/{companyId}/dimensions/retag-log reports:read -",
    "GET /companies/{companyId}/dimensions/rules reports:read -",
    "POST /companies/{companyId}/dimensions/rules bookkeeping:write ds",
    "PATCH /companies/{companyId}/dimensions/rules/{id} bookkeeping:write ds",
    "DELETE /companies/{companyId}/dimensions/rules/{id} bookkeeping:write ds",
    "PATCH /companies/{companyId}/dimensions/{id} bookkeeping:write ds",
    "DELETE /companies/{companyId}/dimensions/{id} bookkeeping:write ds",
    "POST /companies/{companyId}/dimensions/{id}/values bookkeeping:write d",
    "PATCH /companies/{companyId}/dimensions/{id}/values/{valueId} bookkeeping:write d",
    "DELETE /companies/{companyId}/dimensions/{id}/values/{valueId} bookkeeping:write -",
  ],
  "documents": [
    "GET /companies/{companyId}/documents documents:read -",
    "POST /companies/{companyId}/documents documents:write -",
    "GET /companies/{companyId}/documents/search documents:read -",
    "GET /companies/{companyId}/documents/{id} documents:read -",
    "DELETE /companies/{companyId}/documents/{id} documents:write ds",
    "GET /companies/{companyId}/documents/{id}/download documents:read -",
    "POST /companies/{companyId}/documents/{id}/link documents:write d",
    "POST /companies/{companyId}/documents/{id}/strike documents:write ds",
    "PUT /companies/{companyId}/documents/{id}/type documents:write ds",
  ],
  "employees": [
    "GET /companies/{companyId}/employees payroll:read -",
    "POST /companies/{companyId}/employees payroll:write d",
    "PUT /companies/{companyId}/employees/opening-balances payroll:write d",
    "GET /companies/{companyId}/employees/{id} payroll:read -",
    "PATCH /companies/{companyId}/employees/{id} payroll:write d",
    "DELETE /companies/{companyId}/employees/{id} payroll:write d",
    "GET /companies/{companyId}/employees/{id}/absence payroll:read -",
    "PUT /companies/{companyId}/employees/{id}/absence payroll:write d",
    "DELETE /companies/{companyId}/employees/{id}/absence payroll:write d",
    "GET /companies/{companyId}/employees/{id}/benefits payroll:read -",
    "POST /companies/{companyId}/employees/{id}/benefits payroll:write d",
    "PATCH /companies/{companyId}/employees/{id}/benefits/{benefitId} payroll:write d",
    "DELETE /companies/{companyId}/employees/{id}/benefits/{benefitId} payroll:write d",
    "GET /companies/{companyId}/employees/{id}/opening-balances payroll:read -",
    "PUT /companies/{companyId}/employees/{id}/opening-balances payroll:write d",
    "GET /companies/{companyId}/employees/{id}/recurring-lines payroll:read -",
    "POST /companies/{companyId}/employees/{id}/recurring-lines payroll:write d",
    "PATCH /companies/{companyId}/employees/{id}/recurring-lines/{lineId} payroll:write d",
    "DELETE /companies/{companyId}/employees/{id}/recurring-lines/{lineId} payroll:write d",
    "GET /companies/{companyId}/employees/{id}/vacation-balance payroll:read -",
    "GET /companies/{companyId}/employees/{id}/worked-days payroll:read -",
    "PUT /companies/{companyId}/employees/{id}/worked-days payroll:write d",
    "DELETE /companies/{companyId}/employees/{id}/worked-days payroll:write d",
    "GET /companies/{companyId}/salary-runs/{id}/employees payroll:read -",
    "POST /companies/{companyId}/salary-runs/{id}/employees payroll:write d",
    "GET /companies/{companyId}/salary-runs/{id}/employees/{employeeId} payroll:read -",
    "PATCH /companies/{companyId}/salary-runs/{id}/employees/{employeeId} payroll:write d",
    "DELETE /companies/{companyId}/salary-runs/{id}/employees/{employeeId} payroll:write d",
    "POST /companies/{companyId}/salary-runs/{id}/employees/{employeeId}/lines payroll:write d",
  ],
  "expense-claims": [
    "GET /companies/{companyId}/expense-claims suppliers:read -",
    "POST /companies/{companyId}/expense-claims suppliers:write ds",
    "POST /companies/{companyId}/expense-claims/payouts suppliers:write ds",
    "GET /companies/{companyId}/expense-claims/{id} suppliers:read -",
    "DELETE /companies/{companyId}/expense-claims/{id} suppliers:write ds",
    "POST /companies/{companyId}/salary-runs/{id}/employees/{employeeId}/expense-claims payroll:write ds",
    "POST /companies/{companyId}/transactions/{id}/match-expense-payout transactions:write ds",
  ],
  "fiscal-periods": [
    "PATCH /companies/{companyId}/accounting-policies companies:write ds",
    "GET /companies/{companyId}/fiscal-periods reports:read -",
    "POST /companies/{companyId}/fiscal-periods bookkeeping:write ds",
    "PATCH /companies/{companyId}/fiscal-periods/{id} bookkeeping:write ds",
    "DELETE /companies/{companyId}/fiscal-periods/{id} bookkeeping:write ds",
    "GET /companies/{companyId}/fiscal-periods/{id}/accruals-proposal reports:read -",
    "PATCH /companies/{companyId}/fiscal-periods/{id}/arsredovisning/compliance bookkeeping:write ds",
    "GET /companies/{companyId}/fiscal-periods/{id}/arsredovisning/ixbrl reports:read -",
    "GET /companies/{companyId}/fiscal-periods/{id}/arsredovisning/ixbrl/validate reports:read -",
    "POST /companies/{companyId}/fiscal-periods/{id}/arsredovisning/narrative bookkeeping:write ds",
    "GET /companies/{companyId}/fiscal-periods/{id}/arsredovisning/pdf reports:read -",
    "GET /companies/{companyId}/fiscal-periods/{id}/arsredovisning/signatures reports:read -",
    "POST /companies/{companyId}/fiscal-periods/{id}/arsredovisning/signatures bookkeeping:write ds",
    "PATCH /companies/{companyId}/fiscal-periods/{id}/arsredovisning/signatures/{signatureId} bookkeeping:write d",
    "DELETE /companies/{companyId}/fiscal-periods/{id}/arsredovisning/signatures/{signatureId} bookkeeping:write ds",
    "GET /companies/{companyId}/fiscal-periods/{id}/arsredovisning/status reports:read -",
    "POST /companies/{companyId}/fiscal-periods/{id}/arsredovisning/versions bookkeeping:write ds",
    "POST /companies/{companyId}/fiscal-periods/{id}/arsredovisning/versions/{versionId}/signing-request bookkeeping:write ds",
    "POST /companies/{companyId}/fiscal-periods/{id}/close bookkeeping:write -",
    "POST /companies/{companyId}/fiscal-periods/{id}/close-external bookkeeping:write ds",
    "POST /companies/{companyId}/fiscal-periods/{id}/currency-revaluation bookkeeping:write -",
    "PUT /companies/{companyId}/fiscal-periods/{id}/deferred-tax bookkeeping:write ds",
    "POST /companies/{companyId}/fiscal-periods/{id}/lock bookkeeping:write -",
    "POST /companies/{companyId}/fiscal-periods/{id}/opening-balances bookkeeping:write -",
    "POST /companies/{companyId}/fiscal-periods/{id}/opening-balances/correct bookkeeping:write ds",
    "POST /companies/{companyId}/fiscal-periods/{id}/opening-balances/manual bookkeeping:write ds",
    "GET /companies/{companyId}/fiscal-periods/{id}/opening-balances/split-per-project reports:read -",
    "POST /companies/{companyId}/fiscal-periods/{id}/opening-balances/split-per-project bookkeeping:write ds",
    "POST /companies/{companyId}/fiscal-periods/{id}/reopen-external bookkeeping:write ds",
    "POST /companies/{companyId}/fiscal-periods/{id}/unlock bookkeeping:write ds",
    "POST /companies/{companyId}/fiscal-periods/{id}/year-end bookkeeping:write -",
    "GET /companies/{companyId}/k3-transition reports:read -",
    "POST /companies/{companyId}/k3-transition bookkeeping:write ds",
    "PATCH /companies/{companyId}/k3-transition bookkeeping:write ds",
    "DELETE /companies/{companyId}/k3-transition bookkeeping:write ds",
    "POST /companies/{companyId}/k3-transition/commit bookkeeping:write ds",
  ],
  "fixed-assets": [
    "GET /companies/{companyId}/assets reports:read -",
    "POST /companies/{companyId}/assets bookkeeping:write d",
    "GET /companies/{companyId}/assets/{id} reports:read -",
    "PATCH /companies/{companyId}/assets/{id} bookkeeping:write d",
    "DELETE /companies/{companyId}/assets/{id} bookkeeping:write d",
    "POST /companies/{companyId}/assets/{id}/components/{componentId}/replace bookkeeping:write ds",
    "POST /companies/{companyId}/assets/{id}/dispose bookkeeping:write d",
    "PUT /companies/{companyId}/assets/{id}/tax-plan bookkeeping:write ds",
    "PUT /companies/{companyId}/assets/{id}/transition-split bookkeeping:write ds",
    "POST /companies/{companyId}/assets/{id}/value-adjustments bookkeeping:write ds",
  ],
  "health": [
    "GET /health - -",
  ],
  "imports": [
    "POST /companies/{companyId}/imports/bank transactions:write -",
    "POST /companies/{companyId}/imports/bank/{id}/undo transactions:write ds",
    "POST /companies/{companyId}/imports/deposit-specification transactions:write d",
    "GET /companies/{companyId}/imports/sie reports:read -",
    "POST /companies/{companyId}/imports/sie bookkeeping:write d",
    "POST /companies/{companyId}/imports/sie/upload bookkeeping:write -",
    "POST /companies/{companyId}/imports/sie/{id}/resume bookkeeping:write d",
    "POST /companies/{companyId}/imports/sie/{id}/undo bookkeeping:write ds",
    "POST /companies/{companyId}/imports/skattekonto-file transactions:write d",
  ],
  "inbox-items": [
    "GET /companies/{companyId}/inbox-items documents:read -",
    "POST /companies/{companyId}/inbox-items documents:write -",
    "GET /companies/{companyId}/inbox-items/inbound-mail documents:read -",
    "GET /companies/{companyId}/inbox-items/removed documents:read -",
    "GET /companies/{companyId}/inbox-items/{id} documents:read -",
    "PATCH /companies/{companyId}/inbox-items/{id} documents:write d",
    "DELETE /companies/{companyId}/inbox-items/{id} documents:write ds",
    "POST /companies/{companyId}/inbox-items/{id}/convert suppliers:write ds",
    "POST /companies/{companyId}/inbox-items/{id}/match-supplier documents:write d",
    "POST /companies/{companyId}/inbox-items/{id}/match-transaction documents:write d",
    "PUT /companies/{companyId}/inbox-items/{id}/purchase-category documents:write ds",
    "POST /companies/{companyId}/inbox-items/{id}/restore documents:write d",
    "POST /companies/{companyId}/inbox-items/{id}/stamp documents:write -",
    "POST /companies/{companyId}/inbox-items/{id}/unmatch-transaction documents:write ds",
    "GET /companies/{companyId}/purchase-categories transactions:read -",
  ],
  "invoices": [
    "GET /companies/{companyId}/invoices invoices:read -",
    "POST /companies/{companyId}/invoices invoices:draft d",
    "POST /companies/{companyId}/invoices/bulk-book invoices:write ds",
    "POST /companies/{companyId}/invoices/bulk-create invoices:draft d",
    "GET /companies/{companyId}/invoices/late-payment-interest invoices:read -",
    "GET /companies/{companyId}/invoices/{id} invoices:read -",
    "PATCH /companies/{companyId}/invoices/{id} invoices:draft d",
    "DELETE /companies/{companyId}/invoices/{id} invoices:write d",
    "GET /companies/{companyId}/invoices/{id}/attachments invoices:read -",
    "POST /companies/{companyId}/invoices/{id}/attachments invoices:draft d",
    "DELETE /companies/{companyId}/invoices/{id}/attachments/{documentId} invoices:draft d",
    "POST /companies/{companyId}/invoices/{id}/book invoices:write ds",
    "POST /companies/{companyId}/invoices/{id}/cancel invoices:write ds",
    "POST /companies/{companyId}/invoices/{id}/credit invoices:write d",
    "POST /companies/{companyId}/invoices/{id}/link-credit-note invoices:write ds",
    "POST /companies/{companyId}/invoices/{id}/mark-paid invoices:write d",
    "POST /companies/{companyId}/invoices/{id}/mark-sent invoices:write d",
    "GET /companies/{companyId}/invoices/{id}/pdf invoices:read -",
    "GET /companies/{companyId}/invoices/{id}/peppol invoices:read -",
    "GET /companies/{companyId}/invoices/{id}/peppol/deliveries invoices:read -",
    "POST /companies/{companyId}/invoices/{id}/quote-status invoices:write d",
    "POST /companies/{companyId}/invoices/{id}/send invoices:write d",
    "POST /companies/{companyId}/invoices/{id}/send-digital-mailbox invoices:write d",
    "POST /companies/{companyId}/invoices/{id}/send-payment-confirmation invoices:write d",
    "POST /companies/{companyId}/invoices/{id}/send-peppol invoices:write ds",
    "GET /companies/{companyId}/invoices/{id}/underlag invoices:read -",
    "POST /companies/{companyId}/invoices/{id}/underlag invoices:write ds",
    "DELETE /companies/{companyId}/invoices/{id}/underlag/{documentId} invoices:write ds",
  ],
  "journal-entries": [
    "GET /companies/{companyId}/journal-entries reports:read -",
    "POST /companies/{companyId}/journal-entries bookkeeping:write d",
    "POST /companies/{companyId}/journal-entries/batch-create bookkeeping:write d",
    "POST /companies/{companyId}/journal-entries/no-document-required bookkeeping:write ds",
    "POST /companies/{companyId}/journal-entries/no-document-required/by-filter bookkeeping:write ds",
    "GET /companies/{companyId}/journal-entries/{id} reports:read -",
    "PATCH /companies/{companyId}/journal-entries/{id} bookkeeping:write d",
    "DELETE /companies/{companyId}/journal-entries/{id} bookkeeping:write d",
    "POST /companies/{companyId}/journal-entries/{id}/commit bookkeeping:write d",
    "POST /companies/{companyId}/journal-entries/{id}/correct bookkeeping:write d",
    "POST /companies/{companyId}/journal-entries/{id}/correct-metadata bookkeeping:write ds",
    "PUT /companies/{companyId}/journal-entries/{id}/eu-sale-buyer bookkeeping:write ds",
    "POST /companies/{companyId}/journal-entries/{id}/no-document-required bookkeeping:write d",
    "DELETE /companies/{companyId}/journal-entries/{id}/no-document-required bookkeeping:write d",
    "PATCH /companies/{companyId}/journal-entries/{id}/notes bookkeeping:write ds",
    "GET /companies/{companyId}/journal-entries/{id}/rattelse-log reports:read -",
    "POST /companies/{companyId}/journal-entries/{id}/redate bookkeeping:write ds",
    "POST /companies/{companyId}/journal-entries/{id}/reverse bookkeeping:write d",
    "POST /companies/{companyId}/journal-entries/{id}/strike-lines bookkeeping:write ds",
  ],
  "measures": [
    "GET /companies/{companyId}/measures reports:read -",
    "GET /companies/{companyId}/measures/{measureId} reports:read -",
    "GET /companies/{companyId}/measures/{measureId}/explain reports:read -",
  ],
  "mileage-trips": [
    "GET /companies/{companyId}/mileage-trips payroll:read -",
    "POST /companies/{companyId}/mileage-trips payroll:write d",
    "POST /companies/{companyId}/mileage-trips/book bookkeeping:write d",
  ],
  "operations": [
    "GET /operations/{id} operations:read -",
  ],
  "owner-tax": [
    "GET /companies/{companyId}/k10/{year} payroll:read -",
    "PUT /companies/{companyId}/k10/{year}/owners/{partyId} companies:write ds",
    "GET /companies/{companyId}/ku20/{year} companies:read -",
    "GET /companies/{companyId}/owner-loans companies:read -",
    "POST /companies/{companyId}/owner-loans companies:write ds",
    "PATCH /companies/{companyId}/owner-loans/{id} companies:write ds",
    "POST /companies/{companyId}/owner-loans/{id}/interest companies:write ds",
  ],
  "packages": [
    "GET /companies/{companyId}/packages companies:read -",
    "POST /companies/{companyId}/packages/{packageId}/disable companies:write ds",
    "POST /companies/{companyId}/packages/{packageId}/enable companies:write ds",
  ],
  "payment-orders": [
    "GET /companies/{companyId}/payment-orders suppliers:read -",
    "POST /companies/{companyId}/payment-orders suppliers:write ds",
    "POST /companies/{companyId}/payment-orders/approve suppliers:write d",
    "GET /companies/{companyId}/payment-orders/availability suppliers:read -",
    "GET /companies/{companyId}/payment-orders/signing-link suppliers:read -",
    "POST /companies/{companyId}/payment-orders/unapprove suppliers:write d",
    "GET /companies/{companyId}/payment-orders/usage suppliers:read -",
    "GET /companies/{companyId}/payment-orders/verification suppliers:read -",
    "POST /companies/{companyId}/payment-orders/verification/start suppliers:write d",
    "GET /companies/{companyId}/payment-orders/{id} suppliers:read -",
    "POST /companies/{companyId}/payment-orders/{id}/cancel suppliers:write ds",
    "GET /companies/{companyId}/payments/creditor-lookup suppliers:read -",
    "GET /companies/{companyId}/payments/giro-numbers companies:read -",
    "POST /companies/{companyId}/payments/signing-links suppliers:write ds",
    "POST /companies/{companyId}/payments/signing-links/{id}/cancel suppliers:write ds",
  ],
  "pending-operations": [
    "GET /companies/{companyId}/pending-operations pending_operations:read -",
    "GET /companies/{companyId}/pending-operations/{id} pending_operations:read -",
    "POST /companies/{companyId}/pending-operations/{id}/approve pending_operations:approve -",
    "POST /companies/{companyId}/pending-operations/{id}/reject pending_operations:approve -",
    "POST /companies/{companyId}/pending-operations/{id}/withdraw authenticated -",
  ],
  "peppol": [
    "POST /companies/{companyId}/peppol/access-request companies:write ds",
    "GET /companies/{companyId}/peppol/registration companies:read -",
    "POST /companies/{companyId}/peppol/registration companies:write ds",
  ],
  "portfolio": [
    "GET /portfolio/overview companies:read -",
  ],
  "pos-sales": [
    "GET /companies/{companyId}/pos-sales/clearing-balance transactions:read -",
    "GET /companies/{companyId}/pos-sales/connections transactions:read -",
    "POST /companies/{companyId}/pos-sales/connections companies:write ds",
    "POST /companies/{companyId}/pos-sales/connections/{connectionId}/disconnect companies:write ds",
    "PATCH /companies/{companyId}/pos-sales/connections/{connectionId}/settings companies:write ds",
    "GET /companies/{companyId}/pos-sales/days transactions:read -",
    "GET /companies/{companyId}/pos-sales/days/{dayId} transactions:read -",
    "POST /companies/{companyId}/pos-sales/days/{dayId}/book bookkeeping:write ds",
    "POST /companies/{companyId}/pos-sales/fetch transactions:write d",
    "GET /companies/{companyId}/pos-sales/venues transactions:read -",
  ],
  "reconciliation": [
    "GET /companies/{companyId}/reconciliation/accounts reconciliation:read -",
    "GET /companies/{companyId}/reconciliation/accounts/{accountKey} reconciliation:read -",
    "GET /companies/{companyId}/reconciliation/accounts/{accountKey}/items reconciliation:read -",
    "POST /companies/{companyId}/reconciliation/accounts/{accountKey}/items/{itemId}/ignore reconciliation:write d",
    "POST /companies/{companyId}/reconciliation/accounts/{accountKey}/links reconciliation:write d",
    "DELETE /companies/{companyId}/reconciliation/accounts/{accountKey}/links/{linkId} reconciliation:write d",
    "POST /companies/{companyId}/reconciliation/accounts/{accountKey}/residual transactions:write d",
    "GET /companies/{companyId}/reconciliation/accounts/{accountKey}/signoff reconciliation:read -",
    "POST /companies/{companyId}/reconciliation/accounts/{accountKey}/signoff reconciliation:signoff d",
    "POST /companies/{companyId}/reconciliation/accounts/{accountKey}/signoff/{signoffId}/reopen reconciliation:signoff d",
    "POST /companies/{companyId}/reconciliation/bank/run transactions:write d",
    "GET /companies/{companyId}/reconciliation/bank/status transactions:read -",
  ],
  "recurring-invoice-schedules": [
    "GET /companies/{companyId}/recurring-invoice-schedules invoices:read -",
    "POST /companies/{companyId}/recurring-invoice-schedules invoices:write ds",
    "PATCH /companies/{companyId}/recurring-invoice-schedules/{id} invoices:write ds",
  ],
  "reports": [
    "GET /companies/{companyId}/audit-trail reports:read -",
    "GET /companies/{companyId}/reports/ar-ledger reports:read -",
    "GET /companies/{companyId}/reports/avgifter-basis payroll:read -",
    "GET /companies/{companyId}/reports/balance-sheet reports:read -",
    "GET /companies/{companyId}/reports/balance-sheet/pdf reports:read -",
    "GET /companies/{companyId}/reports/behandlingshistorik reports:read -",
    "GET /companies/{companyId}/reports/bokslutsbilagor reports:read -",
    "GET /companies/{companyId}/reports/budget-vs-actual reports:read -",
    "GET /companies/{companyId}/reports/continuity-check reports:read -",
    "GET /companies/{companyId}/reports/dimension-cross reports:read -",
    "GET /companies/{companyId}/reports/dimension-cross/lines reports:read -",
    "GET /companies/{companyId}/reports/dimension-pnl reports:read -",
    "GET /companies/{companyId}/reports/forenklat-arsbokslut reports:read -",
    "GET /companies/{companyId}/reports/forenklat-arsbokslut/pdf reports:read -",
    "GET /companies/{companyId}/reports/general-ledger reports:read -",
    "GET /companies/{companyId}/reports/income-statement reports:read -",
    "GET /companies/{companyId}/reports/income-statement/pdf reports:read -",
    "GET /companies/{companyId}/reports/ink2 reports:read -",
    "GET /companies/{companyId}/reports/ink2/sru reports:read -",
    "GET /companies/{companyId}/reports/ink3 reports:read -",
    "GET /companies/{companyId}/reports/journal-register reports:read -",
    "GET /companies/{companyId}/reports/kassaflodesanalys reports:read -",
    "GET /companies/{companyId}/reports/kpi reports:read -",
    "GET /companies/{companyId}/reports/monthly-breakdown reports:read -",
    "GET /companies/{companyId}/reports/ne-bilaga reports:read -",
    "GET /companies/{companyId}/reports/ne-bilaga/sru reports:read -",
    "GET /companies/{companyId}/reports/periodisk-sammanstallning reports:read -",
    "GET /companies/{companyId}/reports/periodisk-sammanstallning/csv reports:read -",
    "GET /companies/{companyId}/reports/salary-journal payroll:read -",
    "GET /companies/{companyId}/reports/sie-export reports:read -",
    "GET /companies/{companyId}/reports/supplier-ledger reports:read -",
    "GET /companies/{companyId}/reports/trial-balance reports:read -",
    "GET /companies/{companyId}/reports/vacation-liability payroll:read -",
    "GET /companies/{companyId}/reports/vat-declaration reports:read -",
    "GET /companies/{companyId}/reports/vat-declaration/eskd reports:read -",
    "GET /companies/{companyId}/reports/vat-declaration/filings reports:read -",
    "POST /companies/{companyId}/reports/vat-declaration/filings bookkeeping:write d",
    "DELETE /companies/{companyId}/reports/vat-declaration/filings bookkeeping:write d",
    "GET /companies/{companyId}/reports/vat-declaration/settlement-proposal reports:read -",
    "GET /companies/{companyId}/vat/registrations reports:read -",
    "POST /companies/{companyId}/vat/registrations bookkeeping:write ds",
    "PATCH /companies/{companyId}/vat/registrations/{id} bookkeeping:write ds",
    "POST /companies/{companyId}/vat/settlement bookkeeping:write ds",
  ],
  "salary-runs": [
    "GET /companies/{companyId}/salary-runs payroll:read -",
    "POST /companies/{companyId}/salary-runs payroll:write d",
    "GET /companies/{companyId}/salary-runs/{id} payroll:read -",
    "PATCH /companies/{companyId}/salary-runs/{id} payroll:write d",
    "DELETE /companies/{companyId}/salary-runs/{id} payroll:write d",
    "POST /companies/{companyId}/salary-runs/{id}/approve payroll:write d",
    "POST /companies/{companyId}/salary-runs/{id}/book payroll:write d",
    "POST /companies/{companyId}/salary-runs/{id}/calculate payroll:write d",
    "POST /companies/{companyId}/salary-runs/{id}/correct payroll:write d",
    "POST /companies/{companyId}/salary-runs/{id}/generate-agi payroll:write -",
    "PATCH /companies/{companyId}/salary-runs/{id}/lines/{lineId} payroll:write d",
    "DELETE /companies/{companyId}/salary-runs/{id}/lines/{lineId} payroll:write d",
    "POST /companies/{companyId}/salary-runs/{id}/mark-paid payroll:write d",
    "POST /companies/{companyId}/salary-runs/{id}/payment-file payroll:write d",
    "GET /companies/{companyId}/salary-runs/{id}/payment-files payroll:read -",
    "POST /companies/{companyId}/salary-runs/{id}/payment-orders payroll:write ds",
    "GET /companies/{companyId}/salary-runs/{id}/payslips/{employeeId}/pdf payroll:read -",
    "POST /companies/{companyId}/salary-runs/{id}/revert payroll:write ds",
    "GET /companies/{companyId}/salary-runs/{id}/review payroll:read -",
    "POST /companies/{companyId}/salary-runs/{id}/send-payslips payroll:write ds",
    "POST /companies/{companyId}/salary-runs/{id}/unapprove payroll:write ds",
    "GET /companies/{companyId}/salary/absence-days payroll:read -",
    "GET /companies/{companyId}/salary/absence-requests payroll:read -",
    "POST /companies/{companyId}/salary/absence-requests/{id}/decision payroll:write ds",
    "GET /companies/{companyId}/salary/cycle payroll:read -",
    "GET /companies/{companyId}/salary/fora-report payroll:read -",
    "GET /companies/{companyId}/salary/pay-inputs payroll:read -",
    "PUT /companies/{companyId}/salary/pay-inputs payroll:write d",
    "DELETE /companies/{companyId}/salary/pay-inputs payroll:write d",
    "GET /companies/{companyId}/salary/pay-types payroll:read -",
    "POST /companies/{companyId}/salary/pay-types payroll:write ds",
    "PATCH /companies/{companyId}/salary/pay-types/{id} payroll:write ds",
    "GET /companies/{companyId}/salary/premium-rules payroll:read -",
    "POST /companies/{companyId}/salary/premium-rules payroll:write d",
    "PATCH /companies/{companyId}/salary/premium-rules/{id} payroll:write d",
    "DELETE /companies/{companyId}/salary/premium-rules/{id} payroll:write d",
    "GET /companies/{companyId}/salary/settings payroll:read -",
    "PATCH /companies/{companyId}/salary/settings payroll:write d",
    "POST /companies/{companyId}/salary/vacation-liability/reconcile payroll:write ds",
    "POST /companies/{companyId}/salary/vacation-year-close payroll:write d",
    "GET /companies/{companyId}/salary/worked-days payroll:read -",
    "GET /companies/{companyId}/salary/worked-hours-reports payroll:read -",
    "POST /companies/{companyId}/salary/worked-hours-reports/{id}/decision payroll:write ds",
  ],
  "service-accounts": [
    "GET /companies/{companyId}/service-accounts service_accounts:manage -",
    "POST /companies/{companyId}/service-accounts service_accounts:manage -",
    "GET /companies/{companyId}/service-accounts/{id} service_accounts:manage -",
    "POST /companies/{companyId}/service-accounts/{id}/keys service_accounts:manage -",
    "POST /companies/{companyId}/service-accounts/{id}/keys/{keyId}/revoke service_accounts:manage -",
    "POST /companies/{companyId}/service-accounts/{id}/revoke service_accounts:manage -",
  ],
  "setoffs": [
    "POST /companies/{companyId}/setoffs invoices:write ds",
    "GET /companies/{companyId}/setoffs/counterparty reports:read -",
  ],
  "signing-requests": [
    "GET /companies/{companyId}/signing-requests documents:read -",
    "POST /companies/{companyId}/signing-requests documents:write ds",
    "GET /companies/{companyId}/signing-requests/{id} documents:read -",
    "POST /companies/{companyId}/signing-requests/{id}/cancel documents:write d",
    "POST /companies/{companyId}/signing-requests/{id}/signers/{signerId}/remind documents:write ds",
  ],
  "skatteverket": [
    "POST /companies/{companyId}/skattekonto/sync transactions:write d",
    "POST /companies/{companyId}/skatteverket/agi/validate-huvuduppgift compliance:read -",
    "POST /companies/{companyId}/skatteverket/agi/validate-individuppgift compliance:read -",
    "GET /companies/{companyId}/skatteverket/vat-declarations compliance:read -",
  ],
  "supplier-invoices": [
    "GET /companies/{companyId}/supplier-invoices suppliers:read -",
    "POST /companies/{companyId}/supplier-invoices suppliers:register d",
    "GET /companies/{companyId}/supplier-invoices/attest-policy suppliers:read -",
    "PUT /companies/{companyId}/supplier-invoices/attest-policy suppliers:write d",
    "POST /companies/{companyId}/supplier-invoices/attest-substitutes suppliers:write d",
    "DELETE /companies/{companyId}/supplier-invoices/attest-substitutes/{id} suppliers:write d",
    "GET /companies/{companyId}/supplier-invoices/self-billing-drafts suppliers:read -",
    "POST /companies/{companyId}/supplier-invoices/self-billing-drafts suppliers:register d",
    "GET /companies/{companyId}/supplier-invoices/self-billing-drafts/{id} suppliers:read -",
    "DELETE /companies/{companyId}/supplier-invoices/self-billing-drafts/{id} suppliers:register d",
    "POST /companies/{companyId}/supplier-invoices/self-billing-drafts/{id}/issue suppliers:write d",
    "GET /companies/{companyId}/supplier-invoices/self-billing-drafts/{id}/pdf suppliers:read -",
    "GET /companies/{companyId}/supplier-invoices/{id} suppliers:read -",
    "PATCH /companies/{companyId}/supplier-invoices/{id} suppliers:register d",
    "DELETE /companies/{companyId}/supplier-invoices/{id} suppliers:write ds",
    "POST /companies/{companyId}/supplier-invoices/{id}/approve suppliers:write d",
    "GET /companies/{companyId}/supplier-invoices/{id}/attestations suppliers:read -",
    "POST /companies/{companyId}/supplier-invoices/{id}/bank-entered suppliers:write d",
    "POST /companies/{companyId}/supplier-invoices/{id}/book suppliers:write ds",
    "POST /companies/{companyId}/supplier-invoices/{id}/change-supplier suppliers:write ds",
    "POST /companies/{companyId}/supplier-invoices/{id}/credit suppliers:write d",
    "PATCH /companies/{companyId}/supplier-invoices/{id}/items/{itemId} suppliers:write ds",
    "POST /companies/{companyId}/supplier-invoices/{id}/mark-paid suppliers:write d",
    "POST /companies/{companyId}/supplier-invoices/{id}/reject suppliers:write d",
    "GET /companies/{companyId}/supplier-invoices/{id}/self-billing-pdf suppliers:read -",
    "POST /companies/{companyId}/supplier-invoices/{id}/uncredit suppliers:write ds",
  ],
  "supplier-payment-batches": [
    "GET /companies/{companyId}/supplier-payment-batches suppliers:read -",
    "POST /companies/{companyId}/supplier-payment-batches suppliers:write ds",
    "POST /companies/{companyId}/supplier-payment-batches/preview suppliers:read -",
    "GET /companies/{companyId}/supplier-payment-batches/{id} suppliers:read -",
    "POST /companies/{companyId}/supplier-payment-batches/{id}/cancel suppliers:write ds",
    "GET /companies/{companyId}/supplier-payment-batches/{id}/file suppliers:write -",
  ],
  "suppliers": [
    "GET /companies/{companyId}/suppliers suppliers:read -",
    "POST /companies/{companyId}/suppliers suppliers:write d",
    "POST /companies/{companyId}/suppliers/bulk-create suppliers:write d",
    "GET /companies/{companyId}/suppliers/{id} suppliers:read -",
    "PATCH /companies/{companyId}/suppliers/{id} suppliers:write ds",
    "DELETE /companies/{companyId}/suppliers/{id} suppliers:write d",
  ],
  "tax-loss-carryforwards": [
    "GET /companies/{companyId}/tax-loss-carryforwards reports:read -",
    "POST /companies/{companyId}/tax-loss-carryforwards bookkeeping:write ds",
    "GET /companies/{companyId}/tax-loss-carryforwards/{id} reports:read -",
  ],
  "transactions": [
    "GET /companies/{companyId}/transactions transactions:read -",
    "POST /companies/{companyId}/transactions/batch-categorize transactions:write d",
    "POST /companies/{companyId}/transactions/bulk-book transactions:write ds",
    "POST /companies/{companyId}/transactions/ingest transactions:write d",
    "GET /companies/{companyId}/transactions/{id} transactions:read -",
    "PATCH /companies/{companyId}/transactions/{id} transactions:write d",
    "DELETE /companies/{companyId}/transactions/{id} transactions:write d",
    "POST /companies/{companyId}/transactions/{id}/attach-document transactions:write ds",
    "POST /companies/{companyId}/transactions/{id}/categorize transactions:write d",
    "POST /companies/{companyId}/transactions/{id}/detach-document transactions:write ds",
    "POST /companies/{companyId}/transactions/{id}/ignore transactions:write d",
    "DELETE /companies/{companyId}/transactions/{id}/ignore transactions:write d",
    "POST /companies/{companyId}/transactions/{id}/link-journal-entry transactions:write ds",
    "POST /companies/{companyId}/transactions/{id}/match-batch transactions:write ds",
    "POST /companies/{companyId}/transactions/{id}/match-invoice transactions:write -",
    "POST /companies/{companyId}/transactions/{id}/match-supplier-invoice transactions:write -",
    "POST /companies/{companyId}/transactions/{id}/refresh-exchange-rate transactions:write d",
    "POST /companies/{companyId}/transactions/{id}/uncategorize transactions:write d",
  ],
  "unexplained": [
    "GET /companies/{companyId}/unexplained reports:read -",
    "GET /companies/{companyId}/unexplained/{checkId} reports:read -",
    "GET /companies/{companyId}/unexplained/{checkId}/explain reports:read -",
  ],
  "voucher-gap-explanations": [
    "POST /companies/{companyId}/voucher-gap-explanations bookkeeping:write d",
  ],
  "webhooks": [
    "GET /companies/{companyId}/webhooks webhooks:manage -",
    "POST /companies/{companyId}/webhooks webhooks:manage d",
    "GET /companies/{companyId}/webhooks/{id} webhooks:manage -",
    "PATCH /companies/{companyId}/webhooks/{id} webhooks:manage d",
    "DELETE /companies/{companyId}/webhooks/{id} webhooks:manage -",
    "GET /companies/{companyId}/webhooks/{id}/deliveries webhooks:manage -",
    "POST /companies/{companyId}/webhooks/{id}/rotate-secret webhooks:manage -",
    "POST /companies/{companyId}/webhooks/{id}/test webhooks:manage -",
    "POST /companies/{companyId}/webhooks/{id}/verify webhooks:manage -",
    "POST /webhook-deliveries/{id}/retry webhooks:manage -",
  ],
  "webshop-orders": [
    "GET /companies/{companyId}/webshop-orders transactions:read -",
    "PUT /companies/{companyId}/webshop-orders transactions:write d",
    "POST /companies/{companyId}/webshop-orders/book-day bookkeeping:write ds",
    "GET /companies/{companyId}/webshop-orders/oss-underlag reports:read -",
    "GET /companies/{companyId}/webshop-orders/{orderId} transactions:read -",
    "POST /companies/{companyId}/webshop-orders/{orderId}/book bookkeeping:write ds",
    "POST /companies/{companyId}/webshop-orders/{orderId}/create-invoice invoices:write d",
  ],
}

const ENDPOINT_COUNT = Object.values(ENDPOINTS).reduce((n, list) => n + list.length, 0)

/* ------------------------------------------------------------------ */
/* Docs layout: top strip, left nav, mobile menu                       */
/* ------------------------------------------------------------------ */

type NavGroup = { title: string; links: [string, string][] }

// The guides, in the docs' own order. Each one's text is its own file under guides/.
const GUIDES = API_GUIDES

const NAV: NavGroup[] = [
  {
    title: 'Kom igång',
    links: [
      ['Introduktion', '/docs/api'],
      ['Snabbstart', apiGuideHref('forsta-fakturan')],
      ['Autentisering', '/docs/api#autentisering'],
      ['Koppla Claude', '/docs/api/connect-claude'],
    ],
  },
  { title: 'Guider', links: GUIDES.map((g) => [g.title, apiGuideHref(g.slug)] as [string, string]) },
  {
    title: 'Begrepp',
    links: [
      ['Webhooks', '/docs/api/webhooks'],
      ['Versioner', '/docs/api/versionering'],
      ['Idempotens', '/docs/api/versionering#idempotens'],
      ['Dry-run', '/docs/api/versionering#dry-run'],
      ['Godkännande', '/docs/api/versionering#godkannande'],
    ],
  },
  {
    title: 'API-referens',
    links: [['Översikt', '/docs/api/reference'] as [string, string], ...RESOURCES.map((r) => [r.label, refHref(r.slug)] as [string, string])],
  },
  {
    title: 'Referens',
    links: [
      ['Felkoder', '/docs/api/errors'],
      ['Ändringslogg', '/docs/api/changelog'],
      ['OpenAPI 3.1-spec', OPENAPI_URL],
      ['llms.txt', appLink('/llms.txt')],
      ['llms-full.txt', appLink('/llms-full.txt')],
    ],
  },
]

function DocsNav() {
  const [loc] = useLocation()
  return (
    <div className="space-y-7">
      {NAV.map((g) => (
        <div key={g.title}>
          <p className="mb-2 px-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">{g.title}</p>
          <ul className="space-y-px">
            {g.links.map(([label, href]) => {
              const active = !href.includes('#') && href === loc
              return (
                <li key={label + href}>
                  <DocLink
                    href={href}
                    current={active}
                    className={`block rounded-md px-2 py-1.5 text-[13.5px] transition-colors pointer-coarse:py-2.5 ${
                      active ? 'bg-bg-soft font-medium text-ink' : 'text-ink/75 hover:bg-bg-soft/60 hover:text-ink'
                    }`}
                  >
                    {label}
                  </DocLink>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}

// The sidebar is the same list on every docs page: it stays where it was scrolled from one page to
// the next and across a reload, and the page's own row is always in view (theirs starts at the top
// each time, so a row pressed low in the list was out of sight on the page it opened).
let navTop: number | null = null
const NAV_KEY = 'bf-docs-nav'
function useNavPlace() {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    let top = navTop
    if (top === null && restoringLoad()) {
      try {
        top = Number(sessionStorage.getItem(NAV_KEY)) || 0
      } catch {
        top = 0
      }
    }
    if (top) el.scrollTop = top
    const cur = el.querySelector('[aria-current="page"]')
    if (cur) {
      const r = cur.getBoundingClientRect()
      const b = el.getBoundingClientRect()
      if (r.top < b.top || r.bottom > b.bottom) el.scrollTop += r.top - b.top - (b.height - r.height) / 2
    }
    const onScroll = () => {
      navTop = el.scrollTop
      try {
        sessionStorage.setItem(NAV_KEY, String(Math.round(el.scrollTop)))
      } catch {
        // no room: a reload starts the list at the page's row
      }
    }
    onScroll()
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])
  return box
}

/** Two-column docs frame used by every docs page. */
export function DocsLayout({ children }: { children: ReactNode }) {
  const navBox = useNavPlace()
  return (
    <main>
      <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
        <div className="site-container flex h-[68px] items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label={BRAND.name} className="tap wordmark text-[22px] leading-none text-ink">{BRAND.name}</Link>
            <DocLink href="/docs/api" className="tap border-l border-[rgb(26_20_16/0.18)] pl-3 font-mono text-[11px] uppercase leading-none tracking-[0.16em] text-muted hover:text-ink">Docs</DocLink>
          </div>
          {/* As theirs: Produkt as a soft pill, GitHub's mark to our public source, then the two buttons. */}
          <nav className="flex items-center gap-3">
            <Link href="/" className="press hidden h-9 items-center rounded-full px-2.5 text-[13.5px] text-ink/85 transition-colors hover:bg-bg-soft hover:text-ink sm:inline-flex">Produkt</Link>
            <a href={SOURCE_REPO} target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="tap hidden h-9 items-center rounded-full px-2.5 text-ink/85 transition-colors hover:bg-bg-soft hover:text-ink sm:inline-flex">
              <GitHubMark />
            </a>
            {/* On a phone only Logga in, as theirs: two buttons beside the wordmark wrap onto two lines. */}
            <span className="hidden sm:inline-flex">
              <StartButton kbd={false} />
            </span>
            <a href={appLink('/login')} className="press ring-ui inline-flex h-8 items-center pointer-coarse:min-h-10 whitespace-nowrap rounded-md bg-white px-3 text-[13px] font-medium text-ink shadow-[0_0_0_0.5px_rgb(28_24_18/0.08),0_1px_1px_-1px_rgb(28_24_18/0.1),0_1px_2px_0_rgb(28_24_18/0.05)] hover:shadow-[0_0_0_0.5px_rgb(28_24_18/0.12),0_1px_1px_-1px_rgb(28_24_18/0.12),0_1px_3px_0_rgb(28_24_18/0.07)]">Logga in</a>
          </nav>
        </div>
      </header>
      <div className="site-container grid grid-cols-1 gap-10 py-10 md:grid-cols-[240px_minmax(0,800px)] lg:gap-14 lg:py-14">
        <aside className="hidden md:block">
          <div ref={navBox} className="sticky top-[88px] -mr-2 max-h-[calc(100vh-108px)] overflow-y-auto pb-8 pr-2">
            <DocsNav />
          </div>
        </aside>
        <div className="min-w-0">
          <details className="group mb-8 border-y border-line md:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between py-3 font-mono text-[11px] uppercase tracking-[0.16em] text-muted [&::-webkit-details-marker]:hidden">
              Meny
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="transition-transform group-open:rotate-180">
                <path d="M4 6l4 4 4-4" />
              </svg>
            </summary>
            <div className="pb-6 pt-2">
              <DocsNav />
            </div>
          </details>
          <article className="min-w-0 max-w-[780px]">{children}</article>
        </div>
      </div>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/* Page parts                                                          */
/* ------------------------------------------------------------------ */

const authSamples: Sample[] = [
  {
    key: 'curl',
    label: 'curl',
    code: `curl ${API_BASE}/companies \\
  -H "Authorization: Bearer $API_KEY"`,
  },
  {
    key: 'js',
    label: 'JavaScript',
    code: `const res = await fetch('${API_BASE}/companies', {
  headers: { Authorization: \`Bearer \${process.env.API_KEY}\` },
})
const { data, meta } = await res.json()
console.log(data.map((c) => c.name), meta.request_id)`,
  },
  {
    key: 'py',
    label: 'Python',
    code: `import os
import requests

res = requests.get(
    "${API_BASE}/companies",
    headers={"Authorization": f"Bearer {os.environ['API_KEY']}"},
)
body = res.json()
print([c["name"] for c in body["data"]], body["meta"]["request_id"])`,
  },
]

const PREFIXES: [string, string][] = [
  ['cmp', 'bolag'], ['je', 'verifikat'], ['inv', 'kundfaktura, även offert och kreditnota'], ['sinv', 'leverantörsfaktura'],
  ['cus', 'kund'], ['sup', 'leverantör'], ['txn', 'banktransaktion'], ['doc', 'dokument'],
  ['pop', 'väntande godkännande'], ['fp', 'räkenskapsperiod'], ['acs', 'periodisering'], ['emp', 'anställd'],
  ['srun', 'lönekörning'], ['art', 'artikel'], ['ast', 'anläggningstillgång'], ['dim', 'dimension'],
  ['dimv', 'dimensionsvärde'], ['inbx', 'inkorgspost'], ['exp', 'utlägg'], ['cash', 'bankkonto'],
  ['pmt', 'bankbetalning'], ['spb', 'betalfil'], ['wh', 'webhook'], ['whd', 'webhookleverans'],
  ['op', 'operation'], ['svc', 'tjänstekonto'], ['key', 'API-nyckel'], ['aud', 'loggpost'],
  ['rso', 'signerad avstämning'], ['vgap', 'förklarad lucka'], ['team', 'team, byrå eller eget'], ['sbd', 'utkast till självfaktura'],
  ['bev', 'affärshändelse, reserverad'], ['sie', 'SIE-import, reserverad'],
]

const METHOD_COLOR: Record<string, string> = {
  // A shade darker than the site's green and blue, so the small label reads at 4.5:1 on its tint.
  GET: 'text-[#276749] bg-[#e6f1ea]',
  POST: 'text-[#2a5bd0] bg-[#e6eefc]',
  PATCH: 'text-[#8a5d0c] bg-[#f8eed6]',
  PUT: 'text-[#8a5d0c] bg-[#f8eed6]',
  DELETE: 'text-[#a3483a] bg-[#f7e5e1]',
}

export function Method({ m }: { m: string }) {
  return <span className={`inline-block w-[54px] shrink-0 rounded-[5px] py-[2px] text-center font-mono text-[10.5px] font-semibold ${METHOD_COLOR[m] ?? 'bg-black/5'}`}>{m}</span>
}

function scopeLabel(s: string) {
  if (s === '-') return 'ingen nyckel'
  if (s === 'authenticated') return 'valfri nyckel'
  return s
}

/** A path that may wrap after a slash, never inside a word. */
function EndpointPath({ path }: { path: string }) {
  const parts = path.split('/')
  return (
    <code className="block font-mono text-[12.5px] leading-[1.55] text-ink [overflow-wrap:anywhere]">
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && (
            <>
              /<wbr />
            </>
          )}
          {p}
        </span>
      ))}
    </code>
  )
}

/** One endpoint: method, path and what it does (as theirs), with its scope and what it takes. */
/** The anchor of a table row's section below, once the detail is there. */
function detailAnchor(detail: RefEndpoint[] | undefined, row: string): string | undefined {
  const key = row.split(' ').slice(0, 2).join(' ')
  const e = detail?.find((x) => x.key === key)
  return e ? refAnchor(e.key, e.op) : undefined
}

function EndpointRow({ row, anchor }: { row: string; anchor?: string }) {
  const [m, path, scope, flags] = row.split(' ')
  const about = SUMMARIES[`${m} ${path}`]
  return (
    <div className="flex flex-col gap-1.5 border-t border-line px-4 py-3 sm:flex-row sm:items-start sm:gap-3">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <Method m={m} />
        <span className="min-w-0">
          {anchor ? (
            <a href={`#${anchor}`} className="tap hover:underline hover:decoration-ink/30 hover:underline-offset-4">
              <EndpointPath path={path} />
            </a>
          ) : (
            <EndpointPath path={path} />
          )}
          {about && <span className="mt-0.5 block text-[13.5px] leading-[1.5] text-muted">{about}</span>}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5 pl-[66px] text-[11px] sm:pl-0 sm:pt-px">
        <span className="rounded-full bg-[#f1efeb] px-2 py-0.5 font-mono text-ink-2">{scopeLabel(scope)}</span>
        {flags.includes('d') && <span className="rounded-full border border-line px-2 py-0.5 text-muted">dry-run</span>}
        {flags.includes('s') && <span className="rounded-full border border-line px-2 py-0.5 text-muted">godkännande</span>}
      </div>
    </div>
  )
}

function Guides() {
  return (
    <>
      <H2 id="guider">Guider</H2>
      <P>Hela flöden för de vanligaste integrationerna, steg för steg, var och en på en egen sida.</P>
      <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
        {GUIDES.map((x, i) => (
          <DocLink
            key={x.slug}
            href={apiGuideHref(x.slug)}
            className="rounded-xl bg-white/60 px-5 py-4 text-left shadow-[0_0_0_0.5px_rgb(26_20_16/0.1)] transition hover:bg-white hover:shadow-[0_0_0_1px_rgb(26_20_16/0.22),0_6px_18px_-10px_rgb(26_20_16/0.3)]"
          >
            <span className="flex items-center gap-2 text-[15px] font-medium text-ink">
              {i === 0 && <span className="rounded-full bg-[#e6eefc] px-2 py-0.5 text-[11px] font-medium text-[#2f5bc4]">Snabbstart</span>}
              {x.title}
            </span>
            <span className="mt-1 block text-[13px] leading-relaxed text-muted">{x.summary}</span>
          </DocLink>
        ))}
      </div>
    </>
  )
}

// Each guide's text is its own file (guides/<slug>.tsx), so the docs bundle stays light and a
// guide page loads only its own text. The page's HTML asks for that file
// at once (vite.config.ts). Once a guide is open the others follow in idle time, so a click to the
// next one shows its text straight away.
const GUIDE_BODIES = import.meta.glob<ComponentType>('./guides/*.tsx', { import: 'default' })
const guideBodies = new Map<string, ComponentType>()
const guideFile = (slug: string) => GUIDE_BODIES[`./guides/${slug}.tsx`]
const loadGuideBody = (slug: string) =>
  guideFile(slug)?.().then((Body) => {
    guideBodies.set(slug, Body)
    return Body
  })

/** The guide's text, or null while it is on its way. Once it is on the page, a #part in the address is scrolled to. */
function useGuideBody(slug: string) {
  const [Body, setBody] = useState<ComponentType | null>(() => guideBodies.get(slug) ?? null)
  const arrived = useRef(false)
  useEffect(() => {
    const have = guideBodies.get(slug)
    if (have) return setBody(() => have)
    setBody(null)
    let live = true
    loadGuideBody(slug)?.then((B) => {
      if (!live) return
      arrived.current = true
      setBody(() => B)
    })
    return () => {
      live = false
    }
  }, [slug])
  useEffect(() => {
    if (!Body || !arrived.current) return
    arrived.current = false
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (id && !keepsPlace()) document.getElementById(id)?.scrollIntoView({ block: 'start' })
  }, [Body])
  useEffect(() => {
    if (!Body) return
    const rest = () => {
      for (const g of GUIDES) if (!guideBodies.has(g.slug)) loadGuideBody(g.slug)?.catch(() => {})
    }
    if (typeof requestIdleCallback === 'function') requestIdleCallback(rest, { timeout: 3000 })
    else setTimeout(rest, 600)
  }, [Body])
  return Body
}

/** /docs/api/guider/<slug>: one guide, step by step. */
export function DocsGuide() {
  const [, params] = useRoute('/docs/api/guider/:slug')
  const [, go] = useLocation()
  // Their docs name the first guide the quickstart (/docs/api/cookbook/quickstart): /snabbstart is ours.
  const alias = params?.slug === 'snabbstart'
  useEffect(() => {
    if (alias) go(apiGuideHref(GUIDES[0].slug), { replace: true })
  }, [alias, go])
  const i = alias ? 0 : GUIDES.findIndex((x) => x.slug === params?.slug)
  const g = GUIDES[i]
  if (!g) {
    return (
      <DocsLayout>
        <H1>Guiden finns inte</H1>
        <P>
          Se <A href="/docs/api#guider">alla guider</A>.
        </P>
      </DocsLayout>
    )
  }
  return <GuidePage i={i} />
}

function GuidePage({ i }: { i: number }) {
  const g = GUIDES[i]
  const Body = useGuideBody(g.slug)
  const prev = GUIDES[i - 1]
  const next = GUIDES[i + 1]
  return (
    <DocsLayout>
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">{i === 0 ? 'Snabbstart' : 'Guide'}</p>
      <H1>{g.title}</H1>
      <Lead>{g.summary}</Lead>
      {Body ? <Body /> : <div className="min-h-[80vh]" aria-busy="true" />}
      <nav aria-label="Fler guider" className="mt-12 flex flex-wrap justify-between gap-4 border-t border-line pt-6 text-[14px]">
        {prev ? (
          <DocLink href={apiGuideHref(prev.slug)} className="tap text-ink-2 hover:text-ink">
            ← {prev.title}
          </DocLink>
        ) : (
          <span />
        )}
        {next && (
          <DocLink href={apiGuideHref(next.slug)} className="tap text-ink-2 hover:text-ink">
            {next.title} →
          </DocLink>
        )}
      </nav>
    </DocsLayout>
  )
}

function Reference() {
  return (
    <>
      <H2 id="referens">API-referens</H2>
      <P>Varje endpoint, sorterad per resurs. Referensen kommer från samma register som ger OpenAPI-specen, MCP-verktygen och kontrollerna i servern, så den följer koden.</P>
      <div className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-4">
        {FEATURED.map((slug) => {
          const r = resourceBySlug(slug)!
          return (
            <DocLink key={slug} href={refHref(slug)} className="rounded-lg bg-white/70 px-3 py-2.5 text-[14px] shadow-[0_0_0_0.5px_rgb(26_20_16/0.1)] transition hover:bg-white">
              {r.label}
            </DocLink>
          )
        })}
        <DocLink href="/docs/api/reference" className="rounded-lg bg-white/70 px-3 py-2.5 text-[14px] text-muted shadow-[0_0_0_0.5px_rgb(26_20_16/0.1)] transition hover:bg-white hover:text-ink">
          Alla {RESOURCES.length} resurser →
        </DocLink>
      </div>
    </>
  )
}

/** /docs/api/reference: every resource by group, with what it covers and how many endpoints. */
export function DocsReference() {
  return (
    <DocsLayout>
      <H1>API-referens</H1>
      <Lead>
        Alla {ENDPOINT_COUNT} endpoints i {BRAND.name}:s REST-API, sorterade per resurs.
      </Lead>
      <P>
        Referensen kommer från samma register som ger <A href={OPENAPI_URL}>OpenAPI 3.1-specen</A>, MCP-verktygen och kontrollerna i servern. Det finns ingen separat källa som kan halka efter koden.
      </P>
      {REF_GROUPS.map((group) => (
        <div key={group}>
          <H2 id={`grupp-${group.toLowerCase().replace(/[^a-zåäö]+/g, '-')}`}>{group}</H2>
          {RESOURCES.filter((r) => r.group === group).map((r) => (
            // As theirs: each resource a docs heading with its link, and its line as body text.
            <div key={r.slug}>
              <H3>
                <DocLink href={refHref(r.slug)} className="tap underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
                  {r.label}
                </DocLink>
                <span className="ml-2 font-sans text-[12px] font-normal tracking-normal text-muted">
                  {(ENDPOINTS[r.slug] ?? []).length} {(ENDPOINTS[r.slug] ?? []).length === 1 ? 'endpoint' : 'endpoints'}
                </span>
              </H3>
              <P>{r.desc}</P>
            </div>
          ))}
        </div>
      ))}
    </DocsLayout>
  )
}

// ---- The reference's detail per endpoint, as theirs (the app's own docs render it the same way) ----

const RISK: Record<string, string> = { low: 'låg', medium: 'medel', high: 'hög' }
const yesNo = (b: boolean) => (b ? 'ja' : 'nej')
/** The endpoint's anchor, as theirs: method and operation, "post-companies-create". */
export const refAnchor = (key: string, op: string) => `${key.split(' ')[0].toLowerCase()}-${op.replace(/\./g, '-')}`

/** The registry's texts carry `code` and **bold** only. */
function Md({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, i) =>
        part.length > 2 && part.startsWith('`') && part.endsWith('`') ? (
          <C key={i}>{part.slice(1, -1)}</C>
        ) : part.length > 4 && part.startsWith('**') && part.endsWith('**') ? (
          <B key={i}>{part.slice(2, -2)}</B>
        ) : (
          part
        ),
      )}
    </>
  )
}

function RefTable({ title, rows, required }: { title: string; rows: RefRow[]; required: boolean }) {
  if (rows.length === 0) return null
  const described = rows.some((r) => r[3])
  return (
    <>
      <P>
        <B>{title}</B>
      </P>
      <DocTable
        stack={described}
        head={['Namn', 'Typ', ...(required ? ['Krävs'] : []), ...(described ? ['Beskrivning'] : [])]}
        rows={rows.map(([name, type, req, desc]) => [
          <C key="n">{name}</C>,
          <span key="t">{type}</span>,
          ...(required ? [yesNo(req)] : []),
          ...(described ? [<Md key="d" text={desc} />] : []),
        ])}
      />
    </>
  )
}

function RefEndpointSection({ e }: { e: RefEndpoint }) {
  const [m, path] = e.key.split(' ')
  return (
    <section>
      <hr className="my-[37px] border-0 border-t border-line" />
      <h3 id={refAnchor(e.key, e.op)} className="scroll-mt-24 font-mono text-[15px] font-semibold leading-[1.5] text-ink [overflow-wrap:anywhere]">
        <C>{m}</C> /api/v1{path}
      </h3>
      <P>
        <B>
          <C>{e.op}</C>
        </B>
        {e.scope === 'authenticated' ? ' · valfri giltig nyckel, ingen behörighet' : e.scope ? <> · behörighet <C>{e.scope}</C></> : ' · öppen'}
      </P>
      <P>{SUMMARIES[e.key] ?? <Md text={e.summary} />}</P>
      {e.description && (
        <P>
          <Md text={e.description} />
        </P>
      )}
      {e.useWhen && (
        <P>
          <B>Använd när:</B> <Md text={e.useWhen} />
        </P>
      )}
      {e.dontUse && (
        <P>
          <B>Använd inte för:</B> <Md text={e.dontUse} />
        </P>
      )}
      {e.pitfalls.length > 0 && (
        <>
          <P>
            <B>Fallgropar</B>
          </P>
          <UL>
            {e.pitfalls.map((x) => (
              <li key={x}>
                <Md text={x} />
              </li>
            ))}
          </UL>
        </>
      )}
      <P>
        <B>Risk:</B> {RISK[e.risk] ?? e.risk} · <B>Idempotent:</B> {yesNo(e.idempotent)} · <B>Går att ångra:</B> {yesNo(e.reversible)} · <B>Dry-run:</B> {yesNo(e.dryRun)}
        {e.stage && (
          <>
            {' '}
            · <B>Till godkännande:</B> ja (<C>?stage=true</C>)
          </>
        )}
      </P>
      <RefTable title="Frågeparametrar" rows={e.query} required />
      <RefTable title="Begäran" rows={e.body} required />
      <RefTable title="Svarets fält" rows={e.response} required={false} />
      {e.exampleRequest && (
        <>
          <P>
            <B>Exempel på begäran</B>
          </P>
          <CodeBlock code={e.exampleRequest} />
        </>
      )}
      {e.exampleResponse && (
        <>
          <P>
            <B>Exempel på svar</B>
          </P>
          <CodeBlock code={e.exampleResponse} />
        </>
      )}
    </section>
  )
}

/** The resource's endpoints in full, once fetched; loadPageAt fetches them with the page, so they are there at once. */
function useRefDetail(slug: string | undefined) {
  const [rows, setRows] = useState(() => (slug ? refLoaded(slug) : undefined))
  useEffect(() => {
    if (!slug) return
    if (refLoaded(slug)) return setRows(refLoaded(slug))
    setRows(undefined)
    let live = true
    loadRef(slug).then((r) => live && setRows(r), () => {})
    return () => {
      live = false
    }
  }, [slug])
  return slug && rows === refLoaded(slug) ? rows : undefined
}

function ResourceDetail({ slug, rows }: { slug: string; rows: RefEndpoint[] }) {
  if (rows.length === 0) return null
  const order = new Map((ENDPOINTS[slug] ?? []).map((row, i) => [row.split(' ').slice(0, 2).join(' '), i]))
  const sorted = [...rows].sort((a, b) => (order.get(a.key) ?? 999) - (order.get(b.key) ?? 999))
  return (
    <>
      <P>Här under står varje endpoint i sin helhet. Texterna kommer från API:ts eget register och är på engelska.</P>
      {sorted.map((e) => (
        <RefEndpointSection key={e.key} e={e} />
      ))}
    </>
  )
}

/** /docs/api/reference/<slug>: one resource and its endpoints. */
export function DocsResource() {
  const [, params] = useRoute('/docs/api/reference/:slug')
  const r = params ? resourceBySlug(params.slug) : undefined
  const detail = useRefDetail(r?.slug)
  if (!r) {
    return (
      <DocsLayout>
        <H1>Resursen finns inte</H1>
        <P>
          Se <A href="/docs/api/reference">alla resurser</A>.
        </P>
      </DocsLayout>
    )
  }
  const rows = ENDPOINTS[r.slug] ?? []
  const i = RESOURCES.indexOf(r)
  const prev = RESOURCES[i - 1]
  const next = RESOURCES[i + 1]
  return (
    <DocsLayout>
      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">API-referens · {r.group}</p>
      <H1>{r.label}</H1>
      <Lead>{r.desc}</Lead>
      <H2 id="endpoints">Endpoints</H2>
      <P>
        Sökvägarna utgår från <C>{API_BASE}</C>. Vid varje endpoint står behörigheten nyckeln behöver. <B>dry-run</B> betyder att den tar <C>?dry_run=true</C>. <B>godkännande</B> betyder att den tar <C>?stage=true</C>. Fullständiga scheman finns i <A href={OPENAPI_URL}>OpenAPI-specen</A>.
      </P>
      <div className="mt-6 overflow-hidden rounded-xl border border-line bg-white [&>div:first-child]:border-t-0">
        {rows.map((row) => (
          <EndpointRow key={row} row={row} anchor={detailAnchor(detail, row)} />
        ))}
      </div>
      {detail && <ResourceDetail slug={r.slug} rows={detail} />}
      <nav aria-label="Fler resurser" className="mt-12 flex flex-wrap justify-between gap-4 border-t border-line pt-6 text-[14px]">
        {prev ? (
          <DocLink href={refHref(prev.slug)} className="tap text-ink-2 hover:text-ink">
            ← {prev.label}
          </DocLink>
        ) : (
          <span />
        )}
        {next && (
          <DocLink href={refHref(next.slug)} className="tap text-ink-2 hover:text-ink">
            {next.label} →
          </DocLink>
        )}
      </nav>
    </DocsLayout>
  )
}

export default function DocsApi() {
  // Guide anchors land on the open guide panel; Guides itself picks the guide.
  const [, go] = useLocation()
  useHashTarget((h) => {
    const slug = h === 'snabbstart' ? GUIDES[0].slug : h.startsWith('guide-') ? h.slice(6) : ''
    if (slug && GUIDES.some((g) => g.slug === slug)) go(apiGuideHref(slug), { replace: true })
  })
  return (
    <DocsLayout>
      <H1>{BRAND.name} API</H1>
      <Lead>
        Svensk dubbel bokföring som ett öppet REST-API, byggt för agenter och integrationer. API-version <C>{API_VERSION}</C>.
      </Lead>
      <P>
        API:t täcker det en integration behöver göra med ekonomin. Skapa fakturor, läs in banktransaktioner, ta fram momsdeklarationen, kör lönen och få en webhook när något ändras. Allt är byggt för agenter först: scheman som går att läsa maskinellt, förhandsvisning med dry-run, säkra omförsök och verifikatet i svaret. Steg som kräver en person, som att signera med BankID, står utskrivna i varje guide.
      </P>
      <P>
        Har ni byggt mot Stripes API känner ni igen formen. Nyckeln skickas som bearer-token, versionerna är daterade, webhooks är signerade och skrivningar tar en idempotensnyckel. Begreppen är svenska: BAS-kontoplanen, bokföringslagen, K2 och K3 och momsdeklarationen.
      </P>

      <H2 id="autentisering">Autentisering</H2>
      <P>Varje anrop skickar nyckeln som bearer-token i huvudet <C>Authorization</C>:</P>
      <CodeTabs samples={authSamples} title="GET /companies" />
      <P>
        Nycklar skapar ni i appen under <B>/settings/api</B>. Det finns två sorter:
      </P>
      <UL>
        <li>
          <B>Skarp nyckel.</B> Når bolagets riktiga data. Använd den i produktion.
        </li>
        <li>
          <B>Testnyckel</B>, med <C>test_</C> i nyckeln. Läser riktig data, men varje skrivning körs som dry-run och inget sparas. Svaren märks som test. En skrivning som inte går att provköra, som att ladda upp ett dokument, nekas med <C>403 TEST_KEY_WRITE_BLOCKED</C>. Bra för tester, demo och agenter som övar. Samma API, men inget kan gå sönder.
        </li>
      </UL>
      <P>
        Varje nyckel har en eller flera <B>behörigheter</B>, till exempel <C>invoices:read</C>, <C>invoices:write</C>, <C>payroll:write</C> och <C>webhooks:manage</C>. De styr vilka endpoints nyckeln får anropa. Behörigheten står vid varje endpoint i <A href="/docs/api/reference">referensen</A>. Saknas den svarar API:t <C>403 INSUFFICIENT_SCOPE</C>.
      </P>
      <P>
        Vill ni kontrollera en nyckel först anropar ni <C>GET /api/v1/api-key</C>. Det får varje giltig nyckel göra, oavsett behörigheter. Svaret visar läge, behörigheter och alla bolag nyckeln når, med roll och om skrivningar släpps igenom där.
      </P>
      <P>
        Gräns: 100 anrop per minut och nyckel. Över gränsen svarar API:t <C>429 RATE_LIMITED</C>.
      </P>

      <H2 id="bas-url">Bas-URL</H2>
      <CodeBlock code={API_BASE} />
      <P>Bolagets id står alltid i adressen:</P>
      <CodeBlock
        code={`GET  /api/v1/companies/{companyId}/invoices
POST /api/v1/companies/{companyId}/invoices`}
      />
      <P>
        En nyckel kan nå flera bolag, alla som användaren bakom den är medlem i. Det är adressen som avgör vilket bolag anropet gäller, aldrig ett förval. Lista bolagen nyckeln når med <C>GET /api/v1/companies</C>.
      </P>
      <P>
        Vill ni se alla bolag på en gång anropar ni <C>GET /api/v1/portfolio/overview</C>. Ett svar visar okonterat, inkorg, nästa deadline och senaste verifikat för varje bolag användaren är med i.
      </P>

      <H2 id="principer">Grundprinciper</H2>
      <P>Några saker gäller i hela API:t. Kan ni dem kan ni gissa hur en endpoint fungerar innan ni läst om den.</P>

      <H3 id="dry-run">Dry-run på de flesta skrivningar</H3>
      <P>
        Lägg till <C>?dry_run=true</C>, eller skicka <C>X-Dry-Run: true</C>, på en skrivning som stödjer det. Svaret visar posten som skulle skapas, verifikatraderna som skulle bokföras och felen som skulle uppstå. Inget sparas. I OpenAPI-specen står det som <C>x-dry-run-supported: true</C>.
      </P>
      <P>
        En skrivning som inte går att simulera nekar flaggan med <C>400 VALIDATION_ERROR</C> och kör ingenting. Dit hör bland annat periodlås, stängning och bokslut, bank- och SIE-importer, att matcha en faktura, att ta fram AGI, att ladda upp ett dokument och att godkänna ett väntande förslag. Använd dry-run när en agent testar sina indata, innan något händer på riktigt.
      </P>

      <H3 id="idempotens">Idempotency-Key på varje skrivning</H3>
      <P>
        Skicka ett UUID i huvudet <C>Idempotency-Key</C>. Samma nyckel med samma innehåll ger tillbaka det första svaret, märkt med <C>Idempotent-Replayed: true</C>. Svaren sparas i 24 timmar. Samma nyckel med annat innehåll ger <C>409 IDEMPOTENCY_KEY_REUSE</C>.
      </P>
      <P>
        Pågår den första begäran fortfarande får ni <C>409 IDEMPOTENCY_KEY_IN_PROGRESS</C>. Vänta och skicka samma begäran igen med samma nyckel. Byt inte till en ny nyckel, då körs skrivningen två gånger.
      </P>

      <H3 id="strikt">Allt eller inget</H3>
      <P>
        En skrivning kontrolleras i sin helhet innan något bokförs. Nekas den får ni en felkod och inget skrivs. Där ett senare steg kan misslyckas efter att verifikatet är bokfört säger endpointen vad som gäller.
      </P>
      <P>
        <C>{'POST /invoices/{id}/send'}</C> svarar <C>502 INVOICE_SEND_ISSUED_NOT_DELIVERED</C> när fakturan är utfärdad och bokförd men mejlet inte gick fram. Skicka den på annat sätt och anropa inte <C>/send</C> igen. En <C>{'POST /salary-runs/{id}/book'}</C> som stannar halvvägs behåller verifikaten som redan bokförts och tar över dem vid nästa försök.
      </P>

      <H3 id="referens-i-svaret">Verifikatet står i svaret</H3>
      <P>
        En skrivning som bokför ett verifikat skickar tillbaka det i <C>data</C>: <C>journal_entry_id</C>, och <C>voucher_number</C> där endpointen har det. Ni behöver inget extra anrop för att se vad som hände. <C>{'POST /salary-runs/{id}/book'}</C> och <C>/correct</C> har också ett <C>audit</C>-block i <C>meta</C> med <C>voucher_number</C>, <C>voucher_url</C> och <C>immutable_at</C>.
      </P>

      <H3 id="godkannande">Skicka till godkännande</H3>
      <P>
        Många skrivningar tar också <C>?stage=true</C>. Då bokförs inget direkt. Skrivningen blir ett väntande förslag som en person godkänner i appen, eller med <C>{'POST /pending-operations/{id}/approve'}</C>. Svaret är 202 med förslaget. En del skrivningar får bara en person godkänna. Utan <C>?stage=true</C> svarar de <C>400 STAGE_REQUIRED</C>.
      </P>

      <H3 id="versioner">Versioner</H3>
      <P>
        Huvudversionen står i adressen, <C>/api/v1/</C>. Inom v1 är svarens form daterad. Den aktuella versionen är <C>{API_VERSION}</C> och står i <C>meta.api_version</C> på varje svar. En webhook låses vid den version som gällde när den skapades.
      </P>
      <P>
        Nya fält, nya endpoints och nya felkoder kommer utan ny version och bryter inget. Att ta bort eller byta namn på ett fält kräver en ny daterad version. Den gamla finns kvar i minst sex månader. Mer om det, om idempotens och om dry-run finns på <A href="/docs/api/versionering">Versioner, idempotens och dry-run</A>.
      </P>

      <H2 id="svar">Svarets form</H2>
      <P>Alla svar har samma form:</P>
      <CodeBlock
        label="json"
        code={`{
  "data": { ... },
  "meta": {
    "request_id": "req_...",
    "api_version": "${API_VERSION}",
    "next_cursor": "...",
    "audit": { "voucher_number": "A-2026-042", "voucher_url": "..." }
  }
}`}
      />
      <P>
        Ett fel har ett <C>error</C>-objekt i stället för <C>data</C>, och inget <C>meta</C>. <C>request_id</C> ligger då inuti <C>error</C>:
      </P>
      <CodeBlock
        label="json"
        code={`{
  "error": {
    "code": "PERIOD_LOCKED",
    "message": "Bokföringen är låst för denna period.",
    "message_en": "Period is locked or closed; entries cannot be added.",
    "details": { "fiscal_period_id": "..." },
    "recovery_hint": "...",
    "docs_url": "${API_HOST}/docs/api/errors#period_locked",
    "request_id": "req_..."
  }
}`}
      />
      <P>
        Varje felkod står i <A href="/docs/api/errors">felkoderna</A>.
      </P>

      <H2 id="id">Id och typade handtag</H2>
      <P>
        Id:n är UUID. Poster i ett svar har också ett <B>typat handtag</B> bredvid id:t. Det är samma id skrivet med sin typ: <C>{'<prefix>_<UUID som 32 hextecken utan bindestreck>'}</C>. Verifikatet <C>0e9c41d2-a1b0-4c6f-9a3e-5b7d8c9f0a1b</C> blir <C>je_0e9c41d2a1b04c6f9a3e5b7d8c9f0a1b</C>. Ett sparat handtag säger alltså själv vad det pekar på.
      </P>
      <CodeBlock label="json" code={`{ "data": { "id": "0e9c41d2-a1b0-4c6f-9a3e-5b7d8c9f0a1b", "handle": "je_0e9c41d2a1b04c6f9a3e5b7d8c9f0a1b", "voucher_number": 142 } }`} />
      <UL>
        <li>
          <B>Skicka vilken form ni vill.</B> Varje id i sökvägen och varje fält som namnger en post, som <C>journal_entry_id</C>, <C>invoice_ids</C> och <C>period_id</C>, tar handtaget eller det vanliga UUID:t. Befintliga anrop fungerar som förut.
        </li>
        <li>
          <B>Fel typ nekas direkt.</B> Ett fakturahandtag där ett verifikat-id ska stå ger <C>400 HANDLE_TYPE_MISMATCH</C> innan något läses. <C>error.details.issues[]</C> visar fältet, prefixet det tar (<C>expected_prefix</C>) och prefixet ni skickade (<C>received_prefix</C>).
        </li>
        <li>
          <B>Bara tillägg.</B> Id-fälten behåller namn och värde. Bara <C>handle</C> läggs till, på poster vars typ är känd.
        </li>
        <li>
          <B>MCP.</B> Verktygen i MCP-servern tar också handtag i sina id-argument. Deras svar har fortfarande vanliga UUID.
        </li>
        <li>
          <B>Prefixen ändras aldrig</B> och används aldrig till något annat. Poster utan eget prefix tar bara UUID.
        </li>
      </UL>
      <div className="mt-5 grid grid-cols-1 gap-x-6 rounded-xl border border-line bg-white px-4 py-2 sm:grid-cols-2">
        {PREFIXES.map(([p, label]) => (
          <div key={p} className="flex items-baseline gap-3 border-b border-line py-1.5 text-[14px] last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0">
            {/* The same grey code chip as the rest of the docs, as theirs show each prefix. */}
            <span className="w-14 shrink-0"><C>{p}</C></span>
            <span className="text-ink-2">{label}</span>
          </div>
        ))}
      </div>

      <H2 id="vidare">Gå vidare</H2>
      <UL>
        <li>
          <B><A href={apiGuideHref('forsta-fakturan')}>Snabbstart</A></B>: skicka er första faktura på fem minuter.
        </li>
        <li>
          <B><A href="/docs/api/reference">API-referens</A></B>: alla endpoints, sorterade per resurs.
        </li>
        <li>
          <B><A href="/docs/api/webhooks">Webhooks</A></B>: händelser med HMAC-signerad leverans.
        </li>
        <li>
          <B><A href="/docs/api/errors">Felkoder</A></B>: varje felkod och vad den betyder.
        </li>
        <li>
          <B><A href="/docs/api/versionering">Versioner</A></B>: hur en version hålls stilla och hur ni byter.
        </li>
        <li>
          <B><A href="/docs/api/changelog">Ändringslogg</A></B>: vad som har kommit, och när.
        </li>
        <li>
          <B><A href="/docs/api/connect-claude">Koppla Claude</A></B>: MCP-servern i claude.ai, Claude Desktop, Claude Code och Cursor.
        </li>
      </UL>
      <P>För agenter som bygger själva:</P>
      <UL>
        <li>
          <B><A href={appLink('/llms.txt')}><C>/llms.txt</C></A></B>: ett kort index som agenter hittar.
        </li>
        <li>
          <B><A href={appLink('/llms-full.txt')}><C>/llms-full.txt</C></A></B>: hela dokumentationen i en fil.
        </li>
        <li>
          <B><A href={OPENAPI_URL}><C>/api/v1/openapi.json</C></A></B>: OpenAPI 3.1-specen, att generera klienter från.
        </li>
        <li>
          <B><A href={appLink('/.well-known/skills/index.json')}><C>/.well-known/skills/index.json</C></A></B>: färdiga skills som en agent kan läsa in.
        </li>
      </UL>

      <Guides />
      <Reference />
    </DocsLayout>
  )
}

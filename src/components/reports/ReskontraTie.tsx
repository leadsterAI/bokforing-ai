'use client'

// The invoice lists' facts line in the top bar: the register's open invoices
// and the account they are booked on, "3 obetalda, 45 230 kr, stämmer med
// 2440". What it says is lib/reports/reskontra-tie.ts; the figures are the
// reskontra report's own reconciliation, read after the list has landed.

import Link from 'next/link'
import useSWR from 'swr'
import { useTranslations } from 'next-intl'
import { useCompanyOptional } from '@/contexts/CompanyContext'
import { useFiscalScope } from '@/components/providers/FiscalScopeProvider'
import { hasEnded, todayIsoStockholm } from '@/lib/dates/iso'
import { formatCurrency } from '@/lib/utils'
import { WaitText } from '@/components/ui/wait-line'
import {
  customerReskontraFigures,
  reskontraAccount,
  reskontraHref,
  reskontraTie,
  supplierReskontraFigures,
  type CustomerLedgerRouteAnswer,
  type ReskontraLedger,
  type ReskontraTie,
  type SupplierLedgerRouteAnswer,
} from '@/lib/reports/reskontra-tie'

const LEDGER_ROUTE: Record<ReskontraLedger, string> = {
  supplier: '/api/reports/supplier-ledger',
  customer: '/api/reports/ar-ledger',
}

/** How long the facts line waits for its reconciliation before it gives up (no line then). */
const LEDGER_READ_TIMEOUT_MS = 20_000

async function readLedger(ledger: ReskontraLedger, periodId: string): Promise<SupplierLedgerRouteAnswer | CustomerLedgerRouteAnswer> {
  // bokföring.ai: a read that hangs ends as a failure, so the line's wait and the cover's mark end too.
  const res = await fetch(`${LEDGER_ROUTE[ledger]}?period_id=${encodeURIComponent(periodId)}`, { signal: AbortSignal.timeout(LEDGER_READ_TIMEOUT_MS) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const body = (await res.json()) as { data: SupplierLedgerRouteAnswer | CustomerLedgerRouteAnswer }
  return body.data
}

/**
 * What the line says, or null: until the figures arrive, when they cannot
 * be read, and whenever lib/reports/reskontra-tie.ts has nothing to say.
 * `enabled` holds the read until the list itself has landed, so the line
 * never competes with it; `accountingMethod` is undefined until the
 * company's settings are known (the method decides what may be said).
 *
 * The year is the one the reskontra report opens on (a started year, the
 * sidebar's), so the link lands on the reconciliation the line read. A year
 * that has ended is read as of its last day, not now: nothing is asked then.
 * `expected` is false for such a year, so the page keeps no room for a line
 * that cannot come.
 */
export function useReskontraTie(
  ledger: ReskontraLedger,
  { enabled, accountingMethod }: { enabled: boolean; accountingMethod: string | null | undefined },
): { tie: ReskontraTie | null; expected: boolean; pending: boolean } {
  const companyId = useCompanyOptional()?.company?.id ?? null
  const { period, ready } = useFiscalScope({ allowAll: false, hideFuture: true })
  const periodId = period && !hasEnded(period.period_end, todayIsoStockholm()) ? period.id : null
  const key =
    enabled && ready && periodId && companyId && accountingMethod !== undefined
      ? ['reskontra_tie', ledger, companyId, periodId]
      : null
  const { data, error } = useSWR(key, async ([, , , id]: [string, string, string, string]) => readLedger(ledger, id), {
    // A reconciliation is a few reads: not again on every return to the tab.
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  })
  const expected = !ready || periodId !== null
  // bokföring.ai: the line is still on its way: asked for and not yet answered,
  // or waiting for the year it is asked for. False once it came or failed, and
  // while it cannot be asked at all (no settings row gives no method), so a
  // wait that leans on it always ends (PageHeader's metaPending).
  const pending = key !== null ? !data && !error : enabled && !ready
  if (!data || accountingMethod === undefined) return { tie: null, expected, pending }
  const figures =
    ledger === 'supplier'
      ? supplierReskontraFigures(data as SupplierLedgerRouteAnswer)
      : customerReskontraFigures(data as CustomerLedgerRouteAnswer)
  return { tie: reskontraTie(figures, reskontraAccount(ledger), accountingMethod), expected, pending }
}

/**
 * bokföring.ai: the line's place while its read is out, once the list has
 * landed: the sentence it will most likely be, drawn as bars, from the
 * list's own open invoices ("3 obetalda, 12 500 kr", as the line says it
 * when the list and the books agree). The ledger and the method are kept in
 * the props for the callers; the shape no longer depends on them. None open, the
 * line says nothing (lib/reports/reskontra-tie.ts), so the wait draws
 * nothing either. While the list itself loads the line keeps its one
 * reserved line: what it will say is not known yet.
 */
export function ReskontraTieWait({
  count,
  total,
}: {
  ledger: ReskontraLedger
  accountingMethod: string | null | undefined
  count: number
  total: number
}) {
  const t = useTranslations('reskontra_tie')
  if (count <= 0) return null
  // In the shape of the usual line: the count and the sum alone (a line that ties says no more).
  return <WaitText>{t('open', { count, amount: formatCurrency(total, 'SEK') })}</WaitText>
}

/** The line itself: muted, with the account's figure linking to the reskontra when the two disagree. */
export function ReskontraTieSentence({ tie, ledger }: { tie: ReskontraTie; ledger: ReskontraLedger }) {
  const t = useTranslations('reskontra_tie')
  const tReports = useTranslations('reports')
  const open = t('open', { count: tie.count, amount: formatCurrency(tie.total, 'SEK') })
  // bokföring.ai (order F item 21): the account by its name and number
  // ("Kundfordringar 1510"), and a difference said in plain words: the list
  // shows one thing, "men bokföringen visar" another.
  const account = tie.kind === 'register_only' ? '' : t(ledger === 'supplier' ? 'account_supplier' : 'account_customer', { account: tie.account })
  // data-ph-mask: counts and amounts are the company's data.
  // Where the list and the books agree, the line is the count and the sum: "1 obetald, 8 125 kr" ("stämmer med
  // Kundfordringar 1510" was the accountant's way to say nothing is wrong). A difference is still said, below.
  if (tie.kind === 'ties' || tie.kind === 'register_only') return <span data-ph-mask="">{open}</span>
  return (
    <span data-ph-mask="">
      {t('differs_lead', { open })}{' '}
      <Link
        href={reskontraHref(ledger)}
        title={tReports(ledger === 'supplier' ? 'name_supplier_ledger' : 'name_kundreskontra')}
        className="underline-offset-[3px] transition-colors duration-150 hover:text-foreground hover:underline"
      >
        {t('books_show', { amount: formatCurrency(tie.accountBalance, 'SEK'), account })}
      </Link>
      {/* What to do about it, one sentence on its own line: the person's AI reads both and finds the gap. */}
      <span className="block">{t('differs_next')}</span>
    </span>
  )
}

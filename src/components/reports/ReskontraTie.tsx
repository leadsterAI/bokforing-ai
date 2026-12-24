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

async function readLedger(ledger: ReskontraLedger, periodId: string): Promise<SupplierLedgerRouteAnswer | CustomerLedgerRouteAnswer> {
  const res = await fetch(`${LEDGER_ROUTE[ledger]}?period_id=${encodeURIComponent(periodId)}`)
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
 * bokföring.ai: the line's place while it is on its way, on a phone where it
 * is a line of its own under the bar: the usual answer ("3 obetalda,
 * 12 500 kr, stämmer med Leverantörsskulder 2440") drawn as bars, so the
 * place is as tall as the line most companies get. The supplier sentence
 * takes two lines at 390 px, the customer one one: a reserve of one line
 * moved Leverantörsfakturor 20 px when the line came.
 */
export function ReskontraTieWait({ ledger }: { ledger: ReskontraLedger }) {
  const t = useTranslations('reskontra_tie')
  const open = t('open', { count: 3, amount: formatCurrency(12500, 'SEK') })
  const account = t(ledger === 'supplier' ? 'account_supplier' : 'account_customer', { account: reskontraAccount(ledger) })
  return <WaitText>{t('ties', { open, account })}</WaitText>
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
  if (tie.kind === 'ties') return <span data-ph-mask="">{t('ties', { open, account })}</span>
  if (tie.kind === 'register_only') return <span data-ph-mask="">{open}</span>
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
    </span>
  )
}

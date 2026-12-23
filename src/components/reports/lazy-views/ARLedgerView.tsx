'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ChevronDownIcon, ChevronRightIcon } from '@/components/icons'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { AccountNumber } from '@/components/ui/account-number'
import {
  ReportEmptyState,
  ReportLoadingCard,
  ReskontraErrorCard,
  ReskontraToolbar,
  KeepRange,
  AgingLines,
  agingCell,
} from '@/components/reports/report-view-shared'
import { useReportData } from '@/lib/hooks/use-report-data'
import { cn, formatAmount, formatCurrency, formatDate } from '@/lib/utils'
import { TOTAL_TD_CLASS, VTD_CLASS, VTH_CLASS } from '@/components/ui/dry-table'
import { formatVoucher } from '@/lib/bookkeeping/voucher-series-resolver'
import { PINNED_JURISDICTION, resolveAccountRole } from '@/lib/bookkeeping/account-roles'
import { todayIsoStockholm } from '@/lib/dates/iso'
import { WRAP_WHOLE_CLASS } from '@/components/ui/dry-table-classes'

// --- AR Ledger (Kundreskontra) ---

/**
 * The accounts the reconciliation card names, the ones generateARReconciliation
 * sums (1510 and 1513 in the SE pack). PINNED_JURISDICTION: the active company
 * in CompanyContext is loaded without its jurisdiction column.
 */
const RECEIVABLES_ACCOUNT = resolveAccountRole(PINNED_JURISDICTION, 'accounts_receivable')
const ROT_RUT_RECEIVABLE_ACCOUNT = resolveAccountRole(PINNED_JURISDICTION, 'rot_rut_receivable')

interface ARLedgerData {
  ledger: {
    entries: {
      customer_id: string
      customer_name: string
      invoices: {
        invoice_id: string
        invoice_number: string
        invoice_date: string
        due_date: string
        total: number
        paid_amount: number
        outstanding: number
        outstanding_sek: number | null
        days_overdue: number
        currency: string
      }[]
      current: number
      days_1_30: number
      days_31_60: number
      days_61_90: number
      days_90_plus: number
      total_outstanding: number
    }[]
    total_outstanding: number
    total_current: number
    total_overdue: number
    unpaid_count: number
    unconverted_fx_count: number
    register_coverage?: {
      covers_from: string | null
      has_pre_register_invoices: boolean
    }
  }
  reconciliation: {
    ar_ledger_total: number
    as_of_date: string | null
    account_1510_balance: number
    difference: number
    is_reconciled: boolean
    unconverted_fx_count: number
    pre_register_ar_in_period?: boolean
  } | null
}

// One line of /api/reports/ar-ledger/customer/[id]/invoices.
interface ARCustomerInvoiceLine {
  invoice_id?: string
  journal_entry_id?: string
  voucher_series: string
  voucher_number: number
}

// Inner expansion row component for AR ledger.
// Fetches per-customer invoices (with journal_entry_id) and renders each as a
// link to /bookkeeping/[id] when posted, /invoices/[id] when still draft.
function ARCustomerInvoiceRows({
  customerId,
  invoices,
}: {
  customerId: string
  invoices: {
    invoice_id: string
    invoice_number: string
    invoice_date: string
    due_date: string
    total: number
    paid_amount: number
    outstanding: number
    outstanding_sek: number | null
    days_overdue: number
    currency: string
  }[]
}) {
  const t = useTranslations('reskontra')
  // ARCustomerInvoiceRows is mounted lazily: only when a customer is
  // expanded. A failed fetch is silent: the rows still render, without the
  // verifikat link.
  const { data, loading } = useReportData<{ lines?: ARCustomerInvoiceLine[] }>(
    `/api/reports/ar-ledger/customer/${encodeURIComponent(customerId)}/invoices`,
    t('vouchers_load_failed'),
  )
  const enriched = useMemo(() => {
    const map: Record<string, { journal_entry_id: string; voucher_series: string; voucher_number: number } | undefined> = {}
    for (const line of data?.lines || []) {
      if (line.invoice_id && line.journal_entry_id) {
        map[line.invoice_id] = {
          journal_entry_id: line.journal_entry_id,
          voucher_series: line.voucher_series,
          voucher_number: line.voucher_number,
        }
      }
    }
    return map
  }, [data])

  return (
    <>
      {invoices.map((inv) => {
        const entry = enriched[inv.invoice_id]
        const targetHref = entry?.journal_entry_id
          ? `/bookkeeping/${entry.journal_entry_id}`
          : `/invoices/${inv.invoice_id}`
        const invoiceLink = (
          <Link href={targetHref} className="font-mono hover:underline underline-offset-[3px]">
            {inv.invoice_number || t('draft')}
          </Link>
        )
        // In the narrow tables the amount stands under Totalt, whose figures are
        // kronor: "93 750,00 SEK" widened that column past a phone's edge. A
        // foreign invoice names its currency on a line of its own.
        const narrowOutstanding = (
          <>
            {formatAmount(inv.outstanding)}
            {inv.currency && inv.currency !== 'SEK' && (
              <span className="block font-normal text-muted-foreground">{inv.currency}</span>
            )}
          </>
        )
        // The invoice's facts stacked in one cell, as the narrower tables show them.
        const facts = (
          <>
            {invoiceLink}
            {entry && <span className="ml-2 text-muted-foreground font-mono">{formatVoucher(entry)}</span>}
            <span className="block text-muted-foreground tabular-nums">
              {formatDate(inv.invoice_date)}, {t('due_on', { date: formatDate(inv.due_date) })}
            </span>
            <span className="block text-muted-foreground">
              {inv.days_overdue > 0 ? t('days_overdue', { days: inv.days_overdue }) : t('invoice_not_due')}
              {inv.paid_amount > 0 ? ` · ${t('paid', { amount: formatAmount(inv.paid_amount), currency: inv.currency })}` : ''}
            </span>
          </>
        )
        return (
          <React.Fragment key={inv.invoice_id}>
          {/* Below 44rem the table has five columns (the overdue buckets fold
              into Förfallet), below 30rem three (Ej förfallet and Förfallet are
              lines under the name): the invoice's facts stack in one cell and its
              outstanding amount stays under Totalt. */}
          <tr className="bg-muted/30 @[30rem]:hidden">
            <td className={VTD_CLASS} />
            <td className={cn(VTD_CLASS, 'text-xs date-figures')}>{facts}</td>
            <td className={cn(VTD_CLASS, 'pr-0 text-right text-xs font-medium tabular-nums whitespace-nowrap')}>{narrowOutstanding}</td>
          </tr>
          <tr className="bg-muted/30 hidden @[30rem]:table-row @[44rem]:hidden">
            <td className={VTD_CLASS} />
            <td className={cn(VTD_CLASS, 'text-xs date-figures')} colSpan={3}>{facts}</td>
            <td className={cn(VTD_CLASS, 'pr-0 text-right text-xs font-medium tabular-nums whitespace-nowrap')}>{narrowOutstanding}</td>
          </tr>
          <tr className="bg-muted/30 hidden @[44rem]:table-row">
            <td className={VTD_CLASS} />
            <td className={cn(VTD_CLASS, 'text-xs date-figures')} colSpan={2}>
              {invoiceLink}
              {entry && (
                <span className="ml-2 text-muted-foreground font-mono">
                  {formatVoucher(entry)}
                </span>
              )}
              <span className="text-muted-foreground ml-2 tabular-nums">{formatDate(inv.invoice_date)}</span>
              <span className="text-muted-foreground ml-2 tabular-nums">{t('due_on', { date: formatDate(inv.due_date) })}</span>
            </td>
            <td className={cn(VTD_CLASS, 'text-right text-xs text-muted-foreground')} colSpan={2}>
              {inv.days_overdue > 0 ? t('days_overdue', { days: inv.days_overdue }) : t('invoice_not_due')}
            </td>
            <td className={cn(VTD_CLASS, 'text-right text-xs text-muted-foreground')}>
              {inv.paid_amount > 0 ? t('paid', { amount: formatAmount(inv.paid_amount), currency: inv.currency }) : ''}
            </td>
            <td className={VTD_CLASS} />
            <td className={cn(VTD_CLASS, 'pr-0 text-right text-xs font-medium tabular-nums whitespace-nowrap')}>
              {formatAmount(inv.outstanding)} {inv.currency}
            </td>
          </tr>
          </React.Fragment>
        )
      })}
      {loading && (
        <tr className="bg-muted/30">
          <td className={VTD_CLASS} />
          <td colSpan={7} className={cn(VTD_CLASS, 'text-xs text-muted-foreground')}>{t('finding_vouchers')}</td>
        </tr>
      )}
    </>
  )
}

export default function ARLedgerView({ periodId }: { periodId: string }) {
  const t = useTranslations('reskontra')
  const [expandedCustomers, setExpandedCustomers] = useState<Set<string>>(new Set())
  const [asOfDate, setAsOfDate] = useState(() => todayIsoStockholm())
  const { data, loading, error, refetch } = useReportData<ARLedgerData>(
    periodId ? `/api/reports/ar-ledger?period_id=${periodId}&as_of_date=${asOfDate}` : null,
    t('ar_load_failed'),
  )

  const toggleCustomer = (customerId: string) => {
    setExpandedCustomers((prev) => {
      const next = new Set(prev)
      if (next.has(customerId)) {
        next.delete(customerId)
      } else {
        next.add(customerId)
      }
      return next
    })
  }

  if (loading) {
    return <ReportLoadingCard />
  }

  if (error) {
    return <ReskontraErrorCard message={error} onRetry={refetch} asOfDate={asOfDate} onAsOfDateChange={setAsOfDate} inputId="ar-ledger-as-of" exportBase="/api/reports/ar-ledger" />
  }

  if (!data || !data.ledger) {
    return (
      <ReportEmptyState
        title={t('ar_empty_title')}
        description={t('ar_empty_description')}
      />
    )
  }

  const { ledger, reconciliation } = data

  return (
    <div className="space-y-4">
      <ReskontraToolbar
        asOfDate={asOfDate}
        onAsOfDateChange={setAsOfDate}
        inputId="ar-ledger-as-of"
        exportBase="/api/reports/ar-ledger"
      />
      {/* Summary cards */}
      {/* The three sums side by side once their box is 34rem wide (not by the
          window: at 768 beside both menus they squeezed to "59 000,00 / kr"). */}
      <div className="@container">
      <div className="grid @[34rem]:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">{t('total_outstanding')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-display text-2xl tabular-nums">{formatCurrency(ledger.total_outstanding)}</p>
            <p className="text-xs text-muted-foreground">{t('invoice_count', { count: ledger.unpaid_count })}</p>
            {ledger.unconverted_fx_count > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t('unconverted_fx_total', { count: ledger.unconverted_fx_count })}
              </p>
            )}
            {ledger.register_coverage?.has_pre_register_invoices && ledger.register_coverage.covers_from && (
              <p className="mt-1 text-xs text-muted-foreground">
                {t('ar_pre_register', { date: formatDate(ledger.register_coverage.covers_from) })}
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">{t('not_due')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-display text-2xl tabular-nums text-success">{formatCurrency(ledger.total_current)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">{t('overdue')}</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Red only when something is overdue: a red 0,00 kr read as a problem. */}
            <p className={`font-display text-2xl tabular-nums ${ledger.total_overdue > 0 ? 'text-destructive' : ''}`}>{formatCurrency(ledger.total_overdue)}</p>
          </CardContent>
        </Card>
      </div>
      </div>

      {/* Aging table with expandable invoice details */}
      {ledger.entries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t('ar_aging_title')}</CardTitle>
          </CardHeader>
          <CardContent>
            {/* @container: below 44rem (a phone, or 768 and 985 beside both menus) the four
                overdue buckets fold into one Förfallet column, so the table fits
                without scrolling sideways. Below 30rem Ej förfallet and Förfallet stand as
                lines under the customer's name, as in Leverantörsreskontra: three amount
                columns left the name 62 px at 360 ("Fastig-hets-aktie-bolage-t") and
                pushed Totalt past the edge. */}
            <div className="@container overflow-x-auto -mx-2 px-2"><table className="w-full text-sm tabular-nums @[44rem]:min-w-[500px] [&_td.text-right]:pl-2 [&_th.text-right]:pl-2">
              <thead>
                <tr>
                  <th className={cn(VTH_CLASS, 'w-8')}></th>
                  <th className={VTH_CLASS}>{t('col_customer')}</th>
                  <th className={cn(VTH_CLASS, 'text-right hidden @[30rem]:table-cell')}>{t('not_due')}</th>
                  <th className={cn(VTH_CLASS, 'text-right hidden @[30rem]:table-cell @[44rem]:hidden')}>{t('overdue')}</th>
                  <th className={cn(VTH_CLASS, 'text-right hidden @[44rem]:table-cell')}><KeepRange text={t('col_1_30')} /></th>
                  <th className={cn(VTH_CLASS, 'text-right hidden @[44rem]:table-cell')}><KeepRange text={t('col_31_60')} /></th>
                  <th className={cn(VTH_CLASS, 'text-right hidden @[44rem]:table-cell')}><KeepRange text={t('col_61_90')} /></th>
                  <th className={cn(VTH_CLASS, 'text-right hidden @[44rem]:table-cell')}><KeepRange text={t('col_90_plus')} /></th>
                  <th className={cn(VTH_CLASS, 'pr-0 text-right')}>{t('col_total')}</th>
                </tr>
              </thead>
              <tbody>
                {ledger.entries.map((entry) => {
                  const isExpanded = expandedCustomers.has(entry.customer_id)
                  return (
                    <React.Fragment key={entry.customer_id}>
                      <tr
                        className="cursor-pointer hover:bg-secondary/35"
                        onClick={() => toggleCustomer(entry.customer_id)}
                      >
                        <td className={VTD_CLASS}>
                          {isExpanded ? (
                            <ChevronDownIcon className="h-4 w-4" />
                          ) : (
                            <ChevronRightIcon className="h-4 w-4" />
                          )}
                        </td>
                        <td className={VTD_CLASS}>
                          {/* A long name may split (Swedish hyphenation) so the table fits a phone. */}
                          <span lang="sv" className={WRAP_WHOLE_CLASS}>{entry.customer_name}</span>
                          <AgingLines notDue={entry.current} overdue={entry.days_1_30 + entry.days_31_60 + entry.days_61_90 + entry.days_90_plus} />
                        </td>
                        <td className={cn(VTD_CLASS, 'text-right hidden @[30rem]:table-cell')}>{agingCell(entry.current)}</td>
                        <td className={cn(VTD_CLASS, 'text-right text-destructive hidden @[30rem]:table-cell @[44rem]:hidden')}>{agingCell(entry.days_1_30 + entry.days_31_60 + entry.days_61_90 + entry.days_90_plus)}</td>
                        <td className={cn(VTD_CLASS, 'text-right hidden @[44rem]:table-cell')}>{agingCell(entry.days_1_30)}</td>
                        <td className={cn(VTD_CLASS, 'text-right hidden @[44rem]:table-cell')}>{agingCell(entry.days_31_60)}</td>
                        <td className={cn(VTD_CLASS, 'text-right hidden @[44rem]:table-cell')}>{agingCell(entry.days_61_90)}</td>
                        <td className={cn(VTD_CLASS, 'text-right text-destructive hidden @[44rem]:table-cell')}>{agingCell(entry.days_90_plus)}</td>
                        <td className={cn(VTD_CLASS, 'pr-0 text-right font-medium')}>{formatAmount(entry.total_outstanding)}</td>
                      </tr>
                      {isExpanded && (
                        <ARCustomerInvoiceRows
                          customerId={entry.customer_id}
                          invoices={entry.invoices}
                        />
                      )}
                    </React.Fragment>
                  )
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td className={TOTAL_TD_CLASS}></td>
                  <td className={cn(TOTAL_TD_CLASS, 'align-top')}>
                    {t('sum')}
                    <AgingLines notDue={ledger.entries.reduce((s, e) => s + e.current, 0)} overdue={ledger.total_overdue} />
                  </td>
                  <td className={cn(TOTAL_TD_CLASS, 'text-right hidden @[30rem]:table-cell')}>{formatAmount(ledger.entries.reduce((s, e) => s + e.current, 0))}</td>
                  <td className={cn(TOTAL_TD_CLASS, 'text-right hidden @[30rem]:table-cell @[44rem]:hidden', ledger.total_overdue > 0 && 'text-destructive')}>{formatAmount(ledger.total_overdue)}</td>
                  <td className={cn(TOTAL_TD_CLASS, 'text-right hidden @[44rem]:table-cell')}>{formatAmount(ledger.entries.reduce((s, e) => s + e.days_1_30, 0))}</td>
                  <td className={cn(TOTAL_TD_CLASS, 'text-right hidden @[44rem]:table-cell')}>{formatAmount(ledger.entries.reduce((s, e) => s + e.days_31_60, 0))}</td>
                  <td className={cn(TOTAL_TD_CLASS, 'text-right hidden @[44rem]:table-cell')}>{formatAmount(ledger.entries.reduce((s, e) => s + e.days_61_90, 0))}</td>
                  <td className={cn(TOTAL_TD_CLASS, 'text-right hidden @[44rem]:table-cell', ledger.entries.some((e) => e.days_90_plus > 0) && 'text-destructive')}>{formatAmount(ledger.entries.reduce((s, e) => s + e.days_90_plus, 0))}</td>
                  <td className={cn(TOTAL_TD_CLASS, 'pr-0 text-right align-top')}>{formatAmount(ledger.total_outstanding)}</td>
                </tr>
              </tfoot>
            </table></div>
          </CardContent>
        </Card>
      )}

      {/* Reconciliation */}
      {reconciliation && (
        <Card>
          <CardHeader>
            <CardTitle>{t('reconcile_against')} <AccountNumber number={RECEIVABLES_ACCOUNT} /></CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <span>{t('ar_ledger_sum')}{reconciliation.as_of_date && ` ${formatDate(reconciliation.as_of_date)}`}</span>
                <span className="tabular-nums whitespace-nowrap">{formatCurrency(reconciliation.ar_ledger_total)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span>{t('ar_receivables')} (<AccountNumber number={RECEIVABLES_ACCOUNT} /> + <AccountNumber number={ROT_RUT_RECEIVABLE_ACCOUNT} />) {t('balance')}</span>
                <span className="tabular-nums whitespace-nowrap">{formatCurrency(reconciliation.account_1510_balance)}</span>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t-total font-medium text-strong">
                <span>{t('difference')}</span>
                <span className={`tabular-nums whitespace-nowrap ${reconciliation.is_reconciled ? 'text-success' : 'text-destructive'}`}>
                  {formatCurrency(reconciliation.difference)}
                </span>
              </div>
              <div className="pt-2 space-y-2">
                {reconciliation.is_reconciled ? (
                  <span className="text-sm text-muted-foreground">{t('reconciled')}</span>
                ) : (
                  <Badge variant="destructive">{t('not_reconciled')}</Badge>
                )}
                {reconciliation.unconverted_fx_count > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {t('ar_unconverted_fx_recon', { count: reconciliation.unconverted_fx_count })}
                  </p>
                )}
                {/* Only when pre-register AR debits exist IN the reconciled
                    period: prior-period migration history contributes nothing
                    to this period's balance, and offering it as an explanation
                    there would cushion a genuine felbokning. */}
                {!reconciliation.is_reconciled &&
                  reconciliation.pre_register_ar_in_period &&
                  ledger.register_coverage?.covers_from && (
                    <p className="text-xs text-muted-foreground">
                      {t.rich('ar_pre_register_recon', {
                        date: formatDate(ledger.register_coverage.covers_from),
                        acc1: RECEIVABLES_ACCOUNT,
                        acc2: ROT_RUT_RECEIVABLE_ACCOUNT,
                        a1: () => <AccountNumber number={RECEIVABLES_ACCOUNT} />,
                        a2: () => <AccountNumber number={ROT_RUT_RECEIVABLE_ACCOUNT} />,
                      })}
                    </p>
                  )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

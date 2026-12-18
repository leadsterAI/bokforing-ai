'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronDownIcon, ChevronRightIcon } from '@/components/icons'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { AccountNumber } from '@/components/ui/account-number'
import {
  ReportEmptyState,
  ReportLoadingCard,
  ReskontraErrorCard,
  ReskontraToolbar,
  agingCell,
} from '@/components/reports/report-view-shared'
import { useReportData } from '@/lib/hooks/use-report-data'
import { formatAmount, formatDate } from '@/lib/utils'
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
  // ARCustomerInvoiceRows is mounted lazily: only when a customer is
  // expanded. A failed fetch is silent: the rows still render, without the
  // verifikat link.
  const { data, loading } = useReportData<{ lines?: ARCustomerInvoiceLine[] }>(
    `/api/reports/ar-ledger/customer/${encodeURIComponent(customerId)}/invoices`,
    'Kunde inte hämta verifikat',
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
          <Link href={targetHref} className="font-mono hover:underline underline-offset-4">
            {inv.invoice_number || '(utkast)'}
          </Link>
        )
        return (
          <React.Fragment key={inv.invoice_id}>
          {/* Below 44rem the table has five columns (the overdue buckets fold
              into Förfallet): the invoice's facts stack in one cell and its
              outstanding amount stays under Totalt. */}
          <tr className="bg-muted/30 border-b last:border-0 @[44rem]:hidden">
            <td></td>
            <td className="py-1 text-xs date-figures" colSpan={3}>
              {invoiceLink}
              {entry && <span className="ml-2 text-muted-foreground font-mono">{formatVoucher(entry)}</span>}
              <span className="block text-muted-foreground tabular-nums">
                {formatDate(inv.invoice_date)}, förfaller {formatDate(inv.due_date)}
              </span>
              <span className="block text-muted-foreground">
                {inv.days_overdue > 0 ? `${inv.days_overdue} dagar förfallen` : 'Ej förfallen'}
                {inv.paid_amount > 0 ? ` · Betalt: ${formatAmount(inv.paid_amount)} ${inv.currency}` : ''}
              </span>
            </td>
            <td className="py-1 text-right text-xs font-medium tabular-nums whitespace-nowrap">
              {formatAmount(inv.outstanding)} {inv.currency}
            </td>
          </tr>
          <tr className="bg-muted/30 border-b last:border-0 hidden @[44rem]:table-row">
            <td></td>
            <td className="py-1 text-xs date-figures" colSpan={2}>
              {invoiceLink}
              {entry && (
                <span className="ml-2 text-muted-foreground font-mono">
                  {formatVoucher(entry)}
                </span>
              )}
              <span className="text-muted-foreground ml-2 tabular-nums">{formatDate(inv.invoice_date)}</span>
              <span className="text-muted-foreground ml-2 tabular-nums">förfaller {formatDate(inv.due_date)}</span>
            </td>
            <td className="py-1 text-right text-xs text-muted-foreground" colSpan={2}>
              {inv.days_overdue > 0 ? `${inv.days_overdue} dagar förfallen` : 'Ej förfallen'}
            </td>
            <td className="py-1 text-right text-xs text-muted-foreground">
              {inv.paid_amount > 0 && (
                <>
                  Betalt: <span className="whitespace-nowrap">{formatAmount(inv.paid_amount)} {inv.currency}</span>
                </>
              )}
            </td>
            <td></td>
            <td className="py-1 text-right text-xs font-medium tabular-nums whitespace-nowrap">
              {formatAmount(inv.outstanding)} {inv.currency}
            </td>
          </tr>
          </React.Fragment>
        )
      })}
      {loading && (
        <tr className="bg-muted/30">
          <td></td>
          <td colSpan={7} className="py-1 text-xs text-muted-foreground">Letar verifikat…</td>
        </tr>
      )}
    </>
  )
}

export default function ARLedgerView({ periodId }: { periodId: string }) {
  const [expandedCustomers, setExpandedCustomers] = useState<Set<string>>(new Set())
  const [asOfDate, setAsOfDate] = useState(() => todayIsoStockholm())
  const { data, loading, error, refetch } = useReportData<ARLedgerData>(
    periodId ? `/api/reports/ar-ledger?period_id=${periodId}&as_of_date=${asOfDate}` : null,
    'Kunde inte hämta kundreskontra',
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
        title="Ingen kundreskontra"
        description="Det finns inga kundfakturor att visa för den valda perioden."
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
            <CardTitle className="text-sm text-muted-foreground">Totalt utestående</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-display text-2xl tabular-nums">{formatAmount(ledger.total_outstanding)} kr</p>
            <p className="text-xs text-muted-foreground">{ledger.unpaid_count} fakturor</p>
            {ledger.unconverted_fx_count > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                {ledger.unconverted_fx_count} faktura i utländsk valuta utan växelkurs är inte med i totalen.
              </p>
            )}
            {ledger.register_coverage?.has_pre_register_invoices && ledger.register_coverage.covers_from && (
              <p className="mt-1 text-xs text-muted-foreground">
                Fakturor före {formatDate(ledger.register_coverage.covers_from)} kan ligga som bokförda verifikat och ingår inte i reskontran.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Ej förfallet</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-display text-2xl tabular-nums text-success">{formatAmount(ledger.total_current)} kr</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-muted-foreground">Förfallet</CardTitle>
          </CardHeader>
          <CardContent>
            {/* Red only when something is overdue: a red 0,00 kr read as a problem. */}
            <p className={`font-display text-2xl tabular-nums ${ledger.total_overdue > 0 ? 'text-destructive' : ''}`}>{formatAmount(ledger.total_overdue)} kr</p>
          </CardContent>
        </Card>
      </div>
      </div>

      {/* Aging table with expandable invoice details */}
      {ledger.entries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Åldersfördelning per kund</CardTitle>
          </CardHeader>
          <CardContent>
            {/* @container: below 44rem (a phone, or 768 and 985 beside both menus) the four
                overdue buckets fold into one Förfallet column, so the table fits
                without scrolling sideways. */}
            <div className="@container overflow-x-auto -mx-2 px-2"><table className="w-full text-sm tabular-nums @[44rem]:min-w-[500px] [&_td.text-right]:pl-2 [&_th.text-right]:pl-2">
              <thead className="[&_th]:font-medium [&_th]:text-xs [&_th]:tracking-wider [&_th]:text-muted-foreground">
                <tr className="border-b text-left">
                  <th className="py-2 w-8"></th>
                  <th className="py-2">Kund</th>
                  <th className="py-2 text-right">Ej förfallet</th>
                  <th className="py-2 text-right @[44rem]:hidden">Förfallet</th>
                  <th className="py-2 text-right hidden @[44rem]:table-cell"><span className="whitespace-nowrap">1-30</span> dagar</th>
                  <th className="py-2 text-right hidden @[44rem]:table-cell"><span className="whitespace-nowrap">31-60</span> dagar</th>
                  <th className="py-2 text-right hidden @[44rem]:table-cell"><span className="whitespace-nowrap">61-90</span> dagar</th>
                  <th className="py-2 text-right hidden @[44rem]:table-cell"><span className="whitespace-nowrap">90+</span> dagar</th>
                  <th className="py-2 text-right font-semibold">Totalt</th>
                </tr>
              </thead>
              <tbody>
                {ledger.entries.map((entry) => {
                  const isExpanded = expandedCustomers.has(entry.customer_id)
                  return (
                    <React.Fragment key={entry.customer_id}>
                      <tr
                        className="border-b cursor-pointer hover:bg-secondary/35"
                        onClick={() => toggleCustomer(entry.customer_id)}
                      >
                        <td className="py-2">
                          {isExpanded ? (
                            <ChevronDownIcon className="h-4 w-4" />
                          ) : (
                            <ChevronRightIcon className="h-4 w-4" />
                          )}
                        </td>
                        <td className="py-2">
                          {/* A long name may split (Swedish hyphenation) so the table fits a phone. */}
                          <span lang="sv" className={WRAP_WHOLE_CLASS}>{entry.customer_name}</span>
                        </td>
                        <td className="py-2 text-right">{agingCell(entry.current)}</td>
                        <td className="py-2 text-right text-destructive @[44rem]:hidden">{agingCell(entry.days_1_30 + entry.days_31_60 + entry.days_61_90 + entry.days_90_plus)}</td>
                        <td className="py-2 text-right hidden @[44rem]:table-cell">{agingCell(entry.days_1_30)}</td>
                        <td className="py-2 text-right hidden @[44rem]:table-cell">{agingCell(entry.days_31_60)}</td>
                        <td className="py-2 text-right hidden @[44rem]:table-cell">{agingCell(entry.days_61_90)}</td>
                        <td className="py-2 text-right text-destructive hidden @[44rem]:table-cell">{agingCell(entry.days_90_plus)}</td>
                        <td className="py-2 text-right font-semibold">{formatAmount(entry.total_outstanding)}</td>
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
                <tr className="font-semibold border-t-2">
                  <td className="py-2"></td>
                  <td className="py-2">Summa</td>
                  <td className="py-2 text-right">{formatAmount(ledger.entries.reduce((s, e) => s + e.current, 0))}</td>
                  <td className={`py-2 text-right @[44rem]:hidden ${ledger.total_overdue > 0 ? 'text-destructive' : ''}`}>{formatAmount(ledger.total_overdue)}</td>
                  <td className="py-2 text-right hidden @[44rem]:table-cell">{formatAmount(ledger.entries.reduce((s, e) => s + e.days_1_30, 0))}</td>
                  <td className="py-2 text-right hidden @[44rem]:table-cell">{formatAmount(ledger.entries.reduce((s, e) => s + e.days_31_60, 0))}</td>
                  <td className="py-2 text-right hidden @[44rem]:table-cell">{formatAmount(ledger.entries.reduce((s, e) => s + e.days_61_90, 0))}</td>
                  <td className={`py-2 text-right hidden @[44rem]:table-cell ${ledger.entries.some((e) => e.days_90_plus > 0) ? 'text-destructive' : ''}`}>{formatAmount(ledger.entries.reduce((s, e) => s + e.days_90_plus, 0))}</td>
                  <td className="py-2 text-right">{formatAmount(ledger.total_outstanding)}</td>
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
            <CardTitle>Avstämning mot <AccountNumber number={RECEIVABLES_ACCOUNT} /></CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <span>Kundreskontra (summa utestående){reconciliation.as_of_date && ` ${formatDate(reconciliation.as_of_date)}`}</span>
                <span className="tabular-nums whitespace-nowrap">{formatAmount(reconciliation.ar_ledger_total)} kr</span>
              </div>
              <div className="flex justify-between gap-3">
                <span>Kundfordringar (<AccountNumber number={RECEIVABLES_ACCOUNT} /> + <AccountNumber number={ROT_RUT_RECEIVABLE_ACCOUNT} />) saldo</span>
                <span className="tabular-nums whitespace-nowrap">{formatAmount(reconciliation.account_1510_balance)} kr</span>
              </div>
              <div className="flex justify-between pt-2 border-t font-semibold">
                <span>Differens</span>
                <span className={`tabular-nums whitespace-nowrap ${reconciliation.is_reconciled ? 'text-success' : 'text-destructive'}`}>
                  {formatAmount(reconciliation.difference)} kr
                </span>
              </div>
              <div className="pt-2 space-y-2">
                {reconciliation.is_reconciled ? (
                  <span className="text-sm text-muted-foreground">Avstämd</span>
                ) : (
                  <Badge variant="destructive">Ej avstämd - kontrollera bokföring</Badge>
                )}
                {reconciliation.unconverted_fx_count > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {reconciliation.unconverted_fx_count} kundfaktura i utländsk valuta saknar växelkurs: differensen kan bero på saknade kursuppgifter snarare än felbokning.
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
                      Perioden innehåller verifikat med kundfordringar före {formatDate(ledger.register_coverage.covers_from)} som inte ligger i fakturaregistret (t.ex. efter en migrering): differensen kan bero på det. Kontrollera huvudboken på <AccountNumber number={RECEIVABLES_ACCOUNT} /> och <AccountNumber number={ROT_RUT_RECEIVABLE_ACCOUNT} /> innan du letar felbokning.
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

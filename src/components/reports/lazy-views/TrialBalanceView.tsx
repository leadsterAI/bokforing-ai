'use client'

import React, { useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ChartCardSkeleton } from '@/components/reports/ChartCardSkeleton'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { AccountNumber } from '@/components/ui/account-number'
import { TOTAL_TD_CLASS, VTD_CLASS, VTH_CLASS } from '@/components/ui/dry-table'
import { ReportExportMenu } from '@/components/reports/ReportExportMenu'
import { KPIFreshness } from '@/components/kpi/KPIFreshness'
import { accountDrilldownClick, type AccountDrilldown } from '@/components/reports/drilldown-click'
import { useReportRowExpansion } from '@/components/reports/ReportRowExpansion'
import {
  ReportEmptyState,
  ReportErrorCard,
  ReportLoadingCard,
  reportQuery,
} from '@/components/reports/report-view-shared'
import type { DateRangeValue } from '@/components/common/ReportDateRange'
import { useReportData } from '@/lib/hooks/use-report-data'
import { cn, formatAmount } from '@/lib/utils'
import { roundOre } from '@/lib/money'
import type { ReportSourceLine, ReportSourceFetcher } from '@/lib/reports/source-lines'
import type { TrialBalanceRow } from '@/types'
import { getErrorMessage } from '@/lib/errors/get-error-message'

// Recharts is ~180KB: defer the chart so the report table (the regulated
// content) renders without waiting for the charting bundle.
const TrialBalanceChart = dynamic(
  () => import('@/components/reports/TrialBalanceChart').then((m) => m.TrialBalanceChart),
  { ssr: false, loading: () => <ChartCardSkeleton titleKey="chart_top_accounts" /> },
)

export default function TrialBalanceView({
  periodId,
  dateRange,
  drilldown,
}: {
  periodId: string
  dateRange: DateRangeValue
  drilldown: AccountDrilldown
}) {
  // The date range inside the räkenskapsår, as every other ranged report:
  // IB is the balance the day before fromDate, Förändring the activity in
  // the range, UB the balance at toDate.
  const reportQs = reportQuery(periodId, dateRange)
  const { data, dataStatus, loading, error, refetch } = useReportData<{
    rows: TrialBalanceRow[]
    totalDebit: number
    totalCredit: number
    isBalanced: boolean
  }>(`/api/reports/trial-balance?${reportQs}`, 'Kunde inte hämta saldobalans')
  const [viewMode, setViewMode] = useState<'simplified' | 'detailed'>('simplified')

  if (loading) {
    return <ReportLoadingCard />
  }

  if (error) {
    return <ReportErrorCard message={error} onRetry={refetch} />
  }

  if (!data || data.rows.length === 0) {
    return (
      <ReportEmptyState
        title="Inga verifikationer i perioden"
        description="Välj ett annat räkenskapsår eller datumintervall."
      />
    )
  }

  function getNetBalance(row: TrialBalanceRow, type: 'opening' | 'period' | 'closing'): number {
    let debit: number, credit: number
    if (type === 'opening') {
      debit = row.opening_debit; credit = row.opening_credit
    } else if (type === 'period') {
      debit = row.period_debit; credit = row.period_credit
    } else {
      debit = row.closing_debit; credit = row.closing_credit
    }
    // Credit-normal accounts (liabilities/equity class 2, revenue class 3): positive when credit > debit
    // Debit-normal accounts (assets class 1, expenses class 4-9): positive when debit > credit
    const creditNormal = row.account_class === 2 || row.account_class === 3
    return roundOre(creditNormal ? credit - debit : debit - credit)
  }

  function formatSigned(amount: number): string {
    if (amount === 0) return ''
    return amount < 0
      ? `−${formatAmount(Math.abs(amount))}`
      : formatAmount(amount)
  }

  return (
    <div className="space-y-4">
      <ReportExportMenu items={[{ format: 'xlsx', href: `/api/reports/trial-balance/xlsx?${reportQs}` }]} />
      {/* How far these figures can be trusted, as on Nyckeltal. */}
      {dataStatus && <KPIFreshness status={dataStatus} />}
      <TrialBalanceChart rows={data.rows} />
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Saldobalans</CardTitle>
            <div className="flex items-center gap-3">
              <SegmentedControl
                value={viewMode}
                onChange={setViewMode}
                options={[
                  { value: 'simplified', label: 'Förenklad' },
                  { value: 'detailed', label: 'Detaljerad' },
                ]}
              />
              {data.isBalanced ? (
                <span className="text-sm text-muted-foreground">Balanserad</span>
              ) : (
                <Badge variant="destructive">Ej balanserad</Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {/* bokföring.ai: in a list narrower than 34rem (a phone) the simplified table does not
              scroll sideways: Konto, Namn and Utgående saldo stay, Ingående saldo and Förändring
              stand under the name. Before, a phone showed Förändring cut at the edge and Utgående
              saldo only by scrolling. The detailed view keeps its four columns and scrolls. */}
          <div className="@container -mx-2 px-2"><div className="overflow-x-auto">
            {viewMode === 'simplified' ? (
              <table className="w-full text-sm tabular-nums @[34rem]:min-w-[500px]">
                <thead>
                  <tr>
                    <th className={cn(VTH_CLASS, 'w-8')}></th>
                    <th className={cn(VTH_CLASS, 'w-20')}>Konto</th>
                    <th className={VTH_CLASS}>Namn</th>
                    <th className={cn(VTH_CLASS, 'hidden w-32 text-right @[34rem]:table-cell')}>Ingående saldo</th>
                    <th className={cn(VTH_CLASS, 'hidden w-32 text-right @[34rem]:table-cell')}>Förändring</th>
                    <th className={cn(VTH_CLASS, 'w-32 pr-0 text-right')}>Utgående saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <TrialBalanceSimplifiedRow
                      key={row.account_number}
                      row={row}
                      periodId={periodId}
                      dateRange={dateRange}
                      drilldown={drilldown}
                      getNetBalance={getNetBalance}
                      formatSigned={formatSigned}
                    />
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-sm tabular-nums min-w-[600px]">
                <thead>
                  <tr>
                    <th className={cn(VTH_CLASS, 'w-8')}></th>
                    <th className={cn(VTH_CLASS, 'w-20')}>Konto</th>
                    <th className={VTH_CLASS}>Namn</th>
                    <th className={cn(VTH_CLASS, 'w-28 text-right')}>Period debet</th>
                    <th className={cn(VTH_CLASS, 'w-28 text-right')}>Period kredit</th>
                    <th className={cn(VTH_CLASS, 'w-28 text-right')}>Saldo debet</th>
                    <th className={cn(VTH_CLASS, 'w-28 pr-0 text-right')}>Saldo kredit</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <TrialBalanceDetailedRow
                      key={row.account_number}
                      row={row}
                      periodId={periodId}
                      dateRange={dateRange}
                      drilldown={drilldown}
                    />
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td className={TOTAL_TD_CLASS}></td>
                    <td colSpan={2} className={TOTAL_TD_CLASS}>Summa</td>
                    <td className={cn(TOTAL_TD_CLASS, 'text-right')}>
                      {formatAmount(data.rows.reduce((s, r) => s + r.period_debit, 0))}
                    </td>
                    <td className={cn(TOTAL_TD_CLASS, 'text-right')}>
                      {formatAmount(data.rows.reduce((s, r) => s + r.period_credit, 0))}
                    </td>
                    <td className={cn(TOTAL_TD_CLASS, 'text-right', data.isBalanced ? 'text-success' : 'text-destructive')}>
                      {formatAmount(data.totalDebit)}
                    </td>
                    <td className={cn(TOTAL_TD_CLASS, 'pr-0 text-right', data.isBalanced ? 'text-success' : 'text-destructive')}>
                      {formatAmount(data.totalCredit)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div></div>
        </CardContent>
      </Card>
    </div>
  )
}

// Lazy fetcher for a TB account's source lines. Memoised at the row level so
// repeated toggling never refetches. The lines are the row's Förändring: the
// same date range as the report, so an expanded row adds up to its own cell.
function makeTrialBalanceFetcher(accountNumber: string, periodId: string, dateRange: DateRangeValue): ReportSourceFetcher {
  const params = new URLSearchParams({ fiscal_period_id: periodId })
  if (dateRange.fromDate) params.set('from_date', dateRange.fromDate)
  if (dateRange.toDate) params.set('to_date', dateRange.toDate)
  return async () => {
    const res = await fetch(
      `/api/reports/trial-balance/account/${encodeURIComponent(accountNumber)}/sources?${params.toString()}`
    )
    const json = await res.json()
    if (!res.ok) throw new Error(getErrorMessage(json, { fallback: 'Kunde inte hämta verifikat' }))
    const lines: ReportSourceLine[] = json.data?.lines || []
    return { lines, next_cursor: json.data?.next_cursor ?? null }
  }
}

function TrialBalanceSimplifiedRow({
  row,
  periodId,
  dateRange,
  drilldown,
  getNetBalance,
  formatSigned,
}: {
  row: TrialBalanceRow
  periodId: string
  dateRange: DateRangeValue
  drilldown: AccountDrilldown
  getNetBalance: (row: TrialBalanceRow, type: 'opening' | 'period' | 'closing') => number
  formatSigned: (amount: number) => string
}) {
  const { fromDate, toDate } = dateRange
  const fetcher = React.useMemo(
    () => makeTrialBalanceFetcher(row.account_number, periodId, { fromDate, toDate }),
    [row.account_number, periodId, fromDate, toDate]
  )
  const { toggle, panel } = useReportRowExpansion(fetcher, `tb-${row.account_number}`)

  const ob = getNetBalance(row, 'opening')
  const ch = getNetBalance(row, 'period')
  const cb = getNetBalance(row, 'closing')

  return (
    <>
      <tr className="hover:bg-secondary/35 transition-colors">
        <td className={VTD_CLASS} onClick={(e) => e.stopPropagation()}>
          {toggle}
        </td>
        <td
          className={cn(VTD_CLASS, 'cursor-pointer')}
          onClick={accountDrilldownClick(drilldown, row.account_number)}
        >
          <AccountNumber number={row.account_number} name={row.account_name} />
        </td>
        <td
          className={cn(VTD_CLASS, 'cursor-pointer')}
          onClick={accountDrilldownClick(drilldown, row.account_number)}
        >
          <Link href={drilldown.href(row.account_number)} className="block">{row.account_name}</Link>
          {/* A narrow list: the two figures the hidden columns hold, under the name. */}
          {(ob !== 0 || ch !== 0) && (
            <span className="block text-xs text-muted-foreground tabular-nums @[34rem]:hidden">
              {/* As the columns: a figure that is 0 stands empty, so its line is left out. */}
              {ob !== 0 && <span className="block">Ingående <span className={ob < 0 ? 'text-destructive' : ''}>{formatSigned(ob)}</span></span>}
              {ch !== 0 && <span className="block">Förändring <span className={ch < 0 ? 'text-destructive' : ''}>{formatSigned(ch)}</span></span>}
            </span>
          )}
        </td>
        <td className={cn(VTD_CLASS, 'hidden text-right tabular-nums @[34rem]:table-cell', ob < 0 ? 'text-destructive' : '')}>
          {formatSigned(ob)}
        </td>
        <td className={cn(VTD_CLASS, 'hidden text-right tabular-nums @[34rem]:table-cell', ch < 0 ? 'text-destructive' : '')}>
          {formatSigned(ch)}
        </td>
        <td className={cn(VTD_CLASS, 'pr-0 text-right tabular-nums font-medium', cb < 0 ? 'text-destructive' : '')}>
          {formatSigned(cb)}
        </td>
      </tr>
      {panel(6)}
    </>
  )
}

function TrialBalanceDetailedRow({
  row,
  periodId,
  dateRange,
  drilldown,
}: {
  row: TrialBalanceRow
  periodId: string
  dateRange: DateRangeValue
  drilldown: AccountDrilldown
}) {
  const { fromDate, toDate } = dateRange
  const fetcher = React.useMemo(
    () => makeTrialBalanceFetcher(row.account_number, periodId, { fromDate, toDate }),
    [row.account_number, periodId, fromDate, toDate]
  )
  const { toggle, panel } = useReportRowExpansion(fetcher, `tb-det-${row.account_number}`)

  return (
    <>
      <tr className="hover:bg-secondary/35 transition-colors">
        <td className={VTD_CLASS} onClick={(e) => e.stopPropagation()}>
          {toggle}
        </td>
        <td
          className={cn(VTD_CLASS, 'cursor-pointer')}
          onClick={accountDrilldownClick(drilldown, row.account_number)}
        >
          <AccountNumber number={row.account_number} name={row.account_name} />
        </td>
        <td
          className={cn(VTD_CLASS, 'cursor-pointer')}
          onClick={accountDrilldownClick(drilldown, row.account_number)}
        >
          <Link href={drilldown.href(row.account_number)} className="block">{row.account_name}</Link>
        </td>
        <td className={cn(VTD_CLASS, 'text-right')}>
          {row.period_debit > 0 ? formatAmount(row.period_debit) : ''}
        </td>
        <td className={cn(VTD_CLASS, 'text-right')}>
          {row.period_credit > 0 ? formatAmount(row.period_credit) : ''}
        </td>
        <td className={cn(VTD_CLASS, 'text-right')}>
          {row.closing_debit > 0 ? formatAmount(row.closing_debit) : ''}
        </td>
        <td className={cn(VTD_CLASS, 'pr-0 text-right')}>
          {row.closing_credit > 0 ? formatAmount(row.closing_credit) : ''}
        </td>
      </tr>
      {panel(7)}
    </>
  )
}

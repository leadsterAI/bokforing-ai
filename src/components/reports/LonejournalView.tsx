'use client'

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton, LateReveal } from '@/components/ui/skeleton'
import { EmptyState, LoadError } from '@/components/ui/empty-state'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TOOLBAR_FIELD_CLASS } from '@/components/ui/toolbar-search'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ReportExportMenu } from '@/components/reports/ReportExportMenu'
import { cn, formatCurrency, formatRowAmount, intlDateLocale } from '@/lib/utils'
import { getErrorMessage } from '@/lib/errors/get-error-message'
import type { SalaryJournalDeductions, SalaryJournalReport, SalaryJournalRow } from '@/lib/reports/salary-journal'
import { stockholmYearMonth } from '@/lib/dates/iso'

/**
 * Lönejournal on screen: booked salary runs per employee and month for a
 * calendar year (payroll follows the inkomstår, not the räkenskapsår), with
 * the existing xlsx export. Only booked runs count, as in the export.
 */

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)

/** Translation key for a row's category cell: the category for employees, the role for owners and board members. */
function categoryKey(row: Pick<SalaryJournalRow, 'employmentType' | 'personnelCategory'>): string {
  if (row.personnelCategory) return `category_${row.personnelCategory}`
  return row.employmentType === 'board_member' ? 'category_board_member' : 'category_company_owner'
}

/** The rows under the sums when a run in the period has an avdrag: each avdrag, then what is left. */
function deductionRows(deductions: SalaryJournalDeductions | null | undefined) {
  if (!deductions) return []
  const { rdDeduction, regionalSupportDeduction, avgifterAfterDeductions, employerCostAfterDeductions } = deductions
  return [
    ...(rdDeduction > 0 ? [{ key: 'rd_deduction', avgifter: -rdDeduction, cost: -rdDeduction }] : []),
    ...(regionalSupportDeduction > 0
      ? [{ key: 'regional_support', avgifter: -regionalSupportDeduction, cost: -regionalSupportDeduction }]
      : []),
    { key: 'total_after_deductions', avgifter: avgifterAfterDeductions, cost: employerCostAfterDeductions },
  ]
}

export function LonejournalView() {
  const t = useTranslations('lonejournal')
  const locale = useLocale()
  const currentYear = stockholmYearMonth().year
  const [year, setYear] = useState(currentYear)
  const [monthFrom, setMonthFrom] = useState(1)
  const [monthTo, setMonthTo] = useState(12)

  // Fetch outcome tagged with the key it was requested under, so a stale
  // response never paints over the current picker state.
  const [result, setResult] = useState<{ key: string; data?: SalaryJournalReport; error?: string } | null>(null)

  const query = `year=${year}&month_from=${monthFrom}&month_to=${monthTo}`
  // "Försök igen" asks again under a new key, so the skeleton shows meanwhile.
  const [attempt, setAttempt] = useState(0)
  const requestKey = `${query}#${attempt}`
  useEffect(() => {
    let cancelled = false
    fetch(`/api/reports/salary-journal?${query}`)
      .then(async (res) => {
        const json = await res.json().catch(() => ({}))
        if (cancelled) return
        if (!res.ok) {
          setResult({ key: requestKey, error: getErrorMessage(json, { statusCode: res.status }) })
          return
        }
        setResult({ key: requestKey, data: json.data as SalaryJournalReport })
      })
      .catch(() => {
        if (!cancelled) setResult({ key: requestKey, error: t('load_failed') })
      })
    return () => {
      cancelled = true
    }
  }, [query, requestKey, t])

  const monthName = (month: number) =>
    new Intl.DateTimeFormat(intlDateLocale(locale), { month: 'long' }).format(new Date(2026, month - 1, 1))

  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - i)
  const upToDate = result !== null && result.key === requestKey
  const report = upToDate ? result.data ?? null : null
  const error = upToDate ? result.error ?? null : null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
          <SelectTrigger className={cn(TOOLBAR_FIELD_CLASS, 'w-auto gap-1.5')} aria-label={t('year_label')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {yearOptions.map((y) => (
              <SelectItem key={y} value={String(y)}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={String(monthFrom)}
          onValueChange={(v) => {
            const from = Number(v)
            setMonthFrom(from)
            if (monthTo < from) setMonthTo(from)
          }}
        >
          <SelectTrigger className={cn(TOOLBAR_FIELD_CLASS, 'w-auto gap-1.5')} aria-label={t('month_from_label')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((m) => (
              <SelectItem key={m} value={String(m)}>
                {monthName(m)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-[13px] text-muted-foreground">-</span>
        <Select
          value={String(monthTo)}
          onValueChange={(v) => {
            const to = Number(v)
            setMonthTo(to)
            if (monthFrom > to) setMonthFrom(to)
          }}
        >
          <SelectTrigger className={cn(TOOLBAR_FIELD_CLASS, 'w-auto gap-1.5')} aria-label={t('month_to_label')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTHS.map((m) => (
              <SelectItem key={m} value={String(m)}>
                {monthName(m)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <ReportExportMenu items={[{ format: 'xlsx', href: `/api/reports/salary-journal/xlsx?${query}` }]} />
      </div>

      {!upToDate ? (
        <LateReveal className="space-y-3">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-40 w-full" />
        </LateReveal>
      ) : error || !report ? (
        <LoadError title={error ?? t('load_failed')} onRetry={() => setAttempt((n) => n + 1)} />
      ) : report.rows.length === 0 ? (
        <EmptyState title={t('empty')} actionLabel={t('empty_action')} actionHref="/salary" />
      ) : (
        <Card>
          <CardContent>
            {/* A query container: nine columns with 32 px of padding each
                were 953 px, past 985 px beside both menus (571) and 1280
                (866). Cells pad 8 px a side; below a 52rem table Kategori and
                Period go under the name and Semesterlöneskuld gives way (the
                total kostnad keeps it); 768 px and phones scroll inside.
                Arbetsgivaravgifter carries a soft hyphen (sv.json): in a tight
                list its head takes two lines, so the names keep their room and
                Total kostnad never stands past the edge (565 px in 546 at 960). */}
            <div className="@container">
            <Table className="[&_td]:px-2 [&_th]:px-2">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('col_employee')}</TableHead>
                  <TableHead className="hidden @[52rem]:table-cell">{t('col_category')}</TableHead>
                  <TableHead className="hidden @[52rem]:table-cell">{t('col_period')}</TableHead>
                  <TableHead className="hidden @[34rem]:table-cell text-right">{t('col_gross')}</TableHead>
                  <TableHead className="hidden @[34rem]:table-cell text-right">{t('col_tax')}</TableHead>
                  <TableHead className="hidden @[34rem]:table-cell text-right">{t('col_net')}</TableHead>
                  <TableHead className="hidden @[34rem]:table-cell text-right">{t('col_avgifter')}</TableHead>
                  <TableHead className="hidden text-right @[52rem]:table-cell">{t('col_vacation')}</TableHead>
                  <TableHead className="hidden @[34rem]:table-cell text-right">{t('col_total')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="stagger-enter">
                {report.rows.map((row, i) => (
                  <TableRow key={`${row.employeeId}-${row.periodYear}-${row.periodMonth}-${i}`}>
                    <TableCell>
                      <div data-ph-mask>{row.employeeName}</div>
                      <div className="text-xs tabular-nums text-muted-foreground @[52rem]:hidden">
                        {t(categoryKey(row))}{'\u00a0·'} <span className="whitespace-nowrap">{row.periodYear}-{String(row.periodMonth).padStart(2, '0')}</span>
                      </div>
                      <PhoneFigures
                        figures={[
                          [t('col_gross'), formatRowAmount(row.grossSalary)],
                          [t('col_tax'), formatRowAmount(row.taxWithheld)],
                          [t('col_net'), formatRowAmount(row.netSalary)],
                          [t('col_avgifter'), formatRowAmount(row.avgifterAmount)],
                          [t('col_vacation'), formatRowAmount(row.vacationAccrual)],
                          [t('col_total'), formatRowAmount(row.totalEmployerCost)],
                        ]}
                      />
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground @[52rem]:table-cell">{t(categoryKey(row))}</TableCell>
                    <TableCell className="hidden whitespace-nowrap tabular-nums @[52rem]:table-cell">
                      {row.periodYear}-{String(row.periodMonth).padStart(2, '0')}
                    </TableCell>
                    <TableCell className="hidden @[34rem]:table-cell whitespace-nowrap text-right tabular-nums">{formatRowAmount(row.grossSalary)}</TableCell>
                    <TableCell className="hidden @[34rem]:table-cell whitespace-nowrap text-right tabular-nums">{formatRowAmount(row.taxWithheld)}</TableCell>
                    <TableCell className="hidden @[34rem]:table-cell whitespace-nowrap text-right tabular-nums">{formatRowAmount(row.netSalary)}</TableCell>
                    <TableCell className="hidden @[34rem]:table-cell whitespace-nowrap text-right tabular-nums">{formatRowAmount(row.avgifterAmount)}</TableCell>
                    <TableCell className="hidden whitespace-nowrap text-right tabular-nums @[52rem]:table-cell">{formatRowAmount(row.vacationAccrual)}</TableCell>
                    <TableCell className="hidden @[34rem]:table-cell whitespace-nowrap text-right tabular-nums">{formatRowAmount(row.totalEmployerCost)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="font-medium">
                    {t('total')}
                    <PhoneFigures
                      figures={[
                        [t('col_gross'), formatCurrency(report.totals.grossSalary)],
                        [t('col_tax'), formatCurrency(report.totals.taxWithheld)],
                        [t('col_net'), formatCurrency(report.totals.netSalary)],
                        [t('col_avgifter'), formatCurrency(report.totals.avgifterAmount)],
                        [t('col_vacation'), formatCurrency(report.totals.vacationAccrual)],
                        [t('col_total'), formatCurrency(report.totals.totalEmployerCost)],
                      ]}
                    />
                  </TableCell>
                  <TableCell className="hidden @[52rem]:table-cell" />
                  <TableCell className="hidden @[52rem]:table-cell" />
                  <TableCell className="hidden @[34rem]:table-cell whitespace-nowrap text-right tabular-nums font-medium">{formatCurrency(report.totals.grossSalary)}</TableCell>
                  <TableCell className="hidden @[34rem]:table-cell whitespace-nowrap text-right tabular-nums font-medium">{formatCurrency(report.totals.taxWithheld)}</TableCell>
                  <TableCell className="hidden @[34rem]:table-cell whitespace-nowrap text-right tabular-nums font-medium">{formatCurrency(report.totals.netSalary)}</TableCell>
                  <TableCell className="hidden @[34rem]:table-cell whitespace-nowrap text-right tabular-nums font-medium">{formatCurrency(report.totals.avgifterAmount)}</TableCell>
                  <TableCell className="hidden whitespace-nowrap text-right tabular-nums font-medium @[52rem]:table-cell">{formatCurrency(report.totals.vacationAccrual)}</TableCell>
                  <TableCell className="hidden @[34rem]:table-cell whitespace-nowrap text-right tabular-nums font-medium">{formatCurrency(report.totals.totalEmployerCost)}</TableCell>
                </TableRow>
                {/* The avdrag are made per run, not per person: they come off
                    the sums, and the last row is what the ledger holds. */}
                {deductionRows(report.avgifterDeductions).map((row) => (
                  <TableRow key={row.key}>
                    <TableCell colSpan={6}>{t(row.key)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCurrency(row.avgifter)}</TableCell>
                    <TableCell />
                    <TableCell className="text-right tabular-nums">{formatCurrency(row.cost)}</TableCell>
                  </TableRow>
                ))}
              </TableFooter>
            </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Per group: the arbetare total Fora reads, the tjänstemän total
          Collectum reads, and owners and board members on their own
          accounts. Only worth a block when the roster spans groups. */}
      {report && (report.groupTotals ?? []).length > 1 && (
        <Card>
          <CardContent>
            {/* Its own query container: the phone form below 34rem reads this width.
                As the table above: cells pad 8 px a side, and below a 52rem
                table Semesterlöneskuld gives way (the total kostnad keeps
                it). With 16 px padding and all six columns it took 680 px
                in the 571 of 985 beside both menus, and Total kostnad stood
                behind a sideways scroll. */}
            <div className="@container">
            <Table className="[&_td]:px-2 [&_th]:px-2">
              <TableHeader>
                <TableRow>
                  <TableHead>{t('col_group')}</TableHead>
                  <TableHead className="hidden @[34rem]:table-cell text-right">{t('col_employees')}</TableHead>
                  <TableHead className="hidden @[34rem]:table-cell text-right">{t('col_gross')}</TableHead>
                  <TableHead className="hidden @[34rem]:table-cell text-right">{t('col_avgifter')}</TableHead>
                  <TableHead className="hidden text-right @[52rem]:table-cell">{t('col_vacation')}</TableHead>
                  <TableHead className="hidden @[34rem]:table-cell text-right">{t('col_total')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="stagger-enter">
                {report.groupTotals.map((group) => (
                  <TableRow key={group.group}>
                    <TableCell>
                      {t(`group_${group.group}`)}
                      <PhoneFigures
                        figures={[
                          [t('col_employees'), String(group.employeeCount)],
                          [t('col_gross'), formatRowAmount(group.grossSalary)],
                          [t('col_avgifter'), formatRowAmount(group.avgifterAmount)],
                          [t('col_vacation'), formatRowAmount(group.vacationAccrual)],
                          [t('col_total'), formatRowAmount(group.totalEmployerCost)],
                        ]}
                      />
                    </TableCell>
                    <TableCell className="hidden @[34rem]:table-cell text-right tabular-nums">{group.employeeCount}</TableCell>
                    <TableCell className="hidden @[34rem]:table-cell text-right tabular-nums">{formatRowAmount(group.grossSalary)}</TableCell>
                    <TableCell className="hidden @[34rem]:table-cell text-right tabular-nums">{formatRowAmount(group.avgifterAmount)}</TableCell>
                    <TableCell className="hidden text-right tabular-nums @[52rem]:table-cell">{formatRowAmount(group.vacationAccrual)}</TableCell>
                    <TableCell className="hidden @[34rem]:table-cell text-right tabular-nums">{formatRowAmount(group.totalEmployerCost)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">{t('booked_only_note')}</p>
    </div>
  )
}

/**
 * A row's figures as label and amount lines under its name, below a 34rem
 * report (a phone, 768 beside both menus): six amount columns ran 213 px
 * past the edge at 360, and Arbetsgivaravgifter and Total kostnad were
 * behind a sideways scroll. The columns need about 541 px, so from 34rem (544
 * px) they are the table's columns again: 985 beside both menus is 571, or
 * about 556 with a scrollbar that takes room (Windows).
 */
function PhoneFigures({ figures }: { figures: ReadonlyArray<readonly [string, string]> }) {
  return (
    <dl className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 text-[13px] font-normal tabular-nums @[34rem]:hidden">
      {figures.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="whitespace-nowrap text-right">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

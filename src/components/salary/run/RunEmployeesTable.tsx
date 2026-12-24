'use client'

import { useState, type ReactNode } from 'react'
import { declaredAvgifterNote, effectiveRow, effectiveRunTotals } from '@/lib/salary/effective-figures'
import { runRowVacation } from '@/lib/salary/run-row-vacation'
import { pricedPayType, pricedRateAndDegree } from '@/lib/salary/line-item-roles'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DetailSection } from '@/components/ui/detail-section'
import { InfoTooltip } from '@/components/ui/info-tooltip'
import { TH_CLASS, TD_CLASS, WRAP_WHOLE_CLASS } from '@/components/ui/dry-table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DocumentArrowDownIcon, ReceiptRefundIcon, TrashIcon } from '@/components/icons'
import { Checkbox } from '@/components/ui/checkbox'
import { StatusGlyph } from '@/components/ui/status-glyph'
import type { ReviewReason, ReviewWarning } from '@/lib/salary/run-review'
import { useRunReview } from './use-run-review'
import { cn } from '@/lib/utils'
import { roundOre } from '@/lib/money'
import { degreeAdjustedMonthlySalary } from '@/lib/salary/work-schedule'
import type { EmployeeMasked, SalaryRunEmployee } from '@/types'
import { formatRunAmount, periodLabelOf, type RunDetail } from './types'

type SreWithEmployee = SalaryRunEmployee & {
  employee?: {
    first_name: string
    last_name: string
    // The run detail endpoint returns the masked display form under this key;
    // the encrypted `personnummer` column never reaches the client.
    personnummer_masked: string
    default_dimensions?: Record<string, string>
    f_skatt_status?: string | null
    // The employee's live pay fields: what a draft's calculation prices.
    salary_type?: string | null
    monthly_salary?: number | null
    hourly_rate?: number | null
    employment_degree?: number | null
  }
}

/**
 * How a row is paid, in the figures the next calculation uses. A draft
 * prices the employee's live pay type, rate and degree (a correction the
 * paid payslip's own: pricedPayType, pricedRateAndDegree), and the row's own
 * monthly salary unless the pay type changed since the employee joined the
 * run: then the employee's (lib/salary/run-calculation.ts,
 * base-salary-line.ts). Past draft the row's own columns are the only
 * figures there are.
 */
function payBasis(sre: SalaryRunEmployee, run: RunDetail) {
  const isDraft = run.status === 'draft'
  const employee = (sre as SreWithEmployee).employee
  const live = isDraft ? employee : undefined
  const salaryType = pricedPayType(run, sre.salary_type, live?.salary_type) || sre.salary_type
  const typeChanged = salaryType !== sre.salary_type
  const priced = live
    ? pricedRateAndDegree(run, sre, {
        hourly_rate: live.hourly_rate,
        employment_degree: Number(live.employment_degree ?? sre.employment_degree),
      })
    : null
  return {
    salaryType,
    monthlySalary: typeChanged ? (salaryType === 'monthly' ? live?.monthly_salary || 0 : 0) : sre.monthly_salary,
    hourlyRate: priced?.hourlyRate ?? null,
    degree: priced ? priced.employmentDegree : Number(sre.employment_degree),
  }
}

interface RunEmployeesTableProps {
  run: RunDetail
  runId: string
  employees: SalaryRunEmployee[]
  availableEmployees: EmployeeMasked[]
  canWrite: boolean
  actionLoading: string | null
  dimensionsEnabled: boolean
  isCalculated: boolean
  onAddEmployee: (employeeId: string) => void
  onRemoveEmployee: (employeeId: string, name: string) => void
  onSalaryEdit: (employeeId: string, raw: string, previous: number) => void
  /**
   * Registered utlägg per employee that are not yet on any payslip (#2331):
   * drives the per-row "Lägg till utlägg" control in a draft.
   */
  openExpenseClaims?: Record<string, { count: number; total_sek: number }>
  onAddExpenseClaims?: (employeeId: string, name: string) => void
}

export function RunEmployeesTable({
  run,
  runId,
  employees,
  availableEmployees,
  canWrite,
  actionLoading,
  dimensionsEnabled,
  isCalculated,
  onAddEmployee,
  onRemoveEmployee,
  onSalaryEdit,
  openExpenseClaims,
  onAddExpenseClaims,
}: RunEmployeesTableProps) {
  const t = useTranslations('salary_run')
  const router = useRouter()
  const [addEmployeeKey, setAddEmployeeKey] = useState(0)

  const addedEmployeeIds = new Set(employees.map(e => e.employee_id))
  const notAdded = availableEmployees.filter(e => !addedEmployeeIds.has(e.id))
  const canRemoveEmployee = run.status === 'draft' && canWrite
  const isDraft = run.status === 'draft'
  // A draft a person can change has a salary field and Ta bort on each row,
  // ~60 px more than a run's figures alone: Skatt and Semester wait for that
  // much more room there, so no column passes the box (Ta bort sat past its
  // edge beside both menus at 768 to 1280). Kostnad and Netto keep theirs.
  const taxColumnClass = canRemoveEmployee ? 'hidden @[40rem]:table-cell' : 'hidden @[30rem]:table-cell'
  const vacationColumnClass = canRemoveEmployee ? 'hidden @[56rem]:table-cell' : 'hidden @[46rem]:table-cell'
  // Gross is a calculated figure: while the calculation is not current
  // (isCalculated, lib/salary/calculation-state.ts) the row shows the salary
  // the next calculation starts from, never the stale gross.
  const showInputSalary = isDraft || !isCalculated
  // An hourly-paid row has no monthly salary: hourly gross is timlön x
  // hours, so its cell shows the timlön (crm#1337) and the column is plain
  // "Lön" once the roster has one.
  const anyHourlyInput =
    showInputSalary && employees.some(sre => payBasis(sre, run).salaryType === 'hourly')

  // Δ vs the latest booked run: hidden on the first-ever run and before
  // calculation (gross is 0 until then, the diff would be noise).
  const previous = run.previous_run ?? null
  const showDiff = previous != null && isCalculated

  // Kontroll (lib/salary/run-review.ts): while a calculated run can still be
  // approved, each row says why its pay moved, what to look at, and whether
  // someone checked it. Read again whenever the run's figures move.
  const reviewable = isCalculated && (run.status === 'draft' || run.status === 'review')
  const reviewKey = `${run.status}|${employees.map(e => `${e.employee_id}:${e.gross_salary}:${e.net_salary}`).join(',')}`
  const { review, toggle } = useRunReview(runId, reviewable, reviewKey)
  const reviewBy = new Map((review?.employees ?? []).map(e => [e.employee_id, e]))
  const [checking, setChecking] = useState<string | null>(null)

  function reasonText(reason: ReviewReason): string {
    switch (reason.code) {
      case 'new_employee': return t('review_reason_new_employee')
      case 'salary_changed': return t('review_reason_salary_changed', { from: formatRunAmount(reason.from), to: formatRunAmount(reason.to) })
      // "62,5 %", as the degree hint below writes it: a plain message argument would print "62.5".
      case 'degree_changed': return t('review_reason_degree_changed', { from: reason.from.toLocaleString('sv-SE'), to: reason.to.toLocaleString('sv-SE') })
      case 'tax_table_changed': return t('review_reason_tax_table_changed', { from: reason.from ?? '-', to: reason.to ?? '-' })
      case 'absence': return t('review_reason_absence', { days: reason.days, type: t(`review_absence_${reason.absence_type}`) })
      case 'vacation': return t('review_reason_vacation', { days: reason.days })
      case 'worked_hours': return t('review_reason_worked_hours', { hours: reason.hours.toLocaleString('sv-SE') })
      case 'premiums': return t('review_reason_premiums', { amount: formatRunAmount(reason.amount) })
      case 'pay_inputs': return t('review_reason_pay_inputs', { count: reason.count })
      case 'one_off': return t('review_reason_one_off', { amount: formatRunAmount(reason.amount) })
    }
  }

  function warningText(warning: ReviewWarning): string {
    switch (warning.code) {
      case 'reports_waiting': return t('review_warning_reports_waiting', { count: warning.count })
      case 'employment_ends': return t('review_warning_employment_ends', { date: warning.date })
      case 'negative_net': return t('review_warning_negative_net', { amount: formatRunAmount(warning.net) })
      case 'sports_compensation_earlier':
        return t('review_warning_sports_compensation_earlier', { limit: formatRunAmount(warning.limit), exempt: formatRunAmount(warning.exempt) })
      case 'sports_compensation_limit': return t('review_warning_sports_compensation_limit', { limit: formatRunAmount(warning.limit) })
      default: return t(`review_warning_${warning.code}`)
    }
  }

  async function toggleChecked(employeeId: string, checked: boolean) {
    setChecking(employeeId)
    await toggle(employeeId, checked)
    setChecking(null)
  }

  function diffNode(sre: SalaryRunEmployee) {
    if (!previous) return null
    const prev = previous.by_employee[sre.employee_id]
    if (!prev) {
      // A new employee is the exception worth a chip; a plain delta is text.
      return (
        <Badge variant="secondary" className="font-normal">
          {t('diff_new_employee')}
        </Badge>
      )
    }
    const delta = roundOre(sre.gross_salary - prev.gross)
    const reasons = (reviewBy.get(sre.employee_id)?.reasons ?? []).map(reasonText).join(', ')
    if (delta === 0 && !reasons) return null
    const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±'
    const amount = (
      <span className="text-xs text-muted-foreground tabular-nums">
        {sign}
        {formatRunAmount(Math.abs(delta))}
      </span>
    )
    if (!reasons) return amount
    // Why the pay moved (the run's Kontroll), behind the same dotted
    // underline as the avgifter note: the column keeps its width.
    // data-ph-mask: the reasons are the employee's (sick days are health
    // data); the tooltip itself is unmasked chrome in session replays.
    return (
      <InfoTooltip content={<span data-ph-mask="">{reasons}</span>} iconClassName="hidden">
        <span className="underline decoration-dotted decoration-foreground/40 underline-offset-[3px]">{amount}</span>
      </InfoTooltip>
    )
  }

  // bokföring.ai: in a table under 22rem (a 360 phone, 328 px) the cells keep
  // 4 px at their sides, not 8: with the payslip and Ta bort stacked the
  // table still stood 13 px past its box there.
  const NARROW_SIDES = '@max-[22rem]:px-1'
  const numericTh = cn(TH_CLASS, 'text-right', NARROW_SIDES)
  const numericTd = cn(TD_CLASS, 'text-right tabular-nums', NARROW_SIDES)
  // The Summa row: the list's own cells (so each sum sits exactly under its
  // column), under the strong rule and in the strong ink.
  const totalTd = cn(TD_CLASS, 'border-b-0 border-t-total font-medium text-strong tabular-nums')
  const totalNumericTd = cn(totalTd, 'text-right', NARROW_SIDES)

  // The run's totals sit under their columns (no stat strip above the table):
  // a Summa row once there are two rows to add up; with one, the row is the
  // total. The same effective figures as the booking and the AGI.
  const totals = effectiveRunTotals(employees)
  const showTotals = isCalculated && employees.length > 1
  const anyVacationPaidOnly = employees.some(sre => {
    const v = runRowVacation(sre)
    return v.accrued === 0 && v.paidOut !== 0
  })
  // The whole-krona avgift the AGI declares and Skatteverket draws (crm#1149),
  // after the FoU-avdrag and regionalt stöd it subtracts: read off the avgifter
  // total, or off the one row's avgifter when that row is the total.
  const declared = isCalculated ? declaredAvgifterNote(employees, run.calculation_params) : null
  const avgifterNote: ReactNode = declared ? (
    <span className="block space-y-1 tabular-nums">
      {declared.rdDeduction > 0 && (
        <span className="block">{t('kpi_avgifter_rd_deduction', { amount: formatRunAmount(declared.rdDeduction) })}</span>
      )}
      {declared.regionalSupport > 0 && (
        <span className="block">{t('kpi_avgifter_regional_support', { amount: formatRunAmount(declared.regionalSupport) })}</span>
      )}
      <span className="block">
        {t('kpi_avgifter_declared', { amount: formatRunAmount(declared.declared) })}.{' '}
        {t(declared.beforeDeductions === declared.declared ? 'avgifter_declared_help' : 'avgifter_declared_after_deductions_help')}
      </span>
    </span>
  ) : null
  // The cost is stated before the avdrag, like the avgifter it adds up.
  const deducted = declared ? declared.rdDeduction + declared.regionalSupport : 0
  const costNote: ReactNode =
    deducted > 0 ? (
      <span className="block tabular-nums">
        {t('kpi_cost_after_deductions', { amount: formatRunAmount(roundOre(totals.total_employer_cost - deducted)) })}
      </span>
    ) : null
  const withNote = (amount: number, note: ReactNode) =>
    note ? (
      // No icon: it would push the figure out of its column. The dotted
      // underline and the help cursor mark it.
      <InfoTooltip content={note} align="end" iconClassName="hidden">
        <span className="underline decoration-dotted decoration-foreground/40 underline-offset-[3px]">{formatRunAmount(amount)}</span>
      </InfoTooltip>
    ) : (
      formatRunAmount(amount)
    )

  return (
    <DetailSection
      kicker={
        review
          ? `${t('employees_title', { count: employees.length })} · ${t('review_checked', { checked: review.checked, total: review.total })}`
          : t('employees_title', { count: employees.length })
      }
      aside={
        isDraft && canWrite && notAdded.length > 0 ? (
          <Select
            key={addEmployeeKey}
            onValueChange={value => {
              onAddEmployee(value)
              setAddEmployeeKey(k => k + 1)
            }}
          >
            <SelectTrigger className="-my-1 h-8 w-[200px] text-sm">
              <SelectValue placeholder={t('add_employee_placeholder')} />
            </SelectTrigger>
            <SelectContent>
              {notAdded.map(emp => (
                <SelectItem key={emp.id} value={emp.id}>
                  {emp.first_name} {emp.last_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : undefined
      }
    >
      {employees.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('no_employees_yet')}</p>
      ) : (
        // A query container: with every figure as "35 000,00 kr" the run's
        // eight columns were 683 px, so Semester and Kostnad were cut at 985 px
        // beside both menus (571). Avgifter and Semester show from 46rem,
        // Skatt and Kostnad from 30rem; Brutto and Netto always (the payslip
        // has every figure).
        <div className="@container overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                <th className={cn(TH_CLASS, 'pl-0 @max-[22rem]:pr-1')}>{t('th_employee')}</th>
                {/* From a 40rem table: narrower, the column (mostly empty) pushed
                    Netto and the payslip off a phone and the table 39 px past its
                    box beside both menus at 985; there a change reads under the name. */}
                {showDiff && previous && (
                  <th className={cn(TH_CLASS, 'hidden @[40rem]:table-cell')}>{t('th_diff', { period: periodLabelOf(previous) })}</th>
                )}
                <th className={numericTh}>
                  {showInputSalary ? (anyHourlyInput ? t('th_pay') : t('th_monthly_salary')) : t('th_gross')}
                </th>
                {isCalculated && (
                  <>
                    <th className={cn(numericTh, taxColumnClass)}>{t('th_tax')}</th>
                    <th className={numericTh}>{t('th_net')}</th>
                    <th className={cn(numericTh, 'hidden @[46rem]:table-cell')}>{t('th_avgifter')}</th>
                    <th className={cn(numericTh, vacationColumnClass)}>{t('th_vacation')}</th>
                    <th className={cn(numericTh, 'hidden @[30rem]:table-cell')}>{t('th_employer_cost')}</th>
                  </>
                )}
                <th className={cn(TH_CLASS, 'pr-0 text-right @max-[22rem]:pl-1')}>
                  <span className="sr-only">{t('th_payslip')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {employees.map(sre => {
                const employee = (sre as SreWithEmployee).employee
                const name = employee
                  ? `${employee.first_name} ${employee.last_name}`
                  : `${t('employee_fallback')} ${sre.employee_id.slice(0, 8)}...`
                const dims = employee?.default_dimensions ?? {}
                const dimLabel = Object.keys(dims)
                  .sort((a, b) => Number(a) - Number(b))
                  .map(k => dims[k])
                  .join(' · ')
                // The figures the booking and the AGI use (effectiveRow): an
                // avgifter override on an F-skatt row is ignored there, so here.
                const figures = effectiveRow({ ...sre, employee })
                const taxValue = figures.tax_withheld
                const avgifterValue = figures.avgifter_amount
                const netValue = figures.net_salary
                // Semester: the accrued semesterlöneskuld, or, when the payslip
                // pays semesterersättning with the salary (vacation_rule
                // 'semesterersattning' accrues nothing), that amount marked as
                // part of the pay instead of a bare 0 kr (crm#2017).
                const vacation = runRowVacation(sre)
                const vacationPaidOnly = vacation.accrued === 0 && vacation.paidOut !== 0
                const basis = payBasis(sre, run)
                const hourlyInput = showInputSalary && basis.salaryType === 'hourly'
                const editableSalary = isDraft && canWrite && basis.salaryType === 'monthly'
                const primaryNumber = showInputSalary ? basis.monthlySalary : sre.gross_salary
                // In a draft the number on the row is the full-time monthly salary
                // the engine multiplies by the employee's sysselsättningsgrad. Below
                // 100 % that product is not obvious from the input alone (a 10 %
                // employee typed 45 310 to get a 4 531 kr gross), so spell it out
                // as a muted suffix right after the number instead of only in
                // Beräkningsdetaljer.
                const degree = basis.degree
                const showDegreeHint =
                  isDraft && basis.salaryType === 'monthly' && Number.isFinite(degree) && degree < 100
                const degreeHint = showDegreeHint ? (
                  <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {t('degree_hint', {
                      degree: degree.toLocaleString('sv-SE'),
                      amount: formatRunAmount(degreeAdjustedMonthlySalary(basis.monthlySalary, degree)),
                    })}
                  </span>
                ) : null
                const rowReview = reviewBy.get(sre.employee_id) ?? null
                const removing = actionLoading === `remove-${sre.employee_id}`
                const openClaims = openExpenseClaims?.[sre.employee_id]
                const addingClaims = actionLoading === `expense-claims-${sre.employee_id}`
                const showAddClaims =
                  isDraft && canWrite && onAddExpenseClaims != null && openClaims != null && openClaims.count > 0

                return (
                  <tr
                    key={sre.id}
                    className="group cursor-pointer transition-colors duration-150 hover:bg-secondary/35"
                    onClick={() => router.push(`/salary/runs/${runId}/employees/${sre.employee_id}`)}
                  >
                    {/* A long name wraps so the amounts stay in view: on one line it
                        pushed Netto and Kostnad behind a sideways scroll at 985. From
                        a 30rem table it wraps in its own block beside the Kontroll
                        mark; on a phone, where the mark beside it would leave the
                        name a few letters, it runs on under the mark. The column
                        takes what the amounts leave, so a word breaks inside only
                        when it is wider than that, and then at a Swedish hyphen
                        point ("Gunnars- / dotter", not "Gunnarsdotte / r" at 360). */}
                    <td className={cn(TD_CLASS, 'pl-0 @max-[22rem]:pr-1')}>
                      <span className="@[30rem]:flex @[30rem]:items-start @[30rem]:gap-2">
                        {rowReview && (
                          // The Kontroll mark and what to look at, before the name.
                          <span className="mr-2 inline-flex items-center gap-2 align-middle @[30rem]:mr-0 @[30rem]:shrink-0" onClick={e => e.stopPropagation()}>
                            {canWrite && (
                              <Checkbox
                                checked={rowReview.checked != null}
                                disabled={checking !== null}
                                onCheckedChange={v => void toggleChecked(sre.employee_id, v === true)}
                                aria-label={t('review_check_aria', { name })}
                              />
                            )}
                            {rowReview.warnings.length > 0 && (
                              <InfoTooltip
                                // data-ph-mask: the warnings are the employee's (an end date, a net pay).
                                content={<span data-ph-mask="">{rowReview.warnings.map(warningText).join(' · ')}</span>}
                                iconClassName="hidden"
                              >
                                <StatusGlyph tone={rowReview.warnings.some(w => w.blocking) ? 'error' : 'warning'} />
                              </InfoTooltip>
                            )}
                          </span>
                        )}
                        <span className="@[30rem]:min-w-0">
                          <Link
                            href={`/salary/runs/${runId}/employees/${sre.employee_id}`}
                            className={cn('font-medium hover:underline', WRAP_WHOLE_CLASS)}
                            onClick={e => e.stopPropagation()}
                          >
                            {name}
                          </Link>
                          {dimensionsEnabled && dimLabel && (
                            <span data-ph-mask="" className="ml-2 text-xs text-muted-foreground">
                              {dimLabel}
                            </span>
                          )}
                          {showDiff && previous && diffNode(sre) && (
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-1 whitespace-normal text-xs text-muted-foreground @[40rem]:hidden">
                              {t('th_diff', { period: periodLabelOf(previous) })}:{diffNode(sre)}
                            </span>
                          )}
                          {/* The one warning that asks for something to be paid (the final pay's
                              semesterersättning, which no row here adds): said under the name, not
                              only behind the glyph every row with missing bank details shares. */}
                          {rowReview?.warnings
                            .filter((w) => w.code === 'employment_ends')
                            .map((w) => (
                              <span key={w.code} data-ph-mask="" className="mt-0.5 block whitespace-normal text-xs text-attn">
                                {warningText(w)}
                              </span>
                            ))}
                        </span>
                      </span>
                    </td>
                    {showDiff && <td className={cn(TD_CLASS, 'hidden @[40rem]:table-cell')}>{diffNode(sre)}</td>}
                    <td className={numericTd}>
                      <span className="inline-flex items-center justify-end gap-2">
                        {editableSalary ? (
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            defaultValue={basis.monthlySalary}
                            onClick={e => e.stopPropagation()}
                            onBlur={e => onSalaryEdit(sre.employee_id, e.target.value, basis.monthlySalary)}
                            disabled={actionLoading === `salary-${sre.employee_id}`}
                            aria-label={t('salary_input_aria', { name })}
                            className="-my-1 h-8 w-24 text-right tabular-nums @max-[30rem]:w-20"
                          />
                        ) : hourlyInput ? (
                          <span>
                            {basis.hourlyRate != null
                              ? t('hourly_rate_cell', { amount: formatRunAmount(basis.hourlyRate) })
                              : t('hourly_pay_cell')}
                          </span>
                        ) : (
                          <span>{formatRunAmount(primaryNumber)}</span>
                        )}
                        {degreeHint}
                      </span>
                    </td>
                    {isCalculated && (
                      <>
                        <td className={cn(numericTd, taxColumnClass)}>{formatRunAmount(taxValue)}</td>
                        <td className={numericTd}>{formatRunAmount(netValue)}</td>
                        <td
                          className={cn(numericTd, 'hidden @[46rem]:table-cell')}
                          // A tap that opens the note does not open the employee.
                          onClick={avgifterNote && !showTotals ? e => e.stopPropagation() : undefined}
                        >
                          {showTotals ? formatRunAmount(avgifterValue) : withNote(avgifterValue, avgifterNote)}
                        </td>
                        <td className={cn(numericTd, vacationColumnClass)}>
                          <span className="inline-flex items-center justify-end gap-2">
                            <span>{formatRunAmount(vacationPaidOnly ? vacation.paidOut : vacation.accrued)}</span>
                            {vacation.paidOut !== 0 && (
                              <span className="text-xs text-muted-foreground whitespace-nowrap">
                                {vacationPaidOnly
                                  ? t('vacation_in_pay')
                                  : t('vacation_in_pay_extra', { amount: formatRunAmount(vacation.paidOut) })}
                              </span>
                            )}
                          </span>
                        </td>
                        <td className={cn(numericTd, 'hidden @[30rem]:table-cell')} onClick={costNote && !showTotals ? e => e.stopPropagation() : undefined}>
                          {showTotals ? formatRunAmount(figures.employer_cost) : withNote(figures.employer_cost, costNote)}
                        </td>
                      </>
                    )}
                    <td className={cn(TD_CLASS, 'pr-0 text-right @max-[22rem]:pl-1')}>
                      {/* Under a 25rem table (a 360 or 390 phone, 328 and 358 px) the payslip and Ta bort
                          stack: side by side they ran 27-30 px past the box in a draft, Ta bort out of sight. */}
                      <span className="-my-1 inline-flex items-center justify-end gap-1 @max-[25rem]:flex-col @max-[25rem]:items-end @max-[25rem]:gap-0">
                        {/* Utlägg repaid with this salary: pulls the employee's
                            registered claims onto the payslip (#2331). */}
                        {showAddClaims && (
                          <Button
                            variant="ghost"
                            className="text-muted-foreground hover:text-foreground"
                            onClick={e => {
                              e.stopPropagation()
                              onAddExpenseClaims(sre.employee_id, name)
                            }}
                            loading={addingClaims}
                            title={t('add_expense_claims_title')}
                            aria-label={t('add_expense_claims_aria', { name })}
                          >
                            {!addingClaims && <ReceiptRefundIcon className="h-4 w-4" />}
                            <span className="tabular-nums">
                              {t('add_expense_claims', {
                                count: openClaims.count,
                                amount: formatRunAmount(openClaims.total_sek),
                              })}
                            </span>
                          </Button>
                        )}
                        {/* Payslip PDF: the copy the employee receives, so it
                            follows the payslip section switches in Settings.
                            A preview, so opening it never fixes the run's
                            sections. Employer cost and every calculation step
                            stay on this page (Beräkningsdetaljer, the Kostnad column). */}
                        <a
                          href={`/api/salary/runs/${runId}/payslips/${sre.employee_id}/pdf?audience=employee&preview=1`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={e => e.stopPropagation()}
                          // 40 x 40 on a touch screen, as the remove button beside it.
                          className="inline-flex h-8 w-8 items-center justify-center text-muted-foreground transition-colors hover:text-foreground pointer-coarse:h-10 pointer-coarse:w-10"
                          title={t('view_payslip_title')}
                          aria-label={t('view_payslip_title')}
                        >
                          <DocumentArrowDownIcon className="h-4 w-4" />
                        </a>
                        {canRemoveEmployee && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={e => {
                              e.stopPropagation()
                              onRemoveEmployee(sre.employee_id, name)
                            }}
                            loading={removing}
                            aria-label={t('remove_employee_aria', { name })}
                            title={t('remove_employee_title')}
                          >
                            {!removing && <TrashIcon className="h-4 w-4" />}
                          </Button>
                        )}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            {showTotals && (
              <tfoot>
                <tr>
                  <td className={cn(totalTd, 'pl-0 @max-[22rem]:pr-1')}>{t('th_total')}</td>
                  {showDiff && <td className={cn(totalTd, 'hidden @[40rem]:table-cell')} />}
                  <td className={totalNumericTd}>{formatRunAmount(totals.total_gross)}</td>
                  <td className={cn(totalNumericTd, taxColumnClass)}>{formatRunAmount(totals.total_tax)}</td>
                  <td className={totalNumericTd}>{formatRunAmount(totals.total_net)}</td>
                  <td className={cn(totalNumericTd, 'hidden @[46rem]:table-cell')}>{withNote(totals.total_avgifter, avgifterNote)}</td>
                  <td className={cn(totalNumericTd, vacationColumnClass)}>
                    {anyVacationPaidOnly ? null : formatRunAmount(totals.total_vacation_accrual)}
                  </td>
                  <td className={cn(totalNumericTd, 'hidden @[30rem]:table-cell')}>{withNote(totals.total_employer_cost, costNote)}</td>
                  <td className={cn(totalTd, 'pr-0 @max-[22rem]:pl-1')} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </DetailSection>
  )
}

'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { Button } from '@/components/ui/button'
import { PageHeaderActions } from '@/components/ui/page-header-actions'
import { PageHeaderFailure } from '@/components/ui/page-header'
import { SplitButton, type SplitButtonOption } from '@/components/ui/split-button'
import { EmptyState, LoadError } from '@/components/ui/empty-state'
import { StartCard } from '@/components/dashboard/StartCard'
import { TH_CLASS, TD_CLASS } from '@/components/ui/dry-table'
import { BanknotesIcon, PlusIcon, UsersIcon } from '@/components/icons'
import { useToast } from '@/components/ui/use-toast'
import { RowFailure, useRowFailure } from '@/components/ui/row-failure'
import { useCanWrite } from '@/lib/hooks/use-can-write'
import { useCompanySettings, useEmployees } from '@/lib/reference-data/hooks'
import { getErrorMessage, type ErrorLocale } from '@/lib/errors/get-error-message'
import { cn, formatDate, formatRowAmount } from '@/lib/utils'
import { agiReportingPeriod, formatAgiPeriodDashed } from '@/lib/salary/agi/reporting-period'
import {
  defaultRunPaymentDate,
  formatRunPeriod,
  runPeriodChoices,
  type RunPeriod,
  type RunPeriodChoice,
} from '@/lib/salary/next-run-period'
import type { SalaryRun } from '@/types'
import { salaryRunStatusDisplay } from '@/lib/salary/run-status-display'
import { AbsenceRequestsPanel } from '@/components/salary/AbsenceRequestsPanel'
import { WorkedHoursReportsPanel } from '@/components/salary/WorkedHoursReportsPanel'
import { PayInputReportsPanel } from '@/components/salary/PayInputReportsPanel'
import { PayrollCycleSection } from '@/components/salary/PayrollCycleSection'
import { useSalaryLandingSeed } from './landing-seed'

/** Runs the landing lists before the "Visa alla" line: a year of months. */
const RUNS_SHOWN = 12

/**
 * Löner landing (concept scene 22): header + the lönekörningar dry-table,
 * nothing else. The open run's row is the way into the flow (chip + payout
 * date); AGI, skatt, blockers and semester live on the run detail and the
 * employee register.
 */
export default function SalaryPage() {
  // bokföring.ai: the run list as the layout read it on the server, so the
  // first picture is the page (./landing-seed.tsx); read again behind it.
  const seed = useSalaryLandingSeed()
  const seededRuns = seed?.runs ?? null
  const [runs, setRuns] = useState<SalaryRun[]>(() => seededRuns ?? [])
  const [runsLoading, setRunsLoading] = useState(seededRuns === null)
  // The run list could not be read: the page says so in place of the list
  // instead of drawing the first-run start card over runs it never saw.
  const [runsFailed, setRunsFailed] = useState(false)
  // Until a read behind the seed has come back, a failed one leaves it standing.
  const behindSeed = useRef(seededRuns !== null)
  // The list loads every run; past RUNS_SHOWN the rest wait behind one line.
  const [showAllRuns, setShowAllRuns] = useState(false)
  // The active roster from the session cache: the start card counts it.
  const { employees, isLoading: employeesLoading, error: employeesError, refresh: retryEmployees } = useEmployees()
  const loading = runsLoading || employeesLoading
  // The month being created (formatRunPeriod), 'default' when the server
  // picks it; null when nothing is being started.
  const [startingKey, setStartingKey] = useState<string | null>(null)
  // A run that could not be started says so where it was asked for: under the
  // top bar, the month's checklist or the start card (keyed by that place).
  const startFailure = useRowFailure()
  // The months "Starta lönekörning" offers: the default month (one click on
  // the button face) and the recent months behind its caret. Known only once
  // the run list has loaded; null means "let the server decide" and the
  // button keeps its plain label rather than naming a month it cannot know.
  // Counted from the clock the seed was read at, so the server's picture and
  // the browser's first render name the same months.
  const [choices, setChoices] = useState<RunPeriodChoice[] | null>(() =>
    seed && seededRuns ? runPeriodChoices(seededRuns, new Date(seed.readAt)) : null,
  )
  // Whether a month with a run may get an extra run (several runs in one
  // month, SALARY_EXTRA_RUNS_COMPANY_IDS): the run list says so.
  const [extraRuns, setExtraRuns] = useState(seededRuns !== null && seed?.extraRuns === true)
  const { canWrite } = useCanWrite()
  const { settings } = useCompanySettings()
  const { toast } = useToast()
  const router = useRouter()
  const locale = useLocale() as ErrorLocale
  const t = useTranslations('salary')
  const tStart = useTranslations('start_cards')
  // The top bar says what the menu row says (design.md convention 2).
  const tNav = useTranslations('nav')

  const load = useCallback(async () => {
    const runsRes = await fetch('/api/salary/runs').catch(() => null) // null: the else branch below shows the runs as failed
    if (runsRes?.ok) {
      behindSeed.current = false
      const { data, extra_runs: extraRunsOn } = await runsRes.json()
      setRuns(data || [])
      setExtraRuns(extraRunsOn === true)
      setChoices(runPeriodChoices(data || [], new Date()))
      setRunsFailed(false)
    } else if (!behindSeed.current) {
      setChoices(null)
      setRunsFailed(true)
    }
    setRunsLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // A decision on what employees reported changes the checklist's Underlag
  // line, and an approval may change a draft run (late days carried to it):
  // both read again, without a reload.
  const [decisions, setDecisions] = useState(0)
  const decided = useCallback(() => {
    setDecisions((count) => count + 1)
    void load()
  }, [load])

  // One-click run creation: the API seeds all active employees, calculates,
  // and resolves pay-date/series defaults from settings. The period is the one
  // the button or its menu names, sent explicitly so the click creates exactly
  // that month; null lets the server pick. A month that has a run by now
  // (someone else started it meanwhile) answers 409 and is opened instead.
  async function startRun(period: RunPeriod | null, extraRun = false, from: 'header' | 'cycle' | 'start' = 'header') {
    setStartingKey(period ? formatRunPeriod(period) : 'default')
    startFailure.clear()
    try {
      const res = await fetch('/api/salary/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          period
            ? {
                period_year: period.period_year,
                period_month: period.period_month,
                ...(extraRun ? { extra_run: true } : {}),
              }
            : {},
        ),
      })
      const json = await res.json().catch(() => null)
      if (res.status === 201 && json?.data?.id) {
        // bokföring.ai: the list's server read (./layout.tsx) is read anew,
        // so a return within the router's 30 s never shows the month unstarted.
        router.refresh()
        router.push(`/salary/runs/${json.data.id}`)
        return
      }
      // The route names the month in Swedish (SALARY_RUN_DUPLICATE_PERIOD),
      // so the refusal reads the same here as in every other surface.
      const message = getErrorMessage(json, { context: 'salary', statusCode: res.status, locale })
      const existingId = json?.error?.details?.existingId
      if (res.status === 409 && existingId) {
        toast({ title: message, description: t('run_exists_opening') })
        router.push(`/salary/runs/${existingId}`)
        return
      }
      startFailure.fail(from, `${t('start_run_failed')}: ${message}`)
    } catch (err) {
      // A network failure used to end in silence: the button just stopped.
      startFailure.fail(from, `${t('start_run_failed')}: ${getErrorMessage(err, { context: 'salary', locale })}`)
    } finally {
      setStartingKey(null)
    }
  }

  const defaultChoice = choices?.find((choice) => choice.isDefault) ?? null
  // Each month says what the route will write before the click: the payment
  // date (the pay day setting in that month, the same rule the route uses)
  // and the AGI month it falls in, since the declaration follows the payout
  // month. Without a settings row the date is left out rather than guessed.
  const startOptions: SplitButtonOption[] = (choices ?? []).map((choice) => {
    const key = formatRunPeriod(choice)
    const paymentDate = settings ? defaultRunPaymentDate(choice, settings.salary_pay_day) : null
    const agiPeriod = paymentDate
      ? agiReportingPeriod({
          payment_date: paymentDate,
          period_year: choice.period_year,
          period_month: choice.period_month,
        })
      : null
    // A month with a run gets an extra run where the company has several
    // runs in one month: for the employees no other run of it pays.
    const extra = choice.hasRun && extraRuns
    return {
      key,
      // Same YYYY-MM the new run gets in the table below and in its own title.
      label: extra ? t('start_extra_run_for_period', { period: key }) : t('start_run'),
      suffix: extra ? undefined : key,
      icon: PlusIcon,
      description: extra
        ? t('start_extra_run_choice')
        : choice.hasRun
          ? t('start_run_choice_exists')
          : paymentDate && agiPeriod
            ? t('start_run_choice_payout', {
                date: formatDate(paymentDate),
                agi_period: formatAgiPeriodDashed(agiPeriod),
              })
            : undefined,
      disabled: (choice.hasRun && !extra) || (startingKey !== null && startingKey !== key),
      disabledTitle: choice.hasRun && !extra ? t('start_run_choice_exists') : undefined,
      busy: startingKey === key,
      onSelect: () => startRun(choice, extra),
    }
  })

  // First time: no run and nobody to pay. The start card below leads with
  // adding an employee, and the top bar does not offer a run that would be
  // created empty: the card's second link does, for the company that pays
  // nobody and still has an AGI to file (a nolldeklaration). A roster that
  // could not be read is not "nobody".
  const firstTime = !loading && !runsFailed && !employeesError && runs.length === 0 && employees.length === 0

  const header = (
    <>
    <div className="page-header page-header-wrap flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <h1 className="page-header-title">{tNav('v2_salary_runs')}</h1>
      {/* One primary in the top bar; Anställda is the sidebar row beside
          Lönekörningar (and in the phone's Mer sheet). */}
      <PageHeaderActions className="flex items-center gap-4">
        {canWrite &&
          !firstTime &&
          (choices ? (
            <SplitButton
              key="choices"
              options={startOptions}
              initialModeKey={defaultChoice ? formatRunPeriod(defaultChoice) : undefined}
            />
          ) : loading ? (
            // The months are not known yet: the same button with its period's
            // room kept, so the title beside it keeps its width on a phone.
            <SplitButton
              key="loading"
              options={[{ key: 'loading', label: t('start_run'), suffix: null, icon: PlusIcon, disabled: true, onSelect: () => {} }]}
            />
          ) : (
            <Button size="toolbar" onClick={() => startRun(null)} loading={startingKey !== null}>
              {startingKey === null && <PlusIcon className="h-4 w-4" />}
              {t('start_run')}
            </Button>
          ))}
      </PageHeaderActions>
    </div>
    <PageHeaderFailure>{startFailure.failureFor('header')}</PageHeaderFailure>
    </>
  )

  if (loading) {
    return (
      <div className="space-y-8">
        {header}
        <TableSkeleton
          rows={3}
          columns={[
            { bar: 'w-28', cell: 'w-full' },
            { bar: 'w-20' },
            { bar: 'w-20', right: true },
            { bar: 'w-20', right: true },
          ]}
        />
      </div>
    )
  }

  if (runsFailed && runs.length === 0) {
    return (
      <div className="space-y-8">
        {header}
        <LoadError
          title={t('runs_load_failed')}
          onRetry={() => {
            setRunsLoading(true)
            void load()
          }}
        />
      </div>
    )
  }

  // No runs and a roster that could not be read: unknown, not "nobody to
  // pay", so no start card that asks for a first employee.
  if (employeesError && employees.length === 0 && runs.length === 0) {
    return (
      <div className="space-y-8">
        {header}
        <LoadError title={t('employees_load_failed')} onRetry={() => void retryEmployees()} />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {header}

      {firstTime || (runs.length === 0 && employees.length === 0) ? (
        canWrite ? (
          <div className="animate-fade-in">
            <StartCard
              card="stopwatch"
              layout="side-right"
              eyebrow={tStart('salary_eyebrow_start')}
              title={tStart('salary_title')}
              body={tStart('salary_body_no_employees')}
              primary={{ label: tStart('salary_primary_add'), href: '/salary/employees?new=1' }}
              secondary={{ label: tStart('salary_secondary_no_employees'), onClick: () => startRun(defaultChoice) }}
            />
          </div>
        ) : (
          <EmptyState icon={UsersIcon} title={t('onboarding_title')} description={t('onboarding_description')} />
        )
      ) : (
        <div className="space-y-8">
          {/* The month's payroll as a checklist (payroll plan, phase 1): what
              is done, the step to take now, who takes it and by when. */}
          <div>
            <PayrollCycleSection
              initialCycle={seed?.cycle ?? undefined}
              refreshKey={`${runs.map((run) => `${run.id}:${run.status}`).join(',')}|${decisions}`}
              onStartRun={() => startRun(defaultChoice, false, 'cycle')}
              canWrite={canWrite}
            />
            <RowFailure className="mt-2">{startFailure.failureFor('cycle')}</RowFailure>
          </div>
          <div>
          {runs.length === 0 ? (
            canWrite ? (
              <div className="animate-fade-in">
                <StartCard
                  card="stopwatch"
                  layout="side-right"
                  eyebrow={tStart('salary_eyebrow_next')}
                  title={tStart('salary_title')}
                  body={tStart('salary_body_ready', { count: employees.length })}
                  primary={{ label: tStart('salary_primary_run'), onClick: () => startRun(defaultChoice, false, 'start') }}
                />
                <RowFailure className="mt-2">{startFailure.failureFor('start')}</RowFailure>
              </div>
            ) : (
              <EmptyState icon={BanknotesIcon} title={t('empty_runs_title')} description={t('empty_runs_description')} />
            )
          ) : (
            // Anställda by the list's own width, not the window's: beside both
            // menus a 768 px window leaves the list 370 px (416 in 370 with it).
            <div className="@container -mx-2 overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr>
                    <th className={TH_CLASS}>{t('th_period')}</th>
                    <th className={cn(TH_CLASS, 'w-full')}>{t('th_status')}</th>
                    <th className={cn(TH_CLASS, 'hidden text-right @[30rem]:table-cell')}>{t('th_employees')}</th>
                    <th className={cn(TH_CLASS, 'text-right')}>{t('th_gross')}</th>
                    <th className={cn(TH_CLASS, 'text-right')}>{t('th_net')}</th>
                  </tr>
                </thead>
                <tbody className="stagger-enter">
                  {(showAllRuns ? runs : runs.slice(0, RUNS_SHOWN)).map(run => {
                    // PostgREST count embed: employee_count is [{ count: n }].
                    const employeeCount = (
                      run as SalaryRun & { employee_count?: { count: number }[] }
                    ).employee_count?.[0]?.count
                    const inFlight = run.status !== 'booked' && run.status !== 'corrected'
                    // The same status as the run header and the payslip page
                    // (lib/salary/run-status-display.ts): in-flight states wear
                    // the beige chip, paid and booked are muted text.
                    const statusDisplay = salaryRunStatusDisplay(run.status)
                    const statusLabel = statusDisplay ? t(statusDisplay.labelKey) : run.status
                    return (
                      <tr
                        key={run.id}
                        className="group cursor-pointer transition-colors duration-150 hover:bg-secondary/35"
                        onClick={() => router.push(`/salary/runs/${run.id}`)}
                      >
                        {/* In a narrow list an extra run's period wraps after its comma
                            ("2026-12," / "körning 2"), never inside the month, so Status
                            keeps room for its chip. */}
                        <td className={cn(TD_CLASS, 'whitespace-nowrap tabular-nums @max-[30rem]:whitespace-normal')}>
                          <Link
                            href={`/salary/runs/${run.id}`}
                            className="hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span className="whitespace-nowrap">{formatRunPeriod(run)}</span>
                            {(run.run_number ?? 1) > 1
                              ? t('run_period_extra', { period: '', number: run.run_number ?? 1 })
                              : null}
                          </Link>
                        </td>
                        {/* overflow-hidden: see #2003, nothing in this cell
                            truncates so it must clip. The payout note wraps under
                            the chip in a narrow list instead of being clipped
                            ("Granskning utbetal" at 768 beside both menus). */}
                        <td className={cn(TD_CLASS, 'max-w-0 w-full overflow-hidden date-figures')}>
                          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {statusDisplay && statusDisplay.chip === null ? (
                              <span className="text-muted-foreground">{statusLabel}</span>
                            ) : (
                              <Badge variant={statusDisplay?.chip ?? 'secondary'} className="font-normal">
                                {statusLabel}
                              </Badge>
                            )}
                            {inFlight && (
                              // whitespace-normal: the cell's date-figures keeps its text on one line.
                              // The note may wrap before its date, never inside it: a word joiner after each
                              // hyphen keeps the font's own hyphen (a non-breaking hyphen draws thinner in Inter).
                              <span className="whitespace-normal text-xs text-muted-foreground tabular-nums">
                                {t('run_payout_note', { date: formatDate(run.payment_date).replaceAll('-', '-\u2060') })}
                              </span>
                            )}
                          </span>
                        </td>
                        <td className={cn(TD_CLASS, 'hidden whitespace-nowrap text-right tabular-nums @[30rem]:table-cell')}>
                          {employeeCount ?? ''}
                        </td>
                        <td className={cn(TD_CLASS, 'whitespace-nowrap text-right tabular-nums rr-mask')}>
                          {formatRowAmount(run.total_gross)}
                        </td>
                        <td className={cn(TD_CLASS, 'whitespace-nowrap text-right tabular-nums rr-mask')}>
                          {formatRowAmount(run.total_net)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {!showAllRuns && runs.length > RUNS_SHOWN && (
                <button
                  type="button"
                  onClick={() => setShowAllRuns(true)}
                  className="px-4 py-2 text-xs text-muted-foreground transition-colors duration-150 hover:text-foreground"
                >
                  {t('show_all_runs', { count: runs.length })}
                </button>
              )}
            </div>
          )}
          </div>
        </div>
      )}

      {/* Absence employees reported through their own login: renders only
          while something waits for a decision. The checklist links here. */}
      <div id="rapporterat" className="scroll-mt-16 space-y-8 empty:hidden">
        <AbsenceRequestsPanel canWrite={canWrite} onDecided={decided} />
        {/* Hours employees reported through their own login, likewise. */}
        <WorkedHoursReportsPanel canWrite={canWrite} onDecided={decided} />
        {/* Tillägg (restid, mattillägg) employees reported, likewise. */}
        <PayInputReportsPanel canWrite={canWrite} onDecided={decided} />
      </div>
    </div>
  )
}

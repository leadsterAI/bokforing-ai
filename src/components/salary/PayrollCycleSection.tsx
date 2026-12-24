'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { ClipboardDocumentCheckIcon } from '@/components/icons'
import { StatusGlyph } from '@/components/ui/status-glyph'
import { QUIET_LINK_CLASS, TAP_AREA_CLASS } from '@/components/ui/dry-table'
import { cn, formatDate, intlDateLocale } from '@/lib/utils'
import { WRAP_WHOLE_CLASS } from '@/components/ui/dry-table'
import { KeepDates } from '@/components/ui/keep-dates'
import type { CycleStep, CycleStepKey, PayrollCycle } from '@/lib/salary/payroll-cycle'

/**
 * The month's payroll as a checklist at the top of Löner (payroll plan,
 * phase 1): seven one-line steps, each with its state, who takes it and by
 * when, and a link for the step to take now. Read from GET /api/salary/cycle
 * (lib/salary/payroll-cycle.ts), the cycle the API and agents read too.
 * Renders nothing until it has a cycle, and nothing when it cannot read one:
 * the runs list below is the page's content either way.
 */
async function readCycle(): Promise<PayrollCycle | null> {
  try {
    const res = await fetch('/api/salary/cycle')
    if (!res.ok) return null
    const body = (await res.json()) as { data?: PayrollCycle }
    return body.data ?? null
  } catch {
    // The checklist is an aid above the runs list: without it the page works.
    return null
  }
}

function Glyph({ state }: { state: CycleStep['state'] }) {
  if (state === 'done') return <StatusGlyph tone="ok" />
  if (state === 'attention') return <StatusGlyph tone="warning" />
  if (state === 'current') return <StatusGlyph tone="info" />
  return <span aria-hidden="true" className="inline-block h-3.5 w-3.5 rounded-full border border-line-strong" />
}

export function PayrollCycleSection({
  initialCycle,
  refreshKey,
  onStartRun,
  canWrite,
}: {
  /**
   * bokföring.ai: the cycle as the Löner layout read it on the server, so the
   * checklist stands in the page's first picture (it used to come after the
   * run list and push it down). Read again behind it; a failed read behind
   * it leaves it standing. Undefined = not read: the checklist reads it.
   */
  initialCycle?: PayrollCycle
  /** Changes when the page's runs change, so the checklist reads again. */
  refreshKey: string
  /** Starts the month's run when it has none (the page's start button). */
  onStartRun: () => void
  canWrite: boolean
}) {
  const t = useTranslations('salary_cycle')
  const locale = useLocale()
  const [cycle, setCycle] = useState<PayrollCycle | null>(initialCycle ?? null)
  const behindSeed = useRef(initialCycle !== undefined)

  useEffect(() => {
    let cancelled = false
    void readCycle().then((next) => {
      if (cancelled) return
      // Until a read behind the seed has come back, a failed one leaves it standing.
      if (next) behindSeed.current = false
      if (next || !behindSeed.current) setCycle(next)
    })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  if (!cycle) return null

  const monthLabel = new Intl.DateTimeFormat(intlDateLocale(locale), { month: 'long', year: 'numeric' }).format(
    new Date(Date.UTC(cycle.period.period_year, cycle.period.period_month - 1, 15)),
  )
  const doneCount = cycle.steps.filter((s) => s.state === 'done').length
  const runHref = cycle.run ? `/salary/runs/${cycle.run.salary_run_id}` : null
  const reports =
    cycle.waiting.absence_requests + cycle.waiting.worked_hours_reports + cycle.waiting.pay_input_reports

  const sentence = (step: CycleStep): string => {
    const date = step.due_date ? formatDate(step.due_date) : ''
    switch (step.key) {
      case 'inputs':
        if (reports > 0) return t('inputs_waiting', { count: reports })
        if (step.state === 'done' && cycle.waiting.employees_with_login > 0) return t('inputs_done_employees', { count: cycle.waiting.employees_with_login })
        return t('inputs_done')
      case 'calculate':
        if (!cycle.run) return cycle.auto_run_date ? t('calculate_auto', { date: formatDate(cycle.auto_run_date) }) : t('calculate_no_run')
        if (step.state === 'done') return t('calculate_done')
        return cycle.run.calculation === 'stale' ? t('calculate_stale') : t('calculate_open')
      case 'approve':
        return step.state === 'done' ? t('approve_done') : t('approve_by', { date })
      case 'pay':
        return step.state === 'done' ? t('pay_done') : t('pay_on', { date })
      case 'payslips':
        return step.state === 'done' ? t('payslips_done') : t('payslips_open')
      case 'agi':
        return step.state === 'done' ? t('agi_done') : t('agi_by', { date })
      case 'book':
        return step.state === 'done' ? t('book_done') : t('book_open')
    }
  }

  // The link for the step to take now: the reports below, the run, or the
  // start of the month's run. Only the current step has one, in rows at
  // least 41 px tall, so it takes TAP_AREA_CLASS (40 px on a touch screen).
  const action = (key: CycleStepKey) => {
    if (key === 'inputs' && reports > 0) return <a href="#rapporterat" className={cn(QUIET_LINK_CLASS, TAP_AREA_CLASS)}>{t('action_reports')}</a>
    if (!runHref) {
      if (key !== 'inputs' && key !== 'calculate') return null
      return canWrite ? (
        <button type="button" onClick={onStartRun} className={cn(QUIET_LINK_CLASS, TAP_AREA_CLASS)}>
          {t('action_start')}
        </button>
      ) : null
    }
    return <Link href={runHref} className={cn(QUIET_LINK_CLASS, TAP_AREA_CLASS)}>{t('action_open_run')}</Link>
  }

  return (
    <section aria-label={t('heading', { month: monthLabel })}>
      <div className="mb-1 flex items-center gap-2 px-1">
        <ClipboardDocumentCheckIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
        <h3 className="font-sans text-xs font-medium text-muted-foreground">{t('heading', { month: monthLabel })}</h3>
        <span className="text-xs tabular-nums text-muted-foreground">
          {t('progress', { done: doneCount, total: cycle.steps.length, date: formatDate(cycle.payment_date) })}
        </span>
        <div className="h-px flex-1 bg-border/60" />
      </div>
      <ul className="px-1 stagger-enter">
        {cycle.steps.map((step) => {
          const now = step.key === cycle.next_step || step.state === 'attention'
          return (
            <li key={step.key} className="flex items-center gap-3 border-b-hairline py-2.5 text-[13px] leading-5 last:border-b-0">
              <Glyph state={step.state} />
              {/* Swedish hyphenation: "Arbetsgivar-deklaration", not "Arbetsgivardeklaratio" / "n". */}
              <span lang="sv" className={cn('min-w-0 flex-1', WRAP_WHOLE_CLASS, step.state === 'upcoming' && 'text-foreground/80', step.state === 'done' && 'text-muted-foreground')}>
                <span className={cn(step.state !== 'done' && 'text-strong font-medium')}>{t(`step_${step.key}`)}</span>
                <span className="text-muted-foreground"> · </span>
                {/* The step sentence as one block: beside the step name when it fits, under it whole when not,
                    as before, and wrapped inside itself only when longer than the line ("senast 2026-12-22, så att
                    lönen når fram på lönedagen" ran 6 px past a 390 px phone as one unbreakable line). Its dates
                    never split at a hyphen (KeepDates). */}
                <span className="inline-block proportional-nums">
                  <KeepDates text={sentence(step)} />
                </span>
              </span>
              <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{step.state !== 'done' ? t(`actor_${step.actor}`) : ''}</span>
              <span className="w-36 shrink-0 whitespace-nowrap text-right">{now && step.state !== 'done' ? action(step.key) : null}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

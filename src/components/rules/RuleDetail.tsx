'use client'

import { useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton, LateReveal } from '@/components/ui/skeleton'
import { LoadError, NotFoundState } from '@/components/ui/empty-state'
import { TH_CLASS, TD_CLASS } from '@/components/ui/dry-table'
import { WRAP_WHOLE_CLASS } from '@/components/ui/dry-table-classes'
import { KeepCodes } from '@/components/ui/keep-dates'
import { useToast } from '@/components/ui/use-toast'
import { cn, formatDate, formatRowAmount } from '@/lib/utils'
import { getErrorMessage } from '@/lib/errors/get-error-message'
import {
  hitsUntilAuto,
  ruleOrigin,
  ruleStep,
  ruleThen,
  ruleWhen,
  RULE_LADDER,
  type RuleMode,
  type RuleRow,
} from '@/lib/rules/model'
import type { RuleMatch } from '@/lib/rules/service'
import type { RuleTrackRecord } from '@/lib/rules/track-record'
import { useCanWrite } from '@/lib/hooks/use-can-write'
import { rememberedReverseChargeKind } from '@/lib/bookkeeping/learned-reverse-charge-box'
import { DIRECT_BOOKING_ON, type DirectBookingSettings } from '@/lib/transactions/direct-booking'
import { useViewerLock } from '@/components/ui/viewer-lock'
import { alwaysReviewToastKey, ModeChip, OneClickControl, saveAlwaysReview } from './RulesList'
import { PauseRuleDialog } from './PauseRuleDialog'
import { RuleTestRunDifferences, RuleTestRunValue, useRuleTestRun } from './RuleTestRun'
import { accountLabel, counterpartyTitle, ruleTitle, vatLabelKey } from './rule-text'

interface Payload {
  rule: RuleRow
  matches: RuleMatch[]
  direct_booking?: DirectBookingSettings
  /** Null when it could not be read; absent from an older server. */
  track_record?: RuleTrackRecord | null
}

async function fetchRule(url: string): Promise<Payload> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  const json = (await res.json()) as { data: Payload }
  return json.data
}

function Pill({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md border border-border px-2.5 py-0.5 text-xs">{children}</span>
}

/**
 * One rule (UI v2 PR 5): Om / Gör as pills, the sentence Accounted reads
 * the rule as, a test run over the last 12 months on request, this year's
 * matches, and the side with origin, trust and links. One primary action:
 * pause, which asks why, or resume; a paused rule says why above the ladder.
 * The auto step is shown on the ladder and explained; it becomes reachable
 * with the autopilot tier.
 */
export default function RuleDetail({ id }: { id: string }) {
  const t = useTranslations('rules')
  const tNav = useTranslations('nav')
  const tCommon = useTranslations('common')
  const { toast } = useToast()
  const { data, isLoading, error, mutate } = useSWR<Payload>(`/api/rules/${id}`, fetchRule)
  const [busy, setBusy] = useState(false)
  const [pausing, setPausing] = useState(false)
  const { canWrite } = useCanWrite()
  const { lockedTitle } = useViewerLock()
  const testRun = useRuleTestRun(id)

  async function setMode(mode: RuleMode) {
    setBusy(true)
    try {
      const res = await fetch(`/api/rules/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok || body.error) {
        toast({ title: t('toast_failed'), description: getErrorMessage(body, { statusCode: res.status }), variant: 'destructive' })
        return
      }
      toast({ title: mode === 'paused' ? t('toast_paused') : t('toast_resumed') })
      await mutate()
    } finally {
      setBusy(false)
    }
  }

  async function setAlwaysReview(rule: RuleRow, alwaysReview: boolean) {
    setBusy(true)
    try {
      const saved = await saveAlwaysReview(id, alwaysReview)
      if (!saved.ok) {
        toast({ title: t('toast_failed'), description: getErrorMessage(saved.body, { statusCode: saved.status }), variant: 'destructive' })
        return
      }
      toast({ title: t(alwaysReviewToastKey(rule, alwaysReview)) })
      await mutate()
    } finally {
      setBusy(false)
    }
  }

  if (isLoading) {
    return (
      <LateReveal className="space-y-3" aria-label={t('loading')}>
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </LateReveal>
    )
  }
  // fetchRule throws "<url> <status>": a 404 is a rule that does not exist,
  // anything else a load that failed and can be tried again.
  const notFound = error instanceof Error && / 404$/.test(error.message)
  if (error || !data) {
    // The header and the way back stay on both states.
    return (
      <>
        <PageHeader title={tNav('v2_rules')} />
        {error && !notFound ? (
          <LoadError title={t('detail_load_failed')} onRetry={() => void mutate()} />
        ) : (
          <NotFoundState title={t('not_found')} backHref="/rules" backLabel={tCommon('back_to_list')} />
        )}
      </>
    )
  }

  const { rule, matches } = data
  const step = ruleStep(rule.mode)
  const remaining = hitsUntilAuto(rule)
  const when = ruleWhen(rule)
  const then = ruleThen(rule)
  const dir = when.find((w) => w.kind === 'direction')?.value
  const vatKey = rule.vat_treatment ? vatLabelKey(rule.vat_treatment) : null
  const vatText = vatKey ? t(vatKey) : rule.vat_treatment ?? ''

  // A rule that repeats a reverse-charge box never books on its own.
  const repeatsBox = rememberedReverseChargeKind(rule) !== null
  const booksOnItsOwn = rule.mode === 'auto' && !repeatsBox

  const read = t('read_sentence', {
    counterparty: counterpartyTitle(rule.counterparty_name),
    direction: t(`direction_${dir ?? 'unknown'}`),
    account: accountLabel(then[0].value),
    vat: vatText ? t('read_vat', { vat: vatText }) : '',
    outcome: booksOnItsOwn ? t('read_outcome_auto') : t('read_outcome_propose'),
  })

  // The ladder's texts wrap in a narrow column; a date stays whole there
  // (a break after its hyphens read as "2026-" / "12-15").
  const wholeDate = (date: string) => <span className="whitespace-nowrap">{date}</span>
  const pausedLine = (() => {
    const date = rule.paused_at ? formatDate(rule.paused_at) : ''
    if (!date) return t('step_paused', { date: '' }).trim()
    const [before, after = ''] = t('step_paused', { date: '\u0000' }).split('\u0000')
    return (
      <>
        {before}
        {wholeDate(date)}
        {after}
      </>
    )
  })()
  const stepText: React.ReactNode[] = [
    <>
      {t(`origin_${ruleOrigin(rule.source)}`)}
      {rule.created_at ? <> · {wholeDate(formatDate(rule.created_at))}</> : null}
    </>,
    rule.mode === 'paused'
      ? pausedLine
      : t('step_propose', { hits: rule.occurrence_count, corrections: rule.corrections }),
    repeatsBox ? t('one_click_always_review').toLowerCase() : booksOnItsOwn ? t('step_auto_on') : t('step_auto_soon'),
  ]

  return (
    <>
      <PageHeader
        title={<span data-ph-mask>{ruleTitle(rule)}</span>}
        parent={{ label: tNav('v2_rules'), href: '/rules' }}
        action={
          rule.mode === 'paused' ? (
            <Button size="toolbar" disabled={!canWrite || busy} title={lockedTitle} onClick={() => void setMode('propose')}>
              {t('resume')}
            </Button>
          ) : (
            <Button size="toolbar" variant="outline" disabled={!canWrite || busy} title={lockedTitle} onClick={() => setPausing(true)}>
              {t('pause')}
            </Button>
          )
        }
      />
      <PauseRuleDialog
        open={pausing}
        onOpenChange={setPausing}
        rule={rule}
        onPaused={async () => {
          toast({ title: t('toast_paused') })
          await mutate()
        }}
      />

      <div className="mb-5 flex overflow-hidden">
        {RULE_LADDER.map((m, i) => (
          <div
            key={m}
            className={cn(
              // Top-aligned: where a step's text wraps, the three names still share one line.
              'flex min-w-0 flex-1 flex-col justify-start gap-0.5 border-r-hairline px-3 py-2 last:border-r-0',
              i === step && 'bg-secondary shadow-[inset_0_-2px_0_hsl(var(--foreground))]',
              i === step && rule.mode === 'paused' && 'shadow-[inset_0_-2px_0_hsl(var(--destructive))]',
            )}
          >
            <span
              className={cn(
                'text-xs font-semibold [overflow-wrap:anywhere]',
                i < step ? 'text-success' : i === step ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {t(`mode_${m}`)}
              {i === step && rule.mode === 'paused' ? ` · ${t('mode_paused').toLowerCase()}` : ''}
            </span>
            <span className={cn('text-xs [overflow-wrap:anywhere]', i > step ? 'text-muted-foreground' : 'text-foreground/80')}>
              {stepText[i]}
            </span>
          </div>
        ))}
      </div>

      {/* Side by side by the page's own width, not the window's: beside both
          menus a 985 px window leaves ~570 px, where the aside's 300 px ran
          the matches table under it. */}
      <div className="@container">
      <div className="grid gap-6 @[46rem]:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="rounded-lg px-4 py-3 text-[13px] bg-control shadow-raised">
            <div className="flex flex-wrap items-center gap-2 py-1">
              <span className="w-10 text-muted-foreground">{t('om')}</span>
              {when.map((w) => (
                <Pill key={w.kind + w.value}>
                  {w.kind === 'counterparty' ? t('when_counterparty', { name: counterpartyTitle(w.value) }) : t(`when_direction_${w.value}`)}
                </Pill>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 py-1">
              <span className="w-10 text-muted-foreground">{t('gor')}</span>
              {then.map((x) => (
                <Pill key={x.kind + x.value}>
                  {x.kind === 'account'
                    ? t('then_account', { account: accountLabel(x.value) })
                    : x.kind === 'vat'
                      ? t('then_vat', { vat: vatText })
                      : t('then_settlement', { account: accountLabel(x.value) })}
                </Pill>
              ))}
            </div>
          </div>

          <p className="my-4 max-w-[64ch] text-[13px] leading-relaxed text-foreground/85">
            <span className="text-muted-foreground">{t('read_lead')}</span> {read}
          </p>

          <h2 className="mb-2 mt-6 text-xs font-medium text-muted-foreground">
            {t('matches_title')}
          </h2>
          {/* bokföring.ai: in a list narrower than 34rem (a phone, or 768 px beside
              both menus) the date stands under the bank's text, so the text keeps
              the room the Datum column took. From 34rem the columns are as before. */}
          <div className="@container">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                <th className={cn(TH_CLASS, '!pl-0 hidden @[34rem]:table-cell')}>{t('th_date')}</th>
                <th className={cn(TH_CLASS, 'w-full @max-[34rem]:!pl-0')}>{t('th_text')}</th>
                <th className={cn(TH_CLASS, 'text-right')}>{t('th_amount')}</th>
                <th className={cn(TH_CLASS, '!pr-0')}>{t('th_entry')}</th>
              </tr>
            </thead>
            <tbody>
              {matches.length === 0 ? (
                <tr>
                  <td colSpan={4} className={cn(TD_CLASS, '!pl-0 text-muted-foreground')}>
                    {t('matches_empty')}
                  </td>
                </tr>
              ) : (
                matches.map((m) => (
                  <tr key={m.id}>
                    <td className={cn(TD_CLASS, '!pl-0 hidden @[34rem]:table-cell whitespace-nowrap date-figures text-muted-foreground')}>{formatDate(m.date)}</td>
                    <td className={cn(TD_CLASS, 'max-w-0 @max-[34rem]:!pl-0')} data-ph-mask>
                      {/* bokföring.ai: the bank's text reads in full, never cut with "…": our rule.
                          A long word is hyphenated, not broken anywhere ("FASTIGHETSAKTIEBOL / AGET" at
                          390 px), and a code such as a bankgiro (5566-7786) never splits at its dash. In
                          the wide column a whole word moves to the next line instead (no hyphen needed). */}
                      <span lang="sv" className={cn('whitespace-normal', WRAP_WHOLE_CLASS, '@[34rem]:hyphens-manual')}>
                        <KeepCodes text={m.description} />
                      </span>
                      <span className="block whitespace-nowrap date-figures text-muted-foreground @[34rem]:hidden">{formatDate(m.date)}</span>
                    </td>
                    <td className={cn(TD_CLASS, 'whitespace-nowrap text-right tabular-nums', m.amount > 0 && 'text-success')}>
                      {formatRowAmount(m.amount, m.currency)}
                    </td>
                    <td className={cn(TD_CLASS, '!pr-0 whitespace-nowrap')}>
                      {m.journal_entry_id ? (
                        <Link href={`/bookkeeping/${m.journal_entry_id}`} className="underline underline-offset-[3px]">
                          {t('open_entry')}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>

          <RuleTestRunDifferences state={testRun.state} />
        </div>

        <aside className="text-[13px]">
          <Section title={t('sect_origin')}>
            <Kv k={t('created_from')} v={t(`origin_${ruleOrigin(rule.source)}`)} />
            <Kv k={t('since')} v={formatDate(rule.created_at)} />
            <Kv k={t('edited')} v={rule.updated_at !== rule.created_at ? formatDate(rule.updated_at) : t('never')} />
            {data.track_record?.version != null && (
              <Kv k={t('version_label')} v={<span className="tabular-nums">{data.track_record.version}</span>} />
            )}
          </Section>
          <Section title={t('sect_trust')}>
            <Kv k={t('mode_label')} v={<ModeChip mode={rule.mode} />} />
            {rule.mode === 'paused' && rule.paused_reason && (
              <Kv k={t('paused_why_label')} v={<span data-ph-mask>{rule.paused_reason}</span>} />
            )}
            <Kv k={t('hits_label')} v={t('hits_line', { hits: rule.occurrence_count, corrections: rule.corrections })} />
            {data.track_record && <Kv k={t('track_label')} v={<TrackRecordValue record={data.track_record} />} />}
            <Kv k={t('dry_run_label')} v={<RuleTestRunValue state={testRun.state} run={testRun.run} />} />
            <Kv
              k={t('th_one_click')}
              v={
                <OneClickControl
                  rule={rule}
                  directBooking={data.direct_booking ?? DIRECT_BOOKING_ON}
                  disabled={!canWrite || busy}
                  onChange={(alwaysReview) => void setAlwaysReview(rule, alwaysReview)}
                />
              }
            />
            <Kv
              k={t('next_label')}
              v={
                rule.mode === 'paused'
                  ? t('next_paused')
                  : rule.vat_treatment === 'unknown'
                    ? t('next_vat_unknown')
                    : repeatsBox
                      ? t('next_box')
                      : rule.mode === 'auto'
                        ? t('next_auto_on')
                        : remaining > 0
                          ? t('next_auto', { count: remaining })
                          : t('next_ready')
              }
            />
          </Section>
          <Section title={t('sect_linked')}>
            <Kv k={t('linked_transactions')} v={<Link href="/transactions" className="underline underline-offset-[3px]">{t('open_transactions')}</Link>} />
            <Kv k={t('linked_counterparty')} v={<Link href="/parties" className="underline underline-offset-[3px]">{counterpartyTitle(rule.counterparty_name)}</Link>} />
            <Kv k={t('linked_agents')} v={<span className="text-muted-foreground">{t('agents_same_rule')}</span>} />
          </Section>
        </aside>
      </div>
      </div>
    </>
  )
}

/**
 * How often the rule's suggestion was booked as proposed (lib/rules/track-record),
 * and the same since its current version when it has been changed.
 */
function TrackRecordValue({ record }: { record: RuleTrackRecord }) {
  const t = useTranslations('rules')
  const overall =
    record.decided === 0
      ? t('track_none')
      : t(record.capped ? 'track_capped' : 'track_line', { right: record.as_proposed, count: record.decided })
  const current =
    record.version != null && record.version > 1 && record.current
      ? record.current.decided === 0
        ? t('track_current_none', { version: record.version })
        : t('track_current', { version: record.version, right: record.current.as_proposed, count: record.current.decided })
      : null
  return (
    <>
      <span className="tabular-nums">{overall}</span>
      {current && <span className="block tabular-nums text-muted-foreground">{current}</span>}
    </>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h2 className="mb-2 text-xs font-medium text-muted-foreground">{title}</h2>
      <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1.5">{children}</dl>
    </div>
  )
}

function Kv({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="min-w-0">{v}</dd>
    </>
  )
}

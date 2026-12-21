'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { PercentBadgeIcon } from '@/components/icons'
import { CreateLateInterestInvoicesDialog } from '@/components/invoices/CreateLateInterestInvoicesDialog'
import { Button } from '@/components/ui/button'
import { EmptyState, LoadError } from '@/components/ui/empty-state'
import { HelpPopover } from '@/components/ui/help-popover'
import { PageHeader } from '@/components/ui/page-header'
import { LateReveal, Skeleton } from '@/components/ui/skeleton'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { TD_CLASS, TH_CLASS } from '@/components/ui/dry-table'
import { useCanWrite } from '@/lib/hooks/use-can-write'
import { isLateInterestChargeable } from '@/lib/invoices/late-interest-chargeable'
import type { LatePaymentInterestReport } from '@/lib/invoices/late-payment-interest-report'
import { cn, formatCurrency, formatDate, formatRowAmount } from '@/lib/utils'

const SECTION_HEADING_CLASS = 'text-xs font-medium text-muted-foreground'
const NUM_TH = cn(TH_CLASS, 'text-right')
const NUM_TD = cn(TD_CLASS, 'text-right tabular-nums')
// Columns shown by the table's own width (its wrapper is the @container).
const AT_44 = 'hidden @[44rem]:table-cell'
const AT_30 = 'hidden @[30rem]:table-cell'
// What a folded column says under the customer's name instead: pairs side by side, each wrapping whole.
const FOLD_LINE_44 = 'mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground @[44rem]:hidden'
const FOLD_LINE_30 = 'mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground @[30rem]:hidden'

/** One folded column under the name: its heading, then its value, kept on one line. */
function Pair({ label, value }: { label: string; value: string }) {
  return (
    <span className="whitespace-nowrap">
      {label} <span className="tabular-nums text-foreground/80">{value}</span>
    </span>
  )
}

/**
 * Dröjsmålsränta (accounted#38): the interest each customer invoice paid
 * late has earned, and what each overdue unpaid invoice has accrued. Skapa
 * räntefaktura makes one unnumbered draft per customer for the invoices paid
 * in full and not yet charged (lib/invoices/late-interest-invoices.ts);
 * nothing is sent or booked from here. Only payments booked in Accounted
 * count (see late-payment-interest-report.ts). Linked from the invoice
 * list's top bar.
 */
export default function LatePaymentInterestPage() {
  const t = useTranslations('latePaymentInterest')
  const tNav = useTranslations('nav')
  const locale = useLocale() === 'en' ? 'en' : 'sv'
  const { canWrite } = useCanWrite()
  const [report, setReport] = useState<LatePaymentInterestReport | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)

  const load = useCallback(async () => {
    setLoadFailed(false)
    try {
      const res = await fetch('/api/invoices/late-payment-interest', { cache: 'no-store' })
      const json = (await res.json().catch(() => null)) as { data?: LatePaymentInterestReport } | null
      if (res.ok && json?.data) setReport(json.data)
      else setLoadFailed(true)
    } catch {
      setLoadFailed(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const percent = (rate: number) =>
    `${(rate * 100).toLocaleString(locale === 'en' ? 'en-GB' : 'sv-SE', { maximumFractionDigits: 2 })}${locale === 'en' ? '%' : '\u00a0%'}`

  const empty = report && report.paid_late.length === 0 && report.overdue_open.length === 0
  const chargeable = useMemo(() => (report ? report.paid_late.filter(isLateInterestChargeable) : []), [report])

  return (
    <div className="space-y-8">
      <PageHeader parent={{ label: tNav('v3_invoices'), href: '/invoices' }} title={t('title')} help={<HelpPopover>{t('help')}</HelpPopover>} />

      {loadFailed && <LoadError title={t('load_failed')} onRetry={() => void load()} />}

      {!report && !loadFailed && (
        <div>
          <LateReveal>
            <Skeleton className="mb-6 h-3 w-72" />
            <Skeleton className="mb-3 h-3 w-40" />
          </LateReveal>
          <TableSkeleton
            rows={4}
            columns={[
              { bar: 'w-12' },
              { bar: 'w-40', cell: 'w-full' },
              { bar: 'w-20' },
              { bar: 'w-20' },
              { bar: 'w-10', right: true },
              { bar: 'w-20', right: true },
              { bar: 'w-16', right: true },
            ]}
          />
        </div>
      )}

      {report && (
        <p className="text-xs text-muted-foreground">
          {t.rich(report.rate_is_override ? 'rate_line_override' : 'rate_line', {
            rate: percent(report.rate),
            date: formatDate(report.as_of),
            // A date never splits at its hyphens ("2026-" / "12-17").
            nw: (chunks) => <span className="whitespace-nowrap">{chunks}</span>,
          })}
          {report.consumer_rate_ceiling !== null &&
            ` ${t('rate_line_consumer_ceiling', { rate: percent(report.consumer_rate_ceiling) })}`}
        </p>
      )}

      {empty && <EmptyState icon={PercentBadgeIcon} title={t('empty_title')} description={t('empty_description')} />}

      {report && !empty && (
        <>
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <h2 className={SECTION_HEADING_CLASS}>{t('paid_late_heading')}</h2>
              {chargeable.length > 0 && (
                <Button variant="outline" onClick={() => setCreateOpen(true)} disabled={!canWrite}>
                  {t('create_button')}
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{t('paid_late_scope')}</p>
            {report.paid_late.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">{t('paid_late_empty')}</p>
            ) : (
              // By the table's own width (beside both menus at 985 it has ~36rem):
              // below 44rem the two dates go under the customer, below 30rem the
              // days, the amount and the interest invoice go there too.
              <div className="-mx-2 overflow-x-auto @container">
                <table className="stagger-enter w-full border-collapse text-[13px]">
                  <thead>
                    <tr>
                      <th className={TH_CLASS}>{t('col_invoice')}</th>
                      <th className={TH_CLASS}>{t('col_customer')}</th>
                      <th className={cn(TH_CLASS, AT_44)}>{t('col_due')}</th>
                      <th className={cn(TH_CLASS, AT_44)}>{t('col_paid')}</th>
                      <th className={cn(NUM_TH, AT_30)}>{t('col_days_late')}</th>
                      <th className={cn(NUM_TH, AT_30)}>{t('col_paid_late_amount')}</th>
                      <th className={NUM_TH}>{t('col_interest')}</th>
                      <th className={cn(TH_CLASS, AT_30)}>{t('col_interest_invoice')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.paid_late.map((row) => {
                      const interestInvoice = row.interest_invoice ? (
                        <Link href={`/invoices/${row.interest_invoice.id}`} className="underline-offset-[3px] hover:underline">
                          {row.interest_invoice.invoice_number}
                        </Link>
                      ) : !row.fully_paid ? (
                        <span className="text-muted-foreground">{t('interest_invoice_not_fully_paid')}</span>
                      ) : null
                      return (
                        <tr key={row.invoice_id} className="hover:bg-secondary/35">
                          <td className={cn(TD_CLASS, 'tabular-nums')}>
                            <Link href={`/invoices/${row.invoice_id}`} className="underline-offset-[3px] hover:underline">
                              {row.invoice_number}
                            </Link>
                          </td>
                          <td className={cn(TD_CLASS, '[overflow-wrap:break-word]')}>
                            <span data-ph-mask>{row.customer_name ?? ''}</span>
                            <span className={FOLD_LINE_44}>
                              <Pair label={t('col_due')} value={formatDate(row.due_date)} />
                              <Pair label={t('col_paid')} value={formatDate(row.last_payment_date)} />
                            </span>
                            <span className={FOLD_LINE_30}>
                              <Pair label={t('col_days_late')} value={String(row.days_late)} />
                              <Pair label={t('col_paid_late_amount')} value={formatRowAmount(row.paid_late_amount, row.currency)} />
                              {interestInvoice && (
                                <span className="whitespace-nowrap">
                                  {row.interest_invoice ? <>{t('col_interest_invoice')} </> : null}
                                  <span className="tabular-nums text-foreground/80">{interestInvoice}</span>
                                </span>
                              )}
                            </span>
                          </td>
                          <td className={cn(TD_CLASS, 'date-figures', AT_44)}>{formatDate(row.due_date)}</td>
                          <td className={cn(TD_CLASS, 'date-figures', AT_44)}>{formatDate(row.last_payment_date)}</td>
                          <td className={cn(NUM_TD, AT_30)}>{row.days_late}</td>
                          <td className={cn(NUM_TD, AT_30)}>{formatRowAmount(row.paid_late_amount, row.currency)}</td>
                          <td className={NUM_TD}>{formatRowAmount(row.interest, row.currency)}</td>
                          <td className={cn(TD_CLASS, 'tabular-nums', AT_30)}>{interestInvoice}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    {report.totals
                      .filter((total) => total.paid_late_interest > 0)
                      .map((total) => (
                        <tr key={total.currency}>
                          <td colSpan={2} className={cn(TD_CLASS, 'border-b-0 font-medium')}>
                            {t('total')}
                          </td>
                          <td className={cn(TD_CLASS, 'border-b-0', AT_44)} />
                          <td className={cn(TD_CLASS, 'border-b-0', AT_44)} />
                          <td className={cn(TD_CLASS, 'border-b-0', AT_30)} />
                          <td className={cn(TD_CLASS, 'border-b-0', AT_30)} />
                          <td className={cn(NUM_TD, 'border-b-0 font-medium')}>
                            {formatCurrency(total.paid_late_interest, total.currency)}
                          </td>
                          <td className={cn(TD_CLASS, 'border-b-0', AT_30)} />
                        </tr>
                      ))}
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className={SECTION_HEADING_CLASS}>{t('overdue_heading')}</h2>
            {report.overdue_open.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">{t('overdue_empty')}</p>
            ) : (
              <div className="-mx-2 overflow-x-auto @container">
                <table className="stagger-enter w-full border-collapse text-[13px]">
                  <thead>
                    <tr>
                      <th className={TH_CLASS}>{t('col_invoice')}</th>
                      <th className={TH_CLASS}>{t('col_customer')}</th>
                      <th className={cn(TH_CLASS, AT_44)}>{t('col_due')}</th>
                      <th className={cn(NUM_TH, AT_30)}>{t('col_days_overdue')}</th>
                      <th className={cn(NUM_TH, AT_30)}>{t('col_remaining')}</th>
                      <th className={NUM_TH}>{t('col_accrued')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.overdue_open.map((row) => (
                      <tr key={row.invoice_id} className="hover:bg-secondary/35">
                        <td className={cn(TD_CLASS, 'tabular-nums')}>
                          <Link href={`/invoices/${row.invoice_id}`} className="underline-offset-[3px] hover:underline">
                            {row.invoice_number}
                          </Link>
                        </td>
                        <td className={cn(TD_CLASS, '[overflow-wrap:break-word]')}>
                          <span data-ph-mask>{row.customer_name ?? ''}</span>
                          <span className={FOLD_LINE_44}>
                            <Pair label={t('col_due')} value={formatDate(row.due_date)} />
                          </span>
                          <span className={FOLD_LINE_30}>
                            <Pair label={t('col_days_overdue')} value={String(row.days_overdue)} />
                            <Pair label={t('col_remaining')} value={formatRowAmount(row.remaining_amount, row.currency)} />
                          </span>
                        </td>
                        <td className={cn(TD_CLASS, 'date-figures', AT_44)}>{formatDate(row.due_date)}</td>
                        <td className={cn(NUM_TD, AT_30)}>{row.days_overdue}</td>
                        <td className={cn(NUM_TD, AT_30)}>{formatRowAmount(row.remaining_amount, row.currency)}</td>
                        <td className={NUM_TD}>{formatRowAmount(row.interest, row.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    {report.totals
                      .filter((total) => total.overdue_interest > 0)
                      .map((total) => (
                        <tr key={total.currency}>
                          <td colSpan={2} className={cn(TD_CLASS, 'border-b-0 font-medium')}>
                            {t('total')}
                          </td>
                          <td className={cn(TD_CLASS, 'border-b-0', AT_44)} />
                          <td className={cn(TD_CLASS, 'border-b-0', AT_30)} />
                          <td className={cn(TD_CLASS, 'border-b-0', AT_30)} />
                          <td className={cn(NUM_TD, 'border-b-0 font-medium')}>
                            {formatCurrency(total.overdue_interest, total.currency)}
                          </td>
                        </tr>
                      ))}
                  </tfoot>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <CreateLateInterestInvoicesDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        rows={chargeable}
        onCreated={() => void load()}
      />
    </div>
  )
}

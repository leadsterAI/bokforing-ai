'use client'

import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { ChevronDownIcon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { StepBar } from '@/components/ui/step-bar'
import { Badge } from '@/components/ui/badge'
import { Skeleton, LateReveal } from '@/components/ui/skeleton'
import { LoadError } from '@/components/ui/empty-state'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn, formatCurrency, formatRowAmount } from '@/lib/utils'
import { QUIET_LINK_CLASS, TAP_AREA_CLASS } from '@/components/ui/dry-table'
import { VoucherLinesTable } from '@/components/bookkeeping/VoucherLinesTable'
import { voucherLineViews } from '@/lib/bookkeeping/voucher-line-view'
import type { RevaluationItem, YearEndPreview } from '@/types'

/** An exchange rate as the bank writes it in Swedish: four decimals, decimal comma ("11,2345"). */
const FX_RATE = new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 4, maximumFractionDigits: 4 })
const formatFxRate = (rate: number) => FX_RATE.format(rate)

/** A revaluation row's kind, named by year_end_wizard.preview_item_<type>. */
const REVALUATION_ITEM_KEY: Record<RevaluationItem['type'], string> = {
  receivable: 'preview_item_receivable',
  payable: 'preview_item_payable',
  cash_account: 'preview_item_cash_account',
}

interface PreviewStepProps {
  preview: YearEndPreview | null
  isLoading: boolean
  error: string | null
  /** Asks for the preview again after a failed load. */
  onRetry: () => void
  /** The year's årsredovisning, a draft while the year is open; null for a form that prepares none. */
  draftReportHref: string | null
  onBack: () => void
  onContinue: () => void
}

export function PreviewStep({
  preview,
  isLoading,
  error,
  onRetry,
  draftReportHref,
  onBack,
  onContinue,
}: PreviewStepProps) {
  // The step's own words follow the reader's language; the bokslutsverifikat
  // below keeps its Swedish heads, as the verifikat page does (the document).
  const t = useTranslations('year_end_wizard')
  const tCommon = useTranslations('common')
  if (isLoading) {
    return (
      <LateReveal className="space-y-3">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-32 w-full" />
      </LateReveal>
    )
  }

  if (error) {
    return <LoadError title={error} onRetry={onRetry} />
  }

  if (!preview) return null

  const isProfit = preview.netResult > 0
  const isLoss = preview.netResult < 0

  return (
    <div className="space-y-6">
      <div className="px-1">
        <p className="font-sans text-xs font-medium text-muted-foreground">{t('preview_result')}</p>
        <div className="mt-1 flex items-baseline justify-between gap-4">
          <p
            className={`font-display text-2xl tabular-nums tracking-tight ${isLoss ? 'text-destructive' : ''}`}
          >
            {formatCurrency(preview.netResult)}
          </p>
          {isProfit && <span className="text-xs text-muted-foreground">{t('preview_profit')}</span>}
          {isLoss && <Badge variant="destructive" className="font-normal">{t('preview_loss')}</Badge>}
        </div>
        {/* bokföring.ai: where the result goes, in plain words; the account stands in the booking behind Visa bokföringen. */}
        <p className="mt-1 text-xs text-muted-foreground">
          {t('preview_moves_to_equity', { kind: isLoss ? 'loss' : 'profit' })}
        </p>
      </div>

      {preview.bolagsskattMissing && (
        <p className="px-1 text-xs leading-5 text-attn">
          {t('preview_bolagsskatt_missing')}{' '}
          <button type="button" onClick={onBack} className="underline underline-offset-[3px] hover:opacity-80">
            {t('preview_to_dispositions')}
          </button>
        </p>
      )}

      {preview.currencyRevaluation && preview.currencyRevaluation.items.length > 0 && (
        <section>
          <div className="mb-1 flex items-center gap-2 px-1">
            <h3 className="font-sans text-xs font-medium text-muted-foreground">{t('preview_revaluation_title')}</h3>
            <div className="h-px flex-1 bg-border/60" />
          </div>
          <p className="px-1 text-xs leading-5 text-muted-foreground">{t('preview_revaluation_hint')}</p>
          <div className="px-1 pt-4">
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground text-xs">{t('preview_fx_gain')}</p>
                <p className="font-display text-xl tabular-nums">
                  {formatCurrency(preview.currencyRevaluation.totalGain)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">{t('preview_fx_loss')}</p>
                <p className="font-display text-xl tabular-nums">
                  {formatCurrency(preview.currencyRevaluation.totalLoss)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">{t('preview_fx_net')}</p>
                <p className="font-display text-xl tabular-nums">
                  {formatCurrency(preview.currencyRevaluation.netEffect)}
                </p>
              </div>
            </div>
          </div>
          {/* Capped height: a company with hundreds of open FX invoices must
              not push the wizard's own actions off the screen. */}
          <div className="max-h-80 overflow-y-auto px-1 pt-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('preview_col_reference')}</TableHead>
                  <TableHead>{t('preview_col_type')}</TableHead>
                  <TableHead className="text-right">{t('preview_col_amount')}</TableHead>
                  <TableHead className="text-right">{t('preview_col_rate')}</TableHead>
                  <TableHead className="text-right">{t('preview_col_difference')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.currencyRevaluation.items.map((item) => (
                  <TableRow key={`${item.type}-${item.source_id}`}>
                    <TableCell className="text-sm">{item.reference || '-'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {t(REVALUATION_ITEM_KEY[item.type])}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatRowAmount(item.amount_in_currency, item.currency)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm text-muted-foreground">
                      {formatFxRate(item.original_rate)} → {formatFxRate(item.closing_rate)}
                    </TableCell>
                    <TableCell
                      className={`text-right tabular-nums ${item.difference_sek < 0 ? 'text-destructive' : ''}`}
                    >
                      {formatRowAmount(item.difference_sek)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      <ClosingVoucher title={t('preview_closing_title')} hint={t('preview_closing_hint', { account: preview.closingAccount })}>
        {/* The bokslutsverifikat itself: Swedish heads in both locales, as on the verifikat page. */}
        <VoucherLinesTable
          lines={voucherLineViews(preview.closingLines)}
          withCurrency
          swedish
        />
      </ClosingVoucher>

      <StepBar
        note={
          draftReportHref
            ? t('preview_open_note')
            : undefined
        }
      >
        <Button variant="ghost" onClick={onBack}>
          {tCommon('back')}
        </Button>
        {draftReportHref && (
          <Button variant="outline" asChild>
            <Link href={draftReportHref}>{t('preview_draft_report')}</Link>
          </Button>
        )}
        <Button onClick={onContinue}>
          {t('preview_next')}
        </Button>
      </StepBar>
    </div>
  )
}

/** The fold's last state on this device: whoever opened the booking finds it open after a reload. */
const CLOSING_FOLD_KEY = 'bf.bokslut_closing_voucher_open'

/**
 * bokföring.ai: the closing voucher (8999 against the result account, its
 * name and what it does) one press away, for the bookkeeper who wants it;
 * the owner reads the result and where it goes above. The booking itself is
 * unchanged.
 */
function ClosingVoucher({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  const t = useTranslations('year_end_wizard')
  const [open, setOpen] = useState(false)
  useEffect(() => {
    try {
      setOpen(window.localStorage.getItem(CLOSING_FOLD_KEY) === '1')
    } catch {
      // Storage blocked: the booking starts folded, one press away.
    }
  }, [])
  const toggle = () =>
    setOpen((was) => {
      try {
        window.localStorage.setItem(CLOSING_FOLD_KEY, was ? '0' : '1')
      } catch {
        // Storage blocked: only the next reload starts folded again.
      }
      return !was
    })
  return (
    <section className="px-1">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="bokslut-closing-voucher"
        onClick={toggle}
        className={cn(QUIET_LINK_CLASS, TAP_AREA_CLASS, 'inline-flex items-center gap-1 text-xs')}
      >
        {t(open ? 'preview_hide_booking' : 'preview_show_booking')}
        <ChevronDownIcon className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>
      <div id="bokslut-closing-voucher" hidden={!open} className="pt-3">
        <h3 className="font-sans text-xs font-medium text-muted-foreground">{title}</h3>
        <p className="pb-2 pt-1 text-xs leading-5 text-muted-foreground">{hint}</p>
        {children}
      </div>
    </section>
  )
}

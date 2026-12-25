'use client'

import { useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { VoucherLinesTable } from '@/components/bookkeeping/VoucherLinesTable'
import { voucherLineViews } from '@/lib/bookkeeping/voucher-line-view'
import { CheckCircleIcon, PaperClipIcon } from '@/components/icons'
import { formatDate } from '@/lib/utils'
import { fiscalYearShortName } from '@/lib/bookkeeping/suggest-fiscal-period'

interface ReviewLine {
  account_number: string
  debit_amount: string
  credit_amount: string
  line_description: string
}

interface JournalEntryReviewContentProps {
  periodName: string
  entryDate: string
  description: string
  notes?: string
  voucherSeries?: string
  lines: ReviewLine[]
  attachmentCount?: number
  showBalanceBadge?: boolean
  hideDate?: boolean
  /**
   * bokföring.ai: the names the form shows under each Konto (the company's
   * chart, then BAS for an account not used yet), so the review names every
   * account as the form above it did. Without them an account the company has
   * not used yet fell back to a short label: the form said "4010 Inköp av
   * handelsvaror i Sverige", the review "4010 Varuinköp", and the booked
   * verifikat the form's name again.
   */
  accountNames?: Readonly<Record<string, string>>
}

export function JournalEntryReviewContent({
  periodName,
  entryDate,
  description,
  notes,
  voucherSeries,
  lines,
  attachmentCount,
  showBalanceBadge = true,
  hideDate = false,
  accountNames,
}: JournalEntryReviewContentProps) {
  const t = useTranslations('journal_form')
  const activeLines = lines.filter(
    (l) => l.account_number && (l.debit_amount || l.credit_amount)
  )
  const lineViews = voucherLineViews(activeLines).map((view) => {
    const formName = accountNames?.[view.account_number]?.trim()
    return view.account_name || !formName ? view : { ...view, account_name: formName }
  })

  return (
    <div className="space-y-4">
      {/* Header info */}
      <div className="border-b-hairline pb-4 space-y-2">
        <div className={`grid gap-4 text-sm ${hideDate && !voucherSeries ? 'grid-cols-1' : hideDate || !voucherSeries ? 'grid-cols-2' : 'grid-cols-3'}`}>
          <div>
            <span className="text-muted-foreground">{t('fiscal_year')}</span>
            <p className="font-medium">{fiscalYearShortName(periodName)}</p>
          </div>
          {!hideDate && (
            <div>
              <span className="text-muted-foreground">{t('date')}</span>
              <p className="font-medium">{formatDate(entryDate)}</p>
            </div>
          )}
          {voucherSeries && (
            <div>
              <span className="text-muted-foreground">{t('series')}</span>
              <p className="font-medium font-mono">{voucherSeries}</p>
            </div>
          )}
        </div>
        <div className="text-sm">
          <span className="text-muted-foreground">{t('description')}</span>
          <p className="font-medium">{description}</p>
        </div>
        {notes && (
          <div className="text-sm">
            <span className="text-muted-foreground">{t('internal_note')}</span>
            <p className="text-muted-foreground italic">{notes}</p>
          </div>
        )}
      </div>

      {/* Balance status */}
      {(showBalanceBadge || (attachmentCount != null && attachmentCount > 0)) && (
        <div className="flex items-center gap-2">
          {showBalanceBadge && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <CheckCircleIcon className="h-3.5 w-3.5" />
              {t('review_balanced')}
            </span>
          )}
          {attachmentCount != null && attachmentCount > 0 && (
            <Badge variant="outline">
              <PaperClipIcon className="h-3 w-3 mr-1" />
              {t('review_attachments', { count: attachmentCount })}
            </Badge>
          )}
        </div>
      )}

      {/* The rows to be posted, with their Summa (the voucher lines table
          every booking surface uses). */}
      <VoucherLinesTable
        lines={lineViews}
        redundantTexts={[description]}
        showTotals
      />
    </div>
  )
}

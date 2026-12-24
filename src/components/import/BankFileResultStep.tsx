'use client'

import { useTranslations } from 'next-intl'
import { CheckCircleIcon, ExclamationTriangleIcon } from '@/components/icons'
import { EmptyState } from '@/components/ui/empty-state'
import type { IngestResult } from '@/types'

interface BankFileResultStepProps {
  result: IngestResult
  onNewImport: () => void
  /** Where the rows are: a card import opens the card's rows. */
  transactionsHref?: string
  /** The company card imported to, when it was one. */
  card?: { name: string } | null
}

/** The end of a bank file import: what came in, and the way to book it. */
export default function BankFileResultStep({
  result,
  onNewImport,
  transactionsHref = '/transactions',
  card,
}: BankFileResultStepProps) {
  const t = useTranslations('transactions')
  const { imported, duplicates, errors, auto_matched_invoices: matched, first_error: firstError } = result
  // Every row failed: nothing came in and nothing was there already.
  const failed = imported === 0 && duplicates === 0
  // bokföring.ai: each of these says so on its own line. A payment booked against its invoice on
  // arrival (its OCR number named it) is no match to confirm. A row that met a verifikat already in
  // the books (typed before the row came, or brought by an SIE import) is booked through it, or
  // waits for a person to confirm the pair. A row that pays out a salary run's net pay is matched
  // to the run's verifikat. None of them is left to book by hand.
  const bookedPayments = result.auto_booked_payments ?? 0
  const toConfirm = Math.max(0, matched - bookedPayments)
  const linkedToVouchers = result.linked_to_vouchers ?? 0
  const voucherSuggestions = result.voucher_suggestions ?? 0
  const salaryPayouts = result.salary_payouts ?? 0
  // A row a matcher explained skips the mapping rules, so the counts never overlap.
  const toBook = Math.max(0, imported - result.auto_categorized - matched - linkedToVouchers - voucherSuggestions - salaryPayouts)

  return (
    <EmptyState
      tone={failed ? 'error' : 'done'}
      icon={failed ? ExclamationTriangleIcon : CheckCircleIcon}
      title={
        failed
          ? t('bank_file_result_failed')
          : imported > 0
            ? t('bank_file_result_imported', { count: imported })
            : t('bank_file_result_nothing_new')
      }
      description={
        <div className="space-y-1">
          {/* Without this line, skipped rows look like they vanished: fewer
              came in than the file holds, with no reason. */}
          {duplicates > 0 && <p>{t('import_duplicate_result', { count: duplicates })}</p>}
          {toConfirm > 0 && <p>{t('bank_file_result_matched', { count: toConfirm })}</p>}
          {bookedPayments > 0 && <p>{t('bank_file_result_booked_by_ocr', { count: bookedPayments })}</p>}
          {linkedToVouchers > 0 && <p>{t('import_linked_vouchers', { count: linkedToVouchers })}</p>}
          {voucherSuggestions > 0 && <p>{t('import_voucher_suggestions', { count: voucherSuggestions })}</p>}
          {salaryPayouts > 0 && <p>{t('import_salary_payouts', { count: salaryPayouts })}</p>}
          {errors > 0 && <p className="text-destructive">{t('bank_file_result_errors', { count: errors })}</p>}
          {errors > 0 && firstError && (
            <p data-ph-mask="" className="break-all font-mono text-xs">
              {firstError.message}
              {firstError.details ? `: ${firstError.details}` : ''}
              {firstError.code ? ` (${firstError.code})` : ''}
            </p>
          )}
        </div>
      }
      actionLabel={
        failed
          ? undefined
          : imported === 0 || toBook === 0
            ? t('bank_file_result_show_transactions')
            : card
              ? t('import_card_book_purchases')
              : t('bank_file_result_book')
      }
      actionHref={failed ? undefined : transactionsHref}
      secondaryActionLabel={t('bank_file_result_new_import')}
      onSecondaryAction={onNewImport}
    />
  )
}

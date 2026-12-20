'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  ArrowRightIcon,
  ArrowUturnLeftIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@/components/icons'
import type { IngestResult } from '@/types'

interface BankFileResultStepProps {
  result: IngestResult
  onNewImport: () => void
  /** Where "Visa transaktioner" goes: a card import opens the card's rows. */
  transactionsHref?: string
  /** The company card imported to, when it was one. */
  card?: { name: string } | null
}

export default function BankFileResultStep({
  result,
  onNewImport,
  transactionsHref = '/transactions',
  card,
}: BankFileResultStepProps) {
  const t = useTranslations('transactions')
  const isSuccess = result.imported > 0 || result.duplicates > 0
  // A payment booked against its invoice on arrival (its OCR number named it)
  // is neither left to book nor a match to confirm.
  const bookedPayments = result.auto_booked_payments ?? 0
  // A row that met a verifikat already in the books on arrival (typed before
  // the row came, or brought by an SIE import) is booked through it, or waits
  // for a person to confirm the pair: neither is left to book by hand.
  const linkedToVouchers = result.linked_to_vouchers ?? 0
  const voucherSuggestions = result.voucher_suggestions ?? 0
  // A row a matcher explained (a match to confirm, or a payment booked by its
  // OCR number) skips the mapping rules, so the counts never overlap: what is
  // left to book by hand is what neither a rule, a match nor a verifikat took.
  // Rows that pay out a salary run's net pay are matched to the run's
  // verifikat, never booked by hand: they count apart (salary_payouts).
  const salaryPayouts = result.salary_payouts ?? 0
  const toBook = Math.max(
    0,
    result.imported - result.auto_categorized - result.auto_matched_invoices - linkedToVouchers - voucherSuggestions - salaryPayouts,
  )
  const toConfirm = Math.max(0, result.auto_matched_invoices - bookedPayments)
  const rows = (count: number) => (count === 1 ? '1 transaktion' : `${count} transaktioner`)
  const bookedLine =
    bookedPayments === 1
      ? '1 betalning bokfördes mot sin faktura med OCR-numret.'
      : `${bookedPayments} betalningar bokfördes mot sina fakturor med OCR-numret.`

  return (
    <div className="space-y-6">
      {/* Status header */}
      <Card className={isSuccess ? 'border-border' : 'border-destructive/50'}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {isSuccess ? (
              <>
                <CheckCircleIcon className="h-6 w-6 text-success" />
                Import genomförd
              </>
            ) : (
              <>
                <XCircleIcon className="h-6 w-6 text-destructive" />
                Import misslyckades
              </>
            )}
          </CardTitle>
          <CardDescription>
            {isSuccess
              ? `${rows(result.imported)} importerades framgångsrikt.`
              : `${result.errors} fel uppstod under importen.`}
          </CardDescription>
          {/* Close the silent-dedup loop: without this line, skipped rows just
              look like they vanished (fewer imported than parsed, no
              explanation). */}
          {result.duplicates > 0 && (
            <CardDescription>
              {t('import_duplicate_result', { count: result.duplicates })}
            </CardDescription>
          )}
        </CardHeader>
        {!isSuccess && result.first_error && (
          <CardContent>
            <div className="bg-destructive/8 rounded-lg p-3 text-sm">
              <p className="font-medium text-destructive">Databasfel</p>
              <p className="mt-1 font-mono text-xs text-muted-foreground break-all">
                {result.first_error.message}
                {result.first_error.details ? `: ${result.first_error.details}` : ''}
                {result.first_error.code ? ` (${result.first_error.code})` : ''}
              </p>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Next steps */}
      {isSuccess && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Nästa steg</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium flex-shrink-0">
                1
              </div>
              <div>
                <p className="font-medium">Granska obokförda transaktioner</p>
                <p className="text-sm text-muted-foreground">
                  {toBook > 0
                    ? `${rows(toBook)} behöver bokföras manuellt.`
                    : toConfirm > 0 || linkedToVouchers > 0 || voucherSuggestions > 0 || salaryPayouts > 0
                      ? 'Inget att bokföra för hand.'
                      : 'Alla transaktioner bokfördes automatiskt.'}
                </p>
                {/* One fact a line: what met a verifikat already in the books. */}
                {linkedToVouchers > 0 && (
                  <p className="text-sm text-muted-foreground">{t('import_linked_vouchers', { count: linkedToVouchers })}</p>
                )}
                {voucherSuggestions > 0 && (
                  <p className="text-sm text-muted-foreground">{t('import_voucher_suggestions', { count: voucherSuggestions })}</p>
                )}
                {salaryPayouts > 0 && (
                  <p className="text-sm text-muted-foreground">{t('import_salary_payouts', { count: salaryPayouts })}</p>
                )}
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium flex-shrink-0">
                2
              </div>
              <div>
                <p className="font-medium">Bekräfta fakturamatchningar</p>
                <p className="text-sm text-muted-foreground">
                  {toConfirm > 0
                    ? toConfirm === 1
                      ? '1 transaktion matchades mot en faktura. Bekräfta den på transaktionssidan.'
                      : `${toConfirm} transaktioner matchades mot fakturor. Bekräfta dessa på transaktionssidan.`
                    : bookedPayments === 0
                      ? 'Inga automatiska fakturamatchningar hittades.'
                      : null}
                  {bookedPayments > 0 ? `${toConfirm > 0 ? ' ' : ''}${bookedLine}` : null}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium flex-shrink-0">
                3
              </div>
              <div>
                <p className="font-medium">Importera fler kontoutdrag</p>
                <p className="text-sm text-muted-foreground">
                  Importera löpande kontoutdrag för att hålla bokföringen uppdaterad.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <Button variant="outline" onClick={onNewImport}>
          <ArrowUturnLeftIcon className="h-4 w-4" />
          Ny import
        </Button>
        {isSuccess && (
          <Button asChild>
            <Link href={transactionsHref}>
              {card ? t('import_card_book_purchases') : 'Visa transaktioner'}
              <ArrowRightIcon className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        )}
      </div>
    </div>
  )
}

'use client'

import { useLocale, useTranslations } from 'next-intl'
import { formatCurrency, formatDayMonth } from '@/lib/utils'
import { formatPeriodLabel } from '@/lib/reports/period-dates'
import type { VatFilingRecordWithChange } from '@/lib/vat/filed-period-changes'

/**
 * The VAT page's attention line (design rule 6: one ochre sentence) for filed
 * periods whose books moved after the filing (lib/vat/filed-period-changes):
 * the newest such period and how its VAT to pay moved, in plain words (the
 * day in words, "momsen att betala ökar med 120 kr", no ruta numbers), with a
 * link that opens the period, where the verifikat behind it are listed. The
 * change does not reach Skatteverket by itself; what the company does about
 * it is its own call, so the line states the fact and nothing more.
 */
export function VatFiledChangesLine({
  changed,
  onOpen,
}: {
  /** Filing records with a non-null changed_after_filing, newest filing first. */
  changed: readonly VatFilingRecordWithChange[]
  onOpen: (record: VatFilingRecordWithChange) => void
}) {
  const t = useTranslations('reports')
  const locale = useLocale()
  const first = changed[0]
  const change = first?.changed_after_filing
  if (!first || !change) return null

  const ruta49 = change.rutor_change.ruta49 ?? 0
  const values = {
    period: formatPeriodLabel(first.period_type, first.year, first.period),
    date: formatDayMonth(first.filed_on, locale, { withYear: true }),
    amount: formatCurrency(Math.abs(ruta49)),
    direction: ruta49 > 0 ? 'up' : 'down',
  }

  return (
    <p className="attn text-xs">
      {ruta49 !== 0 ? t('vat_filed_changed_ruta49', values) : t('vat_filed_changed_rutor', values)}
      {changed.length > 1 && ` ${t('vat_filed_changed_others', { count: changed.length - 1 })}`}{' '}
      <button type="button" className="underline underline-offset-[3px]" onClick={() => onOpen(first)}>
        {t('vat_filed_changed_open')}
      </button>
    </p>
  )
}

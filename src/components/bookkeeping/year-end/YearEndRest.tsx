'use client'

import { useLocale, useTranslations } from 'next-intl'
import type { EntityType, FiscalPeriod } from '@/types'
import { EmptyState } from '@/components/ui/empty-state'
import { CalendarIcon, CheckCircleIcon } from '@/components/icons'
import { todayIsoStockholm } from '@/lib/dates/iso'
import { closedFiscalPeriods } from '@/lib/reference-data/fiscal-scope'
import { yearDocumentHref, yearDocumentReports } from '@/lib/reports/year-documents'
import { intlDateLocale } from '@/lib/utils'

/** "2025", or "2025/26" for a year that does not follow the calendar. */
function yearLabel(period: Pick<FiscalPeriod, 'period_start' | 'period_end'>): string {
  const a = period.period_start.slice(0, 4)
  const b = period.period_end.slice(0, 4)
  return a === b ? a : `${a}/${b.slice(2)}`
}

/** The year's own document first, then the declaration, as the owner calls them. */
const DOCUMENT_WORD: Record<string, 'doc_arsredovisning' | 'doc_arsbokslut' | 'doc_declaration'> = {
  arsredovisning: 'doc_arsredovisning',
  'forenklat-arsbokslut': 'doc_arsbokslut',
  'ink2-declaration': 'doc_declaration',
  'ne-declaration': 'doc_declaration',
  'ink3-declaration': 'doc_declaration',
}

/**
 * The Bokslut page when no year waits to be closed (bokföring.ai, Rasmus 25
 * Dec: "the bokslut page is for the same owner: one step at a time, what it
 * means, who does it, and a button"). After a close it says the year is done
 * and what is left of it, the annual report and the declaration, with one
 * button to the first; before the first year has ended, when the close comes.
 * It used to say "Inga perioder att stänga" with a lock, also to an owner
 * whose AI had just closed the year.
 */
export function YearEndRest({ periods, entityType }: { periods: readonly FiscalPeriod[]; entityType: EntityType | undefined }) {
  const t = useTranslations('year_end_wizard')
  const locale = useLocale()
  const today = todayIsoStockholm()
  const day = (iso: string) =>
    new Intl.DateTimeFormat(intlDateLocale(locale), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
      new Date(`${iso}T00:00:00Z`),
    )
  const running = periods
    .filter((p) => !p.is_closed && !p.closing_entry_id && p.period_end >= today)
    .sort((a, b) => a.period_end.localeCompare(b.period_end))[0]
  const closed = closedFiscalPeriods(periods)[0]

  if (!closed) {
    // Nothing closed yet: the first year is still running.
    if (!running) return <EmptyState icon={CalendarIcon} title={t('empty_title')} description={t('empty_description')} />
    return (
      <EmptyState
        icon={CalendarIcon}
        title={t('wait_title', { year: yearLabel(running) })}
        description={t('wait_body', { date: day(running.period_end) })}
      />
    )
  }

  const documents = yearDocumentReports(entityType)
  const words = [...new Set(documents.map((report) => DOCUMENT_WORD[report.slug]).filter(Boolean))].map((key) => t(key))
  const list = new Intl.ListFormat(intlDateLocale(locale), { style: 'long', type: 'conjunction' }).format(words)
  const first = documents[0]
  return (
    <EmptyState
      icon={CheckCircleIcon}
      title={t('closed_title', { year: yearLabel(closed) })}
      description={
        <>
          {words.length > 0 && <p>{t('closed_rest', { documents: list })}</p>}
          {words.length > 0 && <p>{t('closed_who', { count: words.length })}</p>}
          {running && <p>{t('closed_next_year', { date: day(running.period_end) })}</p>}
        </>
      }
      {...(first && DOCUMENT_WORD[first.slug]
        ? { actionLabel: t('closed_open', { document: t(DOCUMENT_WORD[first.slug]) }), actionHref: yearDocumentHref(first, closed) }
        : {})}
    />
  )
}

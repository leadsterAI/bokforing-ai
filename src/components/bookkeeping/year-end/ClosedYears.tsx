'use client'

import { useLocale, useTranslations } from 'next-intl'
import type { EntityType, FiscalPeriod } from '@/types'
import { DetailSection } from '@/components/ui/detail-section'
import { IntentLink } from '@/components/ui/intent-link'
import { TAP_AREA_CLASS } from '@/components/ui/dry-table-classes'
import { closedFiscalPeriods } from '@/lib/reference-data/fiscal-scope'
import { yearDocumentHref, yearDocumentReports } from '@/lib/reports/year-documents'
import { intlDateLocale } from '@/lib/utils'

/** The declarations, named as the owner says it (the form's name stays in Rapporter). */
const DECLARATIONS = new Set(['ink2-declaration', 'ne-declaration', 'ink3-declaration'])

/** "1 januari–31 december 2025", or "1 juli 2025–30 juni 2026": a year said the way a person says it. */
function spokenYear(start: string, end: string, locale: string): string {
  const sameYear = start.slice(0, 4) === end.slice(0, 4)
  const format = (iso: string, withYear: boolean) =>
    new Intl.DateTimeFormat(intlDateLocale(locale), { day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'UTC' }).format(
      new Date(`${iso}T00:00:00Z`),
    )
  return `${format(start, !sameYear)}–${format(end, true)}`
}

/**
 * The company's closed räkenskapsår, newest first, each with its year-end
 * documents (årsredovisning or förenklat årsbokslut, and the income
 * declaration) for the legal form. The Bokslut page lists only years that can
 * still be closed, so without this a closed year was a dead end here and its
 * årsredovisning was reached only through Rapporter. IntentLink: the page
 * renders two links per closed year on every load, and few loads open one.
 */
export function ClosedYears({
  periods,
  entityType,
  className,
}: {
  periods: readonly FiscalPeriod[]
  entityType: EntityType | undefined
  className?: string
}) {
  const t = useTranslations('yearEndClosedYears')
  const tReports = useTranslations('reports')
  const locale = useLocale()
  const closed = closedFiscalPeriods(periods)
  const documents = yearDocumentReports(entityType)
  if (closed.length === 0 || documents.length === 0) return null

  return (
    <DetailSection kicker={t('title')} className={className}>
      <ul>
        {closed.map((period) => (
          <li
            key={period.id}
            className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b-hairline py-2 text-sm last:border-b-0"
          >
            {/* The dates wrap under the name as a whole, at the name's own left edge. */}
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
              <span className="font-medium text-strong">{period.name}</span>
              {/* Whole on one line: a date never breaks in the middle on a phone. */}
              <span className="whitespace-nowrap tabular-nums text-muted-foreground">
                {spokenYear(period.period_start, period.period_end, locale)}
              </span>
            </div>
            {/* bokföring.ai: a year closed in the old program had its annual report and declaration made there. */}
            {period.closed_externally ? (
              <span className="text-muted-foreground">{t('closed_elsewhere')}</span>
            ) : (
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {documents.map((report) => (
                <IntentLink
                  key={report.slug}
                  href={yearDocumentHref(report, period)}
                  // About 44 px to press on a phone; the row keeps its height.
                  className={`text-foreground underline decoration-foreground/25 underline-offset-[3px] transition-colors duration-150 hover:decoration-foreground/60 ${TAP_AREA_CLASS}`}
                >
                  {DECLARATIONS.has(report.slug) ? t('declaration') : tReports(report.labelKey)}
                </IntentLink>
              ))}
            </div>
            )}
          </li>
        ))}
      </ul>
    </DetailSection>
  )
}

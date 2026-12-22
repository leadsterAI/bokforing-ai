'use client'

import React, { useState } from 'react'
import { useTranslations } from 'next-intl'
import { ChevronDownIcon, ChevronRightIcon } from '@/components/icons'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AccountNumber } from '@/components/ui/account-number'
import { WRAP_WHOLE_CLASS } from '@/components/ui/dry-table'
import { useSourceTypeLabels } from '@/components/bookkeeping/JournalEntryStatusBadge'
import { ReportExportMenu } from '@/components/reports/ReportExportMenu'
import {
  ReportEmptyState,
  ReportErrorCard,
  ReportLoadingCard,
} from '@/components/reports/report-view-shared'
import { useReportPages } from '@/lib/hooks/use-report-pages'
import { cn, formatAmount, formatDate } from '@/lib/utils'
import { TOTAL_TD_CLASS, VTD_CLASS, VTH_CLASS } from '@/components/ui/dry-table'
import { formatVoucher } from '@/lib/bookkeeping/voucher-series-resolver'

// --- Journal Register (Grundbok) ---

interface JournalRegisterPageData {
  entries: {
    voucher_series: string
    voucher_number: number
    date: string
    description: string
    source_type: string
    status: string
    lines: {
      account_number: string
      account_name: string
      debit: number
      credit: number
    }[]
    total_debit: number
    total_credit: number
  }[]
  next: { voucher_series: string; voucher_number: number; id: string } | null
  /** The period's totals, on the first page. */
  totals?: {
    total_entries: number
    total_debit: number
    total_credit: number
    period: { start: string; end: string }
  }
}

const NO_ENTRIES: ReadonlySet<number> = new Set()

export default function JournalRegisterView({ periodId }: { periodId: string }) {
  const t = useTranslations('journal_register')
  const tCommon = useTranslations('common')
  const sourceTypeLabels = useSourceTypeLabels()
  const first = periodId ? `/api/reports/journal-register/page?${new URLSearchParams({ period_id: periodId })}` : null
  const { pages, loading, error, hasMore, loadMore, retry } = useReportPages<JournalRegisterPageData>(
    first,
    'Kunde inte hämta grundbok',
    (page) => page.next && first
      ? `${first}&${new URLSearchParams({
          after_series: page.next.voucher_series,
          after_number: String(page.next.voucher_number),
          after_id: page.next.id,
        })}`
      : null,
  )
  const totals = pages[0]?.totals
  const entries = pages.flatMap((page) => page.entries)
  // Expanded rows are indexes into one period's entries: another period
  // opens collapsed.
  const [expanded, setExpanded] = useState<{ periodId: string; entries: ReadonlySet<number> }>(
    () => ({ periodId, entries: NO_ENTRIES }),
  )
  const expandedEntries = expanded.periodId === periodId ? expanded.entries : NO_ENTRIES

  const toggleEntry = (index: number) => {
    setExpanded((prev) => {
      const next = new Set(prev.periodId === periodId ? prev.entries : NO_ENTRIES)
      if (next.has(index)) {
        next.delete(index)
      } else {
        next.add(index)
      }
      return { periodId, entries: next }
    })
  }

  if (loading && pages.length === 0) {
    return <ReportLoadingCard />
  }

  if (error && pages.length === 0) {
    return <ReportErrorCard message={error} onRetry={retry} />
  }

  if (!totals || entries.length === 0) {
    return (
      <ReportEmptyState
        title="Inga verifikationer i perioden"
        description="Det finns inga bokförda verifikationer i den valda perioden."
      />
    )
  }

  return (
    <div className="space-y-4">
      <ReportExportMenu items={[{ format: 'xlsx', href: `/api/reports/journal-register/xlsx?period_id=${periodId}` }]} />
      {totals.period.start && (
        <p className="text-sm text-muted-foreground tabular-nums">
          Period {totals.period.start} till {totals.period.end} · {totals.total_entries} verifikationer
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Grundbok (registreringsordning)</CardTitle>
        </CardHeader>
        <CardContent>
          {/* A query container, as Huvudbok: amounts never wrap, descriptions
              wrap by whole words, and Typ shows from a 48rem table in words,
              not its code. 985 px beside both menus fits without scrolling
              (it was 639 px in 587). */}
          {/* bokföring.ai: under 34rem (a phone) the table no longer scrolls sideways (Kredit
              stood 134 px past the screen's edge at 390): the date stands under Ver.nr, an opened
              verifikat's account under it too, and one Belopp column takes Debet's and Kredit's
              place: a verifikat's total (its debit and credit totals are equal), a line's amount
              with a minus for credit, as Huvudbok's phone layout. */}
          <div className="@container overflow-x-auto -mx-2 px-2"><table className="w-full text-sm tabular-nums @[34rem]:min-w-[500px]">
            <thead>
              <tr>
                <th className={cn(VTH_CLASS, 'w-8')}></th>
                <th className={cn(VTH_CLASS, 'w-16 whitespace-nowrap')}>Ver.nr</th>
                <th className={cn(VTH_CLASS, 'hidden w-24 @[34rem]:table-cell')}>Datum</th>
                <th className={VTH_CLASS}>Beskrivning</th>
                <th className={cn(VTH_CLASS, 'hidden @[48rem]:table-cell')}>Typ</th>
                <th className={cn(VTH_CLASS, 'hidden w-24 text-right @[34rem]:table-cell')}>Debet</th>
                <th className={cn(VTH_CLASS, 'pr-0 text-right @[34rem]:hidden')}>Belopp</th>
                <th className={cn(VTH_CLASS, 'hidden w-24 pr-0 text-right @[34rem]:table-cell')}>Kredit</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, index) => {
                const isExpanded = expandedEntries.has(index)
                const isReversed = entry.status === 'reversed'

                return (
                  <React.Fragment key={index}>
                    <tr
                      className={cn('cursor-pointer hover:bg-secondary/35', isReversed ? 'line-through opacity-60' : '')}
                      onClick={() => toggleEntry(index)}
                    >
                      <td className={VTD_CLASS}>
                        {isExpanded ? (
                          <ChevronDownIcon className="h-4 w-4" />
                        ) : (
                          <ChevronRightIcon className="h-4 w-4" />
                        )}
                      </td>
                      <td className={cn(VTD_CLASS, 'whitespace-nowrap font-mono text-xs')}>
                        {formatVoucher(entry)}
                        <span className="block font-sans date-figures text-muted-foreground @[34rem]:hidden">{formatDate(entry.date)}</span>
                      </td>
                      <td className={cn(VTD_CLASS, 'hidden whitespace-nowrap date-figures @[34rem]:table-cell')}>{formatDate(entry.date)}</td>
                      <td className={cn(VTD_CLASS, WRAP_WHOLE_CLASS)} lang="sv">
                        {entry.description}
                        {isReversed && (
                          <Badge variant="outline" className="ml-2 text-xs">Makulerad</Badge>
                        )}
                      </td>
                      <td className={cn(VTD_CLASS, 'hidden text-xs text-muted-foreground @[48rem]:table-cell')}>{sourceTypeLabels[entry.source_type] || entry.source_type}</td>
                      <td className={cn(VTD_CLASS, 'hidden whitespace-nowrap text-right tabular-nums @[34rem]:table-cell')}>{formatAmount(entry.total_debit)}</td>
                      <td className={cn(VTD_CLASS, 'pr-0 whitespace-nowrap text-right tabular-nums @[34rem]:hidden')}>{formatAmount(entry.total_debit)}</td>
                      <td className={cn(VTD_CLASS, 'hidden pr-0 whitespace-nowrap text-right tabular-nums @[34rem]:table-cell')}>{formatAmount(entry.total_credit)}</td>
                    </tr>
                    {isExpanded && entry.lines.map((line, lineIndex) => (
                      <tr key={`${index}-${lineIndex}`} className="bg-muted/30">
                        <td className={VTD_CLASS} />
                        <td className={VTD_CLASS}>
                          <span className="@[34rem]:hidden"><AccountNumber number={line.account_number} name={line.account_name} size="sm" /></span>
                        </td>
                        <td className={cn(VTD_CLASS, 'hidden @[34rem]:table-cell')}><AccountNumber number={line.account_number} name={line.account_name} size="sm" /></td>
                        <td className={cn(VTD_CLASS, 'text-muted-foreground', WRAP_WHOLE_CLASS)} lang="sv">{line.account_name}</td>
                        <td className={cn(VTD_CLASS, 'hidden @[48rem]:table-cell')} />
                        <td className={cn(VTD_CLASS, 'hidden whitespace-nowrap text-right @[34rem]:table-cell')}>
                          {line.debit > 0 ? formatAmount(line.debit) : ''}
                        </td>
                        <td className={cn(VTD_CLASS, 'pr-0 whitespace-nowrap text-right @[34rem]:hidden')}>
                          {line.debit > 0 ? formatAmount(line.debit) : line.credit > 0 ? `\u2212${formatAmount(line.credit)}` : ''}
                        </td>
                        <td className={cn(VTD_CLASS, 'hidden pr-0 whitespace-nowrap text-right @[34rem]:table-cell')}>
                          {line.credit > 0 ? formatAmount(line.credit) : ''}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                )
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className={TOTAL_TD_CLASS}>Summa</td>
                <td className={cn(TOTAL_TD_CLASS, 'hidden @[34rem]:table-cell')} />
                <td className={TOTAL_TD_CLASS} />
                <td className={cn(TOTAL_TD_CLASS, 'hidden @[48rem]:table-cell')} />
                <td className={cn(TOTAL_TD_CLASS, 'hidden whitespace-nowrap text-right @[34rem]:table-cell')}>{formatAmount(totals.total_debit)}</td>
                <td className={cn(TOTAL_TD_CLASS, 'pr-0 whitespace-nowrap text-right @[34rem]:hidden')}>{formatAmount(totals.total_debit)}</td>
                <td className={cn(TOTAL_TD_CLASS, 'hidden pr-0 whitespace-nowrap text-right @[34rem]:table-cell')}>{formatAmount(totals.total_credit)}</td>
              </tr>
            </tfoot>
          </table></div>
          {(loading || error || hasMore) && (
            <div className="mt-3 flex items-center gap-3 text-sm text-muted-foreground">
              {loading && <span>{t('loading_more')}</span>}
              {error && (
                <>
                  <span className="text-destructive">{t('page_failed')}</span>
                  <Button variant="link" onClick={retry}>{tCommon('retry')}</Button>
                </>
              )}
              {hasMore && (
                <Button variant="outline" onClick={loadMore}>
                  {t('load_more', { shown: entries.length, total: totals.total_entries })}
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

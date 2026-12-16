'use client'

import React, { useState } from 'react'
import { useTranslations } from 'next-intl'
import { ChevronDownIcon, ChevronRightIcon } from '@/components/icons'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AccountNumber } from '@/components/ui/account-number'
import { WRAP_WHOLE_CLASS } from '@/components/ui/dry-table'
import { ReportExportMenu } from '@/components/reports/ReportExportMenu'
import {
  ReportEmptyState,
  ReportErrorCard,
  ReportLoadingCard,
} from '@/components/reports/report-view-shared'
import { useReportPages } from '@/lib/hooks/use-report-pages'
import { formatAmount, formatDate } from '@/lib/utils'
import { formatVoucher } from '@/lib/bookkeeping/voucher-series-resolver'
import { SOURCE_TYPE_LABELS_SV } from '@/lib/reports/source-type-labels'

/** The verifikat's source in words ("Banktransaktion"), its code where it has none. */
const sourceTypeLabel = (type: string) => (SOURCE_TYPE_LABELS_SV as Readonly<Record<string, string | undefined>>)[type] ?? type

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
          {/* A query container, as Huvudbok: the cells keep 12 px between
              them (dates ran into the descriptions, "2026-02-05Kundfaktura"),
              amounts never wrap, descriptions wrap by whole words, and Typ
              shows from a 48rem table in words, not its code. 985 px beside
              both menus fits without scrolling (it was 639 px in 587). */}
          <div className="@container overflow-x-auto -mx-2 px-2"><table className="w-full text-sm tabular-nums min-w-[500px] [&_th]:pr-3 [&_td]:pr-3 [&_th:last-child]:pr-0 [&_td:last-child]:pr-0">
            <thead className="[&_th]:font-medium [&_th]:text-xs [&_th]:tracking-wider [&_th]:text-muted-foreground">
              <tr className="border-b text-left">
                <th className="py-2 w-8"></th>
                <th className="py-2 w-16 whitespace-nowrap">Ver.nr</th>
                <th className="py-2 w-24">Datum</th>
                <th className="py-2">Beskrivning</th>
                <th className="hidden py-2 @[48rem]:table-cell">Typ</th>
                <th className="py-2 w-24 text-right">Debet</th>
                <th className="py-2 w-24 text-right">Kredit</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, index) => {
                const isExpanded = expandedEntries.has(index)
                const isReversed = entry.status === 'reversed'

                return (
                  <React.Fragment key={index}>
                    <tr
                      className={`border-b cursor-pointer hover:bg-secondary/35 ${isReversed ? 'line-through opacity-60' : ''}`}
                      onClick={() => toggleEntry(index)}
                    >
                      <td className="py-2">
                        {isExpanded ? (
                          <ChevronDownIcon className="h-4 w-4" />
                        ) : (
                          <ChevronRightIcon className="h-4 w-4" />
                        )}
                      </td>
                      <td className="py-2 whitespace-nowrap font-mono text-xs">
                        {formatVoucher(entry)}
                      </td>
                      <td className="py-2 whitespace-nowrap date-figures">{formatDate(entry.date)}</td>
                      <td className={`py-2 ${WRAP_WHOLE_CLASS}`} lang="sv">
                        {entry.description}
                        {isReversed && (
                          <Badge variant="outline" className="ml-2 text-xs">Makulerad</Badge>
                        )}
                      </td>
                      <td className="hidden py-2 text-xs text-muted-foreground @[48rem]:table-cell">{sourceTypeLabel(entry.source_type)}</td>
                      <td className="py-2 whitespace-nowrap text-right tabular-nums">{formatAmount(entry.total_debit)}</td>
                      <td className="py-2 whitespace-nowrap text-right tabular-nums">{formatAmount(entry.total_credit)}</td>
                    </tr>
                    {isExpanded && entry.lines.map((line, lineIndex) => (
                      <tr key={`${index}-${lineIndex}`} className="bg-muted/30 border-b last:border-0">
                        <td></td>
                        <td></td>
                        <td className="py-1"><AccountNumber number={line.account_number} name={line.account_name} size="sm" /></td>
                        <td className={`py-1 text-muted-foreground ${WRAP_WHOLE_CLASS}`} lang="sv">{line.account_name}</td>
                        <td className="hidden @[48rem]:table-cell"></td>
                        <td className="py-1 whitespace-nowrap text-right">
                          {line.debit > 0 ? formatAmount(line.debit) : ''}
                        </td>
                        <td className="py-1 whitespace-nowrap text-right">
                          {line.credit > 0 ? formatAmount(line.credit) : ''}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="font-semibold border-t-2">
                <td colSpan={4} className="py-2">Summa</td>
                <td className="hidden @[48rem]:table-cell"></td>
                <td className="py-2 whitespace-nowrap text-right">{formatAmount(totals.total_debit)}</td>
                <td className="py-2 whitespace-nowrap text-right">{formatAmount(totals.total_credit)}</td>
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

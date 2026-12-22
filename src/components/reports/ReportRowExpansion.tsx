'use client'

import { useTranslations } from 'next-intl'
import { useState, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { ChevronDownIcon, ChevronRightIcon, ExclamationCircleIcon } from '@/components/icons'
import { Skeleton } from '@/components/ui/skeleton'
import { formatAmount, formatDate } from '@/lib/utils'
import { formatVoucher } from '@/lib/bookkeeping/voucher-series-resolver'
import { KeepCodes } from '@/components/ui/keep-dates'
import {
  createSourceLoader,
  type ReportSourceLine,
  type ReportSourceFetcher,
} from '@/lib/reports/source-lines'

interface UseSourceLinesResult {
  lines: ReportSourceLine[] | null
  loading: boolean
  error: string | null
  load: () => Promise<void>
}

/**
 * Hook owning the lazy fetch + caching of source lines. Thin wrapper on top
 * of `createSourceLoader` from `lib/reports/source-lines` so the loading
 * semantics can be unit-tested in node without DOM.
 *
 * The cache lives per-instance: reopening the same row never refetches.
 */
export function useSourceLines(fetcher: ReportSourceFetcher): UseSourceLinesResult {
  const [lines, setLines] = useState<ReportSourceLine[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The loader is stable for the lifetime of the fetcher reference; callers
  // are expected to memoise their fetcher with `useMemo` (every callsite in
  // `reports/page.tsx` does).
  const loader = useMemo(
    () =>
      createSourceLoader(fetcher, (s) => {
        setLines(s.lines)
        setLoading(s.loading)
        setError(s.error)
      }),
    [fetcher]
  )

  const load = useCallback(() => loader.load(), [loader])

  return { lines, loading, error, load }
}

/**
 * Variant where the toggle and the expansion are placed by the caller. The
 * caller renders `toggle` inside the aggregated `<tr>`, then below renders
 * `panel(n)` as a sibling `<tr>` so its `<td colSpan={n}>` lines up with the
 * rest of the table.
 *
 * Both are elements of module-level components, not components defined in
 * the hook: a component defined during render is a new type on every render,
 * so React remounted the button on each toggle and keyboard focus dropped to
 * the page after Enter or Space.
 */
export function useReportRowExpansion(fetcher: ReportSourceFetcher, rowId: string) {
  const [expanded, setExpanded] = useState(false)
  const { lines, loading, error, load } = useSourceLines(fetcher)

  const onToggle = useCallback(() => {
    const next = !expanded
    setExpanded(next)
    if (next) load()
  }, [expanded, load])

  const toggle = <RowExpansionToggle expanded={expanded} onToggle={onToggle} rowId={rowId} />

  const panel = (colSpan: number) =>
    expanded ? (
      <ExpansionPanelRow
        colSpan={colSpan}
        loading={loading}
        error={error}
        lines={lines}
        rowId={rowId}
      />
    ) : null

  return { expanded, toggle, panel }
}

function RowExpansionToggle({
  expanded,
  onToggle,
  rowId,
}: {
  expanded: boolean
  onToggle: () => void
  rowId: string
}) {
  const t = useTranslations('reports')
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-controls={`expansion-${rowId}`}
      aria-label={expanded ? t('row_hide_vouchers') : t('row_show_vouchers')}
      // 24 px to see; on a touch screen an ::after 8 px around makes it a
      // 40 px tap that takes no room (report rows are about 42 px apart).
      className="relative inline-flex h-6 w-6 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors pointer-coarse:after:absolute pointer-coarse:after:-inset-2"
    >
      {expanded ? (
        <ChevronDownIcon className="h-4 w-4" />
      ) : (
        <ChevronRightIcon className="h-4 w-4" />
      )}
    </button>
  )
}

/**
 * Body of the expansion when used in a sibling `<tr>` (used by
 * `useReportRowExpansion`'s Panel).
 */
function ExpansionPanelRow({
  colSpan,
  loading,
  error,
  lines,
  rowId,
}: {
  colSpan: number
  loading: boolean
  error: string | null
  lines: ReportSourceLine[] | null
  rowId: string
}) {
  return (
    <tr className="bg-muted/20">
      <td colSpan={colSpan} id={`expansion-${rowId}`} className="p-0">
        <ExpansionContent loading={loading} error={error} lines={lines} />
      </td>
    </tr>
  )
}

function ExpansionContent({
  loading,
  error,
  lines,
}: {
  loading: boolean
  error: string | null
  lines: ReportSourceLine[] | null
}) {
  const t = useTranslations('reports')
  if (loading) {
    return (
      <div className="px-4 py-3 space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="px-4 py-3 flex items-center gap-2 text-sm text-destructive">
        <ExclamationCircleIcon className="h-4 w-4" />
        {error}
      </div>
    )
  }

  if (!lines || lines.length === 0) {
    return (
      <div className="px-4 py-3 text-sm text-muted-foreground">
        {t('row_no_vouchers')}
      </div>
    )
  }

  return (
    // bokföring.ai: a row's verifikat read in full and on a phone. The text was cut with "…"
    // at 448 px; in a panel narrower than 34rem the four 96 px columns also left it no room.
    // There the date stands under the verifikat and Debet and Kredit take only their figures'
    // width (a single signed column read a sale in Moms as "−82 500,00"), and Verifikat only
    // its own; from 34rem the columns are as before.
    <div className="@container px-4 py-2">
      <table className="w-full text-xs">
        <thead className="[&_th]:font-medium [&_th]:text-xs [&_th]:text-muted-foreground">
          <tr className="text-left">
            <th className="hidden py-1 pr-3 @[24rem]:table-cell @[34rem]:w-24">Verifikat</th>
            <th className="hidden py-1 w-24 @[34rem]:table-cell">Datum</th>
            <th className="py-1">Beskrivning</th>
            <th className="py-1 pl-2 text-right @[34rem]:w-24 @[34rem]:pl-0">Debet</th>
            <th className="py-1 pl-2 text-right @[34rem]:w-24 @[34rem]:pl-0">Kredit</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => {
            const voucher = line.journal_entry_id ? (
              <Link
                href={`/bookkeeping/${line.journal_entry_id}`}
                className="font-mono text-foreground hover:underline underline-offset-[3px]"
              >
                {formatVoucher(line)}
              </Link>
            ) : (
              <span className="font-mono text-muted-foreground">-</span>
            )
            return (
            <tr key={`${formatVoucher(line)}-${line.journal_entry_id}`} className="border-t-hairline">
              <td className="hidden py-1.5 pr-3 @[24rem]:table-cell @max-[34rem]:align-baseline">
                {voucher}
                {line.date && <span className="block date-figures text-muted-foreground @[34rem]:hidden">{formatDate(line.date)}</span>}
              </td>
              <td className="hidden py-1.5 date-figures text-muted-foreground @[34rem]:table-cell">
                {line.date ? formatDate(line.date) : ''}
              </td>
              {/* bokföring.ai: in a phone's panel (under 24rem) four columns leave the text no room
                  ("Kundfaktur / a 1004" at 390, Kredit past the edge at 360): there the verifikat and
                  its date stand under the text, and a long Swedish word hyphenates. Wider, the text
                  wraps whole words as before (overflow-wrap anywhere only for what is longer than
                  the line). */}
              <td
                lang="sv"
                className="py-1.5 pr-2 [overflow-wrap:anywhere] @max-[24rem]:hyphens-auto @max-[24rem]:[hyphenate-limit-chars:10_4_4] @max-[24rem]:[-webkit-hyphenate-limit-before:4] @max-[24rem]:[-webkit-hyphenate-limit-after:4] @max-[34rem]:align-baseline"
              >
                {/* A code with a digit (F-2026-1187, a date, an org number) never splits at its dash. */}
                <KeepCodes text={line.description} />
                <span className="mt-0.5 flex flex-wrap gap-x-2 text-muted-foreground @[24rem]:hidden">
                  {voucher}
                  {line.date && <span className="date-figures">{formatDate(line.date)}</span>}
                </span>
              </td>
              {/* translate="no": a translated page would keep a figure's old value once React updates it. */}
              <td translate="no" className="py-1.5 pl-2 whitespace-nowrap text-right tabular-nums @max-[34rem]:align-baseline @[34rem]:pl-0">
                {line.debit > 0 ? formatAmount(line.debit) : ''}
              </td>
              <td translate="no" className="py-1.5 pl-2 whitespace-nowrap text-right tabular-nums @max-[34rem]:align-baseline @[34rem]:pl-0">
                {line.credit > 0 ? formatAmount(line.credit) : ''}
              </td>
            </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

'use client'

import { Fragment, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useTranslations } from 'next-intl'
import { AccountNumber } from '@/components/ui/account-number'
import { TOTAL_TD_CLASS, VTD_CLASS, VTH_CLASS } from '@/components/ui/dry-table'
import { KeepCodes } from '@/components/ui/keep-dates'
import { getAccountDescription } from '@/lib/bookkeeping/account-descriptions'
import type { VoucherLineView } from '@/lib/bookkeeping/voucher-line-view'
import { roundOre } from '@/lib/money'
import { cn, formatAmount, formatCurrency } from '@/lib/utils'

/**
 * A row of the table: the shared posting-line view, which voucherLineView
 * (lib/bookkeeping/voucher-line-view.ts) builds from any line shape. The
 * description is hidden when it only repeats the account name or one of
 * `redundantTexts`; a foreign amount shows under the SEK amount; a struck row
 * is crossed out and muted.
 */
export interface VoucherTableLine extends VoucherLineView {
  /** Content after the text: a marker chip, a dimension tag, a row action. */
  extra?: ReactNode
}

interface VoucherLinesTableProps {
  lines: readonly VoucherTableLine[]
  /** A Summa row under the lines (struck rows are left out of it). */
  showTotals?: boolean
  /** What the Summa row says in place of "Summa", e.g. a preview's balance (Balanserar, Skiljer 12,50 kr). */
  totalLabel?: ReactNode
  /** Texts a line description adds nothing to besides the account name, e.g. the verifikat's own description. */
  redundantTexts?: ReadonlyArray<string | null | undefined>
  /** Render at most this many rows, then a "+ N more rows" row. */
  maxRows?: number
  /**
   * Account names from the caller, used instead of the active company's
   * chart: an approval card may show another company's operation, where the
   * active chart's custom names would be the wrong ones. A number the map
   * lacks shows bare.
   */
  accountNames?: Readonly<Record<string, string>>
  /** Amounts as kronor ("1 250 kr"), as confirm surfaces state them; the ledger form ("1 250,00") otherwise. */
  withCurrency?: boolean
  /**
   * Swedish heads in both locales, for the surfaces that stay Swedish
   * (the year-end wizard, the verifikat page).
   */
  swedish?: boolean
  /**
   * Fixed Debet and Kredit widths (px), so a host can line the amounts up
   * with its own columns: the verifikat list's foldout puts Debet under its
   * Belopp column (useAlignedAmountColumns). Without them the columns size
   * to their content.
   */
  amountColumnWidths?: AmountColumnWidths | null
  'aria-label'?: string
  className?: string
}

/** Debet's and Kredit's cell widths in px, padding included. */
export interface AmountColumnWidths {
  debit: number
  credit: number
}

const SWEDISH_HEADS = { account: 'Konto', description: 'Beskrivning', debit: 'Debet', credit: 'Kredit', total: 'Summa' } as const

const amountOf = (value: number | string | null | undefined): number => Number(value) || 0

/**
 * Below a 30rem table (a phone) the gaps after Konto and Debet are 12 px, not
 * 16: at 360 a long account name ("5410 Förbrukningsinventarier") and two
 * amounts then fit beside each other. A word still too long for what is left
 * breaks as the last resort (overflow-wrap on the Konto cell), so Kredit is
 * never behind a sideways scroll; the amounts never break.
 */
const NARROW_GAP_CLASS = '@max-[30rem]:pr-3'

/** A line's own row when the table is stacked (useStackedWhenCramped): its cells sit just under the account. */
const STACKED_CELL_CLASS = 'group-data-[stacked]/vt:h-auto group-data-[stacked]/vt:pt-1'

/**
 * Stacks the table if a line does not fit on one row (see
 * useStackedWhenCramped), once its stacked rows are there. Whether the lines
 * do not fit on one row.
 */
function stackIfCramped(box: HTMLDivElement): boolean {
  const width = box.clientWidth
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  // Unstacked to measure: the lines on one row are what has to fit.
  if (box.hasAttribute('data-stacked')) box.removeAttribute('data-stacked')
  const cramped = width > 0 && width < 30 * rem && box.scrollWidth > width + 1
  if (cramped && box.querySelector('tr[data-stack-row]')) box.setAttribute('data-stacked', '')
  return cramped
}

/**
 * Below a 30rem table, when a line does not fit on one row (a long account
 * name beside two large amounts: "5410 Förbrukningsinventarier" with
 * 100 000,00 and 125 000,00 at 360), every line goes in two rows: the account
 * and its text across the table, then Debet and Kredit under their heads. A
 * word then never breaks inside and Kredit is never behind a sideways scroll.
 * Measured with the lines on one row, before each paint and whenever the
 * table's width changes; the scroller carries data-stacked while it holds.
 */
function useStackedWhenCramped(boxRef: RefObject<HTMLDivElement | null>, setCramped: (cramped: true) => void) {
  // After every render, before the paint: the lines may have changed. The
  // stacked rows are rendered only once the table was found cramped, so a
  // table that fits holds no second copy of its lines.
  useLayoutEffect(() => {
    if (boxRef.current && stackIfCramped(boxRef.current)) setCramped(true)
  })
  // A new width (a phone turned, a panel opened), a table grown past it (an
  // account's name arrives after the table rendered: AccountNumber reads the
  // chart itself and re-renders alone), and the font once it has loaded.
  // Checked in the next frame: changing the layout inside the observer's own
  // callback is what makes it report a loop.
  useLayoutEffect(() => {
    const box = boxRef.current
    const table = box?.querySelector('table')
    if (!box || !table) return
    let widths = ''
    const measured = () => `${box.clientWidth}:${table.offsetWidth}`
    let frame = 0
    let live = true
    const check = () => {
      if (stackIfCramped(box)) setCramped(true)
      widths = measured()
    }
    widths = measured()
    // Only widths can change the answer; stacking itself changes the heights.
    const observer = new ResizeObserver(() => {
      if (measured() === widths) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(check)
    })
    observer.observe(box)
    observer.observe(table)
    void document.fonts?.ready.then(() => {
      if (live) check()
    })
    return () => {
      live = false
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [boxRef, setCramped])
}

/**
 * A line's own row across the table when the table is stacked
 * (useStackedWhenCramped): its account and text above its amounts. For the
 * eye: a screen reader reads them in the line's own row, beside its amounts
 * (sr-only there); a row action (extra) is used here, so it stays readable.
 */
export function StackedLineRow({
  account,
  text,
  extra,
  tone,
  strike,
}: {
  account: ReactNode
  /** The line's text when it shows one. */
  text: string | null
  extra?: ReactNode
  tone?: string
  strike?: string
}) {
  return (
    <tr data-stack-row="" role="presentation" className={cn('hidden group-data-[stacked]/vt:table-row', tone)}>
      <td colSpan={3} className={cn(VTD_CLASS, 'h-auto border-b-0 pr-0 pb-0 break-words', strike)}>
        <span aria-hidden="true">{account}</span>
        {(text || extra) && (
          <span className="mt-0.5 block text-muted-foreground">
            {text && <span aria-hidden="true" className={strike}><KeepCodes text={text} /></span>}
            {extra && <span className={cn(text && 'ml-2')}>{extra}</span>}
          </span>
        )}
      </td>
    </tr>
  )
}

/** The Summa row's figures: every line that is not struck, rounded to the öre. */
export function voucherLinesTotals(lines: readonly VoucherTableLine[]): { debit: number; credit: number } {
  const live = lines.filter((l) => !l.struck)
  return {
    debit: roundOre(live.reduce((sum, l) => sum + amountOf(l.debit_amount), 0)),
    credit: roundOre(live.reduce((sum, l) => sum + amountOf(l.credit_amount), 0)),
  }
}

/** Whether a line's own text says something its account name and the verifikat's texts do not. */
export function lineTextAddsSomething(
  text: string | null | undefined,
  accountName: string | null | undefined,
  redundantTexts: ReadonlyArray<string | null | undefined> = [],
): boolean {
  const own = text?.trim().toLowerCase()
  if (!own) return false
  if (accountName && own === accountName.trim().toLowerCase()) return false
  return !redundantTexts.some((r) => r && r.trim().toLowerCase() === own)
}

/**
 * The read-only kontering of a verifikat: Konto (number and name), Text
 * (only when a line has one), Debet, Kredit, and optionally a Summa row. One table for every surface
 * that shows the rows a booking posts or posted (the verifikat list foldout,
 * approval cards, payment and salary previews, the year-end closing preview),
 * in the verifikat list's dry-table idiom. Amounts are SEK, the bookkeeping
 * home currency: two decimals and no sign as in the ledger, or kronor on a
 * confirm surface (`withCurrency`); a foreign line shows its original amount
 * under the SEK figure.
 */
export function VoucherLinesTable({
  lines,
  showTotals = false,
  totalLabel,
  redundantTexts = [],
  maxRows,
  accountNames,
  withCurrency = false,
  swedish = false,
  amountColumnWidths,
  'aria-label': ariaLabel,
  className,
}: VoucherLinesTableProps) {
  const tVoucher = useTranslations('voucher_lines')
  const head = (key: keyof typeof SWEDISH_HEADS) => (swedish ? SWEDISH_HEADS[key] : tVoucher(key))
  const moreRows = (count: number) =>
    swedish ? `+ ${count} ${count === 1 ? 'rad' : 'rader'} till` : tVoucher('more_rows', { count })
  const shown = maxRows != null ? lines.slice(0, maxRows) : lines
  const hidden = lines.length - shown.length
  const totals = voucherLinesTotals(lines)
  const money = (amount: number) => (withCurrency ? formatCurrency(amount, 'SEK') : formatAmount(amount))
  const rows = shown.map((line) => {
    const text = line.description?.trim() ?? ''
    const givenName = line.account_name || accountNames?.[line.account_number] || null
    const accountName = givenName || (accountNames ? null : getAccountDescription(line.account_number)?.name)
    return {
      line,
      // A figure keeps its "%" on its line ("(24,26 %)" broke before the %
      // in a narrow column), and an invoice number its hyphens (KeepCodes:
      // "R94-" / "REVIEW-1" on a phone); the stored text keeps its plain space.
      text: text.replace(/(\d) %/g, '$1\u00a0%'),
      givenName,
      showText: lineTextAddsSomething(text, accountName, redundantTexts),
    }
  })
  // The text column only when some line has a text of its own (or an extra):
  // a head over an empty column says nothing.
  const showTextColumn = rows.some(({ line, showText }) => showText || Boolean(line.extra))
  const boxRef = useRef<HTMLDivElement>(null)
  const [stackable, setStackable] = useState(false)
  useStackedWhenCramped(boxRef, setStackable)

  return (
    // Its own scroller: four columns can outgrow a phone, and the page must
    // not move sideways (relative keeps hidden helpers inside it too). A
    // query container: below 30rem (a phone, a row unfolded beside both menus
    // on an iPad) Beskrivning goes under the account name and its column
    // hides, so Debet and Kredit stay in view; the sum and "more rows" rows
    // carry a cell for each layout so the columns stay aligned.
    <div ref={boxRef} className="group/vt relative overflow-x-auto @container">
      <table className={cn('w-full border-collapse text-[13px]', className)} aria-label={ariaLabel}>
        <thead>
          <tr>
            {/* No fixed width and no nowrap on Konto: a long account name
                wraps instead of pushing Debet and Kredit out of a narrow
                review panel behind a hidden sideways scroll (crm#1232). Where
                there is room the column still sizes to the name on one line. */}
            {/* Half the table, not the widest name: the names come from the
                chart after the rows do, and the columns beside them moved. */}
            {/* Stacked, the account rows span the table: Konto takes the room
                left, so Debet and Kredit keep their widths at the right. */}
            <th className={cn(VTH_CLASS, NARROW_GAP_CLASS, '@min-[30rem]:w-1/2 group-data-[stacked]/vt:w-full')}>{head('account')}</th>
            {showTextColumn && <th className={cn(VTH_CLASS, 'hidden @min-[30rem]:table-cell')}>{head('description')}</th>}
            <th
              className={cn(VTH_CLASS, NARROW_GAP_CLASS, 'text-right')}
              style={amountColumnWidths ? { width: amountColumnWidths.debit } : undefined}
            >
              {head('debit')}
            </th>
            <th
              className={cn(VTH_CLASS, 'pr-0 text-right')}
              style={amountColumnWidths ? { width: amountColumnWidths.credit } : undefined}
            >
              {head('credit')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ line, text, givenName, showText }, i) => {
            const debit = amountOf(line.debit_amount)
            const credit = amountOf(line.credit_amount)
            const strike = line.struck ? 'line-through decoration-foreground/25' : undefined
            const amountCell = (amount: number) =>
              amount > 0 ? (
                <>
                  <span className={strike}>{money(amount)}</span>
                  {line.foreignAmount && (
                    <span className="block text-xs text-muted-foreground tabular-nums">{line.foreignAmount}</span>
                  )}
                </>
              ) : null
            const account = accountNames ? (
              <>
                <span translate="no" className="font-mono text-sm">{line.account_number}</span>
                {givenName && <span className="ml-1">{givenName}</span>}
              </>
            ) : (
              <AccountNumber number={line.account_number} name={givenName || undefined} showName boxClassName="@max-[30rem]:inline" />
            )
            const lineText = (showText || line.extra) && (
              <>
                {showText && <span className={strike}><KeepCodes text={text} /></span>}
                {line.extra && <span className={cn(showText && 'ml-2')}>{line.extra}</span>}
              </>
            )
            const rowTone = line.struck ? 'text-muted-foreground' : undefined
            // translate="no": a translated page would keep a figure's old value once React updates it.
            return (
              <Fragment key={line.key ?? i}>
                {/* The account and its text across the table, shown only when
                    stacked. Only for the eye: a screen reader reads them in the
                    line's own row (sr-only there), beside its amounts. A row
                    action (extra) is used here, so it stays readable. */}
                {stackable && (
                  <StackedLineRow account={account} text={showText ? text : null} extra={line.extra} tone={rowTone} strike={strike} />
                )}
                <tr className={rowTone}>
                  <td className={cn(VTD_CLASS, NARROW_GAP_CLASS, STACKED_CELL_CLASS, strike)}>
                    <div className="group-data-[stacked]/vt:sr-only">
                      {account}
                      {lineText && (
                        <span data-narrow-text="" className="mt-0.5 block text-muted-foreground @min-[30rem]:hidden">
                          {showText && <span className={strike}><KeepCodes text={text} /></span>}
                          {line.extra && <span className={cn(showText && 'ml-2', 'group-data-[stacked]/vt:hidden')}>{line.extra}</span>}
                        </span>
                      )}
                    </div>
                  </td>
                  {showTextColumn && (
                    <td className={cn(VTD_CLASS, 'hidden text-muted-foreground @min-[30rem]:table-cell')}>
                      {lineText}
                    </td>
                  )}
                  <td translate="no" className={cn(VTD_CLASS, 'text-right tabular-nums whitespace-nowrap @max-[30rem]:pr-3 group-data-[stacked]/vt:h-auto group-data-[stacked]/vt:pt-1')}>{amountCell(debit)}</td>
                  <td translate="no" className={cn(VTD_CLASS, 'pr-0 text-right tabular-nums whitespace-nowrap group-data-[stacked]/vt:h-auto group-data-[stacked]/vt:pt-1')}>{amountCell(credit)}</td>
                </tr>
              </Fragment>
            )
          })}
          {hidden > 0 && (
            <tr>
              <td colSpan={3} className={cn(VTD_CLASS, 'pr-0 text-center text-muted-foreground', showTextColumn && '@min-[30rem]:hidden')}>
                {moreRows(hidden)}
              </td>
              {showTextColumn && (
                <td colSpan={4} className={cn(VTD_CLASS, 'hidden pr-0 text-center text-muted-foreground @min-[30rem]:table-cell')}>
                  {moreRows(hidden)}
                </td>
              )}
            </tr>
          )}
          {showTotals && (
            <tr>
              <td className={cn(TOTAL_TD_CLASS, NARROW_GAP_CLASS, showTextColumn && '@min-[30rem]:hidden')}>{totalLabel ?? head('total')}</td>
              {showTextColumn && (
                <td colSpan={2} className={cn(TOTAL_TD_CLASS, 'hidden @min-[30rem]:table-cell')}>{totalLabel ?? head('total')}</td>
              )}
              <td translate="no" className={cn(TOTAL_TD_CLASS, 'text-right whitespace-nowrap @max-[30rem]:pr-3')}>{money(totals.debit)}</td>
              <td translate="no" className={cn(TOTAL_TD_CLASS, 'pr-0 text-right whitespace-nowrap')}>{money(totals.credit)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

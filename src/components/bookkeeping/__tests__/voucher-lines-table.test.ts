import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderInLocale } from '@/tests/i18n-render'
import { TooltipProvider } from '@/components/ui/info-tooltip'
import { lineTextAddsSomething, StackedLineRow, voucherLinesTotals, VoucherLinesTable } from '../VoucherLinesTable'

describe('voucherLinesTotals', () => {
  it('sums every line that is not struck, to the öre, whatever the amount type', () => {
    // The verifikat list summed the raw lines and the approval card took the
    // staged totals; one rule now: the lines shown, minus rättelse-struck ones.
    expect(
      voucherLinesTotals([
        { account_number: '5410', debit_amount: '100.10', credit_amount: 0 },
        { account_number: '2641', debit_amount: 25.025, credit_amount: null },
        { account_number: '1930', debit_amount: 0, credit_amount: 125.13 },
        { account_number: '5410', debit_amount: 999, credit_amount: 0, struck: true },
      ]),
    ).toEqual({ debit: 125.13, credit: 125.13 })
  })
})

describe('lineTextAddsSomething', () => {
  it('hides a text that only repeats the account name or the verifikat text', () => {
    expect(lineTextAddsSomething('Företagskonto', 'Företagskonto')).toBe(false)
    expect(lineTextAddsSomething(' telia mars ', 'Telefon', ['Telia mars'])).toBe(false)
    expect(lineTextAddsSomething('', 'Telefon')).toBe(false)
  })

  it('shows a text that adds something', () => {
    expect(lineTextAddsSomething('Telia mars', 'Telefon', ['Mars'])).toBe(true)
    expect(lineTextAddsSomething('Telia mars', null)).toBe(true)
  })
})

/*
 * The read-only konteringar of the review steps and previews render through
 * the one table: a hand-built Konto/Debet/Kredit table, or a second phone copy
 * of one, in these files is the drift coming back.
 */
describe('surfaces on the shared voucher lines table', () => {
  const root = path.resolve(__dirname, '../../../')
  it.each([
    'components/bookkeeping/JournalEntryReviewContent.tsx',
    'components/suppliers/SupplierInvoiceReviewContent.tsx',
    'components/transactions/QuickReviewDialog.tsx',
    'components/bookkeeping/year-end/PreviewStep.tsx',
    'app/(dashboard)/bookkeeping/[id]/page.tsx',
  ])('%s', (rel) => {
    const src = fs.readFileSync(path.join(root, rel), 'utf8')
    expect(src).toContain('<VoucherLinesTable')
    expect(src).not.toMatch(/sm:hidden space-y-1\.5/)
    expect(src).not.toMatch(/divide-y divide-border text-sm sm:hidden/)
  })

  it('the verifikat page keeps Swedish heads in both locales', () => {
    const src = fs.readFileSync(path.join(root, 'app/(dashboard)/bookkeeping/[id]/page.tsx'), 'utf8')
    expect(src).toMatch(/<VoucherLinesTable[\s\S]*?\bswedish\b/)
  })

  it('the year-end preview keeps Swedish heads in both locales', () => {
    const src = fs.readFileSync(path.join(root, 'components/bookkeeping/year-end/PreviewStep.tsx'), 'utf8')
    expect(src).toMatch(/<VoucherLinesTable[\s\S]*?\bswedish\b/)
  })
})

/*
 * crm#1232: a 59-character BAS name ("Valutakursvinster på fordringar och
 * skulder av rörelsekarak...") on one unbreakable line made the table about
 * 700px wide in the 640px review panel on /pending, so Debet and Kredit sat
 * behind a hidden sideways scroll. The Konto cell wraps; the amounts stay on
 * one line (a split amount reads as two numbers).
 */
describe('long account names wrap instead of pushing the amounts out', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../VoucherLinesTable.tsx'), 'utf8')
  const bodyCells = [...src.matchAll(/<td(?: translate="no")? className=\{cn\(VTD_CLASS,([^}]*)\)\}>/g)].map((m) => m[1])

  it('the Konto column has neither a fixed width nor nowrap', () => {
    expect(src).not.toMatch(/w-\[180px\]/)
    expect(bodyCells[0]).toBeDefined()
    expect(bodyCells[0]).not.toContain('whitespace-nowrap')
  })

  it('the Debet and Kredit cells stay on one line', () => {
    const amountCells = bodyCells.filter((cls) => cls.includes('tabular-nums'))
    expect(amountCells).toHaveLength(2)
    for (const cls of amountCells) expect(cls).toContain('whitespace-nowrap')
  })
})

/*
 * A page the browser translates swaps the text nodes it translates for its
 * own, while React keeps writing updates into the ones it rendered: a figure
 * that changed in place kept its old value on screen. The figures stay out of
 * translation.
 */
describe('the figures stay out of page translation', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../VoucherLinesTable.tsx'), 'utf8')

  it('marks the Debet, Kredit and Summa cells translate="no"', () => {
    const figureCells = [...src.matchAll(/<td([^>]*?)className=\{cn\((?:VTD_CLASS|TOTAL_TD_CLASS), '[^']*text-right[^']*'\)\}>/g)]
    expect(figureCells).toHaveLength(4)
    for (const [, attributes] of figureCells) expect(attributes).toContain('translate="no"')
  })
})

/*
 * A Beskrivning head stood over an empty column whenever no line had a text
 * of its own (most verifikat): the column shows only when a line has one.
 */
describe('the text column shows only when a line has a text', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../VoucherLinesTable.tsx'), 'utf8')

  it('gates the head, the cells and the spans on one flag', () => {
    expect(src).toContain("const showTextColumn = rows.some(({ line, showText }) => showText || Boolean(line.extra))")
    expect(src).toContain("{showTextColumn && <th className={cn(VTH_CLASS, 'hidden @min-[30rem]:table-cell')}>{head('description')}</th>}")
    // "More rows" and the sum carry a cell per layout: three columns below a
    // 30rem table (Beskrivning under the account), four from it.
    expect(src).toContain("<td colSpan={3} className={cn(VTD_CLASS, 'pr-0 text-center text-muted-foreground', showTextColumn && '@min-[30rem]:hidden')}>")
    expect(src).toContain("<td colSpan={4} className={cn(VTD_CLASS, 'hidden pr-0 text-center text-muted-foreground @min-[30rem]:table-cell')}>")
    expect(src).toContain("<td className={cn(TOTAL_TD_CLASS, NARROW_GAP_CLASS, showTextColumn && '@min-[30rem]:hidden')}>")
    expect(src).toContain("<td colSpan={2} className={cn(TOTAL_TD_CLASS, 'hidden @min-[30rem]:table-cell')}>")
  })
})

/*
 * A phone too narrow for a line on one row ("5410 Förbrukningsinventarier"
 * beside 100 000,00 and 125 000,00 at 360 px): the table stacks
 * (useStackedWhenCramped sets data-stacked), and each line's account and text
 * show across the table in a row of their own above its amounts. Those rows
 * are rendered only once the table was found cramped, so a table that fits
 * (and the server's markup) holds no second copy of its lines; they are for
 * the eye: a screen reader reads the account in the line's own row, beside
 * its amounts, and a row action stays usable where it shows.
 */
describe('a stacked line on a phone', () => {
  // An account with a BAS description gets its tooltip, as in the app.
  const html = renderInLocale(
    createElement(TooltipProvider, null, createElement(VoucherLinesTable, {
      lines: [
        { key: 'a', account_number: '5410', account_name: 'Förbrukningsinventarier', description: 'Leverantörsfaktura R94-BIG-2, Bygg AB', debit_amount: 100000, credit_amount: 0, extra: createElement('button', { type: 'button' }, 'Tagga') },
        { key: 'b', account_number: '2440', account_name: 'Leverantörsskulder', description: null, debit_amount: 0, credit_amount: 100000 },
      ],
      showTotals: true,
    })),
    'sv',
  )
  const src = fs.readFileSync(path.resolve(__dirname, '../VoucherLinesTable.tsx'), 'utf8')

  it('renders no stacked rows before the table is found cramped: each line once', () => {
    expect(html).not.toContain('data-stack-row')
    expect(html.match(/Förbrukningsinventarier/g)).toHaveLength(1)
  })

  // The row a cramped table adds per line, rendered as the table renders it.
  const stackedRow = renderInLocale(
    createElement('table', null, createElement('tbody', null, createElement(StackedLineRow, {
      account: createElement('span', null, '5410 Förbrukningsinventarier'),
      text: 'Leverantörsfaktura R94-BIG-2, Bygg AB',
      extra: createElement('button', { type: 'button' }, 'Tagga'),
    }))),
    'sv',
  )

  it('renders that row only once the table is found cramped', () => {
    expect(src).toContain('const [stackable, setStackable] = useState(false)')
    expect(src).toMatch(/\{stackable && \(\s*<StackedLineRow account=\{account\}/)
  })

  it('gives a cramped line a row across the three phone columns, hidden until stacked, wrapping', () => {
    expect(stackedRow).toMatch(/<tr data-stack-row="" role="presentation" class="hidden group-data-\[stacked\]\/vt:table-row">/)
    const cell = stackedRow.match(/<td colSpan="3" class="([^"]*)"/)?.[1]
    expect(cell).toContain('break-words')
    expect(cell).not.toContain('whitespace-nowrap')
  })

  it('shows the account and the text there only to the eye, the invoice number whole, the row action to everyone', () => {
    expect(stackedRow).toContain('<span aria-hidden="true"><span>5410 Förbrukningsinventarier</span></span>')
    expect(stackedRow).toContain('<span aria-hidden="true">Leverantörsfaktura <span class="whitespace-nowrap">R94-BIG-2</span>, Bygg AB</span>')
    expect(stackedRow).toContain('<span class="ml-2"><button type="button">Tagga</button></span>')
  })

  it('keeps the account readable in the line\'s own row, with its amounts, and its row action out of reach there', () => {
    const own = [...html.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/g)].map((m) => m[2]).find((body) => body.includes('5410'))
    expect(own).toBeDefined()
    expect(own!).toContain('<div class="group-data-[stacked]/vt:sr-only">')
    expect(own!).toMatch(/100\s000,00/u)
    expect(own!).toMatch(/group-data-\[stacked\]\/vt:hidden"><button type="button">Tagga/)
  })
})

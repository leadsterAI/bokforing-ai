/**
 * Danske Bank account export parser (CSV)
 *
 * Danske Bank's netbank exports an account's transactions as CSV, one row per
 * transaction, the columns named in the netbank's language. In Denmark:
 *   "Dato";"Kategori";"Underkategori";"Tekst";"Beløb";"Saldo";"Status";"Afstemt"
 * and in Norway Dato, Tekst, Beløp and Avstemt. An account without the
 * netbank's budget categories has no Kategori and Underkategori. The same
 * columns under Swedish names (Datum, Text, Belopp, Saldo, Status, Avstämt)
 * are read as well.
 *
 * Format: semicolon-delimited with every field quoted; the export dialog also
 *   offers a comma, so the delimiter is sniffed from the header line.
 * Amounts: decimal comma, a point grouping thousands ("-1.234,56"), negative
 *   is money out. The mark is read from the file's own amounts.
 * Date: DD.MM.YYYY, or YYYY-MM-DD.
 * Encoding: Windows-1252 without a BOM (decodeFileContent reads it).
 *
 * Status: Udført (Utført, Utförd) is booked and read. Venter (Väntar) has not
 * happened yet and Slettet (Raderad) never will: both are left out on
 * purpose. Saldo, the balance after the row, is empty on every row that is not
 * booked, so a status the bank has not used before is read when its row has a
 * balance and left unread when it has none. Afstemt is the netbank's own
 * reconciliation mark and Kategori its budget category: neither is read.
 */

import type { BankFileFormat, BankFileParseIssue, BankFileParseResult, ParsedBankTransaction } from '../types'
import { prepareContent } from '../../shared/encoding'
import { normalizeDate } from '../date-utils'
import {
  cutFileResult,
  emptyParseResult,
  headerLikeCells,
  nonEmptyLines,
  normalizeHeader,
  parsedFileResult,
  rowsUnderHeader,
  sniffDelimiter,
  splitCells,
  type ExpectedColumns,
} from '../columns'
import { inferDecimalMark, parseSwedishAmount, roundOre } from '@/lib/money'

const FORMAT_ID = 'danske_bank' as const
const FORMAT_NAME = 'Danske Bank'

/** How many lines a title row may push the header down. */
const HEADER_SCAN_LINES = 10

/** Each column's labels as normalizeHeader writes them: it drops accents (Avstämt is avstamt) and keeps ø, a letter of its own. */
const LABELS = {
  date: ['dato', 'datum'],
  text: ['tekst', 'text'],
  amount: ['beløb', 'beløp', 'belopp'],
  balance: ['saldo'],
  status: ['status'],
  reconciled: ['afstemt', 'avstemt', 'avstamt'],
} as const

type Column = keyof typeof LABELS
type DanskeColumns = Record<Column, number>

/** The columns that make a header Danske Bank's: the reconciliation mark is in no other bank's file. */
const REQUIRED: Column[] = ['date', 'text', 'amount', 'status', 'reconciled']

/** REQUIRED as the refusal names it. */
export const DANSKE_BANK_EXPECTED_COLUMNS: ExpectedColumns = {
  date: ['Dato', 'Datum'],
  amount: ['Beløb', 'Belopp'],
  required: [['Tekst', 'Text'], ['Status'], ['Afstemt', 'Avstämt']],
  optional: ['Saldo'],
}

/** Booked: read. Statuses as normalizeHeader writes them. */
const BOOKED = new Set(['udført', 'utført', 'utford', 'utfort'])
/** Not booked yet: left out on purpose. */
const WAITING = new Set(['venter', 'vantar', 'vantande'])
/** Deleted, never to be booked: left out on purpose. */
const DELETED = new Set(['slettet', 'raderad', 'borttagen'])

interface DanskeHeader {
  /** Index of the header among the file's non-empty lines. */
  lineIndex: number
  delimiter: string
  columns: DanskeColumns
}

function columnsOf(cells: string[]): DanskeColumns | null {
  const headers = cells.map(normalizeHeader)
  const columns = Object.fromEntries(
    (Object.keys(LABELS) as Column[]).map((column) => [
      column,
      headers.findIndex((header) => (LABELS[column] as readonly string[]).includes(header)),
    ]),
  ) as DanskeColumns
  return REQUIRED.every((column) => columns[column] !== -1) ? columns : null
}

function findHeader(lines: string[]): DanskeHeader | null {
  for (let lineIndex = 0; lineIndex < Math.min(lines.length, HEADER_SCAN_LINES); lineIndex++) {
    const delimiter = sniffDelimiter(lines[lineIndex])
    const columns = columnsOf(splitCells(lines[lineIndex], delimiter))
    if (columns) return { lineIndex, delimiter, columns }
  }
  return null
}

/** A file whose header names none of the columns: refused with the columns it has and the ones the format needs. */
function unrecognized(content: string): BankFileParseResult {
  return emptyParseResult(
    FORMAT_ID,
    FORMAT_NAME,
    { row: 1, message: 'Kunde inte hitta Danske Banks kolumner (Dato, Tekst, Beløb, Status, Afstemt)', severity: 'error' },
    { found: headerLikeCells(prepareContent(content)), expected: DANSKE_BANK_EXPECTED_COLUMNS },
  )
}

export const danskeBankFormat: BankFileFormat = {
  id: FORMAT_ID,
  name: FORMAT_NAME,
  description: 'Danske Bank account export, CSV (Danish, Norwegian or Swedish column names)',
  fileExtensions: ['.csv', '.txt'],

  detect: (content) => findHeader(nonEmptyLines(content)) !== null,

  parse(content: string): BankFileParseResult {
    const lines = nonEmptyLines(content)
    const header = findHeader(lines)
    if (!header) return unrecognized(content)
    const { columns } = header
    const dataRows = rowsUnderHeader(lines, header.lineIndex, header.delimiter)
    if (!dataRows) return cutFileResult(FORMAT_ID, FORMAT_NAME)
    const at = (row: string[], index: number) => (index >= 0 ? (row[index] ?? '').trim() : '')

    // One decimal mark for the file, read from its amounts and balances; the
    // bank's own is the comma.
    const decimalMark = inferDecimalMark(dataRows.flatMap((row) => [at(row, columns.amount), at(row, columns.balance)])) ?? ','

    const transactions: ParsedBankTransaction[] = []
    const issues: BankFileParseIssue[] = []
    const statusesRead = new Set<string>()
    let skippedRows = 0

    dataRows.forEach((row, index) => {
      // Numbered as the file's lines: any title rows, the header, then the data.
      const rowNumber = header.lineIndex + index + 2
      const skip = (message: string, severity: BankFileParseIssue['severity']) => {
        issues.push({ row: rowNumber, message, severity })
        skippedRows++
      }

      const statusCell = at(row, columns.status)
      const status = normalizeHeader(statusCell)
      const balanceCell = at(row, columns.balance)
      if (WAITING.has(status)) {
        skip(`Inte bokförd hos Danske Bank än (${statusCell}), hoppas över`, 'info')
        return
      }
      if (DELETED.has(status)) {
        skip(`Borttagen hos Danske Bank (${statusCell}), hoppas över`, 'info')
        return
      }
      if (!BOOKED.has(status)) {
        if (balanceCell === '') {
          skip(
            statusCell
              ? `Okänd status hos Danske Bank (${statusCell}) och inget saldo. Raden lästes inte.`
              : 'Ingen status och inget saldo. Raden lästes inte.',
            'warning',
          )
          return
        }
        // Only a booked row has a balance: read, and said once per status.
        if (!statusesRead.has(status)) {
          statusesRead.add(status)
          issues.push({
            row: rowNumber,
            message: statusCell
              ? `Status ${statusCell} lästes som bokförd, eftersom raden har ett saldo`
              : 'En rad utan status lästes som bokförd, eftersom den har ett saldo',
            severity: 'info',
          })
        }
      }

      const rawDate = at(row, columns.date)
      const date = normalizeDate(rawDate)
      if (!date) {
        skip(`Ogiltigt datum: ${rawDate}`, 'warning')
        return
      }
      const amountCell = at(row, columns.amount)
      const amount = parseSwedishAmount(amountCell, decimalMark)
      if (amount === null) {
        skip(`Ogiltigt belopp: ${amountCell}`, 'warning')
        return
      }
      if (amount === 0) {
        // Nothing moved on the account: left out on purpose, not unread.
        skip('Belopp 0, hoppas över', 'info')
        return
      }

      transactions.push({
        date,
        description: at(row, columns.text) || FORMAT_NAME,
        amount: roundOre(amount),
        // The file states none: the row takes its account's currency.
        currency: null,
        balance: parseSwedishAmount(balanceCell, decimalMark),
        reference: null,
        counterparty: null,
      })
    })

    return parsedFileResult(FORMAT_ID, FORMAT_NAME, transactions, issues, { total: dataRows.length, skipped: skippedRows })
  },
}

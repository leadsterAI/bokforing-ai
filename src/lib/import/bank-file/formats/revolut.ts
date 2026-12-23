/**
 * Revolut transaction statement parser (Business and personal accounts), CSV
 * or Excel
 *
 * Revolut Business gives a transaction statement under Home → ⋯ →
 * Statements → Transaction statement, filtered by account, card or currency,
 * as PDF or CSV: one row per movement, with the header
 *   Date started (UTC), Date completed (UTC), ID, Type, State, Description,
 *   Reference, Payer, Card number, Orig currency, Orig amount,
 *   Payment currency, Amount, Fee, Balance, Account, Beneficiary account
 *   number, Beneficiary sort code or routing number, Beneficiary IBAN,
 *   Beneficiary BIC
 * Older exports have no State and newer ones add columns. Revolut writes the
 * times in UTC and, once a local time is set in its Appearance settings, a
 * second pair of date columns in that zone ("Date completed
 * (Europe/Stockholm)"). A personal account's export has Type, Product,
 * Started Date, Completed Date, Description, Amount, Fee, Currency, State,
 * Balance. An account statement per currency as camt.053 XML is read by
 * camt053.ts.
 *
 * Format: the delimiter is sniffed from the header line; Excel reaches this
 * parser as semicolon text with a decimal comma (../workbook.ts). The decimal
 * mark is read from the amount cells themselves.
 *
 * Columns read:
 *   date          The day the movement completed, on the Swedish calendar: a
 *                 local date column when the export has one, as written; a
 *                 UTC time is moved to Stockholm (bankBookingDay: 23:30 UTC
 *                 on 31 December is 1 January). The personal export names no
 *                 zone and is taken as written. A completed row without its
 *                 completion time takes the day it started.
 *   amount        Amount, signed by Revolut (negative is money out), in the
 *                 Payment currency (Currency in the personal export).
 *   fee           Fee is charged on top of Amount: Balance is after both. A
 *                 fee becomes its own row, "Revolut avgift", as a Wise fee
 *                 does, so the cost is booked on its own.
 *   balance       Balance; on the movement's own row, the balance before its fee.
 *   description   Description, then Reference.
 *   counterparty  Payer; on a card row, the merchant (Description).
 *   other currency Orig amount in Orig currency, when the payment was made in
 *                 another currency than the account's.
 *   stable id     ID with the row's currency: an exchange is a row in each
 *                 currency, and an overlapping export imports each row once
 *                 (parser.ts).
 *
 * Left out on purpose: rows still CREATED or PENDING (a later export has them
 * completed) and DECLINED, FAILED or REVERTED ones (no money moved). A state
 * Revolut has not used before is not guessed: the row is left unread and the
 * preview says so. A file holding two Revolut accounts in one currency is
 * read, with a warning: the import keeps one account per currency, so their
 * rows land together.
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
import { bankBookingDay } from '@/lib/dates/iso'
import { inferDecimalMark, parseSwedishAmount, roundOre } from '@/lib/money'

const FORMAT_ID = 'revolut' as const
const FORMAT_NAME = 'Revolut'

/** How many lines a title row may push the header down. */
const HEADER_SCAN_LINES = 10

/**
 * Each column's labels as normalizeHeader writes them, the first found
 * winning. The date columns are found by dateColumn: their zone varies.
 */
const LABELS = {
  id: ['id'],
  type: ['type'],
  state: ['state'],
  description: ['description'],
  reference: ['reference'],
  payer: ['payer'],
  origCurrency: ['orig currency'],
  origAmount: ['orig amount'],
  currency: ['payment currency', 'currency'],
  amount: ['amount'],
  fee: ['fee'],
  feeCurrency: ['fee currency'],
  balance: ['balance'],
  account: ['account', 'product'],
  iban: ['beneficiary iban'],
} as const

type Column = keyof typeof LABELS
type RevolutColumns = Record<Column, number>

/** The columns that make a header Revolut's, besides a completion date: together they name no bank's file. */
const REQUIRED: Column[] = ['type', 'description', 'currency', 'amount']

/** REQUIRED as the refusal names it. */
export const REVOLUT_EXPECTED_COLUMNS: ExpectedColumns = {
  date: ['Date completed (UTC)', 'Completed Date'],
  amount: ['Amount'],
  required: [['Payment currency', 'Currency'], ['Description'], ['Type']],
  optional: ['State', 'ID', 'Fee', 'Balance', 'Reference', 'Payer', 'Orig amount', 'Orig currency'],
}

/** A date column, and whether its times are UTC. */
interface DateColumn {
  index: number
  utc: boolean
}

interface RevolutHeader {
  /** Index of the header among the file's non-empty lines. */
  lineIndex: number
  delimiter: string
  columns: RevolutColumns
  completed: DateColumn
  started: DateColumn | null
}

function indexOf(headers: string[], labels: readonly string[]): number {
  for (const label of labels) {
    const index = headers.indexOf(label)
    if (index !== -1) return index
  }
  return -1
}

/**
 * The date column of one kind ("date completed (utc)" in the Business export,
 * "completed date" in the personal one), the local one first: a Swedish
 * company's day is the Swedish one, and a UTC time is only moved there when
 * the export has no local column. A Business label without a zone is UTC,
 * Revolut's default.
 */
function dateColumn(headers: string[], business: string, personal: string): DateColumn | null {
  const found: DateColumn[] = []
  headers.forEach((header, index) => {
    if (header === personal) {
      found.push({ index, utc: false })
    } else if (header === business || header.startsWith(`${business} (`)) {
      const zone = /\(([^)]*)\)$/.exec(header)?.[1]?.trim()
      found.push({ index, utc: zone === undefined || zone === 'utc' })
    }
  })
  return found.find((column) => !column.utc) ?? found[0] ?? null
}

function headerOf(cells: string[]): Omit<RevolutHeader, 'lineIndex' | 'delimiter'> | null {
  const headers = cells.map(normalizeHeader)
  const columns = Object.fromEntries(
    (Object.keys(LABELS) as Column[]).map((column) => [column, indexOf(headers, LABELS[column])]),
  ) as RevolutColumns
  if (!REQUIRED.every((column) => columns[column] !== -1)) return null
  const completed = dateColumn(headers, 'date completed', 'completed date')
  if (!completed) return null
  return { columns, completed, started: dateColumn(headers, 'date started', 'started date') }
}

function findHeader(lines: string[]): RevolutHeader | null {
  for (let lineIndex = 0; lineIndex < Math.min(lines.length, HEADER_SCAN_LINES); lineIndex++) {
    const delimiter = sniffDelimiter(lines[lineIndex])
    const header = headerOf(splitCells(lines[lineIndex], delimiter))
    if (header) return { lineIndex, delimiter, ...header }
  }
  return null
}

/** A date and a time without a zone, as Revolut writes them. */
const ZONELESS_TIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}([.,]\d+)?)?$/

/** The Swedish calendar day of a date cell, or null. */
function dayOf(cell: string, utc: boolean): string | null {
  const text = cell.trim()
  if (!text) return null
  // A UTC time carries no zone in the cell, only in its column's name: state
  // it, so the day is the one the time fell on in Stockholm.
  const stated = utc && ZONELESS_TIME.test(text) ? `${text}Z` : text
  return bankBookingDay(stated) ?? normalizeDate(text.split(/[ T]/)[0])
}

const CURRENCY = /^[A-Z]{3}$/
const IBAN = /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/

/** States whose rows moved no money, or none yet: left out on purpose. */
const LEFT_OUT: Record<string, string> = {
  CREATED: 'Inte slutförd hos Revolut än (CREATED), hoppas över',
  PENDING: 'Inte slutförd hos Revolut än (PENDING), hoppas över',
  DECLINED: 'Nekad hos Revolut, inga pengar flyttades (DECLINED), hoppas över',
  FAILED: 'Misslyckades hos Revolut, inga pengar flyttades (FAILED), hoppas över',
  REVERTED: 'Återförd hos Revolut, inga pengar flyttades (REVERTED), hoppas över',
}

/** A file whose header names none of the columns: refused with the columns it has and the ones the format needs. */
function unrecognized(content: string): BankFileParseResult {
  return emptyParseResult(
    FORMAT_ID,
    FORMAT_NAME,
    { row: 1, message: 'Kunde inte hitta Revoluts kolumner (Date completed, Amount, Payment currency, Description, Type)', severity: 'error' },
    { found: headerLikeCells(prepareContent(content)), expected: REVOLUT_EXPECTED_COLUMNS },
  )
}

export const revolutFormat: BankFileFormat = {
  id: FORMAT_ID,
  name: FORMAT_NAME,
  description: 'Revolut transaction statement, CSV or Excel (Business and personal accounts)',
  fileExtensions: ['.csv', '.xls', '.xlsx'],

  detect: (content) => findHeader(nonEmptyLines(content)) !== null,

  parse(content: string): BankFileParseResult {
    const lines = nonEmptyLines(content)
    const header = findHeader(lines)
    if (!header) return unrecognized(content)
    const { columns, delimiter, completed, started } = header
    const dataRows = rowsUnderHeader(lines, header.lineIndex, delimiter)
    if (!dataRows) return cutFileResult(FORMAT_ID, FORMAT_NAME)
    const at = (row: string[], index: number) => (index >= 0 ? (row[index] ?? '').trim() : '')

    // One decimal mark for the file, read from its amount cells. A CSV that
    // proves none (whole amounts only) is read by its delimiter: a comma file
    // writes a point, a semicolon file (and the Excel text) a comma.
    const decimalMark =
      inferDecimalMark(
        dataRows.flatMap((row) => [at(row, columns.amount), at(row, columns.fee), at(row, columns.balance), at(row, columns.origAmount)]),
      ) ?? (delimiter === ',' ? '.' : ',')

    const transactions: ParsedBankTransaction[] = []
    const issues: BankFileParseIssue[] = []
    const keysSeen = new Map<string, number>()
    const accountsByCurrency = new Map<string, Set<string>>()
    let skippedRows = 0

    dataRows.forEach((row, index) => {
      // Numbered as the file's lines: any title rows, the header, then the data.
      const rowNumber = header.lineIndex + index + 2
      const skip = (message: string, severity: BankFileParseIssue['severity']) => {
        issues.push({ row: rowNumber, message, severity })
        skippedRows++
      }

      if (columns.state !== -1) {
        const state = at(row, columns.state).toUpperCase()
        if (state !== 'COMPLETED') {
          if (LEFT_OUT[state]) skip(LEFT_OUT[state], 'info')
          else skip(`Okänd status hos Revolut: ${at(row, columns.state) || 'tom'}. Raden lästes inte.`, 'warning')
          return
        }
      }

      const completedCell = at(row, completed.index)
      if (completedCell === '' && columns.state === -1) {
        // Without a State column, a row with no completion time has not completed.
        skip('Inte slutförd hos Revolut än (inget slutdatum), hoppas över', 'info')
        return
      }
      const startedCell = started ? at(row, started.index) : ''
      const date = completedCell
        ? dayOf(completedCell, completed.utc)
        : started
          ? dayOf(startedCell, started.utc)
          : null
      if (!date) {
        skip(`Ogiltigt datum: ${completedCell || startedCell}`, 'warning')
        return
      }

      const amountCell = at(row, columns.amount)
      const amount = parseSwedishAmount(amountCell, decimalMark)
      if (amount === null) {
        skip(`Ogiltigt belopp: ${amountCell}`, 'warning')
        return
      }
      const currency = at(row, columns.currency).toUpperCase()
      if (!CURRENCY.test(currency)) {
        skip(`Saknar valuta: ${at(row, columns.currency)}`, 'warning')
        return
      }
      const feeCell = at(row, columns.fee)
      const fee = feeCell === '' ? 0 : parseSwedishAmount(feeCell, decimalMark)
      if (amount === 0 && !fee) {
        // Nothing moved on the account: left out on purpose, not unread.
        skip('Belopp 0, hoppas över', 'info')
        return
      }

      const account = at(row, columns.account)
      if (account) {
        const accounts = accountsByCurrency.get(currency) ?? new Set<string>()
        accounts.add(account)
        accountsByCurrency.set(currency, accounts)
      }

      const text = at(row, columns.description)
      const reference = at(row, columns.reference)
      const type = at(row, columns.type)
      const parts = [text || reference || type || FORMAT_NAME]
      if (reference && !parts[0].includes(reference)) parts.push(reference)
      const description = parts.join(' - ')
      const payer = at(row, columns.payer)
      const counterparty = payer || (type.toUpperCase().startsWith('CARD') ? text : '') || null
      const iban = at(row, columns.iban).replace(/\s/g, '').toUpperCase()

      const balance = parseSwedishAmount(at(row, columns.balance), decimalMark)
      const feeCurrencyCell = at(row, columns.feeCurrency).toUpperCase()
      const feeCurrency = CURRENCY.test(feeCurrencyCell) ? feeCurrencyCell : currency
      const feeAmount = fee ? roundOre(-Math.abs(fee)) : 0
      // Balance is after the fee too: the movement's own row stands before it.
      const balanceBeforeFee = balance !== null && feeAmount !== 0 && feeCurrency === currency ? roundOre(balance - feeAmount) : balance

      const origCurrency = at(row, columns.origCurrency).toUpperCase()
      const origAmount = parseSwedishAmount(at(row, columns.origAmount), decimalMark)
      const instructed =
        CURRENCY.test(origCurrency) && origCurrency !== currency && origAmount !== null && origAmount !== 0 && amount !== 0
          ? { instructed_amount: roundOre(Math.sign(amount) * Math.abs(origAmount)), instructed_currency: origCurrency }
          : {}

      // ID and currency, numbered should the file ever repeat the pair.
      const id = at(row, columns.id)
      let key: string | undefined
      if (id) {
        const base = `${id}:${currency}`
        const seen = (keysSeen.get(base) ?? 0) + 1
        keysSeen.set(base, seen)
        key = seen === 1 ? base : `${base}#${seen}`
      }

      if (amount !== 0) {
        transactions.push({
          date,
          description,
          amount: roundOre(amount),
          currency,
          balance: balanceBeforeFee,
          reference: reference || null,
          counterparty,
          counterparty_iban: IBAN.test(iban) ? iban : null,
          provider_transaction_id: id || null,
          ...instructed,
          // The stable key the external id is made of (parser.ts).
          raw_line: key,
        })
      }

      if (fee === null) {
        issues.push({ row: rowNumber, message: `Ogiltig avgift: ${feeCell}`, severity: 'warning' })
      } else if (feeAmount !== 0) {
        // Fees are a real cost: their own row, so the cost lands on its own
        // for booking and the balance ties out.
        transactions.push({
          date,
          description: `Revolut avgift (${description})`,
          amount: feeAmount,
          currency: feeCurrency,
          balance: feeCurrency === currency ? balance : null,
          reference: reference || null,
          counterparty: FORMAT_NAME,
          raw_line: key ? `${key}-fee` : undefined,
        })
      }
    })

    for (const [currency, accounts] of accountsByCurrency) {
      if (accounts.size < 2) continue
      issues.push({
        row: 0,
        message: `Filen har flera Revolut-konton i ${currency} (${[...accounts].join(', ')}). Deras rader hamnar på samma konto här. Exportera ett konto i taget om de ska hållas isär.`,
        severity: 'warning',
      })
    }

    return parsedFileResult(FORMAT_ID, FORMAT_NAME, transactions, issues, { total: dataRows.length, skipped: skippedRows })
  },
}

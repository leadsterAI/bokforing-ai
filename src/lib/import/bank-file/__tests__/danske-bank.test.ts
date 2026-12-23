/**
 * Danske Bank's account export: "Dato";"Kategori";"Underkategori";"Tekst";
 * "Beløb";"Saldo";"Status";"Afstemt", quoted, semicolon-delimited, in
 * Windows-1252, and the same columns under Norwegian and Swedish names.
 * Synthetic rows only.
 */
import { describe, it, expect } from 'vitest'
import { detectFileFormat, parseBankFile, unreadRows } from '../parser'
import { decodeFileContent } from '../../shared/encoding'
import { getAllFormats } from '../formats'

const DANISH = [
  '"Dato";"Kategori";"Underkategori";"Tekst";"Beløb";"Saldo";"Status";"Afstemt"',
  '"14.11.2026";"";"";"Testkunde ApS";"12.500,00";"14.700,00";"Udført";"Nej"',
  '"15.11.2026";"Bolig";"Husleje";"Testudlejer A/S";"-9.800,00";"4.900,00";"Udført";"Nej"',
  '"16.11.2026";"Mad";"Supermarked";" Testbutik";"-234,56";"4.665,44";"Udført";"Nej"',
  '"17.11.2026";"Mad";"Café";"Testcafé";"-45,00";"";"Venter";"Nej"',
  '"17.11.2026";"Mad";"Café";"Testcafé";"-45,00";"";"Slettet";"Nej"',
].join('\r\n')

/** The file as the bank writes it: Windows-1252 bytes, no BOM. */
function windows1252(text: string): ArrayBuffer {
  return Uint8Array.from(Buffer.from(text, 'latin1')).buffer
}

const rowsOf = (content: string) =>
  parseBankFile(content, 'Konto-1234567890-20261117.csv').transactions.map((t) => [t.date, t.description, t.amount, t.currency, t.balance])

describe('Danske Bank: the account export', () => {
  it('is recognized from the bytes the bank writes, without a column mapping', () => {
    const decoded = decodeFileContent(windows1252(DANISH))
    expect(decoded.split('\n')[0]).toContain('"Beløb"')
    expect(detectFileFormat(decoded, 'Konto-1234567890-20261117.csv')?.id).toBe('danske_bank')
  })

  it('reads every booked row with its balance, in the account’s own currency', () => {
    const result = parseBankFile(DANISH, 'Konto-1234567890-20261117.csv')
    expect(result.format).toBe('danske_bank')
    expect(rowsOf(DANISH)).toEqual([
      ['2026-11-14', 'Testkunde ApS', 12500, null, 14700],
      ['2026-11-15', 'Testudlejer A/S', -9800, null, 4900],
      ['2026-11-16', 'Testbutik', -234.56, null, 4665.44],
    ])
    expect(result.stats).toEqual({
      total_rows: 5,
      parsed_rows: 3,
      skipped_rows: 2,
      total_income: 12500,
      total_expenses: -10034.56,
    })
  })

  it('leaves waiting and deleted rows out on purpose, not as unread rows', () => {
    const result = parseBankFile(DANISH, 'Konto-1234567890-20261117.csv')
    expect(unreadRows(result)).toEqual([])
    expect(result.issues).toEqual([
      { row: 5, message: 'Inte bokförd hos Danske Bank än (Venter), hoppas över', severity: 'info' },
      { row: 6, message: 'Borttagen hos Danske Bank (Slettet), hoppas över', severity: 'info' },
    ])
  })

  it('reads an account without budget categories, and a comma-delimited export', () => {
    const plain = [
      '"Dato";"Tekst";"Beløb";"Saldo";"Status";"Afstemt"',
      '"14.11.2026";"Testkunde ApS";"12.500,00";"14.700,00";"Udført";"Nej"',
    ].join('\n')
    const comma = [
      '"Dato","Kategori","Underkategori","Tekst","Beløb","Saldo","Status","Afstemt"',
      '"14.11.2026","","","Testkunde ApS","12.500,00","14.700,00","Udført","Nej"',
    ].join('\n')
    for (const content of [plain, comma]) {
      expect(detectFileFormat(content, 'konto.csv')?.id).toBe('danske_bank')
      expect(rowsOf(content)).toEqual([['2026-11-14', 'Testkunde ApS', 12500, null, 14700]])
    }
  })

  it('reads the Norwegian column names', () => {
    const norwegian = [
      '"Dato";"Kategori";"Underkategori";"Tekst";"Beløp";"Saldo";"Status";"Avstemt"',
      '"14.11.2026";"";"";"Testkunde AS";"12.500,00";"14.700,00";"Utført";"Nei"',
    ].join('\n')
    expect(detectFileFormat(norwegian, 'konto.csv')?.id).toBe('danske_bank')
    expect(rowsOf(norwegian)).toEqual([['2026-11-14', 'Testkunde AS', 12500, null, 14700]])
  })
})

describe('Danske Bank: the same columns under Swedish names', () => {
  const SWEDISH = [
    '"Datum";"Kategori";"Underkategori";"Text";"Belopp";"Saldo";"Status";"Avstämt"',
    '"2026-11-14";"";"";"Testkund AB";"12 500,00";"14 700,00";"Utförd";"Nej"',
    '"2026-11-15";"";"";"Testhyresvärd AB";"-9 800,00";"4 900,00";"Klar";"Nej"',
    '"2026-11-16";"";"";"Testbutik";"-234,56";"4 665,44";"Klar";"Nej"',
    '"2026-11-17";"";"";"Testkafé";"-45,00";"";"Väntar";"Nej"',
    '"2026-11-17";"";"";"Testkiosk";"-20,00";"";"Reserverat";"Nej"',
  ].join('\n')

  it('is recognized ahead of Nordea Företag, whose header check also claims Datum, Text and Belopp', () => {
    const others = getAllFormats().filter((format) => format.id !== 'danske_bank' && format.detect(SWEDISH, 'konto.csv'))
    expect(others.map((format) => format.id)).toEqual(['nordea_business'])
    expect(detectFileFormat(SWEDISH, 'konto.csv')?.id).toBe('danske_bank')
  })

  it('reads a status the bank has not used before when its row has a balance, once said, and leaves it unread without one', () => {
    const result = parseBankFile(SWEDISH, 'konto.csv')
    expect(rowsOf(SWEDISH)).toEqual([
      ['2026-11-14', 'Testkund AB', 12500, null, 14700],
      ['2026-11-15', 'Testhyresvärd AB', -9800, null, 4900],
      ['2026-11-16', 'Testbutik', -234.56, null, 4665.44],
    ])
    expect(result.issues).toEqual([
      { row: 3, message: 'Status Klar lästes som bokförd, eftersom raden har ett saldo', severity: 'info' },
      { row: 5, message: 'Inte bokförd hos Danske Bank än (Väntar), hoppas över', severity: 'info' },
      { row: 6, message: 'Okänd status hos Danske Bank (Reserverat) och inget saldo. Raden lästes inte.', severity: 'warning' },
    ])
    expect(unreadRows(result)).toHaveLength(1)
  })
})

/**
 * Revolut's transaction statement as CSV: the Business export (Date started
 * (UTC), Date completed (UTC), ID, Type, State, ... Payment currency, Amount,
 * Fee, Balance, Account) and a personal account's (Type, Product, Started
 * Date, Completed Date, Description, Amount, Fee, Currency, State, Balance).
 * Synthetic rows only.
 */
import { describe, it, expect } from 'vitest'
import { detectFileFormat, fileWarnings, parseBankFile, toRawTransaction, unreadRows } from '../parser'

const HEADER = [
  'Date started (UTC)', 'Date completed (UTC)', 'ID', 'Type', 'State', 'Description', 'Reference', 'Payer',
  'Card number', 'Orig currency', 'Orig amount', 'Payment currency', 'Amount', 'Fee', 'Balance', 'Account',
  'Beneficiary account number', 'Beneficiary sort code or routing number', 'Beneficiary IBAN', 'Beneficiary BIC',
].join(',')

const BUSINESS = [
  HEADER,
  // An incoming transfer.
  '2026-11-02 09:00:00,2026-11-02 09:00:04,tx-0001,TRANSFER,COMPLETED,From Testkund AB,Faktura 1042,Testkund AB,,SEK,12500.00,SEK,12500.00,0.00,62500.00,Main,,,,',
  // An outgoing transfer with a fee on top: the balance is after both.
  '2026-11-03 10:15:00,2026-11-03 10:15:30,tx-0002,TRANSFER,COMPLETED,To Testleverantör AB,Order 77,,,SEK,-8000.00,SEK,-8000.00,5.00,54495.00,Main,,,SE45 5000 0000 0583 9825 7466,ESSESESS',
  // A card purchase made in euros, paid from the kronor account.
  '2026-11-04 14:30:00,2026-11-04 14:30:12,tx-0003,CARD_PAYMENT,COMPLETED,Testhotell Berlin,,,*4521,EUR,-120.00,SEK,-1385.40,0.00,53109.60,Main,,,,',
  // Pending, declined and reverted: no money moved.
  '2026-11-05 08:00:00,,tx-0004,CARD_PAYMENT,PENDING,Testkafé,,,*4521,SEK,-45.00,SEK,-45.00,0.00,,Main,,,,',
  '2026-11-05 08:10:00,,tx-0005,CARD_PAYMENT,DECLINED,Testkafé,,,*4521,SEK,-45.00,SEK,-45.00,0.00,,Main,,,,',
  '2026-11-05 08:20:00,2026-11-05 08:20:01,tx-0006,CARD_PAYMENT,REVERTED,Testkafé,,,*4521,SEK,-45.00,SEK,-45.00,0.00,,Main,,,,',
  // 23:30 UTC on 30 November is 00:30 on 1 December in Stockholm.
  '2026-11-30 23:30:00,2026-11-30 23:30:05,tx-0007,CARD_PAYMENT,COMPLETED,Nattbutiken Test,,,*4521,SEK,-99.00,SEK,-99.00,0.00,53010.60,Main,,,,',
].join('\n')

const rowsOf = (content: string) =>
  parseBankFile(content, 'transaction-statement.csv').transactions.map((t) => [t.date, t.description, t.amount, t.currency, t.balance])

describe('Revolut Business: the transaction statement as CSV', () => {
  it('is recognized without a column mapping', () => {
    expect(detectFileFormat(BUSINESS, 'transaction-statement.csv')?.id).toBe('revolut')
  })

  it('reads each completed row on its Swedish day, with its fee as a row of its own', () => {
    const result = parseBankFile(BUSINESS, 'transaction-statement.csv')
    expect(result.format).toBe('revolut')
    expect(rowsOf(BUSINESS)).toEqual([
      ['2026-11-02', 'From Testkund AB - Faktura 1042', 12500, 'SEK', 62500],
      ['2026-11-03', 'To Testleverantör AB - Order 77', -8000, 'SEK', 54500],
      ['2026-11-03', 'Revolut avgift (To Testleverantör AB - Order 77)', -5, 'SEK', 54495],
      ['2026-11-04', 'Testhotell Berlin', -1385.4, 'SEK', 53109.6],
      ['2026-12-01', 'Nattbutiken Test', -99, 'SEK', 53010.6],
    ])
    expect(result.stats).toEqual({
      total_rows: 7,
      parsed_rows: 5,
      skipped_rows: 3,
      total_income: 12500,
      total_expenses: -9489.4,
    })
  })

  it('leaves pending, declined and reverted rows out on purpose, not as unread rows', () => {
    const result = parseBankFile(BUSINESS, 'transaction-statement.csv')
    expect(unreadRows(result)).toEqual([])
    expect(result.issues.map((issue) => [issue.row, issue.severity])).toEqual([
      [5, 'info'],
      [6, 'info'],
      [7, 'info'],
    ])
  })

  it('keeps the payer, the merchant, the beneficiary IBAN and the amount in the other currency', () => {
    const [incoming, outgoing, fee, card] = parseBankFile(BUSINESS, 'transaction-statement.csv').transactions
    expect(incoming).toMatchObject({ counterparty: 'Testkund AB', reference: 'Faktura 1042', provider_transaction_id: 'tx-0001' })
    expect(outgoing).toMatchObject({ counterparty: null, counterparty_iban: 'SE4550000000058398257466' })
    expect(fee).toMatchObject({ counterparty: 'Revolut' })
    expect(fee.provider_transaction_id).toBeUndefined()
    expect(card).toMatchObject({ counterparty: 'Testhotell Berlin', instructed_amount: -120, instructed_currency: 'EUR' })
    expect(incoming.instructed_amount).toBeUndefined()
  })

  it('imports a row once when two exports overlap: its external id is the Revolut id and currency', () => {
    const first = parseBankFile(BUSINESS, 'transaction-statement.csv').transactions
    const overlap = parseBankFile([HEADER, BUSINESS.split('\n')[2]].join('\n'), 'transaction-statement-2.csv').transactions
    expect(overlap.map((t, i) => toRawTransaction(t, 'revolut', i).external_id)).toEqual(['revolut_tx-0002:SEK', 'revolut_tx-0002:SEK-fee'])
    expect(toRawTransaction(first[1], 'revolut', 1)).toMatchObject({ external_id: 'revolut_tx-0002:SEK', import_source: 'csv_revolut' })
  })

  it('reads an exchange as a row in each currency, kept apart even when both carry one id', () => {
    const exchange = [
      HEADER,
      '2026-11-06 08:00:00,2026-11-06 08:00:05,tx-0010,EXCHANGE,COMPLETED,Exchanged to EUR,,,,SEK,-11500.00,SEK,-11500.00,0.00,41510.60,Main,,,,',
      '2026-11-06 08:00:00,2026-11-06 08:00:05,tx-0010,EXCHANGE,COMPLETED,Exchanged from SEK,,,,SEK,11500.00,EUR,1000.00,0.00,1000.00,Main,,,,',
    ].join('\n')
    const result = parseBankFile(exchange, 'transaction-statement.csv')
    expect(rowsOf(exchange)).toEqual([
      ['2026-11-06', 'Exchanged to EUR', -11500, 'SEK', 41510.6],
      ['2026-11-06', 'Exchanged from SEK', 1000, 'EUR', 1000],
    ])
    expect(result.transactions.map((t, i) => toRawTransaction(t, 'revolut', i).external_id)).toEqual([
      'revolut_tx-0010:SEK',
      'revolut_tx-0010:EUR',
    ])
    expect(result.transactions[1]).toMatchObject({ instructed_amount: 11500, instructed_currency: 'SEK' })
    expect(fileWarnings(result)).toEqual([])
  })

  it('takes the local date column as written when the export has one', () => {
    const local = [
      'Date started (UTC),Date completed (UTC),Date started (Europe/Stockholm),Date completed (Europe/Stockholm),ID,Type,State,Description,Reference,Payer,Card number,Orig currency,Orig amount,Payment currency,Amount,Fee,Balance,Account',
      '2026-12-31 23:10:00,2026-12-31 23:10:02,2027-01-01 00:10:00,2027-01-01 00:10:02,tx-0020,CARD_PAYMENT,COMPLETED,Nyårsbutiken Test,,,*4521,SEK,-250.00,SEK,-250.00,0.00,10000.00,Main',
    ].join('\n')
    expect(detectFileFormat(local, 'transaction-statement.csv')?.id).toBe('revolut')
    expect(rowsOf(local)).toEqual([['2027-01-01', 'Nyårsbutiken Test', -250, 'SEK', 10000]])
  })

  it('reads a completed row without a completion time on the day it started', () => {
    const content = [HEADER, '2026-11-08 10:00:00,,tx-0030,TRANSFER,COMPLETED,To Testbyrån AB,,,,SEK,-500.00,SEK,-500.00,0.00,9500.00,Main,,,,'].join('\n')
    expect(rowsOf(content)).toEqual([['2026-11-08', 'To Testbyrån AB', -500, 'SEK', 9500]])
  })

  it('leaves a row with a state Revolut has not used before unread, and says so', () => {
    const content = [HEADER, '2026-11-08 10:00:00,2026-11-08 10:00:01,tx-0031,TRANSFER,ON_HOLD,To Testbyrån AB,,,,SEK,-500.00,SEK,-500.00,0.00,9500.00,Main,,,,'].join('\n')
    const result = parseBankFile(content, 'transaction-statement.csv')
    expect(result.transactions).toEqual([])
    expect(unreadRows(result)).toEqual([{ row: 2, message: 'Okänd status hos Revolut: ON_HOLD. Raden lästes inte.', severity: 'warning' }])
  })

  it('reads an export without a State column by its completion time alone', () => {
    const content = [
      'Date started (UTC),Date completed (UTC),ID,Type,Description,Reference,Payer,Card number,Orig currency,Orig amount,Payment currency,Amount,Fee,Balance,Account',
      '2026-11-09 09:00:00,2026-11-09 09:00:02,tx-0040,CARD_PAYMENT,Testbokhandeln,,,*4521,SEK,-349.00,SEK,-349.00,0.00,9151.00,Main',
      '2026-11-09 10:00:00,,tx-0041,CARD_PAYMENT,Testkafé,,,*4521,SEK,-45.00,SEK,-45.00,0.00,,Main',
    ].join('\n')
    const result = parseBankFile(content, 'transaction-statement.csv')
    expect(rowsOf(content)).toEqual([['2026-11-09', 'Testbokhandeln', -349, 'SEK', 9151]])
    expect(result.issues).toEqual([{ row: 3, message: 'Inte slutförd hos Revolut än (inget slutdatum), hoppas över', severity: 'info' }])
  })

  it('reads the semicolon text with a decimal comma that an Excel export becomes', () => {
    const excel = [
      HEADER.split(',').join(';'),
      '2026-11-03 10:15:00;2026-11-03 10:15:30;tx-0050;TRANSFER;COMPLETED;To Testleverantör AB;Order 78;;;SEK;-8 000,00;SEK;-8 000,00;5,00;54 495,00;Main;;;;',
    ].join('\n')
    expect(detectFileFormat(excel, 'transaction-statement.xlsx')?.id).toBe('revolut')
    expect(rowsOf(excel)).toEqual([
      ['2026-11-03', 'To Testleverantör AB - Order 78', -8000, 'SEK', 54500],
      ['2026-11-03', 'Revolut avgift (To Testleverantör AB - Order 78)', -5, 'SEK', 54495],
    ])
  })

  it('warns when two Revolut accounts in one currency share the file', () => {
    const content = [
      HEADER,
      '2026-11-10 09:00:00,2026-11-10 09:00:01,tx-0060,TRANSFER,COMPLETED,To Sparkonto,,,,SEK,-1000.00,SEK,-1000.00,0.00,8151.00,Main,,,,',
      '2026-11-10 09:00:00,2026-11-10 09:00:01,tx-0061,TRANSFER,COMPLETED,From Main,,,,SEK,1000.00,SEK,1000.00,0.00,1000.00,Sparkonto,,,,',
    ].join('\n')
    const result = parseBankFile(content, 'transaction-statement.csv')
    expect(result.transactions).toHaveLength(2)
    expect(fileWarnings(result)).toEqual([
      {
        row: 0,
        message: 'Filen har flera Revolut-konton i SEK (Main, Sparkonto). Deras rader hamnar på samma konto här. Exportera ett konto i taget om de ska hållas isär.',
        severity: 'warning',
      },
    ])
  })
})

describe('Revolut: a personal account export', () => {
  const PERSONAL = [
    'Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance',
    'TOPUP,Current,2026-10-01 10:00:00,2026-10-01 10:00:05,Insättning från Testbanken,5000.00,0.00,SEK,COMPLETED,5000.00',
    'CARD_PAYMENT,Current,2026-10-02 12:00:00,2026-10-02 12:00:03,Testbokhandeln,-349.00,0.00,SEK,COMPLETED,4651.00',
    'ATM,Current,2026-10-03 09:00:00,2026-10-03 09:00:10,Uttag Testgatan,-1000.00,20.00,SEK,COMPLETED,3631.00',
    'CARD_PAYMENT,Current,2026-10-04 12:00:00,,Testkafé,-45.00,0.00,SEK,PENDING,',
  ].join('\n')

  it('is recognized and read the same way, its times as written', () => {
    expect(detectFileFormat(PERSONAL, 'account-statement_2026-10-01_2026-10-31_sv-se_abc123.csv')?.id).toBe('revolut')
    const result = parseBankFile(PERSONAL, 'account-statement.csv')
    expect(rowsOf(PERSONAL)).toEqual([
      ['2026-10-01', 'Insättning från Testbanken', 5000, 'SEK', 5000],
      ['2026-10-02', 'Testbokhandeln', -349, 'SEK', 4651],
      ['2026-10-03', 'Uttag Testgatan', -1000, 'SEK', 3651],
      ['2026-10-03', 'Revolut avgift (Uttag Testgatan)', -20, 'SEK', 3631],
    ])
    expect(result.issues).toEqual([{ row: 5, message: 'Inte slutförd hos Revolut än (PENDING), hoppas över', severity: 'info' }])
    // No id in the personal export: told apart by content and place in the file.
    expect(toRawTransaction(result.transactions[0], 'revolut', 0).external_id).toMatch(/^revolut_[0-9a-f]{16}$/)
  })
})

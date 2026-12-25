import { describe, expect, it } from 'vitest'
import {
  attGoraEmptyState,
  booksVerdict,
  canRecordInitialSetup,
  hasBankFeed,
  checklistNumbers,
  claudeConnectorLink,
  mcpServerUrl,
  sideDoorServerUrl,
  SIDE_DOORS,
  completionPatchBody,
  vatDeadlineLine,
  RECEIPT_UPLOAD_SOURCES,
  SKIPPABLE_SETUP_STEPS,
  skippedSetupSteps,
} from '../checklist'

describe('vatDeadlineLine', () => {
  it('returns null when the company is not VAT-registered', () => {
    expect(
      vatDeadlineLine({ vatRegistered: false, momsPeriod: 'quarterly', nextVatDueDate: '2026-11-12' })
    ).toBeNull()
    expect(
      vatDeadlineLine({ vatRegistered: null, momsPeriod: null, nextVatDueDate: null })
    ).toBeNull()
  })

  it('flags the silent zero-deadline misconfiguration when moms_period is unset', () => {
    expect(
      vatDeadlineLine({ vatRegistered: true, momsPeriod: null, nextVatDueDate: null })
    ).toEqual({ kind: 'missing_period' })
    // Even with a stray row, an unset period is still a misconfiguration to surface.
    expect(
      vatDeadlineLine({ vatRegistered: true, momsPeriod: undefined, nextVatDueDate: '2026-11-12' })
    ).toEqual({ kind: 'missing_period' })
  })

  it('returns the due date when registered with a period and an upcoming row', () => {
    expect(
      vatDeadlineLine({ vatRegistered: true, momsPeriod: 'quarterly', nextVatDueDate: '2026-11-12' })
    ).toEqual({ kind: 'date', dueDate: '2026-11-12' })
  })

  it('says nothing when a period is set but no upcoming row surfaced', () => {
    expect(
      vatDeadlineLine({ vatRegistered: true, momsPeriod: 'yearly', nextVatDueDate: null })
    ).toBeNull()
  })
})

describe('checklistNumbers', () => {
  // bokföring.ai: the AI step is first where it renders (Rasmus, 25 Dec).
  it('numbers all five steps, the AI first, when every step renders', () => {
    expect(checklistNumbers({ hasSkatteverket: true, hasInbox: true, hasAssistant: true })).toEqual({
      count: 5,
      assistant: 1,
      books: 2,
      bank: 3,
      skv: 4,
      receipts: 5,
    })
  })

  it('collapses to four steps without the inbox extension', () => {
    expect(checklistNumbers({ hasSkatteverket: true, hasInbox: false, hasAssistant: true })).toMatchObject({ count: 4, books: 2, bank: 3, skv: 4 })
  })

  it('numbers the receipts step straight after the bank without Skatteverket', () => {
    expect(checklistNumbers({ hasSkatteverket: false, hasInbox: true, hasAssistant: true })).toMatchObject({ count: 4, books: 2, bank: 3, receipts: 4 })
  })

  it('starts with the books where the AI step does not render', () => {
    expect(checklistNumbers({ hasSkatteverket: true, hasInbox: true, hasAssistant: false })).toMatchObject({ count: 4, books: 1, bank: 2, skv: 3, receipts: 4 })
    expect(checklistNumbers({ hasSkatteverket: false, hasInbox: false, hasAssistant: false })).toMatchObject({ count: 2, books: 1, bank: 2 })
  })
})

describe('completionPatchBody', () => {
  it('keeps a recorded path out of the body', () => {
    expect(completionPatchBody('bank')).toEqual({ completed: true })
    expect(completionPatchBody('fresh')).toEqual({ completed: true })
  })

  it('records migration when no path was chosen, so the route accepts completion', () => {
    // Skipped the books question, then imported: step 1 is only done via an
    // import in that state. Without a path the route answers 400 and the
    // completion effect used to retry it forever.
    expect(completionPatchBody(null)).toEqual({ completed: true, path: 'migration' })
  })
})

// bokföring.ai: every client gets the short address, /mcp on the page's own
// host; the proxy fills in the tool names and the eager sign-in the long
// address's query said (lib/mcp/short-address.ts, its own tests).
describe('mcpServerUrl', () => {
  it('hands every client the short address on the page origin, with no query', () => {
    expect(mcpServerUrl({ origin: 'https://app.testbrand.example', client: 'cursor' })).toBe('https://app.testbrand.example/mcp')
    expect(mcpServerUrl({ origin: 'http://localhost:3000', client: 'grok', eagerAuth: true })).toBe('http://localhost:3000/mcp')
  })
})

describe('sideDoorServerUrl', () => {
  it('lists chatgpt then grok', () => {
    expect(SIDE_DOORS).toEqual(['chatgpt', 'grok'])
  })

  it('gives ChatGPT and Grok the same short address', () => {
    expect(sideDoorServerUrl({ origin: 'https://app.testbrand.example', door: 'grok' })).toBe('https://app.testbrand.example/mcp')
    expect(sideDoorServerUrl({ origin: 'https://app.testbrand.example', door: 'chatgpt' })).toBe('https://app.testbrand.example/mcp')
  })
})

describe('claudeConnectorLink', () => {
  it('builds the claude.ai deep link with the short address, from the page origin', () => {
    const link = claudeConnectorLink({ origin: 'https://app.testbrand.example', appName: 'Testbrand' })
    expect(link).toBe(
      'https://claude.ai/customize/connectors?modal=add-custom-connector' +
        '&connectorName=Testbrand' +
        '&connectorUrl=https%3A%2F%2Fapp.testbrand.example%2Fmcp',
    )
  })

  it('names the app and points at /mcp', () => {
    const url = new URL(claudeConnectorLink({ origin: 'http://localhost:3000', appName: 'Bokföring AB' }))
    expect(url.searchParams.get('connectorName')).toBe('Bokföring AB')
    const server = new URL(url.searchParams.get('connectorUrl') ?? '')
    expect(server.origin).toBe('http://localhost:3000')
    expect(server.pathname).toBe('/mcp')
    expect(server.search).toBe('')
  })
})

describe('canRecordInitialSetup', () => {
  // Mirrors the database: company_settings is writable by owner/admin only
  // (user_is_company_admin). tests/pg/company-settings-admin-gate.pg.test.ts
  // pins the database half.
  it('lets owner and admin record the setup state', () => {
    expect(canRecordInitialSetup('owner')).toBe(true)
    expect(canRecordInitialSetup('admin')).toBe(true)
  })

  it('does not offer the write to member or viewer: their steps are navigation only', () => {
    expect(canRecordInitialSetup('member')).toBe(false)
    expect(canRecordInitialSetup('viewer')).toBe(false)
  })

  it('answers true without a role (no CompanyProvider): the route stays the enforcement', () => {
    expect(canRecordInitialSetup(null)).toBe(true)
    expect(canRecordInitialSetup(undefined)).toBe(true)
  })

  it('does not trust an unknown role string', () => {
    expect(canRecordInitialSetup('superuser')).toBe(false)
  })
})

describe('skippedSetupSteps', () => {
  const companyA = '11111111-1111-4111-8111-111111111111'
  const companyB = '22222222-2222-4222-8222-222222222222'

  it('is empty without ui_state or without an entry for the company', () => {
    expect(skippedSetupSteps(null, companyA)).toEqual([])
    expect(skippedSetupSteps({}, companyA)).toEqual([])
    expect(skippedSetupSteps({ setup_skipped: { [companyB]: ['receipts'] } }, companyA)).toEqual([])
  })

  it('returns the company entry in step order and drops unknown ids', () => {
    expect(
      skippedSetupSteps({ setup_skipped: { [companyA]: ['claude', 'books', 'receipts', 'nope'] } }, companyA),
    ).toEqual(['receipts', 'claude'])
  })

  it('never lets books or bank be skipped', () => {
    expect(SKIPPABLE_SETUP_STEPS).not.toContain('books')
    expect(SKIPPABLE_SETUP_STEPS).not.toContain('bank')
  })
})

describe('RECEIPT_UPLOAD_SOURCES', () => {
  it('counts what a person put in, never migrated (api) or generated (system) documents', () => {
    expect(RECEIPT_UPLOAD_SOURCES).toContain('file_upload')
    expect(RECEIPT_UPLOAD_SOURCES).toContain('camera')
    expect(RECEIPT_UPLOAD_SOURCES).not.toContain('api')
    expect(RECEIPT_UPLOAD_SOURCES).not.toContain('system')
  })
})

describe('hasBankFeed', () => {
  it('is true with an active bank connection, even before any row has arrived', () => {
    expect(hasBankFeed({ activeBankConnections: 1, transactionCount: 0 })).toBe(true)
  })

  it('is true when rows arrived another way, such as a bank file', () => {
    expect(hasBankFeed({ activeBankConnections: 0, transactionCount: 12 })).toBe(true)
  })

  it('is false when no connection is active and no row has ever arrived', () => {
    expect(hasBankFeed({ activeBankConnections: 0, transactionCount: 0 })).toBe(false)
  })
})

describe('booksVerdict', () => {
  it('says the bookkeeping is running only once something is booked here', () => {
    expect(booksVerdict({ bookedHere: true, hasBankFeed: false })).toBe('running')
    expect(booksVerdict({ bookedHere: true, hasBankFeed: true })).toBe('running')
  })

  it('says it is not when nothing is booked and no bank row can arrive, and claims nothing while rows can', () => {
    expect(booksVerdict({ bookedHere: false, hasBankFeed: false })).toBe('not_started')
    expect(booksVerdict({ bookedHere: false, hasBankFeed: true })).toBeNull()
  })
})

describe('attGoraEmptyState', () => {
  it('points at the getting-started steps while they are open and nothing is booked', () => {
    expect(attGoraEmptyState({ emptyLedger: true, noBankFeed: false })).toBe('new_ledger')
    // The open steps carry the bank step themselves, so they win.
    expect(attGoraEmptyState({ emptyLedger: true, noBankFeed: true })).toBe('new_ledger')
  })

  it('never says all done to a company that has nothing booked and no bank row on its way', () => {
    expect(attGoraEmptyState({ emptyLedger: false, noBankFeed: true })).toBe('no_bank_feed')
  })

  it('says all done once the list is empty and rows can arrive', () => {
    expect(attGoraEmptyState({ emptyLedger: false, noBankFeed: false })).toBe('all_done')
  })
})

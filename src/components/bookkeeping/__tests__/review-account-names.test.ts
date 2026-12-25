import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderInLocale } from '@/tests/i18n-render'
import { TooltipProvider } from '@/components/ui/info-tooltip'
import { JournalEntryReviewContent } from '../JournalEntryReviewContent'

/*
 * bokföring.ai: the review names each account as the form above it does. On
 * production (25 Dec) a fresh company booked a Byggmax receipt on 4010, an
 * account its chart did not hold yet: the form said "Inköp av handelsvaror i
 * Sverige" (BAS), the review "Varuinköp" (a short label kept for other
 * screens), and the booked verifikat the form's name again.
 */
const LINES = [
  { account_number: '2641', debit_amount: '241.90', credit_amount: '', line_description: 'Varuinköp Sverige' },
  { account_number: '4010', debit_amount: '967.60', credit_amount: '', line_description: 'Varuinköp Sverige' },
  { account_number: '1930', debit_amount: '', credit_amount: '1209.50', line_description: 'Företagskonto (SEK)' },
]

const review = (accountNames?: Record<string, string>) =>
  renderInLocale(
    createElement(
      TooltipProvider,
      null,
      createElement(JournalEntryReviewContent, {
        periodName: '2026',
        entryDate: '2026-12-22',
        description: 'BYGGMAX SOLNA',
        lines: LINES,
        accountNames,
      }),
    ),
    'sv',
  )

describe('the review names accounts as the form does', () => {
  it('takes the form names: the chart, then BAS for an account not used yet', () => {
    const html = review({
      '2641': 'Debiterad ingående moms',
      '4010': 'Inköp av handelsvaror i Sverige',
      '1930': 'Företagskonto / checkkonto',
    })
    expect(html).toContain('Inköp av handelsvaror i Sverige')
    expect(html).toContain('Debiterad ingående moms')
    expect(html).toContain('Företagskonto / checkkonto')
    expect(html).not.toContain('Varuinköp<')
  })

  it('keeps its own fallback for an account the form has no name for', () => {
    const html = review({ '2641': 'Debiterad ingående moms' })
    // The short label the review used before: better than a bare number.
    expect(html).toContain('Varuinköp')
  })

  it('both reviews in the form get the form names', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../JournalEntryForm.tsx'), 'utf8')
    const reviews = src.split('<JournalEntryReviewContent').slice(1).map((part) => part.slice(0, part.indexOf('/>')))
    expect(reviews).toHaveLength(2)
    for (const props of reviews) expect(props).toContain('accountNames={accountNameMap}')
  })
})

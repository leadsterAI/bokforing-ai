import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/*
 * Layout guards for the sales and purchasing pages. Each
 * one is a phone or narrow-panel defect that rendered: a page that scrolled
 * sideways, actions that ran over the title, a table wider than its panel.
 */
const root = path.resolve(__dirname, '../../../')
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8')

describe('sales and purchasing layout', () => {
  it('orders table bleeds exactly the panel padding (16px phone, 24px desktop)', () => {
    const src = read('app/(dashboard)/orders/page.tsx')
    // Stil v3: the inner padding is 8px less than the panel padding (the 8px list bleed).
    expect(src).toContain('-mx-4 overflow-x-auto px-2 md:-mx-6 md:px-4')
    expect(src).not.toMatch(/-mx-5|md:-mx-8/)
  })

  it.each([
    // The customer, supplier, invoice, supplier invoice and order pages share it.
    'components/ui/record-header.tsx',
    'app/(dashboard)/articles/[id]/page.tsx',
  ])('%s top bar wraps its actions on a phone', (rel) => {
    expect(read(rel)).toContain('className="page-header page-header-wrap ')
  })

  // By the section's own width (34rem), not the window's md: beside both menus a 985 window leaves a phone's room.
  it('supplier invoice lines scroll inside their section from 34rem of its width', () => {
    const src = read('app/(dashboard)/supplier-invoices/[id]/page.tsx')
    expect(src).toContain('<div className="hidden overflow-x-auto @[34rem]:block">')
  })

  // bokföring.ai: the cells wrap in full (no "…"); max-w-0 still keeps them from widening it.
  it('counterparty open items wrap instead of widening the slide-over', () => {
    const src = read('components/parties/CounterpartyOpenItems.tsx')
    expect(src).not.toContain('${VTD_CLASS} truncate`')
    expect(src.match(/w-full max-w-0 break-words/g)?.length).toBe(3)
  })
})

import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import fs from 'node:fs'
import path from 'node:path'

vi.mock('@/lib/launch/use-document-reading', () => ({ useDocumentReading: () => true }))

import { renderInLocale } from '@/tests/i18n-render'
import { InboxPipeline } from '../InboxPipeline'

/*
 * bokföring.ai: the Saknas count before the company's purchases are read. It
 * said 0 while the read was on its way (2, 0, 2 on a reload at 390), so it
 * shows the count this browser last saw, else a bar the size of a count.
 */
describe('the inbox flow bar while a count is on its way', () => {
  const counts = { missing: null, incoming: 3, parsed: 1, matched: 1, booked: 0 }

  it('draws a bar the size of a count, never a 0, for a count still on its way', () => {
    const html = renderInLocale(createElement(InboxPipeline, { counts, active: 'incoming', onSelect: () => {} }), 'sv')
    expect(html).toContain('skeleton-later')
    // The other counts stand as they are.
    expect(html).toMatch(/>3</)
  })

  it('draws the number once it is known', () => {
    const html = renderInLocale(createElement(InboxPipeline, { counts: { ...counts, missing: 2 }, active: 'incoming', onSelect: () => {} }), 'sv')
    expect(html).not.toContain('skeleton-later')
    expect(html).toMatch(/text-warning[^>]*>2</)
  })

  it('takes the kept count before the first read, ends the wait on a failed one, and keeps each answer', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../InvoiceInboxWorkspace.tsx'), 'utf8')
    expect(src).toContain('const missingShown = purchasesRead ? portalPurchases.length + otherPurchases.length : purchasesLoadFailed ? (keptMissing ?? 0) : keptMissing')
    expect(src).toContain('if (purchasesRead) keepMissingCount(companyId, portalPurchases.length + otherPurchases.length)')
    expect(src).toContain("const KEPT_MISSING_PREFIX = 'bokforing:inbox-missing:v1:'")
    // A read that never answers fails, so the wait ends.
    expect(src).toContain("fetch('/api/extensions/ext/invoice-inbox/purchases', { signal: AbortSignal.timeout(PURCHASES_READ_TIMEOUT_MS) })")
  })
})

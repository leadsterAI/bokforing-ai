import { describe, expect, it } from 'vitest'
import { underlagPaymentFacts } from '@/lib/documents/underlag-bank-candidates'
import type { InvoiceExtractionResult } from '@/types'
import { isUnreadUnderlag } from '../unread-underlag'

const closed = { documentReading: false }
const open = { documentReading: true }

function facts(extracted: Partial<InvoiceExtractionResult> | null) {
  return underlagPaymentFacts(extracted as InvoiceExtractionResult | null)
}

describe('isUnreadUnderlag', () => {
  it('is an uploaded photo with nothing typed in, where no document is read', () => {
    expect(isUnreadUnderlag(facts(null), closed)).toBe(true)
    expect(isUnreadUnderlag(facts({ totals: { total: null } } as Partial<InvoiceExtractionResult>), closed)).toBe(true)
  })

  it('is not once the person has typed a total or a supplier: those are compared', () => {
    expect(isUnreadUnderlag(facts({ totals: { total: 1295 } } as Partial<InvoiceExtractionResult>), closed)).toBe(false)
    expect(isUnreadUnderlag(facts({ supplier: { name: 'Clas Ohlson AB' } } as Partial<InvoiceExtractionResult>), closed)).toBe(false)
  })

  it('keeps the original wording where documents are read, or while availability is unknown', () => {
    expect(isUnreadUnderlag(facts(null), open)).toBe(false)
    expect(isUnreadUnderlag(facts(null), null)).toBe(false)
  })
})

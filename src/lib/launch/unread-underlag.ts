import type { UnderlagPaymentFacts } from '@/lib/documents/underlag-bank-candidates'
import type { LaunchAvailability } from './types'

/**
 * An underlag nobody has read: this installation reads no documents (no AI
 * provider, lib/launch/availability.ts) and the person has typed nothing a
 * bank row could be compared on (no total, no printed amount, no supplier).
 * The bank lists then suggest no row (#5577: a date alone is no evidence), and
 * they say it is because the underlag is unread, not that nothing in the bank
 * looks like it. Unknown availability (null) keeps the original's wording.
 */
export function isUnreadUnderlag(
  facts: Pick<UnderlagPaymentFacts, 'total' | 'prominentAmounts' | 'supplier'>,
  launch: Pick<LaunchAvailability, 'documentReading'> | null,
): boolean {
  return launch?.documentReading === false && facts.total == null && facts.prominentAmounts.length === 0 && !facts.supplier
}

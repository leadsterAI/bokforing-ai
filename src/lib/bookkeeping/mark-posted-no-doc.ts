import type { OperationContext } from '@/lib/operations/types'
// Through the module path, so a test that stands in for setNoDocumentRequired reaches this call too.
import { setNoDocumentRequired } from '@/lib/bookkeeping/no-doc-required'

/**
 * Mark a verifikat a request has just posted "Inget underlag krävs", through
 * setNoDocumentRequired (its audit_log trigger records who set it). True when
 * the mark is stored; a refusal or a throw is logged and answered false, never
 * thrown: the verifikat is already posted. The bank row's booking route uses
 * it, and so does POST /journal-entries.
 */
export async function markPostedNoDocumentRequired(
  ctx: OperationContext,
  journalEntryId: string,
  reason: string | null,
): Promise<boolean> {
  try {
    const outcome = await setNoDocumentRequired(ctx, journalEntryId, reason)
    if (outcome.ok) return true
    ctx.log.error('posted verifikat could not be marked no-document-required', undefined, {
      journal_entry_id: journalEntryId,
      code: outcome.code,
    })
    return false
  } catch (err) {
    ctx.log.error('posted verifikat could not be marked no-document-required', err as Error, {
      journal_entry_id: journalEntryId,
    })
    return false
  }
}

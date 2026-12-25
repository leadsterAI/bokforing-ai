'use client'

import { useCapability } from '@/contexts/CompanyContext'
import { CAPABILITY } from '@/lib/entitlements/keys'
import { useLaunchAvailability } from './use-launch-availability'

/**
 * bokföring.ai: whether an underlag the active company sends in is read for
 * it: an AI provider on this installation (lib/launch documentReading) AND the
 * company's `ai` capability, the paid plan's, which the 30-day trial grants
 * (hosted mode). Without either an upload is stored unread (invoice-inbox
 * upload-and-extract: no_ai_entitlement, ai_unconfigured), so a place that
 * promises "så tolkas underlaget" says it is kept instead. Before, only the
 * installation was asked: after a company's trial the copy kept promising a
 * reading that no longer happened.
 *
 * Null while the installation's facts are unknown (callers keep the
 * original's wording, as with useLaunchAvailability). Outside a company
 * (useCapability answers true there) it is the installation's answer.
 */
export function useDocumentReading(): boolean | null {
  const launch = useLaunchAvailability()
  const companyMayRead = useCapability(CAPABILITY.ai)
  if (!launch) return null
  return launch.documentReading !== false && companyMayRead
}

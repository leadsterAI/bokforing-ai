'use client'

import { useCapability, useCompanyOptional } from '@/contexts/CompanyContext'
import { CAPABILITY } from '@/lib/entitlements/keys'
import { useLaunchAvailability } from './use-launch-availability'

/**
 * bokföring.ai: whether an underlag the active company sends in is read for
 * it: an AI provider on this installation (lib/launch documentReading), the
 * company's `ai` capability (the paid plan's, which the 30-day trial grants
 * in hosted mode) and not a sandbox company, the same three the upload path
 * decides by (invoice-inbox upload-and-extract: ai_unconfigured,
 * no_ai_entitlement, sandbox) and the categorize route's own check
 * (useAssistantReadsAvailable). Without them an upload is stored unread, so
 * a place that promises "så tolkas underlaget" must say it is kept instead.
 * Before, only the installation was asked: after a company's trial the copy
 * kept promising a reading that no longer happened.
 *
 * It answers whether the reading happens, not why: a note that says the
 * reading is not here yet ("finns inte här än") reads the installation's
 * documentReading itself, since a company whose plan lapsed has it here.
 *
 * Null while the installation's facts are unknown (callers keep the
 * original's wording). Outside a company the installation's answer.
 */
export function useDocumentReading(): boolean | null {
  const launch = useLaunchAvailability()
  // Both true outside a company (useCapability's own rule): the installation answers.
  const companyMayRead = useCapability(CAPABILITY.ai)
  const sandbox = useCompanyOptional()?.isSandbox === true
  if (!launch) return null
  if (launch.documentReading === false) return false
  return companyMayRead && !sandbox
}

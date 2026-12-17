'use client'

import { isAnalyticsEnabled } from '@/lib/analytics/enabled'
import { useLaunchAvailability } from './use-launch-availability'

/**
 * Nothing behind the support panel on this installation: no AI provider for
 * the support assistant, no mail provider for the form and no PostHog for
 * the ticket chat (lib/launch, lib/analytics/enabled). The panel could only
 * say "Supporten i appen finns inte här än", so the floating button and its
 * switch under Ditt konto are left out. False until the launch answer is in.
 */
export function useSupportClosed(): boolean {
  const launch = useLaunchAvailability()
  return launch?.documentReading === false && launch?.mail === false && !isAnalyticsEnabled()
}

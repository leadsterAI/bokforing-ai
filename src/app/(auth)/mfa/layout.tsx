import type { ReactNode } from 'react'
import { launchAvailability } from '@/lib/launch/availability'
import { LaunchAvailabilityProvider } from '@/lib/launch/use-launch-availability'

/**
 * The two-factor pages run before the session reaches AAL2, and the MFA gate
 * refuses /api/launch/availability until it does. The verify page's
 * "Kontakta support" form asks that route whether a written message can
 * reach anyone (lib/launch, mail), so without an answer it offered Skicka on
 * an installation with no mail provider. The server's answer is handed down
 * here, as the dashboard and onboarding layouts do.
 */
export default async function MfaLayout({ children }: { children: ReactNode }) {
  const launch = await launchAvailability()
  return <LaunchAvailabilityProvider value={launch}>{children}</LaunchAvailabilityProvider>
}

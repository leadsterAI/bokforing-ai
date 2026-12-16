import type { ReactNode } from 'react'
import { launchAvailability } from '@/lib/launch/availability'
import { LaunchAvailabilityProvider } from '@/lib/launch/use-launch-availability'

/**
 * The invitation page is read before anyone signs in, so it cannot ask
 * /api/launch/availability itself. An expired invitation offers to mail a new
 * link (POST /api/team/accept/new-link); on an installation with no mail
 * provider that mail never leaves, so the page needs to know before it offers
 * it. The server's answer is handed down here, as the MFA, dashboard and
 * onboarding layouts do.
 */
export default async function InviteLayout({ children }: { children: ReactNode }) {
  const launch = await launchAvailability()
  return <LaunchAvailabilityProvider value={launch}>{children}</LaunchAvailabilityProvider>
}

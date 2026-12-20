import { getConnectorConfig } from '@/lib/connect/instance/config'
import { hasOwnSkatteverketCredentials } from '@/lib/entitlements/own-credentials'
import { isSelfHosted } from '@/lib/env/public-flags'

type Env = Record<string, string | undefined>

/**
 * Whether filing with Skatteverket runs on this installation: launch
 * availability's `skatteverket` (lib/launch/availability.ts), the test the
 * extension makes before it calls out. Its own module, so server code that
 * only needs this answer (the payroll cycle) does not pull in every other
 * service's test.
 */
export function skatteverketHere(env: Env = process.env): boolean {
  const connector = isSelfHosted() && getConnectorConfig() !== null
  // The extension dispatcher answers 503 EXTENSION_DISABLED unless the flag is exactly "true".
  return env.SKATTEVERKET_ENABLED === 'true' && (hasOwnSkatteverketCredentials() || connector)
}

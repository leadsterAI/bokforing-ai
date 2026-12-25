import type { LaunchAvailability } from './types'

/** A service the paid plan runs, as the billing page names it. */
export type PlanService = 'reading' | 'bank' | 'skv' | 'webshops' | 'stripe' | 'zettle' | 'mail'

/**
 * bokföring.ai: what the paid plan's capabilities (PAID_CAPABILITIES in
 * lib/entitlements/keys.ts, granted for the 30-day trial) run on this
 * installation, in the order the billing page names them: what the trial's
 * end pauses and a subscription keeps. The original's notes name the bank,
 * Skatteverket and payments, which an installation may not run at all, and
 * leave out the AI reading of underlag, which it may; these name only what
 * runs here (lib/launch). Mail is the one that is capped, not paused: past
 * the free month's mails.
 */
export function planServicesHere(launch: LaunchAvailability): PlanService[] {
  const services: PlanService[] = []
  if (launch.documentReading) services.push('reading')
  if (launch.bank) services.push('bank')
  if (launch.skatteverket) services.push('skv')
  if (launch.webshops) services.push('webshops')
  if (launch.stripe) services.push('stripe')
  if (launch.zettle) services.push('zettle')
  if (launch.mail) services.push('mail')
  return services
}

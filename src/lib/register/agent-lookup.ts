import 'server-only'
import { lookupCompanyByOrgNumber } from '@/extensions/general/tic/lib/lookup'
import { TICAPIError } from '@/extensions/general/tic/lib/tic-types'
import type { CompanyLookupResult } from '@/lib/company-lookup/types'
import type { TicCallContext } from '@/lib/tic-budget/budget'
import { registerSnapshot } from './answers'
import { registerProvider, takeRegisterCall } from './provider'
import type { RegisterUnavailable } from './types'

/** Our own register's short limit per caller (provider.ts takeRegisterCall): a minute's wait, not a register that is down. */
export const REGISTER_BUSY_MESSAGE = 'Too many register lookups in a short time. Wait a minute.'

/** A register that did not answer, as the original lookup's error codes name it (lookup.ts unavailableReason). */
const ERROR_CODE: Record<RegisterUnavailable, string> = {
  not_configured: 'NOT_CONFIGURED',
  not_supported: 'NOT_SUPPORTED',
  rate_limited: 'RATE_LIMIT_EXCEEDED',
  timeout: 'TIMEOUT',
  error: 'REGISTRY_ERROR',
}

/**
 * bokföring.ai: a company looked up for the person's AI (gnubok_lookup_company
 * and the start-company setup), from the same register the way in reads. The
 * AI was told "Registry lookup unavailable (NOT_CONFIGURED)" and asked every
 * question by hand, while the sign-up page filled them from the register.
 *
 * Where the original company-data service is set up (TIC_API_PROXY_URL) it
 * answers as before. Otherwise our own register (lib/register/provider.ts:
 * Leadster, then SCB) answers in the original lookup's shape
 * (registerSnapshot), and a register that does not answer throws the
 * original's TICAPIError, so the tools' own answers for that stay as they
 * are. A few lookups a minute per caller, as the way in allows a person. The
 * number goes in the request body only and is never logged (an enskild
 * firma's is a personnummer).
 */
export async function lookupCompanyForAgent(orgNumber: string, ctx: TicCallContext = {}): Promise<CompanyLookupResult | null> {
  const register = process.env.TIC_API_PROXY_URL ? null : registerProvider()
  if (!register) return lookupCompanyByOrgNumber(orgNumber, ctx)
  if (ctx.subject && !takeRegisterCall(ctx.subject, 'lookup')) {
    throw new TICAPIError(REGISTER_BUSY_MESSAGE, 429, ERROR_CODE.rate_limited)
  }
  const answer = await register.lookup(orgNumber)
  if (answer.status === 'found') return registerSnapshot(answer.company)
  if (answer.status === 'not_found') return null
  throw new TICAPIError(`The register did not answer (${answer.reason}).`, undefined, ERROR_CODE[answer.reason])
}

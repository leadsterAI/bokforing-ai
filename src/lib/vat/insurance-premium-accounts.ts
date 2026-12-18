/**
 * BAS accounts that hold insurance premiums and nothing else: business
 * insurance (6310), pension insurance (7410-7419, the accounts särskild
 * löneskatt is reckoned on), labour-market insurance (7570) and group
 * insurance (7580). Insurance services are exempt from VAT (ML 2023:200,
 * 10 kap., försäkringstjänster), so a purchase row on one of them starts at
 * 0 % where the company's chart sets no default rate of its own.
 *
 * Without it the supplier invoice form kept its 25 % row default: a 3 000 kr
 * pension premium was split into 2 400 kr and 600 kr of ingående moms that
 * the insurer never charged, and the särskild löneskatt was reckoned on the
 * 2 400.
 *
 * Browser-safe leaf module.
 */
import { isSlpPensionAccount } from '@/lib/bookkeeping/slp-lines'

const OTHER_PREMIUM_ACCOUNTS: readonly string[] = ['6310', '7570', '7580']

export function isInsurancePremiumAccount(accountNumber: string | null | undefined): boolean {
  const account = (accountNumber ?? '').trim()
  return isSlpPensionAccount(account) || OTHER_PREMIUM_ACCOUNTS.includes(account)
}

/**
 * The moms sats a purchase row on the account starts at: the chart's own
 * default when it has one, 0 for an insurance premium account, otherwise
 * null (the row keeps the rate it has).
 */
export function purchaseRowDefaultVatRate(
  accountNumber: string,
  chartDefault: number | string | null | undefined,
): number | null {
  if (chartDefault != null) {
    const rate = Number(chartDefault)
    if (Number.isFinite(rate)) return rate
  }
  return isInsurancePremiumAccount(accountNumber) ? 0 : null
}

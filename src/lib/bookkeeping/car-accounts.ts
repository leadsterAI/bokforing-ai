/**
 * The BAS accounts a car's purchase is booked on: 1226 Bilar och
 * transportmedel (ej för produktion) in BAS 2026, and 1240/1241 on a chart
 * from before BAS 2026, where they held Bilar och andra transportmedel
 * (in BAS 2026 1240 is a free account, so only the company's own chart
 * name can say it is a car there). Browser-safe leaf module.
 */
export const BAS_CAR_PURCHASE_ACCOUNT = '1226'

const PRE_BAS_2026_CAR_ACCOUNTS: readonly string[] = ['1240', '1241']

/** True for 1240 and 1241, the car accounts of a chart from before BAS 2026. */
export function isPreBas2026CarAccount(account: string | null | undefined): boolean {
  return account != null && PRE_BAS_2026_CAR_ACCOUNTS.includes(account)
}

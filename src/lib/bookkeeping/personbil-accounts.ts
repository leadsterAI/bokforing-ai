import { BAS_CAR_PURCHASE_ACCOUNT, isPreBas2026CarAccount } from './car-accounts'
import { BOOKING_TEMPLATES } from './booking-templates'

/**
 * The accounts personbil leasing and hire are booked on, read from the
 * booking templates: the vehicle templates whose moms is conditionally
 * deductible (Billeasing on 5615, Hyrbil on 5820: "max 50 % momsavdrag för
 * personbil"). Half the moms is the rule on these rows, so the editor shows
 * their deduction control at rest.
 */
export const PERSONBIL_LEASE_HIRE_ACCOUNTS: ReadonlySet<string> = new Set(
  BOOKING_TEMPLATES
    .filter((template) => template.group === 'vehicle' && template.deductibility === 'conditional')
    .flatMap((template) => [template.debit_account, template.debit_account_ab ?? template.debit_account]),
)

export function isPersonbilLeaseOrHireAccount(account: string | null | undefined): boolean {
  return account != null && PERSONBIL_LEASE_HIRE_ACCOUNTS.has(account)
}

/**
 * Whether a row books the purchase of a car: 1226 (BAS 2026, Bilar och
 * transportmedel, ej för produktion), or 1240/1241 on a chart from before
 * BAS 2026 when the company's own chart names the account a car account
 * ("Bilar och andra transportmedel", "Personbilar"; in BAS 2026 1240 is a
 * free account). Buying a personbil gives no deduction of its moms, except
 * for resale, hiring out, taxi, driving instruction and transport of the
 * dead; a lastbil, or a skåpbil above 3,500 kg or with a separate cab, is no
 * personbil (ML 2023:200 2 kap. 17 §). So the editor tells, never stops.
 */
export function isPersonbilPurchaseAccount(account: string | null | undefined, chartName?: string | null): boolean {
  if (account === BAS_CAR_PURCHASE_ACCOUNT) return true
  if (!isPreBas2026CarAccount(account)) return false
  return (chartName ?? '').toLocaleLowerCase('sv-SE').includes('bil')
}


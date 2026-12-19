/**
 * Whether the books carry an asset on the account the anläggningsregister
 * puts it on, for the two moments a difference costs the most: registering
 * an asset (the register's accounts lock once it has posted a depreciation)
 * and selling one (the disposal credits the register's account). The
 * year-end tie-out (register-ledger-tie-out.ts) finds the same difference at
 * bokslut, after the depreciation and the disposal have posted on it.
 *
 * A company that moved its books from a system on the older BAS chart keeps
 * a computer on 1250 or a car on 1240, while the register proposes BAS
 * 2026's 1224 and 1226. Sold from 1224, the computer stayed on 1250 at its
 * full cost and 1224 went negative by as much (walk 87).
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { roundOre } from '@/lib/money'
import { generateTrialBalance } from '@/lib/reports/trial-balance'
import { fetchAllRows } from '@/lib/supabase/fetch-all'
import { isAccumulatedContraAccount } from '@/lib/bookkeeping/accumulated-contra-accounts'
import { BAS_RANGES_BY_CATEGORY, inBasRange } from './asset-account-ranges'
import type { AssetCategory } from '@/types'

export interface AssetAccountCheck {
  account_number: string
  /** Cost the register puts on the account, the asset itself included. */
  register_cost: number
  /** The account's balance in the books at the year's end (debit positive). */
  ledger_balance: number
  /**
   * Another asset account in the category's window whose balance, less what
   * the register puts there, covers the asset's cost: where the books most
   * likely keep it. The one with the most to spare; null when none does.
   */
  holder: { account_number: string; free_balance: number } | null
}

export interface AssetAccountCheckInput {
  category: AssetCategory
  /** The asset account the register uses or would use. */
  account: string
  /** The asset's cost (anskaffningsvärde). */
  cost: number
  /** A registered asset's id: it is then counted on its account already. */
  assetId?: string
}

export interface RegisteredAssetCost {
  id: string
  bas_asset_account: string | null
  acquisition_cost: number
}

/**
 * The check from the register's assets on the books at the year's end and
 * the year's closing balances. Null when the account carries at least what
 * the register puts on it (a difference under one krona says nothing).
 */
export function assetAccountCheckFrom(
  input: AssetAccountCheckInput,
  registered: ReadonlyArray<RegisteredAssetCost>,
  balances: ReadonlyMap<string, number>,
): AssetAccountCheck | null {
  const registerCost = new Map<string, number>()
  for (const asset of registered) {
    if (!asset.bas_asset_account) continue
    registerCost.set(asset.bas_asset_account, roundOre((registerCost.get(asset.bas_asset_account) ?? 0) + asset.acquisition_cost))
  }
  const counted = input.assetId !== undefined && registered.some((asset) => asset.id === input.assetId)
  const onAccount = roundOre((registerCost.get(input.account) ?? 0) + (counted ? 0 : input.cost))
  const ledger = roundOre(balances.get(input.account) ?? 0)
  if (ledger > onAccount - 1) return null

  const range = BAS_RANGES_BY_CATEGORY[input.category].asset
  let holder: AssetAccountCheck['holder'] = null
  for (const [account, balance] of balances) {
    if (account === input.account || !inBasRange(account, range) || isAccumulatedContraAccount(account)) continue
    const free = roundOre(balance - (registerCost.get(account) ?? 0))
    if (free > input.cost - 1 && (holder === null || free > holder.free_balance)) {
      holder = { account_number: account, free_balance: free }
    }
  }
  return { account_number: input.account, register_cost: onAccount, ledger_balance: ledger, holder }
}

interface RegisteredAssetRow {
  id: string
  bas_asset_account: string | null
  acquisition_cost: number | string | null
  acquisition_date: string | null
  disposed_at: string | null
}

/**
 * The check against the books of one fiscal year: the register as it stands
 * on the year's last day (acquired by then, not disposed of by then) and the
 * year's closing balances, ingående balans included, as the year-end tie-out
 * reads them.
 */
export async function assetAccountCheck(
  supabase: SupabaseClient,
  companyId: string,
  period: { id: string; period_end: string },
  input: AssetAccountCheckInput,
): Promise<AssetAccountCheck | null> {
  const assets = await fetchAllRows<RegisteredAssetRow>(({ from, to }) =>
    supabase
      .from('assets')
      .select('id, bas_asset_account, acquisition_cost, acquisition_date, disposed_at')
      .eq('company_id', companyId)
      .order('id', { ascending: true })
      .range(from, to),
  )
  const registered: RegisteredAssetCost[] = assets
    .filter((asset) => !(asset.acquisition_date && asset.acquisition_date > period.period_end))
    .filter((asset) => !(asset.disposed_at && asset.disposed_at.slice(0, 10) <= period.period_end))
    .map((asset) => ({ id: asset.id, bas_asset_account: asset.bas_asset_account, acquisition_cost: Number(asset.acquisition_cost) || 0 }))

  const { rows } = await generateTrialBalance(supabase, companyId, period.id, {
    closingEntry: 'include',
    // The chart only labels rows; the amounts never depend on it.
    chart: [],
  })
  const balances = new Map<string, number>()
  for (const row of rows) balances.set(row.account_number, roundOre(row.closing_debit - row.closing_credit))
  return assetAccountCheckFrom(input, registered, balances)
}

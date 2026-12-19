import { describe, expect, it } from 'vitest'
import { assetAccountCheckFrom } from '../asset-account-check'

const balances = (entries: Record<string, number>) => new Map(Object.entries(entries))

describe('assetAccountCheckFrom', () => {
  it('says nothing when the account carries the asset', () => {
    const registered = [{ id: 'a', bas_asset_account: '1224', acquisition_cost: 32000 }]
    expect(assetAccountCheckFrom({ category: 'computer', account: '1224', cost: 32000, assetId: 'a' }, registered, balances({ '1224': 32000, '1229': -5991 }))).toBeNull()
  })

  it('names the older chart account that holds a moved computer (walk 87: 1250, register on 1224)', () => {
    const registered = [{ id: 'a', bas_asset_account: '1224', acquisition_cost: 32000 }]
    const check = assetAccountCheckFrom({ category: 'computer', account: '1224', cost: 32000, assetId: 'a' }, registered, balances({ '1250': 32000, '1229': -5991, '1930': 50000 }))
    expect(check).toEqual({ account_number: '1224', register_cost: 32000, ledger_balance: 0, holder: { account_number: '1250', free_balance: 32000 } })
  })

  it('counts an asset not yet registered on top of the register (a create)', () => {
    const registered = [{ id: 'old', bas_asset_account: '1224', acquisition_cost: 20000 }]
    // The books hold the first computer only: a second one there would be short.
    const check = assetAccountCheckFrom({ category: 'computer', account: '1224', cost: 15000 }, registered, balances({ '1224': 20000, '1250': 15000 }))
    expect(check).toMatchObject({ register_cost: 35000, ledger_balance: 20000, holder: { account_number: '1250' } })
  })

  it('never takes an account the register already fills, nor an accumulated depreciation account, as the holder', () => {
    const registered = [
      { id: 'a', bas_asset_account: '1224', acquisition_cost: 32000 },
      { id: 'b', bas_asset_account: '1250', acquisition_cost: 32000 },
    ]
    const check = assetAccountCheckFrom({ category: 'computer', account: '1224', cost: 32000, assetId: 'a' }, registered, balances({ '1250': 32000, '1229': 40000 }))
    expect(check?.holder).toBeNull()
  })

  it('looks for the holder within the category window only', () => {
    const registered = [{ id: 'a', bas_asset_account: '1226', acquisition_cost: 240000 }]
    const check = assetAccountCheckFrom({ category: 'vehicle', account: '1226', cost: 240000, assetId: 'a' }, registered, balances({ '1240': 240000, '1110': 900000 }))
    expect(check?.holder).toEqual({ account_number: '1240', free_balance: 240000 })
  })

  it('reads a difference under one krona as agreement', () => {
    const registered = [{ id: 'a', bas_asset_account: '1220', acquisition_cost: 10000.4 }]
    expect(assetAccountCheckFrom({ category: 'equipment', account: '1220', cost: 10000.4, assetId: 'a' }, registered, balances({ '1220': 10000 }))).toBeNull()
  })
})

import { describe, it, expect } from 'vitest'
import { getBASReference } from '@/lib/bookkeeping/bas-reference'
import { getAccountName } from '@/lib/bookkeeping/client-account-names'
import { accountsOnOffer } from '@/lib/agent/categorize/select-account'

describe('client account display names', () => {
  // 6211 was labelled "Mobiltelefon", which is BAS 2026's name for 6212, so a
  // mobile plan booked on the landline account looked right on screen. An
  // account is shown with its BAS name or as the bare number, never with
  // another account's name.
  it('names the telephony accounts as BAS 2026 does', () => {
    for (const account of ['6211', '6212']) {
      expect([account, getBASReference(account)?.account_name], account).toContain(getAccountName(account))
    }
    expect(getAccountName('6212')).toBe('Mobiltelefon')
  })

  // bokföring.ai: the assistant's proposal is named from this map, else by its bare number
  // ("Förslag: 5612"), and 5820 read "Hotell" on a hired car's lines.
  it('names every account the assistant can answer with, hired cars as BAS names 5820', () => {
    for (const form of ['aktiebolag', 'enskild_firma'] as const) {
      for (const account of accountsOnOffer([], form)) expect(getAccountName(account), account).not.toBe(account)
    }
    expect(getAccountName('5820')).toBe(getBASReference('5820')?.account_name)
    expect(getAccountName('5830')).toBe('Kost & logi')
  })
})

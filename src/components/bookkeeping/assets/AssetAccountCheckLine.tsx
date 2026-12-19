'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { AttnLine } from '@/components/ui/attn-line'
import { formatCurrency } from '@/lib/utils'
import { isBasFreeAccountName } from '@/lib/bokslut/assets/asset-account-ranges'
import type { AssetCategory } from '@/types'

/** GET /api/assets/account-check's answer when the books and the register disagree. */
export interface AssetAccountCheckView {
  account_number: string
  account_name: string | null
  register_cost: number
  ledger_balance: number
  holder: { account_number: string; account_name: string | null; free_balance: number } | null
}

export interface AssetAccountCheckParams {
  category: AssetCategory
  cost: number
  /** A date in the räkenskapsår to compare in (the disposal date, or today on a create). */
  date: string
  /** Empty: the account a create would get. */
  account?: string
  assetId?: string
}

/**
 * Whether the books carry the asset on its asset account
 * (lib/bokslut/assets/asset-account-check.ts), asked again a moment after
 * the figures stop changing. Null while asking, when they agree, and when
 * the question cannot be asked: the line is a help, never a gate.
 */
export function useAssetAccountCheck(params: AssetAccountCheckParams | null): AssetAccountCheckView | null {
  const [check, setCheck] = useState<AssetAccountCheckView | null>(null)
  const key = params
    ? new URLSearchParams({
        category: params.category,
        cost: String(params.cost),
        date: params.date,
        ...(params.account ? { account: params.account } : {}),
        ...(params.assetId ? { asset_id: params.assetId } : {}),
      }).toString()
    : null
  useEffect(() => {
    setCheck(null)
    if (!key) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      fetch(`/api/assets/account-check?${key}`)
        .then(async (response) => {
          if (!response.ok) return
          const body = (await response.json()) as { data: AssetAccountCheckView | null }
          if (!cancelled) setCheck(body.data ?? null)
        })
        .catch(() => {
          // A help line, never a gate: without an answer the page shows no line.
        })
    }, 400)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [key])
  return check
}

/** "1224 Datorer (ej för produktion)"; a BAS free account's "(Fritt konto ...)" says nothing, so its number alone. */
function accountLabel(account: string, name: string | null): string {
  return name && !isBasFreeAccountName(name) ? `${account} ${name}` : account
}

/**
 * The difference in words. On the disposal page always (a disposal from an
 * account that does not carry the asset posts the wrong lines), with the
 * way to set it right first; in the create dialog only when another account
 * carries the asset, the case the person can act on there.
 */
export function AssetAccountCheckLine({
  check,
  mode,
  cost,
}: {
  check: AssetAccountCheckView
  mode: 'create' | 'dispose'
  cost: number
}) {
  const t = useTranslations('assets.account_check')
  if (mode === 'create' && !check.holder) return null
  const account = accountLabel(check.account_number, check.account_name)
  const holder = check.holder ? accountLabel(check.holder.account_number, check.holder.account_name) : null
  const sentences = [
    t(mode === 'create' ? 'short_create' : 'short', {
      ledger: formatCurrency(check.ledger_balance),
      account,
      register: formatCurrency(check.register_cost),
    }),
    mode === 'dispose' ? t('disposal_credits', { account: check.account_number, cost: formatCurrency(cost) }) : null,
    holder && check.holder ? t('holder', { holder, balance: formatCurrency(check.holder.free_balance) }) : null,
    check.holder
      ? mode === 'create'
        ? t('holder_create', { holder: check.holder.account_number })
        : t('holder_dispose', { account: check.account_number, holder: check.holder.account_number })
      : null,
  ].filter((sentence): sentence is string => !!sentence)
  // On the disposal page the way out is a verifikat moving the cost first:
  // the action opens Ny verifikation (the sidebar's own link).
  return (
    <AttnLine
      action={mode === 'dispose' && check.holder ? { label: t('new_voucher'), href: '/bookkeeping?new' } : undefined}
    >
      {sentences.join(' ')}
    </AttnLine>
  )
}

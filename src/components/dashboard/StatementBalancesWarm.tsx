'use client'

import { useEffect, useState } from 'react'
import { unstable_serialize, useSWRConfig } from 'swr'
import { useCompanyOptional } from '@/contexts/CompanyContext'
import { isBankCashAccount } from '@/lib/cash-accounts/invoice-payee-rules'
import type { CashAccountWithBank } from '@/lib/cash-accounts/labels'
import { hasKeptStatementBalances, useCashAccountStatementBalances } from '@/lib/reference-data/hooks'
import { refKeys } from '@/lib/reference-data/keys'
import { whenIdle } from '@/components/system/PrefetchWhenIdle'

/**
 * bokföring.ai: reads the bank accounts' statement balances once the page the
 * person opened has loaded and the browser is idle, so this browser keeps
 * them before Bankrader is opened (useCashAccountStatementBalances keeps the
 * company's last answer). Bankrader's account picker shows the total beside
 * "Alla källor"; read only by that page, the amount came after the picker had
 * been drawn, and its longer label wrapped the toolbar and moved the list
 * down 40 to 48 px on a first visit (our rule: the finished layout on the
 * first paint). Only where a bank account has no balance a bank reported (the
 * statement is then its only figure) and nothing is kept yet: Bankrader reads
 * them again itself on every visit.
 */
export function StatementBalancesWarm() {
  const companyId = useCompanyOptional()?.company?.id ?? null
  // The accounts the layout read for its seed (ReferenceDataSeed), looked at
  // where they lie: useCashAccounts would ask the server for them again on
  // every page load. No seed (its read failed), no warm-up.
  const { fallback } = useSWRConfig()
  const seeded = companyId
    ? (fallback?.[unstable_serialize(refKeys.cashAccounts(companyId))] as CashAccountWithBank[] | undefined)
    : undefined
  const wanted = (seeded ?? []).some(
    (account) =>
      account.enabled !== false &&
      isBankCashAccount(account) &&
      (account.balance == null || account.balance_updated_at == null),
  )
  const [read, setRead] = useState(false)
  useEffect(() => {
    if (!companyId || !wanted || hasKeptStatementBalances(companyId)) return
    return whenIdle(() => setRead(true))
  }, [companyId, wanted])
  return read ? <ReadStatementBalances /> : null
}

function ReadStatementBalances() {
  useCashAccountStatementBalances()
  return null
}

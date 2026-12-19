import { NextResponse } from 'next/server'
import { withRouteContext } from '@/lib/api/with-route-context'
import { errorResponse } from '@/lib/errors/get-structured-error'
import { assetAccountCheck } from '@/lib/bokslut/assets/asset-account-check'
import { chartAwareDefaultAccounts } from '@/lib/bokslut/assets/asset-chart-accounts'
import { DEFAULT_ACCOUNTS_BY_CATEGORY } from '@/lib/bokslut/assets/asset-service'
import { ACCOUNT_NUMBER_RE, ISO_DATE_RE } from '@/lib/invariants'
import type { AssetCategory } from '@/types'

const CATEGORIES: readonly AssetCategory[] = [
  'immaterial', 'building', 'land', 'land_improvement', 'leasehold_improvement',
  'machinery', 'equipment', 'vehicle', 'computer', 'other_tangible',
]

/**
 * GET /api/assets/account-check?category=computer&cost=32000&date=2026-12-15
 *   [&account=1224][&asset_id=...]
 *
 * Whether the books carry the asset on its asset account in the räkenskapsår
 * of the date (lib/bokslut/assets/asset-account-check.ts), for the create
 * dialog and the disposal page. Without an account the one a create would
 * get (the chart-aware default). Answers { data: null } when they agree or
 * the date falls in no räkenskapsår; otherwise the account, both figures and
 * the account that likely holds the asset, with the names from the
 * company's own chart. Reads only.
 */
export const GET = withRouteContext('assets.account_check', async (request, ctx) => {
  const { supabase, companyId, log, requestId } = ctx
  const url = new URL(request.url)
  const category = url.searchParams.get('category') as AssetCategory | null
  const cost = Number(url.searchParams.get('cost'))
  const date = url.searchParams.get('date') ?? ''
  const assetId = url.searchParams.get('asset_id') || undefined
  let account = url.searchParams.get('account') ?? ''
  if (!category || !CATEGORIES.includes(category) || !Number.isFinite(cost) || cost <= 0 || !ISO_DATE_RE.test(date)) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'category, cost and date are required' } }, { status: 400 })
  }
  if (account && !ACCOUNT_NUMBER_RE.test(account)) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'account is four digits' } }, { status: 400 })
  }
  try {
    if (!account) {
      account = (await chartAwareDefaultAccounts(supabase, companyId, category, DEFAULT_ACCOUNTS_BY_CATEGORY[category])).asset
    }
    const { data: periods, error } = await supabase
      .from('fiscal_periods')
      .select('id, period_end')
      .eq('company_id', companyId)
      .lte('period_start', date)
      .gte('period_end', date)
      .limit(1)
    if (error) throw new Error(`fiscal_periods read failed: ${error.message}`)
    const period = (periods ?? [])[0] as { id: string; period_end: string } | undefined
    if (!period) return NextResponse.json({ data: null })

    const check = await assetAccountCheck(supabase, companyId, period, { category, account, cost, assetId })
    if (!check) return NextResponse.json({ data: null })

    const numbers = [check.account_number, ...(check.holder ? [check.holder.account_number] : [])]
    const { data: chart, error: chartError } = await supabase
      .from('chart_of_accounts')
      .select('account_number, account_name')
      .eq('company_id', companyId)
      .in('account_number', numbers)
    if (chartError) throw new Error(`chart_of_accounts read failed: ${chartError.message}`)
    const names = new Map(((chart ?? []) as Array<{ account_number: string; account_name: string }>).map((row) => [row.account_number, row.account_name]))
    return NextResponse.json({
      data: {
        ...check,
        account_name: names.get(check.account_number) ?? null,
        holder: check.holder ? { ...check.holder, account_name: names.get(check.holder.account_number) ?? null } : null,
      },
    })
  } catch (err) {
    return errorResponse(err, log, { requestId })
  }
})

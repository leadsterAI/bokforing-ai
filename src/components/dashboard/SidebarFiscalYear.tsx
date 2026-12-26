'use client'

import { useTranslations } from 'next-intl'
import { ContextPicker } from '@/components/common/ContextPicker'
import { ALL_YEARS_VALUE } from '@/components/common/fiscal-year-storage'
import { useFiscalScopeChoice } from '@/components/providers/FiscalScopeProvider'
import { fiscalYearShortName } from '@/lib/bookkeeping/suggest-fiscal-period'
import { resolveAppFiscalChoice } from '@/lib/reference-data/fiscal-scope'

/**
 * A year across two calendar years as Hem's bar says it, "2026/27" (fiscalYearShortName gives "2026/2027"):
 * in the narrow company row the long form left the company's name three lines tall. Any other name as it is.
 */
function compactYear(short: string): string {
  const both = /^(\d{4})\/(\d{4})$/.exec(short)
  return both && Number(both[2]) === Number(both[1]) + 1 ? `${both[1]}/${both[2].slice(2)}` : short
}

/**
 * The fiscal year as app-wide context, in the company row that heads the
 * sidebar (company tile, name, "2026", up-down chevron). Every page reads the same choice through
 * useFiscalScope, so no page carries a year picker of its own.
 *
 * `placement="sheet"`: the same choice in the phone's menu sheet, which has
 * no sidebar. There it is a button with its own chevron, beside the company.
 */
export function SidebarFiscalYear({ placement = 'row' }: { placement?: 'row' | 'sheet' } = {}) {
  const t = useTranslations('fiscal_year')
  const { choice: restored, periods, ready, setChoice } = useFiscalScopeChoice()
  if (periods.length === 0) return null

  // The person's own pick is in localStorage, so the server's markup cannot
  // know it. Until it is restored the chip shows the year a person without a
  // pick gets, not "Alla år": that label is wrong for almost everyone and
  // wider, so the row resized when the page hydrated.
  const choice = ready ? restored : resolveAppFiscalChoice(periods, null)
  const selected = choice ? periods.find((p) => p.id === choice) : null
  const short = selected ? compactYear(fiscalYearShortName(selected.name)) : t('all_years_short')
  const annotationFor = (locked: boolean, closed: boolean) =>
    locked ? t('badge_locked').toLowerCase() : closed ? t('badge_closed').toLowerCase() : undefined

  return (
    <ContextPicker
      variant={placement === 'sheet' ? 'toolbar' : 'quiet'}
      // The company row it sits in carries the up-down chevron.
      hideChevron={placement === 'row'}
      items={[
        { id: ALL_YEARS_VALUE, label: t('all_years') },
        ...periods.map((p) => ({ id: p.id, label: p.name, annotation: annotationFor(!!p.locked_at, !!p.is_closed) })),
      ]}
      value={choice ?? ALL_YEARS_VALUE}
      onChange={(id) => setChoice(id === ALL_YEARS_VALUE ? null : id)}
      triggerLabel={short}
      // bokföring.ai, our rule (a reload changes nothing on the screen): never
      // drawn disabled while the pick is restored. The server's markup and
      // every full load drew the year at 40 % until the browser had read the
      // stored pick, then at full strength, on every page. A pick made before
      // the restore is the person's pick: the restore then leaves it alone.
      ariaLabel={t('sidebar_aria', { year: short })}
    />
  )
}

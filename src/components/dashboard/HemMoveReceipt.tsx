'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { fiscalYearName, fiscalYearShortName } from '@/lib/bookkeeping/suggest-fiscal-period'
import { MIGRATION_PROVIDERS } from '@/lib/providers/catalog'
import { MIGRATION_RESOURCES, type MigrationResource } from '@/lib/providers/migration-contract'
import type { MoveReceipt, MoveReceiptGap, MoveReceiptSource, MoveSourceId } from '@/lib/providers/move-receipt'
import { saveUiState } from '@/lib/ui-state/client'

const GROUP_LABEL_CLASS = 'text-[12px] font-medium text-muted-foreground'

/**
 * Hem's receipt of the company's move here (lib/providers/move-receipt.ts):
 * what came in from each source, what did not and what is left to do, with
 * the way to Import och flytt, where all of it is handled. A group with
 * nothing in it is left out. Closing it hides it for this person until
 * something newer is moved (ui_state.move_receipt_closed).
 */
export function HemMoveReceipt({ receipt, companyId }: { receipt: MoveReceipt; companyId: string }) {
  const t = useTranslations('hem')
  const tExtensions = useTranslations('extensions')
  const locale = useLocale()
  const router = useRouter()
  const [closing, setClosing] = useState(false)
  const [closedMove, setClosedMove] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)

  // By the move it told of: a newer one, read by the refresh below, is shown.
  if (closedMove === receipt.movedAt) return null

  const nameOf = (id: MoveSourceId) => MIGRATION_PROVIDERS.find((provider) => provider.id === id)?.name ?? t('move_source_file')
  const registerName = (resource: MigrationResource) => tExtensions(`ext_arcim_job_resource_${resource}`)
  const listOf = (items: string[]) => new Intl.ListFormat(locale, { type: 'conjunction' }).format(items)

  function gapText(gap: MoveReceiptGap): string {
    switch (gap.kind) {
      case 'years':
        return t('move_gap_years', {
          count: gap.years.length,
          years: listOf(gap.years.map((year) => fiscalYearShortName(fiscalYearName(year.start, year.end)))),
        })
      case 'missing':
        return t(`move_gap_missing_${gap.resource}`, { count: gap.count })
      case 'refused':
        return t(`move_gap_refused_${gap.resource}`, { provider: nameOf(gap.provider) })
      case 'skipped':
        return t(`move_gap_${gap.reason}`, { count: gap.count, resource: gap.resource })
      case 'paid_supplier_invoices':
        return t('move_gap_paid_supplier_invoices')
      case 'not_in_move': {
        // Under "Kom inte med", as its siblings say it: "Kunder och leverantörer, som flytten inte omfattade".
        const what = listOf(gap.resources.map((resource) => registerName(resource).toLowerCase()))
        return t('move_gap_not_in_move', { what: what.charAt(0).toLocaleUpperCase(locale) + what.slice(1) })
      }
    }
  }

  async function close() {
    setClosing(true)
    setFailed(false)
    try {
      const res = await saveUiState({ move_receipt_closed: { [companyId]: receipt.movedAt } })
      if (!res.ok) throw new Error('save failed')
      setClosedMove(receipt.movedAt)
      router.refresh()
    } catch {
      setFailed(true)
    } finally {
      setClosing(false)
    }
  }

  const only = receipt.sources.length === 1 ? receipt.sources[0] : null

  return (
    <section aria-labelledby="hem-move-receipt-title" className="@container">
      <h2 id="hem-move-receipt-title" className="text-[15px] font-medium text-strong">
        {only && only.id !== 'sie' ? t('move_title', { source: nameOf(only.id) }) : t('move_title_several')}
      </h2>
      <div className="mt-3 grid max-w-[880px] gap-x-12 gap-y-5 @2xl:grid-cols-2">
        {/* What came in, said in one sentence per source: "2 år och 238 bokförda affärer kom med." */}
        <div className="space-y-1.5 text-[13px]" data-ph-mask="">
          {receipt.sources.map((source) => (
            <SourceCounts key={source.id} source={source} name={only ? null : nameOf(source.id)} fromFile={source.id === 'sie'} listOf={listOf} />
          ))}
        </div>
        {(receipt.notIn.length > 0 || receipt.left) && (
          <div className="space-y-5">
            {receipt.notIn.length > 0 && (
              <Group label={t('move_not_in')}>
                <ul className="space-y-1.5 text-[13px]" data-ph-mask="">
                  {receipt.notIn.map((gap, index) => (
                    <li key={index}>{gapText(gap)}</li>
                  ))}
                </ul>
              </Group>
            )}
            {receipt.left && (
              <Group label={t('move_left')}>
                <p className="text-[13px]">
                  {receipt.left.kind === 'stopped'
                    ? t('move_left_stopped', { provider: nameOf(receipt.left.provider) })
                    : t('move_left_review', { count: receipt.left.count })}
                </p>
              </Group>
            )}
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" asChild>
          <Link href={receipt.href}>{t('move_open')}</Link>
        </Button>
        <Button type="button" variant="ghost" onClick={() => void close()} loading={closing}>
          {t('move_close')}
        </Button>
      </div>
      {failed && (
        <p className="mt-2 text-[13px] text-destructive" role="alert">
          {t('move_close_failed')}
        </p>
      )}
    </section>
  )
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <h3 className={GROUP_LABEL_CLASS}>{label}</h3>
      <div className="mt-1.5">{children}</div>
    </div>
  )
}

/** One source's counts in one sentence, each kind that came in by its everyday name; the source's name only where there are several. */
function SourceCounts({
  source,
  name,
  fromFile,
  listOf,
}: {
  source: MoveReceiptSource
  name: string | null
  /** A file, not a program: "Från SIE-filen kom ...", never "Från SIE-fil kom ...". */
  fromFile: boolean
  listOf: (items: string[]) => string
}) {
  const t = useTranslations('hem')
  const items = [
    source.years > 0 ? t('move_count_years', { count: source.years }) : null,
    source.vouchers > 0 ? t('move_count_vouchers', { count: source.vouchers }) : null,
    ...MIGRATION_RESOURCES.map((resource) => ((source.records[resource] ?? 0) > 0 ? t(`move_count_${resource}`, { count: source.records[resource] ?? 0 }) : null)),
  ].filter((item): item is string => item !== null)
  if (items.length === 0) return null
  const said = listOf(items)
  // One year a file: "Från SIE-filen kom ..." for one, "Från SIE-filerna kom ..." for several.
  return (
    <p>
      {!name ? t('move_in_line', { items: said }) : fromFile ? t('move_in_line_from_file', { files: Math.max(1, source.years), items: said }) : t('move_in_line_from', { source: name, items: said })}
    </p>
  )
}

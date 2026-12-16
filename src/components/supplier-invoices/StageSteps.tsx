'use client'

import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import {
  stageIndex,
  type SupplierInvoiceLadderStage,
  type SupplierInvoiceStage,
} from '@/lib/supplier-invoices/stages'

/**
 * The invoice page's stage strip: one cell per Inköp stage, the stage name
 * and, on a done or current cell, the date it happened. A future cell is
 * the name alone; what each step takes lives behind the page's "?".
 *
 * By the strip's own width, not the window's (beside both menus a 985 px
 * window leaves ~570 px, where five cells cut "Ink… 2026…"): the name beside
 * its date where a row has room, the name over its date where it is tighter,
 * and below that (a phone, an iPad beside both menus) a track of the stages
 * with the current one named, its date and the step count. Nothing is cut.
 */
export function StageSteps({
  stages,
  current,
  currentLabel,
  dateOf,
}: {
  stages: readonly SupplierInvoiceLadderStage[]
  current: SupplierInvoiceStage
  /** What the current stage is called when the page knows it better than its name ("Betalas 20 dec"); it carries its own day. */
  currentLabel?: string
  /** The date a done or current stage happened, or null when there is none. */
  dateOf: (stage: SupplierInvoiceLadderStage) => string | null
}) {
  const t = useTranslations('supplier_invoices')
  const idx = stageIndex(current)
  const stateOf = (s: SupplierInvoiceLadderStage): 'done' | 'now' | 'todo' => {
    const i = stageIndex(s)
    return idx < 0 ? 'todo' : i < idx ? 'done' : i === idx ? 'now' : 'todo'
  }
  // Measured at 12 px: "Registrerad" ~70 px, a date ~77 px. A cell takes
  // ~93 px for the name over its date and ~179 px for both on one line;
  // the attest step makes a sixth cell.
  const six = stages.length > 5
  const nowStage = stages.find((s) => stateOf(s) === 'now') ?? null
  const nowDate = nowStage && !currentLabel ? dateOf(nowStage) : null
  return (
    <div className="mb-5 @container">
      <div className={cn('hidden overflow-hidden', six ? '@[35rem]:flex' : '@[30rem]:flex')}>
        {stages.map((s) => {
          const state = stateOf(s)
          const label = state === 'now' ? currentLabel : undefined
          const date = state === 'todo' || label ? null : dateOf(s)
          return (
            <div
              key={s}
              className={cn(
                'flex min-w-0 flex-1 flex-col gap-x-2 gap-y-0.5 border-r-hairline px-2 py-2 last:border-r-0',
                six ? '@[68rem]:flex-row @[68rem]:items-baseline @[68rem]:px-3' : '@[57rem]:flex-row @[57rem]:items-baseline @[57rem]:px-3',
                state === 'now' && 'bg-secondary shadow-[inset_0_-2px_0_hsl(var(--foreground))]',
              )}
            >
              <span
                className={cn(
                  'text-xs font-semibold',
                  state === 'done' ? 'text-success' : state === 'now' ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {label ?? t(`stage_${s}`)}
              </span>
              {date && <span className="whitespace-nowrap text-xs tabular-nums text-foreground/80">{date}</span>}
            </div>
          )
        })}
      </div>
      <div className={cn('space-y-2', six ? '@[35rem]:hidden' : '@[30rem]:hidden')}>
        <div className="flex gap-1" aria-hidden="true">
          {stages.map((s) => {
            const state = stateOf(s)
            return (
              <span
                key={s}
                className={cn(
                  'h-1 flex-1 rounded-full',
                  state === 'done' ? 'bg-success' : state === 'now' ? 'bg-foreground' : 'bg-border',
                )}
              />
            )
          })}
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs">
          <p className="min-w-0">
            <span className="font-semibold text-foreground">{(nowStage && currentLabel) || t(`stage_${nowStage ?? current}`)}</span>
            {nowDate && <span className="ml-2 whitespace-nowrap tabular-nums text-foreground/80">{nowDate}</span>}
          </p>
          {nowStage && (
            <p className="whitespace-nowrap tabular-nums text-muted-foreground">
              {t('stage_step_counter', { current: stages.indexOf(nowStage) + 1, total: stages.length })}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

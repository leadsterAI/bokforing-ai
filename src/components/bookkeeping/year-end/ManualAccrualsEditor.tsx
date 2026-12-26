'use client'

import { useMemo } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { PlusIcon, TrashIcon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { intlDateLocale } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import LineDimensionFields from '@/components/dimensions/LineDimensionFields'
import { useCompanySettings } from '@/lib/reference-data/hooks'
import { PERIODISERING_TEMPLATES, type PeriodiseringTemplate } from '@/lib/bokslut/accruals/templates'
import {
  newManualAccrualEntry,
  templateOf,
  type ManualAccrualEntry,
} from '@/lib/bokslut/accruals/manual-items'

function makeId() {
  return Math.random().toString(36).slice(2, 10)
}

interface ManualAccrualsEditorProps {
  entries: ManualAccrualEntry[]
  onChange: (entries: ManualAccrualEntry[]) => void
  /** The year's last day (YYYY-MM-DD): the examples name its months. Absent: a calendar year's. */
  yearEnd?: string | null
}

/**
 * bokföring.ai: the months a hint's example names, by the year's own end: a
 * year that ends in August pays September's rent in August, not January's in
 * December. In the reader's language, as the bank or the calendar says them.
 */
export function exampleMonths(yearEnd: string | null | undefined, locale: string): { next: string; last: string } {
  const month = /^\d{4}-(\d{2})-\d{2}$/.exec(yearEnd ?? '')
  const last = month ? Number(month[1]) - 1 : 11
  const name = new Intl.DateTimeFormat(intlDateLocale(locale), { month: 'long', timeZone: 'UTC' })
  return { next: name.format(new Date(Date.UTC(2026, (last + 1) % 12, 15))), last: name.format(new Date(Date.UTC(2026, last, 15))) }
}

/**
 * The manual periodiseringar of a year-end close: one "Lägg till" per
 * PERIODISERING_TEMPLATES template (förutbetald hyra, försäkring,
 * prenumeration och övrig kostnad, upplupen kostnad, ränta och förbrukning,
 * förutbetald intäkt), then an editor per entry: amount, the balance and
 * result accounts (pre-filled, editable), the text, and kostnadsställe/projekt
 * for the result leg when the company uses dimensions. One editor for the
 * bokslut wizard and the periodisering page, in the reader's language
 * (accrual_editor.*): a template is named by its kind, so the Swedish name and
 * hint in PERIODISERING_TEMPLATES stay the data's own.
 */
export function ManualAccrualsEditor({ entries, onChange, yearEnd }: ManualAccrualsEditorProps) {
  const add = (template: PeriodiseringTemplate) => onChange([...entries, newManualAccrualEntry(template, makeId())])
  const update = (id: string, patch: Partial<ManualAccrualEntry>) =>
    onChange(entries.map((e) => (e.id === id ? { ...e, ...patch } : e)))
  const remove = (id: string) => onChange(entries.filter((e) => e.id !== id))
  const t = useTranslations('accrual_editor')
  const locale = useLocale()
  const months = useMemo(() => exampleMonths(yearEnd, locale), [yearEnd, locale])

  return (
    // Two columns by the editor's own width, not the window's: beside both menus at 768 px the two columns were
    // ~170 px and the longer names ran past their card.
    <div className="@container space-y-4">
      <div className="grid grid-cols-1 @[34rem]:grid-cols-2 gap-2">
        {PERIODISERING_TEMPLATES.map((template) => (
          <Button
            key={template.kind}
            variant="outline"
            onClick={() => add(template)}
            // From the top: two cards in a row share its height, and the name and its plus stand on the card's first line.
            className="items-start justify-start text-left h-auto px-3"
          >
            {/* Beside the name's line (8 px padding + half its 20 px line - half the 16 px icon): the hint under it may take two or three lines. */}
            <PlusIcon className="h-4 w-4 shrink-0 mt-2.5" />
            <span className="flex-1 min-w-0 py-2">
              <span className="block font-medium whitespace-normal text-pretty">{t(`template_${template.kind}`)}</span>
              {/* The hint is a sentence: it wraps in full (a CSS "…" makes Safari pop its own box). */}
              <span className="block text-xs text-muted-foreground whitespace-normal text-pretty">{t(`template_${template.kind}_hint`, months)}</span>
            </span>
          </Button>
        ))}
      </div>

      {entries.length > 0 && (
        <div className="space-y-3 pt-2">
          {entries.map((entry) => (
            <ManualAccrualEntryEditor
              key={entry.id}
              entry={entry}
              onChange={(patch) => update(entry.id, patch)}
              onRemove={() => remove(entry.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function ManualAccrualEntryEditor({
  entry,
  onChange,
  onRemove,
}: {
  entry: ManualAccrualEntry
  onChange: (patch: Partial<ManualAccrualEntry>) => void
  onRemove: () => void
}) {
  // Kostnadsställe/projekt for the result leg, shown only when the company
  // uses dimensions (read before the early return: hooks run every render).
  const { settings: companySettings } = useCompanySettings()
  const t = useTranslations('accrual_editor')
  const dimensionsEnabled = companySettings?.dimensions_enabled === true
  const template = templateOf(entry.templateKind)
  if (!template) return null
  const primaryLabel = t(
    template.side === 'prepaid'
      ? 'account_17xx'
      : template.side === 'deferred_revenue'
        ? 'account_29xx_deferred'
        : 'account_29xx',
  )
  const secondaryLabel = t(template.side === 'deferred_revenue' ? 'revenue_account' : 'expense_account')

  return (
    <div className="rounded-lg p-3 space-y-3 bg-control shadow-raised">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{t(`template_${template.kind}`)}</p>
        <Button variant="ghost" size="icon" onClick={onRemove} aria-label={t('remove')}>
          <TrashIcon className="h-4 w-4" />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">{t('amount')}</Label>
          <Input
            type="number"
            step="1"
            min="0"
            value={entry.amount}
            onChange={(e) => onChange({ amount: e.target.value })}
            className="tabular-nums h-8"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{primaryLabel}</Label>
          <Input
            value={entry.primaryAccount}
            onChange={(e) => onChange({ primaryAccount: e.target.value })}
            className="tabular-nums h-8"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{secondaryLabel}</Label>
          <Input
            value={entry.secondaryAccount}
            onChange={(e) => onChange({ secondaryAccount: e.target.value })}
            placeholder={t('account_placeholder')}
            className="tabular-nums h-8"
          />
        </div>
        <div className="space-y-1 col-span-2">
          <Label className="text-xs">{t('description')}</Label>
          <Input
            value={entry.description}
            onChange={(e) => onChange({ description: e.target.value })}
            placeholder={t('description_placeholder')}
            className="h-8"
          />
        </div>
        {dimensionsEnabled && (
          <div className="col-span-2">
            <LineDimensionFields
              dimensions={entry.dimensions}
              onChange={(dimNo, code) => {
                const next = { ...(entry.dimensions ?? {}) }
                const trimmed = code?.trim()
                if (trimmed) next[dimNo] = trimmed
                else delete next[dimNo]
                onChange({ dimensions: next })
              }}
              inputClassName="h-8"
            />
          </div>
        )}
      </div>
    </div>
  )
}

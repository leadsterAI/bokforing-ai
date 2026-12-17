'use client'

import { ChevronLeftIcon } from '@/components/icons'
import { useTranslations } from 'next-intl'
import { StepRail } from '@/components/bokslut/StepRail'

interface ImportWizardRailProps<S extends string> {
  /** The wizard's steps in order. Empty for a state without steps (a running SIE job). */
  steps: readonly S[]
  current: S | null
  label: (step: S) => string
  /** Back to the import choices: the rail's first crumb. */
  onBack?: () => void
}

/**
 * The import wizards' chrome: one compact row with "Tillbaka till val" as the
 * first crumb and the steps as the rail the bokslut and årsredovisning pages
 * use. It replaces the ghost back button, the bordered progress card with its
 * bar, and the step-card titles that restated the current step.
 *
 * Where the row does not fit (beside both menus at 985 px the bank import's
 * "4 Resultat" ran past the edge, out of sight at its own step) the steps
 * stack their names under the dots (StepRail stackWhenNarrow).
 */
export function ImportWizardRail<S extends string>({
  steps,
  current,
  label,
  onBack,
}: ImportWizardRailProps<S>) {
  const t = useTranslations('import')
  const currentIndex = current === null ? -1 : steps.indexOf(current)

  if (!onBack && steps.length === 0) return null

  return (
    // Aligned to the dots' row (h-7), not the middle: with the names stacked
    // under the dots the crumb sat between the two lines.
    <div className="flex min-w-0 items-start gap-3">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-7 shrink-0 items-center gap-1 text-xs text-muted-foreground transition-colors duration-150 hover:text-foreground pointer-coarse:-my-1.5 pointer-coarse:h-10"
        >
          <ChevronLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
          {t('back_to_choices')}
        </button>
      )}
      {onBack && steps.length > 0 && <span className="mt-1.5 h-4 w-px shrink-0 bg-border" aria-hidden="true" />}
      {steps.length > 0 && (
        <StepRail
          compact
          stackWhenNarrow
          className="min-w-0 flex-1"
          ariaLabel={t('wizard_steps_label')}
          steps={steps.map((step, i) => ({
            key: step,
            label: label(step),
            state: i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'upcoming',
          }))}
        />
      )}
    </div>
  )
}

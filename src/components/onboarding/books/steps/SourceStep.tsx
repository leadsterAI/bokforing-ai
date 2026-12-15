'use client'

import { useTranslations } from 'next-intl'
import { BRANCH_PROVIDERS } from '@/lib/onboarding-journey/branch'
import Question from '@/components/onboarding/journey/Question'
import { Pill } from '../ui/Pills'
import type { BooksCtx } from '../context'

/**
 * Var fanns bokföringen innan? One column of equal rows: the providers with
 * their logo, the SIE file as the last row of the same list, a new business
 * as one quiet row below it. Visma and Bokio go SIE first (their API does
 * not hand out the ledger); the rest log in. No skip row in the list: the
 * books come in, or the business is new (the shell's "Hoppa över tills
 * vidare" is the way out). The original's hosted app states its data region
 * under the list; Bokföring.ai shows no such line until it can back one.
 */

export function SourceStep({ ctx }: { ctx: BooksCtx }) {
  const t = useTranslations('books')
  const { dispatch, flags } = ctx
  const providers = flags.hasMigration ? BRANCH_PROVIDERS : []

  return (
    <Question title={t('source_title')}>
      <div className="srclist">
        {providers.map((p, i) => (
          <Pill key={p.id} index={i} logo={p.logo} mark={p.mark} onClick={() => dispatch({ type: 'PICK_PROVIDER', provider: p.id })}>
            {p.name}
          </Pill>
        ))}
        <Pill index={providers.length} text onClick={() => dispatch({ type: 'PICK_SIE' })}>
          {t('source_sie')}
        </Pill>
        <hr className="srclist-sep" />
        <Pill index={providers.length + 1} text onClick={() => dispatch({ type: 'PICK_FRESH', flags })}>
          {t('source_fresh')}
        </Pill>
      </div>
      {/* The original's hosted app states its data region here (Stockholm, eu-north-1). Bokföring.ai
          runs elsewhere and claims nothing it cannot back, so the line is left out. */}
    </Question>
  )
}

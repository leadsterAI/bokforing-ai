'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { newEditorHref } from '@/lib/invoices/editor/new-editor-params'

/**
 * Fakturor before the first invoice: one sentence and one button, Skapa
 * faktura. Fetching old invoices from another program is the second, quiet
 * way. Nothing of the list (its tabs at 0, the filters) stands over it.
 */
export function InvoicesFirst({ canWrite }: { canWrite: boolean }) {
  const t = useTranslations('invoices')
  if (!canWrite) return <p className="max-w-[38rem] text-base text-muted-foreground">{t('first_none')}</p>
  return (
    <section aria-labelledby="invoices-first-title" className="max-w-[38rem]">
      <h2 id="invoices-first-title" className="text-xl font-semibold leading-snug text-strong text-balance">
        {t('first_title')}
      </h2>
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button asChild size="lg">
          <Link href={newEditorHref()}>{t('first_button')}</Link>
        </Button>
        <Link
          href="/import?mode=migration"
          className="inline-flex min-h-10 items-center text-sm text-foreground/80 underline decoration-foreground/25 underline-offset-[3px] hover:text-strong hover:decoration-foreground/60"
        >
          {t('first_import')}
        </Link>
      </div>
    </section>
  )
}

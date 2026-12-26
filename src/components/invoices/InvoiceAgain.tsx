'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ChevronRightIcon } from '@/components/icons'
import { newEditorHref } from '@/lib/invoices/editor/new-editor-params'
import type { InvoiceAgainRow } from '@/lib/invoices/invoice-again'
import { formatRowAmount } from '@/lib/utils'

/**
 * Fakturera igen on Fakturor: the customers invoiced last, one press each to a
 * new invoice with the same rows as the last one and today's dates (the copy
 * the invoice's own Kopiera faktura makes). Before: Ny faktura, Sök kund, the
 * name, the customer, then every row typed again.
 */
export function InvoiceAgain({ rows }: { rows: InvoiceAgainRow[] }) {
  const t = useTranslations('invoices')
  if (rows.length === 0) return null
  return (
    <section aria-labelledby="invoice-again-title" className="max-w-[38rem]">
      <h2 id="invoice-again-title" className="text-base font-semibold text-strong">
        {t('again_title')}
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{t('again_body')}</p>
      <ul className="mt-2">
        {rows.map((row) => (
          <li key={row.invoiceId} className="border-b-hairline last:border-b-0">
            <Link
              href={newEditorHref({ copyFromId: row.invoiceId })}
              className="group flex min-h-12 items-center gap-3 py-2.5 text-base leading-snug text-strong"
            >
              <span className="min-w-0 flex-1 text-pretty group-hover:underline group-hover:decoration-foreground/40 group-hover:underline-offset-[3px]" data-ph-mask="">
                {row.customerName}
              </span>
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{formatRowAmount(row.total, row.currency)}</span>
              <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

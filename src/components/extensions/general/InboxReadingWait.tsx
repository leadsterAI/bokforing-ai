'use client'

import { useTranslations } from 'next-intl'
import { WaitText } from '@/components/ui/wait-line'

/**
 * bokföring.ai: what a document the AI is reading will most likely turn out
 * to be, so the Inkorg rail can stand in that shape while it reads: a photo
 * is nearly always a kassakvitto, a PDF an invoice (documentKind null shows
 * every field). Only the shape of the wait: the reading decides the kind.
 */
export function expectedReadKind(fileName: string | null | undefined, mime: string | null | undefined): 'receipt' | null {
  if (mime) return mime.startsWith('image/') ? 'receipt' : null
  return fileName && /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(fileName) ? 'receipt' : null
}

/**
 * bokföring.ai: the rail's Typ block while the AI reads the document: the
 * labels in place and, past 300 ms, a bar where each answer comes, in the
 * words a reading usually gives (a receipt paid by a card the company has
 * not named yet), so the block is its final height before the answer.
 */
export function ReadingKindWait({ receipt }: { receipt: boolean }) {
  const t = useTranslations('inbox_workspace')
  return (
    <div aria-hidden="true" className="border-b-hairline px-4 py-3 text-xs space-y-1">
      <div className="flex gap-2">
        <span className="text-muted-foreground w-14 shrink-0">{t('doc_kind_label')}</span>
        <WaitText>{t(receipt ? 'doc_kind_receipt' : 'doc_kind_supplier_invoice')}</WaitText>
      </div>
      {receipt && (
        <div className="flex gap-2">
          <span className="text-muted-foreground w-14 shrink-0">{t('payment_label')}</span>
          <WaitText>{`${t('payment_card')} •• 0000 (${t('payment_card_unknown')}) · 12:00`}</WaitText>
        </div>
      )}
    </div>
  )
}

/**
 * bokföring.ai: the Kategori line while the AI reads the document: its
 * label, and a bar where the answer comes. As tall as the read line, whose
 * "Ändra" is a 40 px tap target on a touch screen.
 */
export function CategoryWait() {
  const tPicker = useTranslations('purchase_category_picker')
  return (
    <div aria-hidden="true" className="flex flex-wrap items-center gap-2 text-xs pointer-coarse:min-h-10">
      <span className="text-muted-foreground">{tPicker('label')}</span>
      <WaitText>{tPicker('none')}</WaitText>
    </div>
  )
}

/**
 * bokföring.ai: the Momsfördelning block a reading usually brings (one rate),
 * drawn as EditableFieldsList draws it, its rate and figures a bar each.
 */
export function VatSplitWait() {
  const t = useTranslations('inbox_workspace')
  return (
    <div aria-hidden="true" className="pt-2 border-t-hairline mt-3">
      <p className="text-xs text-muted-foreground mb-1.5">{t('vat_split_label')}</p>
      <div className="space-y-1">
        <div className="text-xs flex justify-between">
          <WaitText>25 %</WaitText>
          <WaitText className="tabular-nums">999,20 kr + 249,80 kr</WaitText>
        </div>
      </div>
    </div>
  )
}

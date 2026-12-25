'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { DocumentMagnifyingGlassIcon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { FocusDesk } from '@/components/inkorg/FocusDesk'
import { FocusStage, type FinePrintOpen } from '@/components/inkorg/FocusStage'
import { useDoorName } from '@/components/inkorg/door-icon'
import { BrandMark, GlyphMark } from '@/components/parties/BrandMark'
import { namesSkatteverket } from '@/lib/bookkeeping/skatteverket-payment'
import { todayIsoStockholm } from '@/lib/dates/iso'
import { shortDateTime } from '@/lib/inkorg/dates'
import { nothingRead } from '@/lib/inkorg/decision'
import { companionOf, doorOf, itemHeadline, type InkorgItem } from '@/lib/inkorg/items'
import { inboxItemHref } from '@/lib/inkorg/flag'
import { useLaunchAvailability } from '@/lib/launch/use-launch-availability'
import { useDocumentReading } from '@/lib/launch/use-document-reading'
import { formatCurrency } from '@/lib/utils'
import { useAskText } from '../DecisionList'
import { rowFace, shownTitle } from '../row-face'
import type { StageContext } from '../stage-context'
import { DocumentSheet, PaneHead, STAGE_ACTION_WIDTH, StageActions, StageEvidence, StageQuestion } from '../stage-parts'

/**
 * A document, opened exactly as Inkommande opens it (FocusStage): the
 * document on the left, the one question with its evidence, "Det här vet
 * vi", where it will be booked and the answers on the right, through the
 * focus view's own doors (useFocusActions: one click held for Ångra, the
 * voucher guard, Jag betalar i banken). Where Inkommande is still the
 * Underlag workspace for the company, the row leads there (ElsewhereStage).
 */
export default function DocumentStage({ inboxItemId, ctx }: { inboxItemId: string; ctx: StageContext }) {
  const t = useTranslations('decision_inbox')
  const [finePrint, setFinePrint] = useState<FinePrintOpen>({ booking: false, fields: false })
  const item = ctx.items.get(inboxItemId)
  const focus = ctx.focusActions

  if (!ctx.documentsOnDesk && item) return <ElsewhereStage item={item} ctx={ctx} />
  if (!ctx.documentsOnDesk || !item) {
    return (
      <div className="space-y-3">
        {!item && <p className="text-[13px] text-muted-foreground">{t('row_gone')}</p>}
        {/* Where Inkorg is the one inbox (the documents open here), Inkommande's address leads back here: no link. */}
        {!ctx.documentsOnDesk && (
          <Button asChild>
            <Link href={inboxItemHref(inboxItemId, ctx.documentsOnDesk)}>{t('open_in_incoming')}</Link>
          </Button>
        )}
      </div>
    )
  }

  return (
    <FocusStage
      item={item}
      companion={companionOf(item, ctx.read.toBook.inboxItems)}
      revision={focus.revision}
      finishing={focus.finishingId === item.id}
      finePrint={finePrint}
      onFinePrint={setFinePrint}
      onDone={(outcome) => focus.onDone(item, outcome)}
      startable={ctx.startable}
      ownerAccount={ctx.ownerAccount}
      paymentAccounts={ctx.paymentAccounts}
      onBack={ctx.close}
      onBook={(body, registersOnly) => focus.bookInOneClick(item, body, registersOnly)}
      canWrite={ctx.canWrite}
      openEditor={focus.editorRequest?.itemId === item.id ? focus.editorRequest.nonce : null}
    />
  )
}

/**
 * A document whose inbox is still the Underlag workspace: it is answered and
 * booked there, so the row shows what it is (the document, its name, where it
 * came from and when), the question its row puts, and the way there. The
 * help text promises the document and the next step when a row opens; the
 * bare button did neither. Where nothing reads documents (lib/launch) and
 * nothing is typed on it yet, the line says so first.
 */
function ElsewhereStage({ item, ctx }: { item: InkorgItem; ctx: StageContext }) {
  const t = useTranslations('decision_inbox')
  const tList = useTranslations('to_book_list')
  const locale = useLocale()
  const askText = useAskText()
  const doorName = useDoorName()
  const launch = useLaunchAvailability()
  const documentReading = useDocumentReading()
  const face = rowFace(ctx.row, { items: ctx.items, questions: ctx.read.questions, proposals: ctx.read.proposals, today: todayIsoStockholm() })
  const headline = itemHeadline(item)
  const unread = documentReading === false && nothingRead(item.extracted_data)
  // Headed by the document itself, as Inkommande heads it, also where the row is the bank row it was
  // found for (that row's text is the bank's, not the document's): the supplier or subject, else the
  // sender, else the file, else what it is.
  const party = headline.name ?? shownTitle(item.email_from)
  const skatteverket = party !== null && namesSkatteverket(party)
  return (
    <FocusDesk sheet={item.document_id ? <DocumentSheet documentId={item.document_id} /> : null}>
      <PaneHead
        name={party ?? headline.fileName ?? tList('underlag_document')}
        skatteverket={skatteverket}
        mark={
          // The sender's stored icon as the list wears it; a file name is no party, so it gets the document's glyph.
          party ? (
            skatteverket ? undefined : <BrandMark name={party} variant="mark" size={40} logoUrl={item.logo_url} />
          ) : (
            <GlyphMark size={40}>
              <DocumentMagnifyingGlassIcon aria-hidden="true" className="h-5 w-5 text-muted-foreground" />
            </GlyphMark>
          )
        }
        meta={[doorName(doorOf(item)), shortDateTime(item.created_at, locale)].join(' · ')}
        amount={headline.amount != null ? formatCurrency(headline.amount, headline.currency) : null}
      />
      <StageQuestion
        id={ctx.row.key}
        question={face.ask ? askText(face.ask) : t('open_in_incoming')}
        evidence={
          <StageEvidence>
            {unread && (
              <>
                {t('elsewhere_unread')}
                <br />
              </>
            )}
            {t(unread ? 'elsewhere_fill_in' : 'elsewhere_answer')}
          </StageEvidence>
        }
      >
        <StageActions>
          <Button asChild className={STAGE_ACTION_WIDTH}>
            <Link href={inboxItemHref(item.id, false)}>{t('open_in_incoming')}</Link>
          </Button>
        </StageActions>
      </StageQuestion>
    </FocusDesk>
  )
}

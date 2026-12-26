'use client'

// The review of ONE proposal on its fixed template (Att göra V8, KIT rules
// D1 and D2): head, underlag, the proposal as typed fields and the verifikat
// it posts, one reason line, the history behind a disclosure, and the
// actions in a fixed footer. The parts are the same in the Rutin drawer and
// on the full page (/pending/[id]); only their arrangement differs. Nothing
// here approves or rejects: the page that owns the queue passes its handlers.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/count-tile'
import { Input } from '@/components/ui/input'
import { useViewerLock } from '@/components/ui/viewer-lock'
import { AttnLine } from '@/components/ui/attn-line'
import { EmptyState } from '@/components/ui/empty-state'
import { HEM_HREF } from '@/lib/navigation/hem-address'
import { RECEIPTS_HREF } from '@/lib/next-thing/next-thing'
import { LateReveal, Skeleton } from '@/components/ui/skeleton'
import { PAGE_BOTTOM_BAR_PROPS } from '@/components/ui/fab-clearance'
import { QUIET_LINK_CLASS } from '@/components/ui/dry-table'
import { CheckIcon, ChevronRightIcon, DocumentTextIcon } from '@/components/icons'
import { cn, formatCurrency, formatDateLong } from '@/lib/utils'
import { postDocumentForm } from '@/lib/documents/direct-upload'
import { prepareDocumentUpload } from '@/lib/documents/shrink-image'
import { getErrorMessage } from '@/lib/errors/get-error-message'
import { spokenDate } from '@/lib/dates/spoken'
import { operationNumberOf } from '@/lib/pending-operations/operation-number'
import { foldReason } from '@/lib/pending-operations/reason-fold'
import { resolveWalkKey, walkKeyLegend, type WalkLegendAction } from '@/lib/pending-operations/review-walk-keys'
import { SECOND_PRESS_IDLE, SECOND_PRESS_WINDOW_MS, pressSecond, type SecondPressState } from '@/lib/pending-operations/second-press'
import { approvalLine } from '@/lib/pending-operations/approver'
import { HANDLED_ELSEWHERE_TEXT } from '@/lib/pending-operations/handled-elsewhere'
import { cannotBeUndone } from '@/lib/pending-operations/risk-tiers'
import { useAttribution } from '@/lib/attribution/use-attribution'
import type { PendingOperation, PendingOperationRejectionCategory } from '@/types'
import { OperationPreview, useComplianceWarningText } from './OperationPreview'
import { ProposalDocument } from './ProposalDocument'
import { ProposalNumber, proposalNumberLabel } from './ProposalNumber'
import { bankRowDocumentRef, type ProposalDocumentRef } from './proposal-document'
import { BesideSlotContext, Fact, FactList, MissingLabelsContext, MissingMark, PreviewDensityContext, ReviewTitleContext, STACKED_TEXT, factLabelText } from './preview-parts'
import {
  missingFields,
  NEVER_ON_A_RECEIPT,
  MATCH_DRIFT_MS,
  paidInvoiceOf,
  postedVerifikat,
  reasonRestatesMatch,
  proposalFacts,
  ROW_FILE_RARE,
  reviewHistory,
  reviewReason,
  rowsUnderlagState,
  stagedPostingLines,
  underlagOf,
  underlagState,
  type HistoryEvent,
  type ReviewBankRow,
  type RowsUnderlagState,
  type StepPosition,
  type UnderlagState,
} from './review-model'
import { useRowsUnderlag } from './use-rows-underlag'
import { rejectionCategoriesFor, rejectionCategoryKey } from './vocabulary'
import { useProposalTitle } from './proposal-title'
import { ShowBookkeeping, usePlainFacts } from './PlainFacts'
import { BuiltBookkeeping } from './BuiltBookkeeping'
import { verifikatBuiltAtApproval } from '@/lib/pending-operations/built-at-approval'

const SECTION_TITLE_CLASS = 'text-[15px] font-medium text-strong'
const SLOT_LABEL_CLASS = 'mb-1 text-xs font-medium text-muted-foreground'

/* -------------------------------------------------------------------- head */

/**
 * The headline number, where the proposal names an amount: what was paid or
 * is asked (plain-facts.ts), never the debit and credit sum of its verifikat,
 * and the receipt's own currency beside it ("46 kr (4,00 €)"). Hedvig, as
 * every headline number.
 */
export function ReviewAmount({ op, className }: { op: PendingOperation; className?: string }) {
  const plain = usePlainFacts()(op)
  if (!plain.amount) return null
  return (
    <p className={cn('font-display text-2xl tabular-nums text-strong', className)} data-ph-mask="">
      <span className="whitespace-nowrap">{plain.amount}</span>
      {plain.foreign && <span className="ml-2 whitespace-nowrap font-sans text-[13px] text-muted-foreground">({plain.foreign})</span>}
    </p>
  )
}

/** What and when, in plain words, under a proposal's head: "Programvara · 12 mars". */
export function ReviewFactsLine({ op, className }: { op: PendingOperation; className?: string }) {
  const plain = usePlainFacts()(op)
  if (!plain.line) return null
  return (
    <p className={cn('break-words text-[13px] text-muted-foreground', className)} data-ph-mask="">
      {plain.line}
    </p>
  )
}

/**
 * The one chip of what approving does, an exception only: "Kan inte ångras"
 * on a proposal that cannot be taken back (cannotBeUndone). Every other
 * proposal says what it does in its sentence, never in a risk word (convention 5).
 */
export function ReviewFinalChip({ op }: { op: PendingOperation }) {
  const t = useTranslations('pending')
  if (!cannotBeUndone(op.operation_type, op.risk_level)) return null
  return (
    <Badge variant="warning" className="shrink-0 font-normal">
      {t('badge_cannot_be_undone')}
    </Badge>
  )
}

/* ---------------------------------------------------------------- underlag */

/**
 * The underlag of the bank row a proposal names: the document pinned to the
 * row or matched to it from the inbox (GET /api/transactions/[id]/underlag,
 * the read the booking review uses). Tagged with the row it was read for, so
 * a slow answer for the previous proposal never shows under the next one.
 */
function useTransactionUnderlag(transactionId: string | null) {
  const [fetched, setFetched] = useState<{ id: string; document: ProposalDocumentRef | null; failed: boolean } | null>(null)
  // Read again once a receipt is uploaded here: what was read stays shown until the new answer replaces it.
  const [round, setRound] = useState(0)
  const reread = useCallback(() => setRound((n) => n + 1), [])
  useEffect(() => {
    if (!transactionId) return
    let cancelled = false
    fetch(`/api/transactions/${transactionId}/underlag`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((body: { data?: unknown }) => {
        if (!cancelled) setFetched({ id: transactionId, failed: false, document: bankRowDocumentRef(body.data) })
      })
      .catch(() => {
        if (!cancelled) setFetched({ id: transactionId, document: null, failed: true })
      })
    return () => {
      cancelled = true
    }
  }, [transactionId, round])
  const current = fetched?.id === transactionId ? fetched : null
  return { loading: transactionId != null && current == null, document: current?.document ?? null, failed: current?.failed ?? false, reread }
}

/**
 * An upload to a bank row from the review, kept beside the slot rather than in it: the review moves on
 * (or the drawer is drawn again) while a phone's photo still uploads, and the slot that comes back to
 * that row finds it running, or what failed, instead of an idle Ladda upp that would pin a second file.
 */
type RowUpload = { busy: boolean; failure: string | null; done: boolean }
const IDLE_UPLOAD: RowUpload = { busy: false, failure: null, done: false }
const rowUploads = new Map<string, RowUpload>()
const UPLOAD_DONE_HOLD_MS = 15_000
const rowUploadListeners = new Set<() => void>()
function setRowUpload(transactionId: string, state: RowUpload) {
  rowUploads.set(transactionId, state)
  rowUploadListeners.forEach((listener) => listener())
}
function useRowUpload(transactionId: string): RowUpload {
  return useSyncExternalStore(
    (listener) => {
      rowUploadListeners.add(listener)
      return () => {
        rowUploadListeners.delete(listener)
      }
    },
    () => rowUploads.get(transactionId) ?? IDLE_UPLOAD,
    () => IDLE_UPLOAD,
  )
}

/** Save the file and pin it to the bank row (POST /api/documents, then /api/transactions/[id]/attach-document). */
async function uploadReceiptToRow(
  transactionId: string,
  file: File,
  words: { pinFailed: string; network: string },
): Promise<boolean> {
  setRowUpload(transactionId, { busy: true, failure: null, done: false })
  const failed = (failure: string) => {
    setRowUpload(transactionId, { busy: false, failure, done: false })
    return false
  }
  try {
    const prepared = await prepareDocumentUpload(file)
    if (!prepared.ok) return failed(prepared.message)
    const form = new FormData()
    form.append('upload_source', 'file_upload')
    const saved = await postDocumentForm('/api/documents', form, prepared.file)
    const savedBody = (await saved.json().catch(() => null)) as { data?: { id?: string } } | null
    const documentId = savedBody?.data?.id
    if (!saved.ok || !documentId) return failed(getErrorMessage(savedBody, { statusCode: saved.status }))
    const pinned = await fetch(`/api/transactions/${transactionId}/attach-document`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ document_id: documentId }),
    })
    if (!pinned.ok) {
      const pinnedBody: unknown = await pinned.json().catch(() => null)
      return failed(`${words.pinFailed}: ${getErrorMessage(pinnedBody, { statusCode: pinned.status })}`)
    }
    // As the attach dialog: lists showing the row's receipt mark follow without a read.
    window.dispatchEvent(
      new CustomEvent('Accounted:transaction-document-linked', { detail: { transaction_id: transactionId, document_id: documentId } }),
    )
    // Done: the button stays off while the slot reads the file back, so a second press cannot pin another;
    // should the slot still read no file by then, it can be tried again.
    setRowUpload(transactionId, { busy: false, failure: null, done: true })
    setTimeout(() => {
      if (rowUploads.get(transactionId)?.done) setRowUpload(transactionId, IDLE_UPLOAD)
    }, UPLOAD_DONE_HOLD_MS)
    return true
  } catch {
    // Network-level failure: no answer came.
    return failed(words.network)
  }
}

/**
 * Ladda upp in a missing receipt's place: the file is saved and pinned to the
 * bank row the proposal books, as Bankrader's Matcha mot kvitto does, so the
 * verifikat takes it when the proposal is approved (or at once, approved
 * meanwhile: the pin follows a booked row onto its verifikat), and the slot
 * shows it. It said only "under Kvitton", a page away.
 */
function ReceiptUploadHere({ transactionId, onAttached }: { transactionId: string; onAttached: () => void }) {
  const tUpload = useTranslations('document_upload')
  const tAttach = useTranslations('tx_attach_dialog')
  const { canWrite, lockedTitle } = useViewerLock()
  const inputRef = useRef<HTMLInputElement>(null)
  const upload = useRowUpload(transactionId)
  const start = (file: File) => {
    void uploadReceiptToRow(transactionId, file, { pinFailed: tAttach('error_toast'), network: tUpload('network_error') }).then(
      (ok) => {
        if (ok) onAttached()
      },
    )
  }
  return (
    <div className="flex flex-col items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) start(file)
        }}
      />
      <Button
        variant="outline"
        loading={upload.busy}
        disabled={upload.busy || upload.done || !canWrite}
        title={!canWrite ? lockedTitle : undefined}
        onClick={() => inputRef.current?.click()}
      >
        {tUpload('upload_button')}
      </Button>
      {/* Said here, under the button: never a toast for a failure. */}
      {upload.failure && (
        <p role="alert" className="max-w-[36ch] text-pretty text-xs text-destructive">
          {upload.failure}
        </p>
      )}
    </div>
  )
}

/** A bank row as the review states it: when (the day as the head says it) and what, one quiet line under it, the amount on the right. */
function BankRowLine({ row, className, children }: { row: ReviewBankRow | null; className?: string; children: ReactNode }) {
  const locale = useLocale()
  return (
    <div className={cn('flex min-h-11 items-center gap-4 py-2 text-[13px]', className)}>
      <div className="min-w-0 flex-1">
        {row && (
          // data-ph-mask: the bank's text names a counterparty.
          <p className="break-words text-strong" data-ph-mask="">
            {[row.date ? spokenDate(row.date, locale) : null, row.text].filter(Boolean).join(' · ')}
          </p>
        )}
        {children}
      </div>
      {row && row.amount !== null && (
        <span className="shrink-0 tabular-nums text-strong" data-ph-mask="">
          {formatCurrency(row.amount, row.currency)}
        </span>
      )}
    </div>
  )
}

/**
 * The files on the bank rows of a samlingsverifikat: one line per row that
 * has one, the row as the review states a bank row and its file under it,
 * opened in a new tab as each row of a bulk link proposal is. A row without
 * a file is not listed. Under the list: how many rows could not be read, and
 * the way to the rows past the first read. Empty only after the reviewer
 * asked for the rest and no row had a file: it then says so.
 */
export function ReviewRowFiles({
  rows,
  onReadRest,
}: {
  rows: Extract<RowsUnderlagState, { kind: 'list' }>
  onReadRest: () => void
}) {
  const t = useTranslations('pending')
  const tViewer = useTranslations('document_viewer')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const askedForRest = useRef(false)
  const allRead = rows.read >= rows.total
  // The button that asked for the rest is gone once the rest has landed. The
  // focus it held goes to the heading of the list it filled, never to
  // nothing: on the full page a key pressed with the focus on nothing acts on
  // the whole proposal, and a screen reader would start over from the top.
  useEffect(() => {
    if (!allRead || !askedForRest.current) return
    askedForRest.current = false
    const active = document.activeElement
    if (!active || active === document.body) headingRef.current?.focus({ preventScroll: true })
  }, [allRead])
  return (
    <div>
      <h3 ref={headingRef} tabIndex={-1} className={cn(SLOT_LABEL_CLASS, 'outline-none')}>
        {t('preview_link_document_heading')}
      </h3>
      {rows.files.length > 0 && (
        <ul className="border-t-hairline">
          {rows.files.map((file) => (
            <li key={file.transactionId} className="relative border-b-hairline">
              <BankRowLine row={file.bankRow}>
                {/* On a touch screen the whole row opens the file: the link alone is a 16px target. */}
                <a
                  href={`/api/documents/${file.document.documentId}/inline`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    QUIET_LINK_CLASS,
                    'break-words rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 pointer-coarse:after:absolute pointer-coarse:after:inset-0',
                  )}
                  data-ph-mask=""
                >
                  {file.document.fileName ?? t('link_preview_file')}
                  <span className="sr-only">, {tViewer('open_in_new_tab')}</span>
                </a>
              </BankRowLine>
            </li>
          ))}
        </ul>
      )}
      {rows.failed > 0 && <p className="py-2 text-[13px] text-muted-foreground">{t('review_rows_underlag_failed', { count: rows.failed })}</p>}
      {allRead && rows.files.length === 0 && rows.failed === 0 && (
        <p className="py-2 text-[13px] text-muted-foreground">{t('review_no_underlag')}</p>
      )}
      {rows.read < rows.total && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
          <p className="min-w-0 flex-1 basis-48 text-[13px] text-muted-foreground">
            {t('review_rows_underlag_read', { read: rows.read, total: rows.total })}
          </p>
          <Button
            variant="outline"
            loading={rows.reading}
            onClick={() => {
              askedForRest.current = true
              onReadRest()
            }}
          >
            {t('review_rows_underlag_rest')}
          </Button>
        </div>
      )}
    </div>
  )
}

const NO_ROWS: readonly string[] = []

/**
 * The underlag slot: the real file shown as the file (the proposal's own, or
 * the one on the bank row it names), the bank row the proposal acts on, the
 * files on the rows of a batch, or the plain state that there is none.
 * Renders nothing for a proposal with no underlag to speak of (a new
 * customer).
 */
export function ReviewUnderlag({
  op,
  viewerClassName,
  slot = false,
}: {
  op: PendingOperation
  viewerClassName: string
  /** The full-page template: the slot keeps its place for a proposal with no underlag, and says so. */
  slot?: boolean
}) {
  const t = useTranslations('pending')
  const tHem = useTranslations('hem')
  const tInbox = useTranslations('inbox_workspace')
  const underlag = underlagOf(op)
  const ofRow = useTransactionUnderlag(underlag?.transactionId ?? null)
  const state: UnderlagState = underlag ? underlagState(underlag, ofRow, slot && !ROW_FILE_RARE.has(op.operation_type)) : { kind: 'none' }
  const rowIds = underlag?.rowIds ?? NO_ROWS
  const ofRows = useRowsUnderlag(rowIds)
  const rows = rowsUnderlagState(rowIds, ofRows, slot)
  const bankRow = underlag?.bankRow ?? null
  // A matched payment: the invoice it pays stands under the bank row, the two sides of the match.
  const paid = paidInvoiceOf(op)
  const drift = paid?.date != null && bankRow?.date != null && Math.abs(Date.parse(paid.date) - Date.parse(bankRow.date)) > MATCH_DRIFT_MS
  // The receipt or the invoice the proposal rests on, in those words: "underlag" is a bookkeeper's.
  const heading = <h3 className={SLOT_LABEL_CLASS}>{t('review_receipt_heading')}</h3>
  if (state.kind === 'none' && !bankRow && !paid && rows.kind === 'none') {
    if (!slot || NEVER_ON_A_RECEIPT.has(op.operation_type)) return null
    return (
      <section className="min-w-0" aria-label={t('preview_link_document_heading')}>
        {heading}
        <p className="border-y-hairline py-2 text-[13px] text-muted-foreground">{t('review_no_underlag')}</p>
      </section>
    )
  }
  return (
    <section className="min-w-0 space-y-3" aria-label={t('preview_link_document_heading')}>
      {/* The heading only ever heads a state. The file's own header names the
          file, and over a bank row alone it read as an underlag that had
          failed to show (crm#1977). */}
      {state.kind === 'document' && <ProposalDocument docRef={state.document} detail viewerClassName={viewerClassName} />}
      {state.kind === 'loading' && (
        // The heading waits with the skeleton: a read that answers in time
        // shows neither.
        <LateReveal>
          {heading}
          <Skeleton className={cn('w-full rounded-lg', slot ? viewerClassName : 'h-36')} />
        </LateReveal>
      )}
      {state.kind === 'failed' && (
        <div>
          {heading}
          <p className="text-[13px] text-muted-foreground">{tHem('step_underlag_failed')}</p>
        </div>
      )}
      {state.kind === 'missing' && (
        <div>
          {heading}
          {/* What is missing and where it goes, once: the review's attention
              line leaves a missing receipt to this slot (ReviewAttention). */}
          <div className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-lg bg-muted px-4 py-6 text-center">
            <DocumentTextIcon className="h-5 w-5 text-muted-foreground" aria-hidden />
            <p className="text-[13px] text-strong">{t('review_receipt_missing')}</p>
            {underlag?.transactionId ? (
              <>
                <p className="max-w-[36ch] text-pretty text-xs text-muted-foreground">{tInbox('purchase_rail_none_no_mail')}</p>
                <ReceiptUploadHere transactionId={underlag.transactionId} onAttached={ofRow.reread} />
              </>
            ) : (
              <p className="max-w-[36ch] text-pretty text-xs text-muted-foreground">
                {t.rich('review_receipt_missing_where', {
                  link: (chunks) => (
                    <Link href={RECEIPTS_HREF} className="underline underline-offset-[3px] hover:text-foreground">
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            )}
          </div>
        </div>
      )}
      {(bankRow || paid) && (
        <div>
          {bankRow && (
            <BankRowLine row={bankRow} className="border-y-hairline">
              <p className="text-xs text-muted-foreground">{t('review_bank_row')}</p>
            </BankRowLine>
          )}
          {paid && (
            <BankRowLine
              row={{
                date: paid.date,
                // Who it is to is the review's title.
                text: paid.number ? t('review_paid_invoice_number', { number: paid.number }) : null,
                amount: paid.amount,
                currency: paid.currency,
              }}
              className={bankRow ? 'border-b-hairline' : 'border-y-hairline'}
            >
              <p className="text-xs text-muted-foreground">{t('review_paid_invoice')}</p>
            </BankRowLine>
          )}
          {drift && <p className="pt-2 text-xs text-muted-foreground">{t('preview_match_date_drift')}</p>}
        </div>
      )}
      {rows.kind === 'loading' && (
        // As for one row: the heading waits with the skeleton it heads. One
        // row high: most batches have no file, and the slot then says so in a line.
        <LateReveal>
          {heading}
          <Skeleton className="h-12 w-full rounded-sm" />
        </LateReveal>
      )}
      {rows.kind === 'list' && <ReviewRowFiles rows={rows} onReadRest={ofRows.readRest} />}
    </section>
  )
}

/* ---------------------------------------------------------------- proposal */

/**
 * The proposal under its head: why, in the stager's own words (its first
 * sentence, the rest on request), then what it books. For a proposal that
 * posts a verifikat the accounts, debit and credit, the moms rows and any
 * account added to the chart sit behind one click (Visa bokföringen), closed
 * for each new proposal; what is booked is the same either way. A proposal
 * that books nothing shows its fields ("Förslaget") as they are. What is
 * missing is always in view: it is why Godkänn waits.
 */
export function ReviewProposal({
  op,
  bookkeepingOpen = false,
  besideSlot = false,
}: {
  op: PendingOperation
  bookkeepingOpen?: boolean
  /** The underlag slot stands beside it: a kind whose slot shows all it proposes says it once, there. */
  besideSlot?: boolean
}) {
  const t = useTranslations('pending')
  const proposalTitle = useProposalTitle()
  const books = stagedPostingLines(op.preview_data).length > 0 || postedVerifikat(op.preview_data).length > 0
  const builtAtApproval = !books && verifikatBuiltAtApproval(op)
  // Closed again for the next proposal: each is opened on its own.
  const [openFor, setOpenFor] = useState<string | null>(bookkeepingOpen ? op.id : null)
  const open = bookkeepingOpen || openFor === op.id
  const { reason: staged, note } = reviewReason(op)
  // A match whose two sides agree, shown beside it, says all its one-sentence reason does: said once, by the sides.
  const reason = staged && besideSlot && reasonRestatesMatch(op, staged) ? null : staged
  // The reason's first sentence stands; its rest goes with the bookkeeping.
  const foldsInto = books || builtAtApproval
  const { first: whyFirst, rest: whyRest } = reason && foldsInto ? foldReason(reason, STACKED_TEXT) : { first: '', rest: '' }
  const missing = missingFields(op).map((label) => factLabelText(label, t))
  // A missing field is marked where the preview states it; one the preview
  // has no row for (a verifikat without lines has no Konto), or one inside a
  // closed bookkeeping, gets a row in view.
  const stated = new Set((proposalFacts(op.operation_type, op.preview_data) ?? []).flat().map((fact) => factLabelText(fact.label, t)))
  const inView = books && !open ? missing : missing.filter((label) => !stated.has(label))
  const preview = (
    <MissingLabelsContext.Provider value={new Set(missing)}>
      <ReviewTitleContext.Provider value={proposalTitle(op)}>
        <BesideSlotContext.Provider value={besideSlot}>
          <OperationPreview op={op} detail template />
        </BesideSlotContext.Provider>
      </ReviewTitleContext.Provider>
    </MissingLabelsContext.Provider>
  )
  return (
    <section className="@container min-w-0 space-y-3" aria-label={t(books ? 'review_posts_heading' : 'review_proposal_heading')}>
      {/* Why, in the stager's own words (free text, may name people): one
          sentence in view. Under a proposal that books, the rest of it is in
          Visa bokföringen with the accounts it is mostly about; otherwise it
          opens on its own. */}
      {reason && (
        <div className="flex min-w-0 flex-col text-[13px] text-strong" data-ph-mask="">
          <h3 className={SLOT_LABEL_CLASS}>{t('review_why')}</h3>
          {foldsInto ? <span className="whitespace-pre-wrap">{whyFirst}</span> : <ReviewReasonText key={op.id} reason={reason} />}
        </div>
      )}
      {!books && !(besideSlot && SLOT_SAYS_ALL.has(op.operation_type)) && (
        <div>
          <h3 className={SECTION_TITLE_CLASS}>{t(PROPOSAL_HEADING_KEYS[op.operation_type] ?? 'review_proposal_heading')}</h3>
          <div className="mt-2">{preview}</div>
        </div>
      )}
      {(inView.length > 0 || note) && (
        <PreviewDensityContext.Provider value="template">
          <FactList className="border-t-0">
            {inView.map((label) => (
              <Fact key={label} label={label}>
                <MissingMark />
              </Fact>
            ))}
            {/* The agent's audit-trail note (the `notes` tool input). */}
            {note && (
              <Fact label={t('note_label')} textLength={note.length}>
                <span className="whitespace-pre-wrap">{note}</span>
              </Fact>
            )}
          </FactList>
        </PreviewDensityContext.Provider>
      )}
      {(books || builtAtApproval) && (
        <ShowBookkeeping open={open} onOpenChange={(next) => setOpenFor(next ? op.id : null)}>
          {/* The rest of why, after its first sentence above. */}
          {whyRest && (
            <p className="mb-3 whitespace-pre-wrap text-[13px] text-strong" data-ph-mask="">
              {whyRest}
            </p>
          )}
          {/* A supplier invoice from the inbox: its rows are built at the click, so they are asked for now. */}
          {books ? preview : <BuiltBookkeeping op={op} />}
        </ShowBookkeeping>
      )}
    </section>
  )
}

/** What the fields of a proposal that books nothing are about, said by its name ("Kunden"); others keep "Förslaget". */
const PROPOSAL_HEADING_KEYS: Readonly<Record<string, string>> = {
  create_customer: 'review_heading_customer',
  create_supplier: 'review_heading_supplier',
  create_invoice: 'review_heading_invoice',
}

/**
 * The stager's reason. A short one, or one of a single sentence, is shown
 * whole; a longer one keeps its first sentence in view and folds the rest
 * behind a quiet disclosure, closed until asked for (lib/pending-operations/
 * reason-fold.ts), so the proposal reads at a glance.
 */
function ReviewReasonText({ reason }: { reason: string }) {
  const t = useTranslations('pending')
  const [open, setOpen] = useState(false)
  const { first, rest } = foldReason(reason, STACKED_TEXT)
  if (!rest) return <span className="whitespace-pre-wrap">{first}</span>
  return (
    <>
      <span className="whitespace-pre-wrap">{first}</span>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="mt-0.5 flex min-h-7 w-fit items-center gap-1 rounded-md text-xs text-muted-foreground transition-colors duration-150 hover:text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 pointer-coarse:min-h-10"
      >
        {t('review_why_more')}
        <ChevronRightIcon className={cn('h-3 w-3 transition-transform duration-150', open && 'rotate-90')} />
      </button>
      {open && <span className="block whitespace-pre-wrap">{rest}</span>}
    </>
  )
}

/**
 * The staged warning as the review's one attention line. `besideSlot`: the
 * review shows the underlag slot too, which says a missing receipt and where
 * it goes, so the line does not say it a second time.
 */
export function ReviewAttention({ op, besideSlot = false }: { op: PendingOperation; besideSlot?: boolean }) {
  const warningText = useComplianceWarningText()
  const { attention } = reviewReason(op)
  if (!attention) return null
  if (besideSlot && attention.kind === 'missing_underlag' && underlagOf(op)?.missing) return null
  return <AttnLine className="break-words">{warningText(attention)}</AttnLine>
}

/* ----------------------------------------------------------------- history */

/**
 * Who did what, closed until asked for: when the proposal was staged and by
 * whom, the instructions the agent retrieved, and how it was resolved and by
 * whom.
 * `origin` is the page's attribution line ("Föreslaget av Claude åt Jonas
 * Ek"), `retrieved` its instruction names; `trailing` a quiet link that
 * belongs with the trail (the conversation the proposal came from).
 */
export function ReviewHistory({
  op,
  origin,
  retrieved,
  trailing,
}: {
  op: PendingOperation
  origin: string | null
  retrieved: string | null
  trailing?: ReactNode
}) {
  const t = useTranslations('pending')
  const locale = useLocale()
  const { words, personName } = useAttribution()
  const [open, setOpen] = useState(false)
  const events = reviewHistory(op)
  const when = (at: string | null) => (at ? formatDateLong(at, locale) : null)
  // Who approved: the person, or the agent and the person it acted for,
  // never the person alone for an agent's approval (approver.ts).
  const approved = (by: Extract<HistoryEvent, { kind: 'approved' }>['by']): string => {
    const approval = approvalLine(by, personName, words)
    switch (approval.key) {
      case 'approved':
        return t('badge_approved')
      case 'approved_by_rule':
        return t('review_history_approved_by_rule')
      case 'approved_by':
        return t('review_history_approved_by', { who: approval.who })
      case 'approved_in_view':
        return t('review_history_approved_in_view', { who: approval.who, client: approval.client })
    }
  }
  const line = (event: HistoryEvent): { text: string; sub: string | null } | null => {
    switch (event.kind) {
      case 'staged':
        return { text: origin ?? t('review_history_staged'), sub: when(event.at) }
      case 'instructions':
        return retrieved ? { text: t('skills_retrieved', { skills: retrieved }), sub: null } : null
      case 'approved':
        return { text: approved(event.by), sub: when(event.at) }
      case 'rejected':
        return {
          text: [
            t('badge_rejected'),
            event.category ? t(rejectionCategoryKey(event.category)) : null,
          ]
            .filter(Boolean)
            .join(': '),
          sub: [when(event.at), event.reason ? `"${event.reason}"` : null].filter(Boolean).join(' · ') || null,
        }
      case 'expired':
        return { text: t('badge_auto_expired'), sub: when(event.at) }
      case 'handled_elsewhere':
        return {
          text: t(HANDLED_ELSEWHERE_TEXT[event.reason].badge),
          sub: when(event.at),
        }
      case 'closed_by_refusal':
        return { text: t('closed_by_refusal_detail', { reason: event.reason }), sub: when(event.at) }
      case 'failed_partial':
        return { text: t('badge_failed_partial'), sub: when(event.at) }
      case 'unknown':
        return { text: t('badge_unknown'), sub: when(event.at) }
    }
  }
  const rows = events.map(line).filter((row): row is { text: string; sub: string | null } => row !== null)
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-7 items-center gap-1 rounded-md text-xs text-muted-foreground transition-colors duration-150 hover:text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 pointer-coarse:min-h-10"
      >
        {t('review_history_show')}
        <ChevronRightIcon className={cn('h-3 w-3 transition-transform duration-150', open && 'rotate-90')} />
      </button>
      {open && (
        <div className="mt-1 border-t-hairline text-[13px]">
          {rows.map((row, index) => (
            <div key={index} className="border-b-hairline py-2" data-ph-mask="">
              <p className="break-words">{row.text}</p>
              {row.sub && <p className="break-words text-xs text-muted-foreground">{row.sub}</p>}
            </div>
          ))}
          {trailing && <div className="py-2">{trailing}</div>}
        </div>
      )}
    </div>
  )
}

/* ----------------------------------------------------------------- actions */

export interface ReviewPrimary {
  label: string
  onClick: () => void
  disabled?: boolean
  /** Why it is disabled (a locked period), as the button's hover text. */
  title?: string
  /**
   * A longer label the button changes to. The button keeps its width from the
   * start, so neither button moves under the pointer when the label changes.
   */
  reserveLabel?: string
}

/**
 * What the actions say before they are pressed: the consequence sentence the
 * approval consents to, or, when a required field is missing, which one. The
 * primary is then disabled; nothing else about approving changes.
 */
export function useReviewGate(op: PendingOperation | null, consequence: string) {
  const t = useTranslations('pending')
  const missing = op ? missingFields(op) : []
  const note =
    missing.length > 0
      ? t('review_missing_named', { fields: missing.map((label) => factLabelText(label, t)).join(', ') })
      : consequence
  return { blocked: missing.length > 0, note }
}

/** What a person says when they reject a proposal: a reason, and a note when they write one. */
export type RejectFeedback = { rejection_category: PendingOperationRejectionCategory; rejection_reason?: string }

/** The reasons a person picks from, in the order the chips and the number keys follow. */

/**
 * The second press of a proposal that cannot be undone
 * (lib/pending-operations/second-press.ts), kept per proposal: it starts over
 * when another proposal is on screen and lapses by itself. `press` arms the
 * button or, on the second press, calls the approval.
 */
export function useSecondPress(resetKey: string | null) {
  const [press, setPress] = useState<{ key: string | null; state: SecondPressState }>({ key: resetKey, state: SECOND_PRESS_IDLE })
  // The state a key press reads: a held key can press twice before a render.
  const latest = useRef(press)
  useEffect(() => {
    latest.current = press
  })
  const armedAt = press.key === resetKey ? press.state.armedAt : null
  useEffect(() => {
    if (armedAt === null) return
    const timer = setTimeout(() => setPress({ key: resetKey, state: SECOND_PRESS_IDLE }), SECOND_PRESS_WINDOW_MS)
    return () => clearTimeout(timer)
  }, [armedAt, resetKey])
  const onPress = useCallback(
    (approve: () => void) => {
      const current = latest.current.key === resetKey ? latest.current.state : SECOND_PRESS_IDLE
      const next = pressSecond(current, Date.now())
      const value = { key: resetKey, state: next.state }
      latest.current = value
      setPress(value)
      if (next.approve) approve()
    },
    [resetKey],
  )
  return { armed: armedAt !== null, press: onPress }
}

/**
 * The primary of a proposal that cannot be taken back (cannotBeUndone), behind
 * the second press: the first press arms it and it names what it cannot undo;
 * the second press approves. Any other proposal's primary, a booking included,
 * is returned as it is: one press.
 */
export function useIrreversiblePrimary(op: PendingOperation | null, primary: ReviewPrimary | null) {
  const t = useTranslations('pending')
  const { armed, press } = useSecondPress(op?.id ?? null)
  if (!op || !primary || !cannotBeUndone(op.operation_type, op.risk_level)) return { primary, armed: false }
  return {
    armed,
    primary: {
      ...primary,
      label: armed ? t('approve_irreversible') : primary.label,
      reserveLabel: t('approve_irreversible'),
      onClick: () => press(primary.onClick),
    },
  }
}

/** Avvisa and the one filled primary, in that order. An armed primary is the red one: what it does cannot be undone. */
export function ReviewActionButtons({
  primary,
  blocked,
  onReject,
  rejectDisabled,
  armed = false,
  primaryShortcut,
  rejectShortcut,
}: {
  primary: ReviewPrimary
  blocked: boolean
  onReject: () => void
  rejectDisabled?: boolean
  /** The first press of a proposal that cannot be undone has been made (useIrreversiblePrimary). */
  armed?: boolean
  /** The key that presses the primary on the full-page walk, announced to assistive technology. */
  primaryShortcut?: string
  /** The key that opens the reasons on the full-page walk, announced the same way. */
  rejectShortcut?: string
}) {
  const t = useTranslations('pending')
  // A read-only member reads the proposal and walks the queue; both verdicts are locked.
  const { canWrite, lockedTitle } = useViewerLock()
  return (
    <>
      <Button
        variant="ghost"
        onClick={onReject}
        disabled={!canWrite || rejectDisabled}
        title={lockedTitle}
        aria-keyshortcuts={rejectShortcut}
      >
        {t('reject')}
      </Button>
      <Button
        variant={armed ? 'destructive' : 'default'}
        onClick={primary.onClick}
        disabled={!canWrite || primary.disabled || blocked}
        title={lockedTitle ?? primary.title}
        aria-keyshortcuts={primaryShortcut}
      >
        {primary.reserveLabel ? (
          // Both labels in one cell: the button is as wide as the longer one.
          <span className="grid justify-items-center">
            <span className="col-start-1 row-start-1">{primary.label}</span>
            <span aria-hidden className="invisible col-start-1 row-start-1">
              {primary.reserveLabel}
            </span>
          </span>
        ) : (
          primary.label
        )}
      </Button>
    </>
  )
}

/**
 * The reasons to reject, in the footer where Avvisa was pressed: one press on
 * a reason rejects with it, and the note goes with it when one is written.
 * Opened from the e key it starts on the wrong account, with the note open for
 * what it should be; Enter in the note sends that reason. With `keyboard`, the
 * number keys pick a reason and Esc closes the reasons (before the walk's own
 * keys see them).
 */
export function ReviewRejectChips({
  preset,
  busy,
  keyboard = false,
  operationType,
  onReject,
  onCancel,
}: {
  preset: PendingOperationRejectionCategory | null
  busy: boolean
  keyboard?: boolean
  /** The proposal's kind: a new customer or supplier is not offered Fel belopp or Fel period. */
  operationType?: string | null
  onReject: (feedback: RejectFeedback) => void
  onCancel: () => void
}) {
  const categories = rejectionCategoriesFor(operationType)
  const t = useTranslations('pending')
  const tCommon = useTranslations('common')
  const [noteOpen, setNoteOpen] = useState(preset !== null)
  const [note, setNote] = useState('')
  const send = useCallback(
    (category: PendingOperationRejectionCategory) => {
      if (busy) return
      const reason = note.trim()
      onReject({ rejection_category: category, ...(reason ? { rejection_reason: reason } : {}) })
    },
    [busy, note, onReject],
  )
  const keys = useRef({ send, onCancel, categories })
  useEffect(() => {
    keys.current = { send, onCancel, categories }
  })
  useEffect(() => {
    if (!keyboard) return
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target instanceof HTMLElement ? event.target : null
      const typing = target != null && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        keys.current.onCancel()
        return
      }
      if (typing) return
      const index = Number(event.key) - 1
      if (Number.isInteger(index) && index >= 0 && index < keys.current.categories.length) {
        event.preventDefault()
        keys.current.send(keys.current.categories[index])
      }
    }
    // Capture: the reasons answer the keys before the walk does.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [keyboard])

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs text-muted-foreground">{t('reject_why')}</span>
        {categories.map((category, index) => (
          <Button
            key={category}
            variant="outline"
            disabled={busy}
            aria-keyshortcuts={keyboard ? String(index + 1) : undefined}
            className={cn(category === preset && 'bg-secondary text-strong')}
            onClick={() => send(category)}
          >
            {keyboard && <Kbd className="hidden md:pointer-fine:inline-flex">{index + 1}</Kbd>}
            {t(rejectionCategoryKey(category))}
          </Button>
        ))}
        <Button variant="link" onClick={() => setNoteOpen((open) => !open)} aria-expanded={noteOpen}>
          {t('reject_add_note')}
        </Button>
      </div>
      {noteOpen && (
        <Input
          autoFocus
          value={note}
          maxLength={2000}
          aria-label={t('reject_note_label')}
          placeholder={t('reject_note_placeholder')}
          onChange={(event) => setNote(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            send(preset ?? 'other')
          }}
        />
      )}
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-xs text-muted-foreground">{t('reject_note_help')}</p>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          {tCommon('cancel')}
        </Button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ drawer */

/**
 * Whether the drawer sets the proposal's underlag beside it: the
 * proposal rests on one (a file, the bank row it acts on, the rows of a
 * batch). The page that holds the drawer widens it for these
 * (REVIEW_DRAWER_WIDE_CLASS), and the body lays them out as the full page
 * does once it is wide enough.
 */
export function drawerSetsUnderlagBeside(op: PendingOperation): boolean {
  return underlagOf(op) !== null
}

/** The drawer's width: 640px, wide enough for the underlag beside the proposal where it has one. */
export const REVIEW_DRAWER_CLASS = 'w-[640px]'
export const REVIEW_DRAWER_WIDE_CLASS = 'w-[1120px]'

/**
 * The template inside the Rutin drawer. A proposal that rests on an underlag
 * has it in a fixed column beside the proposal, on the left and sticky while
 * the proposal scrolls, as on the full page; the slot then keeps its place
 * and says when there is none. Where the drawer is narrow (a phone), and for
 * a proposal with no underlag, one column: the proposal comes before the
 * underlag (the file is tall, and what posts must be read without scrolling
 * past it).
 */
export function ProposalReviewDrawerBody({
  op,
  origin,
  retrieved,
  banner,
  outcome,
  historyTrailing,
}: {
  op: PendingOperation
  origin: string | null
  retrieved: string | null
  /** The period-lock notice, above everything. */
  banner?: ReactNode
  /** How a resolved proposal ended (rejected why, signing step, expired), in the page's own words. */
  outcome?: ReactNode
  historyTrailing?: ReactNode
}) {
  const plain = usePlainFacts()(op)
  const history = <ReviewHistory op={op} origin={origin} retrieved={retrieved} trailing={historyTrailing} />
  return (
    <div className="@container space-y-5">
      {banner}
      {/* How much, then what and when, in plain words: the drawer's title says who. */}
      {(plain.amount || plain.line || cannotBeUndone(op.operation_type, op.risk_level)) && (
        <div className="space-y-0.5">
          <div className="flex items-center gap-3">
            <ReviewAmount op={op} className="min-w-0 flex-1" />
            <ReviewFinalChip op={op} />
          </div>
          <ReviewFactsLine op={op} />
        </div>
      )}
      <ReviewAttention op={op} besideSlot />
      {drawerSetsUnderlagBeside(op) ? (
        <div className={SLOTS_CLASS}>
          <div className={cn(SLOT_UNDERLAG_CLASS, slotFirst(op) && 'order-1', '@[700px]:sticky @[700px]:top-0')}>
            <ReviewUnderlag op={op} viewerClassName="h-[56vh] @[700px]:h-[min(62vh,640px)]" slot />
          </div>
          <div className={cn(SLOT_PROPOSAL_CLASS, slotFirst(op) && 'order-2', 'space-y-5')}>
            <ReviewProposal op={op} besideSlot />
            {outcome}
          </div>
          <div className={SLOT_HISTORY_CLASS}>{history}</div>
        </div>
      ) : (
        <>
          <ReviewProposal op={op} />
          <ReviewUnderlag op={op} viewerClassName="h-[56vh]" />
          {outcome}
          {history}
        </>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------- page */

export interface ReviewQueueGroup {
  key: string
  /** The run's band: who staged it and which day. */
  label: string
  ops: PendingOperation[]
}

/** Skeleton of the step, in its real columns (convention 17). */
export function ReviewWalkLoading() {
  return (
    <LateReveal>
      <div className={WALK_GRID_CLASS}>
        <div className="hidden space-y-2 lg:block">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-[22px] w-full rounded-sm" />
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-5 max-md:pb-52 md:min-h-[calc(100dvh-7.25rem)]">
          <div>
            <div className="flex items-start gap-6 md:min-h-[4.75rem]">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-7 w-2/3 rounded-sm" />
                <Skeleton className="h-4 w-1/3 rounded-sm" />
              </div>
              <Skeleton className="h-8 w-32 rounded-sm" />
            </div>
            {/* The head's muted line. */}
            <div className="mt-1 hidden md:block md:h-5" />
          </div>
          <div className="@container">
            <div className={WALK_COLUMNS_CLASS}>
              <Skeleton className="order-last h-64 w-full rounded-lg @[700px]:order-none" />
              <div className="space-y-2">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-9 w-full rounded-sm" />
                ))}
              </div>
            </div>
          </div>
          {/* The step's bar, so the assistant button does not move when it mounts. */}
          <div
            {...PAGE_BOTTOM_BAR_PROPS}
            className="z-10 mt-auto flex items-center gap-2 border-t-hairline bg-background py-3 max-md:fixed max-md:inset-x-0 max-md:bottom-[var(--bottom-nav-h)] max-md:px-4 md:sticky md:bottom-0 md:-mb-8"
          >
            <Skeleton className="h-7 w-40 rounded-md" />
            <Skeleton className="ml-auto h-7 w-40 rounded-md" />
          </div>
        </div>
      </div>
    </LateReveal>
  )
}

const WALK_GRID_CLASS = 'grid grid-cols-[minmax(0,1fr)] gap-x-8 lg:grid-cols-[200px_minmax(0,1fr)]'
// The two slots of the step, in the same place for every proposal: the
// underlag on the left, what is proposed on the right, once the step is wide
// enough for both (its own width, not the window's). Narrower, the proposal
// comes first and the file after it.
export const WALK_COLUMNS_CLASS =
  'grid grid-cols-[minmax(0,1fr)] items-start gap-6 @[700px]:grid-cols-[minmax(280px,5fr)_minmax(400px,6fr)] @[700px]:gap-x-8'

// The same two slots with the history as a third piece: wide, the underlag
// spans both rows on the left and the history stands under the proposal;
// narrow, the proposal, then its receipt, then the history, so a phone never
// shows the receipt after Visa historik.
const SLOTS_CLASS = cn(WALK_COLUMNS_CLASS, '@[700px]:grid-rows-[auto_1fr]')
const SLOT_UNDERLAG_CLASS = 'order-2 min-w-0 @[700px]:order-none @[700px]:col-start-1 @[700px]:row-[1/span_2]'
const SLOT_PROPOSAL_CLASS = 'order-1 min-w-0 @[700px]:order-none @[700px]:col-start-2 @[700px]:row-start-1'
const SLOT_HISTORY_CLASS = 'order-3 min-w-0 @[700px]:order-none @[700px]:col-start-2 @[700px]:row-start-2'

// Kinds whose underlag slot shows everything they propose: a receipt on a
// bank row is the file and the row, with its day and amount, both in the slot.
const SLOT_SAYS_ALL: ReadonlySet<string> = new Set(['attach_document_to_transaction', 'match_transaction_invoice'])

// Kinds whose slot is the proposal itself, in two short rows (the payment and the invoice it pays): on a
// narrow screen it stands first, under the amount, and Visa bokföringen after it; it stood above the two
// rows it is about, alone (390 px).
const SLOT_FIRST_WHEN_STACKED: ReadonlySet<string> = new Set(['match_transaction_invoice'])
const slotFirst = (op: PendingOperation) => SLOT_FIRST_WHEN_STACKED.has(op.operation_type)

/** The words of the key legend, by what the keys do. */
const LEGEND_LABEL_KEYS: Record<WalkLegendAction, string> = {
  browse: 'review_keys_browse',
  approve: 'review_keys_approve',
  wrong_account: 'review_keys_wrong_account',
  reject: 'review_keys_reject',
}

/**
 * The full-page review, laid out as the guided step in Att göra (GuidedSteps
 * in components/dashboard/att-gora-views.tsx): the queue of proposals per run
 * in a left column, the proposal on the template, and the step's bar fixed to
 * the bottom of the panel (above the bottom nav on a phone) with the
 * progress, Föregående, Hoppa över, "Ser fel ut" and the one primary.
 *
 * Keys (lib/pending-operations/review-walk-keys.ts): j or the right arrow
 * steps on, k or the left arrow steps back, Enter presses the primary (never
 * while a button, a link or a field has the focus, or a dialog is open), e
 * opens the reasons with the account as the reason, x opens them plain, Esc
 * leaves for the list (or closes the reasons). The reasons open in the bar
 * itself, and a proposal that cannot be undone approves on a second press of
 * the same primary. One muted line under the head names the keys that work,
 * on a desktop with a fine pointer only.
 */
export function ReviewWalk({
  groups,
  op,
  position,
  kicker,
  origin,
  retrieved,
  banner,
  historyTrailing,
  note,
  blocked,
  primary,
  onReject,
  rejectDisabled,
  onStep,
  remaining,
  gone,
  failure = null,
  queueMarks,
  streak = null,
}: {
  groups: ReviewQueueGroup[]
  /** The proposal on screen; null once the walk is through, or when the linked one is no longer waiting. */
  op: PendingOperation | null
  position: StepPosition
  /** Type, who proposed it for whom, and when. */
  kicker: string
  origin: string | null
  retrieved: string | null
  banner?: ReactNode
  historyTrailing?: ReactNode
  /** The consequence sentence, or what is missing. */
  note: string
  blocked: boolean
  primary: ReviewPrimary | null
  /** Rejects the proposal on screen with the reason picked in the bar. */
  onReject: (feedback: RejectFeedback) => void
  rejectDisabled?: boolean
  onStep: (id: string | null) => void
  /** Proposals still waiting in Rutin. */
  remaining: number
  /** The linked proposal is not waiting any more (approved or rejected elsewhere). */
  gone: boolean
  /**
   * The last approval of the proposal on screen did not go through: the
   * server's sentence (and where to fix it) takes the consequence sentence's
   * place in the bar. The proposal still waits; the primary sends it again.
   */
  failure?: { message: string; action?: ReactNode } | null
  /** Proposals in the queue whose last approval did not go through, and the word that says how (refused, not sent). */
  queueMarks?: ReadonlyMap<string, string>
  /**
   * The run of approvals without a change the counterparty on screen has
   * (lib/pending-operations/walk-streak.ts), and the way to its rule once
   * one was found.
   */
  streak?: { name: string; count: number; ruleHref: string | null } | null
}) {
  const t = useTranslations('pending')
  const tHem = useTranslations('hem')
  const proposalTitle = useProposalTitle()
  const plainOf = usePlainFacts()
  const router = useRouter()
  const { canWrite } = useViewerLock()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const currentRef = useRef<HTMLButtonElement>(null)
  const shownId = useRef<string | null>(null)

  // The reasons, open in the bar for the proposal on screen (the e key opens
  // them on the wrong account). Another proposal on screen closes them.
  const [rejecting, setRejecting] = useState<{ opId: string; preset: PendingOperationRejectionCategory | null } | null>(null)
  const rejectOpen = rejecting !== null && rejecting.opId === op?.id
  const openReasons = (preset: PendingOperationRejectionCategory | null) => {
    if (op) setRejecting((open) => (open && open.opId === op.id && preset === null ? null : { opId: op.id, preset }))
  }

  // A proposal that cannot be undone approves on the second press.
  const gated = useIrreversiblePrimary(op, primary)
  const shownPrimary = gated.primary

  // The proposal states the verifikat it posts, so its account can be what is wrong.
  const books = op != null && stagedPostingLines(op.preview_data).length > 0
  const wrongAccount = books ? () => openReasons('wrong_category') : undefined
  const onRejectKey = () => openReasons(null)

  // What the keys act on, as it is when the key is pressed.
  const keyState = useRef({ position, primary: shownPrimary, blocked: blocked || rejectOpen, canWrite, onStep, onReject: onRejectKey, rejectDisabled, wrongAccount, hasOp: op != null })
  useEffect(() => {
    keyState.current = { position, primary: shownPrimary, blocked: blocked || rejectOpen, canWrite, onStep, onReject: onRejectKey, rejectDisabled, wrongAccount, hasOp: op != null }
  })
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null
      const state = keyState.current
      const action = resolveWalkKey(event, {
        // An overlay (the reject dialog, a confirmation, a menu) owns the keys while it is open.
        overlayOpen: document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]') != null,
        typing: target != null && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)),
        // Enter on a button, a link or the file is that control's own.
        onControl: target?.closest('button, a, summary, iframe, object, embed, [role="button"]') != null,
        hasNext: state.position.next !== null,
        hasPrevious: state.position.previous !== null,
        canApprove: state.primary != null && !state.primary.disabled && !state.blocked && state.canWrite,
        canReject: state.hasOp && state.canWrite && !state.rejectDisabled,
        books: state.wrongAccount != null,
      })
      if (action === null) return
      if (action === 'leave') {
        router.push('/pending')
        return
      }
      event.preventDefault()
      if (action === 'next') state.onStep(state.position.next)
      else if (action === 'previous') state.onStep(state.position.previous)
      else if (action === 'approve') state.primary?.onClick()
      else if (action === 'wrong_account') state.wrongAccount?.()
      else state.onReject()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [router])

  // A new proposal on screen (stepped to, or the one before it was approved):
  // it starts at its top, the queue shows where it is, and the focus is never
  // left on nothing, so the next key goes to this proposal.
  const opId = op?.id ?? null
  useEffect(() => {
    if (!opId) return
    const first = shownId.current === null
    shownId.current = opId
    currentRef.current?.scrollIntoView({ block: 'nearest' })
    if (!first) titleRef.current?.closest('main')?.scrollTo({ top: 0 })
    if (!document.activeElement || document.activeElement === document.body) titleRef.current?.focus({ preventScroll: true })
  }, [opId])

  if (!op || !primary) {
    return gone ? (
      <EmptyState title={t('already_resolved')} actionLabel={t('review_back')} actionHref="/pending" />
    ) : (
      <EmptyState
        tone="done"
        icon={CheckIcon}
        title={remaining === 0 ? t('empty_pending_title') : t('review_done_title')}
        description={remaining === 0 ? undefined : t('review_done_body', { count: remaining })}
        // Through the last one: on to Hem, which says what is next, not to the empty queue.
        actionLabel={remaining === 0 ? tHem('back_home') : t('review_back')}
        actionHref={remaining === 0 ? HEM_HREF : '/pending'}
      />
    )
  }

  const attention = reviewReason(op).attention
  // The place in this walk ("3 av 12") moves as proposals are approved; the
  // proposal's own number does not. Both are said, each as what it is.
  const number = operationNumberOf(op)
  const legend = walkKeyLegend({ several: position.count > 1, canWrite, books: wrongAccount != null })

  return (
    <div className={WALK_GRID_CLASS}>
      {/* Says which proposal is on screen when it changes (an approval moves on by itself). */}
      <p className="sr-only" role="status" aria-live="polite" data-ph-mask="">
        {number === null
          ? t('review_live_position', { index: position.index + 1, count: position.count, title: proposalTitle(op) })
          : t('review_live_position_numbered', { index: position.index + 1, count: position.count, number: String(number), title: proposalTitle(op) })}
      </p>

      {/* The queue: where you are and what comes next. Beside the step on a
          wide screen, with its own scroll so the current proposal stays in
          view; left out on a narrow one (the bar counts). */}
      <nav
        className="-mx-2 hidden self-start px-2 lg:sticky lg:top-16 lg:block lg:max-h-[calc(100dvh-10.5rem)] lg:overflow-y-auto"
        aria-label={t('review_queue_label')}
      >
        {groups.map((group, groupIndex) => (
          <div key={group.key}>
            <p
              className={cn('pb-1 text-xs font-medium text-muted-foreground [overflow-wrap:anywhere]', groupIndex === 0 ? 'pt-1.5' : 'pt-4')}
              title={group.label}
              data-ph-mask=""
            >
              {group.label}
            </p>
            {group.ops.map((item) => {
              const on = item.id === op.id
              const mark = queueMarks?.get(item.id) ?? null
              return (
                <button
                  key={item.id}
                  ref={on ? currentRef : undefined}
                  type="button"
                  aria-current={on ? 'step' : undefined}
                  aria-label={[proposalNumberLabel(item, t), proposalTitle(item), mark].filter(Boolean).join(', ')}
                  title={proposalTitle(item)}
                  onClick={() => onStep(item.id)}
                  className={cn(
                    '-mx-2 flex min-h-[30px] w-[calc(100%+1rem)] items-center gap-2 rounded-md px-2 text-left text-[13px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70',
                    on ? 'bg-secondary font-medium text-strong' : 'hover:bg-secondary/60',
                  )}
                >
                  <ProposalNumber op={item} className="text-xs" />
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]" data-ph-mask="">
                    {plainOf(item).head}
                  </span>
                  {mark ? (
                    <span className="shrink-0 text-xs font-normal text-attn" data-refused="">
                      {mark}
                    </span>
                  ) : (
                    on && <span className="shrink-0 text-xs font-normal text-muted-foreground">{tHem('queue_now')}</span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="flex min-w-0 flex-col max-md:pb-52 md:min-h-[calc(100dvh-7.25rem)]">
        {/* Head: what it is, who proposed it for whom and when, the amount.
            Its height is the same for a one-line and a two-line title, so the
            slots under it never move between proposals. */}
        <header>
          <div className="flex items-start gap-x-6 gap-y-2 max-sm:flex-wrap md:min-h-[4.75rem]">
            <div className="min-w-0 flex-1 basis-64">
              {/* Who, then what and when in plain words; who proposed it after. */}
              <h2
                ref={titleRef}
                tabIndex={-1}
                className="break-words text-xl text-strong outline-none"
                data-ph-mask=""
              >
                {plainOf(op).head}
              </h2>
              <ReviewFactsLine op={op} className="mt-0.5 text-strong" />
              <p className="mt-0.5 break-words text-xs text-muted-foreground" data-ph-mask="">
                {kicker}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1 max-sm:flex-row max-sm:items-center max-sm:gap-3">
              <ReviewAmount op={op} />
              <ReviewFinalChip op={op} />
            </div>
          </div>
          {/* One muted line, its place kept from md up: the run of approvals
              the counterparty has, and the keys that work here (decorative:
              the buttons announce their keys). The keys are left out on a
              phone and wherever there is no fine pointer. */}
          {(streak || legend.length > 0) && (
            <div
              className={cn(
                'mt-1 min-w-0 items-center gap-x-6 text-xs text-muted-foreground md:min-h-5',
                streak ? 'flex' : 'hidden md:flex',
              )}
            >
              {streak && (
                <p className="min-w-0 flex-1 [overflow-wrap:anywhere]" data-ph-mask="">
                  {t('review_streak', { name: streak.name, count: streak.count })}
                  {streak.ruleHref && (
                    <>
                      {' · '}
                      <Link href={streak.ruleHref} className={QUIET_LINK_CLASS}>
                        {t('review_streak_rule')}
                      </Link>
                    </>
                  )}
                </p>
              )}
              {legend.length > 0 && (
                <p aria-hidden="true" className="ml-auto hidden shrink-0 items-center gap-x-3 md:pointer-fine:flex">
                  {legend.map((entry) => (
                    <span key={entry.action} className="inline-flex items-center gap-1">
                      {entry.keys.map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                      <span className="ml-0.5">{t(LEGEND_LABEL_KEYS[entry.action])}</span>
                    </span>
                  ))}
                </p>
              )}
            </div>
          )}
        </header>

        {/* The one attention line and the period lock: a line is kept for
            them, so a proposal with a short warning sits where one without does. */}
        <div className="mt-2 space-y-2 md:min-h-5">
          {banner}
          {attention && <ReviewAttention op={op} besideSlot />}
        </div>

        <div className="@container mt-4 pb-6">
          <div className={SLOTS_CLASS}>
            <div className={cn(SLOT_UNDERLAG_CLASS, slotFirst(op) && 'order-1')}>
              <ReviewUnderlag op={op} viewerClassName="h-[min(62vh,640px)]" slot />
            </div>
            <div className={cn(SLOT_PROPOSAL_CLASS, slotFirst(op) && 'order-2')}>
              <ReviewProposal op={op} besideSlot />
            </div>
            <div className={SLOT_HISTORY_CLASS}>
              <ReviewHistory key={op.id} op={op} origin={origin} retrieved={retrieved} trailing={historyTrailing} />
            </div>
          </div>
        </div>

        {/* The step's bar, always in view: the progress and the way past on
            the left, what the approval does (or what is missing) in the
            middle, Avvisa and the one primary last. Avvisa turns the bar into
            the reasons, in the same place. */}
        <div
          {...PAGE_BOTTOM_BAR_PROPS}
          className="z-10 mt-auto flex flex-wrap items-center gap-x-2 gap-y-2 border-t-hairline bg-background py-3 max-md:fixed max-md:inset-x-0 max-md:bottom-[var(--bottom-nav-h)] max-md:px-4 md:sticky md:bottom-0 md:-mb-8"
        >
          {rejectOpen && rejecting ? (
            <ReviewRejectChips
              key={`${rejecting.opId}:${rejecting.preset ?? ''}`}
              preset={rejecting.preset}
              busy={rejectDisabled ?? false}
              keyboard
              operationType={op.operation_type}
              onReject={(feedback) => {
                setRejecting(null)
                onReject(feedback)
              }}
              onCancel={() => setRejecting(null)}
            />
          ) : (
            <>
              <span className="whitespace-nowrap pr-1 text-xs tabular-nums text-muted-foreground">
                {tHem('borja_progress', { index: position.index + 1, count: position.count })}
              </span>
              <Button
                variant="ghost"
                disabled={position.previous === null}
                aria-keyshortcuts="k ArrowLeft"
                onClick={() => onStep(position.previous)}
              >
                {t('review_previous')}
              </Button>
              <Button variant="ghost" aria-keyshortcuts="j ArrowRight" onClick={() => onStep(position.next)}>
                {tHem('borja_skip')}
              </Button>
              {failure ? (
                <p className="min-w-0 flex-1 basis-56 break-words text-xs text-attn max-md:order-first max-md:basis-full md:px-2" data-ph-mask="">
                  {failure.message} {failure.action}
                </p>
              ) : (
                // An armed primary always says it wants the second press, also
                // for a proposal whose footer has no consequence sentence.
                (note || gated.armed) && (
                  <p
                    className={cn(
                      'min-w-0 flex-1 basis-56 text-xs max-md:order-first max-md:basis-full md:px-2',
                      blocked || gated.armed ? 'text-attn' : 'text-muted-foreground',
                    )}
                  >
                    {[note, gated.armed ? t('approve_irreversible_again') : null].filter(Boolean).join(' ')}
                  </p>
                )
              )}
              <span className="ml-auto flex items-center justify-end gap-2 max-md:w-full max-md:[&>*]:flex-1">
                <ReviewActionButtons
                  primary={shownPrimary ?? primary}
                  blocked={blocked}
                  onReject={() => openReasons(null)}
                  rejectDisabled={rejectDisabled}
                  armed={gated.armed}
                  primaryShortcut="Enter"
                  rejectShortcut="x"
                />
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

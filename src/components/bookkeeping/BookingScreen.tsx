'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useServerMarkup } from '@/lib/hooks/use-server-markup'
import type { BookingFormSeed } from '@/lib/bookkeeping/voucher-number-query'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { PageHeader } from '@/components/ui/page-header'
import { Button } from '@/components/ui/button'
import { WaitText } from '@/components/ui/wait-line'
import { useToast } from '@/components/ui/use-toast'
import { useViewerLock } from '@/components/ui/viewer-lock'
import { QUIET_LINK_CLASS, TAP_AREA_CLASS } from '@/components/ui/dry-table'
import { DestructiveConfirmDialog } from '@/components/ui/destructive-confirm-dialog'
import useSWR, { preload } from 'swr'
import { BuildingLibraryIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, InboxIcon, LightBulbIcon } from '@/components/icons'
import JournalEntryForm from '@/components/bookkeeping/JournalEntryForm'
import { useVoucherRun } from '@/components/bookkeeping/use-voucher-run'
import DocumentViewerPane from '@/components/bookkeeping/DocumentViewerPane'
import { DOCUMENT_SPLIT_GRID, DocumentSplitDivider, useDocumentSplit } from '@/components/bookkeeping/DocumentSplit'
import { BookingChecksLine, useFigurePointing } from '@/components/bookkeeping/BookingFigures'
import { useDocumentReadingFigures, useDocumentRecord } from '@/components/bookkeeping/use-document-record'
import DocumentUploadZone from '@/components/bookkeeping/DocumentUploadZone'
import type { UploadedFile } from '@/components/bookkeeping/DocumentUploadZone'
import { viewableUnderlag } from '@/components/bookkeeping/underlag-pane'
import InboxDocumentPicker, { type AvailableInboxDoc } from '@/components/bookkeeping/InboxDocumentPicker'
import { useHeldUnderlag } from '@/components/transactions/use-held-underlag'
import { BANK_ROW_COUNTER_INDEX, bankRowInitialLines } from '@/components/transactions/bank-row-lines'
import { HeldUnderlagRows } from '@/components/transactions/HeldUnderlagRows'
import { resolveAccount } from '@/lib/cash-accounts/resolve-account'
import { useCashAccounts } from '@/lib/reference-data/hooks'
import { cn, formatCurrency, formatDate, formatKronor } from '@/lib/utils'
import { readableBankName } from '@/lib/bookkeeping/readable-bank-name'
import { spokenDate } from '@/lib/dates/spoken'
import { useAccountNamesSource } from '@/components/pending-operations/use-account-names'
import { isCashLedger } from '@/lib/bookkeeping/bank-leg'
import { checkFigures, figureRegion, underlagFigures } from '@/lib/documents/extract/booking-figures'
import { bookingChecks } from '@/lib/documents/extract/booking-checks'
import { BOOKING_SCREEN_PATH, bookingScreenHref, bookingScreenOrigin } from '@/lib/bookkeeping/booking-screen'
import { bookingWalk, bookingWalkOfBack, bookingWalkRows, toBookIsMoneyIn, toBookScreenSubject, type ToBookRow } from '@/lib/bookkeeping/to-book'
import { focusKeyAction, focusPosition, neighbour } from '@/lib/inkorg/focus'
import { isEditableTarget, isOverlayBlocking } from '@/lib/hooks/detail-pager-guards'
import { categorizeBodyFor, statedAtShare, templateBehind, type BookingProposal } from '@/lib/bookkeeping/proposal'
import type { BookingTemplate } from '@/lib/bookkeeping/booking-templates'
import { isLedgerCurrency, resolveSekAmountOrNull } from '@/lib/bookkeeping/currency-utils'
import { rowProposal, type SuggestedTemplate } from '@/lib/transactions/category-suggestions'
import { fetchProposalPreview } from '@/lib/hooks/use-proposal-preview'
import { proposalLinesToFormLines, type ProposalLine } from '@/lib/bookkeeping/proposal-lines'
import { takePickedProposal } from '@/lib/bookkeeping/booking-screen-pick'
import { suggestionToFill } from '@/lib/transactions/booking-screen-fill'
import { useProposalWhy } from '@/components/transactions/proposal-why'
import { useToBookRows } from './use-to-book-rows'
import { useClaimNavRow } from '@/components/dashboard/nav-row-claim'
import type { Transaction } from '@/types'

/** How long a suggestion's lines may take before the screen stops waiting for them. */
const PROPOSAL_FILL_TIMEOUT_MS = 20_000

// The row may already have its verifikat (imported bookkeeping, a salary
// run): the matcher Bankrader uses, loaded when it is opened.
const MatchVoucherDialog = dynamic(() =>
  import('@/components/transactions/MatchVoucherDialog').then((module) => module.MatchVoucherDialog),
)

/**
 * The booking screen (/bokfor): one full page for booking, in the order the
 * person reads it. The betalning on top (the bank row, or the line saying
 * there is none), the underlag on the left and the kontering on the right,
 * with the form's own review step stating the verifikat before anything
 * posts.
 *
 * It books through the same doors as the dialogs it stands in for: a bank
 * row through POST /api/transactions/[id]/book with the row's underlag held
 * and linked as TransactionBookingDialog does (useTransactionUnderlag,
 * underlagLinkTargets), and a verifikat without a bank row through the
 * form's default door with the form's own upload zone, as
 * NewJournalEntryDialog does.
 */
export interface BookingScreenProps {
  /** The bank row to book; null for a new verifikation with no bank row. */
  transaction: Transaction | null
  /** A counter account the person already picked before opening the screen. */
  account: string | null
  /** The inbox document found for the bank row (Kvitto hittat), held as its underlag until Bokför. */
  found: AvailableInboxDoc | null
  /** The found document was asked for but could not be read: the screen says so. */
  foundFailed?: boolean
  /** A proposal the person picked beside the row waits (booking-screen-pick.ts): the screen opens with it used. */
  picked?: boolean
  /** The page to return to (the list with its filters), checked by safeReturnPath. */
  back: string | null
  /**
   * bokföring.ai: the form's first number (and a new verifikat's date), read
   * by the page on a full load, so the server's picture has them.
   */
  formSeed?: BookingFormSeed
}

// Suggestions learned from how the seller was booked before: named by the seller, not by what they book.
const SELLER_LEARNED: ReadonlySet<BookingProposal['source']> = new Set(['counterparty', 'recent', 'precedent', 'memory'])

export function BookingScreen({ transaction, account, found, foundFailed = false, picked = false, back, formSeed }: BookingScreenProps) {
  const t = useTranslations('booking_screen')
  // bokföring.ai: the seed counts for the forms this screen mounts while it
  // stands, and only when it was drawn by the server (a full load): the
  // router may hand back an older answer of the page on a move in the app.
  const serverMarkup = useServerMarkup()
  const [seed] = useState<BookingFormSeed | null>(() => (serverMarkup ? (formSeed ?? null) : null))
  const router = useRouter()
  const { canWrite, lockedTitle } = useViewerLock()

  // The way back is named after the page the screen was opened from, and
  // that page's menu row stays lit: from Att bokföra the person is still in
  // Att göra, not moved to Bokföring.
  const origin = bookingScreenOrigin(back, transaction !== null)
  useClaimNavRow(BOOKING_SCREEN_PATH, origin)
  const backHref = back ?? origin
  const backLabel = {
    '/att-bokfora': t('back_to_book'),
    '/att-gora': t('back_to_inbox'),
    '/transactions': t('back_transactions'),
    '/bookkeeping': t('back_vouchers'),
    '/inkorg': t('back_inbox'),
    '/': t('back_home'),
  }[origin]

  const amountLabel = transaction
    ? `${transaction.amount > 0 ? '+' : ''}${formatCurrency(transaction.amount, transaction.currency)}`
    : null

  // Opened from Att bokföra or Bankrader: the screen steps through Att
  // bokföra's bank rows (J, K, Esc) until the person types, and Bokför opens
  // the next one. A row opened with an account or a proposal already picked
  // (Bankrader's picker) counts as typed in: a key must not drop that pick.
  const [touched, setTouched] = useState(account !== null || picked)
  const walk = useBookingWalk(transaction && !transaction.journal_entry_id && canWrite ? transaction.id : null, back, backHref)
  const walking = walk.position !== null
  useEffect(() => {
    if (!walking || touched) return
    const onKey = (e: KeyboardEvent) => {
      const action = focusKeyAction({
        key: e.key,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        targetIsEditable: isEditableTarget(e.target),
        overlayOpen: isOverlayBlocking(document),
      })
      const target = action === 'next' ? walk.nextHref : action === 'previous' ? walk.previousHref : action === 'back' ? backHref : null
      if (!target) return
      e.preventDefault()
      router.push(target)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [walking, touched, walk.nextHref, walk.previousHref, backHref, router])

  return (
    // A keystroke in the form is work the keys must not throw away. onInput,
    // never onInputCapture: that renders before the field's own onChange, and
    // React then puts the field's old value back (the first character is lost).
    <div className="space-y-6" onInput={() => setTouched(true)}>
      <PageHeader
        title={t('title')}
        parent={{ label: backLabel, href: backHref }}
        action={
          walk.position ? (
            <div className="flex items-center gap-2">
              {!touched && <span className="hidden text-xs text-muted-foreground lg:inline">{t('walk_keys_hint')}</span>}
              <Button
                variant="outline"
                size="icon-toolbar"
                aria-label={t('walk_previous')}
                disabled={!walk.previousHref}
                onClick={() => walk.previousHref && router.push(walk.previousHref)}
              >
                <ChevronLeftIcon className="h-4 w-4" />
              </Button>
              <span className="whitespace-nowrap text-sm tabular-nums text-strong">
                {t('walk_position', { index: walk.position.index, total: walk.position.total })}
              </span>
              <Button
                variant="outline"
                size="icon-toolbar"
                aria-label={t('walk_next')}
                disabled={!walk.nextHref}
                onClick={() => walk.nextHref && router.push(walk.nextHref)}
              >
                <ChevronRightIcon className="h-4 w-4" />
              </Button>
            </div>
          ) : undefined
        }
        // The bank row is named once: in the Betalning strip while it is
        // being booked, here when the page shows it booked or read-only.
        meta={
          transaction && (transaction.journal_entry_id || !canWrite) ? (
            <span data-ph-mask="">
              {[transaction.description, formatDate(transaction.date), amountLabel].filter(Boolean).join(' · ')}
            </span>
          ) : undefined
        }
      />

      {transaction?.journal_entry_id ? (
        <p className="text-sm">
          {t('already_booked')}{' '}
          <Link href={`/bookkeeping/${transaction.journal_entry_id}`} className="font-medium text-strong underline decoration-foreground/25 underline-offset-[3px] hover:decoration-foreground/60">
            {t('open_voucher')}
          </Link>
        </p>
      ) : !canWrite ? (
        <p className="text-sm text-muted-foreground">{lockedTitle}</p>
      ) : transaction ? (
        <TransactionBooking
          transaction={transaction}
          account={account}
          found={found}
          foundFailed={foundFailed}
          picked={picked}
          numberSeed={seed?.number ?? null}
          amountLabel={amountLabel ?? ''}
          nextUp={walk.afterRow}
          onTouched={() => setTouched(true)}
          onDone={walk.afterBooked}
        />
      ) : (
        <VoucherBooking seed={seed} />
      )}
    </div>
  )
}

/**
 * Where the screen is in Att bokföra's list, when it was opened from there
 * (the return address names the list and its view) or from Bankrader (the
 * list's rows under Alla; the way back stays Bankrader): the position, the
 * rows before and after it, and where Bokför leads (the next row, else the
 * one before, else back to the page it was opened from). The rows are the
 * list's own read, shared through its cache. A row that is not among them
 * (booked, ignored, one Att bokföra opens elsewhere) has nothing to step to,
 * and neither has a screen opened from anywhere else (bookingWalkOfBack).
 */
function useBookingWalk(transactionId: string | null, back: string | null, backHref: string) {
  const router = useRouter()
  const source = useMemo(() => bookingWalkOfBack(back), [back])
  const fromBankRows = source?.from === 'bank_rows'
  const read = useToBookRows({ enabled: source !== null && transactionId !== null, cachedOnly: true, walkOnly: fromBankRows })
  const { refreshBankRows } = read
  // Opened from Bankrader, the rows are read as the screen opens (its doors
  // drop the cached read), and the walk is built only from rows read while
  // every read that decides where a row opens had answered: the last such
  // rows are kept while the rows are read again after a booking.
  const [lastSettled, setLastSettled] = useState<readonly ToBookRow[] | null>(null)
  if (fromBankRows && read.settled && lastSettled !== read.rows) setLastSettled(read.rows)
  const rows = source ? bookingWalkRows(source.from, read, lastSettled) : read.rows
  const walk = useMemo(() => (source ? bookingWalk(rows, source.view) : []), [rows, source])
  const position = focusPosition(walk, transactionId)
  const previousId = position && transactionId ? neighbour(walk, transactionId, -1) : null
  const nextId = position && transactionId ? neighbour(walk, transactionId, 1) : null
  const afterId = nextId ?? previousId
  // A row opens as the list opens it: with the receipt found for it.
  const hrefOf = (id: string | null) => {
    if (!id) return null
    const row = rows.find((r) => r.transactionId === id)
    return bookingScreenHref(row ? toBookScreenSubject(row) : { kind: 'transaction', transactionId: id, account: null }, back)
  }
  return {
    position,
    previousHref: hrefOf(previousId),
    nextHref: hrefOf(nextId),
    afterRow: afterId ? (rows.find((r) => r.transactionId === afterId) ?? null) : null,
    afterBooked: () => {
      // The booked row leaves the list: read it again, and go on meanwhile.
      if (position) void refreshBankRows()
      router.push(hrefOf(afterId) ?? backHref)
    },
  }
}

const rowProposalKey = (transactionId: string) => ['booking-screen:proposal', transactionId] as const

/** An answer that never comes ends the wait for it: the screen then asks what the row is, as for a row with nothing to suggest. */
const ROW_PROPOSAL_TIMEOUT_MS = 20_000

/**
 * The suggestion Bankrader shows for the row (POST
 * /api/transactions/suggest-categories, picked by rowProposal), or null.
 */
async function fetchRowProposal(transactionId: string): Promise<BookingProposal | null> {
  const res = await fetch('/api/transactions/suggest-categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transaction_ids: [transactionId] }),
    signal: AbortSignal.timeout(ROW_PROPOSAL_TIMEOUT_MS),
  })
  if (!res.ok) return null
  const json = (await res.json()) as { template_suggestions?: Record<string, SuggestedTemplate[]> }
  return rowProposal(json.template_suggestions?.[transactionId]) ?? null
}

/** The row's suggestion, and whether it is still on its way (a failed or timed-out read is not). */
function useRowProposal(transactionId: string, enabled: boolean): { proposal: BookingProposal | null; reading: boolean } {
  // One more try after a failure, then the screen asks: retried without end, a read slower than the
  // timeout was sent again every few seconds for as long as the screen stood.
  const { data, error } = useSWR(enabled ? rowProposalKey(transactionId) : null, () => fetchRowProposal(transactionId), {
    errorRetryCount: 1,
  })
  return { proposal: data ?? null, reading: enabled && data === undefined && !error }
}

/**
 * The next row's suggestion read ahead, after a booking (which can teach it), while its page loads. A
 * preload, not a write into the cache: the next screen takes this read as its own, its failure included,
 * so a failed read ahead ends that screen's wait (a cache write that failed left it waiting for good, and
 * a write could overwrite the screen's own answer).
 */
function readRowProposalAhead(transactionId: string) {
  void preload(rowProposalKey(transactionId), () => fetchRowProposal(transactionId)).catch(() => {
    // Safe to ignore here: the next screen takes this same read and its failure ends that screen's wait.
  })
}

/** The next row's sum as its line says it: in kronor without a minus, a plus for money in, as the bank row pickers say it. */
function nextUpAmount(row: ToBookRow): string {
  if (row.amount == null) return ''
  const abs = Math.abs(row.amount)
  const sum = isLedgerCurrency(row.currency) ? formatKronor(abs) : formatCurrency(abs, row.currency)
  return toBookIsMoneyIn(row) ? `+${sum}` : sum
}

/**
 * The tax rules behind a choice (limits per person, the accounts, what the template covers): behind
 * one press, Varför?, for a suggestion in use as for a template chosen; never paragraphs before the
 * button for an 89 kr coffee. Keyed by the choice, so it is closed again for each one.
 */
function RulesBehindWhy({ rules }: { rules: readonly string[] }) {
  const t = useTranslations('booking_screen')
  return (
    <details className="group -mt-2 max-w-prose text-xs text-muted-foreground">
      <summary className="inline-flex min-h-7 cursor-pointer list-none items-center gap-1 rounded-sm hover:text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 pointer-coarse:min-h-10">
        {t('template_rules_why')}
        <ChevronRightIcon className="h-3 w-3 transition-transform duration-150 group-open:rotate-90" aria-hidden="true" />
      </summary>
      <div className="space-y-1 pt-1">
        {rules.map((rule) => (
          <p key={rule}>{rule}</p>
        ))}
      </div>
    </details>
  )
}

/** The section label used on the screen: 12px/500 in the muted ink. */
function SectionLabel({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="text-xs font-medium text-muted-foreground">
      {children}
    </h2>
  )
}

/**
 * The underlag viewer. From lg it fills its sticky column. Below lg it stacks
 * above the kontering at 35vh: a multi-page PDF scrolls inside it, and a
 * taller box took most vertical swipes on a phone, so the form under it was
 * hard to reach.
 *
 * Pointing at a figure in the kontering (a row, the date, the sum, a check)
 * marks where the underlag's record read it (BookingFigures.tsx), and the
 * line over Bokför holds what is about to be booked against that record.
 */
const VIEWER_CLASS = 'h-[28vh] rounded-lg bg-control shadow-raised lg:h-auto lg:min-h-0 lg:flex-1'

/**
 * The two-column body: the underlag on the left, sticky on a wide screen while
 * the kontering scrolls, the width between them the person's (DocumentSplit).
 */
function BookingColumns({
  underlag,
  kontering,
  dropSurfaceRef,
  split = true,
}: {
  underlag: React.ReactNode
  kontering: React.ReactNode
  dropSurfaceRef?: React.RefObject<HTMLDivElement | null>
  /**
   * The underlag column beside the kontering. Off, the kontering takes the
   * width (a new verifikation before a file is added). The kontering keeps
   * its place in the tree either way, so splitting never remounts the form
   * and loses what was typed.
   */
  split?: boolean
}) {
  const t = useTranslations('booking_screen')
  const documentSplit = useDocumentSplit()
  return (
    <div
      ref={dropSurfaceRef}
      {...(split ? documentSplit.gridProps : {})}
      className={split ? cn('grid grid-cols-1 gap-8', DOCUMENT_SPLIT_GRID.lg) : 'grid grid-cols-1 gap-8'}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => e.preventDefault()}
    >
      {split ? (
        <section
          aria-labelledby="booking-screen-underlag"
          // On a phone under what is booked: the answer and Granska och bokför stand in the first screen.
          className="relative flex min-w-0 flex-col gap-3 max-lg:order-2 lg:sticky lg:top-16 lg:h-[calc(100dvh-11rem)] lg:self-start"
        >
          <SectionLabel id="booking-screen-underlag">{t('underlag_label')}</SectionLabel>
          {underlag}
          <DocumentSplitDivider split={documentSplit} from="lg" gap={8} />
        </section>
      ) : null}
      <section aria-labelledby="booking-screen-kontering" className="min-w-0 space-y-3 max-lg:order-1">
        <SectionLabel id="booking-screen-kontering">{t('kontering_label')}</SectionLabel>
        {kontering}
      </section>
    </div>
  )
}

function TransactionBooking({
  transaction,
  account,
  found,
  foundFailed,
  picked,
  numberSeed,
  amountLabel,
  nextUp,
  onTouched,
  onDone,
}: {
  transaction: Transaction
  account: string | null
  found: AvailableInboxDoc | null
  foundFailed: boolean
  picked: boolean
  /** bokföring.ai: the row's next number, read by the page on a full load. */
  numberSeed: BookingFormSeed['number'] | null
  amountLabel: string
  /** The row Bokför opens next, named under the form. */
  nextUp: ToBookRow | null
  /** The person changed the kontering: the screen's keys stop browsing. */
  onTouched: () => void
  onDone: () => void
}) {
  const t = useTranslations('booking_screen')
  const locale = useLocale()
  const { toast } = useToast()
  const dropSurfaceRef = useRef<HTMLDivElement>(null)
  const [inboxPickerOpen, setInboxPickerOpen] = useState(false)
  const [matchOpen, setMatchOpen] = useState(false)

  // The row's own underlag and everything attached here, through the same
  // hook as the booking dialog: the first document attached is pinned to the
  // row at once, so leaving the page keeps it. The receipt found for the row
  // starts attached but only held: opening or stepping past the row writes
  // nothing, and Bokför links it to the verifikat, which takes it out of the
  // inbox.
  const attachments = useHeldUnderlag({
    transactionId: transaction.id,
    rowDocumentId: transaction.document_id ?? null,
    open: true,
    found,
  })
  const foundHeld = found !== null && attachments.attached.inboxDocs.some((d) => d.inbox_item_id === found.inbox_item_id)
  const { underlag, claimUpload } = attachments
  const uploadedFiles = attachments.attached.files
  const viewer = attachments.shown

  const { cashAccounts, isLoading: cashAccountsLoading } = useCashAccounts()
  const { bankAccount, bankAccountName } = useMemo(() => {
    if (cashAccountsLoading) return { bankAccount: null as string | null, bankAccountName: null as string | null }
    const { account: ledger } = resolveAccount(cashAccounts, transaction.cash_account_id ?? null, transaction.currency ?? 'SEK')
    const matched =
      cashAccounts.find((a) => a.id === transaction.cash_account_id) ?? cashAccounts.find((a) => a.ledger_account === ledger)
    return { bankAccount: ledger, bankAccountName: matched?.name ?? null }
  }, [transaction, cashAccounts, cashAccountsLoading])

  // The row's suggestion, the one Bankrader shows, when the person has not
  // picked an account already. It fills the grid with the lines the
  // suggestion books (POST /api/bookkeeping/proposal-preview, as Bankrader's
  // review does): by itself when the screen opens (suggestionToFill), or on
  // Använd when it was not filled. The person still checks it and books.
  const { proposal, reading: proposalReading } = useRowProposal(transaction.id, account === null)
  const whyFor = useProposalWhy()
  const [used, setUsed] = useState<{ proposal: BookingProposal; lines: ProposalLine[]; filled: boolean } | null>(null)
  // "Använd mall" replaced the rows the used suggestion filled: the line
  // naming it (and its rules) would then speak of rows no longer there. Kept
  // apart from `used`, which keys the form: clearing it would refill the rows.
  const [usedReplaced, setUsedReplaced] = useState<{ proposal: BookingProposal } | null>(null)
  const usedShown = used && usedReplaced?.proposal !== used.proposal ? used : null
  // Visa bokföringen under a suggestion in use: closed until the person asks.
  const [detailsOpen, setDetailsOpen] = useState(false)
  // What a suggestion books as, in words: one learned from the seller is named
  // by the seller ("Bauhaus Göteborg"), which the row already says, so it is
  // named by the account it books the cost or the income on.
  const accountNames = useAccountNamesSource()
  const bookedAs = (proposal: BookingProposal): string => {
    if (!SELLER_LEARNED.has(proposal.source)) return proposal.name_sv
    const business = isCashLedger(proposal.debit_account) ? proposal.credit_account : proposal.debit_account
    return accountNames[business] ?? proposal.name_sv
  }
  // The used template's own rules, one line under it, as the quick review
  // shows them (QuickReviewDialog's ruleLine): what the bank text cannot
  // know, such as a representation's participants and its moms cap per
  // person, or an enklare förtäring's limit.
  const usedTemplate = usedShown ? templateBehind(usedShown.proposal) : undefined
  const usedRules = usedTemplate ? templateRules(usedTemplate) : []
  // A catalog template picked with "Använd mall": named, with its rules, as a
  // used suggestion is. A julbord picked as Intern representation otherwise
  // showed nothing of the moms cap per person the person has to apply.
  // Keyed by the form it was applied in: a new form (another suggestion, Ångra,
  // another bank account) starts from other rows, so the name would be stale.
  const [appliedTemplate, setAppliedTemplate] = useState<{ template: BookingTemplate; formKey: string } | null>(null)
  // Ångra on a chosen template opens the kontering again as it was before the choice (a new form).
  const [formRound, setFormRound] = useState(0)
  const formKey = `${transaction.id}-${bankAccount}-${account ?? 'none'}-${used ? used.proposal.template_id : 'own'}-${formRound}`
  const appliedShown = !usedShown && appliedTemplate?.formKey === formKey ? appliedTemplate.template : null
  // What the fold says is booked: the suggestion in use, or the template the person chose.
  const foldedAs = usedShown ? bookedAs(usedShown.proposal) : appliedShown ? appliedShown.name_sv : null
  const appliedRules = appliedShown ? templateRules(appliedShown) : []
  const [applying, setApplying] = useState(false)
  const [filling, setFilling] = useState(false)
  // bokföring.ai: the suggestion whose rows are being read (filled by itself,
  // or a pick from Bankrader), so the wait can stand as the line it becomes.
  const [pendingProposal, setPendingProposal] = useState<BookingProposal | null>(null)
  const [applyError, setApplyError] = useState<string | null>(null)
  // The person has begun on the kontering (any press, key or focus in it):
  // a suggestion is no longer filled in over it.
  const personStarted = useRef(false)
  // bokföring.ai: the two refs as state for the render: closed once the
  // person has begun or the screen has tried its one fill (fillOnArrival).
  const [fillClosed, setFillClosed] = useState(false)
  const markStarted = () => {
    personStarted.current = true
    if (!fillClosed) setFillClosed(true)
  }
  const fillTried = useRef(false)
  const applyProposal = async (chosen: BookingProposal, filled = false) => {
    if (!filled) {
      markStarted()
      onTouched()
    }
    const setBusy = filled ? setFilling : setApplying
    setBusy(true)
    setPendingProposal(chosen)
    setApplyError(null)
    try {
      // A refund's share is stated on the row as it is now (statedAtShare).
      const sek = resolveSekAmountOrNull(transaction.amount, transaction.amount_sek, transaction.currency, transaction.exchange_rate)
      const lines = await fetchProposalPreview(
        { transaction_id: transaction.id, booking: categorizeBodyFor(statedAtShare(chosen, transaction.amount, sek)) },
        // An answer that never comes (a dropped connection) gives up, so "Fyller i mallens rader"
        // does not stay for good: the suggestion stays offered to use again.
        AbortSignal.timeout(PROPOSAL_FILL_TIMEOUT_MS),
      )
      // Begun while the lines were read: what the person did stays.
      if (filled && personStarted.current) return
      if (lines.length > 0) setUsed({ proposal: chosen, lines, filled })
      else if (!filled) setApplyError(t('offer_failed'))
    } catch {
      // A fill nobody asked for fails quietly: the suggestion stays offered.
      if (!filled) setApplyError(t('offer_failed'))
    } finally {
      setBusy(false)
      setPendingProposal(null)
    }
  }
  const applySuggestion = () => (proposal ? applyProposal(proposal) : undefined)
  // bokföring.ai: while a suggestion's rows are read, the line it will stand
  // as, in its shape (its name and why are known); never a "Fyller i…" line
  // (our rule). The words for a screen reader.
  const fillingProposal = filling ? (pendingProposal ?? proposal) : null
  // `why`: a fill nobody pressed for, whose line keeps the why under the name. `said`: the fill's words
  // for a screen reader; the read of the suggestion is a place held, said nothing of.
  const waitLine = (name: string, why: string | null, said = true) => (
    <div role={said ? 'status' : undefined} aria-hidden={said ? undefined : true} className="flex items-center gap-2 text-sm" data-ph-mask="">
      {said && <span className="sr-only">{t('offer_applying')}</span>}
      <span aria-hidden="true" className="flex min-w-0 items-start gap-2">
        <span className="mt-0.5 h-4 w-4 shrink-0" />
        <span className="flex min-w-0 flex-col">
          <WaitText className="text-foreground/80">{t('offer_used', { name })}</WaitText>
          {why !== null && <WaitText className="text-xs">{why}</WaitText>}
        </span>
      </span>
      {/* Ångra's place, so the line is as tall as the one that replaces it. */}
      <Button variant="ghost" aria-hidden="true" tabIndex={-1} className="invisible shrink-0">
        {t('offer_undo')}
      </Button>
    </div>
  )
  const fillWait = (chosen: BookingProposal, filled: boolean) => waitLine(chosen.name_sv, filled ? whyFor(chosen) : null)
  // A payout's lines filled in from its proposal: the booking also books the
  // payout itself, so it is not offered again and gets its specification
  // (POST /api/transactions/[id]/book, clearing_ref).
  const usedClearingRef = used ? categorizeBodyFor(used.proposal).clearing_ref : undefined
  // bokföring.ai: and which suggestion the rows came from, for the verifikat's
  // "Därför bokades den så" (suggestion_log): while the rows a used suggestion
  // filled stand (a mall over them makes them the person's).
  const usedProposalId = usedShown ? usedShown.proposal.template_id : undefined
  const clearingBody = useMemo(
    () =>
      usedClearingRef || usedProposalId
        ? { ...(usedClearingRef ? { clearing_ref: usedClearingRef } : {}), ...(usedProposalId ? { proposal_id: usedProposalId } : {}) }
        : undefined,
    [usedClearingRef, usedProposalId],
  )

  // A template or counterpart picked beside the row in Bankrader: used at
  // once, as a pick in the quick review was. Taken once, so a reload or the
  // next row opens with the screen's own suggestion.
  // The form waits for it: booking before its lines land would skip the pick.
  const pickTaken = useRef(false)
  const [pickPending, setPickPending] = useState(picked)
  useEffect(() => {
    if (!picked || pickTaken.current) return
    pickTaken.current = true
    const chosen = takePickedProposal(transaction.id)
    if (!chosen) {
      setPickPending(false)
      return
    }
    void applyProposal(chosen).finally(() => setPickPending(false))
    // Once, on opening: the pick is the row's when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The row's own suggestion, filled in once when it arrives, into the
  // kontering as it opened. After the pick above, which runs first.
  useEffect(() => {
    const chosen = suggestionToFill({
      suggestion: proposal,
      personStarted: personStarted.current,
      filledOrTried: fillTried.current || used !== null || applying || filling || pickPending,
    })
    if (!chosen) return
    fillTried.current = true
    setFillClosed(true)
    void applyProposal(chosen, true)
    // Run when the suggestion arrives or a pick settles; the refs and
    // suggestionToFill keep it to once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposal, pickPending])
  // bokföring.ai: the suggestion the effect above fills in once this render is
  // painted (the same rule, with the render's state). It stands as its fill's
  // wait from its first render: drawn as the offer, "Använd" showed for a frame
  // before the fill began (production, 25 Dec, every row whose suggestion fills).
  const fillOnArrival = suggestionToFill({
    suggestion: proposal,
    personStarted: fillClosed,
    filledOrTried: fillClosed || used !== null || applying || filling || pickPending,
  })
  // bokföring.ai: the row's suggestion still read. Most rows have one, filled by itself and folded under
  // "Bokförs som …": the screen stands in that shape from its first paint (the line's place, the
  // bookkeeping behind Visa bokföringen). It drew "Vad är det här?" over the whole form, which then
  // folded a few seconds later (phone, 26 Dec). A row with nothing to suggest opens the form once the
  // answer says so; a press in the kontering meanwhile makes it the person's, as before.
  const readingProposal = proposalReading && !fillClosed && used === null && !pickPending
  // Nothing suggested and nothing chosen yet: the screen asks what the purchase is (Välj vad det är), with
  // the bookkeeping behind Visa bokföringen as once it is chosen; the whole form stood under the question
  // on a phone (Beskrivning, Serie, the rows), between it and Granska och bokför. An account picked
  // beside the row in Bankrader keeps its rows in view.
  const asksWhat = !used && !appliedShown && !proposal && !fillingProposal && !filling && !fillOnArrival && !applying && !readingProposal
  // The bookkeeping behind Visa bokföringen: from the read of the suggestion, through its fill, to the line it
  // becomes (or the question, or a choice), so the screen keeps one shape; the whole form stood open for the
  // fill's round trip. Once the person opened it, it stays a fold, open: swapping the fold for the bare form
  // when a late suggestion lands remounted every field under their fingers.
  const folded =
    foldedAs !== null ||
    readingProposal ||
    fillOnArrival !== null ||
    fillingProposal !== null ||
    (applying && pendingProposal !== null) ||
    (asksWhat && account === null) ||
    detailsOpen
  // Shaped by the row's own name, about as long as the line and its why usually are; never shown.
  const readWait = () => {
    const shape = t('offer_used', { name: readableBankName(transaction.description) })
    return waitLine(readableBankName(transaction.description), shape, false)
  }

  const detachEarlierUnderlag = () =>
    attachments.detachEarlier({
      description: transaction.description,
      amount: formatCurrency(transaction.amount, transaction.currency),
    })

  // bokföring.ai: the row just booked. The form empties itself once it has
  // booked, and the files are linked and the next row read before the screen
  // moves on: meanwhile the row stood over an empty kontering for seconds, as
  // if the booking were lost. It says it is booked instead. By row, so the
  // next row (the same screen, another address) opens with its form. Whether
  // a row opens next is read as Bokför is pressed: the list is read again
  // after a booking, and the booked row's place in it goes before the screen
  // moves on.
  const [bookedRow, setBookedRow] = useState<{ id: string; nextOpens: boolean } | null>(null)
  const booked = bookedRow?.id === transaction.id

  // Everything attached here goes onto the verifikat (the new one, or the
  // existing one the duplicate guard matched the row to), as in the dialog.
  const handleBooked = async (journalEntryId: string) => {
    setBookedRow({ id: transaction.id, nextOpens: nextUp !== null })
    // The next row's suggestion is read now, after this booking (which can teach it: the same seller is
    // then "Bokförd så en gång tidigare"), while its page loads: it opens in its final shape.
    if (nextUp?.kind === 'bank' && nextUp.transactionId) readRowProposalAhead(nextUp.transactionId)
    const { failed } = await attachments.link(journalEntryId, transaction.id)
    if (failed.length > 0) {
      toast({
        title: t('doc_link_failed_title'),
        description: t('doc_link_failed_description', { count: failed.length }),
        variant: 'destructive',
      })
    }
    onDone()
  }

  // The inbox is another way in beside "Ladda upp", on the zone's own line.
  const pickFromInbox = (
    <Button variant="ghost" onClick={() => setInboxPickerOpen(true)}>
      <InboxIcon className="h-4 w-4" />
      {t('doc_pick_inbox')}
    </Button>
  )
  // No document yet: the underlag is one line over the kontering, which then
  // takes the width; a document, once there, shows beside it.
  const shownDocumentId = viewer.documentId
  const hasDocument = shownDocumentId != null

  // Where a figure pointed at stands on the underlag (its stored record), and
  // the checks over Bokför (its reading, the record filling what it lacks).
  const record = useDocumentRecord(shownDocumentId)
  const reading = useDocumentReadingFigures(shownDocumentId)
  const figures = useMemo(() => checkFigures(reading, underlagFigures(record)), [reading, record])
  const pointing = useFigurePointing()

  return (
    <>
      <section aria-labelledby="booking-screen-betalning" className="space-y-2">
        <SectionLabel id="booking-screen-betalning">{t('payment_label')}</SectionLabel>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-control px-3 py-2 text-sm shadow-raised" {...pointing.handlers}>
          <BuildingLibraryIcon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="font-medium text-strong">{bankAccountName ?? bankAccount ?? t('bank_line_description')}</span>
          <span className="date-figures text-muted-foreground" data-booking-figure="date">
            {formatDate(transaction.date)}
          </span>
          {/* The bank's text reads in full, wrapping where it must (a bankgiro payment's
              "BG-BET.VIA INTERNET 5566-7786 FASTIGHETSAKTIEBOLAGET …" was clamped): our rule, no "…".
              The text and the amount wrap as one: a long text moves under the account with the
              amount at the right of its first line, not alone on a line of its own. */}
          <span className="flex min-w-0 flex-auto items-baseline justify-between gap-x-3">
            <span className="min-w-0 [overflow-wrap:anywhere] text-muted-foreground" data-ph-mask="">
              {transaction.description}
            </span>
            <span className="shrink-0 tabular-nums text-strong" data-ph-mask="" data-booking-figure="total">
              {amountLabel}
            </span>
          </span>
        </div>
        {/* A row whose verifikat already exists is matched to it, not booked again (not once it is booked). */}
        {!booked && (
          <p className="text-xs text-muted-foreground">
            {t('match_existing_lead')}{' '}
            <button type="button" className={`${QUIET_LINK_CLASS} ${TAP_AREA_CLASS}`} onClick={() => setMatchOpen(true)}>
              {t('match_existing_action')}
            </button>
          </p>
        )}
      </section>
      {matchOpen && (
        <MatchVoucherDialog
          open
          onOpenChange={(open) => {
            if (!open) setMatchOpen(false)
          }}
          transaction={transaction}
          onLinked={(_transactionId, journalEntryId) => {
            setMatchOpen(false)
            void handleBooked(journalEntryId)
          }}
        />
      )}

      {/* Booked: nothing more is attached to this row, so its ways in leave with the form. */}
      {!hasDocument && !booked && (
        <section aria-labelledby="booking-screen-underlag-line" className="space-y-2">
          <SectionLabel id="booking-screen-underlag-line">{t('underlag_label')}</SectionLabel>
          <DocumentUploadZone
            files={uploadedFiles}
            onFilesChange={attachments.onFilesChange}
            onUploaded={claimUpload}
            compact
            dropSurfaceRef={dropSurfaceRef}
            actions={pickFromInbox}
          />
          {foundFailed && <p className="text-sm text-foreground/80">{t('underlag_found_failed')}</p>}
        </section>
      )}

      <BookingColumns
        dropSurfaceRef={dropSurfaceRef}
        split={hasDocument}
        underlag={
          hasDocument ? (
            <>
              {foundHeld && !booked && <p className="text-xs text-muted-foreground">{t('underlag_found_held')}</p>}
              <DocumentViewerPane
                documentId={shownDocumentId}
                mime={viewer.mime}
                fileName={viewer.fileName}
                className={VIEWER_CLASS}
                highlight={figureRegion(record, pointing.figure)}
                compactBelowLg
              />
              {/* Booked: the document stays in view, without ways to add or take off. */}
              {!booked && (
                <HeldUnderlagRows
                  attachments={attachments}
                  onDetachEarlier={() => void detachEarlierUnderlag()}
                  dropSurfaceRef={dropSurfaceRef}
                  actions={pickFromInbox}
                />
              )}
            </>
          ) : null
        }
        kontering={
          booked ? (
            <div role="status" className="flex items-start gap-2 text-sm">
              <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-medium text-strong">{t('booked_now')}</p>
                {bookedRow?.nextOpens && <p className="text-muted-foreground">{t('booked_next_opens')}</p>}
              </div>
            </div>
          ) : bankAccount !== null ? (
            // A press, key or focus here is the person's: a suggestion still
            // on its way is not filled in over it.
            <div
              className="space-y-3"
              onPointerDownCapture={markStarted}
              onKeyDownCapture={markStarted}
              onFocusCapture={markStarted}
              {...pointing.handlers}
            >
              {usedShown ? (
                <>
                  {/* The tick and its words are one piece: a long name wraps beside the tick, never leaving it alone on a line (390 px).
                      Filled without a press, the why the offer showed stands under the name, and Ångra beside the name:
                      wrapped onto the why's line on a phone, "Bokförd så en gång tidigare  Ångra" read as undoing that booking. */}
                  <div className="flex items-center gap-2 text-sm">
                    <span className="flex min-w-0 items-start gap-2">
                      <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                      <span className="flex min-w-0 flex-col">
                        <span className="text-foreground/80">{t('offer_used', { name: bookedAs(usedShown.proposal) })}</span>
                        {usedShown.filled && <span className="text-xs text-muted-foreground">{whyFor(usedShown.proposal)}</span>}
                      </span>
                    </span>
                    <Button variant="ghost" className="shrink-0" onClick={() => setUsed(null)}>
                      {t('offer_undo')}
                    </Button>
                  </div>
                  {usedRules.length > 0 && <RulesBehindWhy key={usedShown.proposal.name_sv} rules={usedRules} />}
                </>
              ) : /* A mall replaced the used suggestion's rows: it is not offered again over that choice. */ used ? null : fillingProposal ? (
                fillWait(fillingProposal, true)
              ) : filling ? (
                <p className="text-sm text-muted-foreground">{t('offer_applying')}</p>
              ) : fillOnArrival ? (
                fillWait(fillOnArrival, true)
              ) : readingProposal ? (
                readWait()
              ) : /* Nor once the person picked a template of their own. */ proposal && !appliedShown ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-control px-3 py-2 text-sm shadow-raised">
                    <LightBulbIcon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-strong">{t('offer_label', { name: proposal.name_sv })}</span>
                      <span className="text-xs text-muted-foreground">{whyFor(proposal)}</span>
                    </span>
                    <Button variant="outline" className="ml-auto" loading={applying} onClick={() => void applySuggestion()}>
                      {t('offer_use')}
                    </Button>
                  </div>
                  {applyError && <p className="text-xs text-destructive">{applyError}</p>}
                </div>
              ) : applying && pendingProposal ? (
                fillWait(pendingProposal, false)
              ) : applying ? (
                <p className="text-sm text-muted-foreground">{t('offer_applying')}</p>
              ) : applyError ? (
                <p className="text-xs text-destructive">{applyError}</p>
              ) : null}
              {appliedShown && (
                <>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="flex min-w-0 items-start gap-2">
                      <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                      <span className="text-foreground/80">{t('template_used', { name: appliedShown.name_sv })}</span>
                    </span>
                    {/* Ångra beside the choice, as beside a suggestion: a wrong tap in the list is undone in one
                        press, back to the question (or to the suggestion the choice replaced). It was only
                        Visa bokföringen › Använd mall. */}
                    <Button
                      variant="ghost"
                      className="shrink-0"
                      onClick={() => {
                        setUsedReplaced(null)
                        setFormRound((n) => n + 1)
                      }}
                    >
                      {t('offer_undo')}
                    </Button>
                  </div>
                  {/* The tax rules behind the choice (limits per person, the accounts): behind one press, never
                      paragraphs before the button for an 89 kr coffee. Closed again for each choice. */}
                  {appliedRules.length > 0 && <RulesBehindWhy key={appliedShown.name_sv} rules={appliedRules} />}
                </>
              )}
              {!pickPending && (
                <JournalEntryForm
                  key={formKey}
                  embedded
                  onPage
                  initialLines={
                    used
                      ? proposalLinesToFormLines(used.lines, {
                          settlementAccount: bankAccount,
                          currency: transaction.currency,
                          foreignAmount: Math.abs(transaction.amount),
                          exchangeRate: transaction.exchange_rate,
                          lineDescription: used.proposal.name_sv,
                          settlementLineDescription: bankAccountName ?? t('bank_line_description'),
                        })
                      : bankRowInitialLines(transaction, bankAccountName ?? t('bank_line_description'), bankAccount, account)
                  }
                  chosenAccountRow={!used && account ? BANK_ROW_COUNTER_INDEX : undefined}
                  initialDate={transaction.date}
                  initialDescription={transaction.description}
                  // "Använd mall" starts from the row's amount (in kronor; a row
                  // in another currency leaves the total to the person).
                  templateDefaultAmount={isLedgerCurrency(transaction.currency) ? Math.abs(transaction.amount) : undefined}
                  submitUrl={`/api/transactions/${transaction.id}/book`}
                  extraBody={clearingBody}
                  sourceType="bank_transaction"
                  sourceId={transaction.id}
                  seriesPicker
                  numberSeed={numberSeed}
                  cashAccountId={transaction.cash_account_id ?? null}
                  underlagDocumentIds={attachments.documentIds}
                  rowHoldsUnderlag={!!underlag.documentId && !attachments.documentIds.includes(underlag.documentId)}
                  // A fee or interest has only the statement: the review offers "Inget underlag krävs",
                  // never while the screen shows a document (the row's own from before included).
                  noDocChoiceInReview={attachments.shown.documentId === null && !attachments.ownFromBefore}
                  onEntryCreated={(entryId) => {
                    // The form empties once it has booked: the template no longer names its rows.
                    setAppliedTemplate(null)
                    void handleBooked(entryId)
                  }}
                  onTemplateApplied={(template) => {
                    setUsedReplaced(used ? { proposal: used.proposal } : null)
                    setAppliedTemplate(template ? { template, formKey } : null)
                  }}
                  duplicateMatchTransaction={{
                    id: transaction.id,
                    cash_account_id: transaction.cash_account_id ?? null,
                    currency: transaction.currency ?? 'SEK',
                  }}
                  onDuplicateMatched={(journalEntryId) => void handleBooked(journalEntryId)}
                  // The verifikat is dated the day the money moved: the date
                  // passes inside the days the underlag may be paid on.
                  beforeActions={(draft) => <BookingChecksLine checks={bookingChecks({ ...draft, bankRow: true }, figures)} />}
                  // A suggestion in use says above what is booked ("Bokförs som …"): the
                  // accounts, debit and credit wait behind Visa bokföringen for the one who wants them.
                  // Nothing suggested and nothing chosen yet: what the purchase is comes first, in words.
                  pickFirst={asksWhat ? { lead: t('pick_what_lead'), label: t('pick_what') } : undefined}
                  detailsFold={
                    folded
                      ? {
                          open: detailsOpen,
                          onOpenChange: setDetailsOpen,
                          // The confirm step says what is booked, as Att godkänna's row does: who, as what, when, how much.
                          // Rows keyed by hand have no "as what": their confirm shows the accounts (no summary).
                          summary: foldedAs ? (
                            <div className="space-y-0.5 text-sm" data-ph-mask="">
                              <p className="font-medium text-strong">{readableBankName(transaction.description)}</p>
                              <p className="text-muted-foreground">
                                {[
                                  foldedAs,
                                  spokenDate(transaction.date, locale),
                                  isLedgerCurrency(transaction.currency)
                                    ? formatKronor(Math.abs(transaction.amount))
                                    : formatCurrency(Math.abs(transaction.amount), transaction.currency),
                                ].join(' · ')}
                              </p>
                            </div>
                          ) : undefined,
                        }
                      : undefined
                  }
                />
              )}
              {nextUp && (
                <p className="text-xs text-muted-foreground" data-ph-mask="">
                  {/* Said as the confirm says the row: who was paid (not the bank's text), the day in words, the sum in kronor. */}
                  {t('walk_next_up', {
                    name: nextUp.kind === 'bank' ? readableBankName(nextUp.name) : nextUp.name,
                    date: nextUp.date ? spokenDate(nextUp.date, locale) : '',
                    amount: nextUpAmount(nextUp),
                  })}
                </p>
              )}
            </div>
          ) : null
        }
      />

      <InboxDocumentPicker
        open={inboxPickerOpen}
        onClose={() => setInboxPickerOpen(false)}
        onSelect={attachments.pickInboxDoc}
      />
      <DestructiveConfirmDialog {...underlag.confirmProps} />
    </>
  )
}

/** A new verifikat without a bank row: after each one the screen stays, on a blank one (useVoucherRun). */
function VoucherBooking({ seed }: { seed: BookingFormSeed | null }) {
  const t = useTranslations('booking_screen')
  const { round, previous, next } = useVoucherRun()
  // The form keeps its own upload zone and inbox picks and links them after
  // posting (as in NewJournalEntryDialog); the screen shows the first one
  // beside it and lets a file dropped anywhere on it reach that zone.
  const dropSurfaceRef = useRef<HTMLDivElement>(null)
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [pickedInboxDocs, setPickedInboxDocs] = useState<AvailableInboxDoc[]>([])
  const shown = viewableUnderlag(uploadedFiles, pickedInboxDocs)[0]
  const record = useDocumentRecord(shown?.id ?? null)
  const reading = useDocumentReadingFigures(shown?.id ?? null)
  const figures = useMemo(() => checkFigures(reading, underlagFigures(record)), [reading, record])
  const pointing = useFigurePointing()

  return (
    <>
      <section aria-labelledby="booking-screen-betalning" className="space-y-2">
        <SectionLabel id="booking-screen-betalning">{t('payment_label')}</SectionLabel>
        <p className="text-sm text-muted-foreground">{t('payment_none')}</p>
      </section>

      <BookingColumns
        dropSurfaceRef={dropSurfaceRef}
        split={!!shown?.id}
        underlag={
          shown?.id ? (
            <DocumentViewerPane
              documentId={shown.id}
              mime={shown.mime}
              fileName={shown.fileName}
              className={VIEWER_CLASS}
              highlight={figureRegion(record, pointing.figure)}
            />
          ) : null
        }
        kontering={
          <div {...pointing.handlers}>
            <JournalEntryForm
              key={round}
              bare
              onPage
              suggestDate
              previousVoucher={previous}
              // bokföring.ai: the page's reads count for the first verifikat only; the next opens on the one just made.
              numberSeed={round === 0 ? (seed?.number ?? null) : null}
              dateSeed={round === 0 ? (seed?.date ?? null) : null}
              onCreated={next}
              onUploadedFilesChange={setUploadedFiles}
              onPickedInboxDocsChange={setPickedInboxDocs}
              uploadDropSurfaceRef={dropSurfaceRef}
              beforeActions={(draft) => <BookingChecksLine checks={bookingChecks(draft, figures)} />}
            />
          </div>
        }
      />
    </>
  )
}

/** A catalog template's rules as the booking screen shows them: its special rules, and its deductibility note when they do not already say it. */
function templateRules(template: BookingTemplate): string[] {
  return [
    template.special_rules_sv,
    template.deductibility_note_sv && !(template.special_rules_sv ?? '').includes(template.deductibility_note_sv)
      ? template.deductibility_note_sv
      : null,
  ].filter((x): x is string => !!x)
}

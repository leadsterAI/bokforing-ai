'use client'

import { Fragment, useState, useEffect, useCallback, useLayoutEffect, useRef, useSyncExternalStore, type ComponentProps, type ComponentType } from 'react'
import { useCompanyOptional } from '@/contexts/CompanyContext'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useParams, usePathname, useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useViewerLock } from '@/components/ui/viewer-lock'
import { Checkbox } from '@/components/ui/checkbox'
import { DataListEmpty, DataListLoading } from '@/components/ui/data-list'
import { EmptyState, LoadError } from '@/components/ui/empty-state'
import { HEM_HREF } from '@/lib/navigation/hem-address'
import { PageHeader } from '@/components/ui/page-header'
import { LateReveal, Skeleton } from '@/components/ui/skeleton'
import { AttnLine } from '@/components/ui/attn-line'
import { ContextPicker } from '@/components/common/ContextPicker'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { HOVER_REVEAL_CLASS, QUIET_LINK_CLASS, RowSelectCheckbox, WRAP_WHOLE_CLASS, WRAP_WORDS_CLASS } from '@/components/ui/dry-table'
import { breakableText } from '@/components/ui/breakable-address'
import { KeepDates } from '@/components/ui/keep-dates'
import { useUnsavedChanges } from '@/lib/hooks/use-unsaved-changes'
import {
  SlideOver,
  SlideOverContent,
  SlideOverHeader,
  SlideOverBody,
  SlideOverFooter,
} from '@/components/ui/slide-over'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFailure,
  DialogFooter,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/components/ui/use-toast'
import { RowFailure, useRowFailure } from '@/components/ui/row-failure'
import { ToastAction } from '@/components/ui/toast'
import { cn, formatDate, formatKronor } from '@/lib/utils'
import { getErrorMessage } from '@/lib/errors/get-error-message'
import { createClient } from '@/lib/supabase/client'
import { subscribeAsUser } from '@/lib/supabase/realtime-subscribe'
import { refreshWorklistBadges } from '@/lib/hooks/use-worklist-badges'
import { collectPages } from '@/lib/lists/collect-pages'
import {
  ArrowsUpDownIcon,
  ChatBubbleLeftIcon,
  CheckIcon,
  ChevronRightIcon,
  ClipboardDocumentCheckIcon,
  ExclamationTriangleIcon,
  LockClosedIcon,
  SpinnerIcon,
  XMarkIcon,
} from '@/components/icons'
import { FloatingBulkBar } from '@/components/ui/floating-bulk-bar'
import type {
  PendingOperation,
  PendingOperationRejectionCategory,
} from '@/types'
import {
  AccountNamesContext,
  useComplianceWarningText,
} from '@/components/pending-operations/OperationPreview'
import { useAccountNamesSource } from '@/components/pending-operations/use-account-names'
import { usePlainFacts } from '@/components/pending-operations/PlainFacts'
import { ProposalRowsLoading } from '@/components/pending-operations/ProposalRowsLoading'
import { approvalDone, bookedByRule, isBookByItselfQuestion, type ApprovalDone } from '@/components/pending-operations/approval-done'
import { plainFactsOf, spokenDate, spokenDateRange } from '@/components/pending-operations/plain-facts'
import { inGroupOrder, ONE_ROW_PER_KIND, sellerGroups, type SellerGroup } from '@/components/pending-operations/seller-groups'
import { receiptMissingOnRow } from '@/components/pending-operations/receipt-missing'
import { RECEIPTS_HREF } from '@/lib/next-thing/next-thing'
import type { GrantOffer } from '@/lib/grants/offer'
import { heldArrivals } from '@/components/pending-operations/arrivals'
import { SigningStep, signingUrlOf } from '@/components/pending-operations/SigningStep'
import { SalaryPayeeList, stagedSalaryPayees } from '@/components/salary/SalaryPayeeList'
import {
  complianceWarningOf,
  approvesInReview,
  rowConsentSentence,
  singleActionWarning,
  REJECTION_CATEGORIES,
  rejectionCategoryKey,
} from '@/components/pending-operations/vocabulary'
import { useProposalTitle } from '@/components/pending-operations/proposal-title'
import { useBulkApproval } from '@/components/pending-operations/bulk/use-bulk-approval'
import { BulkApproveAllButton } from '@/components/pending-operations/bulk/BulkApproveButton'
import { BulkApproveAllPanel } from '@/components/pending-operations/bulk/BulkApproveAllPanel'
import { BulkApproveBar } from '@/components/pending-operations/bulk/BulkApproveBar'
import { SpotCheckSample } from '@/components/pending-operations/bulk/SpotCheckSample'
import { isBulkSelectable } from '@/components/pending-operations/bulk/bulk-model'
import {
  ProposalReviewDrawerBody,
  REVIEW_DRAWER_CLASS,
  REVIEW_DRAWER_WIDE_CLASS,
  ReviewActionButtons,
  ReviewRejectChips,
  ReviewFinalChip,
  ReviewWalk,
  ReviewWalkLoading,
  drawerSetsUnderlagBeside,
  useIrreversiblePrimary,
  useReviewGate,
  type RejectFeedback,
  type ReviewPrimary,
} from '@/components/pending-operations/ProposalReview'
import { isAutoExpired, missingFields, periodStatusOf, stepAfterLeaving, stepPosition, type PeriodStatusShape } from '@/components/pending-operations/review-model'
import { ProposalNumber, proposalNumberLabel } from '@/components/pending-operations/ProposalNumber'
import { factLabelText } from '@/components/pending-operations/preview-parts'
import {
  NO_APPROVAL_RESULTS,
  clearFailure,
  failedIds,
  failureKindOf,
  failureOf,
  failureSentence,
  parseStoredResults,
  recordFailure,
  recordFailures,
  type ApprovalFailure,
  type ApprovalResults,
} from '@/components/pending-operations/approval-results'
import { describeRetrievedSkills } from '@/lib/agent-skills/retrieved-skills'
import { useAttribution } from '@/lib/attribution/use-attribution'
import { originLabel } from '@/components/pending-operations/origin-label'
import { afterCommitAnswer, bulkSendPartialToast, SigningPromptDialog, type SigningPrompt } from '@/components/pending-operations/approval-outcome'
import { proposalReviewHref } from '@/lib/worklist/decision-inbox-address'
import { cannotBeUndone } from '@/lib/pending-operations/risk-tiers'
import { isLedgerCurrency } from '@/lib/bookkeeping/currency-utils'
import { closedByRefusalReason, readApprovalRefusal, type ApprovalRefusal } from '@/lib/pending-operations/approval-refusal'
import { fixableRefusalFor } from '@/lib/pending-operations/fixable-refusals'
import VoucherWarningsDialog from '@/components/bookkeeping/VoucherWarningsDialog'
import type { VoucherWarning } from '@/lib/bookkeeping/voucher-plausibility'
import { COLLECTIONS_BATCH_TYPE } from '@/lib/collections/batch'
import { BATCH_REVIEW_QUERY, batchRowKey, runItems, wantsBatchReview } from '@/lib/collections/batch-dialog'
import { capitalizeFirst } from '@/components/collections/collections-client'
import type { ReminderBatchDialog as ReminderBatchDialogType } from '@/components/reminders/ReminderBatchDialog'
import { REMINDER_BATCH_TYPE } from '@/lib/reminders/batch'
import { reminderRunItems, wantsReminderBatchReview } from '@/lib/reminders/batch-dialog'
import { dailyBatchTypeOf, pendingDailyBatchTypeOf, type DailyBatchType } from '@/lib/pending-operations/daily-batches'
import { HANDLED_ELSEWHERE_REASON, HANDLED_ELSEWHERE_TEXT, handledElsewhereReason, isHandledElsewhere } from '@/lib/pending-operations/handled-elsewhere'
import { AVTAL_ACCEPTED_PREFIX, KONTROLL_WARNINGS_CONFIRMED } from '@/lib/bokslut/arsredovisning/bolagsverket-filing-types'
import { matchedRuleId, walkDecisionOf, walkStreak } from '@/lib/pending-operations/walk-streak'
import {
  readWalkDecisions,
  serverWalkDecisions,
  storeWalkDecision,
  subscribeWalkDecisions,
} from '@/components/pending-operations/walk-decisions-store'
import DuplicateBookingDialog from '@/components/transactions/DuplicateBookingDialog'
import type { BookedDuplicateCandidate } from '@/lib/transactions/booking-duplicate-detection'

// What the person fixes, per refusal code of lib/pending-operations/
// fixable-refusals.ts (the list of codes lives there; the words live here).
// The toast says the refusal's own sentence (it names the numbers) unless
// noteInToast: Skatteverket's "Sessionen har gått ut. Logga in med BankID
// igen." names neither Skatteverket nor where to log in, the unfinished
// SIE import's registry sentence ends "Försök sedan igen.", where here the
// way on is approving the same proposal again, and NO_OPEN_PERIOD_FOR_DATE's
// registry sentence speaks of "det valda datumet", where for a salary
// booking no date was chosen: it is the run's utbetalningsdag.
const FIXABLE_REFUSAL_COPY: Record<string, { note: string; link: string; noteInToast?: boolean }> = {
  NO_OPEN_PERIOD_FOR_DATE: { note: 'refusal_fix_salary_fiscal_year', link: 'refusal_fix_fiscal_years_link', noteInToast: true },
  SKATTEVERKET_NOT_CONNECTED: { note: 'refusal_fix_skatteverket', link: 'refusal_fix_skatteverket_link', noteInToast: true },
  INVOICE_NUMBER_SERIES_BEHIND: { note: 'refusal_fix_invoice_series', link: 'refusal_fix_invoicing_link' },
  INVOICE_SEND_PAYMENT_ACCOUNT_MISSING: { note: 'refusal_fix_payment_details', link: 'refusal_fix_invoicing_link' },
  INVOICE_SEND_VAT_NUMBER_MISSING: { note: 'refusal_fix_vat_number', link: 'refusal_fix_tax_link' },
  SIE_IMPORT_UNFINISHED: { note: 'refusal_fix_sie_import', link: 'refusal_fix_sie_import_link', noteInToast: true },
  SIE_IMPORT_PERIOD_LOCKED: { note: 'refusal_fix_sie_locked', link: 'refusal_fix_bookkeeping_link' },
  CASH_ACCOUNT_DISABLED_PAYEE: { note: 'refusal_fix_disabled_payee', link: 'refusal_fix_bank_accounts_link' },
  ARSREDOVISNING_FILING_PERSONNUMMER_MISSING: { note: 'refusal_fix_filing_personnummer', link: 'refusal_fix_security_link', noteInToast: true },
  ARSREDOVISNING_FILING_NOT_CERTIFICATE_SIGNER: { note: 'refusal_fix_filing_signer', link: 'refusal_fix_security_link' },
}

// The daily batches (lib/pending-operations/daily-batches) on a pending row:
// what its approve button says (it opens the batch's review dialog, it does
// not approve).
const DAILY_BATCH_REVIEW_LABEL_KEY: Record<DailyBatchType, string> = {
  collections_daily_batch: 'review_collections_batch',
  reminder_daily_batch: 'review_reminder_batch',
}
// The two review dialogs open on a click ("Granska"): loaded then, not with the list.
const HandoverBatchDialog = dynamic(() => import('@/components/collections/HandoverBatchDialog').then((m) => m.HandoverBatchDialog))
const ReminderBatchDialog = dynamic(() => import('@/components/reminders/ReminderBatchDialog').then((m) => m.ReminderBatchDialog))
const DAILY_BATCH_DIALOG: Record<DailyBatchType, ComponentType<ComponentProps<typeof ReminderBatchDialogType>>> = {
  collections_daily_batch: HandoverBatchDialog,
  reminder_daily_batch: ReminderBatchDialog,
}

/** Why a proposal in a locked or closed period cannot be approved, as its row's one line. */
function periodLockRowText(
  period: PeriodStatusShape,
  t: (key: string, values?: Record<string, string>) => string,
): string {
  if (period.status === 'closed') return t('period_row_closed')
  return period.lock_date ? t('period_row_locked_through', { date: formatDate(period.lock_date) }) : t('period_row_locked')
}

// The queue's order as the person last chose it. A new key: oldest first is
// everyone's default now, also where newest first was saved under the old one.
const SORT_ORDER_STORAGE_KEY = 'pending.sortOrder.v2'
// A no to "Ska ... bokföras av sig själv?" is kept for good under this reason
// (lib/grants/offer.ts NEVER_ASK_AGAIN_REASON; the type says they are one).
const NEVER_ASK_AGAIN: typeof import('@/lib/grants/offer').NEVER_ASK_AGAIN_REASON = 'Visa aldrig'
const APPROVAL_RESULTS_STORAGE_KEY = 'pending.approvalResults'
const SHOW_PROPOSAL_EVENT = 'pending:show-proposal'
// Operations per page of a status stream, and the most the list API returns
// per request (PendingOperationsQuerySchema).
const LIST_PAGE_SIZE = 50
const PENDING_API_MAX_LIMIT = 100

/**
 * failed_partial rows (issue #842): the executor posted an irreversible
 * voucher/credit note and then failed a later step. The dispatcher persisted
 * the ids of what WAS posted in result_data.posted_ids; render them so the
 * reviewer can locate the orphaned entity.
 */
function failedPartialPostedIds(op: PendingOperation): string | null {
  const rd = op.result_data as { posted_ids?: Record<string, string> } | null
  const entries = Object.entries(rd?.posted_ids ?? {})
  if (entries.length === 0) return null
  return entries.map(([key, value]) => `${key}: ${value}`).join(', ')
}

/**
 * What a failed_partial row says. A batch of reconciliation links that the
 * stuck-approval sweep closed part way (lib/pending-operations/
 * recover-stuck-committing.ts) booked nothing: it says how many of its pairs
 * stand linked, not that a posting was made.
 */
function failedPartialText(op: PendingOperation, t: (key: string, values?: Record<string, number>) => string): string {
  const recovery = (op.result_data as { recovery?: Record<string, unknown> } | null)?.recovery
  const linked = recovery?.linked_pair_count
  const total = recovery?.pair_count
  return recovery?.evidence === 'reconciliation_pairs_partly_linked' && typeof linked === 'number' && typeof total === 'number'
    ? t('failed_partial_links_detail', { linked, total })
    : t('failed_partial_detail')
}

/**
 * What an 'unknown' row says. The stuck-approval sweep names the verifikat
 * posted while the approval ran that carry what the voucher was staged with:
 * the person checks those before anything is staged again.
 */
function unknownText(op: PendingOperation, t: (key: string, values?: Record<string, string>) => string): string {
  const posted = (op.result_data as { recovery?: { matching_verifikat?: Array<{ voucher: string }> } } | null)
    ?.recovery?.matching_verifikat
  const vouchers = (posted ?? []).map((entry) => entry.voucher)
  return vouchers.length > 0 ? t('unknown_voucher_detail', { vouchers: vouchers.join(', ') }) : t('unknown_detail')
}

function formatRelativeTime(dateStr: string, t: (key: string, values?: Record<string, number>) => string): string {
  const now = new Date()
  const date = new Date(dateStr)
  const diffMs = now.getTime() - date.getTime()
  const diffMin = Math.floor(diffMs / 60000)

  if (diffMin < 1) return t('time_just_now')
  if (diffMin < 60) return t('time_minutes_ago', { count: diffMin })
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return t('time_hours_ago', { count: diffHours })
  return t('time_days_ago', { count: Math.floor(diffHours / 24) })
}

/**
 * Account number -> account name, for the proposal previews.
 *
 * A preview line showed the account number next to the line's own description,
 * so "5890 Utlägg Norwegian" hid the fact that 5890 is Övriga resekostnader.
 * The number alone is not readable and the description is not the account, so
 * approving meant trusting a label that never named what was being debited.
 *
 * Owned by the page rather than a module-level cache: the map is per company,
 * and a cache that outlives the page would keep serving one company's account
 * names after a switch. A failed fetch leaves the map empty, which shows the
 * bare number rather than a wrong name, and retries on the next mount.
 */

/**
 * Inline period-lock banner. Renders when the date the approval would post
 * on is locked or closed: the server's commit-time trigger will reject it, so
 * we tell the approver up front rather than letting them click and see the
 * proposal closed by the refusal. The help names where that lock is lifted:
 * the company lock date under Inställningar, Bokföring; a year's own lock
 * under Inställningar, Räkenskapsår; a closed year nowhere.
 */
function PeriodLockBanner({ period }: { period: PeriodStatusShape }) {
  const t = useTranslations('pending')
  const lockedThrough = period.lock_date ? formatDate(period.lock_date) : null
  const help =
    period.status === 'closed'
      ? t('period_closed_help')
      : lockedThrough && period.date
        ? t('period_locked_through_help', { date: formatDate(period.date) })
        : t('period_locked_help')
  return (
    <div className="flex items-start gap-2 text-[13px]" role="note">
      <LockClosedIcon className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-strong">
          {period.status === 'closed'
            ? t('period_closed_title')
            : lockedThrough
              ? t('period_locked_through', { date: lockedThrough })
              : t('period_locked_title')}
        </p>
        <p className="text-xs text-muted-foreground">{help}</p>
      </div>
    </div>
  )
}

type SourceFilter = 'all' | 'agent' | 'final'

// Concept scene 11: two views. Historik merges committed + rejected,
// distinguished per row by a status chip.
type ViewTab = 'pending' | 'history'

// The spot check before "Godkänn alla" (Att göra V8): /pending?vy=stickprov.
const SPOT_CHECK_QUERY = 'vy'
const SPOT_CHECK_VALUE = 'stickprov'

/** The calendar day a proposal was staged (its run), yyyy-MM-dd in local time. */
function stagedDay(op: PendingOperation): string {
  const d = new Date(op.created_at)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function PendingOperationsPage() {
  const t = useTranslations('pending')
  const tHem = useTranslations('hem')
  const locale = useLocale()
  // A proposal's title in the viewer's language (lib/pending-operations/staged-title.ts).
  const proposalTitle = useProposalTitle()
  const tCollections = useTranslations('collections')
  const tReminders = useTranslations('reminders')
  const tSkills = useTranslations('skills_registry')
  const tCommon = useTranslations('common')
  const tSigning = useTranslations('skv_signing')
  // A read-only member reads the queue; every approve and reject control is locked.
  const { canWrite, lockedTitle } = useViewerLock()
  const { format: attribute } = useAttribution()
  const complianceWarningText = useComplianceWarningText()
  const router = useRouter()
  const accountNames = useAccountNamesSource()
  // Who, what, when and how much, in plain words (plain-facts.ts), the accounts named by this company's chart.
  const plainOf = usePlainFacts(accountNames)
  // What the last approval did, said over the list until the next one (approval-done.ts).
  // receiptsLeft: how many of what it booked still miss their receipt, so the line says what comes next.
  const [lastDone, setLastDone] = useState<(ApprovalDone & { id: string; what: string; receiptsLeft?: number }) | null>(null)
  // After an approval: whether that booking should be done by itself from now
  // on (lib/grants/offer.ts), asked once on the line that says what happened.
  const [offer, setOffer] = useState<{
    forId: string
    grantId: string
    question: string
    state: 'asking' | 'saving' | 'saved' | 'declined' | 'failed'
  } | null>(null)
  // The seller groups the person has opened to see each proposal, and the one whose Avvisa asks its reason.
  const [openGroups, setOpenGroups] = useState<ReadonlySet<string>>(() => new Set())
  const [rejectGroup, setRejectGroup] = useState<{ ops: PendingOperation[]; title: string } | null>(null)
  // Proposals being approved by a group's Godkänn: the group asks once, after the last of them.
  const groupApprovingRef = useRef<Set<string>>(new Set())
  const [operations, setOperations] = useState<PendingOperation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  // The last fetch failed: 'initial' when no rows of this tab are on screen
  // (the list says so in their place), 'refresh' when this tab's rows stay
  // and one line above them says the refresh failed.
  const [loadError, setLoadError] = useState<'initial' | 'refresh' | null>(null)
  const [activeTab, setActiveTab] = useState<ViewTab>('pending')
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all')
  // Queue order. Oldest first by default, so the list stands still while the
  // AI adds to it: what arrives goes to the end, behind the "N nya" line
  // (heldIds). Newest first stays a choice, remembered per browser.
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
  // The list keeps the height it has had while the person works through it:
  // a row approved or rejected near the foot of a scrolled page would
  // otherwise shorten the page, the browser would pull the scroll back, and
  // every row would slide down under the pointer (the next Godkänn then
  // stood where the row above it had been). Counted again when the list is
  // another one: the tab, the order, the source, or the window's width.
  const listRef = useRef<HTMLDivElement>(null)
  const keptListHeight = useRef(0)
  useLayoutEffect(() => {
    keptListHeight.current = 0
    if (listRef.current) listRef.current.style.minHeight = ''
  }, [activeTab, sortOrder, sourceFilter])
  useEffect(() => {
    const forget = () => {
      keptListHeight.current = 0
      if (listRef.current) listRef.current.style.minHeight = ''
    }
    window.addEventListener('resize', forget)
    return () => window.removeEventListener('resize', forget)
  }, [])
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list || activeTab !== 'pending') return
    // The rows' own height, read off the last row: clearing the kept height to
    // measure would let the browser pull the scroll back at once.
    const last = list.lastElementChild
    const natural = last ? last.getBoundingClientRect().bottom - list.getBoundingClientRect().top : 0
    keptListHeight.current = Math.max(keptListHeight.current, natural)
    // At most one screen of room below the last row: enough that the scroll is
    // never pulled back under rows in view, never a long empty tail after many approvals.
    list.style.minHeight = `${Math.min(keptListHeight.current, natural + window.innerHeight)}px`
  })
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(SORT_ORDER_STORAGE_KEY)
      if (stored === 'asc' || stored === 'desc') setSortOrder(stored)
    } catch {
      // Storage blocked: keep the default.
    }
  }, [])
  const toggleSortOrder = () => {
    setSortOrder((prev) => {
      const next = prev === 'asc' ? 'desc' : 'asc'
      try {
        window.localStorage.setItem(SORT_ORDER_STORAGE_KEY, next)
      } catch {
        // Storage blocked: the toggle still applies for this session.
      }
      return next
    })
  }
  const [conversationFilter, setConversationFilter] = useState<string | null>(null)
  const [pendingCount, setPendingCount] = useState<number | null>(null)
  // The spot check (Rutin, Att göra V8): "Godkänn N förslag" first shows a few
  // of them to look at, with the approval of all in the top bar above them.
  const [spotCheck, setSpotCheckState] = useState(false)
  const setSpotCheck = (on: boolean) => {
    setSpotCheckState(on)
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    if (on) url.searchParams.set(SPOT_CHECK_QUERY, SPOT_CHECK_VALUE)
    else url.searchParams.delete(SPOT_CHECK_QUERY)
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`)
  }
  // Detail slide-over (convention 13): id rather than the row object, so the
  // panel tracks realtime refetches and closes itself when the op leaves the
  // current list (approved elsewhere, tab switch, filter change).
  const [detailOpId, setDetailOpId] = useState<string | null>(null)
  // The full-page review of one proposal (/pending/[id]): this same page,
  // walking the queue one proposal at a time on the review template. The
  // step is state, mirrored into the address with replaceState: a route
  // change would remount the page and drop the approvals still in its queue.
  const routeParams = useParams<{ id?: string }>()
  const reviewMode = typeof routeParams?.id === 'string'
  const [reviewId, setReviewId] = useState<string | null>(routeParams?.id ?? null)
  // The linked proposal is not waiting any more (approved or rejected elsewhere).
  const [reviewGone, setReviewGone] = useState(false)
  // The queue's order while the proposal on screen was still in it: where
  // the walk goes once it leaves.
  const reviewOrderRef = useRef<string[]>([])
  // The address follows the step. replaceState with no state of its own is
  // the call the router listens to (handing back history.state, which
  // carries the router's own marks, is taken for one of its own calls and
  // ignored): otherwise the next router.refresh() puts back the address of
  // the proposal that was just resolved. An effect on the path, so a refresh
  // already under way when the step moved cannot leave the old address.
  const pathname = usePathname()
  useEffect(() => {
    if (!reviewMode || !reviewId || typeof window === 'undefined') return
    const wanted = `/pending/${reviewId}`
    if (pathname !== wanted) window.history.replaceState(null, '', `${wanted}${window.location.search}`)
  }, [reviewMode, reviewId, pathname])
  // Approvals given but not yet answered. The row leaves the list on the
  // click and the approvals run one at a time in click order, so the next
  // row's Godkänn answers at once instead of waiting on this one (one shared
  // in-flight flag used to disable every row's button meanwhile, and the
  // clicks on it went nowhere). A refused approval brings its row back.
  const [approvingIds, setApprovingIds] = useState<ReadonlySet<string>>(new Set())
  // An approved row leaves the list at once and its request runs after: a tab
  // closed or reloaded in between would drop it without a word (on a slow
  // server that window is seconds). While any approval is on its way the
  // browser asks before leaving.
  useUnsavedChanges(approvingIds.size > 0)
  const approvalChain = useRef<Promise<unknown>>(Promise.resolve())
  const approvalsLeft = useRef(0)
  // Approvals the booking's duplicate guard stopped: the proposal is still
  // pending, and the person answers the possible duplicate here (match it,
  // book anyway, or leave it). One dialog at a time, in the order they came.
  const [duplicatePrompts, setDuplicatePrompts] = useState<
    Array<{ op: PendingOperation; candidate: BookedDuplicateCandidate }>
  >([])
  // Radix' onCheckedChange carries no mouse event: the preceding click records
  // whether shift was held, for range selection.
  const shiftHeld = useRef(false)
  // Reject dialog state: separate from the generic destructive-confirm so we
  // can ask for a category + free-text reason that feeds back to the agent.
  // A daily batch row uses it; one proposal is rejected in the drawer's
  // footer, a selection in the panel over the bulk bar.
  const [rejectTarget, setRejectTarget] = useState<PendingOperation | null>(null)
  const [rejectPreset, setRejectPreset] = useState<PendingOperationRejectionCategory | null>(null)
  // The reasons, open in the drawer's footer for the proposal it shows.
  const [drawerReject, setDrawerReject] = useState<{ opId: string; preset: PendingOperationRejectionCategory | null } | null>(null)
  // The daily batches (the collections run, the reminders) are reviewed in
  // their own dialog (items to untick, the ones left out, what was sent),
  // never through the generic approval card. Att göra links here with
  // ?review=<type> to open one.
  const [batchReview, setBatchReview] = useState<{ id: string; type: DailyBatchType } | null>(null)
  const batchReviewRequested = useRef<DailyBatchType | null>(null)
  // One proposal's rejection is running (a selection's is the bulk approval's own, use-bulk-approval.tsx).
  const [singleRejecting, setSingleRejecting] = useState(false)
  // A rejection that failed says so where its reasons were picked: under the
  // chips (bulk panel, drawer) or in the batch dialog's footer, keyed by the
  // proposal ('bulk' for a selection), never in a toast.
  const rejectFailure = useRowFailure()
  // An approved Skatteverket filing is locked there, not filed: its BankID
  // signing link opens in a dialog right after the approval (crm#1478).
  const [signingPrompt, setSigningPrompt] = useState<SigningPrompt | null>(null)
  // An approval refused for something the person fixes around the proposal:
  // the proposal is still pending. The row says what to fix (by refusal
  // code) until the approval goes through; a create_voucher refused for its
  // booking-time warnings shows them for the person to confirm.
  const [fixNotes, setFixNotes] = useState<Record<string, string>>({})
  // Approvals that did not go through, per proposal (approval-results.ts):
  // the proposal still waits, and its row, its place in the queue and the
  // review's bar say what the server answered. It is said once to a screen
  // reader by the toast (a live region that names the proposal and the
  // sentence), which lives outside this page and so outlasts its remounts.
  const [approvalResults, setApprovalResults] = useState<ApprovalResults>(NO_APPROVAL_RESULTS)
  // Kept for the tab: the list and the review are two mounts of this page,
  // and a refusal must still be on its proposal after going from one to the other.
  useEffect(() => {
    try {
      const kept = parseStoredResults(window.sessionStorage.getItem(APPROVAL_RESULTS_STORAGE_KEY))
      if (Object.keys(kept).length > 0) setApprovalResults((prev) => ({ ...kept, ...prev }))
    } catch {
      // Storage blocked: the record lives for this mount only.
    }
  }, [])
  const approvalResultsRead = useRef(false)
  useEffect(() => {
    // Not on the first pass: it would write the empty start over what the tab kept.
    if (!approvalResultsRead.current) {
      approvalResultsRead.current = true
      return
    }
    try {
      window.sessionStorage.setItem(APPROVAL_RESULTS_STORAGE_KEY, JSON.stringify(approvalResults))
    } catch {
      // Storage blocked.
    }
  }, [approvalResults])
  function noteFailure(op: Pick<PendingOperation, 'id' | 'title'>, failure: ApprovalFailure) {
    setApprovalResults((prev) => recordFailure(prev, op.id, failure))
  }
  // The toast's way to the proposal: the walk steps to it, the list opens the
  // walk on it. Asked for through an event, not a closure: the walk's step to
  // the next proposal can remount this page while the toast is still up, and
  // the toast must reach the page that is mounted when it is pressed.
  useEffect(() => {
    const onShow = (event: Event) => {
      const id = (event as CustomEvent<string>).detail
      if (typeof id !== 'string') return
      if (reviewMode) {
        setReviewGone(false)
        setReviewId(id)
      } else {
        router.push(proposalReviewHref(id))
      }
    }
    window.addEventListener(SHOW_PROPOSAL_EVENT, onShow)
    return () => window.removeEventListener(SHOW_PROPOSAL_EVENT, onShow)
  }, [reviewMode, router])
  const showInWalk = (id: string) => window.dispatchEvent(new CustomEvent(SHOW_PROPOSAL_EVENT, { detail: id }))
  // One dialog at a time, in the order the approvals answered: the queue can
  // bring a second one while the first is being read.
  const [voucherConfirms, setVoucherConfirms] = useState<Array<{ op: PendingOperation; warnings: VoucherWarning[] }>>([])
  // A salary run's bank payments where the pay may already have left
  // (SALARY_RUN_BANK_PAYMENT_CONFIRMATION_REQUIRED): the person answers here,
  // never the agent that staged it, and the approval goes again with the
  // answer. One prompt at a time, in the order the approvals answered.
  const [unpaidPayConfirms, setUnpaidPayConfirms] = useState<PendingOperation[]>([])
  const [unpaidPayChecked, setUnpaidPayChecked] = useState(false)
  // Filing the årsredovisning with Bolagsverket (file_arsredovisning): the
  // terms Bolagsverket asks the person filing to accept, and the warnings of
  // its kontroll. Only the person approving answers them, here; the approval
  // goes again with the answer. One prompt at a time.
  const [filingTerms, setFilingTerms] = useState<Array<{ op: PendingOperation; text: string; changed: string }>>([])
  const [filingTermsChecked, setFilingTermsChecked] = useState(false)
  const [filingWarnings, setFilingWarnings] = useState<Array<{ op: PendingOperation; utfall: Array<{ kod: string; text: string; typ: string }> }>>([])
  const [filingWarningsChecked, setFilingWarningsChecked] = useState(false)
  const { toast } = useToast()
  const companyId = useCompanyOptional()?.company?.id ?? null
  // The bank rows Kvitton lists as missing their receipt (the receipt page's
  // own answer), so a proposal for one says so on its row. Read again when
  // the waiting count moves; until it answers, no row says it.
  const [rowsWithoutReceipt, setRowsWithoutReceipt] = useState<ReadonlySet<string> | null>(null)
  useEffect(() => {
    if (!companyId || activeTab !== 'pending') return
    let gone = false
    fetch('/api/extensions/ext/invoice-inbox/purchases')
      .then(async (res) => {
        if (!res.ok) return
        const body = (await res.json()) as { data?: { purchases?: Array<{ id: string }> } }
        if (!gone) setRowsWithoutReceipt(new Set((body.data?.purchases ?? []).map((row) => row.id)))
      })
      .catch(() => {
        // Safe to drop: without the answer a row says nothing of its receipt, as before it.
      })
    return () => {
      gone = true
    }
  }, [companyId, activeTab, pendingCount])
  // Bank rows given their receipt here since (Ladda upp in a review, Bankrader's Matcha mot kvitto): the
  // event they send, so a row's "Kvitto saknas" goes at once, not at the next count (its staged warning too).
  const [rowsGivenReceipt, setRowsGivenReceipt] = useState<ReadonlySet<string>>(() => new Set())
  useEffect(() => {
    const onLinked = (event: Event) => {
      const id = (event as CustomEvent<{ transaction_id?: unknown }>).detail?.transaction_id
      if (typeof id === 'string') setRowsGivenReceipt((rows) => (rows.has(id) ? rows : new Set([...rows, id])))
    }
    window.addEventListener('Accounted:transaction-document-linked', onLinked)
    return () => window.removeEventListener('Accounted:transaction-document-linked', onLinked)
  }, [])
  /** The proposal's bank row was given its receipt here since the list was read. */
  const receiptGivenHere = (op: PendingOperation): boolean => {
    const rowId = op.operation_type === 'categorize_transaction' ? (op.params as { transaction_id?: unknown } | null)?.transaction_id : null
    return typeof rowId === 'string' && rowsGivenReceipt.has(rowId)
  }
  /** A booking that leaves its receipt to come: a bank row Kvitton lists, or a verifikat staged without one. */
  const receiptStillMissing = (op: PendingOperation): boolean =>
    !receiptGivenHere(op) && (receiptMissingOnRow(op, rowsWithoutReceipt) || complianceWarningOf(op)?.kind === 'missing_underlag')
  // What the person approved and rejected, newest last, for this company:
  // the walk's streak reads it (lib/pending-operations/walk-streak.ts). In
  // memory for the tab only (walk-decisions-store.ts), shared by every mount.
  const walkDecisions = useSyncExternalStore(
    subscribeWalkDecisions,
    () => readWalkDecisions(companyId),
    serverWalkDecisions,
  )
  function recordWalkDecision(op: PendingOperation, approved: boolean) {
    const decision = walkDecisionOf(op, approved)
    if (!decision || !companyId) return
    storeWalkDecision(companyId, decision)
  }
  // The rule of a counterparty whose run is long enough to name it, by the
  // run's key (null when none matched), found once per counterparty.
  const [streakRules, setStreakRules] = useState<Readonly<Record<string, string | null>>>({})

  // Read ?conversation= once on mount so deep-links from the agent context
  // strip filter the list automatically.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    const conv = url.searchParams.get('conversation')
    if (conv) setConversationFilter(conv)
    if (url.searchParams.get(SPOT_CHECK_QUERY) === SPOT_CHECK_VALUE) setSpotCheckState(true)
    const review = wantsBatchReview(url.search)
      ? COLLECTIONS_BATCH_TYPE
      : wantsReminderBatchReview(url.search)
        ? REMINDER_BATCH_TYPE
        : null
    if (review) {
      batchReviewRequested.current = review
      // Once: a reload or the back button should not reopen the dialog.
      url.searchParams.delete(BATCH_REVIEW_QUERY)
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`)
    }
  }, [])

  // Which tab the rows in `operations` belong to, and whether anything is on
  // screen: lets refetches decide between the first-load takeover and a
  // background reconcile without making row state a useCallback dependency
  // (which would re-subscribe the realtime channel on every data change).
  const loadedTabRef = useRef<ViewTab | null>(null)
  const hasRowsRef = useRef(false)
  // The rows as they are now, for an approval that answers after the list
  // has moved on (the queue outlives the render that started it).
  const operationsRef = useRef<PendingOperation[]>([])
  useEffect(() => {
    hasRowsRef.current = operations.length > 0
    operationsRef.current = operations
  }, [operations])
  // Background reconcile in flight: drives the quiet toolbar cue.
  const [isRefreshing, setIsRefreshing] = useState(false)
  // Monotonic request sequence: a fetch kicked off for a previous tab (or an
  // older realtime echo) can resolve after the current one. Only the latest
  // request may touch rows, counts, refs, toasts, or loading cues; stale
  // responses bail out and leave the newer request's state alone.
  const fetchSequenceRef = useRef(0)

  // Rows loaded per status stream. "Ladda fler" grows it; a refetch (an
  // approval, a realtime echo) reloads the whole grown window in chunks so it
  // never collapses back to the first page. A new tab or sort order starts
  // from one page again: the window belongs to the view it was grown in.
  const viewKey = `${activeTab}:${sortOrder}`
  // The proposals the person has had in view in this view of Väntar. One the
  // AI stages while they look waits behind the "N nya" line at the foot of
  // the list instead of moving what they are reading, and is never in an
  // approve-all until shown. Null until the view's first list has landed.
  const [seenOps, setSeenOps] = useState<{ viewKey: string; ids: ReadonlySet<string> } | null>(null)
  const [listWindow, setListWindow] = useState({ viewKey, size: LIST_PAGE_SIZE })
  const windowSize = listWindow.viewKey === viewKey ? listWindow.size : LIST_PAGE_SIZE
  const [hasMore, setHasMore] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const loadMore = () => {
    setIsLoadingMore(true)
    setListWindow({ viewKey, size: windowSize + LIST_PAGE_SIZE })
  }

  const fetchOperations = useCallback(async () => {
    const sequence = ++fetchSequenceRef.current
    const isCurrent = () => sequence === fetchSequenceRef.current
    // The list-for-spinner swap is reserved for a first load or a tab whose
    // rows aren't on screen yet. Approving/rejecting a row (and its realtime
    // echo) used to run list → spinner → list → spinner → list: a whole-page
    // layout collapse plus a full stagger-enter replay, twice, for a
    // single-row change.
    const takeover = !hasRowsRef.current || loadedTabRef.current !== activeTab
    if (takeover) setIsLoading(true)
    else setIsRefreshing(true)
    try {
      // One status stream, collected up to the window in chunks the API
      // accepts. The tab counts ride along on every page.
      const tabCounts: { pending: number | null } = { pending: null }
      const loadStream = (status: 'pending' | 'committed' | 'rejected', order: 'asc' | 'desc') =>
        collectPages<PendingOperation>(
          async (offset, limit) => {
            const res = await fetch(
              `/api/pending-operations?status=${status}&order=${order}&limit=${limit}&offset=${offset}`,
            )
            // A JSON error body parses fine but carries no data: without this
            // check a failed refresh would blank the list and zero the badge
            // instead of keeping current rows and surfacing the error toast.
            if (!res.ok) throw new Error(`HTTP ${res.status}`)
            const json = await res.json()
            if (typeof json.counts?.pending === 'number') tabCounts.pending = json.counts.pending
            return { data: (json.data ?? []) as PendingOperation[], count: json.count ?? null }
          },
          { want: windowSize, chunkSize: PENDING_API_MAX_LIMIT },
        )
      const moreThanLoaded = (stream: { data: unknown[]; count: number | null }) =>
        stream.count !== null && stream.count > stream.data.length

      if (activeTab === 'pending') {
        const pending = await loadStream('pending', sortOrder)
        if (!isCurrent()) return
        setOperations(pending.data)
        // The view's first list is what the person has in view; later arrivals wait (heldIds).
        const firstOfView = `pending:${sortOrder}`
        setSeenOps((was) => (was?.viewKey === firstOfView ? was : { viewKey: firstOfView, ids: new Set(pending.data.map((op) => op.id)) }))
        setPendingCount(pending.count ?? pending.data.length)
        setHasMore(moreThanLoaded(pending))
        loadedTabRef.current = 'pending'
      } else {
        // The API is single-status per fetch: Historik merges godkända and
        // avvisade, newest resolution first.
        const [committed, rejected] = await Promise.all([
          loadStream('committed', 'desc'),
          loadStream('rejected', 'desc'),
        ])
        if (!isCurrent()) return
        const merged = [...committed.data, ...rejected.data].sort(
          (a, b) => (b.resolved_at ?? b.created_at).localeCompare(a.resolved_at ?? a.created_at),
        )
        setOperations(merged)
        if (tabCounts.pending !== null) setPendingCount(tabCounts.pending)
        setHasMore(moreThanLoaded(committed) || moreThanLoaded(rejected))
        loadedTabRef.current = 'history'
      }
      setLoadError(null)
    } catch {
      if (!isCurrent()) return
      // The rows on screen belong to another tab (or no load has succeeded
      // yet): those foreign rows must not render under this tab's header as
      // if they were its content, so the load error takes their place.
      // Otherwise this tab's rows stay and a line above them says so.
      setLoadError(loadedTabRef.current !== activeTab ? 'initial' : 'refresh')
    }
    if (!isCurrent()) return
    setIsLoading(false)
    setIsRefreshing(false)
    setIsLoadingMore(false)
  }, [activeTab, sortOrder, windowSize])

  useEffect(() => {
    fetchOperations()
  }, [fetchOperations])

  // The Att göra row's deep link: open the pending batch once the pending
  // list has loaded (or drop the request when there is none any more).
  useEffect(() => {
    const wanted = batchReviewRequested.current
    if (!wanted || loadedTabRef.current !== 'pending') return
    batchReviewRequested.current = null
    const batch = operations.find((op) => pendingDailyBatchTypeOf(op) === wanted)
    if (batch) setBatchReview({ id: batch.id, type: wanted })
  }, [operations])

  /** A row's review surface: the batch dialog for a pending daily batch, else the detail slide-over. */
  function openReview(op: PendingOperation) {
    const type = pendingDailyBatchTypeOf(op)
    if (type) setBatchReview({ id: op.id, type })
    else setDetailOpId(op.id)
  }

  /**
   * A pending daily batch's row in its own words, with what it does as the
   * hover text; the staged title when its items cannot be read.
   */
  function dailyBatchRow(type: DailyBatchType, op: PendingOperation): { title: string; detail: string } {
    if (type === REMINDER_BATCH_TYPE) {
      const count = reminderRunItems(op.params).length
      return { title: count > 0 ? tReminders('batch_row', { count }) : proposalTitle(op), detail: tReminders('batch_run_detail') }
    }
    const items = runItems(op.params)
    return {
      title: items.length > 0 ? capitalizeFirst(tCollections(batchRowKey(items), { count: items.length })) : proposalTitle(op),
      detail: tCollections('batch_run_detail'),
    }
  }

  // Realtime subscription: refetch when ANY pending_operations row changes for
  // the active company. The filter is required: realtime applies the SELECT
  // policy, which is membership-wide, so without it a user in two companies
  // got the other company's events too. We refetch the whole list (rather than patching state
  // in-place) so server-side filtering, sorting, and computed fields stay in
  // sync with whatever the API route returned, including all tab counts.
  // Trailing debounce: bulk actions emit one event per row, which previously
  // stampeded 4 requests per event (list + 3 counts); the burst now collapses
  // into a single refetch after the last event.
  useEffect(() => {
    if (!companyId) return
    const supabase = createClient()
    let debounce: ReturnType<typeof setTimeout> | null = null
    const channel = supabase
      .channel(`pending_operations:list:${companyId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'pending_operations',
          filter: `company_id=eq.${companyId}`,
        },
        () => {
          if (debounce) clearTimeout(debounce)
          debounce = setTimeout(() => {
            fetchOperations()
            // The Granskning badge has no channel of its own any more.
            refreshWorklistBadges()
          }, 400)
        }
      )
    const stopJoin = subscribeAsUser(supabase, channel)
    return () => {
      if (debounce) clearTimeout(debounce)
      stopJoin()
      void supabase.removeChannel(channel)
    }
  }, [companyId, fetchOperations])

  // Resolving operations changes what Att göra counts, and Att göra is a
  // server render the client router keeps (staleTimes.dynamic in
  // next.config.ts, and every back/forward restore): without this the user
  // walked back to the counts from before the approvals and had to hard-reload
  // (crm#1003). router.refresh() drops those cached renders, the contract the
  // 30 s router cache was introduced under for every mutation flow. This list
  // reconciles through fetchOperations. The sidebar count is asked for here
  // too: this page's realtime channel also asks, but while the channel is
  // down the menu kept the old number until its 60 s poll. With the channel
  // up this is at most one more read per approval run.
  function afterResolve() {
    router.refresh()
    fetchOperations()
    refreshWorklistBadges()
  }
  // The queue's last approval calls the current one: the tab or sort order
  // may have changed since the click that started it.
  const afterResolveRef = useRef(afterResolve)
  useEffect(() => {
    afterResolveRef.current = afterResolve
  })

  // An approved row leaves the list now, not when the refetch lands (seconds
  // on a long queue). Until then it stayed clickable: approving rows one by
  // one, the next click hit the row just approved again and got a 409 toast
  // for an approval that went through. The refetch reconciles.
  function dropFromList(id: string) {
    if (!operationsRef.current.some((o) => o.id === id)) return
    setOperations((prev) => prev.filter((o) => o.id !== id))
    setPendingCount((n) => (n === null ? n : Math.max(0, n - 1)))
  }

  // One approval, as the server answers it. Never throws: it runs inside the
  // queue, and what went wrong is said in a toast that names the proposal
  // (its row may be far from where the person is by then). What the person
  // answered after a first refusal rides along: the possible duplicate they
  // book over, or the booking-time warnings they confirmed.
  async function sendApproval(
    op: PendingOperation,
    expectedDuplicateJournalEntryId?: string,
    acknowledgedWarnings?: string[],
  ) {
    try {
      const res = await fetch(`/api/pending-operations/${op.id}/commit`, {
        method: 'POST',
        // The approval is given: leaving the page must not drop it.
        keepalive: true,
        ...(expectedDuplicateJournalEntryId || acknowledgedWarnings
          ? {
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...(expectedDuplicateJournalEntryId
                  ? { expected_duplicate_journal_entry_id: expectedDuplicateJournalEntryId }
                  : {}),
                ...(acknowledgedWarnings ? { acknowledged_warnings: acknowledgedWarnings } : {}),
              }),
            }
          : {}),
      })
      const json = await res.json().catch(() => ({}))
      // The chart read again, the tab guard told of a batch a company switch stopped (approval-outcome.tsx).
      afterCommitAnswer(op, json)
      const code = json?.error?.code
      // Already approved (another tab, or a second click), rejected, or being
      // approved right now: nothing ran and nothing failed. Say that, not
      // "Misslyckades", and let the row go.
      if (res.status === 409 && code === 'PENDING_OPERATION_NOT_PENDING') {
        toast({ title: t('already_resolved'), description: getErrorMessage(json, { statusCode: res.status }) })
        setApprovalResults((prev) => clearFailure(prev, op.id))
        dropFromList(op.id)
        return false
      }
      // The ledger already seems to hold this affärshändelse. The proposal is
      // still pending; the person decides in the duplicate dialog.
      const candidate = json?.error?.details?.candidate as BookedDuplicateCandidate | undefined
      if (res.status === 409 && code === 'TRANSACTION_BOOK_POSSIBLE_DUPLICATE' && candidate) {
        setDuplicatePrompts((prev) => [...prev.filter((prompt) => prompt.op.id !== op.id), { op, candidate }])
        return false
      }
      // A refusal that closed the proposal: said on its way out of the list.
      const refusal = res.ok ? null : readApprovalRefusal(json, res.status)
      if (refusal?.closed) return closeRefusedRow(op, refusal)
      // Still pending, and the person can fix it: the warnings to confirm,
      // or what to fix on the row.
      if (refusal && askToFixRefusal(op, refusal)) return false
      // getErrorMessage handles both `{ error: string }` and the structured
      // `{ error: { code, message } }` envelope (the latter would otherwise
      // toast "[object Object]") and never surfaces raw English.
      if (!res.ok) throw new Error(getErrorMessage(json, { statusCode: res.status }))
      // A batch send that left drafts unsent says which, or nobody would know.
      const partial = bulkSendPartialToast(op, json.data, t)
      if (partial) toast(partial)
      // The row leaving the list is the confirmation: no "Godkänd" toast. One
      // opened top-right, over the next row's Godkänn and Avvisa, and a
      // pointer resting there paused its timer, so approving rows in a row
      // meant closing a toast before each click (crm#1618). A filing that
      // still needs a BankID signature opens its signing step instead.
      const signingUrl = signingUrlOf(json.data)
      if (signingUrl) setSigningPrompt({ title: proposalTitle(op), url: signingUrl })
      setApprovalResults((prev) => clearFailure(prev, op.id))
      dropFromList(op.id)
      recordWalkDecision(op, true)
      // Said over the list: what happened, and the way to it.
      const plain = plainOf(op)
      setLastDone({
        id: op.id,
        what: [plain.head, plain.amount].filter(Boolean).join(', '),
        ...approvalDone(op.operation_type, json.data),
        receiptsLeft: receiptStillMissing(op) ? 1 : 0,
      })
      // A bank row booked the same way a second time: ask once whether it should book by itself.
      if (op.operation_type === 'categorize_transaction' && !groupApprovingRef.current.has(op.id)) void askOffer(op.id)
      return true
    } catch (err) {
      // The proposal still waits. What the server answered (or that no
      // answer came) stays on it, and the toast leads to it.
      const kind = failureKindOf(err)
      const message = kind === 'network' ? t('bulk_request_failed') : err instanceof Error ? getErrorMessage(err) : tCommon('unknown_error')
      noteFailure(op, { kind, message })
      toast({
        title: t('approve_failed', { title: proposalTitle(op) }),
        description: message,
        variant: 'destructive',
        action: (
          <ToastAction altText={t('refused_show')} onClick={() => showInWalk(op.id)}>
            {t('refused_show')}
          </ToastAction>
        ),
      })
      return false
    }
  }

  // Shared by the row's Godkänn and the slide-over. The Granskning row
  // already states source, title and amount and offers Detaljer, so for a
  // booking the click IS the deliberate approval; one approved in its review
  // (approvesInReview) goes through the drawer, whose sentence carries
  // information the row does not. The row leaves the list now; the returned
  // promise settles when the server has answered.
  function queueApproval(
    op: PendingOperation,
    expectedDuplicateJournalEntryId?: string,
    acknowledgedWarnings?: string[],
  ): Promise<boolean> {
    approvalsLeft.current += 1
    setApprovingIds((prev) => new Set(prev).add(op.id))
    selection.deselect([op.id])
    const run = approvalChain.current
      .then(() => sendApproval(op, expectedDuplicateJournalEntryId, acknowledgedWarnings))
      .finally(() => {
        setApprovingIds((prev) => {
          const next = new Set(prev)
          next.delete(op.id)
          return next
        })
        approvalsLeft.current -= 1
        // One reconcile for the whole run of clicks, not one per row.
        if (approvalsLeft.current === 0) afterResolveRef.current()
      })
    approvalChain.current = run
    return run
  }

  // Whether to ask, now that this approval went through: the question and
  // the rule's proposal its yes approves (POST /api/grants/offer).
  async function askOffer(approvedId: string, lineId: string = approvedId) {
    try {
      const res = await fetch('/api/grants/offer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation_id: approvedId }),
      })
      if (!res.ok) return
      const json = (await res.json()) as { data?: GrantOffer }
      const answer = json.data
      if (answer?.ask) setOffer({ forId: lineId, grantId: answer.operation_id, question: answer.question, state: 'asking' })
    } catch {
      // No answer: the question is simply not asked this time. The approval
      // itself went through, and the rule is still offered next time.
    }
  }

  // Nej on a "bokföras av sig själv?" row: rejected with the reason that
  // keeps the question from coming again, and said on the line.
  async function declineQuestion(op: PendingOperation) {
    setSingleRejecting(true)
    rejectFailure.clear()
    try {
      const res = await fetch(`/api/pending-operations/${encodeURIComponent(op.id)}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rejection_category: 'other', rejection_reason: NEVER_ASK_AGAIN }),
      })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        throw new Error(getErrorMessage(json, { statusCode: res.status }))
      }
      dropFromList(op.id)
      setLastDone({ id: op.id, what: '', words: 'never', link: null })
    } catch (err) {
      rejectFailure.fail(op.id, `${t('reject_failed')}: ${err instanceof Error ? getErrorMessage(err) : tCommon('unknown_error')}`)
    }
    setSingleRejecting(false)
    afterResolve()
  }

  // Ja approves the rule's proposal as any proposal is approved; Nej rejects
  // it with the reason that keeps the question from coming again.
  async function answerOffer(yes: boolean) {
    if (!offer || offer.state !== 'asking') return
    const asked = offer
    setOffer({ ...asked, state: 'saving' })
    try {
      const res = await fetch(`/api/pending-operations/${encodeURIComponent(asked.grantId)}/${yes ? 'commit' : 'reject'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(yes ? {} : { rejection_category: 'other', rejection_reason: NEVER_ASK_AGAIN }),
      })
      setOffer({ ...asked, state: res.ok ? (yes ? 'saved' : 'declined') : 'failed' })
    } catch {
      setOffer({ ...asked, state: 'failed' })
    }
    afterResolve()
  }

  const voucherConfirm = voucherConfirms[0] ?? null
  const closeVoucherConfirm = () => setVoucherConfirms((prev) => prev.slice(1))
  const unpaidPayConfirm = unpaidPayConfirms[0] ?? null
  const unpaidPayees = unpaidPayConfirm ? stagedSalaryPayees(unpaidPayConfirm.preview_data) : null
  // The next prompt starts unticked.
  const closeUnpaidPayConfirm = () => {
    setUnpaidPayChecked(false)
    setUnpaidPayConfirms((prev) => prev.slice(1))
  }
  const filingTermsPrompt = filingTerms[0] ?? null
  const closeFilingTerms = () => {
    setFilingTermsChecked(false)
    setFilingTerms((prev) => prev.slice(1))
  }
  const filingWarningsPrompt = filingWarnings[0] ?? null
  const closeFilingWarnings = () => {
    setFilingWarningsChecked(false)
    setFilingWarnings((prev) => prev.slice(1))
  }
  const duplicatePrompt = duplicatePrompts[0] ?? null
  const closeDuplicatePrompt = () => setDuplicatePrompts((prev) => prev.slice(1))
  const duplicatePromptTransactionId =
    typeof duplicatePrompt?.op.params?.transaction_id === 'string' ? duplicatePrompt.op.params.transaction_id : null

  // An approval the executor refused in a way that closed the proposal
  // (tracker #206): say so and let the row go, so a second Godkänn is not
  // offered on it (it answered "Redan hanterad"). Historik keeps the
  // proposal with the reason. Runs inside the approval queue, which
  // deselects the row, closes the confirm dialog and refetches once drained.
  // False: the approval did not go through (the caller's answer, sendApproval).
  function closeRefusedRow(op: PendingOperation, refusal: ApprovalRefusal): false {
    toast({ title: t('refusal_closed_title'), description: refusal.message, variant: 'destructive' })
    dropFromList(op.id)
    return false
  }

  // An approval refused for something the person fixes around the proposal
  // (fixable-refusals.ts): the proposal is still pending. A voucher's
  // booking-time warnings open for the person to confirm; anything else is
  // said on the row with the link to the fix. False when the refusal is not
  // one of those: the caller then reports it as a plain failure.
  function askToFixRefusal(op: PendingOperation, refusal: ApprovalRefusal): boolean {
    const fix = fixableRefusalFor(op.operation_type, refusal.code)
    if (!fix || !refusal.code) return false
    const warnings = refusal.details.warnings
    if (refusal.code === 'VOUCHER_NEEDS_CONFIRMATION' && Array.isArray(warnings) && warnings.length > 0) {
      const prompt = { op, warnings: warnings as VoucherWarning[] }
      setVoucherConfirms((prev) => [...prev.filter((waiting) => waiting.op.id !== op.id), prompt])
      return true
    }
    if (refusal.code === 'SALARY_RUN_BANK_PAYMENT_CONFIRMATION_REQUIRED') {
      setUnpaidPayConfirms((prev) => [...prev.filter((waiting) => waiting.id !== op.id), op])
      return true
    }
    const { avtalstext, avtalstext_andrad: avtalChanged, utfall } = refusal.details
    if (refusal.code === 'BOLAGSVERKET_AVTAL_REQUIRED' && typeof avtalstext === 'string' && typeof avtalChanged === 'string') {
      const prompt = { op, text: avtalstext, changed: avtalChanged }
      setFilingTerms((prev) => [...prev.filter((waiting) => waiting.op.id !== op.id), prompt])
      return true
    }
    if (refusal.code === KONTROLL_WARNINGS_CONFIRMED && Array.isArray(utfall)) {
      const prompt = { op, utfall: utfall as Array<{ kod: string; text: string; typ: string }> }
      setFilingWarnings((prev) => [...prev.filter((waiting) => waiting.op.id !== op.id), prompt])
      return true
    }
    const copy = FIXABLE_REFUSAL_COPY[refusal.code]
    if (!copy) return false
    setFixNotes((prev) => ({ ...prev, [op.id]: refusal.code as string }))
    noteFailure(op, { kind: 'refused', message: copy.noteInToast ? t(copy.note) : refusal.message, fixCode: refusal.code })
    toast({
      title: t('refusal_fix_title'),
      description: copy.noteInToast ? t(copy.note) : refusal.message,
      ...(fix.fixHref
        ? {
            action: (
              <ToastAction altText={t(copy.link)} onClick={() => router.push(fix.fixHref as string)}>
                {t(copy.link)}
              </ToastAction>
            ),
          }
        : {}),
    })
    return true
  }

  function openRejectDialog(target: PendingOperation, preset: PendingOperationRejectionCategory | null = null) {
    setRejectPreset(preset)
    setRejectTarget(target)
  }

  /**
   * Rejecting one proposal starts in the drawer: Avvisa opens the reasons in
   * its footer. A daily batch keeps its own dialog, so its rejection does too.
   */
  function openReasons(op: PendingOperation) {
    if (pendingDailyBatchTypeOf(op)) {
      openRejectDialog(op)
      return
    }
    setDetailOpId(op.id)
    setDrawerReject({ opId: op.id, preset: null })
  }

  async function handleReject(feedback: RejectFeedback) {
    if (!rejectTarget) return
    await rejectWith(rejectTarget, feedback)
  }

  // One proposal's rejection; a selection's is the bulk approval's (bulk.rejectSelected).
  async function rejectWith(target: PendingOperation, feedback: RejectFeedback) {
    setSingleRejecting(true)
    rejectFailure.clear()
    try {
      const res = await fetch(`/api/pending-operations/${target.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(feedback),
      })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        throw new Error(getErrorMessage(json, { statusCode: res.status }))
      }
      recordWalkDecision(target, false)
      toast({ title: 'Avvisad', description: proposalTitle(target) })

      afterRejected()
    } catch (err) {
      rejectFailure.fail(
        target.id,
        `${t('reject_failed')}: ${err instanceof Error ? getErrorMessage(err) : tCommon('unknown_error')}`,
      )
    }
    setSingleRejecting(false)
  }
  // After a rejection, one proposal's or a selection's: the reasons close and the list is read again.
  function afterRejected() {
    setRejectTarget(null)
    setDrawerReject(null)
    afterResolve()
  }

  // Proposals staged since this view's list landed: held behind the "N nya"
  // line while the person still has others in view (with none left, they
  // simply show).
  // The rule's proposal the line asks about is the line's, not a row of the list.
  const askedOnLine = offer && offer.state !== 'failed' ? offer.grantId : null
  const leavingIds: ReadonlySet<string> = askedOnLine ? new Set([...approvingIds, askedOnLine]) : approvingIds
  const heldIds = heldArrivals(operations, activeTab === 'pending' && seenOps?.viewKey === viewKey ? seenOps.ids : null, leavingIds)
  const showArrived = () => setSeenOps((was) => (was ? { viewKey: was.viewKey, ids: new Set([...was.ids, ...heldIds]) } : was))

  // Staged by an agent, a schedule or the system, not by a person in the app.
  const isFromAgent = (op: PendingOperation) =>
    op.actor_type === 'api_key' ||
    op.actor_type === 'mcp_oauth' ||
    op.actor_type === 'service_account' ||
    op.actor_type === 'cron' ||
    op.actor_type === 'agent_chat' ||
    op.actor_type === 'system'
  // The source picker only where it would change the list: on Väntar, while
  // every proposal came from an agent and each can be undone, Från agent and
  // Kan inte ångras show what Alla shows, and on a phone it took a line of its own.
  const sourceFilterMatters =
    activeTab !== 'pending' ||
    sourceFilter !== 'all' ||
    operations.some((op) => !isFromAgent(op) || cannotBeUndone(op.operation_type, op.risk_level))

  const matchingOperations = operations.filter((op) => {
    // Approved on the click: gone until the server says otherwise.
    if (approvingIds.has(op.id)) return false
    // The rule's proposal the line under "Bokfört" asks about.
    if (op.id === askedOnLine) return false
    // Staged while the person looks: behind the "N nya" line.
    if (heldIds.has(op.id)) return false
    if (conversationFilter && op.agent_metadata?.conversation_id !== conversationFilter) {
      return false
    }
    switch (sourceFilter) {
      case 'agent':
        return isFromAgent(op)
      case 'final':
        return cannotBeUndone(op.operation_type, op.risk_level)
      case 'all':
      default:
        return true
    }
  })

  // Väntar reads per run: the proposals one source staged on one day sit
  // together under a band with their count. Runs keep the order their first
  // proposal has in the chosen sort; within a run the sort order stands.
  // Everything below (selection ranges, the bulk order) follows this order.
  // Who staged a proposal, when it was not the person: the attribution line,
  // else the actor's own label (originOf), else its bare type (stagerOf).
  const originOf = (op: PendingOperation) =>
    op.actor_type && op.actor_type !== 'user' ? (originLabel(op, t, attribute) ?? op.actor_label ?? null) : null
  const stagerOf = (op: PendingOperation) => originOf(op) ?? (op.actor_type && op.actor_type !== 'user' ? op.actor_type : null)
  const runKeyOf = (op: PendingOperation) => `${stagerOf(op) ?? ''}|${stagedDay(op)}`
  /** A run's band: who staged it and which day. */
  const runLabel = (first: PendingOperation) =>
    `${originOf(first) ?? t('run_manual')}${stagedDay(first) ? `, ${formatDate(stagedDay(first))}` : ''}`
  /** Who a run's band names, once and short: the agent and the person it worked for, without "Föreslaget av". */
  const runWho = (first: PendingOperation) => {
    switch (first.actor_type) {
      case 'agent_chat':
      case 'mcp_oauth':
      case 'api_key':
      case 'service_account':
        return attribute({ actorType: first.actor_type, actorLabel: first.actor_label, userId: first.user_id })
      default:
        return originOf(first) ?? t('run_manual')
    }
  }
  const runs: Array<{ key: string; ops: PendingOperation[] }> = []
  if (activeTab === 'pending') {
    const byKey = new Map<string, PendingOperation[]>()
    for (const op of matchingOperations) {
      const key = runKeyOf(op)
      const run = byKey.get(key)
      if (run) run.push(op)
      else {
        const ops = [op]
        byKey.set(key, ops)
        runs.push({ key, ops })
      }
    }
  }
  const filteredOperations = activeTab === 'pending' ? runs.flatMap((run) => run.ops) : matchingOperations
  const runStarts = new Map(runs.map((run) => [run.ops[0].id, run]))

  const showBulkControls = activeTab === 'pending'
  // Approving several at once (use-bulk-approval.tsx, shared with the
  // Inkorg's Godkänn): the selection of the proposals that may go together,
  // the approve-all press and its spot check, the second press, the run to
  // the end and its outcome, and the rejection of a selection.
  const bulk = useBulkApproval({
    ops: filteredOperations,
    allOps: operations,
    active: activeTab === 'pending',
    spotCheck,
    setSpotCheck,
    onSettled: afterResolve,
    onUndone: (failures) => setApprovalResults((prev) => recordFailures(prev, failures)),
    // Approved together: each leaves the list on the run's answer, as one approved on its row does.
    onCommitted: (ids) => ids.forEach(dropFromList),
    onRejected: afterRejected,
    rejectFailure,
  })
  const selection = bulk.selection
  const selectedIds = selection.selectedIds
  const bulkEligible = bulk.eligible
  const excludedFromBulk = bulk.excluded
  const spotCheckOpen = bulk.spotCheckOpen
  // A rejection is running: one proposal's or a selection's.
  const isRejecting = singleRejecting || bulk.rejecting

  // The instructions the agent retrieved, by the names the Instruktioner page uses: never raw slugs or uuids.
  const retrievedNames = (slugs: readonly string[]) => [...new Set(describeRetrievedSkills(slugs).map((item) => {
    if (item.kind === 'workflow') return tSkills(`skills.${item.id}.name`)
    if (item.kind === 'own') return tSkills('retrieved_own')
    const key = item.kind === 'knowledge' ? `knowledge_names.${item.id.split('/')[1]}` : item.kind === 'analysis' ? `analyses.${item.slug}.name` : null
    return key && tSkills.has(key) ? tSkills(key) : item.kind === 'knowledge' ? item.id.split('/')[1] : item.slug
  }))].join(', ')

  // Source/kicker line for a row and the detail panel: the proposal's own
  // number (which one it is), operation type, origin (when an agent staged
  // it) and relative age.
  // Which proposal, who proposed it and when. Its kind is in the plain line
  // under its head ("Programvara · 12 mars"), not in a bookkeeper's word here.
  const sourceLine = (op: PendingOperation) =>
    [
      proposalNumberLabel(op, t),
      stagerOf(op),
      op.agent_metadata?.skills_loaded?.length ? t('skills_retrieved', { skills: retrievedNames(op.agent_metadata.skills_loaded) }) : null,
      formatRelativeTime(op.created_at, t),
    ]
      .filter(Boolean)
      .join(' · ')

  const detailOp = detailOpId
    ? filteredOperations.find((op) => op.id === detailOpId) ?? null
    : null
  const detailPeriod = detailOp ? periodStatusOf(detailOp) : null
  const detailPeriodLocked = detailPeriod != null && detailPeriod.status !== 'open'
  const detailConversationId = detailOp?.agent_metadata?.conversation_id ?? null
  // The open daily batch's own review dialog (the same props for each).
  const BatchReviewDialog = batchReview ? DAILY_BATCH_DIALOG[batchReview.type] : null

  // What the review template needs of a proposal, in this page's words: who
  // staged it, the instructions the agent retrieved, and what its primary
  // does. The approval is the drawer's own: a daily batch opens its review
  // dialog, one that cannot be taken back asks for a second press, the rest
  // are approved on the click.
  const retrievedOf = (op: PendingOperation) =>
    op.agent_metadata?.skills_loaded?.length ? retrievedNames(op.agent_metadata.skills_loaded) : null
  const consequenceOf = (op: PendingOperation | null) =>
    op && op.status === 'pending' ? singleActionWarning(op.operation_type, op.params, t, op.preview_data) : ''
  // The proposals that wait and are on screen (one on its way to the server
  // is not among them), and the ones whose last approval did not go through.
  const waitingIds = new Set(filteredOperations.filter((op) => op.status === 'pending').map((op) => op.id))
  const refusedIds = failedIds(approvalResults, waitingIds)

  // The same seller several times is one row with one Godkänn
  // (seller-groups.ts): proposals of one kind for the same who in one run,
  // each of which the row's own Godkänn approves as it is. One that is
  // approved in its review, carries a warning, a refusal, a lock or a missing
  // field, or cannot be undone stands alone.
  const groupableOnRow = (op: PendingOperation): boolean => {
    if (op.status !== 'pending' || pendingDailyBatchTypeOf(op) || dailyBatchTypeOf(op.operation_type)) return false
    if (approvesInReview(op) || rowConsentSentence(op, t) || cannotBeUndone(op.operation_type, op.risk_level)) return false
    if (missingFields(op).length > 0 || complianceWarningOf(op) || refusedIds.has(op.id) || fixNotes[op.id]) return false
    const period = periodStatusOf(op)
    return !(period && period.status !== 'open')
  }
  const groupOf: Map<string, SellerGroup<PendingOperation>> =
    activeTab === 'pending'
      ? sellerGroups(runs, (op) => {
          const plain = plainOf(op)
          return plain.named ? plain.head : null
        }, groupableOnRow, (op) => ONE_ROW_PER_KIND.has(op.operation_type))
      : new Map()
  // Where a group's "Godkänn alla 5" stands among plain "Godkänn" rows, every
  // row's buttons take the same width from the list's own room, so the
  // amounts beside them stand in one column.
  const actionsClass = cn('flex shrink-0 items-center gap-2', groupOf.size > 0 && '@[34rem]:min-w-[12.25rem] @[34rem]:justify-end')
  /** A group's sum in kronor, where every member names one in kronor. */
  const groupSum = (ops: readonly PendingOperation[]): number | null => {
    const paid = ops.map((op) => plainFactsOf(op, proposalTitle(op)).paid)
    return paid.every((money) => money && isLedgerCurrency(money.currency)) ? paid.reduce((sum, money) => sum + (money?.value ?? 0), 0) : null
  }
  /** What a group's count counts: trips where every one is a trip ("14 resor"), else what its kind books. */
  const groupCountKind = (ops: readonly PendingOperation[]): string => {
    const trips = ops.every((op) => {
      const what = plainFactsOf(op, proposalTitle(op)).what
      return what.kind === 'category' && what.category === 'expense_travel'
    })
    return trips ? 'expense_travel' : ops[0].operation_type
  }
  /** Who a group of new customers or suppliers adds: "Provkund Ett AB, Provkund Två AB, Provkund Tre AB och 2 till". */
  const groupNames = (ops: readonly PendingOperation[]): string => {
    const names = [...new Set(ops.map((op) => plainOf(op).head))]
    const shown = names.slice(0, 3).join(', ')
    return names.length > 3 ? t('group_names_more', { names: shown, count: names.length - 3 }) : shown
  }
  /** A group's name: the seller ("Uber"), or for new customers how many ("5 nya kunder"). */
  const groupName = (group: SellerGroup<PendingOperation>): string =>
    group.byKind ? t('group_new_records', { kind: group.ops[0].operation_type, count: group.ops.length }) : plainOf(group.ops[0]).head
  /** What a group is, in plain words: "2 betalningar · Utrustning, Kontor · 21–22 december", or who it adds. */
  const groupLine = (ops: readonly PendingOperation[], byKind = false): string => {
    if (byKind) return groupNames(ops)
    const plains = ops.map((op) => plainOf(op))
    const whats = [...new Set(plains.map((plain) => plain.what).filter((what): what is string => !!what))]
    const days = ops.map((op) => plainFactsOf(op, proposalTitle(op)).date).filter((date): date is string => !!date)
    return [t('group_count', { count: ops.length, kind: groupCountKind(ops) }), whats.join(', '), spokenDateRange(days, locale)].filter(Boolean).join(' · ')
  }
  const toggleGroup = (key: string) =>
    setOpenGroups((was) => {
      const next = new Set(was)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  // Godkänn on a group: each of its proposals, one after the other as the
  // row's own Godkänn does, then one line for all of them.
  async function approveGroup(group: SellerGroup<PendingOperation>) {
    for (const op of group.ops) groupApprovingRef.current.add(op.id)
    const results = await Promise.all(group.ops.map((op) => queueApproval(op)))
    for (const op of group.ops) groupApprovingRef.current.delete(op.id)
    const approved = group.ops.filter((_, index) => results[index])
    if (approved.length === 0) return
    if (approved.length > 1 && group.byKind) {
      // "Kunderna är tillagda: Provkund Ett AB, Provkund Två AB och 3 till."
      const suppliers = approvalDone(approved[0].operation_type, null).words === 'supplier'
      setLastDone({
        id: group.key,
        what: groupNames(approved),
        words: suppliers ? 'suppliers' : 'customers',
        link: suppliers ? { label: 'suppliers', href: '/suppliers' } : { label: 'customers', href: '/customers' },
        receiptsLeft: 0,
      })
      return
    }
    if (approved.length > 1) {
      const sum = groupSum(approved)
      const what = [plainOf(approved[0]).head, t('group_count', { count: approved.length, kind: groupCountKind(approved) }), sum !== null ? formatKronor(sum) : null]
        .filter(Boolean)
        .join(', ')
      setLastDone({
        id: group.key,
        what,
        words: approvalDone(approved[0].operation_type, null).words,
        link: null,
        receiptsLeft: approved.filter(receiptStillMissing).length,
      })
    }
    // Two alike in one press are the same booking approved twice: ask once, on the line that says it.
    const last = approved[approved.length - 1]
    if (last.operation_type === 'categorize_transaction') await askOffer(last.id, approved.length > 1 ? group.key : last.id)
  }
  // Avvisa on a group: one reason for all of them.
  async function rejectGroupWith(ops: readonly PendingOperation[], feedback: RejectFeedback) {
    setSingleRejecting(true)
    rejectFailure.clear()
    let rejected = 0
    for (const op of ops) {
      try {
        const res = await fetch(`/api/pending-operations/${op.id}/reject`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(feedback),
        })
        if (!res.ok) {
          const json = await res.json().catch(() => ({}))
          throw new Error(getErrorMessage(json, { statusCode: res.status }))
        }
        rejected += 1
        recordWalkDecision(op, false)
      } catch (err) {
        rejectFailure.fail(op.id, `${t('reject_failed')}: ${err instanceof Error ? getErrorMessage(err) : tCommon('unknown_error')}`)
        break
      }
    }
    setSingleRejecting(false)
    if (rejected > 0) toast({ title: t('group_rejected', { count: rejected }), description: plainOf(ops[0]).head })
    if (rejected === ops.length) setRejectGroup(null)
    afterResolve()
  }
  // A refusal is the server's sentence after "Nekades"; a request that got
  // no answer was not refused, and says only that it did not get there.
  const failureText = (failure: ApprovalFailure) => failureSentence(failure, t)
  const queueMarks = new Map(
    [...refusedIds].map((id) => [id, t(approvalResults[id].kind === 'network' ? 'refused_marker_network' : 'refused_marker')]),
  )
  /** A failed approval as the bar and the drawer footer state it: the sentence, and where to fix it when the refusal names a place. */
  const failureNoteOf = (op: PendingOperation | null) => {
    const failure = failureOf(approvalResults, op?.id, waitingIds)
    if (!op || !failure) return null
    const fixHref = failure.fixCode ? fixableRefusalFor(op.operation_type, failure.fixCode)?.fixHref : undefined
    const copy = failure.fixCode ? FIXABLE_REFUSAL_COPY[failure.fixCode] : undefined
    return {
      message: failureText(failure),
      action:
        fixHref && copy ? (
          <Link href={fixHref} className="underline underline-offset-[3px]">
            {t(copy.link)}
          </Link>
        ) : undefined,
    }
  }
  const reviewPrimaryOf = (op: PendingOperation): ReviewPrimary => {
    const batchType = dailyBatchTypeOf(op.operation_type)
    const period = periodStatusOf(op)
    const locked = period != null && period.status !== 'open'
    return {
      // After a request that got no answer, the same approval is a retry.
      label: batchType
        ? t(DAILY_BATCH_REVIEW_LABEL_KEY[batchType])
        : failureOf(approvalResults, op.id, waitingIds)?.kind === 'network'
          ? tCommon('retry')
          : t('approve'),
      disabled: locked,
      title: locked ? t('period_locked_short') : undefined,
      // A proposal that cannot be undone gets here on the second press of the
      // same button (useIrreversiblePrimary), not through a dialog.
      onClick: () => {
        if (batchType) {
          setDetailOpId(null)
          setBatchReview({ id: op.id, type: batchType })
        } else {
          void queueApproval(op)
        }
      },
    }
  }
  const detailGate = useReviewGate(detailOp, consequenceOf(detailOp))
  const detailFailure = failureNoteOf(detailOp)
  const detailPending = detailOp?.status === 'pending' ? detailOp : null
  const detailGated = useIrreversiblePrimary(detailPending, detailPending ? reviewPrimaryOf(detailPending) : null)
  const detailRejecting = detailPending != null && drawerReject?.opId === detailPending.id ? drawerReject : null

  // The walk (/pending/[id]): the queue is the list's own order, run by run.
  const reviewQueueKey = reviewMode ? filteredOperations.map((op) => op.id).join(',') : ''
  const reviewOp = reviewMode && reviewId ? filteredOperations.find((op) => op.id === reviewId) ?? null : null
  const reviewPosition = stepPosition(reviewQueueKey ? reviewQueueKey.split(',') : [], reviewOp?.id ?? null)
  const reviewPeriod = reviewOp ? periodStatusOf(reviewOp) : null
  const reviewGate = useReviewGate(reviewOp, consequenceOf(reviewOp))
  // A locked or closed period stops the approval: the bar says so in place of
  // the consequence sentence, which would promise a booking that cannot happen.
  const reviewLocked = reviewPeriod != null && reviewPeriod.status !== 'open'
  const detailLocked = detailPeriodLocked && detailOp?.status === 'pending'
  const reviewConversationId = reviewOp?.agent_metadata?.conversation_id ?? null
  // The run of approvals the counterparty on screen has, and its rule once
  // the run is long enough to name it: the matcher the booking flows use
  // (GET /api/settings/counterparty-templates?counterparty=) finds it.
  const reviewStreak = reviewOp ? walkStreak(walkDecisions, reviewOp) : null
  const ruleLookup = reviewStreak?.namesRule && !(reviewStreak.key in streakRules) ? reviewStreak : null
  const ruleLookupKey = ruleLookup?.key ?? null
  const ruleLookupName = ruleLookup?.name ?? null
  useEffect(() => {
    if (!ruleLookupKey || !ruleLookupName) return
    const controller = new AbortController()
    fetch(`/api/settings/counterparty-templates?counterparty=${encodeURIComponent(ruleLookupName)}`, { signal: controller.signal })
      .then(async (res) => {
        const ruleId = res.ok ? matchedRuleId(await res.json()) : null
        setStreakRules((prev) => ({ ...prev, [ruleLookupKey]: ruleId }))
      })
      .catch(() => {
        if (!controller.signal.aborted) setStreakRules((prev) => ({ ...prev, [ruleLookupKey]: null }))
      })
    return () => controller.abort()
  }, [ruleLookupKey, ruleLookupName])
  const reviewStreakRule = reviewStreak?.namesRule ? (streakRules[reviewStreak.key] ?? null) : null
  // The proposal on screen left the queue (approved, rejected, handled
  // elsewhere): on to the next one that is still waiting. A proposal linked
  // to but not loaded yet is looked for in the older pages first.
  useEffect(() => {
    if (!reviewMode || !reviewId || isLoading || loadError === 'initial') return
    const ids = reviewQueueKey ? reviewQueueKey.split(',') : []
    if (ids.includes(reviewId)) {
      reviewOrderRef.current = ids
      return
    }
    if (reviewOrderRef.current.includes(reviewId)) {
      setReviewId(stepAfterLeaving(reviewOrderRef.current, reviewId, new Set(ids)))
    } else if (hasMore) {
      if (!isLoadingMore) {
        setIsLoadingMore(true)
        setListWindow((current) => ({ viewKey, size: (current.viewKey === viewKey ? current.size : LIST_PAGE_SIZE) + LIST_PAGE_SIZE }))
      }
    } else if (approvingIds.size === 0) {
      setReviewGone(true)
    }
  }, [reviewMode, reviewId, reviewQueueKey, isLoading, loadError, hasMore, isLoadingMore, viewKey, approvingIds])

  // Proposals still waiting: the server's count less the approvals on their way.
  const waitingCount = Math.max(0, (pendingCount ?? 0) - approvingIds.size)
  const sourceFilters: Record<SourceFilter, string> = { all: t('tab_all'), agent: t('tab_agent'), final: t('tab_final') }

  return (
    <AccountNamesContext.Provider value={accountNames}>
    <div className="space-y-8">
      {reviewMode ? (
        <>
          <PageHeader title={t('review_title')} parent={{ label: t('title_rutin'), href: '/pending' }} />
          {isLoading || (reviewId && !reviewOp && !reviewGone && loadError !== 'initial') ? (
            <ReviewWalkLoading />
          ) : loadError === 'initial' ? (
            <LoadError title={t('load_failed_title')} onRetry={() => void fetchOperations()} />
          ) : (
            <ReviewWalk
              groups={runs.map((run) => ({ key: run.key, label: runLabel(run.ops[0]), ops: run.ops }))}
              op={reviewOp}
              // "N av M" counts every proposal that waits, not only the page
              // of the queue that is loaded (the place is the same in both).
              position={
                sourceFilter === 'all' && !conversationFilter
                  ? { ...reviewPosition, count: Math.max(reviewPosition.count, waitingCount) }
                  : reviewPosition
              }
              kicker={reviewOp ? sourceLine(reviewOp) : ''}
              origin={reviewOp ? originOf(reviewOp) : null}
              retrieved={reviewOp ? retrievedOf(reviewOp) : null}
              banner={
                reviewPeriod && reviewPeriod.status !== 'open' ? <PeriodLockBanner period={reviewPeriod} /> : undefined
              }
              historyTrailing={
                reviewConversationId ? (
                  <Link href={`/pending?conversation=${reviewConversationId}`} className={QUIET_LINK_CLASS}>
                    {t('show_conversation')}
                  </Link>
                ) : undefined
              }
              note={reviewLocked ? t('period_locked_short') : reviewGate.note}
              failure={reviewLocked || reviewGate.blocked ? null : failureNoteOf(reviewOp)}
              queueMarks={queueMarks}
              blocked={reviewGate.blocked || reviewLocked}
              primary={reviewOp ? reviewPrimaryOf(reviewOp) : null}
              onReject={(feedback) => {
                if (reviewOp) void rejectWith(reviewOp, feedback)
              }}
              rejectDisabled={isRejecting}
              onStep={setReviewId}
              remaining={filteredOperations.length}
              gone={reviewGone}
              streak={
                reviewStreak
                  ? {
                      name: reviewStreak.name,
                      count: reviewStreak.count,
                      ruleHref: reviewStreakRule ? `/rules/${reviewStreakRule}` : null,
                    }
                  : null
              }
            />
          )}
        </>
      ) : (
        <>
      {/* The top bar: Rutin and its one primary. From the list it leads to the
          spot check (when there are more proposals than the sample holds);
          in the spot check it approves all, once the person has looked. */}
      {spotCheckOpen ? (
        <PageHeader
          title={t('spot_title')}
          parent={{ label: t('title_rutin'), href: '/pending' }}
          action={
            <BulkApproveAllButton
              bulk={bulk}
              idle={t('approve_all_count', { count: bulkEligible.length })}
              onPress={() => bulk.press('top')}
              canWrite={canWrite}
              rejecting={isRejecting}
              title={lockedTitle}
            />
          }
        />
      ) : (
        <PageHeader
          title={t('title_rutin')}
          action={
            activeTab === 'pending' && filteredOperations.length > 0 ? (
              <span className="flex items-center gap-2">
                {/* The walk through the queue, one proposal on the review template at a time.
                    On a phone the bar keeps one button, so the title has its line:
                    the walk is a link under the headline there. */}
                <Button size="toolbar" variant="outline" className="max-sm:hidden" asChild>
                  <Link href={proposalReviewHref(filteredOperations[0].id)}>{t('review_one_by_one')}</Link>
                </Button>
                {bulkEligible.length > 0 && (
                  <BulkApproveAllButton
                    bulk={bulk}
                    idle={t('approve_proposals', { count: bulkEligible.length })}
                    onPress={bulk.pressFromList}
                    canWrite={canWrite}
                    rejecting={isRejecting}
                    title={lockedTitle}
                  />
                )}
              </span>
            ) : activeTab === 'pending' && isLoading && (pendingCount === null || waitingCount > 0) ? (
              // Where the two buttons will stand while the queue is read, so the bar does not fill in after it.
              <span className="flex items-center gap-2" aria-hidden="true">
                <Skeleton className="animate-late h-8 w-[8.5rem] rounded-md max-sm:hidden" />
                <Skeleton className="animate-late h-8 w-[8.5rem] rounded-md" />
              </span>
            ) : undefined
          }
        />
      )}

      {/* What the top bar's approve-all does, under it while it is armed. */}
      <BulkApproveAllPanel bulk={bulk} />

      {spotCheckOpen && (
        <SpotCheckSample
          bulk={bulk}
          titleOf={(op) => {
            const runType = pendingDailyBatchTypeOf(op)
            return runType ? dailyBatchRow(runType, op).title : proposalTitle(op)
          }}
          metaOf={sourceLine}
          actionsOf={(op) => (
            <>
              {/* The full-page review; a daily batch keeps its own dialog. */}
              {pendingDailyBatchTypeOf(op) ? (
                <Button variant="ghost" onClick={() => openReview(op)}>
                  {tCommon('open')}
                </Button>
              ) : (
                <Button variant="ghost" asChild>
                  <Link href={proposalReviewHref(op.id)}>{tCommon('open')}</Link>
                </Button>
              )}
              <Button variant="ghost" disabled={!canWrite || isRejecting} title={lockedTitle} onClick={() => openReasons(op)}>
                {t('reject')}
              </Button>
            </>
          )}
          onBack={() => setSpotCheck(false)}
        />
      )}

      {/* The headline's line while the queue is read, so the toolbar and the
          list stand where they will stay. */}
      {!spotCheckOpen && activeTab === 'pending' && isLoading && (pendingCount === null || waitingCount > 0) && (
        <div className="flex h-7 items-center" aria-hidden="true">
          <Skeleton className="animate-late h-5 w-64 max-w-full" />
        </div>
      )}

      {/* On Historik too: it is still true there, and the tabs stay where they were pressed. */}
      {!spotCheckOpen && (activeTab !== 'pending' || (!isLoading && loadError !== 'initial')) && waitingCount > 0 && (
        <div>
          <h2 className="text-xl text-strong">{t(canWrite ? 'rutin_headline' : 'rutin_headline_plain', { count: waitingCount })}</h2>
          {/* On a phone the walk through the queue lives here, out of the top bar. */}
          {activeTab === 'pending' && filteredOperations.length > 0 && (
            <Link href={proposalReviewHref(filteredOperations[0].id)} className={cn(QUIET_LINK_CLASS, 'mt-1 inline-flex min-h-10 items-center text-[13px] sm:hidden')}>
              {t('review_one_by_one')}
            </Link>
          )}
          {/* Why the top bar's number is lower than the headline's: some are decided one at a
              time, and some have just come and wait at the foot of the list (heldIds). */}
          {bulkEligible.length > 0 && (excludedFromBulk > 0 || heldIds.size > 0) && (
            <p className="mt-1 text-[13px] text-muted-foreground">
              {heldIds.size > 0
                ? t('rutin_bulk_split_held', { together: bulkEligible.length, apart: excludedFromBulk, held: heldIds.size })
                : t('rutin_bulk_split', { together: bulkEligible.length, apart: excludedFromBulk })}
            </p>
          )}
        </div>
      )}

      {!spotCheckOpen && conversationFilter && (
        <div className="flex items-center justify-between rounded-lg px-3 py-2 text-sm bg-control shadow-raised">
          <div className="flex items-center gap-2">
            <ChatBubbleLeftIcon className="h-4 w-4 text-muted-foreground" />
            <span>
              {t('conversation_filter_label')}{' '}
              <span className="font-mono">#{conversationFilter.slice(0, 8)}</span>
            </span>
          </div>
          <Button
            variant="ghost"
            onClick={() => {
              setConversationFilter(null)
              if (typeof window !== 'undefined') {
                const url = new URL(window.location.href)
                url.searchParams.delete('conversation')
                window.history.replaceState({}, '', url.toString())
              }
            }}
          >
            {t('conversation_filter_clear')}
          </Button>
        </div>
      )}

      {/* Toolbar (concept): status seg left, source picker (convention 8)
          far right. The count chip rides only on Väntar: it is the queue. */}
      <div className={cn('flex flex-wrap items-center gap-2', spotCheckOpen && 'hidden')}>
        <SegmentedControl
          value={activeTab}
          onChange={setActiveTab}
          options={[
            // The count stays whichever tab is open, as on every segmented
            // control: the headline stands on both tabs, so dropping it on
            // Väntar only made the number blink with the tab. Not known
            // until the server has counted: a 0 then would be a claim.
            { value: 'pending', label: t('tab_pending'), count: pendingCount === null ? undefined : waitingCount },
            { value: 'history', label: t('tab_history') },
          ]}
        />
        {activeTab === 'pending' && (
          <Button
            size="toolbar"
            variant="ghost"
            className="gap-1.5 text-muted-foreground"
            onClick={toggleSortOrder}
            aria-pressed={sortOrder === 'asc'}
            title={sortOrder === 'asc' ? t('sort_oldest_first') : t('sort_newest_first')}
          >
            <ArrowsUpDownIcon className="h-4 w-4" aria-hidden="true" />
            {sortOrder === 'asc' ? t('sort_oldest_first') : t('sort_newest_first')}
          </Button>
        )}
        {/* Quiet cue that a background reconcile is running (post-action or
            realtime): the list itself never swaps to a spinner for it. */}
        {(isRefreshing || approvingIds.size > 0) && !isLoading && (
          <SpinnerIcon
            className="h-3.5 w-3.5 animate-spin text-muted-foreground"
            aria-label={approvingIds.size > 0 ? t('approving_count', { count: approvingIds.size }) : t('refreshing')}
          />
        )}
        {sourceFilterMatters && (
          <div className="ml-auto">
            <ContextPicker
              value={sourceFilter}
              onChange={(id) => setSourceFilter(id as SourceFilter)}
              triggerLabel={sourceFilters[sourceFilter]}
              items={Object.entries(sourceFilters).map(([id, label]) => ({ id, label }))}
            />
          </div>
        )}
      </div>

      {/* Room at the foot for the floating bar after Godkänn, so the last row can stand above it; it adds below the rows only. */}
      <div className={cn(spotCheckOpen && 'hidden', lastDone && activeTab === 'pending' && 'pb-24')}>
        {/* Bulkbar (concept): hidden until at least one operation is selected
            via the hover checkboxes, then it pops in with the count, the batch
            actions, and the selection shortcuts as quiet links. */}
        <BulkApproveBar bulk={bulk} canWrite={canWrite} rejecting={isRejecting} title={lockedTitle} bar={showBulkControls} />

        {/* After Godkänn: what happened, and the way to it, until the next
            approval. In the floating bar over the panel's foot, never in the
            list's flow: a line that came in above the rows once the server
            answered pushed every row down, so the next row's Godkänn moved
            away from the pointer that had just pressed one (our own design:
            press on without moving the mouse). Not a toast over the next
            row's buttons either (crm#1618). It gives way to the selection's
            own bar while rows are ticked. */}
        {lastDone && activeTab === 'pending' && bulk.selection.selectedIds.size === 0 && (
          <FloatingBulkBar className="w-max max-w-[min(36rem,calc(100vw-2rem))] items-start overflow-visible whitespace-normal py-2 pl-4 pr-1.5">
          {/* A div, not a p: the icon draws a div of its own. */}
          <div role="status" className="min-w-0 flex-1 space-y-2 py-0.5 text-[13px] text-strong" data-ph-mask="">
            {/* The mark keeps to the first line; the words and the way to them wrap beside it. */}
            <div className="flex items-start gap-x-2">
              <CheckIcon className="mt-[3px] h-3.5 w-3.5 shrink-0 text-success" aria-hidden />
              {/* Words break between words: the line names a company ("Fastig-hetsservice" read badly). */}
              <span className={cn('min-w-0 flex-1', WRAP_WORDS_CLASS)}>
                {t(`done.${lastDone.words}`, { what: lastDone.what })}
                {lastDone.link && (
                  <>
                    {' '}
                    <Link href={lastDone.link.href} className={cn(QUIET_LINK_CLASS, 'whitespace-nowrap')}>
                      {t(`done_show.${lastDone.link.label}`)}
                    </Link>
                  </>
                )}
              </span>
            </div>
            {/* What comes next for a booking without its receipt: where it goes. */}
            {(lastDone.receiptsLeft ?? 0) > 0 && (
              <p className={cn('pl-[1.375rem] text-muted-foreground', WRAP_WHOLE_CLASS)}>
                {t.rich('done_receipts_left', {
                  count: lastDone.receiptsLeft ?? 0,
                  link: (chunks) => (
                    <Link href={RECEIPTS_HREF} className="underline underline-offset-[3px] hover:text-foreground">
                      {chunks}
                    </Link>
                  ),
                })}
              </p>
            )}
            {/* The second time the same booking was approved: once, should it book by itself from now on? */}
            {offer && offer.forId === lastDone.id && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pl-[1.375rem]">
                {offer.state === 'saved' ? (
                  <>
                    <span className={cn('min-w-0', WRAP_WHOLE_CLASS)}>{t('offer_saved')}</span>
                    <Link href="/rules" className={QUIET_LINK_CLASS}>
                      {t('offer_saved_link')}
                    </Link>
                  </>
                ) : offer.state === 'declined' ? (
                  <span className="text-muted-foreground">{t('offer_declined')}</span>
                ) : offer.state === 'failed' ? (
                  <>
                    <span className="text-attn">{t('offer_failed')}</span>
                    <Link href={proposalReviewHref(offer.grantId)} className={QUIET_LINK_CLASS}>
                      {t('offer_open')}
                    </Link>
                  </>
                ) : (
                  <>
                    <span className={cn('min-w-0', WRAP_WHOLE_CLASS)}>{offer.question}</span>
                    <span className="flex items-center gap-2">
                      <Button disabled={!canWrite || offer.state === 'saving'} loading={offer.state === 'saving'} onClick={() => void answerOffer(true)}>
                        {t('offer_yes')}
                      </Button>
                      <Button variant="outline" disabled={!canWrite || offer.state === 'saving'} onClick={() => void answerOffer(false)}>
                        {t('offer_no')}
                      </Button>
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setLastDone(null)}
            aria-label={tCommon('close')}
            className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-secondary/60 hover:text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 pointer-coarse:size-10"
          >
            <XMarkIcon className="h-3.5 w-3.5" aria-hidden />
          </button>
          </FloatingBulkBar>
        )}

        {loadError === 'refresh' && !isLoading && (
          <AttnLine className="mb-3" action={{ label: tCommon('retry'), onClick: () => void fetchOperations() }}>
            {tCommon('refresh_failed')}
          </AttnLine>
        )}

        {isLoading ? (
          <LateReveal>
            {/* The waiting rows in a proposal row's own shape; Historik's are its own. */}
            {activeTab === 'pending' ? <ProposalRowsLoading /> : <DataListLoading />}
          </LateReveal>
        ) : loadError === 'initial' ? (
          <LoadError title={t('load_failed_title')} onRetry={() => void fetchOperations()} />
        ) : filteredOperations.length === 0 ? (
          activeTab === 'pending' ? (
            /* The queue is the good news; what else waits is on Hem. */
            <EmptyState
              tone="done"
              icon={CheckIcon}
              title={t('empty_pending_title')}
              description={t('empty_pending_description')}
              actionLabel={tHem('back_home')}
              actionHref={HEM_HREF}
            />
          ) : (
            <DataListEmpty
              icon={<ClipboardDocumentCheckIcon className="h-5 w-5" />}
              title={t('empty_history_title')}
              description={t('empty_finished_description')}
            />
          )
        ) : (
          <div ref={listRef} className="stagger-enter @container">
            {/* A group's members stand together under its row (inGroupOrder). */}
            {inGroupOrder(filteredOperations, groupOf).map((op) => {
              const period = periodStatusOf(op)
              const periodLocked = period != null && period.status !== 'open'
              // The same stop as the review's Godkänn: a required field is missing.
              const rowMissing = missingFields(op).map((label) => factLabelText(label, t))
              const canBulkSelect = showBulkControls && isBulkSelectable(op)
              const isSelected = selectedIds.has(op.id)
              const batchType = dailyBatchTypeOf(op.operation_type)
              // A daily batch (the collections run, the reminders) is the
              // company's own morning run, not an agent proposal: no agent
              // mark, no risk chip, its own words
              // (lib/pending-operations/daily-batches).
              const runType = pendingDailyBatchTypeOf(op)
              const isRun = runType !== null
              const runRow = runType ? dailyBatchRow(runType, op) : null
              // A proposal approved in its review, and a registration of an
              // already-booked invoice (it cannot be undone): the consent
              // sentence its review shows beside the approval.
              const rowConsent = rowConsentSentence(op, t)
              // A missing receipt the row got since (receiptGivenHere) is no longer said.
              const staged = complianceWarningOf(op)
              const complianceWarning = staged?.kind === 'missing_underlag' && receiptGivenHere(op) ? null : staged

              if (op.status !== 'pending') {
                // Historik row (concept k-row): status chip + text + sub line.
                // Who, then what, the day and how much, in the same plain words as
                // Väntar. Its number, who proposed it and when it was decided are in
                // the review it opens.
                const done = plainOf(op)
                const sub = [done.line, done.amount].filter(Boolean).join(' · ')
                return (
                  <div
                    key={op.id}
                    role="button"
                    tabIndex={0}
                    aria-label={done.head}
                    onClick={() => setDetailOpId(op.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setDetailOpId(op.id)
                      }
                    }}
                    className={cn(
                      'group flex cursor-pointer items-start gap-3 border-b-hairline px-1 py-3 transition-colors duration-150',
                      detailOpId === op.id ? 'bg-secondary/25' : 'hover:bg-secondary/35',
                    )}
                  >
                    {/* Chips mark exceptions: an approved operation is the
                        normal outcome and reads as muted text. One column of
                        the same width for all of them, so every name starts in
                        the same place. */}
                    <span className="flex w-[5.5rem] shrink-0 items-start">
                    {op.status === 'committed' && signingUrlOf(op.result_data) ? (
                      // Approved but locked at Skatteverket until signed (crm#1478).
                      <Badge variant="warning" className="mt-0.5 shrink-0 font-normal">{tSigning('sent_badge')}</Badge>
                    ) : op.status === 'committed' && !isAutoExpired(op) ? (
                      // Booked by the company's own rule is not approved by anyone: said apart.
                      <span className="mt-0.5 shrink-0 text-xs text-muted-foreground">{t(bookedByRule(op) ? 'badge_by_rule' : 'badge_approved')}</span>
                    ) : isHandledElsewhere(op) ? (
                      // Closed by the system, nobody's verdict: muted text like the normal outcome.
                      <span className="mt-0.5 shrink-0 text-xs text-muted-foreground">
                        {t(HANDLED_ELSEWHERE_TEXT[handledElsewhereReason(op) ?? HANDLED_ELSEWHERE_REASON].badge)}
                      </span>
                    ) : (
                      <Badge
                        variant={
                          isAutoExpired(op)
                            ? 'secondary'
                            : op.status === 'failed_partial' || op.status === 'unknown'
                              ? 'warning'
                              : 'destructive'
                        }
                        className="mt-0.5 shrink-0 font-normal"
                      >
                        {isAutoExpired(op)
                          ? t('badge_auto_expired')
                          : op.status === 'failed_partial'
                            ? t('badge_failed_partial')
                            : op.status === 'unknown'
                              ? t('badge_unknown')
                              : op.rejection_category === 'failed'
                                ? t('badge_closed_by_refusal')
                                : t('badge_rejected')}
                      </Badge>
                    )}
                    </span>
                    <div className="min-w-0 flex-1">
                      {/* break-words: titles carry file names with no space to
                          wrap at, which ran out of the row (crm#1003). */}
                      <div className="break-words text-[13px] leading-snug">{done.head}</div>
                      {/* Why it was rejected is in the review it opens. */}
                      {sub && <div className="mt-0.5 break-words text-xs text-muted-foreground">{sub}</div>}
                      {op.status === 'failed_partial' && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {failedPartialText(op, t)}
                          {failedPartialPostedIds(op) && (
                            <span className="font-mono"> ({failedPartialPostedIds(op)})</span>
                          )}
                        </p>
                      )}
                      {op.status === 'unknown' && (
                        <p className="mt-1 text-xs text-muted-foreground">{unknownText(op, t)}</p>
                      )}
                      {/* Closed by a refused approval, nobody's verdict: why,
                          in words for a person. data-ph-mask: may name a
                          counterparty or an invoice. */}
                      {closedByRefusalReason(op) && (
                        <p className="mt-1 break-words text-xs text-muted-foreground" data-ph-mask="">
                          {t('closed_by_refusal_detail', { reason: closedByRefusalReason(op) ?? '' })}
                        </p>
                      )}
                    </div>
                    <ChevronRightIcon
                      className={cn(
                        'mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-opacity',
                        detailOpId === op.id ? 'opacity-100' : HOVER_REVEAL_CLASS,
                      )}
                    />
                  </div>
                )
              }

              // One line per operation (convention 4): who staged it, the
              // title, its age, a risk chip only when it deviates, and the
              // two decisions as hover-revealed icon buttons; under the title,
              // the agent's reason as one muted line when it gave one. The
              // kicker (type, origin, retrieved instructions) and the consent
              // sentence live in the slide-over the row opens.
              const approveLabel = batchType ? t(DAILY_BATCH_REVIEW_LABEL_KEY[batchType]) : t('approve')
              const approveLockedReason =
                lockedTitle ??
                (periodLocked
                  ? t('period_locked_short')
                  : rowMissing.length > 0
                    ? t('review_missing_named', { fields: rowMissing.join(', ') })
                    : undefined)
              const approveDisabled = !canWrite || periodLocked || rowMissing.length > 0 || bulk.committing
              const plain = plainOf(op)
              // "Ska ... bokföras av sig själv från och med nu?": asked with Ja and Nej.
              const question = isBookByItselfQuestion(op)
              // A proposal of a seller group: the group's row stands in the
              // first one's place; each shows under it once it is opened.
              const group = groupOf.get(op.id) ?? null
              const groupOpen = group !== null && openGroups.has(group.key)
              const groupHead = group !== null && group.ops[0].id === op.id
              if (group && !groupHead && !groupOpen) return null
              const fixCopy = FIXABLE_REFUSAL_COPY[fixNotes[op.id]]
              // A locked or closed period disables Godkänn on the row, so the
              // line says why before anything else staged with it (crm#1923).
              const rowLine: { text: string; attention: boolean; refused?: boolean; fixHref?: string; fixLabel?: string } | null = fixCopy
                ? {
                    text: t(fixCopy.note),
                    attention: true,
                    fixHref: fixableRefusalFor(op.operation_type, fixNotes[op.id])?.fixHref,
                    fixLabel: t(fixCopy.link),
                  }
                : refusedIds.has(op.id)
                  ? { text: failureText(approvalResults[op.id]), attention: true, refused: true }
                  : periodLocked && period
                    ? { text: periodLockRowText(period, t), attention: true }
                    : rowMissing.length > 0
                      ? { text: t('review_missing_named', { fields: rowMissing.join(', ') }), attention: true }
                    : isRun
                      ? null
                      : complianceWarning
                        ? {
                            // A missing receipt in two words on the row, as many rows may say it: where it
                            // goes stands once, in the opened proposal's receipt place, with Kvitton as a link.
                            text: complianceWarning.kind === 'missing_underlag' ? t('review_receipt_missing') : complianceWarningText(complianceWarning),
                            attention: true,
                          }
                        : receiptMissingOnRow(op, rowsWithoutReceipt) && !receiptGivenHere(op)
                          ? { text: t('review_receipt_missing'), attention: true }
                          : null
              // The first proposal of a run carries the run's band: who
              // staged them, which day, and how many.
              const run = runStarts.get(op.id)
              return (
                <Fragment key={op.id}>
                {run && (
                  // The band: who proposed, which day, how many, each once.
                  // Who wraps whole at its words, never cut with a "…" (our
                  // rule), and the day and the count follow it as text: on
                  // a line of their own where they do not fit after it.
                  <p className="border-b-hairline px-1 pb-1.5 pt-5 text-xs text-muted-foreground first:pt-0">
                    <span className={cn('font-medium', WRAP_WHOLE_CLASS)} data-ph-mask="">
                      {breakableText(runWho(op))}
                    </span>
                    {/* The dot stays with who (a no-break space before it),
                        then a plain space where the line may break:
                        .date-figures keeps "25 december · 2 förslag" on one
                        line, and a wrapped band never opens a line with "·". */}
                    {'\u00a0· '}
                    <span className="date-figures">
                      {[stagedDay(op) ? spokenDate(stagedDay(op), locale) : null, t('run_count', { count: run.ops.length })]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </p>
                )}
                {groupHead && group && (() => {
                  const sum = groupSum(group.ops)
                  const line = groupLine(group.ops, group.byKind)
                  const head = groupName(group)
                  // Why the group needs a look, said once for all of it: how many of its receipts have not come.
                  const receiptsMissing = group.ops.filter((member) => receiptMissingOnRow(member, rowsWithoutReceipt) && !receiptGivenHere(member)).length
                  return (
                    // The group's row: who, how many and what, the sum, and
                    // one Godkänn and one Avvisa for all of them. Pressing
                    // the row opens it to show each one.
                    <div
                      role="button"
                      tabIndex={0}
                      aria-expanded={groupOpen}
                      aria-label={[head, line, sum !== null ? formatKronor(sum) : null].filter(Boolean).join(', ')}
                      onClick={() => toggleGroup(group.key)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          toggleGroup(group.key)
                        }
                      }}
                      className="group relative flex min-h-11 cursor-pointer items-start gap-3 border-b-hairline px-1 py-3 transition-colors duration-150 hover:bg-secondary/35"
                    >
                      <span className="mt-0.5 flex w-[18px] shrink-0 justify-center text-muted-foreground" aria-hidden>
                        <ChevronRightIcon className={cn('h-3.5 w-3.5 transition-transform duration-150', groupOpen && 'rotate-90')} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-wrap items-start gap-x-4 gap-y-2.5">
                        <span className="flex min-w-0 flex-1 basis-[11rem] flex-col gap-0.5" data-ph-mask="">
                          <span className={cn('text-[13px] font-medium text-strong text-pretty', WRAP_WORDS_CLASS)}>{head}</span>
                          {/* Names break between words only ("Provkund Tret- / tiotvå" read badly). */}
                          <span className={cn('text-xs text-muted-foreground text-pretty', group.byKind ? WRAP_WORDS_CLASS : WRAP_WHOLE_CLASS)}>{line}</span>
                          {receiptsMissing > 0 && (
                            <span className="flex min-w-0 items-start gap-1 text-xs text-attn">
                              <ExclamationTriangleIcon className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                              <span className={cn('min-w-0 text-pretty', WRAP_WHOLE_CLASS)}>
                                {t('group_receipts_missing', { count: receiptsMissing })}
                              </span>
                            </span>
                          )}
                        </span>
                        {sum !== null && (
                          <span className="whitespace-nowrap text-right text-[13px] tabular-nums text-strong" data-ph-mask="">
                            {formatKronor(sum)}
                          </span>
                        )}
                        <span className={actionsClass}>
                          <Button
                            title={lockedTitle}
                            disabled={!canWrite || bulk.committing}
                            onClick={(e) => {
                              e.stopPropagation()
                              void approveGroup(group)
                            }}
                          >
                            {t('group_approve', { count: group.ops.length })}
                          </Button>
                          <Button
                            variant="outline"
                            title={lockedTitle}
                            disabled={!canWrite || isRejecting}
                            onClick={(e) => {
                              e.stopPropagation()
                              setRejectGroup({ ops: group.ops, title: `${head}, ${line}` })
                            }}
                          >
                            {t('reject')}
                          </Button>
                        </span>
                      </span>
                    </div>
                  )
                })()}
                {(!group || groupOpen) && (
                <div
                  role="button"
                  tabIndex={0}
                  aria-label={[runRow?.title ?? plain.head, runRow ? null : plain.line, plain.amount].filter(Boolean).join(', ')}
                  onClick={() => openReview(op)}
                  onKeyDown={(e) => {
                    // Only the row itself: Enter or Space on the checkbox or
                    // a button inside it is that control's own.
                    if (e.target !== e.currentTarget) return
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      openReview(op)
                    }
                  }}
                  className={cn(
                    'group relative flex min-h-11 cursor-pointer items-start gap-3 border-b-hairline px-1 py-3 transition-colors duration-150',
                    detailOpId === op.id ? 'bg-secondary/25' : 'hover:bg-secondary/35',
                    isSelected && 'bg-secondary/40',
                    // A proposal of an opened group stands under its row.
                    group && 'pl-8',
                  )}
                >
                  {/* The selection checkbox, shown at rest at every width:
                      nothing on this page waits for a hover (our rule). */}
                  <span
                    className="mt-px flex w-[18px] shrink-0 select-none items-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {canBulkSelect && (
                      <RowSelectCheckbox
                        revealed
                        checked={isSelected}
                        onClick={(e) => {
                          shiftHeld.current = e.shiftKey
                        }}
                        onCheckedChange={() => selection.toggle(op.id, shiftHeld.current)}
                        aria-label={t('select_operation_aria')}
                      />
                    )}
                  </span>
                  {/* Who, what, when and how much, whole and in plain words
                      (plain-facts.ts): "Serverhall Europa GmbH", "Programvara ·
                      12 mars", "46 kr (4,00 €)". The amount is what was
                      paid, never the verifikat's debit and credit sum. Then,
                      when there is one, why it needs a person: a refused
                      approval, the period lock, what is missing, the staged
                      warning. Godkänn and Avvisa always show, on every row and
                      at every width: beside the amount where the row has room,
                      under the text where it has not. Nothing opens on hover;
                      the row opens the review, with the receipt and the
                      bookkeeping behind Visa bokföringen. */}
                  <span className="flex min-w-0 flex-1 flex-wrap items-start gap-x-4 gap-y-2.5">
                    <span className="flex min-w-0 flex-1 basis-[11rem] flex-col gap-0.5" data-ph-mask="">
                      <span className={cn('text-[13px] font-medium text-strong text-pretty', WRAP_WORDS_CLASS)}>
                        {runRow?.title ?? plain.head}
                      </span>
                      {(runRow ? runRow.detail : plain.line) && (
                        <span className={cn('text-xs text-muted-foreground text-pretty', WRAP_WHOLE_CLASS)}>
                          {runRow ? runRow.detail : plain.line}
                        </span>
                      )}
                      {rowLine && (
                        <span
                          className={cn('flex min-w-0 items-start gap-1 text-xs', rowLine.attention ? 'text-attn' : 'text-muted-foreground')}
                          {...(rowLine.refused ? { 'data-refused': '' } : {})}
                        >
                          {rowLine.attention && <ExclamationTriangleIcon className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />}
                          {/* In full, wrapping at its words: never cut with a "…" (our rule); a date never splits at its hyphen. */}
                          <span className={cn('min-w-0 text-pretty', WRAP_WHOLE_CLASS)}>
                            <KeepDates text={rowLine.text} />
                          </span>
                          {rowLine.fixHref && (
                            <a href={rowLine.fixHref} className="shrink-0 underline underline-offset-[3px]" onClick={(e) => e.stopPropagation()}>
                              {rowLine.fixLabel}
                            </a>
                          )}
                        </span>
                      )}
                    </span>
                    {(plain.amount || !isRun) && (
                      <span className="flex shrink-0 flex-col items-end gap-1 text-right" data-ph-mask="">
                        {plain.amount && <span className="whitespace-nowrap text-[13px] tabular-nums text-strong">{plain.amount}</span>}
                        {plain.foreign && <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">({plain.foreign})</span>}
                        {/* Only a proposal that cannot be taken back is marked. */}
                        {!isRun && <ReviewFinalChip op={op} />}
                      </span>
                    )}
                    <span className={actionsClass}>
                      <Button
                        title={approveLockedReason}
                        disabled={approveDisabled}
                        onClick={(e) => {
                          e.stopPropagation()
                          if (periodLocked || rowMissing.length > 0) return
                          if (question) {
                            // The row's own question is its consent: Ja is the approval.
                            void queueApproval(op)
                          } else if (batchType) {
                            setBatchReview({ id: op.id, type: batchType })
                          } else if (approvesInReview(op) || rowConsent) {
                            // One that cannot be taken back or changes a
                            // setting, and a registration of an already-booked
                            // invoice, is approved in the review, whose footer
                            // carries the consent sentence the row does not show.
                            openReview(op)
                          } else {
                            // Everything else, a booking included: the row's
                            // button is the approval.
                            void queueApproval(op)
                          }
                        }}
                      >
                        {question ? t('offer_yes') : approveLabel}
                      </Button>
                      <Button
                        variant="outline"
                        title={lockedTitle}
                        disabled={!canWrite || isRejecting}
                        onClick={(e) => {
                          e.stopPropagation()
                          // Nej to the question needs no reason: it is never asked again.
                          if (question) void declineQuestion(op)
                          else openReasons(op)
                        }}
                      >
                        {question ? t('offer_no') : t('reject')}
                      </Button>
                    </span>
                  </span>
                </div>
                )}
                </Fragment>
              )
            })}
          </div>
        )}

        {/* What the AI staged while the person looked, at the foot of the
            list where it will stand: counted, and shown on a press. */}
        {activeTab === 'pending' && heldIds.size > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b-hairline px-1 py-3 text-[13px]">
            <span className="text-strong">{t('arrived_count', { count: heldIds.size })}</span>
            <Button variant="outline" onClick={showArrived}>
              {t('arrived_show', { count: heldIds.size })}
            </Button>
          </div>
        )}

        {/* The list is paged: keep the way to older operations reachable
            whenever the server holds more than the loaded window. */}
        {!isLoading && hasMore && (
          <div className="flex justify-center pt-3">
            <Button variant="outline" onClick={loadMore} loading={isLoadingMore}>
              {tCommon('load_more')}
            </Button>
          </div>
        )}
      </div>

        </>
      )}

      {/* Detail slide-over (convention 13): the review surface. Derived from
          the live list, so a realtime refetch that resolves the op closes it. */}
      <SlideOver
        open={detailOp != null}
        onOpenChange={(open) => {
          if (!open) setDetailOpId(null)
        }}
      >
        {/* 640px, the width the Arkiv document review uses: at the 480px
            default the previews' two-column rows squeezed file names and
            texts into a column a word wide (crm#1003). A proposal that rests
            on an underlag gets the width to show it beside the proposal, as
            wide as the booking dialog with its document; the panel's own max
            width keeps it on a smaller screen. */}
        <SlideOverContent
          aria-describedby={undefined}
          className={detailOp && drawerSetsUnderlagBeside(detailOp) ? REVIEW_DRAWER_WIDE_CLASS : REVIEW_DRAWER_CLASS}
        >
          {detailOp && (
            <>
              {/* Who it concerns, whole (the title with its kind is the review's own words for it). */}
              <SlideOverHeader kicker={sourceLine(detailOp)} title={plainOf(detailOp).head} />
              {/* The fixed review template (ProposalReview): the amount, the
                  one attention line, the proposal as typed fields and the
                  verifikat it posts, the underlag as the file, how a resolved
                  proposal ended, and the history behind a disclosure. */}
              <SlideOverBody>
                <ProposalReviewDrawerBody
                  key={detailOp.id}
                  op={detailOp}
                  origin={originOf(detailOp)}
                  retrieved={retrievedOf(detailOp)}
                  banner={
                    detailPeriodLocked && detailPeriod && detailOp.status === 'pending' ? (
                      <PeriodLockBanner period={detailPeriod} />
                    ) : undefined
                  }
                  historyTrailing={
                    detailConversationId ? (
                      <button
                        type="button"
                        className={QUIET_LINK_CLASS}
                        onClick={() => {
                          setConversationFilter(detailConversationId)
                          setDetailOpId(null)
                        }}
                      >
                        {t('show_conversation')}
                      </button>
                    ) : undefined
                  }
                  outcome={
                    detailOp.status === 'pending' ? undefined : (
                      <div className="space-y-2 text-[13px]">
                        {isHandledElsewhere(detailOp) && (
                          <p className="text-muted-foreground">
                            {t(HANDLED_ELSEWHERE_TEXT[handledElsewhereReason(detailOp) ?? HANDLED_ELSEWHERE_REASON].detail)}
                          </p>
                        )}
                        {detailOp.status === 'rejected' && detailOp.rejection_category && detailOp.rejection_category !== 'expired' && !isHandledElsewhere(detailOp) && (
                          <p className="break-words text-muted-foreground" data-ph-mask="">
                            {t('badge_rejected')}: {t(rejectionCategoryKey(detailOp.rejection_category))}
                            {detailOp.rejection_reason ? `, "${detailOp.rejection_reason}"` : ''}
                          </p>
                        )}
                        {detailOp.status === 'committed' && signingUrlOf(detailOp.result_data) && (
                          <SigningStep url={signingUrlOf(detailOp.result_data)!} afterwards />
                        )}
                        {isAutoExpired(detailOp) && (
                          <p className="text-muted-foreground">{t('auto_expired_detail')}</p>
                        )}
                        {detailOp.status === 'failed_partial' && (
                          <p className="text-muted-foreground">
                            {failedPartialText(detailOp, t)}
                            {failedPartialPostedIds(detailOp) && (
                              <span className="font-mono"> ({failedPartialPostedIds(detailOp)})</span>
                            )}
                          </p>
                        )}
                        {detailOp.status === 'unknown' && (
                          <p className="text-muted-foreground">{unknownText(detailOp, t)}</p>
                        )}
                      </div>
                    )
                  }
                />
              </SlideOverBody>
              {/* The fixed footer: what the approval does (or which required
                  field is missing), Avvisa and the one primary. Avvisa turns
                  the footer into the reasons; a proposal that cannot be
                  undone approves on the second press of the primary. */}
              {detailPending && (
                <SlideOverFooter className="flex-wrap">
                  {detailRejecting ? (
                    <>
                      <ReviewRejectChips
                        key={`${detailRejecting.opId}:${detailRejecting.preset ?? ''}`}
                        preset={detailRejecting.preset}
                        busy={isRejecting}
                        operationType={detailPending.operation_type}
                        onReject={(feedback) => void rejectWith(detailPending, feedback)}
                        onCancel={() => setDrawerReject(null)}
                      />
                      <RowFailure className="mt-1 basis-full">{rejectFailure.failureFor(detailPending.id)}</RowFailure>
                    </>
                  ) : (
                    <>
                      {detailFailure && !detailLocked && !detailGate.blocked ? (
                        <p className="mr-auto min-w-0 flex-1 basis-full break-words text-xs text-attn sm:basis-48" data-ph-mask="">
                          {detailFailure.message} {detailFailure.action}
                        </p>
                      ) : (
                        (detailLocked || detailGate.note || detailGated.armed) && (
                          <p
                            className={cn(
                              'mr-auto min-w-0 flex-1 basis-full text-xs sm:basis-48',
                              detailLocked || detailGate.blocked || detailGated.armed ? 'text-attn' : 'text-muted-foreground',
                            )}
                          >
                            {detailLocked
                              ? t('period_locked_short')
                              : [detailGate.note, detailGated.armed ? t('approve_irreversible_again') : null]
                                  .filter(Boolean)
                                  .join(' ')}
                          </p>
                        )
                      )}
                      <ReviewActionButtons
                        primary={detailGated.primary ?? reviewPrimaryOf(detailPending)}
                        blocked={detailGate.blocked}
                        onReject={() => setDrawerReject({ opId: detailPending.id, preset: null })}
                        rejectDisabled={isRejecting}
                        armed={detailGated.armed}
                      />
                    </>
                  )}
                </SlideOverFooter>
              )}
            </>
          )}
        </SlideOverContent>
      </SlideOver>

      {BatchReviewDialog && batchReview && (
        <BatchReviewDialog
          key={batchReview.id}
          operationId={batchReview.id}
          open
          onOpenChange={(open) => {
            if (!open) setBatchReview(null)
          }}
          onCommitted={() => {
            void fetchOperations()
          }}
        />
      )}

      {/* After approving a Skatteverket filing: signed with BankID before it is filed (approval-outcome.tsx). */}
      <SigningPromptDialog prompt={signingPrompt} onClose={() => setSigningPrompt(null)} />

      {/* A possible duplicate stopped an approval: the proposal waits while
          the person matches the bank row to the verifikat that is already
          there, books anyway, or leaves it. Matching books the row, and the
          next read of the queue then closes the proposal as handled. */}
      <DuplicateBookingDialog
        candidate={duplicatePrompt?.candidate ?? null}
        subject={duplicatePrompt ? proposalTitle(duplicatePrompt.op) : undefined}
        onCancel={closeDuplicatePrompt}
        onBookAnyway={() => {
          if (!duplicatePrompt) return
          closeDuplicatePrompt()
          void queueApproval(duplicatePrompt.op, duplicatePrompt.candidate.journal_entry_id)
        }}
        matchTransaction={duplicatePromptTransactionId ? { id: duplicatePromptTransactionId } : null}
        onMatched={(_transactionId, _journalEntryId, voucherLabel) => {
          closeDuplicatePrompt()
          toast({ title: t('duplicate_matched', { voucher: voucherLabel }) })
          afterResolve()
        }}
      />

      {/* An approved verifikat the booking-time guard stopped: the proposal
          waits while the person reads the warnings. "Bokför ändå" sends the
          same approval again with these codes confirmed; the guard runs
          again, and a warning that appeared meanwhile is asked the same way. */}
      <VoucherWarningsDialog
        warnings={voucherConfirm?.warnings ?? null}
        processing={false}
        onCancel={closeVoucherConfirm}
        onConfirm={() => {
          if (!voucherConfirm) return
          const { op, warnings } = voucherConfirm
          closeVoucherConfirm()
          void queueApproval(op, undefined, warnings.map((warning) => warning.code))
        }}
      />

      {/* Salary bank payments for a run that may already be paid: the person
          confirms the pay has not left another way, and the same approval is
          sent again with that answer. Above the box, each payment the
          approval prepares, as the run page's own dialog lists them. The
          title is the dialog's own, not the proposal's: a staged title is
          Swedish in every locale. */}
      <ConfirmationDialog
        open={unpaidPayConfirm !== null}
        onOpenChange={(open) => {
          if (!open) closeUnpaidPayConfirm()
        }}
        title={t('salary_unpaid_title')}
        warningText={t('salary_unpaid_body')}
        confirmLabel={t('approve')}
        confirmDisabled={!unpaidPayChecked}
        isSubmitting={false}
        onConfirm={() => {
          const op = unpaidPayConfirm
          closeUnpaidPayConfirm()
          if (op) void queueApproval(op, undefined, ['SALARY_RUN_BANK_PAYMENT_CONFIRMATION_REQUIRED'])
        }}
      >
        <div className="space-y-3">
          {unpaidPayees && <SalaryPayeeList payees={unpaidPayees.payees} total={unpaidPayees.total} />}
          <label className="flex items-start gap-2 text-[13px]">
            <Checkbox
              checked={unpaidPayChecked}
              onCheckedChange={(v) => setUnpaidPayChecked(v === true)}
              className="mt-0.5"
            />
            <span>{t('salary_unpaid_label')}</span>
          </label>
        </div>
      </ConfirmationDialog>

      {/* Filing the årsredovisning with Bolagsverket: Bolagsverket's terms
          for filing through Accounted, which the person filing accepts once
          per version of the text, and the warnings of Bolagsverket's
          kontroll. The approval goes again with the answer; a text changed
          meanwhile is asked again. */}
      <ConfirmationDialog
        open={filingTermsPrompt !== null}
        onOpenChange={(open) => {
          if (!open) closeFilingTerms()
        }}
        title={t('filing_terms_title')}
        warningText={t('filing_terms_body')}
        confirmLabel={t('approve')}
        confirmDisabled={!filingTermsChecked}
        isSubmitting={false}
        onConfirm={() => {
          const prompt = filingTermsPrompt
          closeFilingTerms()
          if (prompt) void queueApproval(prompt.op, undefined, [`${AVTAL_ACCEPTED_PREFIX}${prompt.changed}`])
        }}
      >
        <div className="space-y-3">
          <div className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border p-3 text-[13px]">{filingTermsPrompt?.text}</div>
          <label className="flex items-start gap-2 text-[13px]">
            <Checkbox
              checked={filingTermsChecked}
              onCheckedChange={(v) => setFilingTermsChecked(v === true)}
              className="mt-0.5"
            />
            <span>{t('filing_terms_label')}</span>
          </label>
        </div>
      </ConfirmationDialog>

      <ConfirmationDialog
        open={filingWarningsPrompt !== null}
        onOpenChange={(open) => {
          if (!open) closeFilingWarnings()
        }}
        title={t('filing_warnings_title')}
        warningText={t('filing_warnings_body')}
        confirmLabel={t('approve')}
        confirmDisabled={!filingWarningsChecked}
        isSubmitting={false}
        onConfirm={() => {
          const prompt = filingWarningsPrompt
          closeFilingWarnings()
          if (prompt) void queueApproval(prompt.op, undefined, [KONTROLL_WARNINGS_CONFIRMED])
        }}
      >
        <div className="space-y-3">
          <ul className="max-h-64 list-disc space-y-1 overflow-y-auto pl-5 text-[13px]">
            {filingWarningsPrompt?.utfall.map((item, index) => (
              <li key={`${item.kod}-${index}`}>
                {item.text} <span className="text-muted-foreground">({item.kod})</span>
              </li>
            ))}
          </ul>
          <label className="flex items-start gap-2 text-[13px]">
            <Checkbox
              checked={filingWarningsChecked}
              onCheckedChange={(v) => setFilingWarningsChecked(v === true)}
              className="mt-0.5"
            />
            <span>{t('filing_warnings_label')}</span>
          </label>
        </div>
      </ConfirmationDialog>

      <RejectDialog
        target={rejectTarget}
        preset={rejectPreset}
        busy={isRejecting}
        failure={rejectTarget ? rejectFailure.failureFor(rejectTarget.id) : null}
        onClose={() => setRejectTarget(null)}
        onReject={handleReject}
      />
      {/* A seller group's Avvisa: one reason for all of its proposals. */}
      <RejectDialog
        target={rejectGroup?.ops[0] ?? null}
        description={rejectGroup?.title}
        preset={null}
        busy={isRejecting}
        failure={rejectGroup ? (rejectGroup.ops.map((op) => rejectFailure.failureFor(op.id)).find(Boolean) ?? null) : null}
        onClose={() => setRejectGroup(null)}
        onReject={(feedback) => {
          if (rejectGroup) void rejectGroupWith(rejectGroup.ops, feedback)
        }}
      />

    </div>
    </AccountNamesContext.Provider>
  )
}


/**
 * The reject dialog of a daily batch: a required category plus an optional
 * free-text reason, so every rejection a person makes says what was wrong.
 * The fields are its own state, so typing the reason redraws the dialog and
 * not the list behind it; they start empty each time it opens.
 */
function RejectDialog({
  target,
  description,
  preset,
  busy,
  failure,
  onClose,
  onReject,
}: {
  target: PendingOperation | null
  /** What is rejected, where it is more than the target's title (a seller group). */
  description?: string
  /** The reason it opens with (the walk's e key: the account is wrong); the note then has the focus, for what it should be. */
  preset: PendingOperationRejectionCategory | null
  busy: boolean
  /** Why the last rejection failed, said in the footer; null when it did not. */
  failure: string | null
  onClose: () => void
  onReject: (feedback: RejectFeedback) => void
}) {
  const t = useTranslations('pending')
  const tCommon = useTranslations('common')
  const proposalTitle = useProposalTitle()
  const [category, setCategory] = useState<PendingOperationRejectionCategory | ''>('')
  const [reason, setReason] = useState('')
  const [shownTarget, setShownTarget] = useState(target)
  const reasonRef = useRef<HTMLTextAreaElement>(null)
  if (target !== shownTarget) {
    setShownTarget(target)
    if (target) {
      setCategory(preset ?? '')
      setReason('')
    }
  }
  return (
    <Dialog open={target != null} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent
        size="confirm"
        onOpenAutoFocus={(event) => {
          if (!preset) return
          event.preventDefault()
          reasonRef.current?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('reject_title')}</DialogTitle>
          {/* data-ph-mask: the operation title carries counterparty and amount */}
          <DialogDescription data-ph-mask="">{description ?? (target ? proposalTitle(target) : null)}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium" htmlFor="reject-category">
              {t('reject_category_label')}
            </label>
            <Select value={category} onValueChange={(v) => setCategory(v as PendingOperationRejectionCategory)}>
              <SelectTrigger id="reject-category">
                <SelectValue placeholder={t('reject_category_placeholder')} />
              </SelectTrigger>
              <SelectContent>
                {REJECTION_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>{t(rejectionCategoryKey(cat))}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium" htmlFor="reject-reason">
              {t('reject_note_label')}
            </label>
            <Textarea
              ref={reasonRef}
              id="reject-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('reject_note_placeholder')}
              rows={3}
              maxLength={2000}
            />
            <p className="text-xs text-muted-foreground">{t('reject_note_help')}</p>
          </div>
        </div>
        <DialogFooter>
          {failure && <DialogFailure>{failure}</DialogFailure>}
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {tCommon('cancel')}
          </Button>
          <Button
            variant="destructive"
            loading={busy}
            disabled={!category}
            onClick={() => category && onReject({ rejection_category: category, ...(reason.trim() ? { rejection_reason: reason.trim() } : {}) })}
          >
            {t('reject')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

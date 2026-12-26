'use client'

import { useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { SendClientLink, useOffersClientLink } from '@/components/client-link/SendClientLink'
import { HemStepsClosed } from '@/components/dashboard/need-count'
import { Button } from '@/components/ui/button'
import JourneyOrb from '@/components/onboarding/journey/JourneyOrb'
import { cn } from '@/lib/utils'
import { TAP_AREA_CLASS } from '@/components/ui/dry-table-classes'
import { BankStateLine } from '@/components/bank-feed/BankStateLine'
import { unfinishedBank, unfinishedBankHref, type CompanyBankState } from '@/lib/bank-sync/company-bank-state'
import { useErrorToast } from '@/lib/hooks/use-error-toast'
import { useFormat } from '@/lib/hooks/use-format'
import { captureAnalyticsEvent } from '@/lib/analytics/client'
import {
  canRecordInitialSetup,
  checklistNumbers,
  completionPatchBody,
  type SkippableSetupStep,
  type VatDeadlineLine,
} from '@/lib/onboarding/checklist'
import { persistUiState } from '@/lib/ui-state/client'
import { ENABLED_EXTENSION_IDS } from '@/lib/extensions/_generated/enabled-extensions'
import { useCompanyOptional, useInboxHref } from '@/contexts/CompanyContext'
import { ADD_COMPANY_HREF } from '@/components/settings/company-deletion'
import { PROVIDER_DISPLAY_NAMES } from '@/lib/providers/unfinished-connect'
import type { UnfinishedMove } from '@/lib/onboarding-books/move-stop'
import type { ProviderName } from '@/lib/providers/types'
import type { InitialSetupPath, InitialSetupState } from '@/types'
import { useBranding } from '@/lib/branding/brand-context'
import { useOmbudAppointWithToasts } from '@/components/skatteverket/ombud-appoint'
import { useLaunchAvailability } from '@/lib/launch/use-launch-availability'
import { useDocumentReading } from '@/lib/launch/use-document-reading'
import { SentenceLines } from '@/components/ui/sentence-lines'
import { HemProgress } from '@/components/dashboard/HemProgress'
import { ShellUploadContext } from '@/components/dashboard/HemPhoneUpload'

interface NewUserChecklistProps {
  initialState: InitialSetupState
  className?: string
  hasBookkeepingImported?: boolean
  hasBankConnected?: boolean
  /** How far the bank connection has come: one that stopped part way is named by the bank step, which goes on there. */
  bankState?: CompanyBankState | null
  hasSkatteverketConnected?: boolean
  /**
   * Accounted can be the company's ombud (system auth on): the Skatteverket
   * step appoints it instead of starting an hourly BankID session.
   */
  skvOmbudEnabled?: boolean
  /**
   * The company appointed it and Skatteverket's register does not list the
   * grant yet: the step says it is waiting and offers the link again.
   */
  skvOmbudWaiting?: boolean
  hasInboxItems?: boolean
  /** The user holds a live OAuth-minted MCP key, i.e. a Claude (or other
   *  MCP client) connection completed its first sign-in. This is the only
   *  signal that means "connected to Claude"; the in-app AI-profile flag
   *  used to tick this step and never corresponded to it (issue #2133). */
  hasMcpKey?: boolean
  /** bokföring.ai: proposals that wait for a yes; they come before the step (lib/next-thing's order). */
  proposalsWaiting?: number
  /** Who the waiting proposals concern, said on the server ("Clas Ohlson, Hetzner, Jula med flera"); null when unread. */
  proposalNames?: string | null
  /** Steps this user skipped for this company (ui_state.setup_skipped). A
   *  skipped step counts as done for the thread and for completion. */
  skippedSteps?: SkippableSetupStep[]
  /** Personalized VAT-deadline line for the Skatteverket step (null = say nothing). */
  vatLine?: VatDeadlineLine
  /** Latest SIE reconciliation-sweep outcome: surfaces "X matchade, Y att
   *  granska" on the bank step so a migrator sees what the sweep did with
   *  their history. Null = no sweep has run, say nothing. A sweep with
   *  errors > 0 was incomplete (a whole account may have been skipped), so it
   *  also says nothing rather than presenting partial numbers as the result. */
  sieSweep?: { auto_linked: number; suggested: number; unmatched: number; errors: number } | null
  /** A move of the books that waits on its login or SIE file
   *  (lib/onboarding-books/move-stop unfinishedMove): the books step names
   *  where it stopped and Fortsätt opens the act there. Null = the step as
   *  it reads without one. */
  unfinishedMove?: UnfinishedMove | null
}

/**
 * Activation funnel events, mirroring the one existing product-event site
 * (lib/support/submit-feedback.ts): guarded, try/caught, no PII in
 * properties. Sandbox companies never render this block (their
 * initial_setup is seeded completed+dismissed), so no sandbox gate needed.
 */
function captureSetup(event: string, properties?: Record<string, unknown>) {
  captureAnalyticsEvent(event, properties)
}

/**
 * First-run getting-started block on Hem, in the chosen stepped
 * shape: a numbered thread (get the books in, connect the bank, connect
 * Skatteverket, get receipts flowing, connect Claude) on a hairline
 * spine.
 * Only the step you are on argues its case: it carries the description and
 * the partner marks next to a filled action. Steps you have not reached yet
 * drop the pitch but keep a quiet outline action, so any step stays one
 * click away (connect Skatteverket before the bank, if that is your order).
 * Done steps collapse to their title.
 * The persisted state machine is unchanged (path / completedAt /
 * dismissedAt via /api/onboarding/state); "Starta från början" records the
 * fresh path and simply checks off step one.
 */
export default function NewUserChecklist({
  initialState,
  className,
  hasBookkeepingImported = false,
  hasBankConnected = false,
  bankState = null,
  hasSkatteverketConnected = false,
  skvOmbudEnabled = false,
  skvOmbudWaiting = false,
  hasInboxItems = false,
  hasMcpKey = false,
  proposalsWaiting = 0,
  proposalNames = null,
  skippedSteps = [],
  vatLine = null,
  sieSweep = null,
  unfinishedMove = null,
}: NewUserChecklistProps) {
  const t = useTranslations('initial_setup')
  const tNow = useTranslations('hem_now')
  const tBankState = useTranslations('bank_state')
  const locale = useLocale()
  const { appName } = useBranding()
  const router = useRouter()
  const showError = useErrorToast()
  const { formatDateLong } = useFormat()
  // Only owner/admin can record the setup state (company_settings RLS). A
  // member still gets every step as plain navigation: see
  // canRecordInitialSetup.
  const companyContext = useCompanyOptional()
  const inboxPageHref = useInboxHref()
  const canRecord = canRecordInitialSetup(companyContext?.role)
  const companyId = companyContext?.company?.id ?? null
  const [state, setState] = useState(initialState)
  const [skipped, setSkipped] = useState<SkippableSetupStep[]>(skippedSteps)
  const [saving, setSaving] = useState<InitialSetupPath | 'dismiss' | 'complete' | null>(null)
  // The completion signature: 'verdict' shows the orb check-morph and the
  // verdict line, 'closing' fades the block, 'done' keeps it retired for the
  // rest of the session. Plays only in the session that finishes the last
  // step (companies whose completedAt arrives from the server never see it).
  const [retiring, setRetiring] = useState<'verdict' | 'closing' | 'done' | null>(null)
  const retireStartedRef = useRef(false)
  // A completion PATCH the server rejected (4xx: no write role, no settings
  // row) must not be retried in a loop: `saving` is a dependency of the
  // completion effect, so without this latch every rejection re-armed the
  // effect and re-raised the error toast forever. The next visit tries once
  // more from server truth.
  const completeRejectedRef = useRef(false)
  const tOmbud = useTranslations('skatteverket_ombud')
  // Services this installation cannot run yet (lib/launch): the step says so
  // instead of leading into an error. Unknown (still loading) keeps the step as it was.
  const launch = useLaunchAvailability()
  // bokföring.ai: the company's own reading too (its trial's `ai`), not only the installation's.
  const documentReading = useDocumentReading()
  const skvOpen = launch?.skatteverket !== false
  const bankOpen = launch?.bank !== false
  // The receipts step names only the ways in this installation has: mailing in needs the
  // company's inbox address, WhatsApp its number, "tolkas" the document reading.
  const inboxMailOpen = launch?.inboxMail !== false
  const readingOpen = documentReading !== false
  const whatsAppOpen = launch?.whatsapp !== false
  const tClients = useTranslations('clients')
  // In a byrå's client the bank is the client's to sign for: the step offers the link beside its button
  // (where this installation reads banks at all).
  const linkOffered = useOffersClientLink(bankState) && ENABLED_EXTENSION_IDS.has('enable-banking') && bankOpen
  // Every finished check re-renders: granted ticks the step, a wait shows it.
  const ombud = useOmbudAppointWithToasts(() => router.refresh())

  const hasMigration = ENABLED_EXTENSION_IDS.has('arcim-migration')
  const hasBanking = ENABLED_EXTENSION_IDS.has('enable-banking')
  const hasSkatteverket = ENABLED_EXTENSION_IDS.has('skatteverket')
  const hasInbox = ENABLED_EXTENSION_IDS.has('invoice-inbox')
  const hasWhatsApp = ENABLED_EXTENSION_IDS.has('whatsapp-inbox')
  // The Claude step is a pitch for running the books with Claude over the MCP
  // server. It goes when either half is missing: no mcp-server extension (the
  // connector URL would 404) or a deployment whose AI runs on another provider
  // (getAiStatus().assistantAvailable false, #2204), where steering every new
  // user to claude.ai contradicts the operator's own choice. Settings → API &
  // MCP keeps the connector for anyone who wants it anyway.
  // bokföring.ai: the step is any AI's (Claude, ChatGPT or Grok, over our MCP
  // server), and it comes first. It needs the MCP server only: the person's own AI
  // does the work, so whether this installation runs an AI of its own does not
  // matter.
  const hasClaudeStep = ENABLED_EXTENSION_IDS.has('mcp-server')

  const persist = async (
    body: Record<string, unknown>,
    pending: InitialSetupPath | 'dismiss' | 'complete',
  ): Promise<InitialSetupState | null> => {
    setSaving(pending)
    try {
      const response = await fetch('/api/onboarding/state', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!response.ok) {
        await showError(response, { context: 'settings' })
        return null
      }
      const payload = await response.json() as { data: InitialSetupState }
      setState(payload.data)
      return payload.data
    } catch (error) {
      await showError(error, { context: 'settings' })
      return null
    } finally {
      setSaving(null)
    }
  }

  const step1Done = hasBookkeepingImported || state.path === 'fresh'
  const step2Done = hasBankConnected
  // Companies built without the skatteverket/inbox extensions skip those
  // steps; so does the Claude step where it does not render.
  // A skipped step (lib/onboarding/checklist SKIPPABLE_SETUP_STEPS) counts
  // as done; it shows as skipped only while the data does not say done.
  const skvSkipped = skipped.includes('skatteverket') && !hasSkatteverketConnected
  const receiptsSkipped = skipped.includes('receipts') && !hasInboxItems
  const claudeSkipped = skipped.includes('claude') && !hasMcpKey
  // A Skatteverket connection that is not open here is no step anybody can do (bokföring.ai).
  const step3Done = !hasSkatteverket || !skvOpen || hasSkatteverketConnected || skvSkipped
  // A done step collapses to its title, so the wait shows only before that.
  const ombudWaiting = skvOmbudEnabled && skvOmbudWaiting && !step3Done
  const step4Done = !hasInbox || hasInboxItems || receiptsSkipped
  const step5Done = !hasClaudeStep || hasMcpKey || claudeSkipped

  useEffect(() => {
    // The block retires itself once every step is done; Dölj remains the
    // manual way out. The signature beat latches via retireStartedRef so a
    // failed persist can retry the PATCH without replaying the beat.
    if (
      canRecord &&
      !state.completedAt &&
      step1Done && step2Done && step3Done && step4Done && step5Done &&
      saving === null &&
      !completeRejectedRef.current
    ) {
      if (!retireStartedRef.current) {
        retireStartedRef.current = true
        setRetiring('verdict')
      }
      // completionPatchBody supplies a path when none was recorded: the route
      // refuses completed:true without one, and this cohort looped on a 400.
      void persist(completionPatchBody(state.path), 'complete').then((updated) => {
        if (updated) captureSetup('onboarding_setup_completed', { path: updated.path })
        else completeRejectedRef.current = true
      })
    }
  // persist intentionally stays out: its identity follows the toast hook and
  // would retrigger this completion sync after every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canRecord, step1Done, step2Done, step3Done, step4Done, step5Done, saving, state.completedAt])

  // Beat timing: hold the verdict, then fade, then stay retired.
  useEffect(() => {
    if (retiring !== 'verdict') return
    const toClosing = window.setTimeout(() => setRetiring('closing'), 2600)
    const toGone = window.setTimeout(() => setRetiring('done'), 3200)
    return () => {
      window.clearTimeout(toClosing)
      window.clearTimeout(toGone)
    }
  }, [retiring])

  const numbers = checklistNumbers({ hasSkatteverket, hasInbox, hasAssistant: hasClaudeStep })
  const stepCount = numbers.count

  // bokföring.ai: Hem is only these steps while one is left; once the block
  // is gone (Dölj, the last step's verdict played, nothing left to offer)
  // Hem shows the rest of the page at once.
  const allStepsDone = step1Done && step2Done && step3Done && step4Done && step5Done
  const closed =
    companyContext?.role === 'viewer' ||
    !!state.dismissedAt ||
    retiring === 'done' ||
    (!!state.completedAt && !retiring) ||
    (!canRecord && allStepsDone)
  const stepsClosed = useContext(HemStepsClosed)
  // The receipt step opens the shell's own upload, as the panel's Ladda upp kvitto does (one queue, and Hem
  // reads itself again when the file is in); the inbox page only where this person has no upload here.
  const shellUpload = useContext(ShellUploadContext)
  useEffect(() => {
    if (closed) stepsClosed?.()
  }, [closed, stepsClosed])

  // A read-only member can do none of the steps (connect, import, start): not offered.
  if (companyContext?.role === 'viewer') return null
  if (state.dismissedAt) return null
  // After the beat, stay retired even while the completion PATCH is still in
  // flight or retrying: falling through to the full checklist here would
  // flash it after the verdict already played. A rejected PATCH is not
  // retried this session (completeRejectedRef); the next visit renders from
  // server truth either way.
  if (retiring === 'done') return null
  if (state.completedAt && !retiring) return null
  // Every step done, but this member cannot record the completion: nothing
  // left to offer. The block retires for good on an owner's or admin's next
  // visit to Hem.
  if (!canRecord && step1Done && step2Done && step3Done && step4Done && step5Done) return null

  if (retiring) {
    return (
      <section className={className} aria-label={t('title', { count: stepCount })}>
        <div
          role="status"
          className={cn(
            'flex flex-col items-center py-4 text-center transition-opacity duration-300',
            retiring === 'closing' ? 'opacity-0' : 'opacity-100',
          )}
        >
          {/* The orb draws at the top quarter of its canvas (CY = height/4),
              so a 100px canvas clipped to 52px shows exactly the check. */}
          <div className="relative h-[52px] w-28 overflow-hidden" aria-hidden="true">
            <JourneyOrb state="check" targetX={0.5} height={100} />
          </div>
          <p className="mt-2 text-sm font-medium">{t('completed_verdict')}</p>
        </div>
      </section>
    )
  }

  // Recording the chosen path is owner/admin only; the step itself is not.
  // A member skips the write and goes straight to the step. A move that
  // stopped part way is resumed in the books act instead (unfinishedMove).
  const goMigration = async () => {
    const updated = canRecord ? await persist({ path: 'migration' }, 'migration') : state
    if (updated) {
      captureSetup('onboarding_setup_step_started', { step: 'books', path: 'migration' })
      router.push(!hasMigration ? '/import?mode=sie' : '/import?mode=migration')
    }
  }
  const goFresh = () =>
    void persist({ path: 'fresh' }, 'fresh').then((updated) => {
      if (updated) captureSetup('onboarding_setup_step_started', { step: 'books', path: 'fresh' })
    })
  const unfinished = unfinishedBank(bankState)
  const goBank = () => {
    // The bank page opens at once: the path is written only when none is chosen yet, beside the move
    // (waiting for that save left the button grey for seconds, and with a path chosen it saved the same path again).
    if (canRecord && !state.path) void persist({ path: 'bank' }, 'bank')
    captureSetup('onboarding_setup_step_started', { step: 'bank', ...(unfinished ? { resumed: unfinished.kind } : {}) })
    const connectHref = hasBanking && bankOpen ? '/import?mode=psd2' : '/import?mode=bank'
    router.push(unfinished ? unfinishedBankHref(unfinished, connectHref) : connectHref)
  }
  // The receipt step opens the shell's own upload (shellUpload, read above the early returns).
  const goReceipts = () => {
    captureSetup('onboarding_setup_step_started', { step: 'receipts' })
    if (shellUpload) shellUpload.pick()
    else router.push(inboxPageHref)
  }
  // bokföring.ai: the AI step leads to our own page, where the person picks
  // Claude, ChatGPT or Grok and reads its steps with our address (never
  // straight into another site's box).
  const aiStarted = () => captureSetup('onboarding_setup_step_started', { step: 'claude' })
  // Skipping is the user's own preference (ui_state), so any member may.
  // Without a company id (outside a CompanyProvider) there is nothing to key
  // it on and the step offers no skip.
  const skipStep = companyId
    ? (step: SkippableSetupStep) => {
        if (skipped.includes(step)) return
        const next = [...skipped, step]
        setSkipped(next)
        persistUiState({ setup_skipped: { [companyId]: next } })
        captureSetup('onboarding_setup_step_skipped', { step })
      }
    : undefined
  const skippedNote = <span>{t('step_skipped')}</span>
  const providerName = (provider: ProviderName) => PROVIDER_DISPLAY_NAMES[provider] ?? provider
  // Where the move stopped, in one sentence: the login at the old system, or its SIE file.
  const moveSentence = !unfinishedMove
    ? null
    : unfinishedMove.step === 'provider' && unfinishedMove.provider
      ? t('step_books_move_login', { provider: providerName(unfinishedMove.provider) })
      : unfinishedMove.provider
        ? t('step_books_move_file', { provider: providerName(unfinishedMove.provider) })
        : t('step_books_move_file_any')
  const dismiss = () =>
    void persist({ dismissed: true }, 'dismiss').then((updated) => {
      if (updated) captureSetup('onboarding_setup_dismissed', {})
    })

  // bokföring.ai: one step at a time, as Hem for a running company (the page is about the
  // step not yet done): Nu, the step's heading, its lines, one big button and a quiet second way; under it
  // only the thin bar of the steps, with no buttons. A step nobody can do here
  // (Skatteverket while it is not open) is not a step.
  type SetupKey = 'claude' | 'books' | 'bank' | 'skv' | 'receipts'
  const order = ([hasClaudeStep ? 'claude' : null, 'books', 'bank', hasSkatteverket && skvOpen ? 'skv' : null, hasInbox ? 'receipts' : null] as (SetupKey | null)[]).filter(
    (key): key is SetupKey => key !== null,
  )
  const doneOf: Record<SetupKey, boolean> = { claude: step5Done, books: step1Done, bank: step2Done, skv: step3Done, receipts: step4Done }
  const now = order.find((key) => !doneOf[key]) ?? null
  const quiet = cn(
    'inline-flex min-h-10 items-center text-sm text-foreground/80 underline decoration-foreground/25 underline-offset-[3px] transition-colors hover:text-strong disabled:opacity-40',
    TAP_AREA_CLASS,
  )
  const skipButton = (step: SkippableSetupStep) =>
    skipStep ? (
      <button type="button" className={quiet} onClick={() => skipStep(step)}>
        {t('step_skip')}
      </button>
    ) : null

  const view: { title: string; body: ReactNode; action: ReactNode; second: ReactNode } | null =
    proposalsWaiting > 0 && now !== null
      ? {
          // Prepared work first, as Hem's one thing and the AI's answer have it; the steps wait in the bar below.
          title: tNow('approve_title', { count: proposalsWaiting }),
          body: (
            <SentenceLines
              text={proposalNames ? `${tNow('approve_named', { names: proposalNames })} ${tNow('approve_body', { count: proposalsWaiting })}` : tNow('approve_body', { count: proposalsWaiting })}
            />
          ),
          action: (
            <Button size="lg" wrap asChild>
              <Link href="/pending">{tNow('approve_button', { count: proposalsWaiting })}</Link>
            </Button>
          ),
          second: null,
        }
      : now === 'claude'
      ? {
          title: t('now_ai_title'),
          body: <SentenceLines text={t('now_ai_body')} />,
          action: (
            <Button size="lg" wrap asChild>
              <Link href="/connect-ai" onClick={aiStarted}>
                {t('now_ai_action')}
              </Link>
            </Button>
          ),
          second: skipButton('claude'),
        }
      : now === 'books'
        ? unfinishedMove
          ? {
              title: t('now_books_resume_title'),
              body: <SentenceLines text={moveSentence ?? ''} />,
              action: (
                <Button size="lg" wrap asChild>
                  <Link
                    href={unfinishedMove.href}
                    onClick={() => captureSetup('onboarding_setup_step_started', { step: 'books', path: 'migration', resumed: unfinishedMove.step })}
                  >
                    {t('step_books_resume')}
                  </Link>
                </Button>
              ),
              second: canRecord ? (
                <button type="button" className={quiet} disabled={saving !== null} onClick={goFresh}>
                  {t('now_books_fresh')}
                </button>
              ) : null,
            }
          : {
              title: t('now_books_title'),
              body: <SentenceLines text={canRecord ? t('now_books_body') : t('now_books_body_member')} />,
              action: (
                <Button size="lg" wrap disabled={saving !== null} onClick={() => void goMigration()}>
                  {t('step_books_action')}
                </Button>
              ),
              second: canRecord ? (
                <button type="button" className={quiet} disabled={saving !== null} onClick={goFresh}>
                  {t('now_books_fresh')}
                </button>
              ) : null,
            }
        : now === 'bank'
          ? {
              title: hasBanking && bankOpen && !unfinished ? t('now_bank_title_connect') : t('now_bank_title_file'),
              body: unfinished ? (
                <BankStateLine state={unfinished} />
              ) : (
                // Passed over the AI: the person books the bank's rows, so no AI is promised to.
                <SentenceLines text={hasBanking && bankOpen ? t('step_bank_description') : claudeSkipped ? t('now_bank_body_file_self') : t('now_bank_body_file')} />
              ),
              action: (
                <Button size="lg" wrap disabled={saving !== null} onClick={goBank}>
                  {unfinished ? tBankState(`action_${unfinished.kind}`) : hasBanking && bankOpen ? t('step_bank_action') : t('step_bank_action_file')}
                </Button>
              ),
              second: linkOffered ? (
                <SendClientLink
                  trigger={(open) => (
                    <button
                      type="button"
                      className={quiet}
                      onClick={() => {
                        captureSetup('onboarding_setup_step_started', { step: 'bank', path: 'client_link' })
                        open()
                      }}
                    >
                      {tClients('connect_send_to_client')}
                    </button>
                  )}
                />
              ) : null,
            }
          : now === 'skv'
            ? {
                title: t('now_skv_title'),
                body: (
                  <>
                    <SentenceLines
                      text={ombudWaiting ? tOmbud('waiting_hint', { appName }) : skvOmbudEnabled ? t('step_skv_description_ombud', { appName }) : t('step_skv_description')}
                    />
                    {vatLine?.kind === 'date' && <span className="block">{t('step_skv_next_vat', { date: formatDateLong(vatLine.dueDate) })}</span>}
                  </>
                ),
                action: skvOmbudEnabled ? (
                  <Button
                    size="lg"
                    wrap
                    loading={ombud.linking || ombud.checking}
                    onClick={() => {
                      captureSetup('onboarding_setup_step_started', { step: 'skatteverket' })
                      void ombud.appoint()
                    }}
                  >
                    {ombudWaiting ? tOmbud('reopen') : t('step_skv_action')}
                  </Button>
                ) : (
                  <Button size="lg" wrap asChild>
                    {/* The authorize endpoint redirects off-site to Skatteverket. */}
                    {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                    <a href="/api/extensions/ext/skatteverket/authorize?return_to=/" onClick={() => captureSetup('onboarding_setup_step_started', { step: 'skatteverket' })}>
                      {t('step_skv_action')}
                    </a>
                  </Button>
                ),
                second: skipButton('skatteverket'),
              }
            : now === 'receipts'
              ? {
                  title: t('now_receipts_title'),
                  body: (
                    <SentenceLines
                      text={t(
                        inboxMailOpen
                          ? readingOpen
                            ? 'step_receipts_description'
                            : 'step_receipts_description_kept'
                          : readingOpen
                            ? 'step_receipts_description_no_mail'
                            : 'step_receipts_description_no_mail_kept',
                      )}
                    />
                  ),
                  action: (
                    // The shell's own upload: Hem's bar on a phone leaves its copy of it out (HemPhoneUpload).
                    <Button size="lg" wrap onClick={goReceipts} loading={shellUpload?.busy} data-upload-in-page={shellUpload ? '' : undefined}>
                      {shellUpload ? shellUpload.label : t('step_receipts_action')}
                    </Button>
                  ),
                  second: skipButton('receipts'),
                }
              : null

  const barLabel = t('title', { count: order.length })
  return (
    <section className={className} aria-label={barLabel}>
      {view && (
        <div className="max-w-[38rem] pt-4 md:pt-6">
          <p className="text-sm font-medium text-muted-foreground">{t('now_kicker')}</p>
          <h2 className="mt-1.5 text-xl font-semibold leading-snug tracking-[-0.01em] text-strong text-balance">{view.title}</h2>
          <div className="mt-2 text-base leading-relaxed text-muted-foreground text-pretty">{view.body}</div>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            {view.action}
            {view.second}
          </div>
        </div>
      )}
      <HemProgress
        title={barLabel}
        label={barLabel}
        // Which step this is, said in words where the names under the bar do not fit (boss, 25 Dec: "1 av 4: AI").
        // Where they fit (four names fit a phone) it is not said again: the bold name under the bar says it.
        where={now ? t('bar_now', { n: order.indexOf(now) + 1, count: order.length, step: t(`bar_${now}`) }) : undefined}
        line=""
        steps={order.map((key) => {
          const state = doneOf[key] ? 'done' : key === now ? 'now' : 'later'
          const label = t(`bar_${key}`)
          // A step passed over (Hoppa över) is not done: grey on the bar, and said so.
          const passedOver = (key === 'claude' && claudeSkipped) || (key === 'receipts' && receiptsSkipped) || (key === 'skv' && skvSkipped)
          return {
            key,
            label,
            state,
            share: doneOf[key] ? 1 : 0,
            skipped: passedOver,
            spoken: passedOver ? tNow('progress_spoken_skipped', { step: label }) : tNow(`progress_spoken_${state}`, { step: label }),
          }
        })}
      />
      {canRecord && (
        <button type="button" disabled={saving !== null} onClick={dismiss} className={cn(quiet, 'mt-10 text-muted-foreground')}>
          {t('now_hide')}
        </button>
      )}
      <OtherCompaniesLine />
    </section>
  )
}

/**
 * The person's other companies from their BankID (CompanyContext.offeredCompanies),
 * named once under the getting-started steps: inside the app, after the first
 * company's onboarding, never in the journey itself. "Lägg till" opens the
 * BankID picker, which lists them all. Nothing when there are none.
 */
function OtherCompaniesLine() {
  const t = useTranslations('initial_setup')
  const offered = useCompanyOptional()?.offeredCompanies ?? []
  if (offered.length === 0) return null
  const [first, second] = offered.map((company) => company.legalName)
  const text =
    offered.length === 1
      ? t('other_companies_one', { a: first })
      : offered.length === 2
        ? t('other_companies_two', { a: first, b: second })
        : t('other_companies_more', { a: first, b: second, rest: offered.length - 2 })
  return (
    <p className="mt-3 border-t-hairline pt-3 text-xs leading-5 text-muted-foreground">
      {text}{' '}
      <Link
        href={ADD_COMPANY_HREF}
        className="underline decoration-foreground/25 underline-offset-[3px] transition-colors hover:text-foreground"
      >
        {t('other_companies_add')}
      </Link>
    </p>
  )
}

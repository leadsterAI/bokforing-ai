'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { createCompanyFromOnboarding } from '@/lib/company/actions'
import { isNextRedirect } from '@/lib/navigation/next-redirect'
import { computeFiscalPeriod } from '@/lib/company/compute-fiscal-period'
import { getErrorMessage } from '@/lib/errors/get-error-message'
import { companyLaw, creatableEntityTypes, fiscalYearLockedToCalendar, usesPersonnummerAsOrgNumber } from '@/lib/company/entity-type'
import { formatOrgNumberDisplay, normalizeOrgNumber, orgNumberKey, swedishNumberKind } from '@/lib/invariants/org-number'
import { deriveSwedishVatNumber, vatRegisteredWithoutOrgNumber } from '@/lib/vat/vat-number'
import { fiscalYearStartMonthFor } from '@/lib/company/fiscal-year'
import { checkPeriodDuration } from '@/lib/bookkeeping/validate-period-duration'
import { todayIsoStockholm } from '@/lib/dates/iso'
import {
  answersFromRegister,
  defaultAccountingMethod,
  firstYearFromRegistration,
  firstYearWithStartMonth,
  fiscalYearAround,
  registerSnapshot,
  type QuickField,
  type QuickSettings,
} from '@/lib/register/answers'
import { REGISTER_SEARCH_MIN_CHARS, type RegisterCompany, type RegisterHit, type RegisterLookup, type RegisterSearch } from '@/lib/register/types'
import type { AccountingMethod, EntityType, MomsPeriod } from '@/types'
import { StandalonePage, StandaloneHeading, STANDALONE_LINK_CLASS } from '@/components/standalone/StandalonePage'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FIELD_CLASS, FIELD_LINE_CLASS } from '@/components/ui/field-classes'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { existingCompanyMatch, type ExistingCompany } from '@/lib/onboarding-journey/duplicate-gate'
import { performCompanySwitch } from '@/lib/company/switch-client'
import { OnboardingSignOut } from '@/components/onboarding/OnboardingSignOut'
import { SourceCodeFooter } from '@/components/branding/SourceCodeFooter'
import { PrefetchWhenIdle } from '@/components/system/PrefetchWhenIdle'
import './quickstart.css'
import ByraClientQuestion from '@/components/onboarding/journey/ByraClientQuestion'
import { readDraft, writeDraft, writeViewCookie, type QuickDraft, type QuickLayout } from './quickstart-draft'
import { formFromNumber, formsForNumber, looksLikeNumber, mayGrowLonger, numberText } from './quick-input'
import { SentenceLines } from '@/components/ui/sentence-lines'
import { useServerMarkup } from '@/lib/hooks/use-server-markup'

/**
 * The way in (20 Dec 2026): one question, then one screen, then Hem.
 *
 * Ask: "Organisationsnummer eller företagsnamn". A whole number is looked up
 * at once; a name lists the register's companies to pick from. Review: what
 * the register knows, as rows that can each be changed in place, the
 * questions only it could not answer, and one button that creates the company
 * and opens Hem. The old books, the bank and Skatteverket are Hem's checklist,
 * never a gate before it.
 *
 * Without a register here (no key), the same screen asks for what a register
 * would have filled. An enskild firma's org number is the owner's
 * personnummer: it is sent in a POST body only and never put in the address.
 */

type Phase = 'ask' | 'review'
type Source = QuickDraft['source']

const FORM_KEY: Record<EntityType, string> = {
  aktiebolag: 'form_ab',
  enskild_firma: 'form_ef',
  ideell_forening: 'form_ideell',
  ekonomisk_forening: 'form_ekonomisk',
  bostadsrattsforening: 'form_brf',
}

/** The forms the picker offers where the number does not decide: most new companies are one of these. */
const COMMON_FORMS: readonly EntityType[] = ['aktiebolag', 'enskild_firma']

const MONTHS_SV = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december']

/** The standalone pages' text link, with a 40 px tap on a touch screen (theirs is 36). */
const LINK_CLASS = cn(STANDALONE_LINK_CLASS, 'pointer-coarse:py-2.5')

async function postRegister<T>(body: unknown, signal?: AbortSignal): Promise<T | null> {
  try {
    const res = await fetch('/api/onboarding/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
      cache: 'no-store',
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    // Offline, aborted by a newer search, or an answer that is not JSON: the
    // screen asks by hand, as with no register at all (null).
    return null
  }
}

/** A choice of two or three, as one row of buttons (a radio group). */
function Choice<T extends string>({
  value,
  options,
  onChange,
  label,
  name,
}: {
  value: T | null | undefined
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
  name: string
}) {
  return (
    <div role="radiogroup" aria-label={label} data-choice={name} className="inline-flex w-fit max-w-full flex-wrap gap-1 rounded-lg bg-secondary/60 p-0.5">
      {options.map((option) => {
        const on = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={on}
            data-form-choice={name === 'entity_type' ? option.value : undefined}
            data-default={on ? '' : undefined}
            onClick={() => onChange(option.value)}
            className={cn(
              'h-8 rounded-md px-3 text-[13px] font-medium transition-[background-color,box-shadow,color,transform] duration-150 pointer-coarse:min-h-10 pointer-coarse:min-w-10',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-1 focus-visible:ring-offset-background',
              // A press answers as the app's buttons do (active: mirrors hover:, which a touch screen never shows).
              on
                ? 'bg-control text-strong shadow-raised'
                : 'text-foreground/75 hover:bg-control/60 hover:text-strong active:scale-[0.97] active:bg-control/60 active:text-strong active:duration-100 motion-reduce:active:scale-100',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

/**
 * One row: its name, the value as text and Ändra, or the control while it is
 * open, on one line at every width (a narrower name column on a phone), so
 * the whole screen is short. An unanswered question carries its name in ink
 * and shows its control at once.
 */
function Row({
  label,
  value,
  open,
  onOpen,
  changeLabel,
  ask,
  note,
  children,
  testId,
  reserve,
}: {
  label: string
  value?: ReactNode
  open: boolean
  onOpen?: () => void
  changeLabel?: string
  ask?: string
  note?: ReactNode
  children?: ReactNode
  testId: string
  /** The row's height as it was drawn before a reload, held until the tab's copy fills it in. */
  reserve?: number
}) {
  const showControl = open || !!ask
  return (
    <div
      data-row={testId}
      data-ask={ask ? testId : undefined}
      data-open={showControl ? '' : undefined}
      style={reserve ? { minHeight: reserve } : undefined}
      className="grid grid-cols-[6.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-t-hairline py-2 first:border-t-0 sm:grid-cols-[10.5rem_minmax(0,1fr)_auto] sm:py-2.5"
    >
      <p
        className={cn(
          'text-[13px] leading-5',
          ask ? 'font-medium text-strong' : 'text-muted-foreground',
          // Beside a control the name stands at its first line, not in the middle of a tall editor.
          showControl && 'self-start pt-1.5 pointer-coarse:pt-2.5',
        )}
      >
        {ask ?? label}
      </p>
      {showControl ? (
        <div className="col-span-2 min-w-0 self-start">{children}</div>
      ) : (
        <>
          <div className="min-w-0 text-[13px] leading-5 text-strong [overflow-wrap:anywhere]">{value}</div>
          <div className="min-w-0">
            {onOpen && (
              <Button type="button" variant="ghost" className="-mr-2 text-muted-foreground" onClick={onOpen}>
                {changeLabel}
              </Button>
            )}
          </div>
        </>
      )}
      {note && <p className="col-span-2 col-start-2 text-[12px] leading-5 text-muted-foreground">{note}</p>}
    </div>
  )
}

/** A value still on its way from the register: a quiet bar where the text will be. */
const WAIT = <span aria-hidden="true" className="inline-block h-3 w-28 rounded-sm bg-secondary/80 align-middle" />

/** The company's name still on its way: a wider bar in the heading's line. */
const TITLE_WAIT = <span aria-hidden="true" className="inline-block h-4 w-48 max-w-full rounded-sm bg-secondary/80 align-middle" />
/** The already-have-it stop as a reload's first paint draws it, before this tab's copy names the company. */
const DUP_PICTURED: ExistingCompany[] = [{ id: 'pictured', name: '', role: '', createdAt: null }]

/** A kept draft's stop companies in the check's answer shape, so existingCompanyMatch vets them the same way. */
function keptCompanies(kept: unknown): unknown[] {
  if (!Array.isArray(kept)) return []
  return kept.map((entry) => {
    if (!entry || typeof entry !== 'object') return null
    const { id, name, role, createdAt } = entry as Partial<ExistingCompany>
    return { id, name, role, created_at: createdAt }
  })
}

/**
 * The settings with a new form and what follows from it, wherever the form
 * changes (its own choice, or a number that settles it): a form bound to the
 * calendar starts its year in January and ends a first year on 31 December;
 * the bokföringsmetod follows the form unless the person chose one.
 */
function withForm(s: QuickSettings, form: EntityType | undefined, methodChosen: boolean, company: RegisterCompany | null): QuickSettings {
  const next: QuickSettings = { ...s, entity_type: form }
  if (!form) return next
  if (fiscalYearLockedToCalendar(form)) {
    next.fiscal_year_start_month = fiscalYearStartMonthFor(next)
    // A first year the calendar rule refuses (the one rule every door reads:
    // it must end on 31 December, after its start, within 18 months) ends on
    // the 31 December of its start year.
    const end = next.first_year_end
    if (
      next.is_first_fiscal_year &&
      next.first_year_start &&
      (!end || checkPeriodDuration(next.first_year_start, end, { isFirstPeriod: true, calendarYearOnly: true }) !== null)
    ) {
      next.first_year_end = firstYearWithStartMonth(next.first_year_start, 1).end
    }
  }
  if (!methodChosen || !next.accounting_method) next.accounting_method = defaultAccountingMethod(form, company?.revenueSek, company?.revenueBand)
  return next
}

/** Goes on to Hem as soon as it is drawn (after the byrå question's answer). */
function GoHem({ go }: { go: () => void }) {
  useEffect(() => {
    go()
  }, [go])
  return null
}

const NO_FILES: readonly string[] = []

export default function QuickStart({
  teamId,
  owner,
  registerReady,
  pendingInvite = false,
  backHref = null,
  mode = 'first',
  initialOrgNumber,
  initialEntityType,
  initialLegalName,
  resume = null,
  nonce,
  prefetch = NO_FILES,
}: {
  teamId: string
  /** The signed-in person: the answers kept in the tab are theirs only. */
  owner: string
  /** A register is set up here (the key is on the server): names are searched and numbers looked up. */
  registerReady: boolean
  /** The person has an invitation waiting: say where it leads before they make a company of their own. */
  pendingInvite?: boolean
  /** Where Tillbaka leads: the company the person already has, else nowhere (no link). */
  backHref?: string | null
  /** 'add': Lägg till företag from inside the app, where leaving the account is not this page's business. */
  mode?: 'first' | 'add'
  /** A company picked before this page (the BankID list): its number is looked up at once, never put in the address. */
  initialOrgNumber?: string
  initialEntityType?: EntityType
  initialLegalName?: string
  /** The server saw the review open in this tab before a reload: it draws the rows at once, the tab's copy fills them. */
  resume?: QuickLayout | null
  /** This request's CSP nonce, for the one line of script that sets the scroll place on a reload. */
  nonce?: string
  /** Hem's files (lib/navigation/page-files), fetched while the person answers. */
  prefetch?: readonly string[]
}) {
  const t = useTranslations('quickstart')
  const router = useRouter()
  /** The review's picture last written to the cookie by this tab (null: this tab has none). */
  const layoutRef = useRef<QuickLayout | null>(null)
  /** The kept copy goes: this tab's answers and the cookie's picture of them. */
  const forget = useCallback(() => {
    layoutRef.current = null
    writeDraft(mode, null)
    writeViewCookie(mode, false)
  }, [mode])
  // Into Hem: the kept copy (the byrå question's) goes first.
  const goHem = useCallback(() => {
    forget()
    router.push('/')
  }, [router, forget])
  // A company picked before this page (the BankID list) is drawn as its
  // review on the first paint, as is a review open before a reload.
  const pickKey = initialOrgNumber ? normalizeOrgNumber(initialOrgNumber) : null
  const [phase, setPhase] = useState<Phase>(resume || pickKey ? 'review' : 'ask')
  const [text, setText] = useState('')
  const [askError, setAskError] = useState<string | null>(null)
  const [hits, setHits] = useState<RegisterHit[]>([])
  const [active, setActive] = useState(-1)
  // The company under the pointer: tinted as the arrow keys' mark is, but never
  // taken by Enter (that stays the arrow keys' or the exact name's).
  const [pointed, setPointed] = useState(-1)
  const [noHits, setNoHits] = useState(false)
  const searchOff = useRef(!registerReady)
  // The last name the register answered for, and how: a name it knows no
  // company by says so on the review (name_not_found).
  const lastSearch = useRef<{ text: string; found: boolean } | null>(null)
  // The review's Org.nr row waits for a pause in the typing before it asks the register.
  const orgLookupTimer = useRef<number | null>(null)
  const [source, setSource] = useState<Source>(resume || (pickKey && registerReady) ? 'pending' : 'manual')
  const [company, setCompany] = useState<RegisterCompany | null>(null)
  const [settings, setSettings] = useState<QuickSettings>(() =>
    pickKey
      ? {
          org_number: pickKey,
          ...(initialEntityType || formFromNumber(pickKey) ? { entity_type: initialEntityType ?? formFromNumber(pickKey) ?? undefined } : {}),
          ...(initialLegalName ? { company_name: initialLegalName } : {}),
        }
      : resume?.seat
        ? { entity_type: 'aktiebolag' }
        : {},
  )
  const [fromRegister, setFromRegister] = useState<QuickField[]>(resume?.salaries ? ['employer'] : [])
  const [periodBasis, setPeriodBasis] = useState<'revenue' | 'default'>('default')
  const [openRows, setOpenRows] = useState<Set<string>>(new Set())
  const touched = useRef<Set<keyof QuickSettings>>(new Set())
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [showMissing, setShowMissing] = useState(false)
  const lookupAbort = useRef<AbortController | null>(null)
  /** A review opened from a name or without a number asks for the number on the screen, as an optional row. */
  const [orgAsked, setOrgAsked] = useState(!!resume?.orgRow)
  const [orgDraft, setOrgDraft] = useState('')
  const [orgError, setOrgError] = useState<string | null>(null)
  /** The number that last opened the review by itself (see the auto-lookup below). */
  const autoLooked = useRef<string | null>(null)
  /** Companies the person already has with this number: opening one beats a second, empty copy. */
  const [dup, setDup] = useState<ExistingCompany[] | null>(null)
  const [dupAck, setDupAck] = useState(false)
  /** The companies the person was shown and chose a separate copy beside: the server asks again about any other. */
  const [dupBeside, setDupBeside] = useState<string[]>([])
  const [dupOpening, setDupOpening] = useState<string | null>(null)
  const [dupFailed, setDupFailed] = useState(false)
  /** The number the last duplicate check was for: an answer for an older one is dropped. */
  const dupFor = useRef<string | null>(null)
  /** Set when the server asks whether the new company is a client of the person's byrå. */
  // On a reload while it waited, drawn at once (its words fill in from the tab's copy).
  const [byraAsk, setByraAsk] = useState<{ companyId: string; byraName: string } | null>(resume?.byra ? { companyId: '', byraName: '' } : null)
  const today = useMemo(() => todayIsoStockholm(), [])

  const set = useCallback(<K extends keyof QuickSettings>(key: K, value: QuickSettings[K]) => {
    touched.current.add(key)
    setSettings((s) => ({ ...s, [key]: value }))
  }, [])
  const openRow = (row: string) => setOpenRows((rows) => new Set(rows).add(row))

  /** Whether the person already has a company with this number (the number in the body, never the address). */
  const checkDup = useCallback((key: string, signal?: AbortSignal) => {
    dupFor.current = key
    void fetch('/api/company/check-org-number', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ org_number: key }),
      signal,
    })
      .then(async (res) => {
        if (!res.ok || signal?.aborted || dupFor.current !== key) return
        const { data } = await res.json()
        if (dupFor.current !== key) return
        setDup(existingCompanyMatch(key, data?.companies)?.companies ?? null)
      })
      .catch(() => {}) // a failed check only leaves out the "you already have it" stop: the company is made as asked
  }, [])

  /** The review gets its own step in the browser's history: Back returns to the question. Same address. */
  const pushReview = useCallback(() => {
    if (window.history.state?.quickstart === 'review') return
    window.history.pushState({ ...window.history.state, quickstart: 'review' }, '')
  }, [])

  /** Open the review for a number: what it settles at once, then the register's answer as it lands. */
  const startLookup = useCallback(
    (key: string, name?: string, answered?: RegisterLookup) => {
      lookupAbort.current?.abort()
      const controller = new AbortController()
      lookupAbort.current = controller
      // Back on the question with this number in the field, it is not looked up again by itself.
      autoLooked.current = key
      touched.current = new Set()
      const form = formFromNumber(key)
      setSettings({ org_number: key, ...(form ? { entity_type: form } : {}), ...(name ? { company_name: name } : {}) })
      setFromRegister([])
      setCompany(null)
      setOpenRows(new Set())
      setShowMissing(false)
      setSubmitError(null)
      setHits([])
      setPhase('review')
      setDup(null)
      setDupAck(false)
      setDupBeside([])
      setDupFailed(false)
      setOrgAsked(false)
      pushReview()
      checkDup(key, controller.signal)
      // No register here: the screen asks at once for what one would fill.
      if (!registerReady) {
        setSource('manual')
        return
      }
      setSource('pending')
      // An answer already in hand (the review's Org.nr row asked) is applied as it would land.
      const asked = answered
        ? Promise.resolve<RegisterLookup | { status: 'invalid' } | null>(answered)
        : postRegister<RegisterLookup | { status: 'invalid' }>({ kind: 'lookup', orgNumber: key }, controller.signal)
      void asked.then((answer) => {
        if (controller.signal.aborted) return
        if (!answer || answer.status === 'invalid') return setSource('unavailable')
        if (answer.status === 'not_found') return setSource('not_found')
        if (answer.status === 'unavailable') {
          if (answer.reason === 'not_configured') searchOff.current = true
          // No register, or one that does not look up this kind of number (a
          // personnummer at SCB): the screen asks by hand, as without one.
          return setSource(answer.reason === 'not_configured' || answer.reason === 'not_supported' ? 'manual' : 'unavailable')
        }
        const found = answersFromRegister(answer.company, today)
        // What the person changed while the answer was on its way stays.
        setSettings((s) => {
          const next: QuickSettings = { ...found.settings }
          for (const k of touched.current) (next as Record<string, unknown>)[k] = (s as Record<string, unknown>)[k]
          return next
        })
        setCompany(answer.company)
        setFromRegister(found.fromRegister)
        setPeriodBasis(found.momsPeriodBasis)
        setSource('found')
      })
    },
    [today, registerReady, pushReview, checkDup],
  )

  /** Puts a kept draft back on the screen. */
  const applyDraft = useCallback(
    (draft: QuickDraft) => {
      touched.current = new Set(draft.touched as (keyof QuickSettings)[])
      setText(draft.text)
      setSettings(draft.settings)
      setFromRegister(draft.fromRegister)
      setPeriodBasis(draft.periodBasis)
      setCompany(draft.company)
      setOpenRows(new Set(draft.openRows))
      setDupAck(draft.dupAck)
      setDupBeside(Array.isArray(draft.dupBeside) ? draft.dupBeside.filter((id) => typeof id === 'string') : [])
      // The stop the tab showed comes back at once (the check below confirms it).
      const keptDup = !draft.dupAck && draft.settings.org_number ? existingCompanyMatch(draft.settings.org_number, keptCompanies(draft.dup)) : null
      if (keptDup) setDup(keptDup.companies)
      setOrgAsked(!!draft.orgAsked)
      setOrgDraft(draft.orgDraft ?? '')
      setSource(draft.source === 'pending' ? 'manual' : draft.source)
      setPhase('review')
      // The byrå question's place may have been drawn from the cookie, which
      // another tab can have written: this tab's own copy decides.
      setByraAsk(draft.byra ?? null)
      if (draft.byra) return
      const org = draft.settings.org_number
      if (org) autoLooked.current = org
      if (org && !draft.dupAck) checkDup(org)
      // A lookup the reload cut off runs again.
      if (draft.source === 'pending' && org) startLookup(org, draft.settings.company_name ?? undefined)
    },
    [checkDup, startLookup],
  )

  // A reload finds the review as it was. The server already drew its rows
  // (the cookie said it was open); the values come from this tab's copy.
  const [hydrated, setHydrated] = useState(false)
  // The reload's scroll script renders only on the server and while hydrating: a page
  // reached by a move in the app never runs it, and React warns about such a script.
  const serverMarkup = useServerMarkup()
  const restoreRan = useRef(false)
  useEffect(() => {
    if (restoreRan.current) return
    restoreRan.current = true
    const draft = readDraft(mode, owner)
    // A pick is used once: it leaves the address before the review takes its
    // own step in the history, so a reload or Back never brings it back over
    // what the person did since (Byt företag, another number).
    if (pickKey) {
      const url = new URL(window.location.href)
      url.searchParams.delete('pick')
      url.searchParams.delete('org_number')
      // A state of our own (null), so Next's router takes the new address
      // as well (with its own state it keeps the old one and posts back to it).
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
    }
    // A company picked before this page (the BankID list) opens its review;
    // a reload of that review keeps what was changed in it.
    if (draft && (!pickKey || draft.settings.org_number === pickKey)) {
      applyDraft(draft)
      // This tab's own place, once its rows are drawn (the cookie's may be another tab's).
      if (typeof draft.scroll === 'number') {
        const place = draft.scroll
        window.requestAnimationFrame(() => {
          const panel = document.querySelector<HTMLElement>('[data-quickstart]')
          if (panel && Math.abs(panel.scrollTop - place) > 1) panel.scrollTop = place
        })
      }
    } else if (pickKey) {
      setByraAsk(null)
      startLookup(pickKey, initialLegalName)
      if (initialEntityType) setSettings((s) => ({ ...s, entity_type: s.entity_type ?? initialEntityType }))
    } else if (phase === 'review') {
      // The review was open in another tab: this one starts at the question.
      setPhase('ask')
      setSource('manual')
      setSettings({})
      setFromRegister([])
      setOrgAsked(false)
      setByraAsk(null)
    }
    setHydrated(true)
  }, [mode, owner, pickKey, initialLegalName, initialEntityType, applyDraft, startLookup, phase])

  // Kept as it changes; gone once the review is left.
  useEffect(() => {
    if (!hydrated || byraAsk) return
    if (phase === 'review' && !submitting) {
      const panelScroll = document.querySelector('[data-quickstart]')?.scrollTop ?? 0
      writeDraft(mode, {
        at: Date.now(),
        owner,
        scroll: panelScroll,
        text,
        source,
        settings,
        fromRegister,
        periodBasis,
        company,
        openRows: [...openRows],
        touched: [...touched.current],
        dupAck,
        dupBeside,
        dup: dupAck ? null : dup,
        orgAsked,
        orgDraft,
      })
      // The rows showing their control, read from the screen just drawn.
      const open = [...document.querySelectorAll<HTMLElement>('[data-quickstart-review] [data-row][data-open]')].map((el) => el.dataset.row ?? '')
      const formRow = document.querySelector('[data-quickstart-review] [data-row="entity_type"]')
      const formFixed = !!formRow && !formRow.hasAttribute('data-open') && !formRow.querySelector('button')
      const heights: Record<string, number> = {}
      for (const el of document.querySelectorAll<HTMLElement>('[data-quickstart-review] [data-row]')) {
        heights[el.dataset.row ?? ''] = el.getBoundingClientRect().height
      }
      const layout = {
        orgRow: orgAsked,
        seat: settings.entity_type != null && companyLaw(settings.entity_type) === 'ABL',
        salaries: fromRegister.includes('employer'),
        formFixed,
        byra: false,
        // The plain stop of a form that cannot be set up here: a reload draws it, not the rows.
        stop: !!document.querySelector('[data-quickstart-form-stop]'),
        // The already-have-it stop, the same way.
        dup: !!document.querySelector('[data-quickstart-dup]'),
        open,
        heights,
        scroll: panelScroll,
      }
      layoutRef.current = layout
      writeViewCookie(mode, true, layout)
    } else if (phase === 'ask') {
      // At the question, this tab keeps nothing; the cookie is cleared when
      // it still pictures a review (not again at every letter typed).
      layoutRef.current = null
      writeDraft(mode, null)
      if (/(?:^|;\s*)qs_view=review/.test(document.cookie)) writeViewCookie(mode, false)
    }
  }, [hydrated, byraAsk, phase, submitting, mode, owner, text, source, settings, fromRegister, periodBasis, company, openRows, dupAck, dupBeside, dup, orgAsked, orgDraft])

  // Where the review's panel stands goes in the cookie (and this tab's copy)
  // as it moves, so a reload is set at the same place before its first paint
  // (the panel scrolls by itself, which no browser restores).
  useEffect(() => {
    if (!hydrated || phase !== 'review' || byraAsk) return
    const panel = document.querySelector<HTMLElement>('[data-quickstart]')
    if (!panel) return
    let timer = 0
    const onScroll = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        // Nothing once the copy is gone (Till Hem pressed, the review left).
        if (!layoutRef.current) return
        layoutRef.current = { ...layoutRef.current, scroll: panel.scrollTop }
        writeViewCookie(mode, true, layoutRef.current)
        const kept = readDraft(mode, owner)
        if (kept) writeDraft(mode, { ...kept, scroll: panel.scrollTop })
      }, 150)
    }
    panel.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.clearTimeout(timer)
      panel.removeEventListener('scroll', onScroll)
    }
  }, [hydrated, phase, byraAsk, mode, owner])

  // The browser's Back from the review returns to the question.
  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      if (event.state?.quickstart === 'review') {
        const draft = readDraft(mode, owner)
        if (draft) applyDraft(draft)
        return
      }
      // The company is made and the byrå question waits: Back leaves it as it
      // is, with its copy (its history step lost its mark to the action).
      if (readDraft(mode, owner)?.byra) return
      // Leaving the review: the copy goes now, before the router redraws the
      // page (a redraw would otherwise put the review straight back).
      lookupAbort.current?.abort()
      forget()
      setPhase('ask')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [mode, owner, applyDraft, forget])

  const leaveReview = () => {
    lookupAbort.current?.abort()
    if (orgLookupTimer.current) window.clearTimeout(orgLookupTimer.current)
    if (window.history.state?.quickstart === 'review') window.history.back()
    else setPhase('ask')
  }

  const startByName = (name: string) => {
    touched.current = new Set()
    // A name that ends in AB (or says aktiebolag) is one: the form is not asked.
    const named = /(^|\s)(ab|aktiebolag)\.?$/i.test(name.trim()) && creatableEntityTypes().includes('aktiebolag')
    setSettings({ company_name: name.trim(), ...(named ? { entity_type: 'aktiebolag' as const } : {}) })
    setOrgAsked(true)
    setOrgDraft('')
    setOrgError(null)
    dupFor.current = null
    setDup(null)
    setDupAck(false)
    setDupBeside([])
    setDupFailed(false)
    setFromRegister([])
    setCompany(null)
    setOpenRows(new Set())
    setShowMissing(false)
    setSubmitError(null)
    setHits([])
    setSource('manual')
    setPhase('review')
    pushReview()
    askRegisterAboutName(name.trim())
  }

  // The register was asked about the name as it was typed: one it knows no
  // company by is said plainly on the review, in the person's own words
  // (review_sub_name_not_found). A name pressed on before its search
  // answered is asked once more here; leaving the review drops the answer.
  const askRegisterAboutName = (name: string) => {
    lookupAbort.current?.abort()
    if (!registerReady || searchOff.current || name.length < REGISTER_SEARCH_MIN_CHARS) return
    const known = lastSearch.current?.text === name ? lastSearch.current : null
    if (known) {
      if (!known.found) setSource('name_not_found')
      return
    }
    const controller = new AbortController()
    lookupAbort.current = controller
    void postRegister<RegisterSearch>({ kind: 'search', query: name }, controller.signal).then((answer) => {
      if (controller.signal.aborted || !answer) return
      if (answer.status === 'not_found' && !answer.soleTradersOnly) setSource((current) => (current === 'manual' ? 'name_not_found' : current))
    })
  }

  const startWithout = () => {
    lookupAbort.current?.abort()
    touched.current = new Set()
    setSettings({})
    setOrgAsked(true)
    setOrgDraft('')
    setOrgError(null)
    dupFor.current = null
    setDup(null)
    setDupAck(false)
    setDupBeside([])
    setDupFailed(false)
    setFromRegister([])
    setCompany(null)
    setOpenRows(new Set())
    setShowMissing(false)
    setSubmitError(null)
    setHits([])
    setSource('manual')
    setPhase('review')
    pushReview()
  }

  /** `fromKeys`: Enter in the field, where a company marked with the arrow keys is the one meant. */
  const submitAsk = (raw: string, fromKeys = false) => {
    setAskError(null)
    if (!raw.trim()) return
    if (looksLikeNumber(raw)) {
      const value = numberText(raw)
      const key = normalizeOrgNumber(value)
      if (!key) {
        setAskError(orgNumberKey(value) ? t('ask_invalid_check') : t('ask_invalid_length'))
        return
      }
      startLookup(key)
      return
    }
    // A listed company is taken when the name says it exactly, or when the
    // person marked it with the arrow keys. Otherwise the screen goes on with
    // the name as typed: a new company the register does not list yet, never
    // someone else's company by a guess (that would bring its number along).
    const value = raw.trim()
    const exact = hits.find((hit) => hit.name.localeCompare(value, 'sv', { sensitivity: 'base' }) === 0)
    const pick = (fromKeys && active >= 0 ? hits[active] : undefined) ?? exact
    if (pick) {
      startLookup(pick.orgNumber, pick.name)
      return
    }
    startByName(value)
  }

  // A whole number looks itself up as soon as it is typed. Back on the
  // question with that number still in the field (Byt företag, Back), it
  // waits for a change or Enter: it opened the review a moment ago.
  useEffect(() => {
    if (phase !== 'ask') return
    if (!looksLikeNumber(text)) return
    const value = numberText(text)
    if (mayGrowLonger(value)) return
    const key = normalizeOrgNumber(value)
    if (!key || key === autoLooked.current) return
    const timer = window.setTimeout(() => startLookup(key), 250)
    return () => window.clearTimeout(timer)
  }, [text, phase, startLookup])

  // A name lists the register's companies as it is typed.
  useEffect(() => {
    if (phase !== 'ask') return
    const value = text.trim()
    setNoHits(false)
    if (searchOff.current || looksLikeNumber(value) || value.length < REGISTER_SEARCH_MIN_CHARS) {
      setHits([])
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void postRegister<RegisterSearch>({ kind: 'search', query: value }, controller.signal).then((answer) => {
        if (controller.signal.aborted || !answer) return
        if (answer.status === 'found' || answer.status === 'not_found') {
          // Known only as someone's enskild firma counts as known: never "not known".
          lastSearch.current = { text: value, found: answer.status === 'found' || answer.soleTradersOnly === true }
        }
        if (answer.status === 'found') {
          setHits(answer.hits)
          setActive(-1)
          setPointed(-1)
        } else {
          setHits([])
          if (answer.status === 'unavailable' && answer.reason === 'not_configured') searchOff.current = true
          // A name known only as sole traders keeps the field's own hint (Enskild firma? Skriv ditt personnummer.).
          else if (answer.status === 'not_found' && !answer.soleTradersOnly) setNoHits(true)
        }
      })
      // Letter by letter, the register is asked once the typing pauses.
    }, 350)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [text, phase])

  const onAskKey = (e: KeyboardEvent<HTMLInputElement>) => {
    // The arrow keys go on from the row the pointer is on, and the pointer's tint gives way to theirs.
    const from = active >= 0 ? active : pointed
    if (hits.length > 0 && e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((from + 1) % hits.length)
      setPointed(-1)
    } else if (hits.length > 0 && e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(from <= 0 ? hits.length - 1 : from - 1)
      setPointed(-1)
    } else if (e.key === 'Escape') {
      setHits([])
      setActive(-1)
      setPointed(-1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      submitAsk(text, true)
    }
  }

  /* ── the review ─────────────────────────────────────────────── */

  const form = settings.entity_type ?? null
  const personOwned = !!form && usesPersonnummerAsOrgNumber(form)
  const calendarOnly = !!form && fiscalYearLockedToCalendar(form)
  const pending = source === 'pending'
  const known = (field: QuickField) => fromRegister.includes(field)
  // A row drawn open: opened with Ändra, or (on a reload, until the tab's
  // copy is read) open as it was, so the server's picture has its height.
  const isOpen = (row: string) => openRows.has(row) || (!hydrated && !!resume?.open.includes(row))
  const reserve = (row: string) => (!hydrated && resume ? resume.heights[row] : undefined)
  const unsupportedForm = source === 'found' && company && !company.entityType ? company.legalFormName : null

  // Defaults the register cannot give, filled in once the form is known.
  useEffect(() => {
    if (phase !== 'review' || pending) return
    setSettings((s) => {
      const next = { ...s }
      if (next.entity_type && !touched.current.has('accounting_method') && !next.accounting_method) {
        next.accounting_method = defaultAccountingMethod(next.entity_type, company?.revenueSek, company?.revenueBand)
      }
      if (next.entity_type && next.fiscal_year_start_month === undefined) next.fiscal_year_start_month = 1
      if (next.entity_type && fiscalYearLockedToCalendar(next.entity_type)) next.fiscal_year_start_month = 1
      if (next.vat_registered && !next.moms_period) next.moms_period = 'quarterly'
      return next
    })
  }, [phase, pending, form, company])

  // A name the register did not give is typed here: the field opens and stays
  // open while it is typed (it closed after the first letter when its
  // openness followed the name being empty).
  useEffect(() => {
    if (phase === 'review' && !pending && !settings.company_name?.trim()) {
      setOpenRows((rows) => (rows.has('company_name') ? rows : new Set(rows).add('company_name')))
    }
  }, [phase, pending, settings.company_name])

  // The field the person typed in leaves with the ask screen: keyboard focus
  // goes to the review's heading (unless a field there took it), so Tab goes
  // on through the rows instead of starting at the page's end.
  const reviewRef = useRef<HTMLDivElement>(null)
  const stopShown = !!dup && !dupAck
  useEffect(() => {
    if (phase !== 'review') return
    const frame = window.requestAnimationFrame(() => {
      const root = reviewRef.current
      // The already-have-it stop hides the rows, the name field with them.
      const focusVisible = root?.contains(document.activeElement) && (document.activeElement as HTMLElement).getClientRects().length > 0
      if (!root || focusVisible) return
      const heading = root.querySelector<HTMLElement>('h1')
      if (!heading) return
      heading.tabIndex = -1
      // A place to stand, not a control: no ring around the heading.
      heading.style.outline = 'none'
      heading.focus({ preventScroll: true })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [phase, stopShown])

  const missing: string[] = []
  if (!settings.company_name?.trim()) missing.push('company_name')
  if (!form) missing.push('entity_type')
  if (settings.f_skatt === undefined) missing.push('f_skatt')
  if (settings.vat_registered === undefined) missing.push('vat_registered')

  const go = async () => {
    setSubmitError(null)
    // A number typed in its row that is not a whole, valid one stops here:
    // it would otherwise be left out without a word.
    const typedNumber = orgAsked ? orgDraft.trim() : ''
    if (typedNumber && !normalizeOrgNumber(numberText(typedNumber))) {
      const value = numberText(typedNumber)
      setOrgError(orgNumberKey(value) ? t('ask_invalid_check') : t('ask_invalid_length'))
      document.querySelector('[data-row="org_number"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    if (missing.length > 0 || unsupportedForm || noFormFits) {
      setShowMissing(true)
      const first = document.querySelector(`[data-row="${missing[0] ?? 'entity_type'}"]`)
      first?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    if (form && allowedForms && !allowedForms.includes(form)) {
      setSubmitError(usesPersonnummerAsOrgNumber(form) ? t('err_form_not_person') : t('err_form_person'))
      return
    }
    if (vatRegisteredWithoutOrgNumber(settings.vat_registered, settings.org_number)) {
      setSubmitError(t('err_vat_orgnr'))
      return
    }
    const finalSettings: QuickSettings = {
      ...settings,
      company_name: settings.company_name?.trim(),
      vat_number: settings.vat_registered ? (deriveSwedishVatNumber(settings.org_number) ?? undefined) : undefined,
      moms_period: settings.vat_registered ? (settings.moms_period ?? 'quarterly') : null,
      // Over 40 miljoner (from the register's revenue) only while the period stays monthly
      // and the company is momsregistrerad, as the settings require (SETTINGS_VAT_40M_REQUIRES_MONTHLY).
      vat_taxable_base_over_40m: Boolean(settings.vat_registered && settings.moms_period === 'monthly' && settings.vat_taxable_base_over_40m),
      accounting_method: settings.accounting_method ?? defaultAccountingMethod(form),
      fiscal_year_start_month: calendarOnly ? 1 : (settings.fiscal_year_start_month ?? 1),
    }
    if (!finalSettings.is_first_fiscal_year) {
      delete finalSettings.first_year_start
      delete finalSettings.first_year_end
    }
    const period = computeFiscalPeriod(finalSettings as Record<string, unknown>)
    if (period.error) {
      setSubmitError(t('err_period'))
      return
    }
    setSubmitting(true)
    try {
      const result = await createCompanyFromOnboarding({
        teamId,
        settings: finalSettings as Record<string, unknown>,
        fiscalPeriod: { startDate: period.startStr, endDate: period.endStr, name: period.periodName },
        ticLookup: company ? registerSnapshot(company) : null,
        skipBooksGate: true,
        besideCompanyIds: dupAck ? dupBeside : [],
        // Made: Hem comes back in this answer (the action's redirect).
        goHome: true,
      })
      // The person already has it, made since the number was checked (another
      // tab, a first press whose answer was lost) or after a reload: the
      // already-have-it stop takes over, nothing was created.
      const existing = result.error === 'company_exists' && finalSettings.org_number
        ? existingCompanyMatch(finalSettings.org_number, result.existingCompanies)
        : null
      if (existing) {
        dupFor.current = finalSettings.org_number ?? null
        setDup(existing.companies)
        setDupAck(false)
        setDupBeside([])
        setSubmitting(false)
        return
      }
      if (result.error || !result.companyId) {
        if (result.error === 'Unauthorized') {
          // Signed out meanwhile: back to this page after signing in, the answers kept in the tab.
          window.location.assign(`/login?next=${encodeURIComponent(mode === 'add' ? '/companies/new' : '/onboarding')}`)
          return
        }
        setSubmitError(getErrorMessage(result.error ?? null, { fallback: t('err_generic') }))
        setSubmitting(false)
        return
      }
      // A byrå's owner is asked once whether the company is one of the
      // byrå's clients (as the old journey's last screen did), then Hem. The
      // question is kept in the tab until it is answered, so a reload asks it again.
      if (result.byraQuestion) {
        const byra = { companyId: result.companyId, byraName: result.byraQuestion.byraName }
        writeDraft(mode, { at: Date.now(), owner, text, source, settings: finalSettings, fromRegister, periodBasis, company, openRows: [], touched: [], dupAck, dupBeside, byra })
        writeViewCookie(mode, true, { orgRow: false, seat: false, salaries: false, formFixed: false, byra: true, open: [], heights: {}, scroll: 0 })
        setByraAsk(byra)
        return
      }
      forget()
      // Into the app without reloading it. The action set the new company
      // active; the dashboard is not mounted on this page, so Hem is drawn
      // fresh from the server once (a refresh beside it asked for it twice).
      // Only reached if the action answered without going on to Hem itself.
      router.push('/')
    } catch (err) {
      // The company is made and the action went on into Hem: the router is
      // drawing Hem from the action's own answer.
      if (isNextRedirect(err)) {
        forget()
        return
      }
      setSubmitError(getErrorMessage(err, { fallback: t('err_generic') }))
      setSubmitting(false)
    }
  }

  const periodLabel = (p: MomsPeriod | null | undefined) =>
    p === 'monthly' ? t('moms_monthly') : p === 'yearly' ? t('moms_yearly') : t('moms_quarterly')
  const startMonth = settings.fiscal_year_start_month ?? 1
  const yearLabel =
    startMonth === 1 ? t('year_calendar') : t('year_broken', { from: MONTHS_SV[startMonth - 1], to: MONTHS_SV[(startMonth + 10) % 12] })
  const firstYear = settings.is_first_fiscal_year && settings.first_year_start && settings.first_year_end
  const addressText = [settings.address_line1, [settings.postal_code, settings.city].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ')
  // The number decides which forms it can belong to: a personnummer only an
  // enskild firma, a 5-number only an aktiebolag (an aktiebolag can never
  // carry a personnummer: every filing would be refused).
  const allowedForms = formsForNumber(settings.org_number)
  const formOptions = (allowedForms ?? creatableEntityTypes().filter((f) => COMMON_FORMS.includes(f) || f === form))
    .map((f) => ({ value: f, label: t(FORM_KEY[f]) }))
  // Ändra only where there is another form to pick (on a reload, until the
  // tab's copy is read, as the row was).
  const formChangeable = !hydrated && resume ? !resume.formFixed : formOptions.some((option) => option.value !== form)
  // No form that can be set up here fits the number (a förening's, a handelsbolag's).
  const noFormFits = !!allowedForms && allowedForms.length === 0
  // A company of a form this app cannot keep books for: a plain stop with the
  // way back, instead of a review of rows that could never be saved. Not for
  // a number typed in the review's own Org.nr row: that row stays where it
  // is typed, its form row says why and Till Hem waits.
  // On a reload the server's picture already holds the stop (the layout cookie's X), so it
  // never draws the rows first.
  const stopPictured = !hydrated && !!resume?.stop
  // The "you already have it" stop was showing before a reload: the server draws
  // its place (the layout cookie's D) and this tab's copy names the companies.
  const dupPictured = !hydrated && !!resume?.dup
  const formStop = stopPictured || (!pending && !orgAsked && (!!unsupportedForm || noFormFits))

  const subline =
    source === 'found'
      ? t('review_sub_found')
      : source === 'not_found'
        ? t('review_sub_not_found')
        : source === 'name_not_found'
          ? t('review_sub_name_not_found', { name: text.trim() })
        : source === 'unavailable'
          ? t('review_sub_unavailable')
          : t('review_sub_manual')

  // Under the panel, in the page's flow: leaving the account, and the source
  // the AGPL offers to everyone the service runs for.
  const below = (
    <>
      {mode === 'first' && <OnboardingSignOut className="flex flex-col items-center gap-1" />}
      <SourceCodeFooter />
    </>
  )

  // Hem's files, fetched while the person answers: first in every screen's
  // fragment, so one instance outlives the screens. The panel after it keeps
  // its place too, so React reuses it from screen to screen, as before, and
  // its entrance animation runs only once.
  const warm = <PrefetchWhenIdle files={prefetch} />

  if (byraAsk) {
    return (
      <>
      {warm}
      <div data-quickstart="" className="fixed inset-0 z-20 overflow-y-auto bg-background sm:bg-frame">
        <StandalonePage width="link" hero below={<SourceCodeFooter />}>
          <StandaloneHeading title={<span className="[overflow-wrap:anywhere]">{settings.company_name?.trim() || TITLE_WAIT}</span>} />
          <div className="mt-4 flex flex-col gap-3">
            {byraAsk.companyId ? (
              <ByraClientQuestion plain companyId={byraAsk.companyId} companyName={settings.company_name?.trim() ?? ''} byraName={byraAsk.byraName}>
                <GoHem go={goHem} />
              </ByraClientQuestion>
            ) : (
              // A reload, until the tab's copy is read: the question's place, held.
              <div aria-hidden="true" className="flex flex-col gap-3">
                <span className="block h-6">{WAIT}</span>
                <span className="block h-10">{WAIT}</span>
                <span className="block h-11" />
              </div>
            )}
          </div>
        </StandalonePage>
      </div>
      </>
    )
  }

  if (phase === 'ask') {
    const listId = 'quickstart-hits'
    return (
      <>
      {warm}
      <div data-quickstart="" className="fixed inset-0 z-20 overflow-y-auto bg-background sm:bg-frame">
        <StandalonePage width="link" hero below={below}>
          <StandaloneHeading title={t('ask_title')} sub={pendingInvite ? <SentenceLines text={t('pending_invite')} /> : undefined} />
          <form
            className="mt-5 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              submitAsk(text)
            }}
          >
            <div className="relative flex flex-col gap-2">
              <Label htmlFor="quickstart-field">{t('ask_label')}</Label>
              <Input
                id="quickstart-field"
                data-quickstart-field=""
                autoFocus
                autoComplete="off"
                spellCheck={false}
                value={text}
                placeholder={t('ask_placeholder')}
                role="combobox"
                aria-expanded={hits.length > 0}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                aria-invalid={askError ? true : undefined}
                aria-describedby={askError ? 'quickstart-ask-error' : 'quickstart-ask-hint'}
                onChange={(e) => {
                  setText(e.target.value)
                  setAskError(null)
                  // A company marked with the arrow keys belongs to the old text.
                  setActive(-1)
                  setPointed(-1)
                }}
                onKeyDown={onAskKey}
                className="h-11 text-[15px]"
              />
              {hits.length > 0 && (
                <ul
                  id={listId}
                  role="listbox"
                  aria-label={t('hits_label')}
                  onMouseLeave={() => setPointed(-1)}
                  className="flex flex-col overflow-hidden rounded-lg bg-control p-1 shadow-raised"
                >
                  {hits.map((hit, i) => (
                    <li
                      key={hit.orgNumber}
                      id={`${listId}-${i}`}
                      role="option"
                      aria-selected={i === active}
                      onMouseDown={(e) => e.preventDefault()}
                      // One tinted row: the pointer's, until the arrow keys mark one.
                      onMouseMove={() => {
                        if (i !== pointed || active >= 0) {
                          setPointed(i)
                          setActive(-1)
                        }
                      }}
                      onClick={() => startLookup(hit.orgNumber, hit.name)}
                      className={cn(
                        'flex cursor-pointer flex-col rounded-md px-2.5 py-2 text-left transition-colors duration-150 pointer-coarse:min-h-10',
                        (i === active || (active < 0 && i === pointed)) && 'bg-secondary/60',
                      )}
                    >
                      <span
                        className={cn(
                          'text-[13px] font-medium leading-5 [overflow-wrap:anywhere]',
                          // One that cannot be set up here reads quieter than one that can.
                          hit.entityType ? 'text-strong' : 'text-muted-foreground',
                        )}
                      >
                        {hit.name}
                      </span>
                      <span className="text-[12px] leading-5 text-muted-foreground">
                        {[
                          hit.city,
                          hit.entityType && usesPersonnummerAsOrgNumber(hit.entityType) ? t('form_ef') : formatOrgNumberDisplay(hit.orgNumber),
                          // A förening, a handelsbolag: said before it is picked.
                          !hit.entityType && t('hit_unsupported'),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {askError ? (
                <p id="quickstart-ask-error" role="alert" className="text-[13px] leading-5 text-destructive">
                  {askError}
                </p>
              ) : noHits ? (
                <p className="text-[13px] leading-5 text-muted-foreground">
                  <SentenceLines text={t('ask_no_hits')} />
                </p>
              ) : (
                <p id="quickstart-ask-hint" className="text-[13px] leading-5 text-muted-foreground">
                  {t('ask_ef_hint')}
                </p>
              )}
            </div>
            <Button type="submit" size="lg" className="w-full" disabled={!text.trim()}>
              {t('ask_go')}
            </Button>
          </form>
          <p className="mt-4 text-[13px] leading-5 text-muted-foreground">
            {t('ask_no_number')}{' '}
            <button type="button" className={LINK_CLASS} onClick={startWithout}>
              {t('ask_no_number_go')}
            </button>
          </p>
          {backHref && (
            <p className="mt-2 text-[13px] leading-5 text-muted-foreground">
              <a href={backHref} className={LINK_CLASS}>
                {t('back')}
              </a>
            </p>
          )}
        </StandalonePage>
      </div>
      </>
    )
  }

  const dupShown = dupPictured || (!!dup && !dupAck)
  const titleName =
    settings.company_name?.trim() || (dupShown && dup ? dup[0].name : '') || (pending ? '' : t('review_title_new'))

  return (
    <>
    {warm}
    <div data-quickstart="" className="fixed inset-0 z-20 overflow-y-auto bg-background sm:bg-frame">
      <StandalonePage width="link" hero below={below}>
        <div data-quickstart-review="" ref={reviewRef}>
          <StandaloneHeading
            // A long name the register gives ("Bostadsrättsföreningen Klädstrecket 24") breaks evenly.
            title={<span className="[overflow-wrap:anywhere] [text-wrap:balance]">{titleName || (pending ? TITLE_WAIT : ' ')}</span>}
            sub={
              <>
                {settings.org_number ? `${formatOrgNumberDisplay(settings.org_number)} · ` : ''}
                <button
                  type="button"
                  className={LINK_CLASS}
                  onClick={leaveReview}
                >
                  {t('change_company')}
                </button>
              </>
            }
          />
          {!dupShown && !formStop && (
            <p className="mt-3 text-[13px] leading-5 text-muted-foreground" aria-live="polite">
              {pending ? (
                // Every subline is two sentences, one a line: the wait holds both lines,
                // so nothing below moves when the answer lands (or a reload fills in).
                <>
                  <span className="block">{'\u00a0'}</span>
                  <span className="block">{'\u00a0'}</span>
                </>
              ) : (
                <SentenceLines text={subline} />
              )}
            </p>
          )}
          {company && !company.active && <p className="mt-2 text-[13px] leading-5 text-strong">{t('ceased')}</p>}
          {formStop && (
            <div data-quickstart-form-stop="" className="mt-4 flex flex-col gap-3">
              <p role="alert" className="text-[15px] font-medium leading-6 text-strong [overflow-wrap:anywhere] [text-wrap:balance]">
                {stopPictured && !unsupportedForm && !noFormFits
                  ? TITLE_WAIT
                  : unsupportedForm
                    ? t('form_unsupported', { form: unsupportedForm })
                    : t('form_stop_number')}
              </p>
              <p className="text-[13px] leading-5 text-muted-foreground">
                <SentenceLines text={t('form_stop_sub')} />
              </p>
              <Button type="button" size="lg" className="w-full" onClick={leaveReview}>
                {t('change_company')}
              </Button>
            </div>
          )}

          {dupShown && (
            <div data-quickstart-dup="" className="mt-4 flex flex-col gap-3">
              {/* Said out when it comes: after Till Hem the server can be the one that
                  found the company (company_exists), and focus stays on the name. */}
              <p role="alert" className="text-[15px] font-medium leading-6 text-strong [overflow-wrap:anywhere]">
                {dup && dup.length > 1 ? t('dup_title_many', { count: dup.length }) : t('dup_title')}
              </p>
              <p className="text-[13px] leading-5 text-muted-foreground">
                <SentenceLines text={personOwned ? t('dup_sub_ef') : t('dup_sub')} />
              </p>
              {(dup ?? DUP_PICTURED).map((c) => (
                <Button
                  key={c.id}
                  type="button"
                  size="lg"
                  wrap
                  className="w-full"
                  loading={dupOpening === c.id}
                  disabled={!!dupOpening}
                  onClick={() => {
                    setDupOpening(c.id)
                    setDupFailed(false)
                    forget()
                    void performCompanySwitch(c.id).then((result) => {
                      if (result?.error) {
                        setDupOpening(null)
                        setDupFailed(true)
                      }
                    })
                  }}
                >
                  <span className="min-w-0 [overflow-wrap:anywhere] whitespace-normal">{dup ? t('dup_open', { name: c.name }) : '\u00a0'}</span>
                </Button>
              ))}
              {dupFailed && (
                <p role="alert" className="text-[13px] leading-5 text-destructive">
                  {t('dup_open_failed')}
                </p>
              )}
              <p className="text-[13px] leading-5 text-muted-foreground">
                <button
                  type="button"
                  className={LINK_CLASS}
                  onClick={() => {
                    setDupAck(true)
                    setDupBeside((dup ?? []).map((c) => c.id))
                  }}
                >
                  {t('dup_copy')}
                </button>
              </p>
            </div>
          )}

          <div
            className={cn('mt-3 flex flex-col transition-opacity duration-150', pending && 'opacity-60', (dupShown || formStop) && 'hidden')}
            aria-busy={pending || undefined}
          >
            {/* Organisationsnummer, when the review began from a name or without one: optional */}
            {orgAsked && (
              <Row
                testId="org_number"
                reserve={reserve('org_number')}
                label={t('row_orgnr')}
                open
                note={orgError ? <span className="text-destructive">{orgError}</span> : undefined}
              >
                <Input
                  name="org_number"
                  aria-label={t('row_orgnr')}
                  autoComplete="off"
                  value={orgDraft}
                  placeholder={t('orgnr_placeholder')}
                  aria-invalid={orgError ? true : undefined}
                  onChange={(e) => {
                    const value = e.target.value
                    setOrgDraft(value)
                    setOrgError(null)
                    const key = normalizeOrgNumber(numberText(value))
                    setSettings((s) => {
                      const next = { ...s, org_number: key ?? undefined }
                      const settled = key ? formFromNumber(key) : null
                      const allowed = formsForNumber(key)
                      // The number decides the form where it can: a form it cannot
                      // belong to gives way, even one the person picked.
                      const clashes = !!next.entity_type && !!allowed && !allowed.includes(next.entity_type)
                      const formNow =
                        settled && (!touched.current.has('entity_type') || clashes) ? settled : clashes ? undefined : next.entity_type
                      return formNow === s.entity_type ? next : withForm(next, formNow, touched.current.has('accounting_method'), company)
                    })
                    if (key) checkDup(key)
                    else {
                      dupFor.current = null
                      setDup(null)
                    }
                    // A whole number the register knows opens the review the question
                    // opens for it, the rows filled from the register. One it does not
                    // know changes nothing here: the answers already given stay.
                    if (orgLookupTimer.current) window.clearTimeout(orgLookupTimer.current)
                    if (key && registerReady && !searchOff.current && !mayGrowLonger(numberText(value))) {
                      orgLookupTimer.current = window.setTimeout(() => {
                        const controller = new AbortController()
                        lookupAbort.current?.abort()
                        lookupAbort.current = controller
                        void postRegister<RegisterLookup | { status: 'invalid' }>({ kind: 'lookup', orgNumber: key }, controller.signal).then((answer) => {
                          if (controller.signal.aborted || !answer) return
                          // Not known either: the line under the heading says so of the number.
                          if (answer.status === 'not_found') {
                            setSource((current) => (current === 'manual' || current === 'name_not_found' ? 'not_found' : current))
                            return
                          }
                          if (answer.status !== 'found') return
                          startLookup(key, undefined, answer)
                        })
                      }, 400)
                    }
                  }}
                  onBlur={() => {
                    if (!orgDraft.trim()) return
                    const value = numberText(orgDraft)
                    const key = normalizeOrgNumber(value)
                    if (key) setOrgDraft(formatOrgNumberDisplay(key))
                    else setOrgError(orgNumberKey(value) ? t('ask_invalid_check') : t('ask_invalid_length'))
                  }}
                />
              </Row>
            )}

            {/* Namn */}
            <Row
              testId="company_name"
              reserve={reserve('company_name')}
              label={t('row_name')}
              open={isOpen('company_name')}
              onOpen={() => openRow('company_name')}
              changeLabel={t('change')}
              value={settings.company_name || WAIT}
              note={showMissing && missing.includes('company_name') ? <span className="text-destructive">{t('err_name')}</span> : undefined}
            >
              <Input
                name="company_name"
                aria-label={t('row_name')}
                value={settings.company_name ?? ''}
                placeholder={personOwned ? t('name_placeholder_ef') : t('name_placeholder')}
                onChange={(e) => set('company_name', e.target.value)}
                autoFocus={!settings.company_name}
              />
            </Row>

            {/* Företagsform */}
            <Row
              testId="entity_type"
              reserve={reserve('entity_type')}
              label={t('row_form')}
              open={isOpen('entity_type') && formChangeable}
              ask={!pending && !form && !noFormFits ? t('form_q') : undefined}
              onOpen={formChangeable ? () => openRow('entity_type') : undefined}
              changeLabel={t('change')}
              value={form ? t(FORM_KEY[form]) : noFormFits ? <span className="text-muted-foreground">{t('form_none')}</span> : WAIT}
              note={
                noFormFits && !unsupportedForm ? (
                  <span className={showMissing ? 'text-destructive' : undefined}>
                    <SentenceLines text={t('number_form_unsupported')} />
                  </span>
                ) : showMissing && missing.includes('entity_type') ? (
                  <span className="text-destructive">{t('err_answer')}</span>
                ) : undefined
              }
            >
              <Choice<EntityType>
                name="entity_type"
                label={t('row_form')}
                value={form}
                options={formOptions}
                onChange={(v) => {
                  touched.current.add('entity_type')
                  setSettings((s) => withForm(s, v, touched.current.has('accounting_method'), company))
                }}
              />
            </Row>

            {/* Adress */}
            <Row
              testId="address"
              reserve={reserve('address')}
              label={t('row_address')}
              open={isOpen('address')}
              onOpen={() => openRow('address')}
              changeLabel={addressText ? t('change') : t('add')}
              value={addressText || (pending ? WAIT : <span className="text-muted-foreground">{t('later')}</span>)}
            >
              <div className="grid grid-cols-[minmax(0,6rem)_minmax(0,1fr)] gap-2 [&>:first-child]:col-span-2">
                <Input aria-label={t('street')} placeholder={t('street')} value={settings.address_line1 ?? ''} onChange={(e) => set('address_line1', e.target.value)} />

                <Input aria-label={t('postal_code')} placeholder={t('postal_code_short')} inputMode="numeric" value={settings.postal_code ?? ''} onChange={(e) => set('postal_code', e.target.value)} />
                <Input aria-label={t('city')} placeholder={t('city')} value={settings.city ?? ''} onChange={(e) => set('city', e.target.value)} />
              </div>
            </Row>

            {/* Säte: an aktiebolag's kommun */}
            {form != null && companyLaw(form) === 'ABL' && (
              <Row
                testId="registered_office"
                reserve={reserve('registered_office')}
                label={t('row_seat')}
                open={isOpen('registered_office')}
                onOpen={() => openRow('registered_office')}
                changeLabel={settings.registered_office ? t('change') : t('add')}
                value={settings.registered_office || (pending ? WAIT : <span className="text-muted-foreground">{t('later')}</span>)}
              >
                <Input aria-label={t('row_seat')} placeholder={t('seat_placeholder')} value={settings.registered_office ?? ''} onChange={(e) => set('registered_office', e.target.value)} />
              </Row>
            )}

            {/* F-skatt */}
            <Row
              testId="f_skatt"
              reserve={reserve('f_skatt')}
              label={t('row_fskatt')}
              open={isOpen('f_skatt')}
              ask={!pending && settings.f_skatt === undefined ? (personOwned ? t('fskatt_q_ef') : t('fskatt_q')) : undefined}
              onOpen={() => openRow('f_skatt')}
              changeLabel={t('change')}
              value={settings.f_skatt === undefined ? WAIT : settings.f_skatt ? t('yes') : t('not_yet')}
              note={showMissing && missing.includes('f_skatt') ? <span className="text-destructive">{t('err_answer')}</span> : undefined}
            >
              <Choice<'yes' | 'no'>
                name="f_skatt"
                label={t('row_fskatt')}
                value={settings.f_skatt === undefined ? null : settings.f_skatt ? 'yes' : 'no'}
                options={[
                  { value: 'yes', label: t('yes') },
                  { value: 'no', label: t('not_yet') },
                ]}
                onChange={(v) => set('f_skatt', v === 'yes')}
              />
            </Row>

            {/* Moms */}
            <Row
              testId="vat_registered"
              reserve={reserve('vat_registered')}
              label={t('row_moms')}
              open={isOpen('vat_registered')}
              ask={!pending && settings.vat_registered === undefined ? (personOwned ? t('moms_q_ef') : t('moms_q')) : undefined}
              onOpen={() => openRow('vat_registered')}
              changeLabel={t('change')}
              value={
                settings.vat_registered === undefined
                  ? WAIT
                  : settings.vat_registered
                    ? t(personOwned ? 'moms_registered_ef' : 'moms_registered', { period: periodLabel(settings.moms_period) })
                    : personOwned
                      ? t('moms_none_ef')
                      : t('moms_none')
              }
              note={
                showMissing && missing.includes('vat_registered') ? (
                  <span className="text-destructive">{t('err_answer')}</span>
                ) : settings.vat_registered && !isOpen('vat_registered') && settings.vat_registered !== undefined ? (
                  periodBasis === 'revenue' && known('vat_registered') ? t('moms_basis_revenue') : t('moms_basis_default')
                ) : undefined
              }
            >
              <div className="flex flex-col gap-2">
                <Choice<'yes' | 'no'>
                  name="vat_registered"
                  label={t('row_moms')}
                  value={settings.vat_registered === undefined ? null : settings.vat_registered ? 'yes' : 'no'}
                  options={[
                    { value: 'yes', label: t('yes') },
                    { value: 'no', label: t('no') },
                  ]}
                  onChange={(v) => {
                    set('vat_registered', v === 'yes')
                    if (v === 'yes' && !settings.moms_period) setSettings((s) => ({ ...s, moms_period: 'quarterly' }))
                  }}
                />
                {settings.vat_registered && (
                  <Choice<MomsPeriod>
                    name="moms_period"
                    label={t('moms_period_label')}
                    value={settings.moms_period ?? 'quarterly'}
                    options={[
                      { value: 'quarterly', label: t('moms_quarterly_short') },
                      { value: 'monthly', label: t('moms_monthly_short') },
                      { value: 'yearly', label: t('moms_yearly_short') },
                    ]}
                    onChange={(v) => set('moms_period', v)}
                  />
                )}
              </div>
            </Row>

            {/* Räkenskapsår */}
            <Row
              testId="fiscal_year"
              reserve={reserve('fiscal_year')}
              label={t('row_year')}
              open={isOpen('fiscal_year')}
              onOpen={() => openRow('fiscal_year')}
              changeLabel={t('change')}
              value={
                <>
                  {yearLabel}
                  {firstYear && (
                    <span className="block text-muted-foreground">
                      {t('first_year', { start: settings.first_year_start ?? '', end: settings.first_year_end ?? '' })}
                    </span>
                  )}
                </>
              }
              // bokföring.ai: where the register gave no year (no annual report filed yet, or none
              // in its data), the calendar year is only our default: say where the real one stands,
              // as the Moms row does, so the review never passes it off as the register's. Not while
              // the register's answer is on its way, so no line comes and goes, nor once the person
              // has picked another month than our January. Only where the register answered with
              // the company: a register that is down, a number it does not hold (the subline says
              // so) or a review filled in by hand never read a year to miss.
              note={source === 'found' && !pending && !calendarOnly && !known('fiscal_year') && !isOpen('fiscal_year') && startMonth === 1 ? <SentenceLines text={t('year_basis_default')} /> : undefined}
            >
              <div className="flex flex-col gap-2.5">
                {!calendarOnly && (
                  <label className="flex flex-col gap-1.5 text-[12px] text-muted-foreground">
                    {t('year_start_label')}
                    <select
                      className={cn(FIELD_CLASS, FIELD_LINE_CLASS, 'max-w-[16rem]')}
                      value={startMonth}
                      onChange={(e) => {
                        const month = Number(e.target.value)
                        touched.current.add('fiscal_year_start_month')
                        setSettings((s) => {
                          const next = { ...s, fiscal_year_start_month: month }
                          // A first year the person gave (or any, without a registration
                          // day to read one from) stays theirs: it ends where the new year runs out.
                          const own =
                            touched.current.has('is_first_fiscal_year') || touched.current.has('first_year_start') || !company?.registrationDate
                          if (s.is_first_fiscal_year && s.first_year_start && own) {
                            return { ...next, first_year_end: firstYearWithStartMonth(s.first_year_start, month).end }
                          }
                          const first = firstYearFromRegistration(company?.registrationDate, month, today, { noClosedYear: !company?.fiscalYearEnd })
                          return first
                            ? { ...next, is_first_fiscal_year: true, first_year_start: first.start, first_year_end: first.end }
                            : { ...next, is_first_fiscal_year: false, first_year_start: undefined, first_year_end: undefined }
                        })
                      }}
                    >
                      {MONTHS_SV.map((m, i) => (
                        <option key={m} value={i + 1}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="flex flex-col gap-1.5">
                  <p className="text-[12px] leading-5 text-muted-foreground">{t('first_year_q')}</p>
                  <Choice<'no' | 'yes'>
                    name="first_year"
                    label={t('first_year_q')}
                    value={settings.is_first_fiscal_year ? 'yes' : 'no'}
                    options={[
                      { value: 'no', label: t('no') },
                      { value: 'yes', label: t('yes') },
                    ]}
                    onChange={(v) => {
                      if (v === 'no') {
                        set('is_first_fiscal_year', false)
                        return
                      }
                      // The year running today, for the person to move its start to the company's first day.
                      const running = fiscalYearAround(today, calendarOnly ? 1 : startMonth)
                      set('is_first_fiscal_year', true)
                      if (!settings.first_year_start) set('first_year_start', running.start)
                      if (!settings.first_year_end) set('first_year_end', running.end)
                    }}
                  />
                </div>
                {settings.is_first_fiscal_year && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="flex min-w-0 flex-col gap-1.5 text-[12px] text-muted-foreground">
                      {t('first_year_from')}
                      <Input type="date" value={settings.first_year_start ?? ''} onChange={(e) => set('first_year_start', e.target.value || undefined)} />
                    </label>
                    <label className="flex min-w-0 flex-col gap-1.5 text-[12px] text-muted-foreground">
                      {t('first_year_to')}
                      <Input type="date" value={settings.first_year_end ?? ''} onChange={(e) => set('first_year_end', e.target.value || undefined)} />
                    </label>
                  </div>
                )}
              </div>
            </Row>

            {/* Bokföringsmetod */}
            <Row
              testId="accounting_method"
              reserve={reserve('accounting_method')}
              label={t('row_method')}
              open={isOpen('accounting_method')}
              onOpen={() => openRow('accounting_method')}
              changeLabel={t('change')}
              value={settings.accounting_method === 'cash' ? t('method_cash') : t('method_accrual')}
              note={isOpen('accounting_method') ? <SentenceLines text={t('method_note')} /> : undefined}
            >
              <Choice<AccountingMethod>
                name="accounting_method"
                label={t('row_method')}
                value={settings.accounting_method ?? defaultAccountingMethod(form)}
                options={[
                  { value: 'accrual', label: t('method_accrual') },
                  { value: 'cash', label: t('method_cash') },
                ]}
                onChange={(v) => set('accounting_method', v)}
              />
            </Row>

            {/* Löner: what the register says about employers */}
            {known('employer') && (
              <Row
                testId="employer"
                reserve={reserve('employer')}
                label={t('row_salaries')}
                open={isOpen('employer')}
                onOpen={() => openRow('employer')}
                changeLabel={t('change')}
                value={pending ? WAIT : settings.pays_salaries ? t('salaries_yes') : t('salaries_no')}
              >
                <Choice<'yes' | 'no'>
                  name="employer"
                  label={t('row_salaries')}
                  value={settings.pays_salaries ? 'yes' : 'no'}
                  options={[
                    { value: 'yes', label: t('yes') },
                    { value: 'no', label: t('no') },
                  ]}
                  onChange={(v) => {
                    set('pays_salaries', v === 'yes')
                    set('employer_registered', v === 'yes')
                  }}
                />
              </Row>
            )}
          </div>

          {submitError && (
            <p role="alert" className="mt-3 text-[13px] leading-5 text-destructive">
              {submitError}
            </p>
          )}
          <p className={cn('mt-3 text-[12px] leading-5 text-muted-foreground', (dupShown || formStop) && 'hidden')}>{t('go_note')}</p>
          <div className={cn((dupShown || formStop) && 'hidden')}>
          <div className="sticky bottom-0 -mx-4 mt-3 border-t-hairline bg-background px-4 pb-4 pt-3 sm:static sm:mx-0 sm:border-t-0 sm:bg-transparent sm:p-0">
            <Button
              type="button"
              size="lg"
              data-quickstart-go=""
              className="w-full"
              loading={submitting}
              disabled={pending || !!unsupportedForm || noFormFits}
              onClick={() => void go()}
            >
              {t('go')}
            </Button>
          </div>
          </div>
        </div>
      </StandalonePage>
    </div>
    {/* Set at the place it stood before the reload, before the first paint.
        The panel streams in hidden and is moved into place by React's own
        script: this waits for it a frame at a time (a frame's callbacks run
        before it is painted), up to ten seconds. */}
    {serverMarkup && resume && resume.scroll > 0 ? (
      <script
        nonce={nonce}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: `(function(){var y=${Math.round(resume.scroll)},n=0,o=null;function f(){var e=document.querySelector('[data-quickstart]');if(e&&e.getClientRects().length){e.scrollTop=y;if(o){o.disconnect();o=null}return true}return false}if(f())return;o=new MutationObserver(f);o.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});(function r(){if(!f()&&n++<600)requestAnimationFrame(r);else if(o){o.disconnect();o=null}})()})()`,
        }}
      />
    ) : null}
    </>
  )
}

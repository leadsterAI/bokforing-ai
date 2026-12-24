/**
 * The way in's answers, kept so a reload changes nothing on the screen (our
 * rule: the old page stays, with the same rows open).
 *
 * The answers stay in this tab's sessionStorage, never in a cookie or the
 * address: an enskild firma's org number is the owner's personnummer. Only
 * the word "review" goes in a cookie, so the server can draw the review's
 * rows at once on a reload; the values fill in from the tab's copy.
 */
import type { QuickField, QuickSettings } from '@/lib/register/answers'
import type { RegisterCompany } from '@/lib/register/types'
import type { ExistingCompany } from '@/lib/onboarding-journey/duplicate-gate'

export type QuickMode = 'first' | 'add'
/** name_not_found: the review began from a typed name the register knows no company by. */
export type QuickSource = 'pending' | 'found' | 'not_found' | 'name_not_found' | 'unavailable' | 'manual'

export interface QuickDraft {
  at: number
  /** Whose answers these are: a tab another person signs in on never gets them. */
  owner?: string
  text: string
  source: QuickSource
  settings: QuickSettings
  fromRegister: QuickField[]
  periodBasis: 'revenue' | 'default'
  company: RegisterCompany | null
  openRows: string[]
  touched: string[]
  dupAck: boolean
  /** The companies already under the number that the person chose a copy beside (dupAck). */
  dupBeside?: string[]
  /** The companies the already-have-it stop showed (not yet answered), drawn again at once on a reload. */
  dup?: ExistingCompany[] | null
  /** The review began without a number and asks for it in a row (what was typed there). */
  orgAsked?: boolean
  orgDraft?: string
  /** The company is made and the byrå question waits for its answer. */
  byra?: { companyId: string; byraName: string }
  /** How far this tab's review panel was scrolled (the cookie's figure may be another tab's). */
  scroll?: number
}

/** A draft older than this is a different sitting: the page starts over. */
const MAX_AGE_MS = 6 * 60 * 60 * 1000

export const VIEW_COOKIE = 'qs_view'

export function viewCookiePath(mode: QuickMode): string {
  return mode === 'add' ? '/companies/new' : '/onboarding'
}

function key(mode: QuickMode): string {
  return `bokforing:quickstart:v1:${mode}`
}

/** This person's kept answers in this tab, or null (none, too old, or another person's, which is dropped). */
export function readDraft(mode: QuickMode, owner: string, now: number = Date.now()): QuickDraft | null {
  try {
    const raw = sessionStorage.getItem(key(mode))
    if (!raw) return null
    const draft = JSON.parse(raw) as QuickDraft
    if (!draft || typeof draft !== 'object' || draft.owner !== owner) {
      // Another person's answers (the session ended and someone else signed
      // in on this tab): never shown, and gone.
      sessionStorage.removeItem(key(mode))
      return null
    }
    if (typeof draft.at !== 'number' || now - draft.at > MAX_AGE_MS) return null
    if (!draft.settings || typeof draft.settings !== 'object') return null
    return draft
  } catch {
    // Storage switched off (private mode) or a copy that is not JSON: the way
    // in starts from its question, as in a new tab.
    return null
  }
}

export function writeDraft(mode: QuickMode, draft: QuickDraft | null): void {
  try {
    if (draft) sessionStorage.setItem(key(mode), JSON.stringify(draft))
    else sessionStorage.removeItem(key(mode))
  } catch {
    // Storage can be off: the page then simply starts over on a reload.
  }
}

/**
 * The review's shape, so the server draws it as it was on a reload: which
 * rows that come and go are there (the number row of a review begun without
 * a number, Säte for an aktiebolag, Löner when the register knew), whether
 * the form is settled by the number (no Ändra), whether the byrå question
 * is up, which rows show their control rather than their value, and each
 * row's height (notes and second lines fill in from the tab's copy without
 * moving anything below). Yes, no and pixels only, nothing the person typed.
 */
export interface QuickLayout {
  orgRow: boolean
  seat: boolean
  salaries: boolean
  formFixed: boolean
  byra: boolean
  /** The company's form cannot be set up here: the review is the plain stop (no rows). */
  stop?: boolean
  /** The person already has the company: the review is the already-have-it stop (no rows). */
  dup?: boolean
  /** Rows (data-row ids) drawn open, with their control. */
  open: string[]
  /** Each row's height in px as it was drawn (data-row id to px). */
  heights: Record<string, number>
  /** How far the review's panel was scrolled, in px (set again before the first paint). */
  scroll: number
}

/** One letter a row: lower case in the cookie, the ids as the screen names them. */
const ROW_LETTERS: Record<string, string> = {
  org_number: 'o',
  company_name: 'n',
  entity_type: 'e',
  address: 'a',
  registered_office: 's',
  f_skatt: 'f',
  vat_registered: 'v',
  fiscal_year: 'y',
  accounting_method: 'm',
  employer: 'l',
}
const LETTER_ROWS: Record<string, string> = Object.fromEntries(Object.entries(ROW_LETTERS).map(([row, letter]) => [letter, row]))

/**
 * Says, and only says, that the review is open and its shape (QuickLayout):
 * review.<flags>.<open rows>.<row heights>.<scroll>, e.g. review.OS.fv.o56n37e37a57.240.
 * The server draws it on a reload, so nothing moves when the values fill in.
 */
export function writeViewCookie(mode: QuickMode, review: boolean, layout?: QuickLayout): void {
  const path = viewCookiePath(mode)
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : ''
  const shape = layout
    ? [
        `${layout.orgRow ? 'O' : ''}${layout.seat ? 'S' : ''}${layout.salaries ? 'L' : ''}${layout.formFixed ? 'F' : ''}${layout.byra ? 'B' : ''}${layout.stop ? 'X' : ''}${layout.dup ? 'D' : ''}`,
        layout.open.map((row) => ROW_LETTERS[row] ?? '').join(''),
        Object.entries(layout.heights)
          .filter(([row, px]) => ROW_LETTERS[row] && px > 0 && px < 10000)
          .map(([row, px]) => `${ROW_LETTERS[row]}${Math.round(px)}`)
          .join(''),
        String(Math.max(0, Math.min(99999, Math.round(layout.scroll)))),
      ].join('.')
    : ''
  document.cookie = review
    ? `${VIEW_COOKIE}=review${shape ? `.${shape}` : ''}; Path=${path}; Max-Age=${MAX_AGE_MS / 1000}; SameSite=Lax${secure}`
    : `${VIEW_COOKIE}=; Path=${path}; Max-Age=0; SameSite=Lax${secure}`
}

/** The cookie read on the server: null when the review was not open. */
export function readViewCookie(value: string | undefined | null): QuickLayout | null {
  const m = value ? /^review(?:\.([OSLFBXD]*)\.([oneasfvyml]*)\.((?:[oneasfvyml]\d{1,4})*)(?:\.(\d{1,5}))?)?$/.exec(value) : null
  if (!m) return null
  const flags = m[1] ?? ''
  const open = m[2] ?? ''
  const heights: Record<string, number> = {}
  for (const [, letter, px] of (m[3] ?? '').matchAll(/([oneasfvyml])(\d{1,4})/g)) heights[LETTER_ROWS[letter]] = Number(px)
  return {
    orgRow: flags.includes('O'),
    seat: flags.includes('S'),
    salaries: flags.includes('L'),
    formFixed: flags.includes('F'),
    byra: flags.includes('B'),
    stop: flags.includes('X'),
    dup: flags.includes('D'),
    open: [...open].map((letter) => LETTER_ROWS[letter]).filter(Boolean),
    heights,
    scroll: Number(m[4] ?? 0),
  }
}

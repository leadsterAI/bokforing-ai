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

export type QuickMode = 'first' | 'add'
export type QuickSource = 'pending' | 'found' | 'not_found' | 'unavailable' | 'manual'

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
  /** The review began without a number and asks for it in a row (what was typed there). */
  orgAsked?: boolean
  orgDraft?: string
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
 * Which of the review's rows that come and go are drawn: the number row (a
 * review begun without a number), Säte (an aktiebolag) and Löner (the
 * register knew). Yes or no only, nothing the person typed.
 */
export interface QuickLayout {
  orgRow: boolean
  seat: boolean
  salaries: boolean
}

/**
 * Says, and only says, that the review is open and which rows it has: the
 * server draws them on a reload, so nothing moves when the values fill in.
 */
export function writeViewCookie(mode: QuickMode, review: boolean, layout?: QuickLayout): void {
  const path = viewCookiePath(mode)
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : ''
  const rows = layout ? `${layout.orgRow ? 'o' : ''}${layout.seat ? 's' : ''}${layout.salaries ? 'l' : ''}` : ''
  document.cookie = review
    ? `${VIEW_COOKIE}=review${rows ? `.${rows}` : ''}; Path=${path}; Max-Age=${MAX_AGE_MS / 1000}; SameSite=Lax${secure}`
    : `${VIEW_COOKIE}=; Path=${path}; Max-Age=0; SameSite=Lax${secure}`
}

/** The cookie read on the server: null when the review was not open. */
export function readViewCookie(value: string | undefined | null): QuickLayout | null {
  const m = value ? /^review(?:\.([osl]{1,3}))?$/.exec(value) : null
  if (!m) return null
  const rows = m[1] ?? ''
  return { orgRow: rows.includes('o'), seat: rows.includes('s'), salaries: rows.includes('l') }
}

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

export function readDraft(mode: QuickMode, now: number = Date.now()): QuickDraft | null {
  try {
    const raw = sessionStorage.getItem(key(mode))
    if (!raw) return null
    const draft = JSON.parse(raw) as QuickDraft
    if (!draft || typeof draft !== 'object' || typeof draft.at !== 'number' || now - draft.at > MAX_AGE_MS) return null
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

/** Says, and only says, that the review is open: the server draws its rows on a reload. */
export function writeViewCookie(mode: QuickMode, review: boolean): void {
  const path = viewCookiePath(mode)
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = review
    ? `${VIEW_COOKIE}=review; Path=${path}; Max-Age=${MAX_AGE_MS / 1000}; SameSite=Lax${secure}`
    : `${VIEW_COOKIE}=; Path=${path}; Max-Age=0; SameSite=Lax${secure}`
}

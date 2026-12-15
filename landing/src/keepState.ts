// A reload changes nothing on the screen (Rasmus's rule): the same tab is picked, the same folds and
// windows are open, the same search is typed and the same rows are shown. useKept is useState whose
// value is also kept for this address for the tab's session (sessionStorage), and read back:
//
// - on the site's pages, on a reload or a Back that loads the site anew, until the visitor moves to
//   another page inside the site (restoringLoad). A page opened from a link starts as it is drawn.
// - in the app stand-in (always: true), whenever the address opens again in this tab, as its own
//   scroll keeper puts the place back then too (useScrollKeeper in portal/shell.tsx).
//
// The value written is always the one on the screen, so a page that started fresh forgets what an
// earlier visit had open.
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { restoringLoad } from './keepPlace'

const KEY = 'bf-kept:'
const keyOf = (name: string) => `${KEY}${location.pathname}${location.search}|${name}`

// A Set (the stand-in's open groups) is written as { $set: [...] }.
const encode = (v: unknown) => JSON.stringify(v instanceof Set ? { $set: [...v] } : v)
function decode(raw: string): unknown {
  const v: unknown = JSON.parse(raw)
  if (v && typeof v === 'object' && !Array.isArray(v) && Array.isArray((v as { $set?: unknown }).$set) && Object.keys(v).length === 1) {
    return new Set((v as { $set: unknown[] }).$set)
  }
  return v
}

/** A kept value fits where the first one does: the same kind (a number for a number, a list for a list). */
function sameKind(got: unknown, first: unknown): boolean {
  if (got === undefined) return false
  if (first === null || first === undefined) return true
  if (first instanceof Set) return got instanceof Set
  if (Array.isArray(first)) return Array.isArray(got)
  if (typeof first === 'object') return got !== null && typeof got === 'object' && !Array.isArray(got) && !(got instanceof Set)
  return typeof got === typeof first
}

export type KeptOptions = {
  /** A kept value is used only when this says it still fits (an index inside the list, say). */
  ok?: (v: unknown) => boolean
  /** Read back whenever the address opens again in this tab, not only on a reload (the app stand-in). */
  always?: boolean
}

/** useState, kept for this address: a reload starts from the value the visitor left. */
export function useKept<T>(name: string, initial: T | (() => T), opts: KeptOptions = {}): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const first = typeof initial === 'function' ? (initial as () => T)() : initial
    if (typeof window === 'undefined' || !(opts.always || restoringLoad())) return first
    try {
      const raw = sessionStorage.getItem(keyOf(name))
      if (raw === null) return first
      const got = decode(raw)
      return sameKind(got, first) && (!opts.ok || opts.ok(got)) ? (got as T) : first
    } catch {
      return first
    }
  })
  // Written after each draw where the value or the address changed, so the kept value is the one shown.
  const written = useRef('')
  useEffect(() => {
    const key = keyOf(name)
    const raw = encode(value)
    if (written.current === `${key}\n${raw}`) return
    written.current = `${key}\n${raw}`
    try {
      sessionStorage.setItem(key, raw)
    } catch {
      // no room: a reload starts as the page is drawn
    }
  })
  return [value, setValue]
}

/** An index into a list of n that is still inside it. */
export const indexBelow = (n: number) => (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n

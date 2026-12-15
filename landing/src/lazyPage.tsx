import { lazy, type ComponentType } from 'react'
import { inBackground, loadAnew } from './newVersion'

// A page loaded as its own file. Once its file has arrived (from a visit or
// from preloadPages), it renders straight away instead of suspending again.

type Page = ComponentType & { preload: () => Promise<unknown>; loaded: () => boolean }
const all: Page[] = []

export function lazyPage(factory: () => Promise<{ default: ComponentType }>, opts: { background?: boolean } = {}): Page {
  let Loaded: ComponentType | null = null
  let pending: Promise<{ default: ComponentType }> | null = null
  const load = () => {
    pending ??= factory().then(
      (m) => {
        Loaded = m.default
        return m
      },
      (err) => {
        pending = null // let the next try fetch again
        throw err
      },
    )
    return pending
  }
  // A page the visitor is waiting for whose file is gone (a newer version is live): load the page
  // anew, and keep showing what is there until it comes.
  const Lazy = lazy(() => load().catch((err) => (loadAnew() ? new Promise<never>(() => {}) : Promise.reject(err))))
  const Page: Page = Object.assign(() => (Loaded ? <Loaded /> : <Lazy />), { preload: load, loaded: () => Loaded !== null })
  if (opts.background !== false) all.push(Page)
  return Page
}

/**
 * Fetch the pages' files in the background, one after another, once the page in view has loaded
 * (its pictures and fonts too, so they never wait behind pages not opened yet) and the browser is
 * idle. The big docs pages load when opened.
 */
export function preloadPages() {
  // Not when the visitor asks to save data or is on a very slow connection: pages then load when opened.
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (conn?.saveData || /2g$/.test(conn?.effectiveType ?? '')) return
  const idle = (cb: () => void) => ('requestIdleCallback' in window ? window.requestIdleCallback(cb, { timeout: 2000 }) : setTimeout(cb, 300))
  const start = () =>
    idle(async () => {
      for (const p of all) {
        try {
          await inBackground(p.preload)
        } catch {
          // A failed fetch is tried again when the page is opened.
        }
      }
    })
  if (document.readyState === 'complete') start()
  else window.addEventListener('load', start, { once: true })
}

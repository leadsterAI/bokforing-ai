'use client'

/**
 * bokföring.ai, our rule for every page that shows data: the finished page at
 * once, with the last answer in it, and each new read changes it in place
 * (lib/kept-page/store.ts keeps what a page last showed).
 *
 * The cover stands right after the page in the panel (MainContainer). While
 * a page waits on its reads (a skeleton where the person looks), the cover
 * shows the page as it was left, and the page keeps its place under it,
 * hidden: on a reload the boot script puts it up before the first paint, on
 * a page change in the app it goes up before the browser paints the new
 * page. Once nothing where the person looks has waited for KEPT_SETTLE_MS
 * (or after KEPT_MAX_COVER_MS whatever happens), the cover goes and the page shows,
 * its rows' entrance animations skipped, so what changed changes in place
 * and nothing arrives again. The cover is a picture: inert, out of the
 * accessibility tree, and never clicked.
 *
 * What the page shows is kept while nothing on it waits where the person
 * looks: at most every KEEP_EVERY_MS while it changes, when a link is
 * followed, and when the tab is hidden or left (a reload). Only what starts
 * within KEPT_SCREENS screens is kept: the rest shows only once the page's
 * own rows are in.
 */

import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { STORAGE_KEY_PREFIX as FISCAL_CHOICE_KEY_PREFIX } from '@/components/common/fiscal-year-storage'
import { useNonce } from '@/components/providers/NonceProvider'
import { useLookAccount } from '@/components/theme/AccountLookProvider'
import {
  KEPT_CHILD_LIMITS,
  KEPT_IN_PLACE_MS,
  KEPT_MAX_CHARS,
  KEPT_MAX_COVER_MS,
  KEPT_SETTLE_MS,
  fitsKeptWidth,
  isKeptPath,
  keptPageBootScript,
  keptPageKey,
  maskPersonalNumbers,
  packKeptHtml,
  readKeptPage,
  writeKeptPage,
} from '@/lib/kept-page/store'
import { useServerMarkup } from '@/lib/hooks/use-server-markup'
import { cn } from '@/lib/utils'

const KEEP_EVERY_MS = 2000
/** How far down, in screens from the top of the viewport, what a page shows is kept. */
const KEPT_SCREENS = 2.5
/** After a back or forward the address names the next page while this one still shows. */
const TRAVERSAL_HOLD_MS = 1000

const EMPTY_HTML = { __html: '' }

function storageOrNull(): Storage | null {
  try {
    return window.localStorage
  } catch {
    // Storage switched off: nothing is kept or shown, and every page loads as before.
    return null
  }
}

/**
 * A read still on its way where the person looks: the page itself still
 * arriving (what has come may be only its top), or a skeleton bar in the
 * viewport, hidden or not.
 */
function waitsOnRead(page: HTMLElement): boolean {
  if (document.readyState === 'loading') return true
  const bars = page.getElementsByClassName('skeleton-shimmer')
  const bottom = window.innerHeight
  for (let i = 0; i < bars.length; i++) {
    const rect = bars[i].getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < bottom) return true
  }
  return false
}

const HTML_NS = 'http://www.w3.org/1999/xhtml'
const SVG_NS = 'http://www.w3.org/2000/svg'

/** Elements that would load or run something of their own in a copy: kept as an empty box of their size. */
const BOXED_TAGS = new Set(['IFRAME', 'CANVAS', 'VIDEO', 'AUDIO', 'OBJECT', 'EMBED'])
const DROPPED_TAGS = new Set(['SCRIPT', 'NOSCRIPT', 'TEMPLATE'])
/** Attributes that can carry a person's identity number. */
const TEXT_ATTRIBUTES = ['value', 'title', 'aria-label', 'alt', 'placeholder']

/**
 * What the copy does with an element: leaves out one that starts further
 * down the viewport than `cut`; keeps an HTML element that is not shown at
 * all (display: none: a folded group, a part for phones) without its
 * content, so its siblings stay as they were; copies the rest. A box of no
 * size that is shown (display: contents) is judged by its children.
 */
function fateOf(element: Element, cut: number): 'copy' | 'empty' | 'leave' {
  const rect = element.getBoundingClientRect()
  if (rect.width > 0 || rect.height > 0) return rect.top > cut ? 'leave' : 'copy'
  return element.namespaceURI === HTML_NS && getComputedStyle(element).display === 'none' ? 'empty' : 'copy'
}

/**
 * A table's columns as the page laid them out, on its copy: a copy with
 * fewer rows (the first screens, a long list's first rows) would otherwise
 * size its columns by the rows it has, and its lines would fall differently.
 */
function pinColumns(table: HTMLTableElement, copy: Element) {
  // A table that says its own column widths keeps them: they come with the copy.
  if (table.querySelector(':scope > colgroup')) return
  for (const row of Array.from(table.rows)) {
    const cells = Array.from(row.cells).filter((cell) => cell.getBoundingClientRect().width > 0)
    if (cells.length === 0 || cells.some((cell) => cell.colSpan > 1)) continue
    const columns = document.createElement('colgroup')
    for (const cell of cells) {
      const column = document.createElement('col')
      column.setAttribute('style', `width:${cell.getBoundingClientRect().width.toFixed(2)}px`)
      columns.appendChild(column)
    }
    copy.appendChild(columns)
    const style = copy.getAttribute('style')
    const width = table.getBoundingClientRect().width.toFixed(2)
    copy.setAttribute('style', `${style ? `${style};` : ''}table-layout:fixed;width:${width}px`)
    return
  }
}

/**
 * A copy of `node` for keeping: nothing that starts below `cut` (a viewport
 * offset), nothing inside what is not shown, at most `limit` children per
 * element (a long list's first rows), no ids outside drawings (the copy
 * stands beside the page's own elements), no scripts or comments, a field's
 * typed value written into its markup (never a password's or a file's), no
 * open dialog, embedded frames and canvases as empty boxes of their size,
 * and identity numbers masked. `empty` copies the element without its content.
 */
function keptCopy(node: Node, limit: number, cut: number, empty = false): Node | null {
  if (node.nodeType === Node.TEXT_NODE) {
    const parent = node.parentElement?.tagName
    return document.createTextNode(parent === 'STYLE' ? node.nodeValue ?? '' : maskPersonalNumbers(node.nodeValue ?? ''))
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null
  const element = node as Element
  if (DROPPED_TAGS.has(element.tagName)) return null
  if (BOXED_TAGS.has(element.tagName)) {
    const rect = element.getBoundingClientRect()
    const box = document.createElement('div')
    box.setAttribute('style', `width:${Math.round(rect.width)}px;height:${Math.round(rect.height)}px`)
    return box
  }
  const copy = element.cloneNode(false) as Element
  // Inside a drawing, an id is how its gradients and clip paths are found.
  if (element.namespaceURI !== SVG_NS || element.tagName === 'svg') copy.removeAttribute('id')
  copy.removeAttribute('autofocus')
  copy.removeAttribute('name')
  if (element instanceof HTMLInputElement) {
    if (element.type === 'checkbox' || element.type === 'radio') {
      if (element.checked) copy.setAttribute('checked', '')
      else copy.removeAttribute('checked')
    } else if (element.type === 'password' || element.type === 'file' || element.type === 'hidden') {
      copy.removeAttribute('value')
    } else {
      copy.setAttribute('value', element.value)
    }
  } else if (element instanceof HTMLOptionElement) {
    if (element.selected) copy.setAttribute('selected', '')
    else copy.removeAttribute('selected')
  } else if (element.tagName === 'DIALOG') {
    // A dialog someone had open is not part of the page as it opens next time.
    copy.removeAttribute('open')
  } else if (element.tagName === 'IMG') {
    // bokföring.ai: a picture the page showed (a start card's painting) is in
    // the browser's cache: drawn with the copy at once, never lazily after it
    // (the Inkorg card stood as its plain ground under the cover).
    copy.removeAttribute('loading')
    copy.setAttribute('decoding', 'sync')
  }
  for (const name of TEXT_ATTRIBUTES) {
    const value = copy.getAttribute(name)
    if (value) copy.setAttribute(name, maskPersonalNumbers(value))
  }
  if (empty) return copy
  if (element instanceof HTMLTextAreaElement) {
    copy.textContent = maskPersonalNumbers(element.value)
    return copy
  }
  if (element instanceof HTMLTableElement) pinColumns(element, copy)
  let children = 0
  for (let child = element.firstChild; child && children < limit; child = child.nextSibling) {
    let fate: ReturnType<typeof fateOf> = 'copy'
    if (child.nodeType === Node.ELEMENT_NODE) fate = fateOf(child as Element, cut)
    if (fate === 'leave') continue
    const kept = keptCopy(child, limit, cut, fate === 'empty')
    if (!kept) continue
    copy.appendChild(kept)
    if (kept.nodeType === Node.ELEMENT_NODE) children++
  }
  return copy
}

/** The page's markup to keep, with fewer rows per list while it is too long; null when even the shortest is. */
function keptMarkup(page: HTMLElement): string | null {
  const cut = window.innerHeight * KEPT_SCREENS
  for (const limit of KEPT_CHILD_LIMITS) {
    const copy = keptCopy(page, limit, cut) as HTMLElement | null
    const html = copy?.innerHTML.trim() ?? ''
    if (html === '') return null
    if (packKeptHtml(html).size <= KEPT_MAX_CHARS) return html
  }
  return null
}

function panel(): HTMLElement | null {
  return document.getElementById('main-content')
}

/** The address a cover and a reload's place belong to: the path and the query, as the kept page's key has it. */
function addressNow(): string {
  return window.location.pathname + window.location.search
}

/**
 * Where a reload left the panel, for the page the reload is on, or 0. The
 * boot script puts it on the cover (keptPageBootScript), and it stays there
 * until the page changes (KeptPageCover takes it off then), so the panel's
 * scroll effect may read it as often as it runs.
 */
export function keptReloadTop(): number {
  const cover = panel()?.querySelector(':scope > .kept-cover')
  if (!cover || cover.getAttribute('data-for') !== addressNow()) return 0
  const top = Number(cover.getAttribute('data-top') ?? 0)
  return Number.isFinite(top) && top > 0 ? top : 0
}

/** The cover goes: the page under it shows, its entrance animations skipped a moment longer. */
function liftCover(cover: HTMLElement) {
  cover.removeAttribute('data-covering')
  cover.innerHTML = ''
  window.setTimeout(() => {
    if (!cover.hasAttribute('data-covering')) cover.removeAttribute('data-in-place')
  }, KEPT_IN_PLACE_MS)
}

export function KeptPageCover({
  pageRef,
  companyId,
  enabled,
  className,
}: {
  /** The page the cover stands over: its previous sibling in the panel. */
  pageRef: RefObject<HTMLDivElement | null>
  companyId: string | null
  /** Off for the full-screen tools, which are never kept. */
  enabled: boolean
  /** The page's own canvas classes, so the kept markup lays out as the page did. */
  className: string
}) {
  const owner = useLookAccount()?.owner ?? null
  const nonce = useNonce()
  const serverMarkup = useServerMarkup()
  const pathname = usePathname()
  const coverRef = useRef<HTMLDivElement>(null)
  const frame = useRef(0)
  const heldUntil = useRef(0)

  const keyNow = (): string | null => {
    if (!owner || !companyId) return null
    let year = ''
    try {
      year = window.localStorage.getItem(FISCAL_CHOICE_KEY_PREFIX + companyId) ?? ''
    } catch {
      // Storage switched off: the default year, as FiscalScopeProvider has it then.
      year = ''
    }
    return keptPageKey(owner, companyId, year, window.location.pathname + window.location.search)
  }

  const stopWatching = () => {
    cancelAnimationFrame(frame.current)
    frame.current = 0
  }

  // The cover goes when nothing where the person looks waits any more.
  const watch = (cover: HTMLDivElement, page: HTMLDivElement) => {
    stopWatching()
    const started = performance.now()
    let settledSince: number | null = null
    const tick = () => {
      frame.current = 0
      const now = performance.now()
      if (now - started > KEPT_MAX_COVER_MS) return liftCover(cover)
      if (waitsOnRead(page)) settledSince = null
      else if (settledSince === null) settledSince = now
      else if (now - settledSince >= KEPT_SETTLE_MS) return liftCover(cover)
      const width = `${page.offsetWidth}px`
      if (cover.style.width !== width) cover.style.width = width
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }

  // Each page change: the last page's cover goes, and the new page gets its
  // own while it waits on its reads. The cover names the address it shows
  // (data-for), so a run again for the same page (the page the server drew,
  // which the boot script may have covered, a company or person read later,
  // or React's development double run) keeps the cover that is up.
  useLayoutEffect(() => {
    const cover = coverRef.current
    const page = pageRef.current
    if (!cover || !page) return
    heldUntil.current = 0
    const here = addressNow()
    if (cover.getAttribute('data-for') === here) {
      if (cover.hasAttribute('data-covering')) {
        cover.setAttribute('data-claimed', '')
        watch(cover, page)
      }
      return stopWatching
    }
    stopWatching()
    if (cover.hasAttribute('data-covering')) liftCover(cover)
    // Where a reload left the panel belongs to the page it was left on.
    cover.removeAttribute('data-for')
    cover.removeAttribute('data-top')
    if (!enabled || !isKeptPath(window.location.pathname) || !waitsOnRead(page)) return
    const key = keyNow()
    const entry = key ? readKeptPage(storageOrNull(), key) : null
    if (!entry || !fitsKeptWidth(entry.w, page.offsetWidth)) return
    cover.style.top = `${page.offsetTop}px`
    cover.style.left = `${page.offsetLeft}px`
    cover.style.width = `${page.offsetWidth}px`
    cover.innerHTML = entry.html
    cover.setAttribute('data-for', here)
    cover.setAttribute('data-claimed', '')
    cover.setAttribute('data-covering', '')
    cover.setAttribute('data-in-place', '')
    watch(cover, page)
    return stopWatching
    // keyNow reads the address and the year at the moment of the change; the
    // effect runs again for every page and company, not for their identities.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, enabled, companyId, owner])

  // Keeping what the page shows.
  useEffect(() => {
    const page = pageRef.current
    const cover = coverRef.current
    if (!enabled || !page || !cover || !owner || !companyId) return
    let timer: number | null = null
    let dirty = true
    let keptTop = -1
    const keep = (force: boolean) => {
      if (timer !== null) window.clearTimeout(timer)
      timer = null
      if (!page.isConnected) return
      const top = panel()?.scrollTop ?? 0
      if (!dirty && !(force && top !== keptTop)) return
      if (cover.hasAttribute('data-covering') || performance.now() < heldUntil.current) return
      if (!isKeptPath(window.location.pathname) || waitsOnRead(page)) return
      const key = keyNow()
      const html = key ? keptMarkup(page) : null
      if (!key || !html) return
      if (writeKeptPage(storageOrNull(), key, { html, top, width: page.offsetWidth }, owner)) {
        dirty = false
        keptTop = top
      }
    }
    // At most every KEEP_EVERY_MS, and then when the browser has nothing else to do.
    const soon = () => {
      dirty = true
      if (timer !== null) return
      timer = window.setTimeout(() => {
        if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => keep(false), { timeout: 3000 })
        else keep(false)
      }, KEEP_EVERY_MS)
    }
    const observer = new MutationObserver(soon)
    observer.observe(page, { subtree: true, childList: true, characterData: true, attributes: true })
    // The cover going is when the page has its rows, though the page itself may not change then.
    observer.observe(cover, { attributes: true, attributeFilter: ['data-covering'] })
    soon()
    // A link to another page: what this one shows now, before it goes.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (link && link.origin === window.location.origin && link.pathname !== window.location.pathname) keep(true)
    }
    const onTraversal = () => {
      heldUntil.current = performance.now() + TRAVERSAL_HOLD_MS
    }
    const onHide = () => keep(true)
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') keep(true)
    }
    document.addEventListener('click', onClick, true)
    window.addEventListener('popstate', onTraversal)
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      observer.disconnect()
      if (timer !== null) window.clearTimeout(timer)
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('popstate', onTraversal)
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onVisibility)
    }
    // keyNow reads the address and the year when it keeps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, owner, companyId, pageRef])

  const boot = enabled && owner && companyId ? keptPageBootScript({ owner, companyId, yearKey: FISCAL_CHOICE_KEY_PREFIX + companyId }) : ''
  return (
    <>
      <div
        ref={coverRef}
        className={cn('kept-cover', className)}
        aria-hidden="true"
        inert
        suppressHydrationWarning
        dangerouslySetInnerHTML={EMPTY_HTML}
      />
      {/* Server render only, as the palette's no-flash script (PaletteProvider):
          it runs while the HTML is read, with the request's nonce. Not in a
          render made in the browser (the panel reached by signing in or from
          the way in): such a script never runs, and React warns about it. */}
      {serverMarkup ? (
        <script
          suppressHydrationWarning
          nonce={typeof window === 'undefined' ? nonce : ''}
          dangerouslySetInnerHTML={{ __html: typeof window === 'undefined' ? boot : '' }}
        />
      ) : null}
    </>
  )
}

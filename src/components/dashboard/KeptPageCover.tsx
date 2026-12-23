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
 * followed, and when the tab is hidden or left (a reload).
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
  isKeptPath,
  keptPageBootScript,
  keptPageKey,
  maskPersonalNumbers,
  readKeptPage,
  writeKeptPage,
} from '@/lib/kept-page/store'
import { cn } from '@/lib/utils'

const KEEP_EVERY_MS = 2000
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

/** A read still on its way where the person looks: a skeleton bar in the viewport, hidden or not. */
function waitsOnRead(page: HTMLElement): boolean {
  const bars = page.getElementsByClassName('skeleton-shimmer')
  const bottom = window.innerHeight
  for (let i = 0; i < bars.length; i++) {
    const rect = bars[i].getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < bottom) return true
  }
  return false
}

/** Elements that would load or run something of their own in a copy: kept as an empty box of their size. */
const BOXED_TAGS = new Set(['IFRAME', 'CANVAS', 'VIDEO', 'AUDIO', 'OBJECT', 'EMBED'])
const DROPPED_TAGS = new Set(['SCRIPT', 'NOSCRIPT', 'TEMPLATE'])
/** Attributes that can carry a person's identity number. */
const TEXT_ATTRIBUTES = ['value', 'title', 'aria-label', 'alt', 'placeholder']

/**
 * A copy of `node` for keeping: at most `limit` children per element (a long
 * list's first rows), no ids (the copy stands beside the page's own
 * elements), no scripts or comments, a field's typed value written into its
 * markup (never a password's or a file's), no open dialog, embedded frames
 * and canvases as empty boxes of their size, and identity numbers masked.
 */
function keptCopy(node: Node, limit: number): Node | null {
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
  copy.removeAttribute('id')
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
  }
  for (const name of TEXT_ATTRIBUTES) {
    const value = copy.getAttribute(name)
    if (value) copy.setAttribute(name, maskPersonalNumbers(value))
  }
  if (element instanceof HTMLTextAreaElement) {
    copy.textContent = maskPersonalNumbers(element.value)
    return copy
  }
  let children = 0
  for (let child = element.firstChild; child && children < limit; child = child.nextSibling) {
    const kept = keptCopy(child, limit)
    if (!kept) continue
    copy.appendChild(kept)
    if (kept.nodeType === Node.ELEMENT_NODE) children++
  }
  return copy
}

/** The page's markup to keep, with fewer rows per list while it is too long; null when even the shortest is. */
function keptMarkup(page: HTMLElement): string | null {
  for (const limit of KEPT_CHILD_LIMITS) {
    const copy = keptCopy(page, limit) as HTMLElement | null
    const html = copy?.innerHTML.trim() ?? ''
    if (html === '') return null
    if (html.length <= KEPT_MAX_CHARS) return html
  }
  return null
}

function panel(): HTMLElement | null {
  return document.getElementById('main-content')
}

/**
 * The offset a reload's boot script scrolled the panel back to, once: the
 * panel's own restore (MainContainer) goes on from there instead of the top.
 */
export function takeKeptReloadTop(): number {
  const cover = panel()?.querySelector(':scope > .kept-cover')
  const top = Number(cover?.getAttribute('data-top') ?? 0)
  cover?.removeAttribute('data-top')
  return Number.isFinite(top) && top > 0 ? top : 0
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
  const pathname = usePathname()
  const coverRef = useRef<HTMLDivElement>(null)
  const firstPage = useRef(true)
  const stopWatch = useRef<(() => void) | null>(null)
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

  // The cover goes when nothing where the person looks waits any more.
  const watch = (cover: HTMLDivElement, page: HTMLDivElement) => {
    stopWatch.current?.()
    const started = performance.now()
    let settledSince: number | null = null
    let frame = 0
    const lift = () => {
      cancelAnimationFrame(frame)
      stopWatch.current = null
      cover.removeAttribute('data-covering')
      cover.innerHTML = ''
      window.setTimeout(() => {
        if (!cover.hasAttribute('data-covering')) cover.removeAttribute('data-in-place')
      }, KEPT_IN_PLACE_MS)
    }
    const tick = () => {
      const now = performance.now()
      if (now - started > KEPT_MAX_COVER_MS) return lift()
      if (waitsOnRead(page)) settledSince = null
      else if (settledSince === null) settledSince = now
      else if (now - settledSince >= KEPT_SETTLE_MS) return lift()
      const width = `${page.offsetWidth}px`
      if (cover.style.width !== width) cover.style.width = width
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    stopWatch.current = lift
  }

  // Each page change: the last page's cover goes, and the new page gets its
  // own while it waits on its reads. The first run is the page the server
  // drew: the boot script may have covered it already.
  useLayoutEffect(() => {
    const cover = coverRef.current
    const page = pageRef.current
    if (!cover || !page) return
    heldUntil.current = 0
    if (firstPage.current) {
      firstPage.current = false
      if (cover.hasAttribute('data-covering')) {
        cover.setAttribute('data-claimed', '')
        watch(cover, page)
      }
      return
    }
    stopWatch.current?.()
    if (!enabled || !isKeptPath(window.location.pathname) || !waitsOnRead(page)) return
    const key = keyNow()
    const entry = key ? readKeptPage(storageOrNull(), key) : null
    if (!entry) return
    cover.style.top = `${page.offsetTop}px`
    cover.style.left = `${page.offsetLeft}px`
    cover.style.width = `${page.offsetWidth}px`
    cover.innerHTML = entry.html
    cover.setAttribute('data-claimed', '')
    cover.setAttribute('data-covering', '')
    cover.setAttribute('data-in-place', '')
    watch(cover, page)
    // keyNow reads the address and the year at the moment of the change; the
    // effect runs again for every page and company, not for their identities.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, enabled, companyId, owner])

  useEffect(() => () => stopWatch.current?.(), [])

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
      if (writeKeptPage(storageOrNull(), key, { html, top }, owner)) {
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
          it runs while the HTML is read, with the request's nonce. */}
      <script
        suppressHydrationWarning
        nonce={typeof window === 'undefined' ? nonce : ''}
        dangerouslySetInnerHTML={{ __html: typeof window === 'undefined' ? boot : '' }}
      />
    </>
  )
}

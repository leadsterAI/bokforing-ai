// A reload opens the page where it was, as a page from a server does. The browser cannot do that
// here by itself: when it looks for the place, the page is not drawn yet, so it lands at the top.
// So the place is kept per address for the tab's session (sessionStorage) when the page goes away,
// and put back as soon as the page is tall enough, together with what the page held open (below,
// and the tabs and folds kept by useKept in keepState.ts). The app stand-in (/app) keeps its own.

const KEY = 'bf-place:'
const here = () => location.pathname + location.search
const isApp = () => /\/app(\/|$)/.test(location.pathname)

/** The place to put back on this load (read once); null when there is none or it is done. */
let target: number | null | undefined
/** This load opens at a kept place: until the visitor moves to another page, no #part scroll. */
let keeping = false
/** The visitor has moved to another page inside the site since this load. */
let moved = false
/** The page of this load has been drawn (restorePlace ran, after every part's layout effects). */
let drawn = false

/**
 * True while this load is a reload, or a Back or Forward that loads the site anew, and the visitor
 * has not moved to another page inside the site since: what they had opened on the page (a tab, a
 * fold, a search) is put back then (useKept in keepState.ts, and the <details> and sideways boxes
 * below). A page opened from a link starts as it is drawn.
 */
export function restoringLoad(): boolean {
  if (moved || isApp()) return false
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    return nav?.type === 'reload' || nav?.type === 'back_forward'
  } catch {
    return false
  }
}

function placeToRestore(): number | null {
  if (target !== undefined) return target
  target = null
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    if (!isApp() && (nav?.type === 'reload' || nav?.type === 'back_forward')) {
      const y = Number(sessionStorage.getItem(KEY + here()))
      if (y > 0) target = y
    }
  } catch {
    // no storage: the page opens at the top
  }
  keeping = target !== null
  return target
}

/**
 * True while this load keeps a place. Pages that scroll to a #part when they arrive skip it then:
 * on a reload the place the visitor was at wins, as it does on a page from a server.
 */
export function keepsPlace() {
  placeToRestore()
  return keeping
}

/**
 * On a reload, true for an element that is in the window once the kept place is back, while the page
 * is drawn for the first time: it shows as it was left, with no motion (a count at its total, a run
 * at its end, a picture built), as fadeUp does for what fades up. Ask in a layout effect.
 */
export function inViewAsLeft(el: Element): boolean {
  if (drawn || !restoringLoad()) return false
  const r = el.getBoundingClientRect()
  if (r.width === 0 && r.height === 0) return false
  const top = r.top + scrollY
  const y = placeToRestore() ?? scrollY
  return top < y + innerHeight && top + r.height > y
}

/**
 * The visitor moved inside the site: nothing is put back any more. newPage: to another page (not
 * only to a #part of this one), which starts with every fold as it is drawn.
 */
export function placeDone(newPage = true) {
  placeToRestore()
  target = null
  keeping = false
  moved = true
  if (newPage) {
    // A change on the page left that is still waiting for its frame would land on the new address.
    if (writeQueued) cancelAnimationFrame(writeQueued)
    writeQueued = 0
    forgetOpened()
  }
}

/** Remember the place of the page at <address> (its path and query), as it is scrolled now. */
export function rememberPlace(address = here()) {
  if (/\/app(\/|\?|$)/.test(address)) return
  try {
    sessionStorage.setItem(KEY + address, String(Math.round(scrollY)))
  } catch {
    // no room: the place is not kept
  }
}

// What the page itself holds open, beside the place: which <details> are open (questions, the list
// per client, the docs menu), and how far each box that scrolls sideways is scrolled (the plans on a
// phone, wide tables, code). Written as the visitor changes them, so it is there whenever the page
// goes away, and put back on a reload before the place is.

const OPENED = 'bf-open:'
/** Boxes that can scroll sideways. */
const SIDEWAYS = '.overflow-x-auto, pre, .post-table, .md-table'
type Opened = { d: string; n: number; x: [number, number][] }

function openedNow(root: Element): Opened {
  const boxes = root.querySelectorAll(SIDEWAYS)
  const x: [number, number][] = []
  boxes.forEach((b, i) => {
    if (b.scrollLeft > 0) x.push([i, Math.round(b.scrollLeft)])
  })
  return { d: Array.from(root.querySelectorAll('details'), (e) => (e.open ? '1' : '0')).join(''), n: boxes.length, x }
}

let writeQueued = 0
function rememberOpened() {
  writeQueued = 0
  const root = document.getElementById('root')
  if (!root || isApp()) return
  try {
    sessionStorage.setItem(OPENED + here(), JSON.stringify(openedNow(root)))
  } catch {
    // no room: the page reopens as it is drawn
  }
}
const queueOpened = () => {
  if (!writeQueued) writeQueued = requestAnimationFrame(rememberOpened)
}

/** The page at this address starts as it is drawn: what it held open before is forgotten. */
function forgetOpened() {
  try {
    sessionStorage.removeItem(OPENED + here())
  } catch {
    // nothing kept
  }
}

/** On a reload, open what was open and scroll the sideways boxes back, if the page has the same ones. */
function restoreOpened() {
  if (isApp()) return
  if (!restoringLoad()) return forgetOpened()
  const root = document.getElementById('root')
  let kept: Opened | null = null
  try {
    kept = JSON.parse(sessionStorage.getItem(OPENED + here()) ?? 'null') as Opened | null
  } catch {
    kept = null
  }
  if (!root || !kept || typeof kept.d !== 'string' || !Array.isArray(kept.x)) return
  const details = root.querySelectorAll('details')
  if (details.length === kept.d.length) {
    details.forEach((e, i) => {
      const open = kept.d[i] === '1'
      if (e.open !== open) e.open = open
    })
  }
  const boxes = root.querySelectorAll(SIDEWAYS)
  if (boxes.length === kept.n) for (const [i, left] of kept.x) if (boxes[i]) boxes[i].scrollLeft = left
}

/** Remember the place when the page goes away: a reload, a closed tab, another site. */
export function keepPlace() {
  // A reload draws the page as it was left: the small marks that pop in when a page first opens
  // (index.css, html[data-as-left]) are already in place. Taken off once they would be done anyway.
  if (restoringLoad()) document.documentElement.setAttribute('data-as-left', '')
  addEventListener('pagehide', () => {
    rememberPlace()
    if (writeQueued) cancelAnimationFrame(writeQueued)
    rememberOpened()
  })
  // toggle and scroll do not bubble, but a listener on the document hears them on the way down.
  document.addEventListener('toggle', queueOpened, true)
  document.addEventListener(
    'scroll',
    (e) => {
      if (e.target instanceof Element && e.target.matches(SIDEWAYS)) queueOpened()
    },
    { capture: true, passive: true },
  )
}

/**
 * Put the kept place back as soon as the page is tall enough for it (normally on the first draw,
 * before anything is painted), with what the page held open. Stops if the visitor scrolls first;
 * gives up after five seconds.
 */
export function restorePlace() {
  drawn = true
  if (document.documentElement.hasAttribute('data-as-left')) setTimeout(() => document.documentElement.removeAttribute('data-as-left'), 2000)
  // The parts that show as they were left (inViewAsLeft) draw that in a second pass, which React runs
  // right after this first one, in the same task. The place goes back after it, still before the
  // first paint: a part that changed height under it would otherwise shift the place (scroll anchoring).
  queueMicrotask(putBack)
}

function putBack() {
  restoreOpened()
  const y = placeToRestore()
  if (y === null) return
  const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
  let stopped = false
  const stop = () => {
    stopped = true
  }
  const end = () => {
    for (const e of events) removeEventListener(e, stop)
  }
  for (const e of events) addEventListener(e, stop, { passive: true })
  const t0 = performance.now()
  const step = () => {
    if (stopped || target === null) return end()
    const room = document.documentElement.scrollHeight - innerHeight
    if (room >= y - 1 || performance.now() - t0 > 5000) {
      scrollTo({ top: Math.min(y, Math.max(0, room)), behavior: 'instant' })
      target = null
      return end()
    }
    requestAnimationFrame(step)
  }
  step()
}

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Router, type NavigateOptions } from 'wouter'
import './fonts.css'
import './index.css'
import App, { loadPageAt, pageReadyAt } from './App'
import { keepPlace } from './keepPlace'
import { loadAnewWhenFilesAreGone } from './newVersion'
import { startFadeUps } from './fadeUp'
import { PageTrouble } from './PageTrouble'

// Where the pages live (/bokf%C3%B6ring.ai). A visit through an older address of the same folder (the
// files' path when it differs, BASE_URL, and the old hidden path /bf-bsxekktc) moves to the page
// address without a reload.
const pageBase = (import.meta.env.VITE_PAGE_BASE as string).replace(/\/$/, '')
const fileBase = import.meta.env.BASE_URL.replace(/\/$/, '')
for (const old of [fileBase, '/bf-bsxekktc']) {
  if (old === pageBase || !old || !pageBase) continue
  if (location.pathname === old || location.pathname.startsWith(old + '/')) {
    history.replaceState(history.state, '', pageBase + (location.pathname.slice(old.length) || '/') + location.search + location.hash)
    break
  }
}

keepPlace()
loadAnewWhenFilesAreGone()

// A link the pointer rests on, a finger touches or the keyboard reaches starts fetching its page's
// file then, before the click: the pages that are not fetched ahead (the docs, the articles) are then
// in sooner, or at once. Not when the visitor asks to save data.
function loadOnIntent() {
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (conn?.saveData) return
  let last: Element | null = null
  const onIntent = (e: Event) => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!a || a === last || (a.target && a.target !== '_self')) return
    last = a
    const url = new URL(a.href, location.href)
    if (url.origin !== location.origin || !(url.pathname === pageBase || url.pathname.startsWith(pageBase + '/'))) return
    const path = url.pathname.slice(pageBase.length) || '/'
    if (/\.[a-z0-9]+$/i.test(path) || pageReadyAt(path, url.search)) return
    loadPageAt(path, url.search).catch(() => {})
  }
  for (const type of ['pointerover', 'touchstart', 'focusin']) document.addEventListener(type, onIntent, { passive: true, capture: true })
}
loadOnIntent()

// A move inside the site keeps the page on the screen until the next one can be drawn whole (its
// file is in), as a page from a server does, at most 2.5 s; meanwhile the pointer shows it is on its
// way. Without this the screen stood empty while the file came (the docs, the articles).
let moves = 0
function holdUntilDrawn(nav: (to: string, opts?: NavigateOptions) => void, to: string, opts?: NavigateOptions) {
  const move = ++moves
  const rest = to.startsWith(pageBase + '/') ? to.slice(pageBase.length) : to
  const path = rest.split(/[?#]/)[0] || '/'
  const search = /\?[^#]*/.exec(rest)?.[0] ?? ''
  if (pageReadyAt(path, search)) return nav(to, opts)
  document.documentElement.setAttribute('data-moving', '')
  Promise.race([loadPageAt(path, search).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]).then(() => {
    // A later move (another click meanwhile) wins.
    if (move !== moves) return
    // Move first, then take the mark off: taken off first, it restyled the whole page being left, and
    // the move reads that page's place (keepPlace) at once, which forced the work there and then.
    nav(to, opts)
    document.documentElement.removeAttribute('data-moving')
  })
}

// Draw the page whole on the first paint, as a page from the server is: wait for the file of the page
// at this address (its HTML has asked for it already), at most 2.5 s, then draw. A page that is not
// in by then still comes, under the header.
const here = location.pathname.startsWith(pageBase + '/') ? location.pathname.slice(pageBase.length) : '/'
const root = document.getElementById('root')!
startFadeUps(root)
Promise.race([loadPageAt(here, location.search).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]).then(() =>
  createRoot(root).render(
    <StrictMode>
      <Router base={pageBase} aroundNav={holdUntilDrawn}>
        <PageTrouble>
          <App />
        </PageTrouble>
      </Router>
    </StrictMode>,
  ),
)

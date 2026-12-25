'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EllipsisHorizontalIcon } from '@/components/icons'
import { pickFolded, type TopBarControl } from '@/components/ui/page-header-fold'
import { useNonce } from '@/components/providers/NonceProvider'
import { useServerMarkup } from '@/lib/hooks/use-server-markup'

/** The same edge as the phone rules for .page-header in globals.css. */
const PHONE_QUERY = '(max-width: 767.98px)'
const FOLDED_ATTR = 'data-topbar-folded'
const COMPACT_ATTR = 'data-topbar-compact'
const GONE_ATTR = 'data-topbar-gone'
const SHORT_ATTR = 'data-topbar-short'
const WRAP_ATTR = 'data-topbar-wrap'
/** The slot's own marks of what the measure decided (see measureTopBar). */
const SLOT_ATTRS = ['data-topbar-more-on', 'data-topbar-gone-meta', 'data-topbar-gone-status', 'data-topbar-gone-lead']

interface FoldedAction {
  key: string
  label: string
  title?: string
  disabled: boolean
  destructive: boolean
  /** The control's own symbol, shown again on its row in the menu. */
  icon: Element | null
  el: HTMLElement
}

/** What the measure decided: the controls that left the bar, in bar order. */
export interface TopBarMeasure {
  folded: { index: number; el: HTMLElement; icon: Element | null }[]
  /** A page's own "more" menu lists them (data-topbar-overflow-host). */
  hosted: boolean
}

type PickFolded = (controls: TopBarControl[]) => number[]

const FoldedActionsContext = React.createContext<FoldedAction[]>([])

function labelOf(el: HTMLElement): string {
  return (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim()
}

function isDisabled(el: HTMLElement): boolean {
  return (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true'
}

/** Presses the real control. A Radix menu trigger opens on pointer down, not
 *  on click. */
function press(el: HTMLElement) {
  if (el.getAttribute('aria-haspopup') === 'menu' && el.hasAttribute('data-state')) {
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }))
  } else {
    el.click()
  }
}

function clearMarks(scope: HTMLElement, attr: string) {
  scope.querySelectorAll(`[${attr}]`).forEach((el) => el.removeAttribute(attr))
}

function sameActions(a: FoldedAction[], b: FoldedAction[]): boolean {
  return (
    a.length === b.length &&
    a.every((x, i) => x.el === b[i].el && x.label === b[i].label && x.disabled === b[i].disabled && x.title === b[i].title)
  )
}

/**
 * Decides, from the rendered bar, which actions leave it when it does not
 * fit (a phone, or a narrow window beside both menus). The marks are
 * cleared, the bar is measured as it would be with every action in it, and
 * only a bar that does not fit folds.
 *
 * bokföring.ai, our rule (a reload changes nothing on the screen): this runs
 * twice on a full load. First on the server's markup, before the first
 * paint, from the bar's boot script (topBarBootScript), so the bar is drawn
 * folded from the start; then after hydration, before the browser paints, as
 * on every page drawn in the browser. So it is self-contained: its source is
 * the boot script's, and it may use only its arguments and the browser's
 * globals. No imports, no module constants, nothing outside its own body.
 *
 * Besides the marks on the bar's own elements it marks the slot with what it
 * decided (the "more" button shown, a facts line or a status gone), which
 * the bar's rules in globals.css read: the slot keeps those across
 * hydration (suppressHydrationWarning), the bar's other elements do not.
 */
export function measureTopBar(root: HTMLElement, pick: PickFolded): TopBarMeasure {
  const PHONE = '(max-width: 767.98px)'
  const CONTROL_SELECTOR = 'button, a[href], [role="button"]'
  const FOLDED = 'data-topbar-folded'
  const COMPACT = 'data-topbar-compact'
  /** On what sits beside the title (a status, a facts line) once it has no room. */
  const GONE = 'data-topbar-gone'
  /** On the slot once it has measured itself; until then CSS keeps a phone's bar to the primary. */
  const READY = 'data-topbar-ready'
  /** On the bar when, beside both menus, the way back gives up its label for the phone's chevron. */
  const SHORT = 'data-topbar-short'
  /**
   * On a phone's bar that still does not fit once the quieter actions have
   * folded (a primary too long to sit beside the title, as the invoice
   * editor's "Markera som skickad, bokför och ladda ner" at 390 px): the
   * actions take a row of their own under the title (globals.css).
   */
  const WRAP = 'data-topbar-wrap'
  /** On the slot: its own "more" button lists what folded. */
  const MORE_ON = 'data-topbar-more-on'
  /** On the slot: a facts line left the bar. */
  const GONE_META = 'data-topbar-gone-meta'
  /** On the slot: a status beside the title (in the lead) left the bar. */
  const GONE_STATUS = 'data-topbar-gone-status'
  /** On the slot: something in the lead left the bar. */
  const GONE_LEAD = 'data-topbar-gone-lead'
  /** Below this the title says nothing, and the primary gives up its label. */
  const MIN_TITLE_WIDTH = 40

  const clear = (scope: HTMLElement, attr: string) => {
    scope.querySelectorAll('[' + attr + ']').forEach((el) => el.removeAttribute(attr))
  }
  /** A control with its own floating layer (a menu, a popover). */
  const opensLayer = (el: HTMLElement) => el.hasAttribute('aria-haspopup')
  /**
   * Controls that keep their place in the bar: a picker shows its value there,
   * a "more" menu of the page's own (icon only) is already what folding makes,
   * and a split button's caret belongs to its primary (data-topbar-keep).
   */
  const staysInBar = (el: HTMLElement) => {
    if (el.hasAttribute('data-topbar-keep') || el.hasAttribute('data-topbar-overflow-host')) return true
    if (el.getAttribute('role') === 'combobox' || el.getAttribute('aria-haspopup') === 'listbox') return true
    return opensLayer(el) && !(el.textContent ?? '').trim()
  }
  /**
   * The symbol a control shows. A Button always carries its spinner, hidden
   * until it loads, and an icon is a sized box around its svg: so the first svg
   * that is on screen, with the box that sizes it.
   */
  const iconOf = (el: HTMLElement): Element | null => {
    const svg = Array.from(el.querySelectorAll('svg')).find((node) => node.getClientRects().length > 0)
    if (!svg) return null
    const box = svg.parentElement
    return box && box !== el && box.childElementCount === 1 && !(box.textContent ?? '').trim() ? box : svg
  }
  const isCut = (el: Element) => el.scrollWidth > el.clientWidth + 1
  /**
   * Whether a one-line text runs past its box at all. A line cut with
   * text-overflow draws its "…" on any overflow, a fraction of a pixel too,
   * where scrollWidth (rounded) still equals the box: Lönekörning 2027-01's
   * facts at 985 were 221 px of text in 220.2, read as a fit by isCut and
   * shown as "9 anställ…".
   */
  const textOverflows = (el: Element) => {
    if (isCut(el)) return true
    const range = document.createRange()
    range.selectNodeContents(el)
    const text = range.getBoundingClientRect()
    if (text.width === 0) return false
    const box = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    const end = box.right - (parseFloat(style.paddingRight) || 0) - (parseFloat(style.borderRightWidth) || 0)
    return text.right > end + 0.01
  }
  /**
   * Whether the title only fits its box by breaking inside a word the language
   * would not hyphenate. A phone lets a long title wrap (overflow-wrap:
   * anywhere, for a word no dictionary splits), and two lines count as a fit;
   * but beside the yearly Moms pickers at 390 px that split a short word into
   * "Mom" / "s". Measured with words kept whole, hyphenation still allowed.
   */
  const breaksAWord = (title: HTMLElement) => {
    // A style attribute this leaves behind is one the server did not draw.
    const styled = title.hasAttribute('style')
    const was = title.style.overflowWrap
    title.style.overflowWrap = 'normal'
    const broken = isCut(title)
    title.style.overflowWrap = was
    if (!styled) title.removeAttribute('style')
    return broken
  }
  /** Whether the title's end runs on under the actions (it does not push them: the lead may shrink below it). */
  const titleRunsUnder = (title: HTMLElement | null) => {
    if (!title) return false
    const a = title.getBoundingClientRect()
    const b = root.getBoundingClientRect()
    return a.top < b.bottom && b.top < a.bottom && a.right > b.left + 1
  }
  /** The filled button look of components/ui/button.tsx (variant default). */
  const isFilled = (el: HTMLElement) => el.className.includes('bg-primary')

  const header = root.closest<HTMLElement>('.page-header')
  clear(root, FOLDED)
  clear(root, COMPACT)
  root.removeAttribute(MORE_ON)
  root.removeAttribute(GONE_META)
  root.removeAttribute(GONE_STATUS)
  root.removeAttribute(GONE_LEAD)
  if (header) {
    clear(header, GONE)
    header.removeAttribute(SHORT)
    header.removeAttribute(WRAP)
  }
  // From here the slot answers for the bar; the CSS that held a phone's bar
  // to its primary before this first measure lets go.
  root.setAttribute(READY, '')
  // At every width: a bar that fits folds nothing, and beside both menus a
  // window of 768-1024 px (an iPad) spilled its actions past the edge.
  if (!header) return { folded: [], hosted: false }
  const controls = Array.from(root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR)).filter(
    (el) => !el.hasAttribute('data-topbar-more') && el.getClientRects().length > 0,
  )
  // Measured without the bar's own "more" button. A bar fits when nothing
  // spills and neither the title nor what sits beside it (a status) is cut;
  // the facts line may truncate without folding anything.
  root.setAttribute('data-topbar-measuring', '')
  const title = header.querySelector<HTMLElement>('.page-header-title')
  // Beyond a phone, a control beside the title is not a status: the "?"
  // help's widened tap area (an ::after past its box) reads as cut and
  // folded every bar that has one. A phone keeps its fold as it was.
  const phone = window.matchMedia(PHONE).matches
  const beside = Array.from(title?.parentElement?.children ?? []).filter(
    (el) =>
      !el.classList.contains('page-header-meta') &&
      !el.classList.contains('page-header-desc') &&
      (phone || !el.matches(CONTROL_SELECTOR)),
  )
  // Beside both menus a long title runs on under the actions without
  // widening the bar, so the width check alone calls it a fit (Stäm av at
  // 985: Markera som avstämd lay over the title). The way back gives up its
  // label first; a title that still runs under gets a row of its own and the
  // actions go to the row under it, all of them, before anything folds.
  // A record's lead wraps by itself (RecordHeader: flex-wrap), so there a
  // long title took a line of its own under the way back instead, the bar
  // 52 px with the way back at its top edge (a supplier "Västra Götalands
  // Plåtslageri och Ventilationsteknik AB" at 985): no fit either.
  const parent = header.querySelector<HTMLElement>('.page-header-parent')
  const underParent = () =>
    !!title && !!parent && parent.getClientRects().length > 0 && title.getBoundingClientRect().top >= parent.getBoundingClientRect().bottom - 2
  if (!phone && (titleRunsUnder(title) || underParent())) {
    if (parent) header.setAttribute(SHORT, '')
    if (titleRunsUnder(title) || underParent()) header.setAttribute(WRAP, '')
  }
  // Beside both menus the actions may also wrap among themselves, the
  // primary alone on a second row under the others (Möten's årsstämma at
  // 985): that does not fit either, so the quieter ones fold.
  const onTwoRows = () => {
    const tops = controls.filter((el) => el.getClientRects().length > 0).map((el) => el.getBoundingClientRect().top)
    return tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 8
  }
  const fits =
    header.scrollWidth <= header.clientWidth + 1 &&
    !beside.some(isCut) &&
    (phone ? !(title && breaksAWord(title)) : !onTwoRows())
  root.removeAttribute('data-topbar-measuring')

  const foldedIndexes = fits
    ? []
    : // Beside both menus a view switch (the invoice editor's Formulär |
      // Förhandsgranskning tabs) shows which view is on, as a picker shows its
      // value, so it keeps its place; a phone folds it as before.
      pick(controls.map((el) => ({ filled: isFilled(el), stays: staysInBar(el) || (!phone && el.getAttribute('role') === 'tab') })))
  const foldedSet = new Set(foldedIndexes.map((i) => controls[i]))
  const folded = foldedIndexes.map((i) => ({ index: i, el: controls[i], icon: iconOf(controls[i]) }))

  foldedSet.forEach((el) => {
    // A folded menu button stays laid out, unseen, at the bar's end: its
    // menu opens from where the "more" button is.
    if (opensLayer(el)) {
      el.setAttribute(FOLDED, 'anchor')
      // The boxes around it, left with nothing else to show, take no gap in
      // the bar (globals.css): the yearly Moms bar at 390 px lost 8 px to an
      // empty Exportera box and split its title as "Mom" / "s". They stay in
      // the tree, so the anchor's menu still opens.
      let node: HTMLElement = el
      while (node.parentElement && node.parentElement !== root) {
        const box: HTMLElement = node.parentElement
        const onlyThis = Array.from(box.childNodes).every(
          (child) => child === node || child.nodeType === Node.COMMENT_NODE || (child.nodeType === Node.TEXT_NODE && !(child.textContent ?? '').trim()),
        )
        if (!onlyThis) break
        box.setAttribute(FOLDED, 'around')
        node = box
      }
      return
    }
    // A wrapper left with nothing to show (a pager's two arrows) leaves with
    // its controls, so it takes no gap in the bar.
    let node = el
    while (node.parentElement && node.parentElement !== root) {
      const box: HTMLElement = node.parentElement
      const inside = controls.filter((c) => box.contains(c))
      if (!inside.every((c) => foldedSet.has(c) && !opensLayer(c))) break
      node = box
    }
    node.setAttribute(FOLDED, '')
  })

  // The slot's own "more" button shows from here, so every check after the
  // fold counts it, as the bar will be drawn (32-40 px and its gap): it is
  // always in the markup, and only this mark shows it (globals.css).
  const host = root.querySelector<HTMLElement>('[data-topbar-overflow-host]')
  const hosted = !!host && host.getClientRects().length > 0
  if (folded.length > 0 && !hosted) root.setAttribute(MORE_ON, '')

  // A status or a facts line is never shown cut: what still has no room
  // after the fold leaves the bar whole, the facts line first, then what
  // follows the title from the end. The page shows it under the bar
  // (PageHeaderBelow), beside both menus too (globals.css).
  const givesWay = [
    ...Array.from(header.querySelectorAll('.page-header-meta')),
    ...beside
      .filter(
        (el) =>
          title &&
          el !== title &&
          !!(title.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) &&
          // Text and badges only: never the help button, never the actions.
          !el.matches(CONTROL_SELECTOR) &&
          !el.querySelector(CONTROL_SELECTOR) &&
          !el.contains(root),
      )
      .reverse(),
  ]
  for (const el of givesWay) {
    const cut = givesWay.some((other) => !other.hasAttribute(GONE) && other.getClientRects().length > 0 && textOverflows(other))
    if (!cut && !(title && isCut(title))) break
    if (el.getClientRects().length > 0) el.setAttribute(GONE, '')
  }
  // What left, on the slot, for the line under the bar (globals.css).
  const gone = givesWay.filter((el) => el.hasAttribute(GONE))
  if (gone.some((el) => el.classList.contains('page-header-meta'))) root.setAttribute(GONE_META, '')
  if (gone.some((el) => !el.classList.contains('page-header-meta') && !!el.closest('.page-header-lead'))) root.setAttribute(GONE_STATUS, '')
  if (gone.some((el) => !!el.closest('.page-header-lead'))) root.setAttribute(GONE_LEAD, '')

  // Still no room for the title beside a long primary: a primary with a
  // symbol shows only that. Its label stays in the markup as its name. The
  // symbol must be on screen: every Button carries a hidden spinner, and a
  // primary compacted on that showed an empty box.
  // Beside both menus (768 px and up) the title does not shrink in its own
  // box: its row runs on under the primary instead (Likviditetsprognos at
  // 768 px), inside the bar, so the bar never measures as spilling. A title
  // whose end reaches past the start of the actions counts as no room too.
  // Only on the same row: under 375 px the actions take a row of their own
  // below the title, where the title's end passing their start is no overlap.
  const runsUnder = () => titleRunsUnder(title)
  // On a phone the title wraps whole beside the actions; past two lines (two
  // match the 40 px action, three made "Leveran- / törsfaktura / 70533" beside
  // "Lägg i betalfil") it has no room either.
  const pastTwoLines = () => {
    if (!title) return false
    const lineHeight = parseFloat(getComputedStyle(title).lineHeight) || 20
    return title.getBoundingClientRect().height > lineHeight * 2 + 4
  }
  if (title && (title.clientWidth < Math.min(MIN_TITLE_WIDTH, title.scrollWidth) || runsUnder() || (phone && pastTwoLines()))) {
    const primary = controls.find((el) => !foldedSet.has(el) && !staysInBar(el) && isFilled(el))
    if (primary && iconOf(primary)) primary.setAttribute(COMPACT, '')
  }
  // Still under the actions beside both menus (a plain "Pausa" has no symbol
  // to give up its label for): the way back becomes the chevron a phone
  // always shows, its label still the link's name.
  if (!phone && runsUnder() && header.querySelector('.page-header-parent')) header.setAttribute(SHORT, '')
  // Folded and still past the edge, or the title squeezed to nothing: on a
  // phone the actions go under the title rather than off the screen.
  if (phone && !fits) {
    const edge = header.getBoundingClientRect().right - (parseFloat(getComputedStyle(header).paddingRight) || 0)
    const past = header.scrollWidth > header.clientWidth + 1 || root.getBoundingClientRect().right > edge + 1
    const squeezed = !!title && (title.clientWidth < Math.min(MIN_TITLE_WIDTH, title.scrollWidth) || breaksAWord(title))
    if (past || squeezed) header.setAttribute(WRAP, '')
  }

  return { folded, hosted }
}

/**
 * The bar's boot script, run while the HTML is read (the slot's last child,
 * server render only). It folds the bar before the first paint, so a reload
 * or an opened address draws the bar as hydration will leave it, instead of
 * the bar unfolded first and folded a moment later (an employee's long name
 * at 390 moved the page 12 px; a pay run's facts line at 985 came under the
 * bar after the page, 58 px).
 *
 * The measure marks elements React will hydrate, and React reports every
 * attribute the server did not draw. So the boot measures with the marks,
 * then copies each rule of the bar's CSS that reads a mark, right after the
 * rule itself (same sheet, same @media, same specificity), for exactly the
 * elements that carry it, named by their place from this slot (its
 * data-topbar-boot key), and takes the marks off again. Only the slot keeps
 * its own (suppressHydrationWarning). The copies stand until the slot's
 * first measure after hydration (PageHeaderActions), which drops them before
 * it measures, so no frame shows the bar between the two.
 *
 * Self-contained like measureTopBar, for the same reason. If anything does
 * not hold (no :has(), a path that names another element, a bar whose boxes
 * would differ by a pixel), the copies go and the bar is the server's, as
 * before. A bar still in a streamed part (hidden until React moves it into
 * place) waits for that move, which happens before the browser paints it.
 */
export function bootTopBar(root: HTMLElement | null, measure: (root: HTMLElement, pick: PickFolded) => TopBarMeasure, pick: PickFolded): void {
  const BOOT = 'data-topbar-boot'
  const MARKS = ['folded', 'gone', 'compact', 'wrap', 'short']
  const SLOT = ['data-topbar-ready', 'data-topbar-measuring', 'data-topbar-more-on', 'data-topbar-gone-meta', 'data-topbar-gone-status', 'data-topbar-gone-lead']
  const TOKEN = /\[data-topbar-(folded|gone|compact|wrap|short)(?:="([^"]*)")?\]/g
  if (!root || typeof CSS === 'undefined' || typeof CSS.supports !== 'function' || !CSS.supports('selector(:has(*))')) return
  const slot = root as HTMLElement & { __topbarBoot?: { drop: () => void } }
  if (slot.__topbarBoot) return
  const doc = document
  const win = window as Window & { __topbarRules?: CSSStyleRule[] }
  type RuleList = CSSStyleSheet | CSSGroupingRule
  const inserted: { list: RuleList; rule: CSSRule }[] = []
  const offs: (() => void)[] = []
  let live = true

  const removeRules = () => {
    inserted.splice(0).forEach(({ list, rule }) => {
      const at = Array.prototype.indexOf.call(list.cssRules, rule)
      if (at >= 0) list.deleteRule(at)
    })
  }
  const unmark = (header: HTMLElement) => {
    MARKS.forEach((mark) => {
      const attr = 'data-topbar-' + mark
      if (header.hasAttribute(attr)) header.removeAttribute(attr)
      header.querySelectorAll('[' + attr + ']').forEach((el) => el.removeAttribute(attr))
    })
  }
  const drop = () => {
    if (!live) return
    live = false
    removeRules()
    root.removeAttribute(BOOT)
    offs.splice(0).forEach((off) => off())
  }
  slot.__topbarBoot = { drop }

  // Every style rule that reads one of the marks, once per document.
  const markRules = () => {
    if (win.__topbarRules) return win.__topbarRules
    const found: CSSStyleRule[] = []
    const walk = (rules: CSSRuleList) => {
      for (let i = 0; i < rules.length; i++) {
        const rule = rules[i] as CSSStyleRule & { cssRules?: CSSRuleList }
        if (typeof rule.selectorText === 'string') {
          if (rule.selectorText.indexOf('[data-topbar-') >= 0 && /\[data-topbar-(folded|gone|compact|wrap|short)[=\]]/.test(rule.selectorText)) found.push(rule)
        } else if (rule.cssRules) {
          walk(rule.cssRules)
        }
      }
    }
    for (let s = 0; s < doc.styleSheets.length; s++) {
      try {
        walk(doc.styleSheets[s].cssRules)
      } catch {
        // Another origin's sheet: nothing of the bar's.
      }
    }
    // Never kept empty: a sheet still on its way is read by the next bar.
    if (found.length > 0) win.__topbarRules = found
    return found
  }
  // A selector list's own commas, not those inside :is(...), [...] or quotes.
  const listParts = (selector: string) => {
    const out: string[] = []
    let depth = 0
    let quote = ''
    let start = 0
    for (let i = 0; i < selector.length; i++) {
      const c = selector[i]
      if (c === '\\') {
        i++
        continue
      }
      if (quote) {
        if (c === quote) quote = ''
        continue
      }
      if (c === '"' || c === "'") quote = c
      else if (c === '(' || c === '[') depth++
      else if (c === ')' || c === ']') depth--
      else if (c === ',' && depth === 0) {
        out.push(selector.slice(start, i).trim())
        start = i + 1
      }
    }
    out.push(selector.slice(start).trim())
    return out
  }
  /**
   * Where each mark in a selector stands: inside :has() (a copy would nest
   * :has(), which no browser takes: such a rule needs a twin that reads the
   * slot's own marks, as globals.css has) or only inside :not() (the rule
   * itself would then match the unmarked elements: refused).
   */
  const markPlaces = (part: string) => {
    const stack: string[] = []
    const places: { inHas: boolean; inNot: boolean }[] = []
    for (let i = 0; i < part.length; i++) {
      const c = part[i]
      if (c === '\\') {
        i++
        continue
      }
      if (c === '(') stack.push(part.slice(Math.max(0, i - 4), i))
      else if (c === ')') stack.pop()
      else if (c === '[' && /^\[data-topbar-(folded|gone|compact|wrap|short)[=\]]/.test(part.slice(i))) {
        places.push({ inHas: stack.some((at) => at.endsWith(':has')), inNot: stack.some((at) => at.endsWith(':not')) })
      }
    }
    return places
  }
  const placeFrom = (from: Element, el: Element) => {
    let path = ''
    for (let node: Element | null = el; node && node !== from; node = node.parentElement) {
      let n = 1
      for (let sib = node.previousElementSibling; sib; sib = sib.previousElementSibling) n++
      path = ' > :nth-child(' + n + ')' + path
    }
    return path
  }
  const boxes = (els: Element[]) =>
    els
      .map((el) => {
        const r = el.getBoundingClientRect()
        return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 2) / 2).join(',')
      })
      .join(';')

  // The server's bar, as before: no copies, no marks on the slot.
  const unboot = () => {
    removeRules()
    SLOT.forEach((attr) => root.removeAttribute(attr))
    root.removeAttribute(BOOT)
  }
  const run = (): boolean => {
    if (!live) return false
    removeRules()
    const header = root.closest<HTMLElement>('.page-header')
    // A part of the bar still streaming in would move the places below.
    if (!header || !root.isConnected || root.closest('[hidden]') || root.getClientRects().length === 0 || header.querySelector('template')) {
      unboot()
      return false
    }
    const key = Math.random().toString(36).slice(2, 10)
    root.setAttribute(BOOT, key)
    const slotSel = '[' + BOOT + '="' + key + '"]'
    const headerSel = '.page-header:has(' + (root.parentElement === header ? '> ' : '') + slotSel + ')'
    let done = false
    try {
      measure(root, pick)
      const marked: { el: Element; place: string }[] = []
      const all = [header as Element].concat(Array.from(header.querySelectorAll('*')))
      all.forEach((el) => {
        if (el === root || !MARKS.some((mark) => el.hasAttribute('data-topbar-' + mark))) return
        const place = el === header ? headerSel : root.contains(el) ? slotSel + placeFrom(root, el) : headerSel + placeFrom(header, el)
        const named = doc.querySelectorAll(place)
        if (named.length !== 1 || named[0] !== el) throw new Error('place')
        marked.push({ el, place })
      })
      if (marked.length > 0) {
        markRules().forEach((rule) => {
          const kept: string[] = []
          listParts(rule.selectorText).forEach((part) => {
            const places = markPlaces(part)
            if (places.some((at) => at.inHas)) return
            if (places.length > 0 && places.every((at) => at.inNot)) throw new Error('negated')
            let used = false
            const copy = part.replace(TOKEN, (_all: string, mark: string, value?: string) => {
              const attr = 'data-topbar-' + mark
              const hits = marked.filter(({ el }) => el.hasAttribute(attr) && (value === undefined || el.getAttribute(attr) === value))
              if (hits.length === 0) return ':not(*)'
              used = true
              // :nth-child(n) matches every one of them and weighs what the
              // attribute did, so the copy wins and loses where the rule did.
              return ':where(' + hits.map((hit) => hit.place).join(', ') + '):nth-child(n)'
            })
            if (used) kept.push(copy)
          })
          if (kept.length === 0) return
          const list = (rule.parentRule as CSSGroupingRule | null) || rule.parentStyleSheet
          if (!list) return
          const at = Array.prototype.indexOf.call(list.cssRules, rule)
          if (at < 0) return
          list.insertRule(kept.join(', ') + ' { ' + rule.style.cssText + ' }', at + 1)
          inserted.push({ list, rule: list.cssRules[at + 1] })
        })
      }
      // The bar with its marks, then with the copies alone: the same boxes,
      // or the server's bar stays.
      const watched = [header, root, header.querySelector('.page-header-title')].concat(marked.map(({ el }) => el)).filter(Boolean) as Element[]
      const before = boxes(watched)
      unmark(header)
      if (boxes(watched) !== before) throw new Error('moved')
      done = true
    } catch {
      unmark(header)
      unboot()
    }
    return done
  }

  // Until hydration: the text face arriving or a new width changes the fit
  // (the panel's scrollbar comes with the rest of the page, no resize event
  // with it). Only the width: the bar's own height follows its marks, and
  // reacting to that would run in a loop.
  const watch = () => {
    if (doc.fonts && doc.fonts.status !== 'loaded') {
      doc.fonts.ready.then(() => {
        if (live) run()
      })
    }
    const header = root.closest<HTMLElement>('.page-header')
    if (!header || typeof ResizeObserver !== 'function') return
    let width = header.getBoundingClientRect().width
    const sizes = new ResizeObserver(() => {
      const now = header.getBoundingClientRect().width
      if (now === width) return
      width = now
      run()
    })
    sizes.observe(header)
    offs.push(() => sizes.disconnect())
  }
  if (run()) {
    watch()
    return
  }
  if (live && root.getClientRects().length === 0 && typeof MutationObserver === 'function') {
    // A streamed part: React moves it into place, then the browser paints.
    const moved = new MutationObserver(() => {
      if (!root.isConnected || root.closest('[hidden]') || root.getClientRects().length === 0) return
      moved.disconnect()
      if (run()) watch()
    })
    moved.observe(doc.documentElement, { childList: true, subtree: true })
    offs.push(() => moved.disconnect())
    win.setTimeout(() => moved.disconnect(), 20000)
  }
}

let bootScript: string | null = null

/** The boot script's text: bootTopBar called on the script's own slot. */
export function topBarBootScript(): string {
  if (bootScript === null) {
    bootScript = (
      '(' + bootTopBar.toString() + ')(document.currentScript&&document.currentScript.parentElement,' +
      measureTopBar.toString() + ',' + pickFolded.toString() + ')'
    ).replace(/<\/(script)/gi, '<\\/$1')
  }
  return bootScript
}

function FoldedItems({ items }: { items: FoldedAction[] }) {
  return (
    <>
      {items.map((item) => (
        <DropdownMenuItem
          key={item.key}
          disabled={item.disabled}
          title={item.title}
          className={item.destructive ? 'text-destructive' : undefined}
          // After the menu has closed and handed focus back, so a dialog the
          // action opens takes focus last.
          onSelect={() => window.setTimeout(() => press(item.el), 0)}
        >
          {item.icon && (
            // The menu's one symbol size, whatever size the button drew it at.
            <span
              aria-hidden="true"
              className="flex h-4 w-4 shrink-0 items-center justify-center [&_svg]:h-4 [&_svg]:w-4 [&>*]:h-4 [&>*]:w-4"
              ref={(node) => {
                if (node && item.icon) node.replaceChildren(item.icon.cloneNode(true))
              }}
            />
          )}
          <span className="whitespace-nowrap">{item.label}</span>
        </DropdownMenuItem>
      ))}
    </>
  )
}

/**
 * The folded top bar actions as rows of a page's own "more" menu. A page
 * whose top bar already has such a menu renders this first inside its
 * DropdownMenuContent and marks the menu's trigger with
 * `data-topbar-overflow-host`, so a phone gets one "more" button, not two.
 * Renders nothing on a wide screen or while every action fits.
 */
export function PageHeaderOverflowItems() {
  const items = React.useContext(FoldedActionsContext)
  if (items.length === 0) return null
  return (
    <>
      <FoldedItems items={items} />
      <DropdownMenuSeparator />
    </>
  )
}

/**
 * The top bar's action slot. On a phone the bar is one row: the title, the
 * page's one primary action and a "more" button. When the actions do not fit
 * beside the title, every action but the primary (the filled button) leaves
 * the bar and is listed under "more"; choosing a row there presses the real
 * button, so a page keeps its actions, dialogs and file pickers exactly as
 * written. Pickers and a page's own "more" menu stay in the bar. From md up
 * nothing here applies.
 *
 * PageHeader uses it for its `action`; a hand-rolled header (the page-header*
 * class hooks) uses it in place of its action div, with that div's classes.
 */
export function PageHeaderActions({ className, children }: { className?: string; children: React.ReactNode }) {
  const t = useTranslations('common')
  const nonce = useNonce()
  const serverMarkup = useServerMarkup()
  const rootRef = React.useRef<HTMLDivElement>(null)
  const [state, setState] = React.useState<{ folded: FoldedAction[]; hosted: boolean }>({ folded: [], hosted: false })

  React.useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    // The boot script folded the server's bar with copies of the bar's rules:
    // they go now, before this first measure and before the browser paints.
    ;(root as HTMLDivElement & { __topbarBoot?: { drop: () => void } }).__topbarBoot?.drop()
    const run = () => {
      const measured = measureTopBar(root, pickFolded)
      const next = {
        folded: measured.folded.map(({ index, el, icon }) => ({
          key: `${index}:${labelOf(el)}`,
          label: labelOf(el),
          title: el.getAttribute('title') ?? undefined,
          disabled: isDisabled(el),
          destructive: el.className.includes('text-destructive'),
          icon,
          el,
        })),
        hosted: measured.hosted,
      }
      setState((prev) => (prev.hosted === next.hosted && sameActions(prev.folded, next.folded) ? prev : next))
    }
    run()

    // Our own fold mark is not in the filter, so marking never re-triggers.
    const mutations = new MutationObserver(run)
    mutations.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class', 'disabled', 'aria-disabled', 'hidden', 'title', 'aria-label'],
    })
    const header = root.closest<HTMLElement>('.page-header')
    const sizes = new ResizeObserver(run)
    if (header) {
      sizes.observe(header)
      // The title side changing (a status badge, a loaded name) moves the fit,
      // and so does a facts line beside it that fills in later (the invoice
      // editor's "Utkast · får nummer 004 när den skickas" is the bar's own
      // child, not the title's): the whole bar, without attributes, which
      // are the slot's own marks.
      mutations.observe(header, { childList: true, subtree: true, characterData: true })
    }
    const media = window.matchMedia(PHONE_QUERY)
    media.addEventListener('change', run)
    // The text face arriving changes every width without a mutation.
    let mounted = true
    void document.fonts?.ready.then(() => {
      if (mounted) run()
    })
    return () => {
      mounted = false
      mutations.disconnect()
      sizes.disconnect()
      media.removeEventListener('change', run)
      clearMarks(root, FOLDED_ATTR)
      clearMarks(root, COMPACT_ATTR)
      SLOT_ATTRS.forEach((attr) => root.removeAttribute(attr))
      if (header) {
        clearMarks(header, GONE_ATTR)
        header.removeAttribute(SHORT_ATTR)
        header.removeAttribute(WRAP_ATTR)
      }
    }
  }, [])

  return (
    <FoldedActionsContext.Provider value={state.folded}>
      {/* suppressHydrationWarning: the boot script marks the slot itself before hydration (measureTopBar). */}
      <div ref={rootRef} data-topbar-actions="" data-topbar-own-more="" className={className} suppressHydrationWarning>
        {children}
        {/* Always in the markup (data-topbar-own-more), shown only once the
            measure folded something into it (data-topbar-more-on,
            globals.css): so a bar the boot script folded shows it from the
            first paint. */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button data-topbar-more="" variant="ghost" size="icon-toolbar" aria-label={t('more_options')}>
              <EllipsisHorizontalIcon className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <FoldedItems items={state.folded} />
          </DropdownMenuContent>
        </DropdownMenu>
        {/* Server render only, as the kept page's boot script (KeptPageCover):
            it runs while the HTML is read, with the request's nonce, before
            the first paint. Not in a render made in the browser: such a
            script never runs, and the slot measures itself before the paint
            there anyway. */}
        {serverMarkup ? (
          <script
            suppressHydrationWarning
            nonce={typeof window === 'undefined' ? nonce : ''}
            dangerouslySetInnerHTML={{ __html: typeof window === 'undefined' ? topBarBootScript() : '' }}
          />
        ) : null}
      </div>
    </FoldedActionsContext.Provider>
  )
}

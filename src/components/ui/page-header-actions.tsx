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
import { pickFolded } from '@/components/ui/page-header-fold'

/** The same edge as the phone rules for .page-header in globals.css. */
const PHONE_QUERY = '(max-width: 767.98px)'
const CONTROL_SELECTOR = 'button, a[href], [role="button"]'
const FOLDED_ATTR = 'data-topbar-folded'
const COMPACT_ATTR = 'data-topbar-compact'
/** On what sits beside the title (a status, a facts line) once it has no room. */
const GONE_ATTR = 'data-topbar-gone'
/** On the slot once it has measured itself; until then CSS keeps a phone's bar to the primary. */
const READY_ATTR = 'data-topbar-ready'
/** On the bar when, beside both menus, the way back gives up its label for the phone's chevron. */
const SHORT_ATTR = 'data-topbar-short'
/**
 * On a phone's bar that still does not fit once the quieter actions have
 * folded (a primary too long to sit beside the title, as the invoice
 * editor's "Markera som skickad, bokför och ladda ner" at 390 px): the
 * actions take a row of their own under the title (globals.css).
 */
const WRAP_ATTR = 'data-topbar-wrap'
/** Below this the title says nothing, and the primary gives up its label. */
const MIN_TITLE_WIDTH = 40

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

const FoldedActionsContext = React.createContext<FoldedAction[]>([])

function labelOf(el: HTMLElement): string {
  return (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').replace(/\s+/g, ' ').trim()
}

function isDisabled(el: HTMLElement): boolean {
  return (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true'
}

/** A control with its own floating layer (a menu, a popover). */
function opensLayer(el: HTMLElement): boolean {
  return el.hasAttribute('aria-haspopup')
}

/**
 * Controls that keep their place in the bar: a picker shows its value there,
 * a "more" menu of the page's own (icon only) is already what folding makes,
 * and a split button's caret belongs to its primary (data-topbar-keep).
 */
function staysInBar(el: HTMLElement): boolean {
  if (el.hasAttribute('data-topbar-keep') || el.hasAttribute('data-topbar-overflow-host')) return true
  if (el.getAttribute('role') === 'combobox' || el.getAttribute('aria-haspopup') === 'listbox') return true
  return opensLayer(el) && !(el.textContent ?? '').trim()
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

/**
 * The symbol a control shows. A Button always carries its spinner, hidden
 * until it loads, and an icon is a sized box around its svg: so the first svg
 * that is on screen, with the box that sizes it.
 */
function iconOf(el: HTMLElement): Element | null {
  const svg = Array.from(el.querySelectorAll('svg')).find((node) => node.getClientRects().length > 0)
  if (!svg) return null
  const box = svg.parentElement
  return box && box !== el && box.childElementCount === 1 && !(box.textContent ?? '').trim() ? box : svg
}

function clearMarks(scope: HTMLElement, attr: string) {
  scope.querySelectorAll(`[${attr}]`).forEach((el) => el.removeAttribute(attr))
}

function isCut(el: Element): boolean {
  return el.scrollWidth > el.clientWidth + 1
}

/**
 * Whether a one-line text runs past its box at all. A line cut with
 * text-overflow draws its "…" on any overflow, a fraction of a pixel too,
 * where scrollWidth (rounded) still equals the box: Lönekörning 2027-01's
 * facts at 985 were 221 px of text in 220.2, read as a fit by isCut and
 * shown as "9 anställ…".
 */
function textOverflows(el: Element): boolean {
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
function breaksAWord(title: HTMLElement): boolean {
  const was = title.style.overflowWrap
  title.style.overflowWrap = 'normal'
  const broken = isCut(title)
  title.style.overflowWrap = was
  return broken
}

/** Whether the title's end runs on under the actions (it does not push them: the lead may shrink below it). */
function titleRunsUnder(title: HTMLElement | null, root: HTMLElement): boolean {
  if (!title) return false
  const a = title.getBoundingClientRect()
  const b = root.getBoundingClientRect()
  return a.top < b.bottom && b.top < a.bottom && a.right > b.left + 1
}

/** The filled button look of components/ui/button.tsx (variant default). */
function isFilled(el: HTMLElement): boolean {
  return el.className.includes('bg-primary')
}

function sameActions(a: FoldedAction[], b: FoldedAction[]): boolean {
  return (
    a.length === b.length &&
    a.every((x, i) => x.el === b[i].el && x.label === b[i].label && x.disabled === b[i].disabled && x.title === b[i].title)
  )
}

/**
 * Decides, from the rendered bar, which actions leave it when it does not
 * fit (a phone, or a narrow window beside both menus). Runs
 * before paint: the marks are cleared, the bar is measured as it would be
 * with every action in it, and only a bar that does not fit folds.
 */
function foldBar(root: HTMLElement): { folded: FoldedAction[]; hosted: boolean } {
  const header = root.closest<HTMLElement>('.page-header')
  clearMarks(root, FOLDED_ATTR)
  clearMarks(root, COMPACT_ATTR)
  if (header) {
    clearMarks(header, GONE_ATTR)
    header.removeAttribute(SHORT_ATTR)
    header.removeAttribute(WRAP_ATTR)
  }
  // From here the slot answers for the bar; the CSS that held a phone's bar
  // to its primary before this first measure lets go.
  root.setAttribute(READY_ATTR, '')
  const none = { folded: [], hosted: false }
  // At every width: a bar that fits folds nothing, and beside both menus a
  // window of 768-1024 px (an iPad) spilled its actions past the edge.
  if (!header) return none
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
  const phone = window.matchMedia(PHONE_QUERY).matches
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
  if (!phone && (titleRunsUnder(title, root) || underParent())) {
    if (parent) header.setAttribute(SHORT_ATTR, '')
    if (titleRunsUnder(title, root) || underParent()) header.setAttribute(WRAP_ATTR, '')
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
      pickFolded(controls.map((el) => ({ filled: isFilled(el), stays: staysInBar(el) || (!phone && el.getAttribute('role') === 'tab') })))
  const foldedSet = new Set(foldedIndexes.map((i) => controls[i]))

  const folded: FoldedAction[] = foldedIndexes.map((i) => {
    const el = controls[i]
    return {
      key: `${i}:${labelOf(el)}`,
      label: labelOf(el),
      title: el.getAttribute('title') ?? undefined,
      disabled: isDisabled(el),
      destructive: el.className.includes('text-destructive'),
      icon: iconOf(el),
      el,
    }
  })

  for (const el of foldedSet) {
    // A folded menu button stays laid out, unseen, at the bar's end: its
    // menu opens from where the "more" button is.
    if (opensLayer(el)) {
      el.setAttribute(FOLDED_ATTR, 'anchor')
      // The boxes around it, left with nothing else to show, take no gap in
      // the bar (globals.css): the yearly Moms bar at 390 px lost 8 px to an
      // empty Exportera box and split its title as "Mom" / "s". They stay in
      // the tree, so the anchor's menu still opens.
      let node: HTMLElement = el
      while (node.parentElement && node.parentElement !== root) {
        const parent = node.parentElement
        const onlyThis = Array.from(parent.childNodes).every(
          (child) => child === node || child.nodeType === Node.COMMENT_NODE || (child.nodeType === Node.TEXT_NODE && !(child.textContent ?? '').trim()),
        )
        if (!onlyThis) break
        parent.setAttribute(FOLDED_ATTR, 'around')
        node = parent
      }
      continue
    }
    // A wrapper left with nothing to show (a pager's two arrows) leaves with
    // its controls, so it takes no gap in the bar.
    let node = el
    while (node.parentElement && node.parentElement !== root) {
      const parent = node.parentElement
      const inside = controls.filter((c) => parent.contains(c))
      if (!inside.every((c) => foldedSet.has(c) && !opensLayer(c))) break
      node = parent
    }
    node.setAttribute(FOLDED_ATTR, '')
  }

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
    const cut = givesWay.some((other) => !other.hasAttribute(GONE_ATTR) && other.getClientRects().length > 0 && textOverflows(other))
    if (!cut && !(title && isCut(title))) break
    if (el.getClientRects().length > 0) el.setAttribute(GONE_ATTR, '')
  }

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
  const runsUnder = () => titleRunsUnder(title, root)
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
    if (primary && iconOf(primary)) primary.setAttribute(COMPACT_ATTR, '')
  }
  // Still under the actions beside both menus (a plain "Pausa" has no symbol
  // to give up its label for): the way back becomes the chevron a phone
  // always shows, its label still the link's name.
  if (!phone && runsUnder() && header.querySelector('.page-header-parent')) header.setAttribute(SHORT_ATTR, '')
  // Folded and still past the edge, or the title squeezed to nothing: on a
  // phone the actions go under the title rather than off the screen.
  if (phone && !fits) {
    const edge = header.getBoundingClientRect().right - (parseFloat(getComputedStyle(header).paddingRight) || 0)
    const past = header.scrollWidth > header.clientWidth + 1 || root.getBoundingClientRect().right > edge + 1
    const squeezed = !!title && (title.clientWidth < Math.min(MIN_TITLE_WIDTH, title.scrollWidth) || breaksAWord(title))
    if (past || squeezed) header.setAttribute(WRAP_ATTR, '')
  }

  const host = root.querySelector<HTMLElement>('[data-topbar-overflow-host]')
  return { folded, hosted: !!host && host.getClientRects().length > 0 }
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
  const rootRef = React.useRef<HTMLDivElement>(null)
  const [state, setState] = React.useState<{ folded: FoldedAction[]; hosted: boolean }>({ folded: [], hosted: false })

  React.useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const run = () => {
      const next = foldBar(root)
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
      if (header) {
        clearMarks(header, GONE_ATTR)
        header.removeAttribute(SHORT_ATTR)
        header.removeAttribute(WRAP_ATTR)
      }
    }
  }, [])

  const showMore = state.folded.length > 0 && !state.hosted

  return (
    <FoldedActionsContext.Provider value={state.folded}>
      <div ref={rootRef} data-topbar-actions="" className={className}>
        {children}
        {showMore && (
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
        )}
      </div>
    </FoldedActionsContext.Provider>
  )
}

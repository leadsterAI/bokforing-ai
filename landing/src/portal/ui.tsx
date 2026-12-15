// The stand-in's building blocks, drawn as the app draws them: the page's top bar, buttons,
// tags, segmented switches, tables that stack on a phone, dialogs, menus and toasts.
import { Fragment, createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation, useSearch } from 'wouter'
import { Icon, type IconName } from './icons'
import { cx, num } from './format'
import { useKept } from '../keepState'

// ---------------------------------------------------------------- shell hooks the pages use

export type ShellApi = {
  openSheet: () => void
  openPalette: () => void
  pickFiles: (where: 'inkorg' | 'arkiv') => void
}
export const ShellCtx = createContext<ShellApi>({ openSheet: () => {}, openPalette: () => {}, pickFiles: () => {} })
export const useShell = () => useContext(ShellCtx)

const phoneQuery = '(max-width: 767px)'
/** True on a phone-sized window, read at once so the first paint is already right. */
export function useIsPhone(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(phoneQuery).matches)
  useEffect(() => {
    const mq = window.matchMedia(phoneQuery)
    const on = () => setPhone(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return phone
}

/**
 * useState kept for this address for the tab's session (keepState.ts): a reload, or a visit back to
 * the page, shows it as the visitor left it (a search typed, a group open, more rows shown), as the
 * shell puts the scroll place back then too. ok says whether a kept value still fits.
 */
/**
 * The page's own width: a probe at the top of the page is measured, so the order's bar can fold its
 * outline actions into "..." wherever they would crowd the title (a phone, or a desktop with the
 * menus open), not only under a fixed screen width.
 */
export function usePageWidth() {
  const probe = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(1200)
  useLayoutEffect(() => {
    const el = probe.current
    if (!el) return
    const check = () => setW(el.clientWidth)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [probe, w] as const
}

/**
 * How many of a bar's quiet actions fit in `room` px, in order (13 px labels, about 7 px a
 * character, an icon and the button's sides): the rest fold into the bar's "...".
 */
export function fitting(actions: { label: string; icon?: string }[], room: number): number {
  let used = 0
  for (let i = 0; i < actions.length; i++) {
    used += actions[i].label.length * 7 + (actions[i].icon ? 44 : 26) + 8
    if (used > room) return i
  }
  return actions.length
}
/** The room a page's bar leaves for quiet actions: its width less the title, the primary and "...". */
export const barRoom = (pageW: number, primary: string | null, title = 300) => pageW - title - (primary ? primary.length * 7 + 52 : 0) - 44

export function useKeptHere<T>(name: string, initial: T | (() => T), ok?: (v: unknown) => boolean) {
  return useKept<T>(name, initial, { ok, always: true })
}

/** The query string as an object, and a way to change one value in it (kept in the address, so a reload keeps it). */
export function useQuery(): [URLSearchParams, (key: string, value: string | null) => void] {
  const [loc, navigate] = useLocation()
  const [, force] = useState(0)
  // Read through wouter's useSearch, so every reader re-renders when another part changes the
  // query (the settings top bar's Bjud in opens the drawer the section draws).
  const search = useSearch()
  const params = new URLSearchParams(search)
  const set = useCallback(
    (key: string, value: string | null) => {
      const p = new URLSearchParams(window.location.search)
      if (value === null || value === '') p.delete(key)
      else p.set(key, value)
      const q = p.toString()
      navigate(`${loc}${q ? `?${q}` : ''}`, { replace: true })
      force((n) => n + 1)
    },
    [loc, navigate],
  )
  return [params, set]
}

// ---------------------------------------------------------------- page and top bar

export function Page({
  title,
  parent,
  group,
  help,
  meta,
  actions,
  pager,
  below,
  titleMenu,
  editor,
  children,
}: {
  title: string
  /** An editor's one window (EditorPanes in views/sales.tsx): the canvas is the container its panes
   *  are laid out by, and they run to the panel's foot. */
  editor?: boolean
  /** The title as a picker, as the app's editor title switches the document type ("Ny faktura ▾"). */
  titleMenu?: MenuItem[]
  parent?: { label: string; href: string }
  /** The settings group the page sits in ("Företaget"), before the title from 640 px, not a link. */
  group?: string
  /** What the page is for, behind the "?" after the title (the app's section intro). */
  help?: ReactNode
  meta?: ReactNode
  actions?: ReactNode
  /** The DetailPager: prev/next in the list the record was opened from, first in the bar. */
  pager?: ReactNode
  /** On a phone the facts line is the page's first line under the bar. */
  below?: ReactNode
  children: ReactNode
}) {
  useEffect(() => {
    document.title = `${title} · bokföring.ai`
  }, [title])
  return (
    <div className={cx('pa-canvas', editor && 'is-editor')}>
      <header className="pa-bar">
        <div className="pa-bar-lead">
          {/* On a phone a page under another leads back to it; the menu is the tab bar's Mer, as the app's. */}
          {parent && (
            <Link href={parent.href} className="pa-bar-back" aria-label={parent.label}>
              <Icon name="chevronLeft" />
            </Link>
          )}
          {parent && (
            <Link href={parent.href} className="pa-bar-parent">
              {parent.label}
              <Icon name="chevronRight" className="pa-chev" />
            </Link>
          )}
          {group && !parent && (
            <span className="pa-bar-group">
              {group}
              <Icon name="chevronRight" className="pa-chev" />
            </span>
          )}
          {titleMenu ? (
            <h1>
              <Menu label={`${title}, byt dokumenttyp`} className="pa-titlepick" width={220} items={titleMenu} trigger={<>{title}<Icon name="chevronDown" className="pa-chev" /></>} />
            </h1>
          ) : (
            <h1>{title}</h1>
          )}
          {help && <Help>{help}</Help>}
          {meta && <div className="pa-bar-meta is-wide">{meta}</div>}
        </div>
        {(actions || pager) && (
          <div className="pa-bar-actions">
            {pager}
            {actions}
          </div>
        )}
      </header>
      {(below ?? meta) && <div className="pa-below">{below ?? meta}</div>}
      {children}
    </div>
  )
}

// ---------------------------------------------------------------- buttons, tags, amounts

type BtnKind = 'primary' | 'outline' | 'ghost' | 'danger' | 'danger-outline' | 'ok'
export function Btn({
  children,
  kind = 'outline',
  size,
  icon,
  href,
  onClick,
  disabled,
  title,
  className,
  type = 'button',
  wide,
  'aria-label': ariaLabel,
}: {
  children?: ReactNode
  kind?: BtnKind
  size?: 'tb' | 'lg' | 'icon'
  icon?: IconName
  href?: string
  onClick?: (e: React.MouseEvent) => void
  disabled?: boolean
  title?: string
  className?: string
  type?: 'button' | 'submit'
  wide?: boolean
  /** A fuller name than the words on the button (Lägg tillbaka {name}). */
  'aria-label'?: string
}) {
  const cls = cx('pa-btn', `is-${kind}`, size && `is-${size}`, wide && 'is-wide', className)
  const inner = (
    <>
      {icon && <Icon name={icon} />}
      {children}
    </>
  )
  if (href)
    return (
      <Link href={href} className={cls} title={title} onClick={onClick}>
        {inner}
      </Link>
    )
  return (
    <button type={type} className={cls} onClick={onClick} disabled={disabled} title={title} aria-label={ariaLabel ?? (size === 'icon' ? title : undefined)}>
      {inner}
    </button>
  )
}

export function Badge({ tone, children }: { tone?: 'warn' | 'bad' | 'ok' | 'outline' | 'blue'; children: ReactNode }) {
  return <span className={cx('pa-badge', tone && `is-${tone}`)}>{children}</span>
}

/** An amount in a row: whole kronor, no unit, green when money comes in (where asked). */
export function Amt({ v, sign = false, kr = false }: { v: number; sign?: boolean; kr?: boolean }) {
  return (
    <span className={cx('pa-num', sign && v > 0 && 'pa-pos')}>
      {sign && v > 0 ? '+' : ''}
      {num(v)}
      {kr ? ' kr' : ''}
    </span>
  )
}

// ---------------------------------------------------------------- toolbar pieces

export function Seg<T extends string>({ items, value, onChange, label }: { items: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; label?: string }) {
  return (
    <div className="pa-seg" role="group" aria-label={label}>
      {items.map((it) => (
        <button key={it.id} type="button" aria-pressed={it.id === value} onClick={() => onChange(it.id)}>
          {it.label}
          {it.count !== undefined && <span className="pa-c">{it.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="pa-search">
      <Icon name="magnifyingGlass" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  )
}

// ---------------------------------------------------------------- bulk selection

/** A list's ticked rows, as the app's useBulkSelection. */
export type BulkSelection = {
  ids: ReadonlySet<string>
  /** One row; extend (a shift-click) ticks or unticks every row from the last one pressed. */
  toggle: (id: string, extend?: boolean) => void
  selectAll: () => void
  /** These rows and no others (those of them the view holds). */
  selectOnly: (ids: Iterable<string>) => void
  /** These rows out, as after an action that took them. */
  deselect: (ids: Iterable<string>) => void
  clear: () => void
  /** Every row the view can tick is ticked (false when there are none). */
  allSelected: boolean
}

/**
 * Row ticks, as the app's useBulkSelection: the selection only ever holds rows the view holds and
 * can act on, so an action never takes a row out of sight, and a row a filter, a tab or a search hid
 * leaves it for good. A shift-click ticks every row between the last one pressed and this one, in
 * the order on screen; Markera alla takes the whole view, rows under "Visa fler" too. visibleIds are
 * the rows that can be ticked, in the order shown. Kept with the page, so a reload ticks the same rows.
 */
export function useBulkSelection(name: string, visibleIds: readonly string[]): BulkSelection {
  const key = visibleIds.join('\u0000')
  const visible = useMemo(() => (key === '' ? [] : key.split('\u0000')), [key])
  const [kept, setKept] = useKeptHere<ReadonlySet<string>>(`val:${name}`, () => new Set())
  const anchor = useRef<string | null>(null)
  const ids = useMemo(() => {
    const out = new Set<string>()
    for (const id of visible) if (kept.has(id)) out.add(id)
    return out
  }, [kept, visible])
  // A row that left the view leaves the kept selection too, so it never comes back ticked.
  useEffect(() => {
    if (ids.size !== kept.size) setKept(ids)
  }, [ids, kept, setKept])
  const toggle = useCallback(
    (id: string, extend = false) => {
      const next = new Set(ids)
      const on = !ids.has(id)
      // No anchor while nothing is ticked: a range from a row no longer ticked would sweep in rows never picked.
      const from = anchor.current === null || ids.size === 0 ? -1 : visible.indexOf(anchor.current)
      const to = visible.indexOf(id)
      const put = (x: string) => (on ? next.add(x) : next.delete(x))
      if (!extend || from < 0 || to < 0) put(id)
      else for (let i = Math.min(from, to); i <= Math.max(from, to); i++) put(visible[i])
      anchor.current = id
      setKept(next)
    },
    [ids, visible, setKept],
  )
  const selectAll = useCallback(() => {
    anchor.current = null
    setKept(new Set(visible))
  }, [visible, setKept])
  const selectOnly = useCallback(
    (want: Iterable<string>) => {
      const w = new Set(want)
      anchor.current = null
      setKept(new Set(visible.filter((id) => w.has(id))))
    },
    [visible, setKept],
  )
  const deselect = useCallback(
    (drop: Iterable<string>) => {
      const d = new Set(drop)
      setKept((had) => new Set([...had].filter((id) => !d.has(id))))
    },
    [setKept],
  )
  const clear = useCallback(() => {
    anchor.current = null
    setKept(new Set())
  }, [setKept])
  return { ids, toggle, selectAll, selectOnly, deselect, clear, allSelected: visible.length > 0 && ids.size === visible.length }
}

/**
 * A row's tick, as the app's RowSelectCheckbox: 16 px with 4 px corners, a hairline ring at rest and
 * the dark fill with a white tick when on. It shows while its row is hovered or holds focus, always
 * on a touch screen, and on every row once anything is ticked; a press on it never opens the row.
 * mixed: some of a group's rows are ticked (drawn as ticked, as the app's).
 */
export function RowTick({ on, mixed = false, label, onToggle }: { on: boolean; mixed?: boolean; label: string; onToggle: (extend: boolean) => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={mixed ? 'mixed' : on}
      aria-label={label}
      className="pa-tick"
      data-on={on || mixed ? '1' : undefined}
      onClick={(e) => {
        e.stopPropagation()
        onToggle(e.shiftKey)
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m4.5 12.75 6 6 9-13.5" />
      </svg>
    </button>
  )
}

/**
 * A list's bulk bar, as the app's BulkSelectionBar on its FloatingBulkBar: frosted, floating over the
 * foot of the page (clear of a phone's tab bar), centred on the page beside the menu. The count in
 * bold, what the ticked rows come to after a dot when the list says it, the list's actions, then the
 * select-all link while something the view holds is unticked, and the clear link. Nothing while
 * nothing is ticked.
 */
export function BulkBar({
  sel,
  label,
  amount,
  selectAll,
  clear = 'Rensa',
  busy = false,
  panel,
  children,
}: {
  sel: BulkSelection
  /** The words after the count: "fakturor valda". */
  label: (n: number) => string
  amount?: string
  selectAll?: string
  clear?: string
  busy?: boolean
  /** A panel that opens above the bar (Godkänn's summary, Avvisa's reasons). */
  panel?: ReactNode
  children?: ReactNode
}) {
  const n = sel.ids.size
  if (n === 0) return null
  return (
    <Portal>
      <div className="pa-bulkbar">
        {panel && <div className="pa-bulkpanel">{panel}</div>}
        <span className="pa-bulkbar-count">
          <strong>{n}</strong> {label(n)}
          {amount && (
            <>
              <span aria-hidden="true" className="pa-muted"> · </span>
              <strong>{amount}</strong>
            </>
          )}
        </span>
        <div className="pa-bulkbar-acts">
          {children}
          {selectAll && !sel.allSelected && (
            <button type="button" className="pa-qlink" onClick={sel.selectAll} disabled={busy}>
              {selectAll}
            </button>
          )}
          <button type="button" className="pa-qlink" onClick={sel.clear} disabled={busy}>
            {clear}
          </button>
        </div>
      </div>
    </Portal>
  )
}

/** A table's row ticks: which rows can be ticked, each tick's name, and a folded group's own tick. */
export type TableSelect<T> = {
  sel: BulkSelection
  can: (r: T) => boolean
  label: (r: T) => string
  /** A fold's tick (the invoice list per customer, #5069): every tickable row under it. */
  foldLabel?: (s: TableSection<T>) => string
  /** false: other rows' ticks stay hidden while something is ticked (Betalningar's Att signera). */
  reveal?: false
}

// ---------------------------------------------------------------- tables

export type Col<T> = {
  key: string
  label: ReactNode
  cell: (row: T) => ReactNode
  align?: 'r'
  cls?: string
  /** How the column shows on a phone: the row's title, its amount, a line under it, or not at all. */
  phone?: 'title' | 'amount' | 'sub' | false
  /** false: only for the phone's lines, never a column on a wide screen. */
  desk?: false
  /** Shown only when the table has room (760 px or more), as the app's lg:table-cell columns: a
   *  long column that would squeeze the names steps aside on a narrow screen. */
  roomy?: true
  /** As narrow as its content: the column keeps its width when a fold row spans it. */
  shrink?: true
}

/** A list in sections, as the app's grouped lists (lib/lists/group-rows): a header line over each
 *  section's rows, or, for a fold (the invoice list per customer, #5069), one row with the name, how
 *  many and their sum, which opens the rows under it. A folded section takes one line of the page. */
export type TableSection<T> = {
  key: string
  head: ReactNode
  rows: T[]
  fold?: { open: boolean; onToggle: () => void; name: string; count: number; sum: ReactNode }
}

/** Rows in sections, as the app's lib/lists/group-rows: keyOf picks a row's section; order is a fixed
 *  list (which also leaves out keys not in it) or a comparator of the keys that occur; rows keep their
 *  order inside a section. make gives each section its header line or fold. */
export function sectionsOf<T>(
  rows: T[],
  keyOf: (r: T) => string,
  order: readonly string[] | ((a: string, b: string) => number),
  make: (key: string, rows: T[]) => Pick<TableSection<T>, 'head' | 'fold'>,
): TableSection<T>[] {
  const buckets = new Map<string, T[]>()
  for (const r of rows) {
    const k = keyOf(r)
    const list = buckets.get(k)
    if (list) list.push(r)
    else buckets.set(k, [r])
  }
  const keys = typeof order === 'function' ? [...buckets.keys()].sort(order) : order.filter((k) => buckets.has(k))
  return keys.map((key) => ({ key, rows: buckets.get(key)!, ...make(key, buckets.get(key)!) }))
}

/** A month section's name, "December 2026", from its key 2026-12. */
export function monthHead(key: string): string {
  const [y, m] = key.split('-').map(Number)
  const name = new Intl.DateTimeFormat('sv-SE', { month: 'long' }).format(new Date(Date.UTC(y, m - 1, 15)))
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`
}

/** A row's fold-out, as the app's RowFoldout: it opens from nothing to its height (300 ms, ease-out) a
 *  frame after it is drawn, and closes at once. instant: drawn open (a reload keeps the row open). */
export function Unfold({ children, instant = false }: { children: ReactNode; instant?: boolean }) {
  const [shown, setShown] = useState(instant)
  useEffect(() => {
    if (shown) return
    const f = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(f)
  }, [shown])
  return (
    <div className={cx('pa-unfold', shown && 'is-shown')}>
      <div>{children}</div>
    </div>
  )
}

/** Rows that fold out in place, one at a time (the app's Verifikat list): which is open, and what it shows. */
export type TableUnfold<T> = { open: string | null; body: (r: T) => ReactNode; instant?: boolean }

export function Table<T>({
  rows,
  cols,
  rowKey,
  onRow,
  foot,
  empty,
  limit = 60,
  rowClass,
  sections,
  select,
  unfold,
}: {
  rows: T[]
  cols: Col<T>[]
  rowKey: (r: T) => string
  onRow?: (r: T) => void
  foot?: ReactNode
  empty?: ReactNode
  limit?: number
  rowClass?: (r: T) => string | undefined
  /** The rows in sections instead of one run (the app's Gruppera). */
  sections?: TableSection<T>[]
  /** Row ticks in a first column of their own, as the app's lists on useBulkSelection. */
  select?: TableSelect<T>
  /** The open row's fold-out under it; onRow then opens and closes it. */
  unfold?: TableUnfold<T>
}) {
  const phone = useIsPhone()
  const isOpen = (r: T) => !!unfold && unfold.open === rowKey(r)
  const foldOf = (r: T) => (isOpen(r) && unfold ? <Unfold instant={unfold.instant}>{unfold.body(r)}</Unfold> : null)
  const picking = !!select && select.reveal !== false && select.sel.ids.size > 0
  // A row's tick, or the empty place of one that cannot be ticked.
  const tickOf = (r: T) =>
    select && select.can(r) ? <RowTick on={select.sel.ids.has(rowKey(r))} label={select.label(r)} onToggle={(x) => select.sel.toggle(rowKey(r), x)} /> : null
  // A fold's tick: every tickable row under it; a press ticks them all, or unticks them when all are.
  const foldTick = (sec: TableSection<T>) => {
    if (!select?.foldLabel) return null
    const mine = sec.rows.filter(select.can).map(rowKey)
    if (mine.length === 0) return null
    const n = mine.filter((id) => select.sel.ids.has(id)).length
    return (
      <RowTick
        on={n === mine.length}
        mixed={n > 0 && n < mine.length}
        label={select.foldLabel(sec)}
        onToggle={() => (n === mine.length ? select.sel.deselect(mine) : select.sel.selectOnly([...select.sel.ids, ...mine]))}
      />
    )
  }
  const picked = (r: T) => !!select && select.sel.ids.has(rowKey(r))
  // How many rows "Visa fler" has opened, kept with the page (one table a page, named by its columns).
  const [shown, setShown] = useKeptHere(`visa:${cols.map((c) => c.key).join('')}`, limit, (v) => Number.isInteger(v) && (v as number) >= limit)
  if (rows.length === 0 && empty) return <>{empty}</>
  // The lines on screen: a section's header, then its rows unless it is folded. A row, and a folded
  // section, each take one line of the page; a plain header rides along with its rows.
  type Line = { kind: 'head'; s: TableSection<T>; first: boolean } | { kind: 'row'; r: T }
  const lines: Line[] = []
  let total = 0
  if (sections) {
    sections.forEach((sec, i) => {
      lines.push({ kind: 'head', s: sec, first: i === 0 })
      if (sec.fold && !sec.fold.open) total += 1
      else for (const r of sec.rows) { lines.push({ kind: 'row', r }); total += 1 }
    })
  } else for (const r of rows) { lines.push({ kind: 'row', r }); total += 1 }
  const shownLines: Line[] = []
  let used = 0
  for (const l of lines) {
    const cost = l.kind === 'row' || (l.s.fold && !l.s.fold.open) ? 1 : 0
    if (used + cost > shown) break
    used += cost
    shownLines.push(l)
  }
  // A header with nothing shown under it waits for "Visa fler".
  while (shownLines.length && shownLines[shownLines.length - 1].kind === 'head') {
    const last = shownLines[shownLines.length - 1] as Extract<Line, { kind: 'head' }>
    if (last.s.fold && !last.s.fold.open) break
    shownLines.pop()
  }
  const more = total - used
  const moreBtn = more > 0 && (
    <button type="button" className="pa-more" style={{ width: '100%' }} onClick={() => setShown((n) => n + 100)}>
      Visa fler ({more} kvar)
    </button>
  )
  if (phone) {
    const title = cols.find((c) => c.phone === 'title') ?? cols[0]
    const amount = cols.find((c) => c.phone === 'amount')
    const subs = cols.filter((c) => c.phone === 'sub')
    return (
      <div>
        <div className={cx('pa-plist', picking && 'is-picking')}>
          {shownLines.map((line) => {
            if (line.kind === 'head') {
              const f = line.s.fold
              const foldBody = f && (
                <span className="pa-prow-top">
                  <span>
                    <Icon name="chevronRight" className={cx('pa-foldchev', f.open && 'is-open')} />
                    <span className="pa-foldname">{f.name}</span>
                    <span className="pa-muted pa-num">({f.count})</span>
                  </span>
                  <span className="pa-num">{f.sum}</span>
                </span>
              )
              if (f && select)
                return (
                  <div key={`h-${line.s.key}`} className="pa-prow pa-pfold has-tick">
                    <span className="pa-prow-tick">{foldTick(line.s)}</span>
                    <button type="button" className="pa-prow-main" aria-expanded={f.open} onClick={f.onToggle}>
                      {foldBody}
                    </button>
                  </div>
                )
              return f ? (
                <button key={`h-${line.s.key}`} type="button" className="pa-prow pa-pfold" aria-expanded={f.open} onClick={f.onToggle}>
                  {foldBody}
                </button>
              ) : (
                <p key={`h-${line.s.key}`} className={cx('pa-phead', line.first && 'is-first')}>{line.s.head}</p>
              )
            }
            const r = line.r
            const body = (
              <>
                <div className="pa-prow-top">
                  <span>{title.cell(r)}</span>
                  {amount && <span>{amount.cell(r)}</span>}
                </div>
                {subs.length > 0 && (
                  <div className="pa-prow-sub">
                    {subs.map((c) => (
                      <span key={c.key}>{c.cell(r)}</span>
                    ))}
                  </div>
                )}
              </>
            )
            // With ticks the row is a frame: the tick beside the part that opens the row, never inside it.
            const rowEl = select ? (
              <div key={rowKey(r)} className={cx('pa-prow has-tick', picked(r) && 'is-picked', isOpen(r) && 'is-open', rowClass?.(r))}>
                <span className="pa-prow-tick">{tickOf(r)}</span>
                {onRow ? (
                  <button type="button" className="pa-prow-main" aria-expanded={unfold ? isOpen(r) : undefined} onClick={() => onRow(r)}>
                    {body}
                  </button>
                ) : (
                  <div className="pa-prow-main">{body}</div>
                )}
              </div>
            ) : onRow ? (
              <button key={rowKey(r)} type="button" className={cx('pa-prow', isOpen(r) && 'is-open', rowClass?.(r))} style={{ width: '100%', textAlign: 'left' }} aria-expanded={unfold ? isOpen(r) : undefined} onClick={() => onRow(r)}>
                {body}
              </button>
            ) : (
              <div key={rowKey(r)} className={cx('pa-prow', rowClass?.(r))}>
                {body}
              </div>
            )
            if (!isOpen(r)) return rowEl
            return (
              <Fragment key={rowKey(r)}>
                {rowEl}
                <div className="pa-unfold-p">{foldOf(r)}</div>
              </Fragment>
            )
          })}
        </div>
        {foot && <div className="pa-prow" style={{ fontWeight: 500, color: 'var(--pa-strong)' }}>{foot}</div>}
        {moreBtn}
      </div>
    )
  }
  const wide = cols.filter((c) => c.desk !== false)
  return (
    <div className={cx('pa-tablewrap', wide.some((c) => c.roomy) && 'is-cq')}>
      <table className={cx('pa-table', picking && 'is-picking')}>
        {sections && (
          // With fold rows spanning the first two columns, the widths are set here, as the rows
          // below would set them: the number column as narrow as it can be, the name column the rest.
          <colgroup>
            {select && <col style={{ width: 26 }} />}
            {wide.map((c) => (
              <col key={c.key} style={c.shrink ? { width: 1 } : c.cls?.split(' ').includes('is-cut') ? { width: '100%' } : undefined} />
            ))}
          </colgroup>
        )}
        <thead>
          <tr>
            {select && <th className="is-tick" aria-hidden="true" />}
            {wide.map((c) => (
              <th key={c.key} className={cx(c.align === 'r' && 'is-r', c.roomy && 'is-roomy')} style={c.shrink ? { width: 1 } : undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shownLines.map((line) => {
            if (line.kind === 'head') {
              const f = line.s.fold
              if (!f)
                return (
                  <tr key={`h-${line.s.key}`} className={cx('pa-tgroup', line.first && 'is-first')}>
                    <td colSpan={wide.length + (select ? 1 : 0)}>{line.s.head}</td>
                  </tr>
                )
              // The fold row: the name and how many over the first two columns, the sum under the
              // amount, and a press anywhere on it folds the rows out or in.
              const amountAt = wide.findIndex((c) => c.phone === 'amount')
              return (
                <tr key={`h-${line.s.key}`} className="pa-foldrow is-link" onClick={f.onToggle}>
                  {select && (
                    <td className="is-tick" onClick={(e) => e.stopPropagation()}>
                      {foldTick(line.s)}
                    </td>
                  )}
                  <td colSpan={2} className="is-cut">
                    <button
                      type="button"
                      className="pa-foldbtn"
                      aria-expanded={f.open}
                      onClick={(e) => {
                        e.stopPropagation()
                        f.onToggle()
                      }}
                    >
                      <Icon name="chevronRight" className={cx('pa-foldchev', f.open && 'is-open')} />
                      <span className="pa-foldname" title={f.name}>{f.name}</span>
                      <span className="pa-muted pa-num">({f.count})</span>
                    </button>
                  </td>
                  {wide.slice(2).map((c, i) => (
                    <td key={c.key} className={cx(c.align === 'r' && 'is-r', c.roomy && 'is-roomy')}>
                      {i + 2 === amountAt ? <span className="pa-num pa-strong">{f.sum}</span> : null}
                    </td>
                  ))}
                </tr>
              )
            }
            const r = line.r
            const tr = (
              <tr
                key={rowKey(r)}
                className={cx(onRow && 'is-link', picked(r) && 'is-picked', isOpen(r) && 'is-open', rowClass?.(r))}
                onClick={onRow ? () => onRow(r) : undefined}
                tabIndex={onRow ? 0 : undefined}
                onKeyDown={
                  onRow
                    ? (e) => {
                        // A fold-out row opens with Enter or Space, as the app's (role button).
                        if (e.target !== e.currentTarget) return
                        if (e.key === 'Enter' || (unfold && e.key === ' ')) {
                          e.preventDefault()
                          onRow(r)
                        }
                      }
                    : undefined
                }
              >
                {select && (
                  <td className="is-tick" onClick={(e) => e.stopPropagation()}>
                    {tickOf(r)}
                  </td>
                )}
                {wide.map((c) => (
                  <td key={c.key} className={cx(c.align === 'r' && 'is-r', c.cls, c.roomy && 'is-roomy')}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            )
            if (!isOpen(r)) return tr
            return (
              <Fragment key={rowKey(r)}>
                {tr}
                <tr className="pa-unfold-row">
                  <td colSpan={wide.length + (select ? 1 : 0)}>{foldOf(r)}</td>
                </tr>
              </Fragment>
            )
          })}
        </tbody>
        {foot && (
          <tfoot>
            <tr>
              {select && <td className="is-tick" />}
              {foot}
            </tr>
          </tfoot>
        )}
      </table>
      {moreBtn}
    </div>
  )
}

// ---------------------------------------------------------------- the list a record was opened from

/** The list a record page was opened from, as the app's list-context (sessionStorage, per tab): its
 *  rows in order and its address, for the page's prev/next pager and its way back. */
type ListContext = { ids: string[]; href: string }
const listKey = (list: string) => `bf-list:${list}`
export function rememberList(list: string, ids: string[], href = window.location.pathname.replace(/^.*?\/app(?=\/|$)/, '') + window.location.search) {
  try {
    sessionStorage.setItem(listKey(list), JSON.stringify({ ids, href: href || '/' }))
  } catch {
    // Storage blocked: the pager just does not show.
  }
}
function readList(list: string): ListContext | null {
  try {
    const x = JSON.parse(sessionStorage.getItem(listKey(list)) ?? 'null')
    return x && Array.isArray(x.ids) && typeof x.href === 'string' ? x : null
  } catch {
    return null
  }
}
/** Where a record page's way back leads: the list as it was when the record was opened from it. */
export function listBack(list: string, id: string, base: string): string {
  const c = readList(list)
  return c && c.ids.includes(id) && (c.href === base || c.href.startsWith(`${base}?`)) ? c.href : base
}

/**
 * The app's DetailPager: two quiet chevrons around "n av m" for the record before and after this one in
 * the list it was opened from, and the arrow keys (not while typing, with a modifier or with a dialog
 * or menu open). Nothing when the page was not opened from a list, or the list holds one record.
 */
export function DetailPager({ list, base, id, keyboard = true }: { list: string; base: string; id: string; keyboard?: boolean }) {
  const [, navigate] = useLocation()
  const [ctx] = useState(() => readList(list))
  const at = ctx ? ctx.ids.indexOf(id) : -1
  const prev = at > 0 ? ctx!.ids[at - 1] : null
  const next = at >= 0 && ctx && at < ctx.ids.length - 1 ? ctx.ids[at + 1] : null
  const go = (to: string | null) => to && navigate(`${base}/${to}`, { replace: true })
  useEffect(() => {
    if (at < 0 || !keyboard) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      if (e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
      if (document.querySelector('[role="dialog"], [role="menu"], [role="listbox"]')) return
      go(e.key === 'ArrowLeft' ? prev : next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (!ctx || at < 0 || ctx.ids.length < 2) return null
  return (
    <div className="pa-pager">
      <button type="button" className="pa-btn is-ghost is-icon is-tb" aria-label="Föregående post" disabled={!prev} onClick={() => go(prev)}>
        <Icon name="chevronLeft" />
      </button>
      <span className="pa-pager-pos">
        {at + 1} av {ctx.ids.length}
      </span>
      <button type="button" className="pa-btn is-ghost is-icon is-tb" aria-label="Nästa post" disabled={!next} onClick={() => go(next)}>
        <Icon name="chevronRight" />
      </button>
    </div>
  )
}

// ---------------------------------------------------------------- simple blocks

/** An empty state; icon null leaves the mark out, as the app's EmptyState without one. */
export function Empty({ icon = 'checkCircle', title, text, children }: { icon?: IconName | null; title: string; text?: string; children?: ReactNode }) {
  return (
    <div style={{ padding: '40px 0 32px', display: 'grid', justifyItems: 'start', gap: 6, maxWidth: 520 }}>
      {icon && (
        <span style={{ display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 10, background: 'var(--pa-wash-60)', color: 'var(--pa-muted)', marginBottom: 6 }}>
          <Icon name={icon} />
        </span>
      )}
      <p className="pa-h3">{title}</p>
      {text && <p className="pa-muted">{text}</p>}
      {children && <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>{children}</div>}
    </div>
  )
}

export function KV({ rows, left = false }: { rows: [ReactNode, ReactNode][]; left?: boolean }) {
  return (
    <dl className={cx('pa-kv', left && 'is-left')} style={{ margin: 0 }}>
      {rows.map(([k, v], i) => (
        <div key={i}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Section({ title, action, children, id }: { title: string; action?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id}>
      <div className="pa-sechead" style={{ marginBottom: 8 }}>
        <h2 className="pa-h3">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Note({ children, tone, icon = 'lightBulb' }: { children: ReactNode; tone?: 'blue' | 'warn'; icon?: IconName }) {
  return (
    <div className={cx('pa-note', tone && `is-${tone}`)}>
      <Icon name={icon} />
      <div style={{ minWidth: 0 }}>{children}</div>
    </div>
  )
}

export function Stat({ label, value, sub, href }: { label: string; value: ReactNode; sub?: ReactNode; href?: string }) {
  const body = (
    <>
      <p className="pa-stat-label">{label}</p>
      <p className="pa-stat-value pa-display">{value}</p>
      {sub && <p className="pa-stat-sub">{sub}</p>}
    </>
  )
  return href ? (
    <Link href={href} className="pa-stat">
      {body}
    </Link>
  ) : (
    <div className="pa-stat">{body}</div>
  )
}

// ---------------------------------------------------------------- form controls

export function Field({ label, hint, children, error }: { label: ReactNode; hint?: string; children: ReactNode; error?: string }) {
  return (
    <label className="pa-field">
      <span className="pa-label">{label}</span>
      {children}
      {error ? <span className="pa-err">{error}</span> : hint ? <span className="pa-hint">{hint}</span> : null}
    </label>
  )
}

export function Switch({ on, onChange, label, disabled, small }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; small?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={cx('pa-switch', small && 'is-small')} disabled={disabled} onClick={() => onChange(!on)} />
}

export function Choice<T extends string>({ options, value, onChange }: { options: { id: T; label: string; sub?: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div style={{ display: 'grid', gap: 8 }} role="radiogroup">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} className="pa-radio" data-on={o.id === value ? '1' : '0'} onClick={() => onChange(o.id)}>
          <span className="pa-radio-dot" />
          <span style={{ minWidth: 0 }}>
            <span className="pa-strong" style={{ display: 'block' }}>
              {o.label}
            </span>
            {o.sub && <span className="pa-xs pa-muted">{o.sub}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- overlays

// Escape closes only the topmost open layer: a menu inside a dialog, or a picker over a dialog,
// closes alone and leaves what is under it open, as the app's dialogs do.
// A layer keeps its place while open (the latest onClose is read through a ref), so a dialog
// that re-renders under a picker does not climb above it.
const escLayers: object[] = []
export function useEscape(open: boolean, onClose: () => void) {
  const latest = useRef(onClose)
  useLayoutEffect(() => {
    latest.current = onClose
  })
  useEffect(() => {
    if (!open) return
    const layer = {}
    escLayers.push(layer)
    const k = (e: KeyboardEvent) => e.key === 'Escape' && escLayers[escLayers.length - 1] === layer && latest.current()
    window.addEventListener('keydown', k)
    return () => {
      window.removeEventListener('keydown', k)
      escLayers.splice(escLayers.indexOf(layer), 1)
    }
  }, [open])
}

/** Portaled into the stand-in's root so its styles apply. */
export function Portal({ children }: { children: ReactNode }) {
  const root = typeof document !== 'undefined' ? document.getElementById('pa-root') : null
  const [, redraw] = useState(0)
  // A demo drawn anew is rendered while the old one is still on the page: a portal opened in that
  // render lands in the old root, which the same commit takes away. Draw again into the one that stayed.
  useLayoutEffect(() => {
    if (root && !root.isConnected) redraw((n) => n + 1)
  })
  return root ? createPortal(children, root) : <>{children}</>
}

// A press that edits without a change event, as the app's dialog.tsx: a button (add or remove a row,
// a checkbox, a menu's pick), a list option or a menu item.
const EDITING_CONTROL = 'button, [role="option"], [role^="menuitem"], [role="radio"], [role="checkbox"], [role="switch"]'

/**
 * doc: the app's document preview (PreviewDialog, size "document"): nearly the window's height,
 * a 56 px title bar with its own buttons (headExtra) and the pages on a muted ground.
 * hold, as the app's form dialogs (#5116): "edited" (its create drawers and the customer card's
 * edit dialog) closes on Esc and on the veil only until something is typed or picked in the body;
 * "form" (the verifikat, employee and schedule dialogs) never closes on the veil, and holds Esc once
 * edited. The X and Avbryt always close.
 */
const ONE_LINE = new Set(['text', 'search', 'email', 'tel', 'url', 'number', 'password'])
/**
 * enter: the app's submitOnEnter (#5134) for a dialog that is not a form: Enter in a one-line field
 * (never a value picker, a textarea or a select, never mid-composition) or Ctrl/Cmd+Enter anywhere
 * presses the primary. The caller checks what enables the primary.
 */
export function Dialog({ open, onClose, title, children, foot, wide, narrow, drawer, doc, headExtra, help, hold, enter, enterAll }: { open: boolean; onClose: () => void; title: string; children: ReactNode; foot?: ReactNode; wide?: boolean; narrow?: boolean; drawer?: boolean; doc?: boolean; headExtra?: ReactNode; help?: HelpContent; hold?: 'edited' | 'form'; enter?: () => void; enterAll?: boolean | 'primary' }) {
  const edited = useRef(false)
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (open) edited.current = false
  }, [open])
  // Opening focus, as the app's dialogs (#5134): on the first field when the dialog has one, never on
  // a button; a field that asks for focus itself keeps it. On a touch screen the dialog takes the
  // focus itself, so no keyboard rises over a dialog that opens calmly.
  useEffect(() => {
    if (!open) return
    const el = box.current
    if (!el || el.contains(document.activeElement)) return
    const coarse = window.matchMedia('(pointer: coarse)').matches
    // enterAll 'primary': a confirm whose focus starts on its primary, as the app's SendConfirmDialog.
    const primary = enterAll === 'primary' ? el.querySelector<HTMLElement>('.pa-dialog-foot .pa-btn.is-primary:not([disabled])') : null
    if (primary) return primary.focus({ preventScroll: true })
    // A value picker opens its list on focus, so the focus goes to the next field instead.
    const field = coarse ? null : el.querySelector<HTMLElement>('.pa-dialog-body input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([disabled]):not([role=combobox]), .pa-dialog-body textarea:not([disabled]), .pa-dialog-body select:not([disabled])')
    ;(field ?? el).focus({ preventScroll: true })
  }, [open])
  useEscape(open, () => {
    if (hold && edited.current) return
    onClose()
  })
  if (!open) return null
  const mark = () => {
    edited.current = true
  }
  const track = hold
    ? {
        onChange: (e: { nativeEvent: Event }) => {
          if (e.nativeEvent.isTrusted) mark()
        },
        onPointerDown: (e: { target: EventTarget | null }) => {
          if ((e.target as Element | null)?.closest?.(EDITING_CONTROL)) mark()
        },
        onKeyDown: (e: { key: string }) => {
          if (e.key === 'Enter' || e.key === ' ') mark()
        },
        onDoubleClick: mark,
        onDrop: mark,
      }
    : {}
  return (
    <Portal>
      <div
        className="pa-veil"
        onClick={() => {
          if (hold === 'form' || (hold && edited.current)) return
          onClose()
        }}
        aria-hidden
      />
      <div
        ref={box}
        tabIndex={-1}
        className={cx(drawer ? 'pa-drawer' : 'pa-dialog', wide && 'is-wide', narrow && 'is-narrow', doc && 'is-doc')}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={
          enter
            ? (e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.defaultPrevented) return
                const t = e.target as HTMLElement
                if (!box.current?.contains(t)) return
                // enterAll: a confirm with nothing to type (the app's SendConfirmDialog), where Enter
                // sends unless the focus is on a control that owns Enter itself.
                const owns = t.tagName === 'BUTTON' || t.tagName === 'TEXTAREA' || t.tagName === 'A' || t.getAttribute('role') === 'checkbox'
                const oneLine = t instanceof HTMLInputElement && ONE_LINE.has(t.type) && t.getAttribute('role') !== 'combobox' && !t.closest('form')
                if (!(enterAll && !owns) && !oneLine && !(e.ctrlKey || e.metaKey)) return
                e.preventDefault()
                enter()
              }
            : undefined
        }
      >
        <div className="pa-dialog-head">
          <h2>
            {title}
            {/* A "?" beside the title, as the app's explainers (RattelseExplainer). */}
            {help && (
              <span className="pa-dialog-help">
                <Help>{help}</Help>
              </span>
            )}
          </h2>
          {headExtra}
          <Btn kind="ghost" size="icon" icon="xMark" title="Stäng" onClick={onClose} />
        </div>
        <div className="pa-dialog-body" {...track}>
          {children}
        </div>
        {foot && <div className="pa-dialog-foot">{foot}</div>}
      </div>
    </Portal>
  )
}

/**
 * The app's AttnLine: one 13 px sentence led by the amber status glyph, with an optional quiet
 * action at its end. One per page, never a banner.
 */
export function AttnLine({ children, action }: { children: ReactNode; action?: { label: string; href?: string; onClick?: () => void } }) {
  return (
    <div className="pa-attnline">
      <svg viewBox="0 0 16 16" aria-hidden className="pa-attnline-glyph">
        <circle cx="8" cy="8" r="6.5" />
        <path d="M8 4.8v3.6" />
        <circle cx="8" cy="10.9" r="0.8" className="is-dot" />
      </svg>
      <div>
        {children}
        {action && (
          <>
            {' '}
            {action.href ? (
              <Link href={action.href} className="pa-attnline-act">
                {action.label}
              </Link>
            ) : (
              <button type="button" className="pa-attnline-act" onClick={action.onClick}>
                {action.label}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}

/**
 * The app's page help (HelpPopover): a 16 px raised "?" after a title or a label, opening a
 * 300 px note under it. Settings and pages carry their explanations here, never in the page flow.
 * A function child gets close, for help that opens something else.
 */
export type HelpContent = ReactNode | ((close: () => void) => ReactNode)
export function Help({ children, label = 'Hjälp' }: { children: HelpContent; label?: string }) {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ top: -9999, left: -9999 })
  const close = useCallback(() => {
    setOpen(false)
    btn.current?.focus()
  }, [])
  useEscape(open, close)
  useLayoutEffect(() => {
    if (!open || !btn.current || !pop.current) return
    const t = btn.current.getBoundingClientRect()
    const p = pop.current.getBoundingClientRect()
    const left = Math.max(8, Math.min(t.left, window.innerWidth - p.width - 8))
    // A note taller than the window scrolls inside itself (max-height), and never starts above it.
    const top = Math.max(8, Math.min(t.bottom + 6, window.innerHeight - p.height - 8))
    setPos({ top, left })
    // Keyboard and screen-reader users land on the note, not on the "?".
    pop.current.focus({ preventScroll: true })
  }, [open])
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => {
      const t = e.target as Node
      if (!btn.current?.contains(t) && !pop.current?.contains(t) && !(t as Element).closest?.('[data-dialog-companion]')) setOpen(false)
    }
    document.addEventListener('mousedown', down)
    return () => document.removeEventListener('mousedown', down)
  }, [open])
  return (
    <>
      <button ref={btn} type="button" className="pa-help" aria-label={label} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        ?
      </button>
      {open && (
        <Portal>
          <div ref={pop} className="pa-help-note" role="note" tabIndex={-1} style={{ top: pos.top, left: pos.left }}>
            {typeof children === 'function' ? children(() => setOpen(false)) : children}
          </div>
        </Portal>
      )}
    </>
  )
}

export type MenuItem = { label: string; sub?: string; icon?: IconName; onSelect?: () => void; href?: string; danger?: boolean; on?: boolean; disabled?: boolean } | 'sep' | { heading: string } | { note: string }

/** A button that opens a small menu under (or above) it. */
export function Menu({
  trigger,
  items,
  align = 'start',
  up = false,
  width,
  className,
  label,
  render,
  disabled,
}: {
  trigger: ReactNode
  items?: MenuItem[]
  align?: 'start' | 'end'
  up?: boolean
  width?: number | 'trigger'
  className?: string
  /** The button's name, when its text alone does not say what it opens. */
  label?: string
  /** Custom content instead of items; gets a close function. */
  render?: (close: () => void) => ReactNode
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number; width?: number }>({ top: -9999, left: -9999 })
  const [, navigate] = useLocation()
  const close = useCallback(() => setOpen(false), [])
  useEscape(open, close)
  useLayoutEffect(() => {
    if (!open || !btn.current || !pop.current) return
    const r = btn.current.getBoundingClientRect()
    const p = pop.current.getBoundingClientRect()
    const w = width === 'trigger' ? r.width : width
    const pw = w ?? p.width
    let left = align === 'end' ? r.right - pw : r.left
    left = Math.max(8, Math.min(left, window.innerWidth - pw - 8))
    let top = up ? r.top - p.height - 6 : r.bottom + 4
    if (!up && top + p.height > window.innerHeight - 8) top = Math.max(8, r.top - p.height - 4)
    if (up && top < 8) top = r.bottom + 4
    setPos({ top, left, width: w })
  }, [open, align, up, width])
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => {
      const t = e.target as Node
      if (!btn.current?.contains(t) && !pop.current?.contains(t)) setOpen(false)
    }
    document.addEventListener('mousedown', down)
    return () => document.removeEventListener('mousedown', down)
  }, [open])
  return (
    <>
      <button ref={btn} type="button" className={className} aria-haspopup="menu" aria-expanded={open} aria-label={label} disabled={disabled} onClick={() => setOpen((v) => !v)}>
        {trigger}
      </button>
      {open && (
        <Portal>
          <div ref={pop} className="pa-pop" role="menu" style={{ top: pos.top, left: pos.left, width: pos.width }}>
            {render
              ? render(close)
              : items?.map((it, i) =>
                  it === 'sep' ? (
                    <div key={i} className="pa-msep" />
                  ) : 'heading' in it ? (
                    <p key={i} className="pa-mlabel">
                      {it.heading}
                    </p>
                  ) : 'note' in it ? (
                    // Why a group of ways reads as it does (the app's xs notes in a menu).
                    <p key={i} className="pa-mnote">
                      {it.note}
                    </p>
                  ) : (
                    <button
                      key={i}
                      type="button"
                      role="menuitem"
                      className={cx('pa-mi', it.danger && 'is-bad', it.on && 'is-on')}
                      // A way that cannot be taken now stays in the list, greyed, with why under it (the app's block reasons).
                      disabled={it.disabled}
                      onClick={() => {
                        setOpen(false)
                        if (it.href) navigate(it.href)
                        it.onSelect?.()
                      }}
                    >
                      {it.icon && <Icon name={it.icon} />}
                      <span style={{ flex: 1, minWidth: 0 }}>
                        {it.label}
                        {it.sub && <span className="pa-mi-sub">{it.sub}</span>}
                      </span>
                      {it.on && <Icon name="check" />}
                    </button>
                  ),
                )}
          </div>
        </Portal>
      )}
    </>
  )
}

/** One way to make something, in a split button's menu (the app's SplitButtonOption). */
export type SplitOption = { key: string; label: string; suffix?: string; icon?: IconName; description?: string; onSelect: () => void; disabled?: boolean }

/**
 * The app's split button (components/ui/split-button.tsx), the top bar's primary action where there
 * are several ways to make something: the face is the way last used (the caller keeps it, as the app
 * keeps it per user), and the caret beside it, a hairline away, lists every way with what it does,
 * the one in use ticked. Choosing one runs it and makes it the face.
 */
export function SplitButton({ options, mode, onMode }: { options: SplitOption[]; mode?: string; onMode?: (key: string) => void }) {
  const active = options.find((o) => o.key === mode) ?? options[0]
  if (!active) return null
  const run = (o: SplitOption) => {
    onMode?.(o.key)
    o.onSelect()
  }
  return (
    <span className="pa-split">
      <Btn kind="primary" size="tb" icon={active.icon} className="pa-split-main" onClick={() => run(active)}>
        {active.label}
        {active.suffix && <span className="pa-split-suffix">{active.suffix}</span>}
      </Btn>
      <Menu
        className="pa-btn is-primary is-tb pa-split-caret"
        label="Fler alternativ"
        align="end"
        trigger={<Icon name="chevronDown" />}
        render={(close) =>
          options.map((o) => (
            <button
              key={o.key}
              type="button"
              role="menuitem"
              className="pa-split-mi"
              // A way that cannot be taken stays listed, greyed, with why (the app's block reasons).
              disabled={o.disabled}
              onClick={() => {
                close()
                run(o)
              }}
            >
              {o.icon && <Icon name={o.icon} />}
              <span className="pa-split-mi-text">
                <span className="pa-split-mi-label">{o.suffix ? `${o.label} ${o.suffix}` : o.label}</span>
                {o.description && <span className="pa-split-mi-sub">{o.description}</span>}
              </span>
              {o.key === active.key && <Icon name="check" />}
            </button>
          ))
        }
      />
    </span>
  )
}

// ---------------------------------------------------------------- toasts

/** A toast's one action, as the app's ToastAction: Ångra after a merge or an archive. */
export type ToastAct = { label: string; run: () => void }
/** What a toast may carry besides its text: an action, or that it reports a refusal (the app's destructive toast). */
export type ToastExtra = ToastAct | { bad: true }
type Toast = { id: number; title: string; sub?: string; act?: ToastAct; bad?: boolean }
const ToastCtx = createContext<(title: string, sub?: string, extra?: ToastExtra) => void>(() => {})
export const useToast = () => useContext(ToastCtx)

/** How long a toast stays, as the app's toast-duration.ts (#5116): a plain one 3 s plus reading time
 *  (50 ms a character past 40), at most 5 s; a refusal or one with a button at least 5 s and up to 15 s. */
export function toastMs(title: string, sub: string | undefined, long: boolean): number {
  const reading = 3000 + Math.max(0, title.trim().length + (sub ?? '').trim().length - 40) * 50
  return long ? Math.min(15000, Math.max(5000, reading)) : Math.min(5000, reading)
}

export function Toasts({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([])
  const drop = useCallback((id: number) => setList((l) => l.filter((t) => t.id !== id)), [])
  const push = useCallback((title: string, sub?: string, extra?: ToastExtra) => {
    const id = Date.now() + Math.random()
    const act = extra && 'run' in extra ? extra : undefined
    const bad = !!extra && 'bad' in extra
    // One at a time, as the app's (TOAST_LIMIT 1): a new toast takes the old one's place.
    setList([{ id, title, sub, act, bad }])
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pa-toasts" role="status" aria-live="polite">
        {list.map((t) => (
          <ToastItem key={t.id} t={t} drop={drop} />
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

/** One toast. Its time runs only while the pointer is off it, focus is outside it and the window is
 *  in front, as Radix does for the app's toasts. */
function ToastItem({ t, drop }: { t: Toast; drop: (id: number) => void }) {
  const [held, setHeld] = useState({ hover: false, focus: false })
  const [hidden, setHidden] = useState(() => document.visibilityState === 'hidden')
  const left = useRef(toastMs(t.title, t.sub, !!t.act || !!t.bad))
  useEffect(() => {
    const seen = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', seen)
    return () => document.removeEventListener('visibilitychange', seen)
  }, [])
  const paused = held.hover || held.focus || hidden
  useEffect(() => {
    if (paused) return
    const from = Date.now()
    const timer = window.setTimeout(() => drop(t.id), left.current)
    return () => {
      window.clearTimeout(timer)
      left.current = Math.max(0, left.current - (Date.now() - from))
    }
  }, [paused, drop, t.id])
  return (
    <div
      className={cx('pa-toast', t.bad && 'is-bad')}
      onMouseEnter={() => setHeld((h) => ({ ...h, hover: true }))}
      onMouseLeave={() => setHeld((h) => ({ ...h, hover: false }))}
      onFocus={() => setHeld((h) => ({ ...h, focus: true }))}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld((h) => ({ ...h, focus: false }))
      }}
    >
      <Icon name={t.bad ? 'exclamationTriangle' : 'checkCircle'} />
      <div className="pa-toast-text">
        {t.title}
        {t.sub && <small>{t.sub}</small>}
      </div>
      {t.act && (
        <button
          type="button"
          className="pa-toast-act"
          onClick={() => {
            drop(t.id)
            t.act?.run()
          }}
        >
          {t.act.label}
        </button>
      )}
    </div>
  )
}

/** Copies text, with a fallback for browsers that refuse the clipboard API. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    ta.remove()
    return ok
  }
}

/** Re-renders every quarter second while `on`, for things that change with time (an upload being read). */
export function useTick(on: boolean) {
  const [, set] = useState(0)
  useEffect(() => {
    if (!on) return
    const t = setInterval(() => set((n) => n + 1), 250)
    return () => clearInterval(t)
  }, [on])
}

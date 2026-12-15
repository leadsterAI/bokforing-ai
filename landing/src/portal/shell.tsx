// The app's shell (its ShellRail, AreaSidebar, CompanySwitcher, SidebarFiscalYear and UserMenu):
// the rail of areas on the warm frame, one white panel with the area's sidebar and the page. On a
// phone the rail and the sidebar fold into the page's top bar, whose menu button opens them as a sheet.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useSearch } from 'wouter'
import { Icon, type IconName } from './icons'
import { AREAS, SETTINGS, SETTINGS_KEYWORDS, SETTINGS_SEARCH_LINKS, allItems, areaHref, areasFor, placeOf, type Area, type NavItem } from './nav'
import { COMPANY, OPEN_YEAR } from './model'
import { FAVORITES_CAP, invNo, useStore } from './store'
import { useNeedCount } from './views/home'
import { Btn, Menu, Portal, ShellCtx, Toasts, useEscape, useIsPhone, useShell, useToast, type MenuItem } from './ui'
import { cx, num } from './format'
import { REAL_APP_DEMO } from '../brand'

const pageBase = ((import.meta.env.VITE_PAGE_BASE as string | undefined) ?? '/').replace(/\/$/, '')
/** The site's start page, outside the stand-in. */
export const SITE_HOME = `~${pageBase}/`

/** Logga ut: the next Logga in is an arrival again (it opens the chosen start page). */
export function signedOut() {
  try {
    sessionStorage.removeItem('pa-entered')
  } catch {
    // nothing kept
  }
}

export function initials(name: string): string {
  const w = name.trim().split(/\s+/).filter(Boolean)
  return ((w.length > 1 ? w[0][0] + w[1][0] : (w[0] ?? '').slice(0, 2)) || '?').toUpperCase()
}

function useCounts() {
  const { books } = useStore()
  const need = useNeedCount()
  const inbox = books.inbox.filter((d) => d.state === 'proposal' && d.prop && !books.ov.props[d.prop]).length + books.uploads.filter((u) => u.state === 'proposal').length
  return { '/': need, '/pending': books.openProposals.length, '/inkorg': inbox } as Record<string, number>
}

// ---------------------------------------------------------------- company row and menus

function CompanyRow({ phone = false }: { phone?: boolean }) {
  const { state, books, act } = useStore()
  const [, navigate] = useLocation()
  const toast = useToast()
  // Each company by the name its Företagsuppgifter saved, else its own.
  const nameOf = (id: string, own: string) => {
    const v = state.ov[id]?.settings?.['co-name']
    return typeof v === 'string' && v.trim() ? v.trim() : own
  }
  const companies = [{ id: 'demo', name: nameOf('demo', COMPANY.name), sub: 'Demoföretag' }, ...state.own.map((o) => ({ id: o.id, name: nameOf(o.id, o.name), sub: o.form === 'AB' ? 'Aktiebolag' : 'Enskild firma' }))]
  const items: MenuItem[] = [
    { heading: 'Företag' },
    ...companies.map((c) => ({
      label: c.name,
      sub: c.sub,
      on: c.id === books.id,
      onSelect: () => {
        if (c.id === books.id) return
        act.switchTo(c.id)
        navigate('/')
        toast(`Du arbetar nu i ${c.name}`)
      },
    })),
    'sep',
    { label: 'Lägg till företag', icon: 'plus', href: '/kom-igang' },
  ]
  const yearLabel = books.year ? String(books.year) : 'Alla år'
  const yearItems: MenuItem[] = [
    { heading: 'Räkenskapsår' },
    { label: 'Alla räkenskapsår', on: books.year === 0, onSelect: () => act.setYear(0) },
    ...[...books.years].reverse().map((y) => ({
      label: String(y),
      sub: y === OPEN_YEAR ? 'Öppet' : y === 2025 ? 'Stängt' : 'Låst',
      on: books.year === y,
      onSelect: () => act.setYear(y),
    })),
  ]
  return (
    <div className="pa-corow" style={phone ? { height: 36 } : undefined}>
      <Menu
        className="pa-coname"
        width={260}
        items={items}
        trigger={
          <>
            <span className="pa-tile" aria-hidden="true">{initials(books.name)}</span>
            <b>{books.name}</b>
            <span className="pa-sr">, byt företag</span>
          </>
        }
      />
      <Menu label={`Räkenskapsår ${yearLabel}, byt år`} className="pa-year" items={yearItems} align="end" width={220} trigger={yearLabel} />
      <Icon name="chevronUpDown" className="pa-chev" />
    </div>
  )
}

function UserMenu() {
  const { books } = useStore()
  const [, navigate] = useLocation()
  const u = books.user
  return (
    <Menu
      className="pa-user"
      up
      width="trigger"
      trigger={
        <>
          <span className="pa-avatar" aria-hidden="true">{u.name.charAt(0).toUpperCase()}</span>
          <span>{u.name}</span>
          <span className="pa-sr">, mitt konto</span>
          <Icon name="chevronUpDown" className="pa-chev" />
        </>
      }
      render={(close) => (
        <div>
          <div style={{ padding: '8px 10px 8px', borderBottom: '0.5px solid var(--pa-line)', margin: '-4px -4px 4px' }}>
            <p className="pa-strong" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.name}</p>
            <p className="pa-xs pa-muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.email}</p>
          </div>
          {(
            [
              ['Ditt konto', 'user', '/settings/account'],
              ['Hjälp', 'questionMarkCircle', '/settings/help'],
            ] as const
          ).map(([label, icon, href]) => (
            <button
              key={href}
              type="button"
              className="pa-mi"
              onClick={() => {
                close()
                navigate(href)
              }}
            >
              <Icon name={icon} />
              {label}
            </button>
          ))}
          <div className="pa-msep" />
          <button
            type="button"
            className="pa-mi is-bad"
            onClick={() => {
              close()
              signedOut()
              navigate(SITE_HOME)
            }}
          >
            <Icon name="arrowRightStartOnRectangle" />
            Logga ut
          </button>
        </div>
      )}
    />
  )
}

// ---------------------------------------------------------------- rail

function Rail({ areaId, onPalette }: { areaId: string; onPalette: () => void }) {
  const { state, act, books } = useStore()
  const areas = areasFor(books.settings, books.form)
  const groups = ([0, 1, 2, 3] as const).map((g) => areas.filter((a) => a.rail === g))
  const foot = areas.filter((a) => a.rail === 'foot')
  // One row per area: its 16 px icon with the name beside it, as the app's rail is since 12 Dec.
  const row = (a: Area) => (
    <Link key={a.id} href={areaHref(a)} className="pa-area" aria-current={a.id === areaId ? 'page' : undefined}>
      <Icon name={a.icon} />
      <span>{a.label}</span>
    </Link>
  )
  return (
    <nav className="pa-rail" aria-label="Huvudnavigation">
      <div className="pa-rail-top">
        <button type="button" className="pa-area" onClick={onPalette}>
          <Icon name="magnifyingGlass" />
          <span>Sök</span>
          <kbd className="pa-kbd" aria-hidden="true">
            ⌘K
          </kbd>
        </button>
      </div>
      <div className="pa-areas">
        {groups.map((g, i) => (
          <div key={i} className="pa-agroup">
            {g.map(row)}
          </div>
        ))}
      </div>
      <div className="pa-rail-foot">{foot.map(row)}</div>
      <div className="pa-rail-foot">
        <button type="button" className="pa-area is-plain" aria-expanded={!state.side} aria-controls="pa-side" onClick={act.toggleSide}>
          <Icon name={state.side ? 'chevronDoubleRight' : 'chevronDoubleLeft'} />
          <span>{state.side ? 'Visa menyn' : 'Dölj menyn'}</span>
        </button>
      </div>
    </nav>
  )
}

// ---------------------------------------------------------------- area sidebar

/** Case- and diacritic-insensitive match key, as the app's ("Löner" matches "loner"). */
const fold = (v: string) => v.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

function SettingsRows({ current, onGo }: { current: string; onGo?: () => void }) {
  const sec = SETTINGS.find((s) => s.slug === current)
  const active = sec?.parent ?? current
  const list = SETTINGS.filter((s) => !s.parent)
  const groups = [...new Set(list.map((s) => s.group))]
  return (
    <nav aria-label="Inställningar">
      <SettingsSearch onGo={onGo} />
      {groups.map((g) => (
        <div key={g} className="pa-group">
          <p className="pa-glabel">{g}</p>
          <ul>
            {list
              .filter((s) => s.group === g)
              .map((s) => (
                <li key={s.slug}>
                  <Link href={`/settings/${s.slug}`} className="pa-row" aria-current={s.slug === active ? 'page' : undefined} onClick={onGo}>
                    <span>{s.label}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

/**
 * The app's settings search (SettingsRail): a list under the field of up to eight sections, found by
 * their name or by the rows inside them ("Momsperiod" finds Moms och skatt), with the matched word
 * first and "group · section" under it. Arrows move, Enter opens, Escape clears.
 */
function SettingsSearch({ onGo }: { onGo?: () => void }) {
  const [, navigate] = useLocation()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(0)
  const items = [
    ...SETTINGS.filter((s) => !s.parent).map((s) => ({ label: s.label, group: s.group, href: `/settings/${s.slug}`, keywords: SETTINGS_KEYWORDS[s.slug] ?? '' })),
    ...SETTINGS_SEARCH_LINKS.map((l) => ({ ...l, group: 'Inställningar' })),
  ]
  const needle = fold(q.trim())
  const hits = needle
    ? items
        .map((it) => {
          const inLabel = fold(it.label).includes(needle)
          const term = it.keywords.split(',').map((k) => k.trim()).find((k) => k && fold(k).includes(needle))
          return inLabel || term ? { it, term: inLabel ? null : (term ?? null) } : null
        })
        .filter((h): h is { it: (typeof items)[number]; term: string | null } => h !== null)
        .slice(0, 8)
    : []
  const pick = (i: number) => {
    const h = hits[i]
    if (!h) return
    setQ('')
    setOpen(false)
    navigate(h.it.href)
    onGo?.()
  }
  const showList = open && q.trim().length > 0
  return (
    <div className="pa-setsearch">
      <label className="pa-search" style={{ height: 30, marginBottom: 8, boxShadow: 'inset 0 0 0 0.5px var(--pa-line)', flex: 'none', width: '100%' }}>
        <Icon name="magnifyingGlass" />
        <input
          role="combobox"
          aria-expanded={showList}
          aria-controls="pa-setsearch-list"
          aria-autocomplete="list"
          aria-label="Sök inställning"
          placeholder="Sök inställning"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setCursor(0)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setCursor((c) => Math.max(0, Math.min(hits.length - 1, c + (e.key === 'ArrowDown' ? 1 : -1))))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              pick(cursor)
            } else if (e.key === 'Escape') {
              setQ('')
              setOpen(false)
            }
          }}
        />
      </label>
      {showList && (
        <ul id="pa-setsearch-list" role="listbox" aria-label="Sök inställning" className="pa-setsearch-list">
          {hits.length === 0 ? (
            <li className="pa-setsearch-none">Ingen inställning heter så.</li>
          ) : (
            hits.map((h, i) => (
              <li
                key={h.it.href}
                role="option"
                aria-selected={i === cursor}
                onMouseDown={(e) => {
                  // mousedown, not click: the field's blur would close the list first
                  e.preventDefault()
                  pick(i)
                }}
                onMouseEnter={() => setCursor(i)}
              >
                <span>{h.term ?? h.it.label}</span>
                <small>
                  {h.it.group} · {h.it.label}
                </small>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}

type Favorites = { rows: NavItem[]; hrefs: ReadonlySet<string>; toggle: (href: string) => void }

/**
 * Favoriter, as the app's (lib/navigation/favorites.ts, use-nav-favorites.ts): the rows a person
 * pinned, drawn only where they are rows of the menu right now (Anpassa can take one away), in the
 * order they were added, each with its own row's icon and label. One left out stays stored, so it
 * is back once its row is. Kept per person, so the same in every company.
 */
function useFavorites(): Favorites {
  const { state, books, act } = useStore()
  const toast = useToast()
  const stored = state.fav
  const rows = useMemo(() => {
    const byHref = new Map<string, NavItem>()
    for (const a of areasFor(books.settings, books.form)) for (const it of allItems(a)) if (!byHref.has(it.href)) byHref.set(it.href, it)
    return [...new Set(stored ?? [])].flatMap((h) => byHref.get(h) ?? [])
  }, [stored, books.settings, books.form])
  const hrefs = useMemo(() => new Set(stored ?? []), [stored])
  const toggle = useCallback(
    (href: string) => {
      if (act.toggleFavorite(href) === 'full') toast(`Du kan ha högst ${FAVORITES_CAP} favoriter`)
    },
    [act, toast],
  )
  return { rows, hrefs, toggle }
}

/**
 * One menu row with its star, as the app's AreaSidebar row: the star is a button of its own beside
 * the link, lying over the row's right end, hidden until the row is hovered or holds keyboard
 * focus, and always shown where there is no hover.
 */
function NavRow({ it, current, count, fav, onGo }: { it: NavItem; current: boolean; count: number; fav?: Favorites; onGo?: () => void }) {
  const on = fav?.hrefs.has(it.href) === true
  const label = on ? 'Ta bort från favoriter' : 'Lägg till i favoriter'
  return (
    <li className={fav ? 'pa-favli' : undefined}>
      <Link href={it.href} className="pa-row" aria-current={current ? 'page' : undefined} onClick={onGo}>
        <Icon name={it.icon} />
        <span>{it.label}</span>
        {count > 0 && <small className="pa-count">{count}</small>}
      </Link>
      {fav && (
        <button type="button" className="pa-favstar" data-on={on ? '1' : undefined} aria-label={label} title={label} onClick={() => fav.toggle(it.href)}>
          <Icon name="star" />
        </button>
      )}
    </li>
  )
}

/** The Favoriter group above every area's rows and above the settings sections; none without a favourite. */
function FavoriteRows({ fav, rowHref, counts }: { fav: Favorites; rowHref: string | null; counts: Record<string, number> }) {
  if (fav.rows.length === 0) return null
  return (
    <nav aria-label="Favoriter" className="pa-favs">
      <p className="pa-glabel">Favoriter</p>
      <ul>
        {fav.rows.map((it) => (
          <NavRow key={it.href} it={it} current={it.href === rowHref} count={counts[it.href] ?? 0} fav={fav} />
        ))}
      </ul>
    </nav>
  )
}

function AreaRows({ area, rowHref, counts, fav, onGo }: { area: Area; rowHref: string | null; counts: Record<string, number>; fav?: Favorites; onGo?: () => void }) {
  return (
    <nav aria-label={area.label}>
      {area.groups.map((g, i) => (
        <div key={i} className="pa-group">
          {g.label && <p className="pa-glabel">{g.label}</p>}
          <ul>
            {g.items.map((it) => (
              <NavRow key={it.href} it={it} current={it.href === rowHref} count={counts[it.href] ?? 0} fav={fav} onGo={onGo} />
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function Sidebar({ area, rowHref, settingsSlug }: { area: Area; rowHref: string | null; settingsSlug: string }) {
  const { state, books } = useStore()
  const shell = useShell()
  const counts = useCounts()
  const fav = useFavorites()
  const create = area.create
  return (
    <aside className="pa-side" data-hidden={state.side ? '1' : '0'} id="pa-side">
      <div className="pa-co">
        <CompanyRow />
      </div>
      <div className="pa-side-title">
        <h2>{area.label}</h2>
      </div>
      {create && (
        <div className="pa-create">
          {create.href ? (
            <Btn wide href={create.href} icon="plus">
              {create.label}
            </Btn>
          ) : (
            <Btn wide icon="arrowUpTray" onClick={() => shell.pickFiles(create.upload!)}>
              {create.label}
            </Btn>
          )}
        </div>
      )}
      <div className="pa-menu-scroll">
        <FavoriteRows fav={fav} rowHref={rowHref} counts={counts} />
        {area.id === 'settings' ? <SettingsRows current={settingsSlug} /> : <AreaRows area={area} rowHref={rowHref} counts={counts} fav={fav} />}
        {area.settings && area.settings.length > 0 && (
          <Menu
            className="pa-row is-quiet"
            width={220}
            items={area.settings.map((s) => ({ label: s.label, href: s.href }))}
            trigger={
              <>
                <Icon name="cog6Tooth" />
                <span>Inställningar</span>
                <small>{area.settings[0].label}</small>
                <Icon name="chevronRight" className="pa-chev" />
              </>
            }
          />
        )}
      </div>
      {books.demo && (
        <p className="pa-plan">
          <Icon name="sparkles" />
          <span>
            <b>Demoföretag.</b> Det du gör sparas bara i den här webbläsaren.
            {REAL_APP_DEMO && (
              <>
                {' '}
                <a className="pa-plan-link" href={REAL_APP_DEMO}>
                  Öppna riktiga appen
                </a>
              </>
            )}
          </span>
        </p>
      )}
      <div className="pa-userblock">
        <UserMenu />
      </div>
    </aside>
  )
}

// ---------------------------------------------------------------- phone tab bar

/**
 * The phone's tab bar, as the app's mobile nav (DashboardNav, hidden from 768 px): Att göra, Pengar
 * and Försäljning, each landing on its area's first row, and Mer, which opens the sheet with every
 * area. A tap on the tab of the page already showing, scrolled down, goes back to the top.
 */
function PhoneBar({ areaId, onMore }: { areaId: string; onMore: () => void }) {
  const { books } = useStore()
  const [loc] = useLocation()
  const areas = areasFor(books.settings, books.form)
  const tabs = (['todo', 'money', 'sales'] as const).flatMap((id) => {
    const a = areas.find((x) => x.id === id)
    const first = a ? allItems(a)[0] : undefined
    return a && first ? [{ id, label: a.label, icon: a.icon, href: first.href }] : []
  })
  return (
    <nav className="pa-pbar" aria-label="Mobilnavigation">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          className="pa-pbar-item"
          aria-current={areaId === t.id ? 'page' : undefined}
          onClick={(e) => {
            if (window.scrollY < 8 || loc !== t.href) return
            e.preventDefault()
            window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
          }}
        >
          <Icon name={t.icon} />
          <span>{t.label}</span>
        </Link>
      ))}
      <button type="button" className="pa-pbar-item" aria-label="Öppna meny" onClick={onMore}>
        <Icon name="bars3" />
        <span>Mer</span>
      </button>
    </nav>
  )
}

// ---------------------------------------------------------------- phone sheet

function Sheet({ open, onClose, areaId, rowHref }: { open: boolean; onClose: () => void; areaId: string; rowHref: string | null }) {
  const { books } = useStore()
  const [openArea, setOpenArea] = useState<string | null>(areaId)
  const counts = useCounts()
  const fav = useFavorites()
  const [, navigate] = useLocation()
  useEffect(() => {
    if (open) setOpenArea(areaId)
  }, [open, areaId])
  if (!open) return null
  return (
    <Portal>
      <div className="pa-veil" onClick={onClose} aria-hidden />
      <div className="pa-sheet" role="dialog" aria-label="Navigeringsmeny">
        <div className="pa-sheet-handle">
          <span />
        </div>
        <div className="pa-sheet-head">
          <div style={{ flex: 1, minWidth: 0 }}>
            <CompanyRow phone />
          </div>
          <Btn kind="ghost" size="icon" icon="xMark" title="Stäng meny" onClick={onClose} />
        </div>
        <div style={{ padding: '0 8px' }}>
          {/* Favoriter: the sidebar's group, first in the sheet, so a pinned page is two taps away on a
              phone too (the app's #5208). None without a favourite. */}
          {fav.rows.length > 0 && (
            <nav aria-label="Favoriter" className="pa-sheet-favs">
              <p className="pa-sheet-sep">Favoriter</p>
              {fav.rows.map((it) => (
                <Link key={it.href} href={it.href} className="pa-sheet-area is-fav" aria-current={it.href === rowHref ? 'page' : undefined} onClick={onClose}>
                  <Icon name={it.icon} />
                  <span style={{ flex: 1 }}>{it.label}</span>
                  {counts[it.href] > 0 && <span className="pa-xs pa-muted pa-num">{counts[it.href]}</span>}
                </Link>
              ))}
            </nav>
          )}
          {areasFor(books.settings, books.form).filter((a) => a.id !== 'settings').map((a) => {
            const isOpen = openArea === a.id
            const items = [...allItems(a), ...(a.id === 'agents' ? [{ href: '/settings/api', label: 'Koppla en agent', icon: a.icon }] : [])]
            return (
              <div key={a.id}>
                <button type="button" className={cx('pa-sheet-area', a.id === areaId && 'is-current')} aria-expanded={isOpen} onClick={() => setOpenArea(isOpen ? null : a.id)}>
                  <Icon name={a.icon} />
                  <span style={{ flex: 1, textAlign: 'left' }}>{a.label}</span>
                  <Icon name="chevronDown" className="pa-chev" />
                </button>
                {isOpen && (
                  <div className="pa-sheet-rows">
                    {items.map((it) => (
                      <Link key={it.href} href={it.href} className="pa-sheet-row" aria-current={it.href === rowHref ? 'page' : undefined} onClick={onClose}>
                        <span style={{ flex: 1 }}>{it.label}</span>
                        {counts[it.href] > 0 && <span className="pa-xs pa-muted pa-num">{counts[it.href]}</span>}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
          <p className="pa-sheet-sep">Mitt konto</p>
          <Link href="/settings/company" className="pa-sheet-area" onClick={onClose}>
            <Icon name="cog6Tooth" />
            Inställningar
          </Link>
          <Link href="/settings/help" className="pa-sheet-area" onClick={onClose}>
            <Icon name="questionMarkCircle" />
            Hjälp
          </Link>
        </div>
        <div style={{ padding: '8px', marginTop: 4, borderTop: '0.5px solid var(--pa-line)' }}>
          {books.demo && REAL_APP_DEMO && (
            // The phone has no sidebar note, so the quiet way into the real app sits here, as muted as Logga ut.
            <a href={REAL_APP_DEMO} className="pa-sheet-area" style={{ color: 'var(--pa-muted)' }}>
              <Icon name="arrowTopRightOnSquare" />
              Öppna riktiga appen
            </a>
          )}
          <button
            type="button"
            className="pa-sheet-area"
            style={{ color: 'var(--pa-muted)' }}
            onClick={() => {
              onClose()
              signedOut()
              navigate(SITE_HOME)
            }}
          >
            <Icon name="arrowRightStartOnRectangle" />
            Logga ut
          </button>
        </div>
      </div>
    </Portal>
  )
}

// ---------------------------------------------------------------- command palette

/** One row of the palette, as the app's palette Entry: an action, a page or a record. */
type PalEntry = { key: string; label: string; hint?: string; icon: IconName; words?: string; record?: boolean; href: string }

/**
 * The app's palette actions (ACTION_ENTRIES). The demo has the booking screen, so "Boka
 * transaktion" is Att bokföra and is still found by its old name. Lägg till kund opens the form
 * and Visa resultaträkning the report itself, where the app stops at their lists.
 */
const PAL_ACTIONS: PalEntry[] = [
  { key: 'new-invoice', label: 'Ny faktura', hint: 'Skapa & skicka faktura', icon: 'documentText', href: '/invoices/new', words: 'fakturera ny invoice send create' },
  { key: 'to-book', label: 'Att bokföra', hint: 'Bankrader och underlag att bokföra', icon: 'arrowsRightLeft', href: '/att-bokfora', words: 'boka transaktion gå till bankraderna transaktion bokför kategorisera categorize' },
  { key: 'new-customer', label: 'Lägg till kund', icon: 'users', href: '/customers?new=1', words: 'kund customer ny lägg till' },
  { key: 'new-supplier-invoice', label: 'Skapa leverantörsfaktura', icon: 'wallet', href: '/supplier-invoices/new', words: 'leverantörsfaktura supplier invoice ny' },
  { key: 'reports', label: 'Visa resultaträkning', hint: 'Rapporter', icon: 'chartBar', href: '/reports/resultatrapport', words: 'rapport resultat balans report' },
  { key: 'add-company', label: 'Lägg till företag', icon: 'plus', href: '/kom-igang', words: 'bolag företag ny nytt nya fler ytterligare ett annat lägga skapa starta' },
]

/**
 * The words people type for a page, and the places with no menu row (the app's PAGE_ALIASES and
 * PALETTE_WORD_ALIASES, at the demo's addresses). An alias of a row lends the row its words; any
 * other is an entry of its own, under the area its address belongs to.
 */
const PAL_ALIASES: { label: string; hint?: string; icon?: IconName; href: string; words?: string }[] = [
  { label: 'Kunder', href: '/customers' },
  { label: 'Leverantörer', href: '/suppliers' },
  { label: 'Kundfakturor', href: '/invoices', words: 'fakturor fakturering invoices kundfaktura' },
  { label: 'Leverantörsfakturor', href: '/supplier-invoices' },
  { label: 'Bokföring', href: '/bookkeeping', words: 'verifikat verifikationer journal ledger' },
  { label: 'Kontoplan', href: '/chart-of-accounts', words: 'kontoplan konton bas chart of accounts konto' },
  { label: 'Anläggningstillgångar', href: '/assets', words: 'tillgångar assets' },
  { label: 'Rapporter', href: '/reports' },
  { label: 'Visa rapport: Resultatrapport', href: '/reports/resultatrapport', words: 'rapport resultat resultaträkning intäkter kostnader' },
  { label: 'Visa rapport: Balansrapport', href: '/reports/balansrapport', words: 'rapport balans tillgångar skulder saldo per konto' },
  { label: 'Visa rapport: Saldobalans', icon: 'chartBar', href: '/reports/saldobalans', words: 'rapport saldobalans trial balance saldo per konto' },
  { label: 'Visa rapport: Momsdeklaration', href: '/reports/vat-declaration', words: 'rapport moms vat deklaration' },
  { label: 'Visa rapport: Huvudbok', href: '/reports/huvudbok', words: 'rapport huvudbok ledger general konto saldo transaktioner per konto verifikat verifikationer verifikationer per konto kontoutdrag kontoanalys kontokort kontohistorik balance account statement transactions vouchers' },
  { label: 'Visa rapport: Kundreskontra', icon: 'users', href: '/reports/kundreskontra', words: 'rapport kundreskontra ar kundfordringar' },
  { label: 'Avstämning', hint: 'Stäm av bank och skattekonto', href: '/accounts', words: 'avstämning stäm av bank skattekonto matcha reconcile reconciliation 1630 1930' },
  { label: 'Bankavstämning', hint: 'Stäm av bank mot bokföring', href: '/accounts', words: 'avstämning stäm av bank matcha banktransaktioner reconcile reconciliation 1930' },
  { label: 'Importera', href: '/import' },
  { label: 'Granskning', href: '/pending', words: 'rutin agentförslag förslag godkänn pending review approve' },
  { label: 'Löner', href: '/salary' },
  { label: 'Anställda', href: '/salary/employees' },
  { label: 'Inkorg', href: '/inkorg', words: 'inkorg inkorgen dokumentinkorg dokumentinkorgen underlag kvitto kvitton utlägg eget utlägg privat betalat fakturor saknar underlag inbox receipt expense' },
  { label: 'Nyckeltal', href: '/kpi' },
  { label: 'Inställningar', icon: 'cog6Tooth', href: '/settings' },
  { label: 'Hjälp', icon: 'questionMarkCircle', href: '/settings/help' },
  { label: 'Transaktioner', href: '/transactions', words: 'banktransaktioner transactions' },
  { label: 'Viktiga datum', href: '/deadlines', words: 'deadlines förfallodagar important dates' },
  { label: 'Wiki', href: '/wiki' },
  { label: 'Alla dokument', href: '/arkiv', words: 'all documents' },
  { label: 'Bolaget', href: '/bolaget' },
  { label: 'Exportera', href: '/import', words: 'sie flytta byta' },
  { label: 'Årsbokslut', href: '/bookkeeping/year-end', words: 'årsredovisning' },
  { label: 'Inkomstdeklaration', href: '/reports', words: 'ink2 ink3 ne-bilaga årsredovisning' },
  { label: 'Frånvaro', href: '/salary', words: 'vab sjukfrånvaro sjukdom föräldraledighet tjänstledighet ledighet absence sick leave' },
  { label: 'API och MCP', href: '/settings/api', words: 'nyckel nycklar api-nyckel api-nycklar claude chatgpt' },
  { label: 'Bank', href: '/settings/banking', words: 'bankkoppling koppla' },
  { label: 'Kopplingar', href: '/settings/connections' },
  { label: 'Abonnemang', href: '/settings/billing', words: 'plan pris betalning' },
  { label: 'Användare', href: '/settings/members', words: 'medlemmar bjud in' },
]

type PalPage = PalEntry & { group: string; nav?: boolean }

/** Every page the palette offers, in menu order, each under its area (the app's palettePages). */
function palPages(areas: Area[]): PalPage[] {
  const lent = (href: string) => PAL_ALIASES.filter((a) => a.href === href).flatMap((a) => [a.label, a.hint ?? '', a.words ?? ''])
  const ownedCreate = (a: Area) => (a.create?.href && a.owns?.includes(a.create.href) ? a.create.href : null)
  const pages: PalPage[] = []
  for (const a of areas) {
    if (a.id === 'settings') continue
    for (const it of allItems(a)) pages.push({ key: `nav:${a.id}:${it.href}`, label: it.label, icon: it.icon, href: it.href, words: [a.label, ...lent(it.href)].join(' '), group: a.label, nav: true })
    const create = ownedCreate(a)
    if (create) pages.push({ key: `nav:${a.id}:${create}`, label: a.create!.label, icon: a.icon, href: create, words: [a.label, ...lent(create)].join(' '), group: a.label, nav: true })
  }
  // The places with no row, under the area the shell lights for them, while that area is on the
  // rail (Inställningar always is). An alias of a row that is switched off goes with it.
  const rows = new Set(AREAS.flatMap((a) => [...allItems(a).map((it) => it.href), ownedCreate(a) ?? '']))
  const shown = new Set<string>([...areas.map((a) => a.id), 'settings'])
  for (const al of PAL_ALIASES) {
    if (rows.has(al.href)) continue
    const [path, search = ''] = al.href.split('?')
    const area = AREAS.find((a) => a.id === placeOf(path, search).area)!
    if (!shown.has(area.id)) continue
    pages.push({ key: `alias:${al.label}`, label: al.label, hint: al.hint, icon: al.icon ?? area.icon, href: al.href, words: al.words, group: area.label })
  }
  return pages
}

/** Every typed word is somewhere in the entry's label, hint or words (the app's matches). */
const palMatches = (e: PalEntry, q: string) => {
  const hay = `${e.label} ${e.hint ?? ''} ${e.words ?? ''}`.toLowerCase()
  return q.split(/\s+/).filter(Boolean).every((t) => hay.includes(t))
}

/**
 * The records the app's palette finds as you type (its record search): a few verifikat, invoices,
 * supplier invoices, customers and suppliers whose number, name or amount the words name, three of
 * each and eight at most, newest first. Verifikat are read in the year the sidebar shows, as the list.
 */
function recordHits(b: ReturnType<typeof useStore>['books'], q: string): { group: string; hits: PalEntry[] }[] {
  const needle = q.trim().toLowerCase()
  if (needle.length < 2 || needle.length > 80) return []
  const digits = needle.replace(/[\s.,]/g, '')
  const isNum = /^\d+$/.test(digits)
  const amount = isNum ? Number(digits) : NaN
  const has = (text: string) => text.toLowerCase().includes(needle)
  const vno = needle.match(/^v\s*(\d+)$/)?.[1]
  const money = (n: number) => `${num(n)} kr`
  const vouchers: PalEntry[] = b.vouchers
    .filter((v) => (!b.year || v.y === b.year) && (vno ? String(v.no) === vno : has(v.text) || (isNum && (String(v.no) === digits || v.lines.some((l) => l.d === amount || l.c === amount)))))
    .sort((x, y) => (x.date === y.date ? y.no - x.no : x.date < y.date ? 1 : -1))
    .slice(0, 3)
    .map((v) => ({ key: `v:${v.id}`, label: `V${v.no} · ${v.text}`, hint: `${v.date} · ${money(v.lines.reduce((t, l) => t + l.d, 0))}`, icon: 'bookOpen', record: true, href: `/bookkeeping/${v.id}` }))
  const invoices: PalEntry[] = b.invoices
    .filter((i) => i.note !== 'deleted' && (has(b.custName(i.cust)) || (isNum && (invNo(i).endsWith(digits) || i.total === amount))))
    .sort((x, y) => (x.date < y.date ? 1 : -1))
    .slice(0, 3)
    .map((i) => ({ key: `i:${i.id}`, label: [invNo(i) || '(Utkast)', b.custName(i.cust)].join(' · '), hint: `${i.date} · ${money(i.total)}`, icon: 'documentText', record: true, href: `/invoices/${i.id}` }))
  const sinvoices: PalEntry[] = b.sinvoices
    .filter((x) => has(b.supName(x.sup)) || (isNum && (x.ref.includes(digits) || x.total === amount)))
    .sort((x, y) => (x.date < y.date ? 1 : -1))
    .slice(0, 3)
    .map((x) => ({ key: `s:${x.id}`, label: `${x.ref} · ${b.supName(x.sup)}`, hint: `${x.date} · ${money(x.total)}`, icon: 'wallet', record: true, href: `/supplier-invoices/${x.id}` }))
  const orgKey = digits.replace(/-/g, '')
  const party = (name: string, org: string) => has(name) || (isNum && orgKey.length >= 6 && org.replace(/-/g, '').includes(orgKey))
  const parties: PalEntry[] = [
    ...b.customers.filter((c) => !c.archived && party(c.name, c.org)).map((c): PalEntry => ({ key: `c:${c.id}`, label: c.name, hint: c.org, icon: 'users', record: true, href: `/customers/${c.id}` })),
    ...b.suppliers.filter((x) => party(x.name, x.org)).map((x): PalEntry => ({ key: `l:${x.id}`, label: x.name, hint: x.org, icon: 'truck', record: true, href: `/suppliers/${x.id}` })),
  ]
    .sort((x, y) => (x.label.toLowerCase().startsWith(needle) === y.label.toLowerCase().startsWith(needle) ? x.label.localeCompare(y.label, 'sv') : x.label.toLowerCase().startsWith(needle) ? -1 : 1))
    .slice(0, 3)
  // Eight at most, taken in turn from each group so no group crowds the others out.
  const groups = [
    { group: 'Verifikat', hits: vouchers },
    { group: 'Fakturor', hits: invoices },
    { group: 'Leverantörsfakturor', hits: sinvoices },
    { group: 'Kunder och leverantörer', hits: parties },
  ]
  let left = 8
  const kept = groups.map((g) => ({ ...g, hits: [] as PalEntry[] }))
  for (let round = 0; round < 3 && left > 0; round++)
    groups.forEach((g, i) => {
      if (left > 0 && g.hits[round]) {
        kept[i].hits.push(g.hits[round])
        left--
      }
    })
  return kept.filter((g) => g.hits.length)
}

/**
 * The app's command palette (CommandPalette.tsx): a 560 px panel 72 px from the top, the field on
 * top, then Åtgärder, the pages (one per area with nothing typed, the matches under their areas
 * once something is), the records, and the keys along the foot. The arrow keys move the marked
 * row, Enter opens it, Escape closes.
 */
function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { books } = useStore()
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [, navigate] = useLocation()
  const list = useRef<HTMLDivElement>(null)
  useEscape(open, onClose)
  useEffect(() => {
    if (open) {
      setQ('')
      setActive(0)
    }
  }, [open])
  const areas = areasFor(books.settings, books.form)
  const needle = q.trim().toLowerCase()
  const actions = useMemo(() => {
    const on = new Set(areas.flatMap((a) => [a.id, ...allItems(a).map((it) => it.href)]))
    // An action of a package switched off in Anpassa goes with its menu rows, as in the app.
    const visible = PAL_ACTIONS.filter((e) => {
      if (e.key === 'add-company') return true
      const [path, search = ''] = e.href.split('?')
      const place = placeOf(path, search)
      return on.has(place.area) && (!place.href || on.has(place.href))
    })
    return needle ? visible.filter((e) => palMatches(e, needle)) : visible
  }, [areas, needle])
  const pages = useMemo(() => palPages(areas), [areas])
  const pageGroups = useMemo(() => {
    if (!needle) {
      // Nothing typed: one row per area, where its rail button lands, the area as the hint.
      const seen = new Set<string>()
      const start = pages.filter((p) => p.nav && !seen.has(p.group) && seen.add(p.group)).map((p) => ({ ...p, hint: p.label === p.group ? undefined : p.group }))
      return [{ group: 'Sidor', pages: start }]
    }
    const groups: { group: string; pages: PalPage[] }[] = []
    for (const p of pages.filter((x) => palMatches(x, needle))) {
      const g = groups.find((x) => x.group === p.group)
      if (g) g.pages.push(p)
      else groups.push({ group: p.group, pages: [p] })
    }
    return groups
  }, [pages, needle])
  const records = useMemo(() => recordHits(books, q), [books, q])
  const flat: PalEntry[] = [...actions, ...pageGroups.flatMap((g) => g.pages), ...records.flatMap((g) => g.hits)]
  const at = Math.min(active, Math.max(0, flat.length - 1))
  const go = (e: PalEntry) => {
    onClose()
    navigate(e.href)
  }
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [at, q])
  if (!open) return null
  const row = (e: PalEntry) => {
    const i = flat.indexOf(e)
    return (
      <button key={e.key} type="button" role="option" aria-selected={i === at} className={cx('pa-cmdk-row', i === at && 'is-on')} onMouseMove={() => i !== at && setActive(i)} onFocus={() => setActive(i)} onClick={() => go(e)}>
        <Icon name={e.icon} className="pa-cmdk-icon" />
        <span className="pa-cmdk-label">{e.label}</span>
        {e.hint && <span className={cx('pa-cmdk-hint', e.record && 'is-record')}>{e.hint}</span>}
        {i === at && <Icon name="arrowRight" className="pa-cmdk-go" />}
      </button>
    )
  }
  const section = (title: string, entries: PalEntry[]) =>
    entries.length > 0 && (
      <div className="pa-cmdk-sec" key={title} role="group" aria-label={title}>
        <p>{title}</p>
        <div>{entries.map(row)}</div>
      </div>
    )
  return (
    <Portal>
      <div className="pa-veil" onClick={onClose} aria-hidden />
      <div className="pa-cmdk" role="dialog" aria-modal="true" aria-label="Snabbkommandon">
        <div className="pa-cmdk-in">
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setActive(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive(Math.min(flat.length - 1, at + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive(Math.max(0, at - 1))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                if (flat[at]) go(flat[at])
              }
            }}
            placeholder="Sök sida, verifikat, faktura, kund eller belopp…"
            aria-label="Sök eller skriv vad du vill göra"
            aria-description="Sök efter sidor och åtgärder."
          />
        </div>
        <div className="pa-cmdk-list" role="listbox" aria-label="Träffar" ref={list}>
          {section('Åtgärder', actions)}
          {pageGroups.map((g) => section(g.group, g.pages))}
          {records.map((g) => section(g.group, g.hits))}
          {flat.length === 0 && <div className="pa-cmdk-empty">Inget hittades. Prova ett annat ord.</div>}
        </div>
        <div className="pa-cmdk-foot">
          <span>↑↓ navigera · Enter välj · Esc stäng</span>
          <span className="pa-kbd">⌘K</span>
        </div>
      </div>
    </Portal>
  )
}

// ---------------------------------------------------------------- the shell

/** Keeps the page's scroll place per address for the session, so a reload opens where it was. */
function useScrollKeeper(main: React.RefObject<HTMLElement | null>, key: string, phone: boolean) {
  // A page whose content comes a moment later (Inställningar is its own file) cannot be scrolled to
  // its place yet: the place is tried again each frame until the page is tall enough, for at most
  // three seconds or until the visitor scrolls, and nothing is saved meanwhile.
  const waiting = useRef(false)
  useLayoutEffect(() => {
    const saved = Number(sessionStorage.getItem(`pa-scroll:${key}`) ?? 0)
    const at = () => (phone ? window.scrollY : (main.current?.scrollTop ?? 0))
    const put = () => {
      if (phone) window.scrollTo({ top: saved, behavior: 'instant' })
      else if (main.current) main.current.scrollTop = saved
      return Math.abs(at() - saved) < 2
    }
    if (put() || !saved) return
    waiting.current = true
    const until = Date.now() + 3000
    let raf = 0
    const stop = () => {
      waiting.current = false
      cancelAnimationFrame(raf)
      for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.removeEventListener(e, stop)
    }
    for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(e, stop, { passive: true })
    const tick = () => {
      if (!waiting.current) return
      if (put() || Date.now() > until) return stop()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return stop
  }, [key, phone, main])
  useEffect(() => {
    let raf = 0
    const el: HTMLElement | Window | null = phone ? window : main.current
    if (!el) return
    const onScroll = () => {
      if (waiting.current) return
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const top = phone ? window.scrollY : (main.current?.scrollTop ?? 0)
        try {
          sessionStorage.setItem(`pa-scroll:${key}`, String(Math.round(top)))
        } catch {
          // no room: the place is not kept
        }
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [key, phone, main])
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <Toasts>
      <ShellInner>{children}</ShellInner>
    </Toasts>
  )
}

function ShellInner({ children }: { children: ReactNode }) {
  const [loc, navigate] = useLocation()
  const search = useSearch()
  const { act, books } = useStore()
  const toast = useToast()
  const phone = useIsPhone()
  const [sheet, setSheet] = useState(false)
  const [palette, setPalette] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const where = useRef<'inkorg' | 'arkiv'>('inkorg')
  const main = useRef<HTMLElement>(null)
  const place = placeOf(loc, search)
  // The area's rows as Anpassa leaves them; a page of an area that is turned off still shows its own.
  const area = areasFor(books.settings, books.form).find((a) => a.id === place.area) ?? AREAS.find((a) => a.id === place.area) ?? AREAS[0]
  const settingsSlug = loc.startsWith('/settings/') ? loc.slice('/settings/'.length) : ''
  // Ditt konto › Startsida: arriving in the demo (Logga in lands on /), the chosen start page opens
  // instead of Hem, once per visit; a reload or a link to a page goes where it says, as in the app.
  useLayoutEffect(() => {
    const START: Record<string, string> = { ledger: '/bookkeeping', to_book: '/att-bokfora', sinv: '/supplier-invoices', inv: '/invoices', reports: '/reports/resultatrapport', kpi: '/kpi' }
    let entered = true
    try {
      entered = sessionStorage.getItem('pa-entered') === '1'
      sessionStorage.setItem('pa-entered', '1')
    } catch {
      // nothing kept: stay where the address says
    }
    const to = START[String(books.settings['acc-start'] ?? 'todo')]
    if (!entered && loc === '/' && !search && to) navigate(to, { replace: true })
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useScrollKeeper(main, `${loc}?${search}`, phone)
  useEffect(() => setSheet(false), [loc])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((v) => !v)
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  const pickFiles = useCallback((w: 'inkorg' | 'arkiv') => {
    where.current = w
    file.current?.click()
  }, [])
  const api = useMemo(() => ({ openSheet: () => setSheet(true), openPalette: () => setPalette(true), pickFiles }), [pickFiles])
  return (
    <ShellCtx.Provider value={api}>
        <div className="pa-frame">
          <Rail areaId={area.id} onPalette={() => setPalette(true)} />
          <div className="pa-panel">
            <Sidebar area={area} rowHref={place.href} settingsSlug={settingsSlug} />
            <main className="pa-main" ref={main} id="pa-main">
              {children}
            </main>
          </div>
        </div>
        {phone && <PhoneBar areaId={area.id} onMore={() => setSheet(true)} />}
        <Sheet open={sheet} onClose={() => setSheet(false)} areaId={area.id} rowHref={place.href} />
        <Palette open={palette} onClose={() => setPalette(false)} />
        <input
          ref={file}
          type="file"
          multiple
          accept="image/*,.pdf,.png,.jpg,.jpeg,.heic,.doc,.docx,.xlsx,.csv,.txt"
          style={{ display: 'none' }}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []).map((f) => ({ name: f.name, size: f.size }))
            e.target.value = ''
            if (files.length === 0) return
            act.upload(files, where.current)
            toast(files.length === 1 ? `${files[0].name} laddas upp` : `${files.length} filer laddas upp`, 'Agenten läser underlaget och föreslår hur det ska bokföras.')
            const target = where.current === 'arkiv' ? '/arkiv' : '/inkorg'
            if (loc !== target) navigate(target)
          }}
        />
    </ShellCtx.Provider>
  )
}


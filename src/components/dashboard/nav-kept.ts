/**
 * What the sidebar's own rows last showed for a company: Hem's count, Inkorg's
 * count and Inkorg's groups (Svara 1, Betala 1, …). The pages build those in
 * the browser and publish them (need-count.ts, inbox-places.ts), so the server
 * never had them and the rows appeared only once the page's scripts ran: on
 * every reload and every new tab the groups pushed Hanterat and Inställningar
 * down the menu (112 px with four groups). bokföring.ai, our rule: the finished
 * layout is there on the first paint, and a reload changes nothing on the
 * screen. So the browser keeps them in one small cookie as they are published,
 * and the dashboard layout reads it for the active company and hands them to
 * the menu, which draws them in the server's picture. A new answer changes
 * them in place, as before.
 *
 * Shared by the layout (server) and the stores (browser): pure apart from
 * keepNavValues, which writes the cookie in the browser only.
 */

export const NAV_KEPT_COOKIE = 'bf_nav_kept'

/** A month: the counts are a picture of the last visit, renewed whenever one is published. */
const NAV_KEPT_MAX_AGE_SECONDS = 30 * 24 * 60 * 60

export interface NavKeptPlaces {
  places: ReadonlyArray<{ place: string; count: number }>
  /** The group the Inkorg showed: its row is the open one while the Inkorg is open. */
  shown: string | null
}

export interface NavKept {
  /** Hem's count (Behöver dig). */
  need: number | null
  /** Inkorg's count: the decisions its list says wait. */
  inbox: number | null
  /** Inkorg's groups under its row. */
  places: NavKeptPlaces | null
}

/** The cookie's shape: short keys, since it rides on every request. */
interface Stored {
  c: string
  n?: number | null
  i?: number | null
  p?: Array<[string, number]> | null
  s?: string | null
}

const PLACE_RE = /^[a-z_]{1,32}$/
const MAX_PLACES = 16

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 1e9

function fromStored(stored: Stored): NavKept {
  const pairs = Array.isArray(stored.p) ? stored.p.slice(0, MAX_PLACES) : null
  const places = pairs && pairs.every((pair) => Array.isArray(pair) && typeof pair[0] === 'string' && PLACE_RE.test(pair[0]) && isCount(pair[1]))
    ? {
        places: pairs.map(([place, count]) => ({ place, count })),
        shown: typeof stored.s === 'string' && PLACE_RE.test(stored.s) ? stored.s : null,
      }
    : null
  return {
    need: isCount(stored.n) ? stored.n : null,
    inbox: isCount(stored.i) ? stored.i : null,
    places,
  }
}

/** The kept rows for `companyId`, from the cookie's value; null when it holds another company's or nothing usable. */
export function parseNavKept(raw: string | undefined | null, companyId: string | null | undefined): NavKept | null {
  if (!raw || !companyId) return null
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(raw))
    if (!parsed || typeof parsed !== 'object' || (parsed as Stored).c !== companyId) return null
    const kept = fromStored(parsed as Stored)
    return kept.need === null && kept.inbox === null && kept.places === null ? null : kept
  } catch {
    // A cookie that is not this module's (cut, edited by hand): the rows then come
    // with the page's scripts, as they did before it was kept. Nothing is lost.
    return null
  }
}

function readCookie(): string | null {
  const prefix = `${NAV_KEPT_COOKIE}=`
  const entry = document.cookie.split('; ').find((part) => part.startsWith(prefix))
  return entry ? entry.slice(prefix.length) : null
}

let current: { companyId: string; kept: NavKept } | null = null

/**
 * The browser: keep what a page published for the company's sidebar rows.
 * One company at a time, the one being looked at; another company's values
 * start the cookie over.
 */
export function keepNavValues(companyId: string, patch: Partial<NavKept>): void {
  if (typeof document === 'undefined' || !companyId) return
  if (!current || current.companyId !== companyId) {
    current = { companyId, kept: parseNavKept(readCookie(), companyId) ?? { need: null, inbox: null, places: null } }
  }
  current.kept = { ...current.kept, ...patch }
  const { need, inbox, places } = current.kept
  const stored: Stored = {
    c: companyId,
    n: need,
    i: inbox,
    p: places ? places.places.slice(0, MAX_PLACES).map(({ place, count }) => [place, count]) : null,
    s: places?.shown ?? null,
  }
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${NAV_KEPT_COOKIE}=${encodeURIComponent(JSON.stringify(stored))}; Path=/; Max-Age=${NAV_KEPT_MAX_AGE_SECONDS}; SameSite=Lax${secure}`
  } catch {
    // Cookies may be blocked: the rows then come with the page's scripts, as before.
  }
}

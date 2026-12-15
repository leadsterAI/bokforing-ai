// Bokföring: Verifikat (list, one voucher, Ny verifikation), Kontoplan, Periodiseringar,
// Tillgångar, Bokslut and Import och flytt (with a real SIE 4 export of the books).
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, Redirect, useLocation, useParams } from 'wouter'
import { Icon } from '../icons'
import { ACCOUNTS, COST_ACCOUNTS, OPEN_YEAR, TODAY, voucherTotal, type AccrualMonth, type Asset, type Line, type Voucher } from '../model'
import { accrualRoom, canDeleteVoucher, chainOf, dimTagText, filedVatAt, isAccruedAccrual, isStorno, lockedThrough, lockRefusal, monthsBetween, movement, openingOf, pathsOf, replanOf, resultOf, reversesOf, skvRowsOf, spread, useStore, type AccrualView, type Books, type DimTags, type InboxPick, type Rattelse, type VDraft } from '../store'
import { accLabel } from '../dialogs'
import { AttnLine, Badge, BulkBar, Btn, DetailPager, Dialog, Empty, Field, Help, KV, Menu, Page, RowTick, Search, Section, Seg, SplitButton, Switch, Table, listBack, rememberList, barRoom, fitting, useBulkSelection, useIsPhone, usePageWidth, useQuery, useToast, type BulkSelection, type Col, type MenuItem, useKeptHere } from '../ui'
import { cx, dateText, kr, MONTHS, num } from '../format'
import { zip } from '../xlsx'
import { CsvImport, DropZone, ImportDrop, SieImport, UnderlagImport, type CsvRegister } from './importflows'
import type { RattaKind } from './rattelse'
import { NAME as BRAND_NAME } from '../../brand-core'

const CSV_REGISTERS: CsvRegister[] = ['opening_balance', 'customers', 'suppliers', 'articles', 'employees']

const KIND: Record<string, string> = {
  sale: 'Faktura skapad', inpay: 'Fakturabetalning', purchase: 'Leverantörsfaktura', outpay: 'Leverantörsbetalning', card: 'Banktransaktion', fee: 'Banktransaktion',
  salary: 'Lön', skv: 'Skattekonto', vat: 'Momsredovisning', dep: 'Avskrivning', accrual: 'Periodisering', tax: 'Bokslut', manual: 'Manuell', upload: 'Underlag', staff: 'Utlägg',
}
const isAgent = (by: string) => by === 'Claude' || by === 'ChatGPT'
const isRule = (by: string) => by === 'Bankregel'
const PAGE_BASE = ((import.meta.env.VITE_PAGE_BASE as string | undefined) ?? '/').replace(/\/$/, '')
const WHO_LABEL: Record<string, string> = { person: 'Personer', automatic: 'Regler och system', corrections: 'Rättelser' }
/** Filtrera verifikat's Sortering, as the app's. */
const SORTS: [string, string][] = [
  ['date_desc', 'Datum, nyast först'],
  ['date_asc', 'Datum, äldst först'],
  ['voucher_asc', 'Verifikat, V1 först'],
  ['voucher_desc', 'Verifikat, senaste först'],
  ['total_desc', 'Belopp, största först'],
  ['total_asc', 'Belopp, minsta först'],
  ['description_asc', 'Beskrivning, A till Ö'],
  ['description_desc', 'Beskrivning, Ö till A'],
]

/** What Verifikat shows as a verifikat's amount, as the app's voucherDisplayAmount: the money that went
 *  through the bank or the till when exactly one 19xx line moved it (and no other asset line on its side
 *  splits the settlement), else the omslutning (the debit sum). */
export function displayAmount(v: Voucher): { amount: number; total: number } {
  const total = voucherTotal(v)
  const money = v.lines.filter((l) => /^19\d\d$/.test(l.a))
  if (money.length !== 1) return { amount: total, total }
  const net = money[0].d - money[0].c
  if (net === 0) return { amount: total, total }
  const split = v.lines.some((l) => l !== money[0] && (net > 0 ? l.d > 0 : l.c > 0) && l.a.startsWith('1'))
  return { amount: split ? total : Math.abs(net), total }
}

/** A verifikat that wants underlag and has none (the app's saknar underlag set): a purchase or a card
 *  purchase without a file or an Inget underlag krävs, not reversed and not a storno. */
export const needsDoc = (v: Voucher) => ['card', 'purchase'].includes(v.kind) && !v.att && !v.noDoc && !v.revBy && !isStorno(v)

/**
 * A verifikat read in a side panel over a list, as the app's VoucherPeek: its date, text and marks,
 * the lines with totals, the underlag, and Öppna verifikatet at the foot. The list keeps its tab,
 * filters and scroll; a reload keeps the panel (the list holds the id in its address).
 */
export function VoucherPeek({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { books: b } = useStore()
  const v = id ? b.voucher(id) : undefined
  const docs = v ? [v.att ?? '', ...(v.more ?? [])].filter(Boolean) : []
  return (
    <Dialog
      open={!!id}
      drawer
      onClose={onClose}
      title={v ? `Verifikat V${v.no}` : 'Verifikat'}
      foot={v ? <Btn href={`/bookkeeping/${v.id}`}>Öppna verifikatet</Btn> : undefined}
    >
      {!v ? (
        <Empty icon={null} title="Verifikatet finns inte" text="Det kan ha tagits bort." />
      ) : (
        <div className="pa-peek">
          <div className="pa-peek-head">
            <p className="pa-muted pa-num">{v.date}</p>
            <p className="pa-peek-text">
              <span>{v.text}</span>
              <VoucherChips v={v} log={b.ov.rattelser} />
            </p>
          </div>
          <FoldLines lines={v.lines} />
          <section className="pa-peek-docs">
            <h3>Underlag</h3>
            {docs.length ? (
              <ul>
                {docs.map((name, i) => (
                  <li key={i}>
                    <Icon name="document" />
                    <span>{name}</span>
                    <span className="pa-xs pa-muted pa-peek-keep">Sparas i sju år</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pa-muted">Inga underlag bifogade.</p>
            )}
          </section>
        </div>
      )}
    </Dialog>
  )
}

/** Who booked a verifikat, as the app's list marks it: a person, an agent, a rule, or the system. */
function WhoMark({ v }: { v: Voucher }) {
  const icon = isAgent(v.by) ? 'sparkles' : isRule(v.by) ? 'bolt' : v.by === BRAND_NAME ? 'cog6Tooth' : 'user'
  const who = isRule(v.by) ? 'en regel för bankrader' : v.by
  return (
    <span className="pa-who pa-reveal" title={`Bokförd av ${who}`} aria-label={`Bokförd av ${who}`} role="img">
      <Icon name={icon} />
    </span>
  )
}

// ---------------------------------------------------------------- Verifikat

// Bokför från mall is its own file (it carries the standard templates), fetched once Verifikat is
// drawn, so it is in before the caret is opened.
const loadTemplateBook = () => import('./tplbook')
const TemplateBook = lazy(() => loadTemplateBook().then((m) => ({ default: m.TemplateBookDialog })))

export function VouchersPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  // Who booked (?av=): person, automatic (agents, rules, the system) or corrections; the older agent
  // and regel addresses read as automatic.
  const whoRaw = q.get('av') ?? 'alla'
  const who = whoRaw === 'agent' || whoRaw === 'regel' ? 'automatic' : ['person', 'automatic', 'corrections'].includes(whoRaw) ? whoRaw : 'alla'
  // Verifikat | Utkast, as the app's list (?status=draft): drafts of every year, newest first.
  const drafting = q.get('status') === 'draft'
  const [bookingDraft, setBookingDraft] = useState<VDraft | null>(null)
  const drafts = b.drafts.filter((d) => !search || `${d.date} ${d.text} ${draftTotal(d)}`.toLowerCase().includes(search.toLowerCase()))
  // Filtrera verifikat, as the app's dialog, kept in the address (the app's verifikat-list-query):
  // sort, series, from/to, missing and corrections (collapse by default: an original a posted
  // rättelse replaced, and its storno, step aside; a storno with no rättelse stays).
  const sortKey = SORTS.some(([k]) => k === q.get('sort')) ? (q.get('sort') as string) : 'date_desc'
  const series = q.get('series') ?? 'all'
  const from = q.get('from') ?? ''
  const to = q.get('to') ?? ''
  const missing = q.get('missing') === '1'
  const corrView = q.get('corrections') === 'all' || q.get('corrections') === 'hide' ? (q.get('corrections') as 'all' | 'hide') : 'collapse'
  const filterCount = (series !== 'all' ? 1 : 0) + (from || to ? 1 : 0) + (missing ? 1 : 0) + (corrView === 'hide' ? 1 : 0)
  const [filtering, setFiltering] = useState(false)
  const compact = b.settings['list-compact-bookkeeping'] === true
  const rows = useMemo(() => {
    const corrected = new Set(b.vouchers.filter((x) => x.src === 'correction' && x.corr && !x.revBy).map((x) => x.corr as string))
    const list = b.vouchers
      .filter((v) => v.date >= b.from && v.date <= b.to)
      .filter((v) => who === 'alla' || (who === 'corrections' ? isStorno(v) || v.src === 'correction' : (who === 'person') === !(isAgent(v.by) || isRule(v.by) || v.by === BRAND_NAME)))
      .filter((v) => !search || `v${v.no} ${v.date} ${v.text} ${voucherTotal(v)} ${displayAmount(v).amount}`.toLowerCase().includes(search.toLowerCase()))
      .filter((v) => series === 'all' || series === 'V')
      .filter((v) => (!from || v.date >= from) && (!to || v.date <= to))
      .filter((v) => !missing || needsDoc(v))
      .filter((v) =>
        corrView === 'all'
          ? true
          : corrView === 'hide'
            ? !v.revBy && !isStorno(v)
            : !corrected.has(v.id) && !(isStorno(v) && corrected.has(reversesOf(v) ?? '')),
      )
      .reverse()
    const by: Record<string, (x: Voucher, y: Voucher) => number> = {
      date_desc: () => 0,
      date_asc: (x, y) => x.date.localeCompare(y.date) || x.no - y.no,
      voucher_asc: (x, y) => x.y - y.y || x.no - y.no,
      voucher_desc: (x, y) => y.y - x.y || y.no - x.no,
      total_desc: (x, y) => displayAmount(y).amount - displayAmount(x).amount,
      total_asc: (x, y) => displayAmount(x).amount - displayAmount(y).amount,
      description_asc: (x, y) => x.text.localeCompare(y.text, 'sv'),
      description_desc: (x, y) => y.text.localeCompare(x.text, 'sv'),
    }
    return sortKey === 'date_desc' ? list : list.slice().sort(by[sortKey])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b, who, search, sortKey, series, from, to, missing, corrView])
  const next = Math.max(0, ...b.vouchers.filter((v) => v.y === OPEN_YEAR).map((v) => v.no)) + 1
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300))
    idle(() => {
      void loadTemplateBook()
      void loadRattelse()
    })
  }, [])
  // A row folds out in place, one at a time, as the app's list (kept, so a reload or Back keeps it open).
  const [openRow, setOpenRow] = useKeptHere<string | null>('rad', null, (x) => x === null || typeof x === 'string')
  const [restored] = useState(openRow)
  const toggle = (id: string) => {
    const opening = openRow !== id
    setOpenRow(opening ? id : null)
    // On a phone the opened row moves to the top, its fold-out under it, as the app's.
    if (opening && window.matchMedia('(max-width: 639px)').matches)
      requestAnimationFrame(() =>
        document
          .querySelector('.pa-plist [aria-expanded="true"]')
          ?.closest('.pa-prow')
          ?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }),
      )
  }
  // Bilagor: the paperclip on a row opens its underlag in a sheet, as the app's.
  const [docsOf, setDocsOf] = useState<Voucher | null>(null)
  const rattad = new Set(b.ov.rattelser.map((r) => r.vid))
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
  const copy = (id: string) => navigate(`/bookkeeping?new=1&kopia=${id}`)
  const listRatta = rattaOf(q.get('ratta'))
  const listRattaV = listRatta ? b.voucher(q.get('rv') ?? '') : undefined
  const cols: Col<Voucher>[] = [
    {
      key: 'v',
      label: 'Verifikation',
      cell: (v) => (
        <span className="pa-vno">
          <Link href={`/bookkeeping/${v.id}`} className={cx('pa-num pa-vno-link', v.revBy && 'is-struck')} onClick={(e) => { e.stopPropagation(); rememberList('bookkeeping', rows.map((x) => x.id)) }} onKeyDown={stop}>
            V{v.no}
          </Link>
          <a href={`${PAGE_BASE}/app/bookkeeping/${v.id}`} target="_blank" rel="noopener noreferrer" className="pa-newtab pa-reveal" aria-label="Öppna i ny flik" title="Öppna i ny flik" onClick={stop} onKeyDown={stop}>
            <Icon name="arrowTopRightOnSquare" />
          </a>
        </span>
      ),
      phone: false,
      shrink: true,
    },
    { key: 'd', label: 'Datum', cell: (v) => <span className={cx(v.revBy && 'is-struck')}>{v.date}</span>, cls: 'is-date', phone: 'sub' },
    {
      key: 't',
      label: 'Beskrivning',
      cell: (v) => (
        <span className="pa-vdesc">
          <span className={cx('pa-vdesc-text', v.revBy && 'is-struck')}>{v.text}</span>
          {v.revBy && (
            <Link href={`/bookkeeping/${v.revBy}`} className="pa-badge is-warn pa-omford" onClick={stop} onKeyDown={stop}>
              Omförd av {v.revBy.replace(/^V\d{4}-/, 'V')}
            </Link>
          )}
          {isStorno(v) && <Badge tone="bad">Storno</Badge>}
          {v.src === 'correction' && <Badge>Rättelse</Badge>}
          {rattad.has(v.id) && (
            <span className="pa-reveal" title="Verifikatet har rättats i efterhand: se rättelsehistoriken på verifikatsidan">
              <Badge tone="outline">Rättad</Badge>
            </span>
          )}
        </span>
      ),
      cls: 'is-cut',
      phone: 'title',
    },
    { key: 'p', label: 'Ver', cell: (v) => `V${v.no}`, phone: 'sub', desk: false },
    // On a phone a missing underlag shows on the row's line, as the app's warning mark there.
    { key: 'pu', label: 'Underlag', cell: (v) => (['card', 'purchase'].includes(v.kind) && !v.att && !v.noDoc && !v.revBy && !isStorno(v) ? <span className="pa-attn">Underlag saknas</span> : null), phone: 'sub', desk: false },
    {
      key: 'b',
      label: 'Belopp',
      align: 'r',
      cell: (v) => {
        const a = displayAmount(v)
        return (
          <span className={cx(v.revBy && 'is-struck')} title={a.amount !== a.total ? `Beloppet som gick via bank eller kassa. Verifikatets omslutning (summa debet, inklusive t.ex. fiktiv moms) är ${num(a.total)}.` : undefined}>
            {num(a.amount)}
          </span>
        )
      },
      phone: 'amount',
    },
    { key: 'w', label: <span className="pa-sr">Bokförd av</span>, cell: (v) => <WhoMark v={v} />, phone: false, shrink: true },
    {
      key: 'u',
      label: '',
      cls: 'is-nowrap is-r',
      // As the app's last cell: the underlag (a paperclip and how many, or why there is none), then
      // Kopiera verifikat on hover and the chevron.
      cell: (v) => {
        const n = v.att ? 1 + (v.more?.length ?? 0) : 0
        const due = ['card', 'purchase'].includes(v.kind) && !v.revBy && !isStorno(v)
        return (
          <span className="pa-vacts-in">
            {n > 0 ? (
              <button type="button" className="pa-clip" aria-label={`Visa bilagor, ${n}`} title="Visa bilagor" onClick={(e) => { e.stopPropagation(); setDocsOf(v) }} onKeyDown={stop}>
                <Icon name="paperClip" />
                <span>{n}</span>
              </button>
            ) : v.noDoc ? (
              <span className="pa-who pa-reveal" title="Markerad som att underlag inte krävs" aria-label="Markerad som att underlag inte krävs" role="img">
                <Icon name="noSymbol" />
              </span>
            ) : due ? (
              <span title="Underlag saknas">
                <Badge tone="warn">Underlag saknas</Badge>
              </span>
            ) : null}
            <button type="button" className="pa-copyic pa-reveal" title="Kopiera verifikat" aria-label="Kopiera verifikat" onClick={(e) => { e.stopPropagation(); copy(v.id) }} onKeyDown={stop}>
              <Icon name="square2Stack" />
            </button>
            <button type="button" className="pa-chevbtn" aria-expanded={openRow === v.id} aria-label={`${openRow === v.id ? 'Fäll ihop' : 'Fäll ut'} V${v.no}`} onClick={(e) => { e.stopPropagation(); toggle(v.id) }} onKeyDown={stop}>
              <Icon name="chevronRight" className={cx('pa-rowchev', openRow === v.id && 'is-open')} />
            </button>
          </span>
        )
      },
      phone: false,
    },
  ]
  // Row ticks and the bulk bar, as the app's Verifikat: a verifikat that lacks the underlag it needs
  // can be ticked, to link one from the inbox to all of them or mark them as needing none.

  const sel = useBulkSelection('verifikat', rows.filter(needsDoc).map((v) => v.id))
  const [linking, setLinking] = useState(false)
  const [reason, setReason] = useState('')
  const [allOpen, setAllOpen] = useState(false)
  const noDocAll = rows.filter(needsDoc)
  const markNoDoc = (ids: string[], why: string) => {
    const n = act.markNoDoc(ids, why.trim() || 'Inget underlag krävs')
    sel.deselect(ids)
    setReason('')
    toast('Markerade som inget underlag krävs', `${n} verifikat uppdaterade.`)
  }
  return (
    <Page
      title="Verifikat"
      meta={<span>Serie V · {b.year || 'alla år'}</span>}
      actions={
        // As the app's Verifikat: a split button whose face is the way last used.
        <SplitButton
          mode={String(b.settings['mode-bookkeeping'] ?? 'tomt')}
          onMode={(k) => act.setSetting('mode-bookkeeping', k)}
          options={[
            { key: 'tomt', label: 'Tomt verifikat', suffix: `(V${next})`, icon: 'plus', description: 'Öppna editorn direkt', onSelect: () => setQ('new', '1') },
            { key: 'mall', label: 'Bokför från mall', icon: 'rectangleGroup', description: 'Välj mall och belopp', onSelect: () => setQ('mall', '1') },
          ]}
        />
      }
    >
      <div className="pa-toolbar">
        <Seg
          label="Visa"
          items={[
            { id: 'posted', label: 'Verifikat' },
            { id: 'draft', label: 'Utkast', count: b.drafts.length },
          ]}
          value={drafting ? 'draft' : 'posted'}
          onChange={(v) => setQ('status', v === 'draft' ? 'draft' : null)}
        />
        {/* Who booked, as the app's picker (four choices beside the view, the filter, the search and
            the density do not fit one row as segments): Alla, Personer, Regler och system (agents,
            rules and the system), Rättelser (storno and rättelse). */}
        {!drafting && (
          <Menu
            label={`Vem som bokförde: ${WHO_LABEL[who] ?? 'Alla verifikat'}`}
            className="pa-btn is-outline is-tb pa-whopick"
            width={220}
            trigger={
              <>
                {WHO_LABEL[who] ?? 'Alla verifikat'} <Icon name="chevronDown" className="pa-chev" />
              </>
            }
            items={[
              { label: 'Alla', on: who === 'alla', onSelect: () => setQ('av', null) },
              { label: 'Personer', on: who === 'person', onSelect: () => setQ('av', 'person') },
              { label: 'Regler och system', on: who === 'automatic', onSelect: () => setQ('av', 'automatic') },
              { label: 'Rättelser', on: who === 'corrections', onSelect: () => setQ('av', 'corrections') },
            ]}
          />
        )}
        <button type="button" className="pa-btn is-outline is-tb pa-filterbtn" onClick={() => setFiltering(true)}>
          <Icon name="adjustmentsHorizontal" />
          Filtrera
          {/* The count reads "Filtrera 2 aktiva" to a screen reader, its visible text first. */}
          {filterCount > 0 && (
            <span className="pa-filtercount">
              {filterCount}
              <span className="pa-sr"> aktiva</span>
            </span>
          )}
        </button>
        <span className="pa-spacer" />
        <Search value={search} onChange={setSearch} placeholder="Ver.nr, belopp, datum" />
        <button type="button" className={cx('pa-btn is-outline is-tb pa-densitybtn', compact && 'is-on')} aria-pressed={compact} aria-label="Kompakta rader" onClick={() => act.setSetting('list-compact-bookkeeping', !compact)}>
          <Icon name={compact ? 'check' : 'queueList'} />
          <span className="pa-densitylabel">Kompakta rader</span>
        </button>
      </div>
      <Dialog
        open={filtering}
        onClose={() => setFiltering(false)}
        title="Filtrera verifikat"
        foot={
          <>
            <Btn kind="ghost" disabled={filterCount === 0} onClick={() => ['series', 'from', 'to', 'missing', 'corrections'].forEach((k) => setQ(k, null))} className="pa-foot-start">
              Rensa alla filter
            </Btn>
            <Btn onClick={() => setFiltering(false)}>Klar</Btn>
          </>
        }
      >
        <div className="pa-form">
          <Field label="Sortering">
            <select className="pa-select" value={sortKey} onChange={(e) => setQ('sort', e.target.value === 'date_desc' ? null : e.target.value)}>
              {SORTS.map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          </Field>
          <Field label="Verifikationsserie">
            <select className="pa-select" aria-label="Verifikationsserie" value={series} onChange={(e) => setQ('series', e.target.value === 'all' ? null : e.target.value)}>
              <option value="all">Alla serier</option>
              <option value="V">V</option>
            </select>
          </Field>
          <div className="pa-field">
            <span className="pa-label">Datumintervall</span>
            <div className="pa-daterange">
              <input className="pa-input" type="date" aria-label="Från YYYY-MM-DD" value={from} onChange={(e) => setQ('from', e.target.value || null)} />
              <span className="pa-muted">-</span>
              <input className="pa-input" type="date" aria-label="Till YYYY-MM-DD" value={to} onChange={(e) => setQ('to', e.target.value || null)} />
              {(from || to) && (
                <button type="button" className="pa-btn is-ghost is-icon" title="Rensa datumfilter" aria-label="Rensa datumfilter" onClick={() => { setQ('from', null); setQ('to', null) }}>
                  <Icon name="xMark" />
                </button>
              )}
            </div>
          </div>
          <label className="pa-switchline">
            <Switch label="Visa saknade underlag" on={missing} disabled={drafting} onChange={(x) => setQ('missing', x ? '1' : null)} />
            <span>Visa saknade underlag</span>
            {missing && <Badge>{b.vouchers.filter((v) => v.date >= b.from && v.date <= b.to && needsDoc(v)).length}</Badge>}
          </label>
          <Field label="Storno och omförda verifikat" hint={corrView === 'hide' ? 'Dolda verifikat lämnar luckor i nummerserien. De finns kvar i bokföringen och visas igen med Visa alla.' : undefined}>
            <select className="pa-select" aria-label="Storno och omförda verifikat" value={corrView} disabled={drafting} onChange={(e) => setQ('corrections', e.target.value === 'collapse' ? null : e.target.value)}>
              <option value="collapse">Dölj de som en rättelse har ersatt</option>
              <option value="hide">Dölj alla</option>
              <option value="all">Visa alla</option>
            </select>
          </Field>
        </div>
      </Dialog>
      {drafting ? (
        <Table
          rows={drafts}
          rowKey={(d) => d.id}
          onRow={(d) => toggle(d.id)}
          rowClass={() => 'pa-vrow'}
          unfold={{ open: openRow, instant: restored === openRow, body: (d) => <DraftFold d={d} onBook={() => setBookingDraft(d)} onOpen={() => rememberList('bookkeeping', drafts.map((x) => x.id))} /> }}
          empty={<Empty icon="documentText" title="Inga utkast" text="Här samlas verifikationer du sparat men inte bokfört än. Växla till Verifikat för att se bokförda poster." />}
          cols={[
            { key: 'v', label: 'Verifikation', cell: () => <span className="pa-muted">-</span>, phone: false },
            { key: 'd', label: 'Datum', cell: (d) => d.date, cls: 'is-date', phone: 'sub' },
            {
              key: 't',
              label: 'Beskrivning',
              cell: (d) => (
                <span className="pa-draftname">
                  <span style={{ color: 'var(--pa-strong)' }}>{d.text}</span>
                  <Badge>Utkast</Badge>
                </span>
              ),
              cls: 'is-cut',
              phone: 'title',
            },
            { key: 'b', label: 'Belopp', align: 'r', cell: (d) => num(draftTotal(d)), phone: 'amount' },
            {
              key: 'a',
              label: '',
              cls: 'is-nowrap is-r',
              phone: false,
              cell: (d) => (
                <span className="pa-vacts-in" onClick={(e) => e.stopPropagation()} onKeyDown={stop}>
                  <Btn onClick={() => setBookingDraft(d)}>Bokför</Btn>
                  <button type="button" className="pa-copyic pa-reveal" title="Kopiera verifikat" aria-label="Kopiera verifikat" onClick={() => copy(d.id)}>
                    <Icon name="square2Stack" />
                  </button>
                  <button type="button" className="pa-chevbtn" aria-expanded={openRow === d.id} aria-label={`${openRow === d.id ? 'Fäll ihop' : 'Fäll ut'} utkastet ${d.text}`} onClick={() => toggle(d.id)}>
                    <Icon name="chevronRight" className={cx('pa-rowchev', openRow === d.id && 'is-open')} />
                  </button>
                </span>
              ),
            },
          ]}
        />
      ) : (
      <div className={cx(compact && 'pa-compact')}>
      <Table
        rows={rows}
        cols={cols}
        rowKey={(v) => v.id}
        onRow={(v) => toggle(v.id)}
        rowClass={() => 'pa-vrow'}
        unfold={{
          open: openRow,
          instant: restored === openRow,
          body: (v) => (
            <VoucherFold
              v={v}
              onOpen={() => rememberList('bookkeeping', rows.map((x) => x.id))}
              onRatta={(k) => {
                setQ('rv', v.id)
                setQ('ratta', k)
              }}
            />
          ),
        }}
        select={{ sel, can: needsDoc, label: () => 'Markera verifikat' }}
        empty={
          b.vouchers.length === 0 ? (
            <Empty icon="bookOpen" title="Bokföringen flyttar in på fem minuter." text="Flytta in från ditt förra program: räkenskapsår, kontoplan och alla verifikat följer med.">
              <Btn kind="primary" href="/import">Importera SIE-fil</Btn>
              <Btn onClick={() => setQ('new', '1')}>Tomt verifikat</Btn>
            </Empty>
          ) : (
            <Empty icon="magnifyingGlass" title="Inga verifikationer matchar dina filter." />
          )
        }
      />
      </div>
      )}
      {!drafting && <p className="pa-xs pa-muted" style={{ marginTop: 10 }}>{rows.length} verifikat</p>}
      {bookingDraft && <BookDraftDialog d={bookingDraft} onClose={() => setBookingDraft(null)} onBooked={() => setBookingDraft(null)} />}
      <BulkBar sel={sel} label={(n) => (n === 1 ? 'markerad' : 'markerade')} selectAll={`Markera alla (${noDocAll.length})`} clear="Avmarkera">
        <Btn onClick={() => setLinking(true)}>Koppla underlag</Btn>
        <input className="pa-input pa-bulkreason" list="pa-nodoc-why" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="T.ex. bankavgift, ränta, intern överföring" aria-label="Skäl" />
        <datalist id="pa-nodoc-why">
          {['Bankavgift', 'Ränta', 'Intern överföring', 'Skatteinbetalning', 'Lön', 'Underlag arkiverat utanför Bokföring.ai (tidigare system eller papper)'].map((w) => (
            <option key={w} value={w} />
          ))}
        </datalist>
        <Btn kind="primary" onClick={() => markNoDoc([...sel.ids], reason)}>Markera som inget underlag krävs</Btn>
        <button type="button" className="pa-qlink" onClick={() => setAllOpen(true)}>Markera alla utan underlag</button>
      </BulkBar>
      <InboxPicker
        open={linking}
        onClose={() => setLinking(false)}
        taken={[]}
        onPick={(p) => {
          const n = act.linkUnderlag([...sel.ids], p)
          setLinking(false)
          sel.clear()
          toast(n === 1 ? 'Underlaget är kopplat.' : `Underlaget är kopplat till ${n} verifikationer.`)
        }}
      />
      <Dialog
        open={allOpen}
        narrow
        onClose={() => setAllOpen(false)}
        title="Markera alla utan underlag"
        foot={
          noDocAll.length > 0 ? (
            <>
              <Btn kind="ghost" onClick={() => setAllOpen(false)}>Avbryt</Btn>
              <Btn kind="primary" onClick={() => { markNoDoc(noDocAll.map((v) => v.id), reason); setAllOpen(false) }}>Markera {noDocAll.length}</Btn>
            </>
          ) : (
            <Btn onClick={() => setAllOpen(false)}>Stäng</Btn>
          )
        }
      >
        {noDocAll.length > 0 ? (
          <div className="pa-cbody">
            <p>{noDocAll.length} verifikat som saknar underlag matchar nuvarande filter. De markeras som "Inget underlag krävs". Du kan ångra per verifikat efteråt.</p>
            <label className="pa-sendfield">
              <span>Lägg till skäl (frivilligt)</span>
              <input className="pa-input" list="pa-nodoc-why" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="T.ex. bankavgift, ränta, intern överföring" />
            </label>
          </div>
        ) : (
          <p className="pa-muted">Inga verifikat utan underlag matchar filtret.</p>
        )}
      </Dialog>
      <Dialog
        open={!!docsOf}
        drawer
        onClose={() => setDocsOf(null)}
        title="Bilagor"
        foot={docsOf ? <Btn href={`/bookkeeping/${docsOf.id}`}>Visa verifikatet</Btn> : undefined}
      >
        {docsOf && (
          <div className="pa-form">
            <p className="pa-muted">
              V{docsOf.no} · {docsOf.date} · {docsOf.text}
            </p>
            <ul className="pa-vfold-doclist">
              {[docsOf.att ?? '', ...(docsOf.more ?? [])].filter(Boolean).map((name, i) => (
                <li key={i}>
                  <Icon name="document" />
                  <span className="pa-vfold-docname">{name}</span>
                  <span className="pa-xs pa-muted" style={{ marginLeft: 'auto', flex: 'none' }}>Sparas i sju år</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Dialog>
      {listRatta && listRattaV && (
        <RattaSlot
          v={listRattaV}
          kind={listRatta}
          onClose={() => {
            setQ('ratta', null)
            setQ('rv', null)
          }}
        />
      )}
      <NewVoucher
        key={q.get('skv') ?? q.get('kopia') ?? 'fresh'}
        open={q.get('new') === '1' || !!q.get('skv')}
        skv={q.get('skv')}
        copy={copySource(b, q.get('kopia'))}
        onClose={() => {
          setQ('new', null)
          setQ('skv', null)
          setQ('kopia', null)
        }}
        next={next}
      />
      {q.get('mall') === '1' && (
        <Suspense fallback={null}>
          <TemplateBook open onClose={() => setQ('mall', null)} />
        </Suspense>
      )}
    </Page>
  )
}

// ---------------------------------------------------------------- a Verifikat row folded out

/** Where the list's Belopp column ends, measured from a fold-out table's left edge (null under 640 px):
 *  the app ends the fold-out's Debet numbers on Belopp's right edge, and lets Kredit fill the rest. */
function useBeloppEdge(ref: { current: HTMLElement | null }): number | null {
  const [edge, setEdge] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    const outer = el?.parentElement?.closest('table')
    const th = outer ? [...outer.querySelectorAll(':scope > thead th')].find((t) => t.textContent?.trim() === 'Belopp') : undefined
    if (!el || !outer || !th) return
    const measure = () => {
      if (window.innerWidth < 640) return setEdge(null)
      const x = Math.round(th.getBoundingClientRect().right - el.getBoundingClientRect().left)
      setEdge(x > 220 ? x : null)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(outer)
    return () => ro.disconnect()
  }, [ref])
  return edge
}

/** The lines of a verifikat (or a draft) in its fold-out: Konto, Debet, Kredit and Summa. */
function FoldLines({ lines }: { lines: Line[] }) {
  const box = useRef<HTMLTableElement>(null)
  const edge = useBeloppEdge(box)
  if (lines.length === 0) return <p className="pa-muted">Inga kontorader hittades för denna verifikation.</p>
  const d = lines.reduce((x, l) => x + l.d, 0)
  const c = lines.reduce((x, l) => x + l.c, 0)
  return (
    <div className="pa-tablewrap">
      <table ref={box} className={cx('pa-table pa-vfold-lines', edge !== null && 'is-aligned')}>
        {edge !== null && (
          <colgroup>
            <col style={{ width: edge - 110 }} />
            <col style={{ width: 110 }} />
            <col />
          </colgroup>
        )}
        <thead>
          <tr>
            <th>Konto</th>
            <th className="is-r">Debet</th>
            <th className="is-r">Kredit</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>
                <span className="pa-mono">{l.a}</span> <span className="pa-muted">{ACCOUNTS[l.a] ?? ''}</span>
              </td>
              <td className="is-r pa-num">{l.d ? num(l.d) : ''}</td>
              <td className="is-r pa-num">{l.c ? num(l.c) : ''}</td>
            </tr>
          ))}
          <tr className="is-sum">
            <td>Summa</td>
            <td className="is-r pa-num">{num(d)}</td>
            <td className="is-r pa-num">{num(c)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

/** Underlag in a fold-out, as the app's JournalEntryAttachments: the files, and the two ways to add one. */
function FoldDocs({ docs, onPick, onFile }: { docs: string[]; onPick?: () => void; onFile?: (name: string) => void }) {
  return (
    <div className="pa-vfold-docs">
      <div className="pa-vfold-dochead">
        <h4>Underlag{docs.length > 0 ? ` (${docs.length})` : ''}</h4>
        {onPick && onFile && (
          <span className="pa-vfold-docbtns">
            <Btn icon="inbox" onClick={onPick}>Välj befintligt underlag</Btn>
            <label className="pa-btn is-outline" style={{ cursor: 'pointer' }}>
              <Icon name="plus" /> Lägg till underlag
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.heic,.webp"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) onFile(f.name)
                  e.target.value = ''
                }}
              />
            </label>
          </span>
        )}
      </div>
      {docs.length === 0 ? (
        <p className="pa-muted">Inga underlag bifogade.</p>
      ) : (
        <ul className="pa-vfold-doclist">
          {docs.map((name, i) => (
            <li key={i}>
              <Icon name="document" />
              <span className="pa-vfold-docname">{name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const NODOC_WHY = ['Bankavgift', 'Ränta', 'Intern överföring', 'Skatteinbetalning', 'Lön', 'Underlag arkiverat utanför Bokföring.ai (tidigare system eller papper)']

/** Inget underlag krävs, as the app's NoDocRequiredToggle: a switch, then an optional reason. */
function NoDocSwitch({ v }: { v: Voucher }) {
  const { act } = useStore()
  const toast = useToast()
  const plain = 'Inget underlag krävs'
  const [asking, setAsking] = useState(false)
  const [why, setWhy] = useState(v.noDoc && v.noDoc !== plain ? v.noDoc : '')
  const on = !!v.noDoc
  return (
    <div className="pa-vfold-nodoc">
      <label className="pa-vfold-switch">
        <Switch
          small
          label="Inget underlag krävs"
          on={on || asking}
          onChange={(x) => {
            if (x) return setAsking(true)
            setAsking(false)
            if (on) act.markNoDoc([v.id], null)
          }}
        />
        <span>Inget underlag krävs</span>
      </label>
      {asking ? (
        <div className="pa-vfold-why">
          <label className="pa-sendfield">
            <span>Lägg till skäl (frivilligt)</span>
            <input className="pa-input" list={`pa-why-${v.id}`} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="T.ex. bankavgift, ränta, intern överföring" />
            <datalist id={`pa-why-${v.id}`}>
              {NODOC_WHY.map((w) => (
                <option key={w} value={w} />
              ))}
            </datalist>
          </label>
          <span className="pa-vfold-whybtns">
            <Btn kind="ghost" onClick={() => setAsking(false)}>Avbryt</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                if (on) act.markNoDoc([v.id], null)
                if (!act.markNoDoc([v.id], why.trim() || plain)) toast('Kunde inte spara', 'Verifikatet har redan ett underlag.', { bad: true })
                setAsking(false)
              }}
            >
              Spara
            </Btn>
          </span>
        </div>
      ) : on ? (
        <button type="button" className="pa-qlink" onClick={() => setAsking(true)}>
          {v.noDoc && v.noDoc !== plain ? `Skäl: ${v.noDoc}` : 'Lägg till skäl (frivilligt)'}
        </button>
      ) : null}
    </div>
  )
}

/** A booked verifikat's row folded out, as the app's Verifikat list: its lines, the bank row it books,
 *  its underlag (and the ways to add some), Inget underlag krävs where underlag is due, and the quiet
 *  ways on: Visa detaljer, the rättelse that leads now, Återför (storno) and Kopiera. */
function VoucherFold({ v, onRatta, onOpen }: { v: Voucher; onRatta: (k: RattaKind) => void; onOpen: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [picker, setPicker] = useState(false)
  const paths = pathsOf(b, v)
  const lead: RattaKind | null = paths.inline.includes('strike') ? 'stryk' : paths.inline.includes('meta') ? 'text' : paths.storno.includes('lines') ? 'rader' : null
  const LEAD: Record<string, string> = { stryk: 'Stryk rader i verifikatet', text: 'Ändra text eller datum', rader: 'Skapa ändringsverifikation' }
  const rows = b.bank.filter((r) => r.v === v.id)
  const docs = v.att ? [v.att, ...(v.more ?? [])] : []
  const due = ['card', 'purchase'].includes(v.kind) && !v.revBy && !isStorno(v) && !v.att
  const attach = (p: InboxPick) => {
    if (act.attachUnderlag(v.id, p)) toast('Underlaget är kopplat.')
  }
  return (
    <div className="pa-vfold">
      <FoldLines lines={v.lines.map((l, i) => ({ ...l, dims: b.lineDims(v.id, i) }))} />
      {rows.length > 0 && (
        <div className="pa-vfold-tx">
          <p className="pa-vfold-label">Transaktion</p>
          {rows.map((r) => (
            <p key={r.id}>
              {r.date} · {r.text} · <span className={cx('pa-num', r.amount > 0 && 'pa-pos')}>{r.amount > 0 ? '+' : ''}{num(r.amount)} kr</span>{' '}
              <Link href={`/transactions?vy=alla&rad=${r.id}`} className="pa-qlink">Visa transaktion</Link>
            </p>
          ))}
        </div>
      )}
      <FoldDocs docs={docs} onPick={v.revBy ? undefined : () => setPicker(true)} onFile={v.revBy ? undefined : (name) => attach({ key: `fil-${name}`, name, label: name })} />
      {(due || v.noDoc) && !v.att && <NoDocSwitch v={v} />}
      <div className="pa-vfold-acts">
        <Link href={`/bookkeeping/${v.id}`} className="pa-qlink" onClick={onOpen}>Visa detaljer</Link>
        {lead && <button type="button" className="pa-qlink" onClick={() => onRatta(lead)}>{LEAD[lead]}</button>}
        {paths.storno.includes('reverse') && <button type="button" className="pa-qlink" onClick={() => onRatta('storno')}>Återför (storno)</button>}
        <button type="button" className="pa-qlink" onClick={() => navigate(`/bookkeeping?new=1&kopia=${v.id}`)}>Kopiera</button>
      </div>
      <InboxPicker
        open={picker}
        onClose={() => setPicker(false)}
        taken={[]}
        onPick={(p) => {
          setPicker(false)
          attach(p)
        }}
      />
    </div>
  )
}

/** A draft's row folded out: its lines and underlag, Bokför, Visa detaljer and Kopiera. */
function DraftFold({ d, onBook, onOpen }: { d: VDraft; onBook: () => void; onOpen: () => void }) {
  const [, navigate] = useLocation()
  return (
    <div className="pa-vfold">
      <FoldLines lines={d.lines} />
      <FoldDocs docs={d.att ? [d.att, ...(d.more ?? [])] : []} />
      <div className="pa-vfold-acts">
        <Btn onClick={onBook}>Bokför</Btn>
        <Link href={`/bookkeeping/${d.id}`} className="pa-qlink" onClick={onOpen}>Visa detaljer</Link>
        <button type="button" className="pa-qlink" onClick={() => navigate(`/bookkeeping?new=1&kopia=${d.id}`)}>Kopiera</button>
      </div>
    </div>
  )
}

// Svensk moms on a cost row, as the app's verifikat form has it (#5037): the row's amount counts as
// including moms, and a rate keeps the cost on the row and puts the ingående moms on a row of its own
// on 2641, directly under it. vat marks that row with the rate it was split at.
type VoucherLine = { a: string; d: string; c: string; vat?: number; dims?: DimTags }
// The dimension pickers come with the Dimensioner file (fetched while the demo is idle); until it is
// in, the fields stand drawn with their names, as the app's fallback labels.
const DimFieldsLazy = lazy(() => import('./dimensions').then((m) => ({ default: m.DimFields })))
export function DimFieldsSlot(props: { value: DimTags; onChange: (v: DimTags) => void; small?: boolean }) {
  const { books: b } = useStore()
  const still = (
    <div className={cx('pa-dimfields', props.small && 'is-stacked')}>
      {b.dims
        .filter((d) => d.active)
        .map((d) => (
          <label key={d.no} className="pa-dimfield">
            <span className="pa-dimfield-label">{d.name}</span>
            <input className="pa-input pa-mono" disabled placeholder="Sök värde…" />
          </label>
        ))}
    </div>
  )
  return (
    <Suspense fallback={still}>
      <DimFieldsLazy {...props} />
    </Suspense>
  )
}
/** A row's tags as its badge writes them: the codes in dimension order, "UTV · P001". */
export const tagCodes = (t?: DimTags) =>
  Object.entries(t ?? {})
    .filter(([, c]) => !!c)
    .sort(([x], [y]) => Number(x) - Number(y))
    .map(([, c]) => c)
    .join(' · ')
const VAT_RATES = [0.25, 0.12, 0.06]

/** What Kopiera verifikat carries over (the app's copy_from): a booked verifikat's or a draft's text and
 *  lines with their dimensions, never its number, date or underlag. The label is the source's number. */
type CopyFrom = { label: string; text: string; lines: Line[] }
function copySource(b: Books, id: string | null): CopyFrom | undefined {
  if (!id) return undefined
  const d = b.drafts.find((x) => x.id === id)
  if (d) return { label: '-', text: d.text, lines: d.lines }
  const v = b.voucher(id)
  if (!v) return undefined
  return {
    label: `V${v.no}`,
    text: v.text,
    lines: v.lines.map((l, i) => {
      const tags = b.lineDims(v.id, i)
      return { a: l.a, d: l.d, c: l.c, ...(Object.values(tags).some(Boolean) ? { dims: { ...tags } } : {}) }
    }),
  }
}

/** Bokför momsrapport (the VAT page's Skapa verifikat): the proposal the form opens with, and the period it books. */
export type VatProposal = { label: string; date: string; text: string; lines: Line[]; ref: string }

export function NewVoucher({ open, onClose, next, skv, draft, copy, vat }: { open: boolean; onClose: () => void; next: number; skv?: string | null; draft?: VDraft; copy?: CopyFrom; vat?: VatProposal }) {
  const { books: b, act } = useStore()
  // Skapa verifikat manuellt on a skattekonto row (the app's skv_tx link): the form starts from the
  // row, 1630 on its side with the amount and an empty counter line, and the verifikat is linked to
  // the row once it is saved.
  const [skvRow] = useState(() => {
    if (!skv) return null
    const r = skvRowsOf(b)
    return [...r.upcoming, ...r.booked, ...r.ignored].find((x) => x.id === skv && !x.v) ?? null
  })
  const dimsOn = b.settings['bk-dimensions'] !== false
  // + Dimensioner opens the header defaults; a row follows them while it still has the earlier default.
  const [hdr, setHdr] = useState<DimTags | null>(null)
  const toast = useToast()
  const [, navigate] = useLocation()
  const [date, setDate] = useState(draft?.date ?? vat?.date ?? skvRow?.date ?? TODAY)
  const [text, setText] = useState(draft?.text ?? copy?.text ?? vat?.text ?? skvRow?.text ?? '')
  const [lines, setLines] = useState<VoucherLine[]>(() => {
    // Redigera utkast: the draft's own lines; Kopiera verifikat: the copied one's; the momsrapport's proposal.
    const from = draft ?? copy ?? vat
    if (from) return from.lines.map((l) => ({ a: l.a, d: l.d ? String(l.d) : '', c: l.c ? String(l.c) : '', ...(l.dims ? { dims: l.dims } : {}) }))
    if (!skvRow) return [{ a: '6110', d: '', c: '' }, { a: '1930', d: '', c: '' }]
    const amt = String(Math.abs(skvRow.amount))
    const into = skvRow.amount > 0
    return [
      { a: '1630', d: into ? amt : '', c: into ? '' : amt },
      { a: '', d: into ? '' : amt, c: into ? amt : '' },
    ]
  })
  // Underlag, as the app's form (#5073): files uploaded here and documents picked from the inbox.
  // Booking without any first says what the law asks (the app's "Underlag saknas"), once.
  const [files, setFiles] = useState<{ key: string; name: string; size: number }[]>([])
  const [picks, setPicks] = useState<InboxPick[]>([])
  const [picker, setPicker] = useState(false)
  const [noDoc, setNoDoc] = useState(false)
  const underlag = files.length + picks.length
  const reset = () => {
    setText('')
    setLines([{ a: '6110', d: '', c: '' }, { a: '1930', d: '', c: '' }])
    setFiles([])
    setPicks([])
    setNoDoc(false)
    setHints(false)
    setHdr(null)
  }
  const setHeader = (nextTags: DimTags) => {
    const prev = hdr ?? {}
    const nos = [...new Set([...Object.keys(prev), ...Object.keys(nextTags)].map(Number))]
    setLines((ls) =>
      ls.map((l) => {
        const d: DimTags = { ...(l.dims ?? {}) }
        for (const no of nos)
          if ((d[no] ?? '') === (prev[no] ?? '')) {
            if (nextTags[no]) d[no] = nextTags[no]
            else delete d[no]
          }
        return { ...l, dims: d }
      }),
    )
    setHdr(nextTags)
  }
  const cleanTags = (t?: DimTags) => {
    const out = Object.fromEntries(Object.entries(t ?? {}).filter(([, c]) => !!c)) as DimTags
    return Object.keys(out).length ? out : undefined
  }
  const n = (s: string) => Math.round(Number(s.replace(/\s/g, '').replace(',', '.')) || 0)
  const debit = lines.reduce((s, l) => s + n(l.d), 0)
  const credit = lines.reduce((s, l) => s + n(l.c), 0)
  // Bokföring låst t.o.m.: no verifikat on or before the lock date, as the app's.
  const lockWhy = date.startsWith(String(OPEN_YEAR)) ? lockRefusal(b, date) : null
  const ok = text.trim() && debit > 0 && debit === credit && date.startsWith(String(OPEN_YEAR)) && !lockWhy
  // As the app's form: Bokför stays pressable, and a refused press lists why under the buttons
  // (#5117: complete lines whose sums differ name the difference).
  const [hints, setHints] = useState(false)
  const full = lines.filter((l) => n(l.d) > 0 || n(l.c) > 0)
  const why = [
    !text.trim() && 'Ange en beskrivning',
    !date.startsWith(String(OPEN_YEAR)) && 'Skapa ett räkenskapsår som matchar datumet',
    lockWhy && 'Vald period är låst eller stängd. Välj en öppen period.',
    lines.some((l) => !l.a && (n(l.d) > 0 || n(l.c) > 0)) && 'Alla rader med belopp måste ha ett konto (och tvärtom)',
    full.length < 2 && 'Minst två rader med konto och belopp krävs',
    full.length >= 2 && debit !== credit && `Debet och kredit går inte jämnt ut: differens ${kr(Math.abs(debit - credit))}`,
  ].filter((x): x is string => !!x)
  const accounts = Object.keys(ACCOUNTS)
  // A rate splits the row's amount anew (the moms row under it counts back in); none puts it back together.
  const splitVat = (i: number, rate: number | null) =>
    setLines((ls) => {
      const l = ls[i]
      const side = l.d ? 'd' : l.c ? 'c' : null
      if (!side) return ls
      const j = ls[i + 1]?.vat ? i + 1 : -1
      const gross = n(l[side]) + (j > 0 ? n(ls[j][side]) : 0)
      const out = ls.slice()
      if (rate === null) {
        out[i] = { ...l, [side]: String(gross) }
        if (j > 0) out.splice(j, 1)
        return out
      }
      const net = Math.round(gross / (1 + rate))
      const vatLine: VoucherLine = { a: '2641', d: '', c: '', [side]: String(gross - net), vat: rate }
      out[i] = { ...l, [side]: String(net) }
      if (j > 0) out[j] = vatLine
      else out.splice(i + 1, 0, vatLine)
      return out
    })
  const asLines = () => lines.map((l) => ({ a: l.a, d: n(l.d), c: n(l.c), ...(cleanTags(l.dims) ? { dims: cleanTags(l.dims) } : {}) })) as Line[]
  // Spara som utkast, as the app's form: the same checks as booking, but no underlag step; the
  // draft gets no number. Editing a draft has one button, Spara ändringar.
  const saveDraft = () => {
    if (!ok) return setHints(true)
    setHints(false)
    if (draft) {
      act.updateVDraft(draft.id, { date, text: text.trim(), lines: asLines() })
      toast('Utkast uppdaterat', 'Ändringarna i utkastet har sparats.')
    } else {
      act.saveVDraft({ date, text: text.trim(), lines: asLines(), files: [...files.map((f) => f.name), ...picks.map((p) => p.name)] })
      toast('Utkast sparat', 'Utkastet kan bokföras från bokföringssidan.')
      reset()
    }
    onClose()
  }
  return (
    <Dialog hold="form"
      open={open}
      onClose={onClose}
      title={vat ? 'Bokför momsrapport' : draft ? 'Redigera utkast' : 'Ny verifikation'}
      wide
      foot={
        draft ? (
          <>
            <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
            <Btn kind="primary" onClick={saveDraft}>Spara ändringar</Btn>
            {hints && why.length > 0 && (
              <div className="pa-vhints" role="alert">
                {why.map((w) => (
                  <p key={w}>{w}</p>
                ))}
              </div>
            )}
          </>
        ) : (
        <>
          <span className="pa-xs pa-muted" style={{ marginRight: 'auto', alignSelf: 'center' }}>Skapar verifikat V{next}</span>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          {!vat && <Btn title="Sparar som utkast utan att tilldela verifikationsnummer" onClick={saveDraft}>Spara som utkast</Btn>}
          <Btn
            kind="primary"
            onClick={() => {
              if (!ok) return setHints(true)
              setHints(false)
              // Dimensionsregler: an account whose rule Krävs a dimension refuses a row without it, as the app's.
              if (dimsOn) {
                const missing = lines.flatMap((l) =>
                  b.dimRules
                    .filter((r) => r.on && r.type === 'required' && r.acc === l.a && (n(l.d) > 0 || n(l.c) > 0) && !l.dims?.[r.dim])
                    .map((r) => `Konto ${l.a} kräver ${b.dims.find((d) => d.no === r.dim)?.name ?? `dimension ${r.dim}`}: välj ett värde innan bokföring.`),
                )
                if (missing.length) return toast('Kunde inte skapa verifikation', [...new Set(missing)].join(' '), { bad: true })
              }
              // A momsredovisning needs no underlag of its own: the momsrapport is its basis.
              if (underlag === 0 && !noDoc && !vat) return setNoDoc(true)
              const v = act.manualVoucher({ date, text: text.trim(), lines: lines.map((l) => ({ a: l.a, d: n(l.d), c: n(l.c), ...(cleanTags(l.dims) ? { dims: cleanTags(l.dims) } : {}) })) as Line[], files: files.map((f) => f.name), picks, ...(vat ? { kind: 'vat' as const, ref: vat.ref } : {}) })
              if (vat) {
                toast(`Verifikat V${next} är bokfört`, `Momsen för ${vat.label} är bokförd.`)
                reset()
                return onClose()
              }
              if (v && skvRow) {
                act.linkSkv(skvRow.id, v)
                toast('Verifikat kopplat till skattekontot', `Verifikatet kopplades till händelsen ${skvRow.text}.`)
              } else toast(`Verifikat V${next} är bokfört`, underlag > 0 ? `${underlag} underlag är ${underlag === 1 ? 'kopplat' : 'kopplade'} till verifikatet.` : undefined)
              reset()
              onClose()
              if (v) navigate(`/bookkeeping/${v}`)
            }}
          >
            {underlag === 0 && noDoc ? 'Bokför utan underlag' : 'Bokför'}
          </Btn>
          {hints && why.length > 0 && (
            <div className="pa-vhints" role="alert">
              {why.map((w) => (
                <p key={w}>{w}</p>
              ))}
            </div>
          )}
        </>
        )
      }
    >
      <div className="pa-form is-wide" style={{ gap: 14 }}>
        {vat && <p className="pa-muted">Förslaget bygger på momsrapporten för {vat.label}. Justera datum, konton eller belopp vid behov och bokför sedan verifikatet.</p>}
        {copy && (
          <div className="pa-skvlink">
            <Icon name="square2Stack" />
            <div>
              <p className="pa-strong">Kopia av verifikat {copy.label}</p>
              <p className="pa-muted">Ett nytt, fristående verifikat skapas med egen verifikationsserie och nummer. Detta är inte en rättelse eller storno av originalet: använd "Skapa ändringsverifikation" om du vill korrigera källverifikatet.</p>
            </div>
          </div>
        )}
        {skvRow && (
          <div className="pa-skvlink">
            <Icon name="link" />
            <div>
              <p className="pa-strong">Kopplas till skattekontohändelse: {skvRow.date} • {skvRow.text} • {kr(skvRow.amount)}</p>
              <p className="pa-muted">När verifikatet sparas kopplas det automatiskt till händelsen på skattekontot.</p>
            </div>
          </div>
        )}
        <div className="pa-row2">
          <Field label="Datum" error={!date.startsWith(String(OPEN_YEAR)) ? `Räkenskapsåret ${OPEN_YEAR} är det enda öppna.` : lockWhy ? `Bokföringen är låst t.o.m. ${lockedThrough(b)}.` : undefined}>
            <input className="pa-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Beskrivning">
            <input className="pa-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Verifikationstext..." />
          </Field>
        </div>
        {dimsOn &&
          (hdr === null ? (
            <button type="button" className="pa-adddims" onClick={() => setHdr({})}>
              <Icon name="plus" />
              Dimensioner
            </button>
          ) : (
            <div className="pa-hdrdims">
              <DimFieldsSlot value={hdr} onChange={setHeader} />
            </div>
          ))}
        <div style={{ overflowX: 'auto' }}>
          <table className="pa-lines is-vouch">
            <thead>
              <tr>
                <th>Konto</th>
                <th style={{ width: 110 }}>Debet</th>
                <th style={{ width: 110 }}>Kredit</th>
                <th style={{ width: 84 }} />
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td className="is-acc">
                    <select className="pa-select" value={l.a} aria-label="Konto" onChange={(e) => setLines((ls) => ls.map((x, k) => (k === i ? { ...x, a: e.target.value } : x)))}>
                      {l.a === '' && (
                        <option value="" disabled>
                          Välj konto
                        </option>
                      )}
                      {accounts.map((a) => (
                        <option key={a} value={a}>
                          {accLabel(a)}
                        </option>
                      ))}
                    </select>
                    {tagCodes(l.dims) && <span className="pa-badge is-outline pa-mono pa-linedims">{tagCodes(l.dims)}</span>}
                  </td>
                  <td className="is-d">
                    <span className="pa-cell-label" aria-hidden="true">Debet</span>
                    <input className="pa-input is-num" inputMode="numeric" value={l.d} aria-label="Debet" onChange={(e) => setLines((ls) => ls.map((x, k) => (k === i ? { ...x, d: e.target.value, c: e.target.value ? '' : x.c } : x)))} />
                  </td>
                  <td className="is-c">
                    <span className="pa-cell-label" aria-hidden="true">Kredit</span>
                    <input className="pa-input is-num" inputMode="numeric" value={l.c} aria-label="Kredit" onChange={(e) => setLines((ls) => ls.map((x, k) => (k === i ? { ...x, c: e.target.value, d: e.target.value ? '' : x.d } : x)))} />
                  </td>
                  <td className="is-del">
                    <span className="pa-row-acts">
                      {COST_ACCOUNTS.includes(l.a) && !l.vat && <VatMenu rate={lines[i + 1]?.vat ?? null} hasAmount={n(l.d) > 0 || n(l.c) > 0} onPick={(r) => splitVat(i, r)} icon={dimsOn} />}
                      {dimsOn && (
                        <Menu
                          className={cx('pa-btn is-ghost is-icon pa-rowdims', tagCodes(l.dims) && 'is-set')}
                          label="Dimensioner för raden"
                          trigger={<Icon name="hashtag" />}
                          align="end"
                          width={256}
                          render={() => (
                            <div className="pa-rowdims-pop">
                              <DimFieldsSlot small value={l.dims ?? {}} onChange={(t) => setLines((ls) => ls.map((x, k) => (k === i ? { ...x, dims: t } : x)))} />
                            </div>
                          )}
                        />
                      )}
                      {lines.length > 2 && <Btn kind="ghost" size="icon" icon="trash" title="Ta bort raden" onClick={() => setLines((ls) => ls.filter((_, k) => k !== i))} />}
                    </span>
                  </td>
                </tr>
              ))}
              <tr className="is-sum">
                <td className="pa-strong">Summa</td>
                <td className="pa-num pa-strong" style={{ textAlign: 'right', paddingRight: 16 }}>
                  <span className="pa-cell-pre">Debet </span>
                  {num(debit)}
                </td>
                <td className="pa-num pa-strong" style={{ textAlign: 'right', paddingRight: 16 }}>
                  <span className="pa-cell-pre">Kredit </span>
                  {num(credit)}
                </td>
                <td className="is-del" />
              </tr>
            </tbody>
          </table>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <Btn kind="ghost" icon="plus" onClick={() => setLines((ls) => [...ls, { a: '6110', d: '', c: '', ...(hdr ? { dims: { ...hdr } } : {}) }])}>
            Lägg till rad
          </Btn>
          {debit !== credit && <span className="pa-xs pa-attn">Differens: {num(debit - credit)}</span>}
        </div>
        {!draft && <div className="pa-underlag">
          <div className="pa-underlag-head">
            <span className="pa-label">Underlag</span>
            <Btn kind="ghost" icon="inbox" onClick={() => setPicker(true)}>Välj från Inkorgen</Btn>
          </div>
          <DropZone
            small
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.heic,.webp,.doc,.docx,.xls,.xlsx,.csv"
            title="Dra och släpp filer här"
            sub="PDF, bild, Office-dokument eller CSV (max 10 MB)"
            phone={['Tryck för att välja fil', 'PDF, bild, Office-dokument eller CSV (max 10 MB)']}
            onFiles={(fs) => setFiles((had) => [...had, ...fs.map((f, i) => ({ key: `${Date.now()}-${i}-${f.name}`, name: f.name, size: f.size }))])}
          />
          {files.map((f) => (
            <div key={f.key} className="pa-file-row">
              <Icon name="documentText" className="pa-i pa-muted" />
              <span className="pa-file-name" title={f.name}>{f.name}</span>
              <span className="pa-xs pa-muted pa-num">{f.size < 1024 * 1024 ? `${Math.max(1, Math.round(f.size / 1024))} KB` : `${(f.size / 1024 / 1024).toFixed(1).replace('.', ',')} MB`}</span>
              <span className="pa-xs pa-muted">Uppladdad</span>
              <Btn kind="ghost" size="icon" icon="xMark" title="Ta bort fil" onClick={() => setFiles((had) => had.filter((x) => x.key !== f.key))} />
            </div>
          ))}
          {picks.map((p) => (
            <div key={p.key} className="pa-file-row">
              <Icon name="documentText" className="pa-i pa-muted" />
              <span className="pa-file-name" title={p.name}>{p.label}</span>
              <Btn kind="ghost" size="icon" icon="xMark" title="Ta bort underlag" onClick={() => setPicks((had) => had.filter((x) => x.key !== p.key))} />
            </div>
          ))}
        </div>}
        {underlag === 0 && noDoc && (
          <div className="pa-note is-warn" role="status">
            <Icon name="exclamationTriangle" />
            <span>
              <span className="pa-strong" style={{ display: 'block' }}>Underlag saknas</span>
              Inget underlag bifogat. Enligt bokföringslagen (BFL 5 kap. 6-7 §§) ska varje bokföringspost ha en verifikation som underlag. Du kan bifoga underlag nu eller fortsätta utan.
            </span>
          </div>
        )}
      </div>
      <InboxPicker open={picker} onClose={() => setPicker(false)} taken={picks.map((p) => p.key)} onPick={(p) => setPicks((had) => [...had, p])} />
    </Dialog>
  )
}

/** Välj underlag från inkorgen: what waits in the inbox, as the app's picker lists it (who sent it,
 *  the date, the file and where it came from, the amount). A click takes it as the verifikat's underlag. */
function InboxPicker({ open, onClose, taken, onPick }: { open: boolean; onClose: () => void; taken: string[]; onPick: (p: InboxPick) => void }) {
  const { books: b } = useStore()
  const [search, setSearch] = useState('')
  const items = [
    ...b.uploads
      .filter((u) => u.state === 'proposal')
      .map((u) => ({ key: `u:${u.id}`, title: u.party && u.party !== 'Kvitto' ? u.party : u.name, file: u.name, date: u.at.slice(0, 10), source: 'Uppladdning', amount: u.gross, pick: { key: `u:${u.id}`, name: u.name, label: u.party && u.party !== 'Kvitto' ? u.party : u.name, upload: u.id } })),
    ...b.inbox
      .filter((d) => d.state === 'proposal' && !(d.prop && b.ov.props[d.prop]))
      .map((d) => ({ key: `d:${d.id}`, title: d.party ?? d.name, file: d.name, date: d.at.slice(0, 10), source: d.source === 'E-post' ? 'E-post' : 'Uppladdning', amount: d.amount, pick: { key: `d:${d.id}`, name: d.name, label: d.party ?? d.name, prop: d.prop } })),
  ].filter((it) => !taken.includes(it.key))
  const q = search.trim().toLowerCase()
  const shown = q ? items.filter((it) => `${it.title} ${it.file}`.toLowerCase().includes(q)) : items
  const close = () => {
    setSearch('')
    onClose()
  }
  return (
    <Dialog open={open} onClose={close} title="Välj underlag från inkorgen" wide>
      <div className="pa-stack-sm">
        <Search value={search} onChange={setSearch} placeholder="Sök leverantör eller filnamn…" />
        {shown.length > 0 && <p className="pa-xs pa-muted pa-num" style={{ textAlign: 'right' }}>{shown.length} st</p>}
        {shown.length === 0 ? (
          q ? (
            <p className="pa-muted">
              Inga underlag matchar "{search.trim()}".{' '}
              <button type="button" className="pa-link" onClick={() => setSearch('')}>Rensa sökningen</button>
            </p>
          ) : (
            <Empty icon="inbox" title="Inga oanvända underlag i inkorgen." />
          )
        ) : (
          <div className="pa-list">
            {shown.map((it) => (
              <button
                key={it.key}
                type="button"
                className="pa-li is-link pa-pick-row"
                onClick={() => {
                  onPick(it.pick)
                  close()
                }}
              >
                <span className="pa-li-icon"><Icon name="documentText" /></span>
                <span className="pa-li-main">
                  <span className="pa-li-title">{it.title}</span>
                  <span className="pa-li-sub">
                    {dateText(it.date)} · {it.file} · {it.source}
                  </span>
                </span>
                <span className="pa-li-amt">{it.amount !== undefined ? kr(it.amount) : ''}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Dialog>
  )
}

/** The row's Moms menu, with the app's words: no code, or svensk moms at 25, 12 or 6 %. */
function VatMenu({ rate, hasAmount, onPick, icon }: { rate: number | null; hasAmount: boolean; onPick: (rate: number | null) => void; icon?: boolean }) {
  const pct = (r: number) => `${Math.round(r * 100)} %`
  const help = rate
    ? 'Momsen ligger på en egen rad (2641) och följer inte med när du ändrar beloppet. Väljer du en annan sats delas samma belopp på nytt.'
    : hasAmount
      ? 'Radens belopp räknas inklusive moms och delas i kostnad och ingående moms på en egen rad (2641).'
      : 'Skriv radens belopp först, inklusive moms.'
  return (
    <Menu
      className={cx('pa-btn is-ghost pa-vat', icon && 'is-icon', rate !== null && 'is-set')}
      // The visible word first in the name, so a voice user can say what they see.
      label={rate ? `Moms: ingående moms ${pct(rate)}` : 'Moms för raden'}
      // With dimensions on, the row's actions are [%] [#] [bin], as the app's LineVatCodeMenu.
      trigger={icon ? <span className="pa-pct" aria-hidden>%</span> : 'Moms'}
      align="end"
      width={288}
      render={(close) => (
        <>
          <button type="button" role="menuitemradio" aria-checked={!rate} className={cx('pa-mi', !rate && 'is-on')} onClick={() => { onPick(null); close() }}>
            <span style={{ flex: 1 }}>Ingen momskod</span>
            {!rate && <Icon name="check" />}
          </button>
          <div className="pa-msep" />
          <p className="pa-mlabel">Svensk moms</p>
          {VAT_RATES.map((r) => (
            <button key={r} type="button" role="menuitemradio" aria-checked={rate === r} disabled={!hasAmount} className={cx('pa-mi', rate === r && 'is-on')} onClick={() => { onPick(r); close() }}>
              <span style={{ flex: 1 }}>{pct(r)}</span>
              {rate === r && <Icon name="check" />}
            </button>
          ))}
          <p className="pa-mhelp">{help}</p>
        </>
      )}
    />
  )
}

/** Ändringshistorik, as the app's CorrectionChain: the original, its storno and its rättelse, oldest
 *  first, each with its sum; this one marked Aktuell. */
function ChainHistory({ v }: { v: Voucher }) {
  const { books: b } = useStore()
  const chain = chainOf(b, v)
  if (chain.length === 0) return null
  // Booked order: the generated books first, then what was booked here, in turn.
  const made = (x: Voucher) => b.ov.vouchers.findIndex((y) => y.id === x.id)
  const rows = chain.slice().sort((x, y) => made(x) - made(y) || x.date.localeCompare(y.date))
  return (
    <Section
      title="Ändringshistorik"
      action={<Help>Bokförda verifikationer kan inte ändras direkt. Istället skapas en stornoverifikation som nollställer den ursprungliga, och en ny rättelsepost med de korrekta uppgifterna.</Help>}
    >
      <ul className="pa-chain">
        {rows.map((x) => (
          <li key={x.id}>
            <span className="pa-chain-role">{isStorno(x) ? 'Storno' : x.src === 'correction' ? 'Rättelse' : 'Original'}</span>
            <span className="pa-chain-main">
              <span className="pa-chain-top">
                {x.id === v.id ? <span className="pa-mono">V{x.no}</span> : <Link href={`/bookkeeping/${x.id}`} className="pa-link pa-mono">V{x.no}</Link>}
                <span className="pa-muted">{x.date}</span>
                {x.id === v.id && <Badge tone="outline">Aktuell</Badge>}
              </span>
              <span className="pa-chain-text">{x.text}</span>
            </span>
            <span className="pa-num">{kr(voucherTotal(x))}</span>
          </li>
        ))}
      </ul>
    </Section>
  )
}

/** Rättelsehistorik, as the app's: each rättelse inside the verifikat, newest first, with what it was before. */
function RattelseHistory({ log }: { log: Rattelse[] }) {
  if (log.length === 0) return null
  const line = (l: Line) => `${l.a} ${num(l.d > 0 ? l.d : l.c)} ${l.d > 0 ? 'D' : 'K'}`
  return (
    <Section title="Rättelsehistorik">
      <ul className="pa-rlog">
        {log
          .slice()
          .reverse()
          .map((r) => (
            <li key={r.id}>
              <p className="pa-rlog-head">
                <span>{r.kind === 'metadata' ? 'Text/datum rättat' : 'Rader strukna och ersatta'}</span>
                <span className="pa-xs pa-muted">{r.at.slice(0, 10)}</span>
              </p>
              <p className="pa-xs pa-muted">av {r.by}</p>
              {r.kind === 'metadata' && r.from && r.to ? (
                <>
                  {r.from.text !== r.to.text && (
                    <p>
                      <s className="pa-muted">{r.from.text}</s> → {r.to.text}
                    </p>
                  )}
                  {r.from.date !== r.to.date && (
                    <p>
                      <s className="pa-muted">{r.from.date}</s> → {r.to.date}
                    </p>
                  )}
                </>
              ) : (
                <>
                  {(r.struck ?? []).map((x, k) => (
                    <p key={`s${k}`}>
                      <s className="pa-muted">{line(x.line)}</s>
                    </p>
                  ))}
                  {(r.added ?? []).map((l, k) => (
                    <p key={`a${k}`}>{line(l)}</p>
                  ))}
                </>
              )}
            </li>
          ))}
      </ul>
    </Section>
  )
}

/** Ändringshistorik för dimensioner: each re-tag of the verifikat's lines, codes before and after and why. */
function RetagHistory({ v }: { v: Voucher }) {
  const { books: b } = useStore()
  const list = b.retags.filter((r) => r.vid === v.id)
  if (list.length === 0) return null
  const codes = (t: DimTags) => {
    const ds = b.dims.filter((d) => d.active || t[d.no])
    return ds.map((d) => `${d.name}: ${t[d.no] || '-'}`).join(', ')
  }
  return (
    <Section title="Ändringshistorik för dimensioner">
      <div className="pa-retag-hist">
        {list
          .slice()
          .reverse()
          .map((r, k) => (
            <div key={k} className="pa-retag-item">
              <div className="pa-retag-top">
                <span className="pa-xs pa-muted">{r.at.slice(0, 10)}</span>
                <span className="pa-xs pa-mono">{v.lines[r.i]?.a}</span>
              </div>
              <p className="pa-xs" style={{ margin: 0 }}>
                <s className="pa-muted">{codes(r.before)}</s> → {codes(r.after)}
              </p>
              <p className="pa-xs pa-muted" style={{ margin: 0 }}>{r.reason}</p>
            </div>
          ))}
      </div>
    </Section>
  )
}

/** The årsredovisning of a year (its page is in the report file, fetched when opened). */
export const arsredovisningHref = (y: number) => `/bookkeeping/year-end/arsredovisning?ar=${y}`

// Ändra dimensioner comes with the Dimensioner file, Redigera konto with a file of its own.
const RetagDialog = lazy(() => import('./dimensions').then((m) => ({ default: m.RetagDialog })))
const EditAccountDialog = lazy(() => import('./account').then((m) => ({ default: m.EditAccountDialog })))

// Rättelser are a file of their own (views/rattelse.tsx): fetched when a verifikat or Verifikat is
// drawn, so the dialogs are in before a way is picked; a reload with one open waits for it (Portal.tsx).
let RattelseFile: typeof import('./rattelse') | undefined
export const loadRattelse = () => import('./rattelse').then((m) => (RattelseFile = m))
const RattaLazy = lazy(() => loadRattelse().then((m) => ({ default: m.RattaDialog })))
const RATTA: readonly RattaKind[] = ['stryk', 'text', 'rader', 'datum', 'storno', 'radera']
export const rattaOf = (x: string | null) => (RATTA.includes(x as RattaKind) ? (x as RattaKind) : null)
export function RattaSlot(props: { v: Voucher; kind: RattaKind; onClose: () => void }) {
  const Ready = RattelseFile?.RattaDialog
  if (Ready) return <Ready {...props} />
  return (
    <Suspense fallback={null}>
      <RattaLazy {...props} />
    </Suspense>
  )
}

const CLOSED_NOTE =
  'Året är stängt med bokslut, så inget kan ändras i det. Rätta rader bokför stornot och det rättade verifikatet i första öppna period, med hänvisning till det här verifikatet, som står kvar oförändrat. Är årsredovisningen inte undertecknad, fastställd eller inskickad kan företagets ägare i stället öppna året igen under Inställningar → Bokföring → Räkenskapsår.'

/** The ways to correct a booked verifikat, as the app's "..." menu lists them under Rätta. */
export function rattaItems(b: Books, v: Voucher, open: (k: RattaKind) => void): MenuItem[] {
  const paths = pathsOf(b, v)
  const canCorrect = !v.revBy && !isStorno(v) && !b.vouchers.some((x) => reversesOf(x) === v.id)
  if (!canCorrect || (paths.inline.length + paths.storno.length === 0 && paths.period !== 'closed')) return []
  const filed = paths.period === 'open' ? filedVatAt(b, v.date) : null
  const items: MenuItem[] = ['sep', { heading: 'Rätta' }]
  if (paths.period === 'closed') items.push({ note: CLOSED_NOTE })
  if (filed) items.push({ note: `Momsdeklarationen för ${filed.period} är redan inlämnad (${filed.on}). Ändrar rättelsen underlaget för den kan deklarationen behöva rättas.` })
  if (paths.inline.includes('strike')) items.push({ label: 'Stryk rader i verifikatet', icon: 'scissors', onSelect: () => open('stryk') })
  if (paths.inline.includes('meta')) items.push({ label: 'Ändra text eller datum', icon: 'pencilSquare', onSelect: () => open('text') })
  if (paths.inline.length > 0 && paths.storno.length > 0) items.push('sep')
  if (paths.storno.includes('lines')) items.push({ label: 'Rätta rader (ändringsverifikat)', icon: 'pencil', onSelect: () => open('rader') })
  if (paths.storno.includes('date')) items.push({ label: 'Rätta datum', icon: 'calendarDays', onSelect: () => open('datum') })
  if (paths.storno.includes('reverse')) items.push({ label: 'Återför (storno)', icon: 'arrowUturnLeft', onSelect: () => open('storno') })
  return items
}

/** A booked verifikat's chips, as the app's: Omförd, Storno, Rättelse, and Rättad once corrected inside it. */
export function VoucherChips({ v, log }: { v: Voucher; log: Rattelse[] }) {
  return (
    <>
      {v.revBy && <Badge tone="warn">Omförd</Badge>}
      {isStorno(v) && <Badge tone="bad">Storno</Badge>}
      {v.src === 'correction' && <Badge>Rättelse</Badge>}
      {log.length > 0 && (
        <span title="Rättelsehistorik" style={{ display: 'inline-flex' }}>
          <Badge tone="outline">Rättad</Badge>
        </span>
      )}
    </>
  )
}

export function VoucherPage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [q, setQ] = useQuery()
  // Stryk rader stays beside "..." while it fits; on a phone it is the menu's first item.
  const [probe, pageW] = usePageWidth()
  const [picker, setPicker] = useState(false)
  useEffect(() => {
    void loadRattelse()
  }, [])
  const v = b.voucher(id)
  const draft = v ? undefined : b.drafts.find((d) => d.id === id)
  if (draft) return <DraftPage d={draft} />
  if (!v)
    return (
      <Page title="Verifikatet finns inte" parent={{ label: 'Verifikat', href: '/bookkeeping' }}>
        <Empty icon="bookOpen" title="Verifikatet finns inte" text="Det kan höra till ett annat företag.">
          <Btn href="/bookkeeping">Till verifikaten</Btn>
        </Empty>
      </Page>
    )
  const inv = b.invoices.find((i) => i.id === v.ref)
  const si = b.sinvoices.find((s) => s.id === v.ref)
  const belongs = inv ? (
    <Link href={`/invoices/${inv.id}`} className="pa-link">Faktura {inv.no}, {b.custName(inv.cust)}</Link>
  ) : si ? (
    <Link href={`/supplier-invoices/${si.id}`} className="pa-link">{b.supName(si.sup)}, faktura {si.ref}</Link>
  ) : v.ref?.startsWith('run-') ? (
    <Link href={`/salary/${v.ref}`} className="pa-link">Lönekörning</Link>
  ) : (
    '-'
  )
  const total = voucherTotal(v)
  const locked = v.y < OPEN_YEAR
  const dimsOn = b.settings['bk-dimensions'] !== false
  const retagAt = q.get('dimrad')
  const ratta = rattaOf(q.get('ratta'))
  const open = (k: RattaKind) => setQ('ratta', k)
  const log = b.ov.rattelser.filter((r) => r.vid === v.id)
  const rattaMenu = rattaItems(b, v, open)
  const strike = rattaMenu.some((it) => typeof it === 'object' && 'label' in it && it.label === 'Stryk rader i verifikatet')
  const strikeFits = strike && fitting([{ label: 'Stryk rader i verifikatet', icon: 'scissors' }], barRoom(pageW, null, 200)) > 0
  const chips = <VoucherChips v={v} log={log} />
  // The lines as shown: the live ones and those struck by Stryk rader, each where it stood (the app
  // orders by sort_order, a struck line first on a tie).
  const keys = v.keys ?? v.lines.map((_, i) => i)
  type Shown = { line: Line; key: number; i?: number; struck?: { at: string; by: string } }
  const live: Shown[] = v.lines.map((line, i) => ({ line, key: keys[i] ?? i, i }))
  const gone: Shown[] = log.flatMap((r) => (r.struck ?? []).map((x) => ({ line: x.line, key: x.key, struck: { at: r.at.slice(0, 10), by: r.by } })))
  const shown = [...live, ...gone].sort((x, y) => x.key - y.key || (y.struck ? 1 : 0) - (x.struck ? 1 : 0))
  return (
    <Page
      title={`Verifikat V${v.no}`}
      parent={{ label: 'Verifikat', href: listBack('bookkeeping', v.id, '/bookkeeping') }}
      pager={<DetailPager list="bookkeeping" base="/bookkeeping" id={v.id} keyboard={!ratta && retagAt === null} />}
      help={
        <>
          <p>I en öppen, olåst period rättar du ett bokfört verifikat direkt i verifikatet: stryk rader eller ändra text och datum. Originalet förblir synligt överstruket och varje rättelse loggas med vem och när.</p>
          <p>När perioden är låst eller året stängt med bokslut, eller datumet ligger på eller före låsdatumet, är storno den enda vägen: Rätta rader bokför stornot och det rättade verifikatet i första öppna period, med hänvisning till originalet, som står kvar oförändrat. Ändrar rättelsen momsen för en redan deklarerad period kan den inlämnade deklarationen behöva rättas. Är årsredovisningen för ett stängt år inte undertecknad, fastställd eller inskickad kan företagets ägare i stället öppna året igen under Inställningar → Bokföring → Räkenskapsår.</p>
        </>
      }
      meta={
        <span className="pa-draftname">
          {chips}
          <span>
            {v.date} · {v.text}
          </span>
        </span>
      }
      actions={
        // As the app's bar: Stryk rader where the period is open, everything else in "...": the PDF
        // and Kopiera verifikat first, then Rätta, and Radera verifikat for the last in the series.
        <>
          {strikeFits && (
            <Btn size="tb" icon="scissors" onClick={() => open('stryk')}>
              Stryk rader i verifikatet
            </Btn>
          )}
          <Menu
            label="Fler alternativ"
            className="pa-btn is-ghost is-icon is-tb"
            align="end"
            width={272}
            trigger={<Icon name="ellipsisHorizontal" />}
            items={[
              ...(strike && !strikeFits ? [{ label: 'Stryk rader i verifikatet', icon: 'scissors' as const, onSelect: () => open('stryk') }] : []),
              { label: 'Ladda ner PDF', icon: 'arrowDownTray', onSelect: () => printVoucher(v, b.name, b.demo) },
              { label: 'Kopiera verifikat', icon: 'square2Stack', onSelect: () => navigate(`/bookkeeping?new=1&kopia=${v.id}`) },
              ...rattaMenu,
              ...(canDeleteVoucher(b, v) ? (['sep', { label: 'Radera verifikat', icon: 'trash', danger: true, onSelect: () => open('radera') }] as MenuItem[]) : []),
            ]}
          />
        </>
      }
    >
      <div ref={probe} className="pa-so-probe" aria-hidden />
      <div className="pa-two">
        <div className="pa-stack">
          <Section title="Kontorader" action={<span className="pa-xs pa-muted">{v.lines.length === 1 ? '1 rad' : `${v.lines.length} rader`}</span>}>
            <div className="pa-tablewrap">
              <table className="pa-table">
                <thead>
                  <tr>
                    <th>Konto</th>
                    <th className="is-r">Debet</th>
                    <th className="is-r">Kredit</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r, k) => {
                    const l = r.line
                    if (r.struck)
                      // A line struck by a rättelse stays where it stood, greyed and struck through (BFL 5 kap. 5 §).
                      return (
                        <tr key={`s${k}`} className="is-struckline">
                          <td>
                            <s>
                              <span className="pa-strong" style={{ fontWeight: 500 }}>{l.a}</span> {ACCOUNTS[l.a] ?? ''}
                            </s>
                            <span className="pa-struckby">Struken {r.struck.at} av {r.struck.by}</span>
                          </td>
                          <td className="is-r"><s>{l.d ? num(l.d) : ''}</s></td>
                          <td className="is-r"><s>{l.c ? num(l.c) : ''}</s></td>
                        </tr>
                      )
                    const i = r.i as number
                    const tags = dimTagText(b, b.lineDims(v.id, i))
                    return (
                    <tr key={k}>
                      <td>
                        <Link href={`/reports/huvudbok?konto=${l.a}`} className="pa-strong" style={{ fontWeight: 500 }}>{l.a}</Link> <span className="pa-muted">{ACCOUNTS[l.a] ?? ''}</span>
                        {dimsOn && !v.revBy && (
                          <button type="button" className="pa-dimpen" aria-label="Ändra dimensioner" title="Ändra dimensioner (påverkar endast internredovisningen)" onClick={() => setQ('dimrad', String(i))}>
                            <Icon name="pencil" />
                          </button>
                        )}
                        {tags && <span className="pa-dimtags">{tags}</span>}
                      </td>
                      <td className="is-r">{l.d ? num(l.d) : ''}</td>
                      <td className="is-r">{l.c ? num(l.c) : ''}</td>
                    </tr>
                    )
                  })}
                  <tr className="is-sum">
                    <td>Summa</td>
                    <td className="is-r">{num(total)}</td>
                    <td className="is-r">{num(total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>
          <Section title="Underlag" action={<span className="pa-xs pa-muted">{v.att ? `${1 + (v.more?.length ?? 0)} dokument` : 'Inga underlag bifogade'}</span>}>
            {v.att ? (
              [v.att, ...(v.more ?? [])].map((name, i) => (
                <div key={i} className="pa-li" style={{ margin: 0, borderTop: i === 0 ? '0.5px solid var(--pa-line)' : undefined }}>
                  <span className="pa-li-icon"><Icon name="document" /></span>
                  <span className="pa-li-main pa-li-title">{name}</span>
                  <span className="pa-xs pa-muted">Sparas i sju år</span>
                </div>
              ))
            ) : v.noDoc ? (
              // Marked from Verifikat's bulk bar: the reason, and the way back, per verifikat.
              <p className="pa-muted">
                Inget underlag krävs: {v.noDoc}.{' '}
                <button type="button" className="pa-qlink" onClick={() => act.markNoDoc([v.id], null)}>Ångra</button>
              </p>
            ) : ['card', 'purchase'].includes(v.kind) && !v.revBy && !isStorno(v) ? (
              // Due and missing: the app's attention line, as its list says Underlag saknas.
              <AttnLine>Underlag saknas</AttnLine>
            ) : (
              <p className="pa-muted">Det här verifikatet behöver inget underlag, eller så har det inte kommit än.</p>
            )}
            {/* As the app's JournalEntryAttachments: underlag can be added afterwards, from the inbox or a file. */}
            {!v.revBy && (
              <div className="pa-docadd">
                <Btn icon="inbox" onClick={() => setPicker(true)}>Välj befintligt underlag</Btn>
                <label className="pa-btn is-outline" style={{ cursor: 'pointer' }}>
                  <Icon name="plus" /> Lägg till underlag
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.heic,.webp"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f && act.attachUnderlag(v.id, { key: `fil-${f.name}`, name: f.name, label: f.name })) toast('Underlaget är kopplat.')
                      e.target.value = ''
                    }}
                  />
                </label>
              </div>
            )}
            {['card', 'purchase'].includes(v.kind) && !v.att && !v.noDoc && !v.revBy && !isStorno(v) && <NoDocSwitch v={v} />}
            <InboxPicker
              open={picker}
              onClose={() => setPicker(false)}
              taken={[]}
              onPick={(p) => {
                setPicker(false)
                if (act.attachUnderlag(v.id, p)) toast('Underlaget är kopplat.')
              }}
            />
          </Section>
        </div>
        <div className="pa-stack">
        <Section title="Verifikationsdetaljer">
          <KV
            left
            rows={[
              ['Verifikationsnummer', `V${v.no}`],
              ['Datum', v.date],
              ['Typ', v.src === 'storno' || isStorno(v) ? 'Storno' : v.src === 'correction' ? 'Rättelse' : KIND[v.kind] ?? 'Manuell'],
              ['Hör till', belongs],
              ['Bokförd', v.date <= TODAY ? v.date : TODAY],
              ['Bokförd av', v.by === 'Bankregel' ? 'Regel för bankrader' : v.by],
              ['Räkenskapsår', `${v.y}${locked ? ' (låst)' : ''}`],
            ]}
          />
        </Section>
        <ChainHistory v={v} />
        <RattelseHistory log={log} />
        <RetagHistory v={v} />
        </div>
      </div>
      {ratta && <RattaSlot v={v} kind={ratta} onClose={() => setQ('ratta', null)} />}
      {retagAt !== null && v.lines[Number(retagAt)] && (
        <Suspense fallback={null}>
          <RetagDialog v={v} i={Number(retagAt)} onClose={() => setQ('dimrad', null)} />
        </Suspense>
      )}
    </Page>
  )
}

/** A draft's sum: its debits. */
const draftTotal = (d: VDraft) => d.lines.reduce((s, l) => s + l.d, 0)

/** Bokför verifikat, as the app's confirm for a draft: the number it gets, then booked for good. */
function BookDraftDialog({ d, onClose, onBooked }: { d: VDraft; onClose: () => void; onBooked: (vid: string) => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const y = Number(d.date.slice(0, 4))
  const no = Math.max(0, ...b.vouchers.filter((v) => v.y === y).map((v) => v.no)) + 1
  const book = () => {
    const why = lockRefusal(b, d.date) ?? (y !== OPEN_YEAR ? `Räkenskapsåret ${y} är stängt.` : null)
    if (why) return toast('Kunde inte bokföra', why, { bad: true })
    const vid = act.bookVDraft(d.id)
    if (!vid) return toast('Kunde inte bokföra', 'Kunde inte bokföra verifikat', { bad: true })
    toast('Verifikat bokfört', `Verifikat V${no} har bokförts.`)
    onBooked(vid)
  }
  return (
    <Dialog
      open
      onClose={onClose}
      narrow
      title="Bokför verifikat"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" onClick={book}>Bokför</Btn>
        </>
      }
    >
      <p>Bokförs som verifikat V{no}: {d.text}, {kr(draftTotal(d))}. Verifikatet kan inte ändras i efterhand, bara rättas eller stornas.</p>
    </Dialog>
  )
}

/**
 * A draft's own page, as the app's /bookkeeping/{id} for a draft: Utkast till verifikat, Redigera and
 * Bokför, and under "..." Kopiera verifikat and Radera utkast; no number until it is booked.
 */
function DraftPage({ d }: { d: VDraft }) {
  const { act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [editing, setEditing] = useState(false)
  const [booking, setBooking] = useState(false)
  const [deleting, setDeleting] = useState(false)
  // Redigera stays beside the title and Bokför while it fits; on a phone it folds into "...".
  const [probe, pageW] = usePageWidth()
  const editFits = fitting([{ label: 'Redigera', icon: 'pencilSquare' }], barRoom(pageW, 'Bokför', 200)) > 0
  return (
    <Page
      title="Utkast till verifikat"
      parent={{ label: 'Verifikat', href: ((x) => (x === '/bookkeeping' ? '/bookkeeping?status=draft' : x))(listBack('bookkeeping', d.id, '/bookkeeping')) }}
      pager={<DetailPager list="bookkeeping" base="/bookkeeping" id={d.id} keyboard={!editing && !booking && !deleting} />}
      meta={
        <span className="pa-draftname">
          <Badge>Utkast</Badge>
          <span>
            {d.date} · {d.text}
          </span>
        </span>
      }
      actions={
        <>
          {editFits && <Btn size="tb" icon="pencilSquare" onClick={() => setEditing(true)}>Redigera</Btn>}
          <Btn kind="primary" size="tb" onClick={() => setBooking(true)}>Bokför</Btn>
          <Menu
            label="Fler alternativ"
            className="pa-btn is-ghost is-icon is-tb"
            align="end"
            trigger={<Icon name="ellipsisHorizontal" />}
            items={[
              ...(editFits ? [] : [{ label: 'Redigera', icon: 'pencilSquare' as const, onSelect: () => setEditing(true) }]),
              { label: 'Kopiera verifikat', icon: 'square2Stack', onSelect: () => navigate(`/bookkeeping?new=1&kopia=${d.id}`) },
              'sep',
              { label: 'Radera utkast', icon: 'trash', danger: true, onSelect: () => setDeleting(true) },
            ]}
          />
        </>
      }
    >
      <div ref={probe} className="pa-so-probe" aria-hidden />
      {/* The booked verifikat's page, as the app's: rows and underlag, then the details (no number yet). */}
      <div className="pa-two">
        <div className="pa-stack">
          <Section title="Kontorader" action={<span className="pa-xs pa-muted">{d.lines.length === 1 ? '1 rad' : `${d.lines.length} rader`}</span>}>
            <div className="pa-tablewrap">
              <table className="pa-table">
                <thead>
                  <tr>
                    <th>Konto</th>
                    <th className="is-r">Debet</th>
                    <th className="is-r">Kredit</th>
                  </tr>
                </thead>
                <tbody>
                  {d.lines.map((l, i) => (
                    <tr key={i}>
                      <td>
                        <span className="pa-strong" style={{ fontWeight: 500 }}>{l.a}</span> <span className="pa-muted">{ACCOUNTS[l.a] ?? ''}</span>
                      </td>
                      <td className="is-r pa-num">{l.d ? num(l.d) : ''}</td>
                      <td className="is-r pa-num">{l.c ? num(l.c) : ''}</td>
                    </tr>
                  ))}
                  <tr className="is-sum">
                    <td>Summa</td>
                    <td className="is-r pa-num">{num(draftTotal(d))}</td>
                    <td className="is-r pa-num">{num(d.lines.reduce((s, l) => s + l.c, 0))}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>
          <Section title="Underlag" action={<span className="pa-xs pa-muted">{d.att ? `${1 + (d.more?.length ?? 0)} dokument` : 'Inga underlag bifogade'}</span>}>
            {d.att &&
              [d.att, ...(d.more ?? [])].map((name, i) => (
                <div key={i} className="pa-li" style={{ margin: 0, borderTop: i === 0 ? '0.5px solid var(--pa-line)' : undefined }}>
                  <span className="pa-li-icon"><Icon name="document" /></span>
                  <span className="pa-li-main pa-li-title">{name}</span>
                </div>
              ))}
          </Section>
        </div>
        <div className="pa-stack">
          <Section title="Verifikationsdetaljer">
            <KV
              left
              rows={[
                ['Verifikationsnummer', '–'],
                ['Datum', d.date],
                ['Typ', 'Manuell'],
                ['Räkenskapsår', d.date.slice(0, 4)],
              ]}
            />
          </Section>
        </div>
      </div>
      {editing && <NewVoucher open draft={d} next={0} onClose={() => setEditing(false)} />}
      {booking && <BookDraftDialog d={d} onClose={() => setBooking(false)} onBooked={(vid) => navigate(`/bookkeeping/${vid}`, { replace: true })} />}
      <Dialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Radera utkast"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setDeleting(false)}>Tillbaka</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                act.deleteVDraft(d.id)
                toast('Utkast raderat', 'Utkastet har tagits bort.')
                navigate('/bookkeeping?status=draft', { replace: true })
              }}
            >
              Radera permanent
            </Btn>
          </>
        }
      >
        <p className="pa-muted" style={{ marginTop: -4, marginBottom: 10 }}>Granska uppgifterna innan du bekräftar</p>
        <p>Utkastet och dess kontorader tas bort. Kopplade fakturor och transaktioner påverkas inte: de stannar kvar som obokförda. Underlag (kvitton, dokument) behålls men avlänkas.</p>
        <div style={{ marginTop: 10 }}>
          <AttnLine>Utkastet har aldrig bokförts och kan tas bort utan att påverka verifikationsserien. Denna åtgärd kan inte ångras.</AttnLine>
        </div>
      </Dialog>
    </Page>
  )
}

function printVoucher(v: Voucher, company: string, demo: boolean) {
  const w = window.open('', '_blank', 'width=760,height=900')
  if (!w) return
  const rows = v.lines.map((l) => `<tr><td>${l.a} ${ACCOUNTS[l.a] ?? ''}</td><td style="text-align:right">${l.d ? num(l.d) : ''}</td><td style="text-align:right">${l.c ? num(l.c) : ''}</td></tr>`).join('')
  w.document.write(`<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>Verifikat V${v.no}</title><style>body{font:14px/1.5 system-ui,sans-serif;margin:48px;color:#1a1410}table{width:100%;border-collapse:collapse}td,th{padding:6px 0;border-bottom:1px solid #e6e2dc;text-align:left}</style></head><body><h1>Verifikat V${v.no}</h1><p>${v.date} · ${v.text}<br>${company.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch] ?? ch)}${demo ? ' · Demoföretag' : ''}</p><table><tr><th>Konto</th><th style="text-align:right">Debet</th><th style="text-align:right">Kredit</th></tr>${rows}</table><p>Bokförd av ${v.by}</p><script>window.print()</script></body></html>`)
  w.document.close()
}

// ---------------------------------------------------------------- Kontoplan

const CLASSES: [string, string][] = [
  ['1', 'Tillgångar'],
  ['2', 'Eget kapital och skulder'],
  ['3', 'Rörelseintäkter'],
  ['4', 'Varuinköp och material'],
  ['5', 'Övriga externa kostnader'],
  ['6', 'Övriga externa kostnader'],
  ['7', 'Personalkostnader och avskrivningar'],
  ['8', 'Finansiella poster och resultat'],
]
const typeOf = (a: string) => (a[0] === '1' ? 'Tillgång' : a.startsWith('20') ? 'EK' : a[0] === '2' ? 'Skuld' : a[0] === '3' ? 'Intäkt' : 'Kostnad')

export function ChartPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const editing = q.get('konto')
  const [search, setSearch] = useKeptHere('sök', '')
  const [add, setAdd] = useState(false)
  const [no, setNo] = useState('')
  const [name, setName] = useState('')
  const custom = Object.entries(b.settings).filter(([k]) => k.startsWith('acc-')).map(([k, v]) => [k.slice(4), String(v)] as [string, string])
  // Redigera konto's name, when changed, is the one Kontoplan shows.
  const all = [...Object.entries(ACCOUNTS), ...custom].map(([a, n]) => [a, b.accEdit[a]?.name ?? n] as [string, string]).sort((x, y) => (x[0] < y[0] ? -1 : 1))
  const counts = useMemo(() => {
    const m: Record<string, number> = {}
    for (const v of b.vouchers) if (v.date >= b.from && v.date <= b.to) for (const l of v.lines) m[l.a] = (m[l.a] ?? 0) + 1
    return m
  }, [b])
  const mv = useMemo(() => movement(b, b.from, b.to), [b])
  const ib = useMemo(() => openingOf(b, b.year || b.years[0]), [b])
  const rows = all.filter(([a, n]) => !search || `${a} ${n}`.toLowerCase().includes(search.toLowerCase()))
  // Row ticks, as the app's Kontoplan: any account shown can be ticked (the header tick takes them
  // all); Inaktivera takes the active, unused ones that are not the system's own.
  const sel = useBulkSelection('konton', rows.map(([a]) => a))
  const [inact, setInact] = useState(false)
  const SYSTEM = new Set(['1510', '1930', '2440', '2611', '2621', '2631', '2641', '2650', '2710', '2731', '2890', '3740', '8999'])
  const ticked = [...sel.ids]
  const can = ticked.filter((a) => b.accEdit[a]?.active !== false && !(counts[a] ?? 0) && !SYSTEM.has(a))
  const tickToast = useToast()
  return (
    <Page
      title="Kontoplan"
      help="Kontona är grupperade per BAS-klass. SRU-koden är fältet i Skatteverkets räkenskapsschema (INK2R) och följer med i SIE-exporten. Enskild firma deklarerar via NE-bilagan, som mappar kontona automatiskt."
      meta={<span>BAS 2026</span>}
      actions={<Btn kind="primary" size="tb" icon="plus" onClick={() => setAdd(true)}>Eget konto</Btn>}
    >
      <div className="pa-toolbar">
        <Search value={search} onChange={setSearch} placeholder="Sök konto" />
        <span className="pa-xs pa-muted">Visar {rows.length} av {all.length} konton</span>
      </div>
      <div className="pa-tablewrap">
        <table className={cx('pa-table', sel.ids.size > 0 && 'is-picking')}>
          <thead>
            <tr>
              <th className="is-tick">
                <RowTick
                  on={sel.allSelected}
                  mixed={!sel.allSelected && sel.ids.size > 0}
                  label="Markera alla visade konton"
                  onToggle={() => (sel.allSelected ? sel.clear() : sel.selectAll())}
                />
              </th>
              <th>Konto</th>
              <th>Namn</th>
              <th className="pa-hide-phone">Typ</th>
              <th className="is-r pa-hide-phone">Verifikat</th>
              <th className="is-r">Saldo</th>
              <th className="pa-chart-acts" aria-label="Åtgärder" />
            </tr>
          </thead>
          <tbody>
            {CLASSES.filter(([c]) => rows.some(([a]) => a[0] === c)).map(([c, label], i) => (
              <ClassRows key={c + i} c={c} label={label} rows={rows.filter(([a]) => a[0] === c)} counts={counts} bal={(a) => (Number(a[0]) <= 2 ? (ib[a] ?? 0) + (mv[a] ?? 0) : mv[a] ?? 0)} inactive={(a) => b.accEdit[a]?.active === false} onEdit={(a) => setQ('konto', a)} sel={sel} />
            ))}
          </tbody>
        </table>
      </div>
      <BulkBar sel={sel} label={(n) => (n === 1 ? 'konto markerat' : 'konton markerade')} selectAll={`Markera alla visade (${rows.length})`} clear="Avmarkera">
        <Btn
          kind="primary"
          onClick={() => (can.length === 0 ? tickToast('Inga oanvända konton i urvalet. Konton med verifikat inaktiveras ett i taget.') : setInact(true))}
        >
          Inaktivera
        </Btn>
      </BulkBar>
      <Dialog
        open={inact}
        narrow
        onClose={() => setInact(false)}
        title={`Inaktivera ${can.length} konton?`}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setInact(false)}>Avbryt</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                act.inactivateAccounts(can)
                setInact(false)
                sel.deselect(can)
                tickToast(`${can.length} konton inaktiverade`)
              }}
            >
              Inaktivera
            </Btn>
          </>
        }
      >
        <p className="pa-muted">
          De inaktiverade kontona visas inte längre i kontoväljarna. Historiken finns kvar.
          {ticked.length > can.length ? ` ${ticked.length - can.length} av de markerade hoppas över: de har verifikat, är redan inaktiva eller används av systemet.` : ''}
        </p>
      </Dialog>
      {editing && (
        <Suspense fallback={null}>
          <EditAccountDialog key={editing} acc={editing} onClose={() => setQ('konto', null)} />
        </Suspense>
      )}
      <Dialog
        open={add}
        onClose={() => setAdd(false)}
        title="Eget konto"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAdd(false)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!/^\d{4}$/.test(no) || !name.trim() || !!ACCOUNTS[no]}
              onClick={() => {
                act.setSetting(`acc-${no}`, name.trim())
                toast(`Konto ${no} är tillagt`)
                setAdd(false)
                setNo('')
                setName('')
              }}
            >
              Lägg till
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <Field label="Kontonummer" error={ACCOUNTS[no] ? 'Kontot finns redan.' : undefined} hint="Fyra siffror, enligt BAS">
            <input className="pa-input" inputMode="numeric" maxLength={4} value={no} onChange={(e) => setNo(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Namn">
            <input className="pa-input" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
        </div>
      </Dialog>
    </Page>
  )
}

function ClassRows({ c, label, rows, counts, bal, inactive, onEdit, sel }: { c: string; label: string; rows: [string, string][]; counts: Record<string, number>; bal: (a: string) => number; inactive: (a: string) => boolean; onEdit: (a: string) => void; sel: BulkSelection }) {
  return (
    <>
      <tr className="is-group">
        <td colSpan={7}>Klass {c}: {label}</td>
      </tr>
      {rows.map(([a, n]) => (
        <tr key={a} className={cx('pa-chart-row', sel.ids.has(a) && 'is-picked')}>
          <td className="is-tick">
            <RowTick on={sel.ids.has(a)} label={`Markera konto ${a}`} onToggle={(x) => sel.toggle(a, x)} />
          </td>
          <td className="is-strong">
            <Link href={`/reports/huvudbok?konto=${a}`}>{a}</Link>
          </td>
          <td className="is-cut">
            {n}
            {inactive(a) && (
              <>
                {' '}
                <Badge tone="outline">Inaktiv</Badge>
              </>
            )}
          </td>
          <td className="pa-hide-phone pa-muted">{typeOf(a)}</td>
          <td className="is-r pa-hide-phone">{counts[a] ?? 0}</td>
          <td className="is-r">{num(bal(a))}</td>
          <td className="pa-chart-acts">
            <Btn kind="ghost" size="icon" icon="pencil" title="Redigera" className="pa-reveal" onClick={() => onEdit(a)} />
          </td>
        </tr>
      ))}
    </>
  )
}

// ---------------------------------------------------------------- Periodiseringar

/** A periodisering's period as the app's (period_start till period_end). */
const accrualPeriod = (a: AccrualView) => {
  const [y, m] = a.to.split('-').map(Number)
  return `${a.from}-01 till ${a.to}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`
}
const accrualLeft = (a: AccrualView) => (a.status === 'cancelled' ? 0 : a.plan.filter((m) => m.state === 'pending').reduce((x, m) => x + m.amount, 0))
/** Ändra periodisering is offered while months wait, and not for an upplupen post (the app's canReplanSchedule). */
const canReplan = (a: AccrualView) => a.status === 'active' && !isAccruedAccrual(a.dir, a.bal ?? '1790') && a.plan.some((m) => m.state === 'pending')

export function AccrualsPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const phone = useIsPhone()
  const [q, setQ] = useQuery()
  // One row folded out at a time, kept through a reload.
  const [open, setOpen] = useKeptHere<string | null>('öppen', null)
  const [ask, setAsk] = useState<null | { kind: 'post' } | { kind: 'dissolve' | 'cancel' | 'replan'; id: string }>(null)
  const view = (q.get('vy') ?? 'aktiva') as 'aktiva' | 'avslutade' | 'alla'
  const shown = b.accruals.filter((a) => (view === 'aktiva' ? a.status === 'active' : view === 'avslutade' ? a.status !== 'active' : true))
  // Months whose day has come and that wait (the app's due_count), and months that could not be booked.
  const due = b.accruals.filter((a) => a.status === 'active').reduce((x, a) => x + a.plan.filter((m) => m.state === 'pending' && m.date <= TODAY && !m.err).length, 0)
  const blocked = b.accruals.filter((a) => a.status === 'active').reduce((x, a) => x + a.plan.filter((m) => m.state === 'pending' && m.err).length, 0)
  const target = ask && ask.kind !== 'post' ? b.accruals.find((a) => a.id === ask.id) ?? null : null
  const acts = (a: AccrualView) => [
    canReplan(a) && { label: 'Ändra periodisering', run: () => setAsk({ kind: 'replan', id: a.id }) },
    a.status === 'active' && accrualLeft(a) > 0 && { label: 'Lös upp nu', run: () => setAsk({ kind: 'dissolve', id: a.id }) },
    a.src?.kind === 'manual' && a.status !== 'cancelled' && { label: 'Ångra', run: () => setAsk({ kind: 'cancel', id: a.id }) },
  ].filter(Boolean) as { label: string; run: () => void }[]
  const actLinks = (a: AccrualView) =>
    acts(a).map((x) => (
      <button
        key={x.label}
        type="button"
        className="pa-qlink pa-accact"
        onClick={(e) => {
          e.stopPropagation()
          x.run()
        }}
      >
        {x.label}
      </button>
    ))
  const fold = (a: AccrualView) => {
    const src =
      a.src?.kind === 'sinv' && a.src.id ? (
        <Link href={`/supplier-invoices/${a.src.id}`} className="pa-qlink">Leverantörsfaktura</Link>
      ) : a.src?.kind === 'inv' && a.src.id ? (
        <Link href={`/invoices/${a.src.id}`} className="pa-qlink">Kundfaktura</Link>
      ) : a.src?.kind === 'manual' ? (
        a.src.id ? <Link href={`/bookkeeping/${a.src.id}`} className="pa-qlink">Ursprungsverifikat</Link> : <span className="pa-xs pa-muted">Från ingående balans</span>
      ) : null
    return (
      <div className="pa-accfold">
        {src && <div>{src}</div>}
        {phone && acts(a).length > 0 && <div className="pa-accfold-acts">{actLinks(a)}</div>}
        <table className="pa-accmonths">
          <thead>
            <tr>
              <th>Månad</th>
              <th className="is-r">Belopp</th>
              <th>Status</th>
              <th>Verifikat</th>
            </tr>
          </thead>
          <tbody>
            {a.plan.map((m) => (
              <tr key={m.month + m.date}>
                <td className="pa-num">{m.month}</td>
                <td className="is-r pa-num">{num(m.amount)}</td>
                <td>
                  {m.state === 'posted' ? (
                    <span className="pa-xs pa-muted">Bokförd</span>
                  ) : m.state === 'cancelled' ? (
                    <Badge tone="outline">Makulerad</Badge>
                  ) : m.err ? (
                    <span className="pa-accerr">
                      <Badge tone="bad">Fel</Badge>
                      <span className="pa-xs pa-muted">{m.err}</span>
                    </span>
                  ) : (
                    <span className="pa-xs pa-muted">Väntar</span>
                  )}
                </td>
                <td>
                  {m.v ? (
                    <Link href={`/bookkeeping/${m.v}`} className="pa-xs pa-accvlink">Öppna verifikat</Link>
                  ) : (
                    <span className="pa-xs pa-muted">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  const postDue = () => {
    setAsk(null)
    const r = act.postDueAccruals()
    if (r.failed > 0) toast('Periodiseringar bokförda med fel', `${r.posted} verifikat bokfördes, ${r.failed} misslyckades: se felmeddelandet på respektive månad.`, { bad: true })
    else toast('Periodiseringar bokförda', `${r.posted} verifikat bokfördes.`)
  }
  return (
    <Page
      title="Periodiseringar"
      help="Periodisera en fakturarad när du registrerar en leverantörsfaktura eller skapar en kundfaktura, så fördelas beloppet över månaderna här. Månadens andel bokförs automatiskt den första dagen i månaden, eller den dag du väljer med Ändra periodisering. En upplupen kostnad bokförs den sista dagen i varje månad."
      actions={<Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Ny periodisering</Btn>}
    >
      {due > 0 ? (
        <div className="pa-accattn">
          <AttnLine action={{ label: 'Bokför förfallna', onClick: () => setAsk({ kind: 'post' }) }}>
            {due === 1 ? '1 månad väntar på att bokföras.' : `${due} månader väntar på att bokföras.`} Förfallna månader bokförs annars automatiskt varje natt.
          </AttnLine>
        </div>
      ) : blocked > 0 ? (
        <div className="pa-accattn">
          <AttnLine>
            {blocked === 1 ? '1 månad kunde inte bokföras automatiskt: öppna raden för felmeddelandet.' : `${blocked} månader kunde inte bokföras automatiskt: öppna raden för felmeddelandet.`}
          </AttnLine>
        </div>
      ) : null}
      <div className="pa-toolbar">
        <Seg
          label="Visa"
          items={[
            { id: 'aktiva', label: 'Aktiva', count: b.accruals.filter((a) => a.status === 'active').length },
            { id: 'avslutade', label: 'Avslutade' },
            { id: 'alla', label: 'Alla' },
          ]}
          value={view}
          onChange={(v) => setQ('vy', v === 'aktiva' ? null : v)}
        />
      </div>
      {shown.length === 0 && view !== 'alla' ? (
        // The segment narrows the list: none under it is a line with the way to every periodisering.
        <p className="pa-nohits">
          {view === 'aktiva' ? 'Inga aktiva periodiseringar.' : 'Inga avslutade periodiseringar.'}{' '}
          <button type="button" className="pa-link pa-nohits-clear" onClick={() => setQ('vy', 'alla')}>Visa alla</button>
        </p>
      ) : (
        <div className="pa-acclist">
        <Table
          rows={shown}
          rowKey={(a) => a.id}
          onRow={(a) => setOpen(open === a.id ? null : a.id)}
          unfold={{ open, body: fold }}
          empty={<Empty icon="calendarDays" title="Inga periodiseringar" text="Periodisera en fakturarad när du registrerar en leverantörsfaktura eller skapar en kundfaktura, så fördelas beloppet automatiskt över månaderna här." />}
          cols={[
            { key: 'n', label: 'Beskrivning', cell: (a) => <span style={{ color: 'var(--pa-strong)' }}>{a.name || '-'}</span>, cls: 'is-cut', phone: 'title' },
            { key: 'k', label: 'Konto', cell: (a) => <span className="pa-muted pa-num">{a.bal ?? '1790'} → {a.acc}</span>, cls: 'pa-nowrap', phone: 'sub' },
            { key: 'p', label: 'Period', cell: (a) => <span className="pa-muted pa-num">{accrualPeriod(a)}</span>, cls: 'pa-nowrap', phone: 'sub' },
            { key: 't', label: 'Totalt', align: 'r', cell: (a) => num(a.total), cls: 'pa-nowrap', phone: false },
            { key: 'r', label: 'Kvar', align: 'r', cell: (a) => num(accrualLeft(a)), cls: 'pa-nowrap', phone: 'amount' },
            {
              key: 's',
              label: 'Status',
              cell: (a) => (a.status === 'cancelled' ? <Badge tone="outline">Makulerad</Badge> : <span className="pa-xs pa-muted">{a.status === 'active' ? 'Aktiv' : 'Avslutad'}</span>),
              phone: 'sub',
            },
            { key: 'x', label: '', cell: (a) => <span className="pa-accacts">{actLinks(a)}</span>, cls: 'pa-nowrap', phone: false },
          ]}
        />
        </div>
      )}
      <Dialog
        open={ask?.kind === 'post'}
        narrow
        onClose={() => setAsk(null)}
        title="Bokför förfallna månader?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAsk(null)}>Avbryt</Btn>
            <Btn kind="primary" onClick={postDue}>Bokför</Btn>
          </>
        }
      >
        <p>{due === 1 ? 'Ett verifikat bokförs för den väntande månaden.' : `${due} verifikat bokförs, ett per väntande månad.`}</p>
      </Dialog>
      <Dialog
        open={ask?.kind === 'dissolve' && !!target}
        narrow
        onClose={() => setAsk(null)}
        title="Lös upp periodiseringen nu?"
        foot={
          target && (
            <>
              <Btn kind="ghost" onClick={() => setAsk(null)}>Avbryt</Btn>
              <Btn
                kind="primary"
                onClick={() => {
                  setAsk(null)
                  const r = act.dissolveAccrual(target.id)
                  if ('error' in r) toast('Upplösningen misslyckades', r.error, { bad: true })
                  else toast('Periodiseringen upplöst', `Återstående ${kr(r.amount)} bokfördes i ett verifikat.`)
                }}
              >
                Lös upp nu
              </Btn>
            </>
          )
        }
      >
        {target && (
          <div className="pa-dlgparas">
            <p>Återstående {kr(accrualLeft(target))} bokförs i ett verifikat daterat idag, och periodiseringen avslutas.</p>
            <div className="pa-accwhich">
              <p className="pa-strong">{target.name || 'Periodisering'}</p>
              <p className="pa-muted pa-num">{target.acc} ← {target.bal ?? '1790'} · {accrualPeriod(target)}</p>
            </div>
          </div>
        )}
      </Dialog>
      <Dialog
        open={ask?.kind === 'cancel' && !!target}
        narrow
        onClose={() => setAsk(null)}
        title="Ångra periodiseringen?"
        foot={
          target && (
            <>
              <Btn kind="ghost" onClick={() => setAsk(null)}>Avbryt</Btn>
              <Btn
                kind="danger"
                onClick={() => {
                  setAsk(null)
                  if (act.cancelAccrual(target.id)) toast('Periodiseringen ångrades')
                  else toast('Periodiseringen kunde inte ångras', undefined, { bad: true })
                }}
              >
                Ångra periodisering
              </Btn>
            </>
          )
        }
      >
        {target && (() => {
          const posted = target.plan.filter((m) => m.state === 'posted').length
          return (
            <div className="pa-dlgparas">
              <p>
                Månader som inte har bokförts stryks. {posted === 0 ? 'Ingen månad har bokförts.' : posted === 1 ? 'Den bokförda månaden vänds med storno.' : `De ${posted} bokförda månaderna vänds med storno.`} Beloppet står sedan kvar på {target.bal ?? '1790'}.
              </p>
              <div className="pa-accwhich">
                <p className="pa-strong">{target.name || 'Periodisering'}</p>
                <p className="pa-muted pa-num">{target.acc} ← {target.bal ?? '1790'} · {kr(target.total)}</p>
              </div>
            </div>
          )
        })()}
      </Dialog>
      {ask?.kind === 'replan' && target && <ReplanDialog a={target} onClose={() => setAsk(null)} />}
      {q.get('new') === '1' && <NewAccrualDialog onClose={() => setQ('new', null)} />}
    </Page>
  )
}

/** Ändra periodisering, as the app's AccrualReplanDialog: a new end and the day each month books on, the
 *  months now and after the change side by side, committed on Ändra. */
function ReplanDialog({ a, onClose }: { a: AccrualView; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [y, m] = a.to.split('-').map(Number)
  const endNow = `${a.to}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`
  const [end, setEnd] = useState(endNow)
  const [day, setDay] = useState(a.day ? String(a.day) : '')
  const changed = end !== endNow || day !== (a.day ? String(a.day) : '')
  const after = changed && end ? replanOf(a, end, day ? Number(day) : undefined) : null
  const now = a.plan.filter((x) => x.state === 'pending')
  const rows = [...new Set([...now.map((x) => x.month), ...(after ?? []).map((x) => x.month)])].sort()
  const remaining = now.reduce((x, n) => x + n.amount, 0)
  const cell = (x: AccrualMonth | undefined) =>
    x ? (
      <span className="pa-num">
        {kr(x.amount)}{' '}
        <span className="pa-xs pa-muted" style={{ marginLeft: 4 }}>{x.date}</span>
      </span>
    ) : (
      <span className="pa-muted">-</span>
    )
  return (
    <Dialog
      open
      onClose={onClose}
      title="Ändra periodisering"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!after}
            onClick={() => {
              const r = act.replanAccrual(a.id, end, day ? Number(day) : undefined)
              onClose()
              if (!r) return toast('Periodiseringen kunde inte ändras', undefined, { bad: true })
              const planned = r.months === 1 ? '1 månad planerades om.' : `${r.months} månader planerades om.`
              const booked = r.posted === 0 ? '' : r.posted === 1 ? ' 1 månad bokfördes direkt eftersom dagen redan har passerat.' : ` ${r.posted} månader bokfördes direkt eftersom dagen redan har passerat.`
              toast('Periodiseringen ändrades', planned + booked)
            }}
          >
            Ändra
          </Btn>
        </>
      }
    >
      <div className="pa-dlgparas">
        <p className="pa-muted">
          {a.name ? `${a.name}. ` : ''}Bokförda månader ligger kvar som de är. Det som återstår, {kr(remaining)}, fördelas lika på månaderna som inte är bokförda.
        </p>
        <div className="pa-row2">
          <Field label="Periodens slut">
            <input className="pa-input" type="date" value={end} min={`${a.from}-01`} onChange={(e) => setEnd(e.target.value)} />
          </Field>
          <Field label="Bokförs den">
            <select className="pa-select" value={day} onChange={(e) => setDay(e.target.value)}>
              <option value="">Den 1 (standard)</option>
              {Array.from({ length: 27 }, (_, i) => String(i + 2)).map((d) => (
                <option key={d} value={d}>Den {d}</option>
              ))}
              <option value="31">Sista dagen i månaden</option>
            </select>
          </Field>
        </div>
        {!changed ? (
          <p className="pa-xs pa-muted">Välj ett nytt slutdatum eller en annan bokföringsdag för att se ändringen.</p>
        ) : !after ? (
          <p className="pa-xs pa-bad">Periodens slut måste vara efter dess start</p>
        ) : (
          <div className="pa-accpreview">
            <table className="pa-accmonths">
              <thead>
                <tr>
                  <th>Månad</th>
                  <th className="is-r">Nu</th>
                  <th className="is-r">Efter ändringen</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((mo) => (
                  <tr key={mo}>
                    <td className="pa-num">{mo}</td>
                    <td className="is-r">{cell(now.find((x) => x.month === mo))}</td>
                    <td className="is-r">{cell(after.find((x) => x.month === mo))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Dialog>
  )
}

/** Ny periodisering, as the app's ManualAccrualDialog: what remains on a balance account spread over
 *  calendar months from the first not yet released, previewed before it is made. */
function NewAccrualDialog({ onClose }: { onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [f, setF] = useState({ dir: 'expense' as 'expense' | 'revenue', bal: '1790', amount: '', acc: '', start: '', months: '12', name: '' })
  const [touched, setTouched] = useState(false)
  const [preview, setPreview] = useState<AccrualMonth[] | null>(null)
  const set = (patch: Partial<typeof f>) => {
    setF({ ...f, ...patch })
    setPreview(null)
  }
  const interim = /^(17|29)\d\d$/.test(f.bal)
  const accrued = interim && isAccruedAccrual(f.dir, f.bal)
  const room = interim && !accrued ? accrualRoom(b, f.bal, f.dir) : null
  // The amount starts as what remains on the account, until it is typed.
  const amountText = !touched && room ? String(room) : f.amount
  const amount = Number(amountText.replace(/\s/g, '').replace(',', '.')) || 0
  const months = Math.max(0, Math.min(120, Math.floor(Number(f.months) || 0)))
  const valid = amount > 0 && interim && /^[3-8]\d{3}$/.test(f.acc) && /^\d{4}-\d{2}-\d{2}$/.test(f.start) && months >= 1
  const total = Math.round(amount)
  return (
    <Dialog
      open
      onClose={onClose}
      title="Ny periodisering"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!preview}
            onClick={() => {
              const why = act.addAccrual({ dir: f.dir, bal: f.bal, acc: f.acc, total, start: f.start, months, name: f.name.trim() })
              if (why) return toast('Periodiseringen kunde inte skapas', why, { bad: true })
              toast('Periodiseringen skapades')
              onClose()
            }}
          >
            Skapa periodisering
          </Btn>
        </>
      }
    >
      <div className="pa-dlgparas">
        <p className="pa-muted">Dela det som finns kvar på balanskontot över kalendermånader. Månader som redan har börjat bokförs direkt, resten bokförs löpande.</p>
        <p className="pa-xs pa-muted">Utan verifikat utgår periodiseringen från den ingående balansen på kontot. Gäller beloppet ett visst verifikat, öppna det och välj Periodisera på raden.</p>
        <div className="pa-form">
          <div className="pa-row2">
            <Field label="Typ">
              <select className="pa-select" value={f.dir} onChange={(e) => set({ dir: e.target.value as 'expense' | 'revenue' })}>
                <option value="expense">Kostnad</option>
                <option value="revenue">Intäkt</option>
              </select>
            </Field>
            <Field label="Balanskonto">
              <input className="pa-input" inputMode="numeric" maxLength={4} value={f.bal} onChange={(e) => set({ bal: e.target.value })} />
            </Field>
          </div>
          <div className="pa-row2">
            <Field label="Belopp som återstår, SEK">
              <input
                className="pa-input is-num"
                inputMode="decimal"
                value={amountText}
                onChange={(e) => {
                  setTouched(true)
                  set({ amount: e.target.value })
                }}
              />
            </Field>
            <Field label="Resultatkonto">
              <input className="pa-input" inputMode="numeric" maxLength={4} value={f.acc} onChange={(e) => set({ acc: e.target.value })} />
            </Field>
          </div>
          <div className="pa-row2">
            <Field label="Första månaden som inte är upplöst">
              <input className="pa-input" type="date" value={f.start} onChange={(e) => set({ start: e.target.value })} />
            </Field>
            <Field label="Antal månader">
              <input className="pa-input" type="number" min={1} max={120} step={1} value={f.months} onChange={(e) => set({ months: e.target.value })} />
            </Field>
          </div>
          <Field label="Beskrivning">
            <input className="pa-input" value={f.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
        </div>
        <div className="pa-xs pa-muted pa-accroom">
          {room !== null ? (
            <>
              <p className="pa-strong pa-num">Kvar att periodisera på {f.bal}: {kr(room)}</p>
              <p>Ange det belopp som återstår och den första månad som inte redan är upplöst. En månad som redan bokförts, här eller i ett tidigare system, ska inte bokföras igen.</p>
            </>
          ) : accrued ? (
            <p>En upplupen post bokförs sista dagen i varje månad och hämtar inget belopp från kontot.</p>
          ) : null}
        </div>
        {preview ? (
          <div>
            <div className="pa-accpreview">
              <table className="pa-accmonths">
                <tbody>
                  {preview.map((m) => (
                    <tr key={m.month}>
                      <td className="pa-num">{m.month}</td>
                      <td className="is-r pa-num">{kr(m.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="pa-xs pa-muted pa-num" style={{ marginTop: 8 }}>Totalt {kr(total)} på {preview.length} månader</p>
          </div>
        ) : (
          <div>
            <Btn
              disabled={!valid}
              onClick={() => {
                const first = f.start.slice(0, 7)
                const [yy, mm] = first.split('-').map(Number)
                const lastIdx = yy * 12 + mm - 1 + months - 1
                const last = `${Math.floor(lastIdx / 12)}-${String((lastIdx % 12) + 1).padStart(2, '0')}`
                setPreview(spread(total, monthsBetween(first, last), undefined, accrued))
              }}
            >
              Förhandsvisa
            </Btn>
          </div>
        )}
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Tillgångar

/** Kategori as the app's register names it: set on the card, or read from the name. */
export const assetCat = (x: Asset) => x.cat ?? (/dator|skärm/i.test(x.name) ? 'Dator' : 'Inventarier')

export function AssetsPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  // Ta bort only for a row that never reached the books: one added here, whose first depreciation is not booked.
  const deletable = (x: Asset) => !x.disposed && b.ov.assets.some((o) => o.id === x.id) && !b.vouchers.some((v) => v.ref === x.id)
  const [f, setF] = useState({ name: '', bought: TODAY, cost: '', years: 3 })
  const elapsed = (start: string) => {
    const [y, m] = start.split('-').map(Number)
    const [ty, tm] = TODAY.split('-').map(Number)
    return Math.max(0, (ty - y) * 12 + (tm - m))
  }
  return (
    <Page title="Tillgångar" actions={<Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Ny tillgång</Btn>}>
      <Table
        rows={b.assets}
        rowKey={(x) => x.id}
        // A row opens Ändra, as the app's; an avyttrad one stays as it was booked.
        onRow={(x) => {
          if (!x.disposed) setQ('andra', x.id)
        }}
        empty={<Empty icon="cube" title="Inga tillgångar än" text="Lägg till anläggningstillgångar (datorer, möbler, fordon) så räknar bokslutet avskrivningarna automatiskt."><Btn kind="primary" onClick={() => setQ('new', '1')}>Ny tillgång</Btn></Empty>}
        cols={[
          { key: 'n', label: 'Namn', cell: (x) => <span style={{ color: 'var(--pa-strong)' }}>{x.name}</span>, phone: 'title' },
          { key: 'k', label: 'Kategori', cell: (x) => assetCat(x), phone: false },
          { key: 'a', label: 'Anskaffat', cell: (x) => x.bought, cls: 'is-date', phone: 'sub' },
          { key: 'v', label: 'Anskaffningsvärde', align: 'r', cell: (x) => num(x.cost), phone: false },
          { key: 't', label: 'Avskrivningstid', cell: (x) => `${x.months / 12} år (${x.months} mån)`, phone: 'sub' },
          { key: 'b', label: 'Bokfört värde', align: 'r', cell: (x) => (x.disposed ? <span className="pa-muted">–</span> : num(Math.max(0, x.cost - Math.round((x.cost / x.months) * Math.min(x.months, elapsed(x.start)))))), phone: 'amount' },
          {
            key: 's',
            label: 'Status',
            cell: (x) => (x.disposed ? <span className="pa-assetgone"><Badge>Avyttrad</Badge> <span className="pa-xs pa-muted">{x.disposed}</span></span> : <span className="pa-muted">Aktiv</span>),
            cls: 'is-nowrap',
            phone: false,
          },
          {
            key: 'x',
            label: '',
            cell: (x) =>
              x.disposed ? null : (
                <span className="pa-rowacts" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="pa-qlink" onClick={() => setQ('andra', x.id)}>Ändra</button>
                  <Link href={`/assets/${x.id}/dispose`} className="pa-qlink">Avyttra</Link>
                  {deletable(x) && <button type="button" className="pa-qlink is-bad" onClick={() => setQ('bort', x.id)}>Ta bort</button>}
                </span>
              ),
            cls: 'is-nowrap',
            phone: false,
          },
        ]}
      />
      <EditAsset a={b.assets.find((x) => x.id === q.get('andra')) ?? null} locked={(x) => !deletable(x)} onClose={() => setQ('andra', null)} onDelete={(x) => { setQ('andra', null); setQ('bort', x.id) }} />
      <Dialog
        open={!!q.get('bort') && !!b.assets.find((x) => x.id === q.get('bort'))}
        onClose={() => setQ('bort', null)}
        title="Ta bort tillgången?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setQ('bort', null)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                const id = q.get('bort') ?? ''
                act.removeAsset(id)
                setQ('bort', null)
                toast('Tillgången är borttagen')
              }}
            >
              Ta bort
            </Btn>
          </>
        }
      >
        <p>{b.assets.find((x) => x.id === q.get('bort'))?.name} tas bort ur anläggningsregistret. Ingen verifikation påverkas: raden har aldrig nått bokföringen.</p>
      </Dialog>
      <p className="pa-xs pa-muted" style={{ marginTop: 10 }}>{b.assets.length} tillgångar · avskrivning bokförs sista dagen varje månad</p>
      <Dialog
        open={q.get('new') === '1'}
        onClose={() => setQ('new', null)}
        title="Ny tillgång"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setQ('new', null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!f.name.trim() || !Number(f.cost)}
              onClick={() => {
                const start = (() => {
                  const [y, m] = f.bought.split('-').map(Number)
                  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
                })()
                act.addAsset({ name: f.name.trim(), acc: '1220', bought: f.bought, cost: Math.round(Number(f.cost)), months: f.years * 12, start, sup: '' })
                toast(`${f.name.trim()} är tillagd`, `Skrivs av med ${num(Math.round(Number(f.cost) / (f.years * 12)))} kr i månaden.`)
                setQ('new', null)
              }}
            >
              Lägg till
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <Field label="Namn">
            <input className="pa-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="T.ex. Bärbar dator" />
          </Field>
          <div className="pa-row2">
            <Field label="Anskaffat">
              <input className="pa-input" type="date" value={f.bought} onChange={(e) => setF({ ...f, bought: e.target.value })} />
            </Field>
            <Field label="Anskaffningsvärde (exkl. moms)">
              <input className="pa-input is-num" inputMode="numeric" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} />
            </Field>
          </div>
          <Field label="Avskrivningstid">
            <select className="pa-select" value={f.years} onChange={(e) => setF({ ...f, years: Number(e.target.value) })}>
              {[3, 5, 10].map((y) => (
                <option key={y} value={y}>{y} år</option>
              ))}
            </select>
          </Field>
        </div>
      </Dialog>
    </Page>
  )
}

// ---------------------------------------------------------------- Bokslut

export function YearEndPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const y = OPEN_YEAR
  const unbooked = b.bank.filter((r) => !r.v && !r.ignored).length
  const result = resultOf(b, `${y}-01-01`, `${y}-12-31`)
  const tax = Math.round(Math.max(0, Math.floor(result / 100) * 100) * 0.206)
  const depDec = 1000 + 1300 + 600
  type Item = { id: string; group: string; title: string; text: string; done: boolean; doneText?: string; act?: () => void; actLabel?: string; href?: string }
  const items: Item[] = [
    { id: 'bank', group: 'Avstämningar', title: 'Bank och kassa stämmer', text: unbooked ? `${unbooked} bankrader är inte bokförda än.` : 'Banken och 1930 visar samma saldo.', done: unbooked === 0, href: '/att-bokfora', actLabel: 'Öppna' },
    { id: 'skv', group: 'Avstämningar', title: 'Skattekontot stämmer', text: 'Saldot hos Skatteverket och 1630 är lika.', done: true },
    { id: 'reskontra', group: 'Avstämningar', title: 'Kund- och leverantörsreskontra stämmer', text: 'Obetalda fakturor och 1510 och 2440 är lika.', done: true },
    { id: 'accruals', group: 'Periodiseringar', title: 'Förutbetalda kostnader', text: 'Kostnader som hör till 2027 ska ligga på 1790.', done: !!b.ov.ye.accruals, act: () => { act.yearEnd('accruals', 'Kontrollerade förutbetalda kostnader inför bokslutet'); toast('Klart: förutbetalda kostnader') }, actLabel: 'Markera klar' },
    { id: 'dep', group: 'Värdering', title: 'Avskrivningar december', text: `${num(depDec)} kr på inventarier och datorer, bokförs 31 dec.`, done: !!b.ov.ye.dep, doneText: 'Bokförd 31 dec.', act: () => { act.yearEndVoucher('dep', `Avskrivningar december ${y}`, [{ a: '7832', d: depDec, c: 0 }, { a: '1229', d: 0, c: depDec }]); toast('Avskrivningen är bokförd', 'Daterad 31 december.') }, actLabel: 'Bokför' },
    { id: 'tax', group: 'Dispositioner och skatt', title: 'Skatt på årets resultat', text: `Beräknat resultat ${kr(result)} ger ${kr(tax)} i bolagsskatt (20,6 %).`, done: !!b.ov.ye.tax, doneText: `${kr(tax)} bokförd på 8910 och 2512.`, act: () => { if (tax > 0) act.yearEndVoucher('tax', `Skatt på årets resultat ${y}`, [{ a: '8910', d: tax, c: 0 }, { a: '2512', d: 0, c: tax }]); else act.yearEnd('tax', 'Ingen skatt att boka'); toast('Skatten är bokförd', 'Daterad 31 december.') }, actLabel: 'Bokför skatt' },
    { id: 'ar', group: 'Rapportering', title: 'Årsredovisning', text: 'K2, med förvaltningsberättelse och noter.', done: !!b.ov.ye.ar, doneText: 'Utkastet är klart att granska.', act: () => { act.yearEnd('ar', `Skapade utkast till årsredovisning ${y}`); toast('Utkastet till årsredovisningen är klart') }, actLabel: 'Skapa utkast' },
    { id: 'ink2', group: 'Rapportering', title: 'Inkomstdeklaration 2', text: `Lämnas senast ${dateText(`${y + 1}-07-01`)}.`, done: !!b.ov.ye.ink2, doneText: 'Utkastet är klart att granska.', act: () => { act.yearEnd('ink2', `Skapade utkast till INK2 för ${y}`); toast('Utkastet till INK2 är klart') }, actLabel: 'Skapa utkast' },
  ]
  const groups = [...new Set(items.map((i) => i.group))]
  const doneCount = items.filter((i) => i.done).length
  return (
    <Page
      title="Bokslut"
      help={
        <>
          <p>Bokslutet görs per räkenskapsår efter att periodens slutdatum har passerat. Periodiseringar och dispositioner bokförs när du går vidare från sina steg; bokslutsverifikatet bokförs först när du verkställer, och då stängs och låses perioden.</p>
          <p>Är bokslutet för året redan gjort i ett tidigare bokföringsprogram klarmarkerar du perioden från menyn (⋯) bredvid periodväljaren i stället.</p>
        </>
      }
      meta={<span>Räkenskapsår {y}</span>}
    >
      <div className="pa-stack">
        <section>
          <div className="pa-seg" aria-label="Steg" style={{ marginBottom: 14 }}>
            {['Kontroll', 'Periodiseringar', 'Dispositioner', 'Förhandsgranska', 'Verkställ', 'Klart'].map((s, i) => (
              <button key={s} type="button" aria-pressed={i === 0} onClick={() => toast(i === 0 ? 'Du är på kontrollsteget' : `${s} öppnas efter 31 december`, i === 0 ? undefined : 'Bokslutet görs när räkenskapsåret har tagit slut.')}>
                {i + 1}. {s}
              </button>
            ))}
          </div>
          <h2 className="pa-h">Förbered bokslutet för {y}.</h2>
          <p className="pa-lead" style={{ marginTop: 4 }}>Räkenskapsåret slutar 31 december. Det som går att göra redan nu ligger här, så går bokslutet fort i januari.</p>
        </section>
        <Section title="Bokslutschecklista" action={<span className="pa-xs pa-muted">{doneCount} av {items.length} klara</span>}>
          {groups.map((g) => (
            <div key={g}>
              <h3 className="pa-grouphead" style={{ margin: 0, padding: '12px 0 6px' }}>{g}</h3>
              <ul className="pa-list" style={{ borderTop: 0, margin: 0 }}>
                {items
                  .filter((i) => i.group === g)
                  .map((i) => (
                    <li key={i.id} className="pa-li" style={{ padding: '8px 0' }}>
                      <span className="pa-li-icon" style={{ color: i.done ? 'var(--pa-success)' : 'var(--pa-muted)' }}>
                        <Icon name={i.done ? 'checkCircle' : 'clock'} />
                      </span>
                      <div className="pa-li-main">
                        <p className="pa-li-title">{i.title}</p>
                        <p className="pa-li-sub">{i.done && i.doneText ? i.doneText : i.text}</p>
                      </div>
                      <span className="pa-li-acts">
                        {i.done ? <span className="pa-xs pa-muted">Klart</span> : i.href ? <Btn href={i.href}>{i.actLabel}</Btn> : i.act ? <Btn onClick={i.act}>{i.actLabel}</Btn> : null}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </Section>
        <Section title="Stängda räkenskapsår">
          <Table
            rows={[
              { y: 2025, closed: '2026-05-21', ar: '2026-06-22' },
              { y: 2024, closed: '2025-05-15', ar: '2025-06-18' },
            ]}
            rowKey={(r) => String(r.y)}
            cols={[
              { key: 'y', label: 'Räkenskapsår', cell: (r) => <span style={{ color: 'var(--pa-strong)' }}>{r.y}-01-01 till {r.y}-12-31</span>, phone: 'title' },
              { key: 'r', label: 'Resultat', align: 'r', cell: (r) => num(resultOf(b, `${r.y}-01-01`, `${r.y}-12-31`)), phone: 'amount' },
              { key: 'c', label: 'Stängt', cell: (r) => r.closed, phone: 'sub' },
              { key: 'a', label: 'Årsredovisning', cell: (r) => <Link href={arsredovisningHref(r.y)} className="pa-link">Inlämnad {r.ar}</Link>, phone: 'sub' },
              { key: 'd', label: 'Deklaration', cell: (r) => <Link href={`/reports/ink2-declaration?ar=${r.y}`} className="pa-link">INK2</Link>, phone: 'sub' },
              { key: 's', label: 'Status', cell: (r) => <Badge>{r.y === 2024 ? 'Låst' : 'Stängt'}</Badge>, phone: false },
            ]}
          />
        </Section>
      </div>
    </Page>
  )
}

// ---------------------------------------------------------------- Import och flytt, and the SIE export

/** The books as an SIE 4 file (the Swedish standard every bookkeeping program reads). */
export function sieText(b: Books, year: number): string {
  const q = (s: string) => `"${s.replace(/"/g, "'")}"`
  const d = (iso: string) => iso.replace(/-/g, '')
  const out: string[] = [
    '#FLAGGA 0',
    '#FORMAT PC8',
    '#PROGRAM "bokföring.ai" 1.0',
    '#SIETYP 4',
    `#GEN ${d(TODAY)}`,
    `#FNAMN ${q(b.name)}`,
    ...(b.org ? [`#ORGNR ${b.org}`] : []),
    `#RAR 0 ${year}0101 ${year}1231`,
    '#KPTYP BAS2014',
  ]
  for (const [a, n] of Object.entries(ACCOUNTS)) out.push(`#KONTO ${a} ${q(n)}`)
  const ib = openingOf(b, year)
  const mv = movement(b, `${year}-01-01`, `${year}-12-31`)
  for (const [a, v] of Object.entries(ib)) if (Number(a[0]) <= 2 && v) out.push(`#IB 0 ${a} ${v.toFixed(2)}`)
  for (const a of Object.keys(ACCOUNTS)) {
    const ub = (ib[a] ?? 0) + (mv[a] ?? 0)
    if (Number(a[0]) <= 2 && ub) out.push(`#UB 0 ${a} ${ub.toFixed(2)}`)
    if (Number(a[0]) >= 3 && mv[a]) out.push(`#RES 0 ${a} ${mv[a].toFixed(2)}`)
  }
  for (const v of b.vouchers.filter((x) => x.y === year)) {
    out.push(`#VER V ${v.no} ${d(v.date)} ${q(v.text)}`, '{')
    for (const l of v.lines) out.push(`   #TRANS ${l.a} {} ${(l.d - l.c).toFixed(2)}`)
    out.push('}')
  }
  return out.join('\r\n') + '\r\n'
}

/** PC8 (code page 437), the SIE file's character set (#FORMAT PC8): the letters a Swedish file needs at
 *  their code points; anything else outside ASCII becomes "?". */
const PC8: Record<string, number> = { å: 0x86, ä: 0x84, ö: 0x94, Å: 0x8f, Ä: 0x8e, Ö: 0x99, é: 0x82, É: 0x90, ü: 0x81, Ü: 0x9a }
export const sieBytes = (b: Books, year: number) => Uint8Array.from(sieText(b, year), (ch) => (ch.charCodeAt(0) < 128 ? ch.charCodeAt(0) : PC8[ch] ?? 63))

/** A file of bytes downloaded under its name. */
export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function download(name: string, text: string, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

// The app's migration providers by their names there (catalog.ts): Spiris is still Visma in the app.
const SYSTEMS = ['Fortnox', 'Visma', 'Bokio', 'Björn Lundén', 'Briox', 'WINT']

export function ImportPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const [sys, setSys] = useState(false)
  const [sysStep, setSysStep] = useState<string | null>(null)
  const [reading, setReading] = useState<string | null>(null)
  const help = (
    <>
      <p>Här läser du in filer och flyttar från ett annat system. Släpp filen så öppnas rätt import, och varje import granskas innan något bokförs. Bank, Stripe och webbutik kopplas under Inställningar, Kopplingar.</p>
      <p>Varje import går genom samma steg: ladda upp, mappa kolumner, granska, resultat. Inget bokförs utan att du ser det först.</p>
    </>
  )
  const flow = q.get('steg')
  if (flow === 'csv') {
    const register = CSV_REGISTERS.find((r) => r === q.get('register')) ?? 'opening_balance'
    return (
      <Page title="Import och flytt" help={help}>
        <CsvImport
          register={register}
          onRegister={(r) => setQ('register', r === 'opening_balance' ? null : r)}
          onBack={() => {
            setQ('register', null)
            setQ('steg', null)
          }}
        />
      </Page>
    )
  }
  if (flow === 'sie' || flow === 'underlag')
    return (
      <Page title="Import och flytt" help={help}>
        {flow === 'sie' ? <SieImport onBack={() => setQ('steg', null)} /> : <UnderlagImport onBack={() => setQ('steg', null)} />}
      </Page>
    )
  // Export moved to a page of its own (the app's /export, #5086): the old address still lands there.
  if (q.get('vy') === 'exportera') return <Redirect to="/export" />
  // A file picked by hand from "Eller välj själv": a bank file or a skattekonto statement is read at once.
  const pickFor = (kind: 'Bankfil' | 'Skattekontoutdrag') => {
    const el = document.createElement('input')
    el.type = 'file'
    el.accept = kind === 'Bankfil' ? '.csv,.ofx,.txt,.xlsx' : '.pdf,.csv,.txt'
    el.onchange = () => {
      const f = el.files?.[0]
      if (f) readFile(kind, f.name)
    }
    el.click()
  }
  const readFile = (kind: string, name: string) => {
    setReading(kind)
    setTimeout(() => {
      act.importFile(kind, name)
      setReading(null)
      toast(`${name} är importerad`, kind === 'SIE' ? 'Räkenskapsår, kontoplan och verifikat följde med.' : 'Raderna finns nu där de hör hemma.')
    }, 1400)
  }
  return (
    <Page title="Import och flytt" help={help}>
      <div className="pa-stack">
        {/* A file: dropped, it opens the import that reads it (the app's ImportDropZone, #5086). */}
        <div className="pa-stack-sm">
          <ImportDrop
            reading={reading}
            onOpen={(kind, name) => {
              if (kind === 'sie') setQ('steg', 'sie')
              else if (kind === 'underlag') setQ('steg', 'underlag')
              else if (kind === 'csv') setQ('steg', 'csv')
              else readFile(kind === 'bank' ? 'Bankfil' : 'Skattekontoutdrag', name)
            }}
          />
          <div className="pa-importpick">
            <span className="pa-xs pa-muted" style={{ fontWeight: 500 }}>Eller välj själv:</span>
            <Btn kind="ghost" onClick={() => setQ('steg', 'sie')}>SIE-fil</Btn>
            <Btn kind="ghost" onClick={() => pickFor('Bankfil')}>Bankfil</Btn>
            <Btn kind="ghost" onClick={() => setQ('steg', 'csv')}>CSV eller Excel</Btn>
            <Btn kind="ghost" onClick={() => pickFor('Skattekontoutdrag')}>Skattekontoutdrag</Btn>
            <Btn kind="ghost" onClick={() => setQ('steg', 'underlag')}>Underlag till importerade verifikat</Btn>
          </div>
        </div>
        <div>
          {/* Another system: a press on the system opens its connect step; Annat system lists them all. */}
          <div className="pa-moverow" onClick={() => { setSys(true); setSysStep(null) }}>
            <p className="pa-moverow-text">
              <span className="pa-strong">Hämta från annat system</span> <span className="pa-muted">Inget ändras i ditt befintliga system.</span>
            </p>
            <span className="pa-moverow-acts">
              {SYSTEMS.slice(0, 5).map((s) => (
                <Btn
                  key={s}
                  onClick={(e) => {
                    e.stopPropagation()
                    act.importFile(s, `Flytt från ${s}`)
                    setSysStep(s)
                    setSys(true)
                  }}
                >
                  {s}
                </Btn>
              ))}
              <Btn kind="ghost" onClick={(e) => { e.stopPropagation(); setSys(true); setSysStep(null) }}>Annat system</Btn>
            </span>
          </div>
          <p className="pa-xs pa-muted" style={{ paddingTop: 12 }}>
            Löpande hämtning från bank, Stripe och webbutik ställer du in under <Link href="/settings/connections" className="pa-link">Kopplingar</Link>.
          </p>
        </div>
        <Section title="Importhistorik">
          {b.ov.imports.length === 0 && !b.demo ? (
            <p className="pa-muted">Inget importerat än.</p>
          ) : (
            <ul className="pa-list">
              {b.ov.imports.map((x, i) => (
                <li key={i} className="pa-li">
                  <span className="pa-xs pa-num pa-muted" style={{ width: 84, flex: 'none' }}>{x.at.slice(0, 10)}</span>
                  <span className="pa-li-main pa-li-title">{x.name}</span>
                  <span className="pa-xs pa-muted">{x.kind}</span>
                </li>
              ))}
              {b.demo && (
                <li className="pa-li">
                  <span className="pa-xs pa-num pa-muted" style={{ width: 84, flex: 'none' }}>2024-01-09</span>
                  <span className="pa-li-main pa-li-title">SIE 4 från förra systemet, ingående balanser 2024</span>
                  <span className="pa-xs pa-muted">SIE</span>
                </li>
              )}
            </ul>
          )}
        </Section>
      </div>
      <Dialog open={sys} onClose={() => setSys(false)} title={sysStep ? `Hämta från ${sysStep}` : 'Hämta från annat system'} foot={sysStep ? <Btn kind="primary" onClick={() => setSys(false)}>Klar</Btn> : undefined}>
        {sysStep ? (
          <div style={{ display: 'grid', gap: 10 }}>
            <p className="pa-strong" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icon name="checkCircle" className="pa-i pa-pos" /> Kopplingen till {sysStep} är klar.
            </p>
            <p className="pa-muted">Räkenskapsår, kontoplan, kunder, leverantörer och verifikat hämtas nu. Agenten säger till under Att göra när allt är på plats.</p>
          </div>
        ) : (
          <div className="pa-list">
            {SYSTEMS.map((s) => (
              <button
                key={s}
                type="button"
                className="pa-li is-link"
                style={{ width: 'calc(100% + 16px)', textAlign: 'left' }}
                onClick={() => {
                  act.importFile(s, `Flytt från ${s}`)
                  setSysStep(s)
                }}
              >
                <span className="pa-li-main pa-li-title">{s}</span>
                <Icon name="chevronRight" className="pa-chev" />
              </button>
            ))}
          </div>
        )}
      </Dialog>
    </Page>
  )
}

/**
 * Exportera, a page of its own as the app's since #5086 (/export, Bokföring › Exportera): the SIE export
 * as a form with its download as the page's primary, on the year picked last; then Komplett arkiv (a
 * ZIP of the books) and Molnsynkronisering. /import?vy=exportera lands here.
 */
export function ExportPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const years = (b.demo ? b.years : [OPEN_YEAR]).slice().reverse()
  const [year, setYear] = useKeptHere<number>('sie-år', years[0], (v) => typeof v === 'number')
  const [archive, setArchive] = useState(false)
  const [cloudOpen, setCloudOpen] = useKeptHere('molnsynk', false)
  const cloud = String(b.settings['cloud-sync'] ?? '')
  const base = b.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'bokforing'
  const saveSie = () => {
    downloadBlob(`${base}_${year}.se`, new Blob([sieBytes(b, year)], { type: 'text/plain' }))
    toast(`SIE-filen för ${year} är nedladdad`, 'Kontoplan, ingående balanser och årets verifikat.')
  }
  const saveArchive = () => {
    const enc = new TextEncoder()
    const csv = (rows: string[]) => enc.encode('\ufeff' + rows.join('\r\n'))
    const vrows = ['Verifikat;Datum;Text;Konto;Debet;Kredit']
    for (const v of b.vouchers) for (const l of v.lines) vrows.push([`V${v.no}`, v.date, `"${v.text.replace(/"/g, "'")}"`, l.a, l.d, l.c].join(';'))
    const irows = ['Faktura;Kund;Fakturadatum;Förfallodatum;Belopp;Status']
    for (const i of b.invoices) if (i.no) irows.push([String(i.no), `"${b.custName(i.cust)}"`, i.date, i.due, i.total, i.state === 'paid' ? 'Betald' : 'Obetald'].join(';'))
    const drows = ['Dokument;Datum;Fil;Verifikat']
    for (const d of b.archive) drows.push([`"${d.title.replace(/"/g, "'")}"`, d.date, `"${d.file}"`, d.v ? d.v.replace(/^V\d{4}-/, 'V') : ''].join(';'))
    const files: [string, Uint8Array][] = [
      ...years.map((y) => [`SIE/${base}_${y}.se`, sieBytes(b, y)] as [string, Uint8Array]),
      ['Rapporter/verifikationslista.csv', csv(vrows)],
      ['Rapporter/kundfakturor.csv', csv(irows)],
      ['Underlag/underlag.csv', csv(drows)],
      ['LAS_MIG.txt', enc.encode(`Komplett arkiv för ${b.name}, skapat ${TODAY}.\r\n\r\nSIE: en SIE 4-fil per räkenskapsår (teckenuppsättning PC8).\r\nRapporter: verifikationslistan och kundfakturorna som CSV för Excel.\r\nUnderlag: vilka dokument som hör till vilket verifikat.${b.demo ? ' Demoföretagets underlag är exempel utan filinnehåll.' : ''}\r\n`)],
    ]
    downloadBlob(`${base}_arkiv_${TODAY}.zip`, zip(files, 'application/zip'))
    setArchive(false)
    toast('Arkivet är nedladdat', `${files.length} filer: SIE för ${years.length === 1 ? 'ett år' : `${years.length} år`}, rapporter och underlagslistan.`)
  }
  return (
    <Page
      title="Exportera"
      help="Ladda ner bokföringen som SIE-fil för revisorn eller för flytt till ett annat system. Komplett arkiv är hela bokföringen som ZIP, med rapporter och alla underlag."
      actions={<Btn kind="primary" size="tb" icon="arrowDownTray" onClick={saveSie}>Ladda ner SIE</Btn>}
    >
      <div className="pa-stack">
        <section id="sie-export" className="pa-form" style={{ maxWidth: 420 }}>
          <h2 className="pa-h3">SIE 4</h2>
          <Field label="Räkenskapsår">
            <select className="pa-select" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </Field>
          <p className="pa-xs pa-muted">Kontoplan, ingående balanser och årets alla verifikat, som revisorn eller ett annat system läser in.</p>
        </section>
        <div>
          <ul className="pa-list">
            <li className="pa-li" id="full-archive">
              <span className="pa-li-icon"><Icon name="archiveBox" /></span>
              <div className="pa-li-main">
                <p className="pa-li-title">Komplett arkiv</p>
                <p className="pa-li-sub">Hela bokföringen som ZIP: SIE, rapporter och alla underlag</p>
              </div>
              <span className="pa-li-acts"><Btn onClick={() => setArchive(true)}>Exportera</Btn></span>
            </li>
            <li className="pa-li">
              <span className="pa-li-icon"><Icon name="arrowPath" /></span>
              <div className="pa-li-main">
                <p className="pa-li-title">Molnsynkronisering</p>
                <p className="pa-li-sub">{cloud ? `Kopplad till ${cloud}. Arkivet säkerhetskopieras varje natt.` : 'Löpande säkerhetskopia av arkivet till Google Drive eller Dropbox'}</p>
              </div>
              <span className="pa-li-acts"><Btn onClick={() => setCloudOpen(!cloudOpen)}>{cloudOpen ? 'Stäng' : 'Öppna'}</Btn></span>
            </li>
          </ul>
          {cloudOpen && (
            <div id="cloud-backup" className="pa-card" style={{ marginTop: 16, padding: 20, display: 'grid', gap: 12 }}>
              {cloud ? (
                <>
                  <p className="pa-strong" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Icon name="checkCircle" className="pa-i pa-pos" /> Kopplad till {cloud}
                  </p>
                  <p className="pa-muted pa-xs">Varje natt sparas en kopia av arkivet i mappen Bokföring.ai: SIE, rapporter och underlag. Senast synkad {dateText(TODAY)}.</p>
                  <div>
                    <Btn
                      kind="ghost"
                      onClick={() => {
                        act.setSetting('cloud-sync', '')
                        toast(`${cloud} är bortkopplad`, 'Kopiorna som redan sparats ligger kvar där.')
                      }}
                    >
                      Koppla från
                    </Btn>
                  </div>
                </>
              ) : (
                <>
                  <p className="pa-muted">Välj var kopiorna ska sparas. Ni loggar in hos tjänsten och ger Bokföring.ai rätt att skriva i en egen mapp, inget annat.</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {['Google Drive', 'Dropbox'].map((x) => (
                      <Btn
                        key={x}
                        onClick={() => {
                          act.setSetting('cloud-sync', x)
                          toast(`Kopplad till ${x}`, 'Den första kopian sparas i natt.')
                        }}
                      >
                        Koppla {x}
                      </Btn>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <Dialog
        open={archive}
        onClose={() => setArchive(false)}
        title="Komplett arkiv"
        narrow
        foot={
          <>
            <Btn kind="ghost" onClick={() => setArchive(false)}>Avbryt</Btn>
            <Btn kind="primary" icon="arrowDownTray" onClick={saveArchive}>Ladda ner ZIP</Btn>
          </>
        }
      >
        <p>Hela bokföringen i en fil: en SIE-fil per räkenskapsår, verifikationslistan och kundfakturorna som CSV, och vilka underlag som hör till vilket verifikat.</p>
      </Dialog>
    </Page>
  )
}

export { cx }

const ASSET_CATS = ['Immateriell', 'Byggnad', 'Markanläggning', 'Förbättringsutgift på annans fastighet', 'Maskin', 'Inventarier', 'Fordon', 'Dator', 'Övriga materiella', 'Mark']

/**
 * Ändra anläggningstillgång, as the app's dialog: the name always; the category, the acquisition and
 * the depreciation are locked once a depreciation is booked (storno it first in the app).
 */
function EditAsset({ a, locked, onClose, onDelete }: { a: Asset | null; locked: (x: Asset) => boolean; onClose: () => void; onDelete: (x: Asset) => void }) {
  const { act } = useStore()
  const toast = useToast()
  const start = () => ({ name: a?.name ?? '', cat: a ? assetCat(a) : 'Inventarier', bought: a?.bought ?? '', cost: String(a?.cost ?? ''), years: String((a?.months ?? 36) / 12), from: a?.start ?? '' })
  const [f, setF] = useKeptHere('ändra-tillgång', start)
  const [was, setWas] = useState(a?.id ?? '')
  if ((a?.id ?? '') !== was) {
    setWas(a?.id ?? '')
    if (a) setF(start())
  }
  if (!a) return null
  const lock = locked(a)
  return (
    <Dialog
      open
      onClose={onClose}
      title="Ändra anläggningstillgång"
      foot={
        <>
          {!lock && <Btn kind="ghost" className="pa-recact pa-recact-del" onClick={() => onDelete(a)}>Ta bort</Btn>}
          <span className="pa-spacer" />
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!f.name.trim()}
            onClick={() => {
              const years = Math.max(1, Math.round(Number(f.years) || 0))
              act.updateAsset(a.id, lock ? { name: f.name.trim() } : { name: f.name.trim(), cat: f.cat, bought: f.bought, cost: Math.round(Number(f.cost) || a.cost), months: years * 12, start: f.from || a.start })
              toast('Tillgången är sparad')
              onClose()
            }}
          >
            Spara
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <Field label="Namn">
          <input className="pa-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
        </Field>
        <Field label="Kategori">
          <select className="pa-select" value={f.cat} disabled={lock} onChange={(e) => setF({ ...f, cat: e.target.value })}>
            {ASSET_CATS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <div className="pa-row2">
          <Field label="Anskaffat">
            <input className="pa-input" type="date" value={f.bought} disabled={lock} onChange={(e) => setF({ ...f, bought: e.target.value })} />
          </Field>
          <Field label="Anskaffningsvärde (kr)">
            <input className="pa-input is-num" inputMode="numeric" value={f.cost} disabled={lock} onChange={(e) => setF({ ...f, cost: e.target.value })} />
          </Field>
        </div>
        <div className="pa-row2">
          <Field label="Avskrivningstid (år)">
            <input className="pa-input is-num" type="number" min={1} max={50} value={f.years} disabled={lock} onChange={(e) => setF({ ...f, years: e.target.value })} />
          </Field>
          <Field label="Tas i bruk" hint={lock ? 'Låses när en avskrivning är bokförd.' : 'Avskrivningen börjar när tillgången kan tas i bruk. Lämna tomt när det är anskaffningsdagen.'}>
            <input className="pa-input" type="month" value={f.from} disabled={lock} onChange={(e) => setF({ ...f, from: e.target.value })} />
          </Field>
        </div>
        {lock && <p className="pa-xs pa-muted">Redan avskrivet belopp är låst eftersom avskrivningar har bokförts i Bokföring.ai. Återför dem (storno) först för att ändra det.</p>}
      </div>
    </Dialog>
  )
}

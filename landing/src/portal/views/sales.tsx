// Försäljning: Fakturor (list, one invoice, the editor), Offerter, Kunder and Artiklar.
import { Suspense, lazy, useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { Icon, type IconName } from '../icons'
import { TODAY, type Customer, type Delivery, type InvLine, type Invoice, type Proforma, type Quote } from '../model'
import { defaultTerms, invNo, invStatus, invTitle, isUnsent, lockRefusal, nextInvoiceNo, pfNo, quoteNo, useStore } from '../store'
import { bookingMode, booksOnSend, mailPayRows, openDocTab } from './invkit'
import { BulkBookConfirm, BulkSendDialog, canBook, canSend } from './invbulk'
import { fileSize, loadSendKit, sendRefusal, type Attach, type SendHow } from './sendhelp'
import { InvoiceSheet, buyerOf, type SheetDoc } from './docs'
import { COUNTRY_LIST, CustomerFields, custNoOf, customerOf, deliveryLines, newForm, noDelivery, validateCustomer, type CustErrors, type CustForm } from './custform'

// The send dialogs and the Mejl tab are a file of their own (views/invsend.tsx), fetched when the demo
// is idle (Portal.tsx) and at the latest when the editor or an invoice opens.
const SendConfirm = lazy(() => loadSendKit().then((m) => ({ default: m.SendConfirm })))
const SendInvoiceDialog = lazy(() => loadSendKit().then((m) => ({ default: m.SendInvoiceDialog })))
const FinalizeDialog = lazy(() => loadSendKit().then((m) => ({ default: m.FinalizeDialog })))
const MailPreview = lazy(() => loadSendKit().then((m) => ({ default: m.MailPreview })))
import { AttnLine, Badge, BulkBar, Btn, DetailPager, Dialog, Empty, Field, KV, Menu, Page, Search, Section, Seg, SplitButton, Table, listBack, rememberList, barRoom, fitting, useBulkSelection, useIsPhone, usePageWidth, useQuery, useToast, type Col, type MenuItem, type SplitOption, type TableSection, type TableSelect, sectionsOf, monthHead, useKeptHere } from '../ui'
import { RegisterMenu } from '../dialogs'
import { addDays, cx, dateText, daysBetween, kr, num } from '../format'

const shortV = (id?: string) => (id ? id.replace(/^V\d{4}-/, 'V') : '')

export function InvoiceStatus({ i }: { i: Invoice }) {
  const s = invStatus(i)
  // A kreditfaktura is Kredit, draft or sent (Ångrad once undone); the invoice it credits Krediterad.
  if (s === 'credit') return i.credit?.undone ? <Badge>Ångrad</Badge> : <Badge tone="bad">Kredit</Badge>
  if (s === 'credited') return <Badge>Krediterad</Badge>
  if (s === 'draft') return <Badge>Utkast</Badge>
  if (s === 'sent' && isUnsent(i)) return <Badge>Ej skickad</Badge>
  if (s === 'overdue') return <Badge tone="warn">Förfallen {-daysBetween(TODAY, i.due)} dgr</Badge>
  if (s === 'paid') return <span className="pa-muted">Betald {i.paid}</span>
  return <span className="pa-muted">Skickad</span>
}

const visible = (i: Invoice) => i.note !== 'deleted'

/** The list's views: the segments, then the Status picker's (the app's Betalda, Proforma, Makulerade). */
type ListView = 'unpaid' | 'overdue' | 'unsent' | 'draft' | 'alla' | 'paid' | 'credit' | 'proforma' | 'cancelled'
const PICKER: { id: ListView; label: string }[] = [
  { id: 'paid', label: 'Betalda' },
  { id: 'credit', label: 'Kredit' },
  { id: 'proforma', label: 'Proforma' },
  { id: 'cancelled', label: 'Makulerade' },
]
/** A row of the list: an invoice, or a proforma drawn as one (pf set). */
type InvRow = Invoice & { pf?: Proforma }
const pfRow = (p: Proforma): InvRow => ({ id: p.id, no: null, cust: p.cust, date: p.date, due: p.due, lines: p.lines, net: p.net, vat: p.vat, total: p.total, state: p.state === 'sent' ? 'sent' : 'draft', by: p.by, note: p.note, pf: p })

/** A proforma's own status (Utkast, Skickad, Makulerad; never overdue), as the app's chips. */
export function ProformaStatus({ p }: { p: Proforma }) {
  if (p.state === 'draft') return <Badge>Utkast</Badge>
  if (p.state === 'cancelled') return <Badge tone="bad">Makulerad</Badge>
  return <span className="pa-muted">Skickad</span>
}
/** A row's status; under Alla a proforma or a självfaktura also carries its type, as the app's badge. */
function RowStatus({ r, kind }: { r: InvRow; kind?: boolean }) {
  const st = r.pf ? <ProformaStatus p={r.pf} /> : <InvoiceStatus i={r} />
  const type = kind ? (r.pf ? 'Proforma' : r.self ? 'Självfaktura' : '') : ''
  return type ? (
    <span className="pa-invstat">
      <Badge tone="outline">{type}</Badge>
      {st}
    </span>
  ) : (
    st
  )
}
const rowNo = (r: InvRow) => (r.pf ? pfNo(r.pf.pf) : invNo(r))

export function InvoicesPage() {
  const { books: b, act } = useStore()
  const [, navigate] = useLocation()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  // Grouped per customer, the customers opened here; every customer starts folded.
  const [openCust, setOpenCust] = useKeptHere<ReadonlySet<string>>('kunder-öppna', () => new Set())
  const f = (q.get('f') ?? 'alla') as ListView
  const all = b.invoices.filter(visible)
  const inYear = all.filter((i) => i.state !== 'paid' || (i.date >= b.from && i.date <= b.to))
  const yearOf = (d: string) => d >= b.from && d <= b.to
  // Proforma shows while Fakturatyper has it on (or while it is the view in use); a proforma is in Alla
  // and under Proforma until it is converted or cancelled, then only under Makulerade.
  const pfOn = b.settings['inv-type-proforma'] !== false
  const pfOpen = b.proformas.filter((p) => p.state !== 'cancelled')
  const pfGone = b.proformas.filter((p) => p.state === 'cancelled')
  // Kreditfakturor: under Kredit, and once undone under Makulerade (Ångrad), as the app's views.
  const credits = all.filter((i) => i.credit && !i.credit.undone)
  const creditsGone = all.filter((i) => i.credit?.undone)
  const counts: Partial<Record<ListView, number>> = {
    unpaid: all.filter((i) => i.state === 'sent').length,
    overdue: all.filter((i) => invStatus(i) === 'overdue').length,
    unsent: all.filter(isUnsent).length,
    draft: all.filter((i) => i.state === 'draft').length,
    paid: all.filter((i) => i.state === 'paid' && yearOf(i.date)).length,
    proforma: pfOpen.length,
    credit: credits.length,
    cancelled: pfGone.length + creditsGone.length,
  }
  const picker = PICKER.filter((v) => (v.id !== 'proforma' || pfOn || f === 'proforma') && (v.id !== 'credit' || credits.length > 0 || f === 'credit'))
  const inPicker = picker.find((v) => v.id === f)
  const viewRows: InvRow[] =
    f === 'unpaid' ? all.filter((i) => i.state === 'sent')
    : f === 'overdue' ? all.filter((i) => invStatus(i) === 'overdue')
    : f === 'unsent' ? all.filter(isUnsent)
    : f === 'draft' ? all.filter((i) => i.state === 'draft')
    : f === 'paid' ? all.filter((i) => i.state === 'paid' && yearOf(i.date))
    : f === 'credit' ? credits
    : f === 'proforma' ? pfOpen.map(pfRow)
    : f === 'cancelled' ? [...pfGone.map(pfRow), ...creditsGone]
    : [...inYear.filter((i) => !i.credit?.undone), ...pfOpen.filter((p) => yearOf(p.date)).map(pfRow)]
  const isDraft = (r: InvRow) => !r.pf && r.state === 'draft'
  const rows = viewRows
    .filter((i) => !search || `${rowNo(i)} ${b.custName(i.cust)} ${i.total}`.toLowerCase().includes(search.toLowerCase()))
    .sort((x, y) => (isDraft(x) && !isDraft(y) ? -1 : isDraft(y) && !isDraft(x) ? 1 : x.date !== y.date ? (x.date < y.date ? 1 : -1) : (y.no ?? 0) - (x.no ?? 0)))
  // The app's columns (invoices/page.tsx): Nr, Kund, Förfaller (right, muted), Belopp, Status. A paid
  // invoice recedes to muted text, as the app's settled row tone; open and overdue keep the ink.
  const due = (i: InvRow) => (i.pf ? (i.pf.state === 'sent' ? i.due : '') : i.state === 'draft' || i.credit ? '' : i.due)
  const cols: Col<InvRow>[] = [
    { key: 'n', label: 'Nr', cell: (i) => (rowNo(i) ? <span className="pa-num">{rowNo(i)}</span> : <span className="pa-muted">·</span>), cls: 'is-nowrap', shrink: true, phone: false },
    { key: 'k', label: 'Kund', cell: (i) => <span className="pa-invcust" title={b.custName(i.cust)}>{b.custName(i.cust)}</span>, cls: 'is-cut', phone: 'title' },
    { key: 'f', label: 'Förfaller', align: 'r', cell: due, cls: 'is-date pa-invdue', phone: false },
    { key: 'b', label: 'Belopp', align: 'r', cell: (i) => <span className={cx('pa-num', i.total < 0 && 'pa-neg')}>{num(i.total)}</span>, cls: 'is-nowrap', phone: 'amount' },
    { key: 's', label: 'Status', cell: (i) => <RowStatus r={i} kind={f === 'alla'} />, cls: 'is-nowrap', phone: 'sub' },
  ]
  const phoneCols: Col<InvRow>[] = [
    { key: 'k', label: 'Kund', cell: (i) => b.custName(i.cust), phone: 'title' },
    { key: 'b', label: 'Belopp', align: 'r', cell: (i) => num(i.total), phone: 'amount' },
    { key: 'p', label: 'Nr', cell: (i) => `${i.pf ? `Proforma ${pfNo(i.pf.pf)}` : i.self || i.no || i.credit ? invTitle(i) : 'Utkast'} · ${i.date}`, phone: 'sub' },
    // The number line already names a proforma or a självfaktura, so a phone row needs no type badge.
    { key: 's', label: 'Status', cell: (i) => <RowStatus r={i} />, phone: 'sub' },
  ]
  const sum = rows.reduce((s, i) => s + i.total, 0)
  // Gruppera, behind Mer at the right of the toolbar as the app's: by status, by customer (one row per
  // customer that folds out, #5069), by month, or none. The choice stays in the address (?group=).
  const g = q.get('group')
  const group: GroupMode = g === 'status' || g === 'customer' || g === 'month' ? g : 'none'
  const sections = invoiceSections(rows, group, b.custName, openCust, (key) =>
    setOpenCust((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    }),
  )
  // Row ticks and the bulk bar, as the app's list: a row is ticked to book it or to send it (a draft
  // or an unpaid invoice); paid ones, proformas, kreditfakturor and självfakturor never. Markera alla
  // takes every one the view holds; a shift-click ticks a range in the order shown.
  const mode = bookingMode(b)
  const tickable = (r: InvRow) => !r.pf && (canBook(r, mode) || canSend(r))
  const shownOrder = sections ? sections.flatMap((x) => x.rows) : rows
  const sel = useBulkSelection('fakturor', shownOrder.filter(tickable).map((r) => r.id))
  const [bulk, setBulk] = useState<null | 'book' | 'send'>(null)
  const ticked = shownOrder.filter((r) => sel.ids.has(r.id))
  const toBook = ticked.filter((r) => canBook(r, mode))
  const toSend = ticked.filter(canSend)
  const select: TableSelect<InvRow> = {
    sel,
    can: tickable,
    label: () => 'Välj faktura',
    foldLabel: (x) => `Välj alla fakturor till ${x.fold?.name || 'Saknas'}`,
  }
  return (
    <Page title="Fakturor" actions={<NewInvoiceButton mode={String(b.settings['mode-invoices'] ?? 'faktura')} onMode={(k) => act.setSetting('mode-invoices', k)} settings={b.settings} go={navigate} />}>
      <div className="pa-toolbar">
        <Seg
          label="Visa"
          items={[
            { id: 'unpaid', label: 'Obetalda', count: counts.unpaid },
            { id: 'overdue', label: 'Förfallna', count: counts.overdue },
            // Ej skickade only while something is made and not sent (a converted proforma), or in use.
            ...(counts.unsent || f === 'unsent' ? [{ id: 'unsent' as const, label: 'Ej skickade', count: counts.unsent }] : []),
            { id: 'draft', label: 'Utkast', count: counts.draft },
            { id: 'alla', label: 'Alla' },
          ]}
          value={f}
          onChange={(v) => setQ('f', v === 'alla' ? null : v)}
        />
        {/* The rest of the views behind Status, as the app's picker; in use, it names the view and its count. */}
        <Menu
          label="Filtrera på status"
          className={cx('pa-btn is-outline pa-statuspick', inPicker && 'is-on')}
          width={200}
          trigger={<>{inPicker ? `${inPicker.label} · ${counts[inPicker.id] ?? 0}` : 'Status'} <Icon name="chevronDown" className="pa-chev" /></>}
          items={picker.map((v) => ({ label: v.label, on: f === v.id, onSelect: () => setQ('f', v.id) }))}
        />
        <span className="pa-spacer" />
        <Search value={search} onChange={setSearch} placeholder="Sök fakturor" />
        <Menu
          label="Mer, gruppera fakturor"
          className="pa-btn is-outline"
          align="end"
          width={224}
          trigger={<>Mer <Icon name="chevronDown" className="pa-chev" /></>}
          items={[
            // The rare ways out of the list first, as the app's Mer: Återkommande faktura while the
            // type is on in Inställningar › Fakturor.
            ...(b.settings['inv-type-recurring'] !== false ? [{ label: 'Återkommande faktura', icon: 'arrowPathRoundedSquare' as const, href: '/invoices/recurring' }] : []),
            // Dröjsmålsränta as soon as an invoice is past its due date, paid or not, as the app's.
            ...(all.some((i) => i.state !== 'draft' && !i.lateInterest && i.due < TODAY) ? [{ label: 'Dröjsmålsränta', icon: 'percentBadge' as const, href: '/invoices/late-payment-interest' }] : []),
            ...(b.settings['inv-type-recurring'] !== false || all.some((i) => i.state !== 'draft' && i.due < TODAY) ? ['sep' as const] : []),
            { heading: 'Gruppera' },
            ...GROUP_MODES.map((m) => ({ label: GROUP_LABEL[m], on: group === m, onSelect: () => setQ('group', m === 'none' ? null : m) })),
          ]}
        />
      </div>
      {all.length === 0 && b.proformas.length === 0 ? (
        <Empty icon="documentText" title="Din första faktura tar två minuter." text="Skicka med ett mejl, och betalningen matchas mot fakturan när den kommer in.">
          <Btn kind="primary" href="/invoices/new">Skapa faktura</Btn>
        </Empty>
      ) : (
        <ResponsiveTable
          rows={rows}
          cols={cols}
          phoneCols={phoneCols}
          onRow={(i) => {
            rememberList('invoices', rows.map((x) => x.id))
            navigate(`/invoices/${i.id}`)
          }}
          empty={<Empty icon="documentText" title="Inga fakturor i denna kategori" text="Prova att byta flik för att se fler fakturor." />}
          foot={rows.length > 0 ? <><td colSpan={3}>{rows.length} fakturor</td><td className="is-r pa-num">{num(sum)}</td><td /></> : undefined}
          rowClass={(i) => (i.state === 'paid' || i.state === 'credited' || i.credit?.undone || i.pf?.state === 'cancelled' ? 'is-settled' : undefined)}
          sections={sections}
          select={select}
        />
      )}
      <BulkBar sel={sel} label={(n) => (n === 1 ? 'faktura vald' : 'fakturor valda')} selectAll={`Markera alla (${shownOrder.filter(tickable).length})`}>
        {toBook.length > 0 && (
          <Btn kind="primary" onClick={() => setBulk('book')}>
            {mode === 'send' ? `Bokför och markera som skickade (${toBook.length})` : `Bokför (${toBook.length})`}
          </Btn>
        )}
        {toSend.length > 0 && (
          <Btn kind={toBook.length > 0 ? 'outline' : 'primary'} onClick={() => setBulk('send')}>
            {mode === 'send' && toSend.every((r) => r.state === 'draft') ? `Bokför och skicka (${toSend.length})` : `Skicka (${toSend.length})`}
          </Btn>
        )}
      </BulkBar>
      {bulk === 'book' && <BulkBookConfirm open ids={toBook.map((r) => r.id)} onClose={() => setBulk(null)} onDone={(done) => sel.deselect(done)} />}
      {bulk === 'send' && <BulkSendDialog open ids={toSend.map((r) => r.id)} onClose={() => setBulk(null)} onDone={(done) => sel.deselect(done)} />}
    </Page>
  )
}

/**
 * Ny faktura, as the app's invoice list: a split button whose face is the way last used. The caret
 * lists a plain faktura and, as Inställningar › Fakturor › Fakturatyper has them on, a proforma, an
 * återkommande faktura and a självfaktura from a customer.
 */
function NewInvoiceButton({ mode, onMode, settings, go }: { mode: string; onMode: (k: string) => void; settings: Record<string, string | boolean>; go: (to: string) => void }) {
  const on = (k: string) => settings[k] !== false
  const options: SplitOption[] = [
    { key: 'faktura', label: 'Ny faktura', icon: 'plus', description: 'Vanlig kundfaktura', onSelect: () => go('/invoices/new') },
    ...(on('inv-type-proforma') ? [{ key: 'proforma', label: 'Ny proformafaktura', icon: 'document' as const, description: 'Förhandsfaktura som inte bokförs och kan bli en riktig faktura', onSelect: () => go('/invoices/new?type=proforma') }] : []),
    ...(on('inv-type-recurring') ? [{ key: 'aterkommande', label: 'Återkommande faktura', icon: 'arrowPathRoundedSquare' as const, description: 'Skapas automatiskt, till exempel varje månad', onSelect: () => go('/invoices/recurring') }] : []),
    ...(on('inv-type-self') ? [{ key: 'sjalvfaktura', label: 'Självfaktura', icon: 'documentArrowUp' as const, description: 'Registrera en självfaktura från din kund', onSelect: () => go('/invoices/new?type=self_billed') }] : []),
  ]
  return <SplitButton mode={mode} onMode={onMode} options={options} />
}

/** A table whose phone layout is set separately (fewer, merged columns). */
export function ResponsiveTable<T>({ rows, cols, phoneCols, onRow, empty, foot, sections, rowClass, select }: { rows: T[]; cols: Col<T>[]; phoneCols: Col<T>[]; onRow?: (r: T) => void; empty?: React.ReactNode; foot?: React.ReactNode; sections?: TableSection<T>[]; rowClass?: (r: T) => string | undefined; select?: TableSelect<T> }) {
  const phone = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches
  return <Table rows={rows} cols={phone ? phoneCols : cols} rowKey={(r) => (r as { id: string }).id} onRow={onRow} empty={empty} foot={phone ? undefined : foot} sections={sections} rowClass={rowClass} select={select} />
}

const GROUP_MODES = ['status', 'customer', 'month', 'none'] as const
type GroupMode = (typeof GROUP_MODES)[number]
const GROUP_LABEL: Record<GroupMode, string> = { status: 'Status', customer: 'Kund', month: 'Månad', none: 'Ingen gruppering' }

/** The invoice list in the app's sections (invoices/page.tsx): status in its fixed order (headers only
 *  when there is more than one), customers by name as fold rows with their count and sum, months newest
 *  first. Rows keep the list's order inside each section. */
function invoiceSections(rows: InvRow[], mode: GroupMode, custName: (id: string) => string, open: ReadonlySet<string>, toggle: (key: string) => void): TableSection<InvRow>[] | undefined {
  if (mode === 'none' || rows.length === 0) return undefined
  if (mode === 'customer')
    return sectionsOf(rows, (i) => i.cust, (a, c) => custName(a).localeCompare(custName(c), 'sv'), (key, list) => ({
      head: null,
      fold: { open: open.has(key), onToggle: () => toggle(key), name: custName(key), count: list.length, sum: num(list.reduce((s, i) => s + i.total, 0)) },
    }))
  if (mode === 'month') return sectionsOf(rows, (i) => i.date.slice(0, 7), (a, c) => c.localeCompare(a), (key, list) => ({ head: `${monthHead(key)} (${list.length})` }))
  const STATUS_LABEL: Record<string, string> = { drafts: 'Utkast', awaiting: 'Väntar på betalning', settled: 'Betalda och avslutade' }
  // A proforma is never owed: it falls under Betalda och avslutade, as the app's.
  const sections = sectionsOf(rows, (i) => (i.pf ? 'settled' : i.state === 'draft' ? 'drafts' : i.state === 'sent' ? 'awaiting' : 'settled'), ['drafts', 'awaiting', 'settled'], (key, list) => ({ head: `${STATUS_LABEL[key]} (${list.length})` }))
  return sections.length > 1 ? sections : undefined
}

// ---------------------------------------------------------------- one invoice

export function InvoicePage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  // The page's send dialog (e-post or by hand) and, on a draft, Skapa utan att skicka's dialog.
  const [sendHow, setSendHow] = useState<'email' | 'manual' | null>(null)
  const [finalizing, setFinalizing] = useState(false)
  const [bookAsk, setBookAsk] = useState(false)
  const [uncreditOpen, setUncreditOpen] = useState(false)
  const [probe, pageW] = usePageWidth()
  const phone = useIsPhone()
  useEffect(() => void loadSendKit(), [])
  const [QuoteDocPart, quoteReady] = useFilePart(() => QuotesFile?.QuotePage, QuoteDoc)
  const [CreditDocPart, creditReady] = useFilePart(() => CreditFile?.CreditNotePage, CreditDoc)
  const inv = b.invoices.find((i) => i.id === id)
  // A proforma has its own page under the same address, as the app's.
  const pfDoc = inv ? undefined : b.proformas.find((x) => x.id === id)
  if (pfDoc) return <ProformaPage p={pfDoc} />
  // So has an offert, as the app's.
  const qDoc = inv ? undefined : b.quotes.find((x) => x.id === id)
  if (qDoc)
    return quoteReady ? (
      <QuoteDocPart />
    ) : (
      <Suspense fallback={<Page title={`Offert ${quoteNo(qDoc.no)}`} parent={{ label: 'Offerter', href: '/quotes' }}>{null}</Page>}>
        <QuoteDocPart />
      </Suspense>
    )
  // A kreditfaktura has its own page, as the app's (Kredit, Krediterar, its send and refund).
  if (inv?.credit)
    return creditReady ? (
      <CreditDocPart />
    ) : (
      <Suspense fallback={<Page title={invTitle(inv)} parent={{ label: 'Fakturor', href: '/invoices' }}>{null}</Page>}>
        <CreditDocPart />
      </Suspense>
    )
  if (!inv || !visible(inv))
    return (
      <Page title="Fakturan hittades inte" parent={{ label: 'Fakturor', href: '/invoices' }}>
        <Empty icon="documentText" title="Fakturan hittades inte" text="Den kan ha tagits bort, eller så hör den till ett annat företag.">
          <Btn href="/invoices">Till fakturorna</Btn>
        </Empty>
      </Page>
    )
  const c = b.customers.find((x) => x.id === inv.cust)
  const s = invStatus(inv)
  const v = b.voucher(inv.v)
  const pv = b.voucher(inv.pv)
  const copy = () => {
    const nid = act.saveInvoice({ cust: inv.cust, date: TODAY, due: addDays(TODAY, c?.terms ?? defaultTerms(b)), lines: inv.lines, note: inv.note, yourRef: inv.yourRef })
    toast('Fakturan är kopierad', 'Ett nytt utkast är öppet.')
    navigate(`/invoices/new?id=${nid}`)
  }
  const fromPf = inv.fromPf ? b.proformas.find((x) => x.id === inv.fromPf) : undefined
  const books = booksOnSend(b)
  const mode = bookingMode(b)
  // Bokför afterwards, as the app's canBookAfterwards: a sent faktura with no verifikat under
  // faktureringsmetoden (Registrera först), on its Bokföring row and in the "..." menu.
  const canBookAfterwards = !inv.self && !inv.v && (s === 'sent' || s === 'overdue') && !isUnsent(inv) && mode !== 'cash'
  const bookDay = inv.date > TODAY ? TODAY : inv.date
  // Skapa kreditfaktura, as the app's: a sent, overdue or paid invoice of ours with no kreditfaktura yet.
  const creditNote = b.invoices.filter((x) => x.credit?.of === inv.id).sort((x, y) => (x.credit?.undone ? 1 : 0) - (y.credit?.undone ? 1 : 0))[0]
  const canCredit = !inv.self && !inv.creditUndone && (inv.state === 'sent' || inv.state === 'paid') && !isUnsent(inv) && !(creditNote && !creditNote.credit?.undone)
  const nextV = Math.max(0, ...b.vouchers.filter((x) => x.y === Number(bookDay.slice(0, 4))).map((x) => x.no)) + 1
  const bookNow = () => {
    setBookAsk(false)
    const why = lockRefusal(b, bookDay)
    if (why) return toast('Kunde inte bokföra', why, { bad: true })
    if (act.bookInvoice(inv.id)) toast('Fakturan bokförd', 'Verifikationen har skapats.')
    else toast('Kunde inte bokföra', 'Fakturan kunde inte bokföras. Försök igen.', { bad: true })
  }
  const isDraft = inv.state === 'draft'
  // The way this invoice goes out, as the app's editor primary: e-post when the customer has an
  // address, else by hand. On a draft the face is that way, or Skapa utan att skicka when that was the
  // last one used here (the app's create_mode); the caret lists the others, a blocked one with why.
  const way: 'email' | 'manual' = c?.email ? 'email' : 'manual'
  const startSend = (how: 'email' | 'manual') => {
    const refusal = sendRefusal(b, inv, how)
    if (refusal && !inv.v) return toast('Fakturan kan inte skickas än', refusal, { bad: true })
    setSendHow(how)
  }
  const sent = (how: 'email' | 'manual', files: Attach[] = []) => {
    const willBook = books && !inv.v
    if (isDraft) {
      const no = act.sendInvoice(inv.id, how, files)
      if (how === 'manual') printInvoice(inv.id)
      toast(willBook ? 'Skickad och bokförd' : how === 'email' ? 'Skickad' : 'Faktura markerad som skickad', how === 'email' ? `Faktura ${no} har skickats till ${c?.email ?? 'kunden'}.` : `Faktura ${no} öppnas som PDF, att skicka själv.`)
    } else {
      act.sendIssued(inv.id, how, files)
      if (how === 'manual') printInvoice(inv.id)
      toast(willBook ? 'Skickad och bokförd' : how === 'email' ? 'Skickad' : 'Faktura markerad som skickad', how === 'email' ? `Fakturan har skickats till ${c?.email ?? 'kunden'}.` : 'Den öppnas som PDF, att skicka själv.')
    }
  }
  // On a phone the bar keeps its title beside the button: the editor's shorter words for the same sends.
  const draftOptions: SplitOption[] = [
    { key: 'email', label: phone ? (books ? 'Skicka och bokför' : 'Skicka') : books ? 'Skicka via e-post och bokför' : 'Skicka via e-post', icon: 'paperAirplane', disabled: !c?.email, description: c?.email ? undefined : 'Kunden saknar e-postadress.', onSelect: () => startSend('email') },
    { key: 'manual', label: books && !phone ? 'Markera som skickad och bokför' : 'Markera som skickad', icon: 'paperAirplane', onSelect: () => startSend('manual') },
    { key: 'create', label: 'Skapa utan att skicka', icon: 'documentText', onSelect: () => setFinalizing(true) },
  ]
  const draftFace = b.settings['mode-draftsend'] === 'create' ? 'create' : way
  // Redigera stays beside the split button while it fits; on a narrow bar it folds into "...".
  const editFits = fitting([{ label: 'Redigera', icon: 'pencilSquare' }], barRoom(pageW, (draftOptions.find((o) => o.key === draftFace) ?? draftOptions[0]).label) + 40) > 0
  return (
    <Page
      title={isDraft ? 'Fakturautkast' : invTitle(inv)}
      parent={{ label: 'Fakturor', href: listBack('invoices', inv.id, '/invoices') }}
      pager={<DetailPager list="invoices" base="/invoices" id={inv.id} keyboard={!sendHow && !finalizing && !bookAsk && !uncreditOpen} />}
      meta={<InvoiceStatus i={inv} />}
      actions={
        isDraft ? (
          <>
            {editFits && (
              <Btn size="tb" icon="pencilSquare" href={`/invoices/new?id=${inv.id}`}>
                Redigera
              </Btn>
            )}
            <SplitButton key={`${inv.id}|${draftFace}|${!!c?.email}`} options={draftOptions} mode={draftFace} onMode={(k) => act.setSetting('mode-draftsend', k === 'create' ? 'create' : 'send')} />
            <Menu
              label="Fler alternativ"
              className="pa-btn is-ghost is-icon is-tb"
              align="end"
              trigger={<Icon name="ellipsisHorizontal" />}
              items={[
                ...(editFits ? [] : [{ label: 'Redigera', icon: 'pencilSquare' as const, href: `/invoices/new?id=${inv.id}` }]),
                { label: 'Förhandsgranska', icon: 'eye', onSelect: () => printInvoice(inv.id, false) },
                { label: 'Ladda ner utkast', icon: 'arrowDownTray', sub: 'Stämplas UTKAST: inte en giltig faktura', onSelect: () => printInvoice(inv.id) },
                { label: 'Kopiera faktura', icon: 'square2Stack', onSelect: copy },
                'sep',
                {
                  label: 'Ta bort utkastet',
                  icon: 'trash',
                  danger: true,
                  onSelect: () => {
                    act.deleteDraft(inv.id)
                    toast('Utkast borttaget')
                    navigate('/invoices')
                  },
                },
              ]}
            />
          </>
        ) : (
        <>
          {s === 'overdue' && !inv.self && !b.ov.reminders[inv.id] && (
            <Btn size="tb" className="pa-hide-phone" onClick={() => { act.remind(inv.id); toast(`Påminnelse skickad till ${c?.email ?? 'kunden'}`) }}>
              Skicka påminnelse
            </Btn>
          )}
          {/* Made but not sent (a converted proforma, Skapa utan att skicka): the send is the one primary,
              as the app's unsent invoice, and opens the send dialog the customer's way. */}
          {isUnsent(inv) && (
            <Btn kind="primary" size="tb" icon="paperAirplane" onClick={() => startSend(way)}>
              {way === 'email'
                ? books && !inv.v ? (phone ? 'Skicka och bokför' : 'Skicka via e-post och bokför') : phone ? 'Skicka' : 'Skicka via e-post'
                : books && !inv.v && !phone ? 'Markera som skickad och bokför' : 'Markera som skickad'}
            </Btn>
          )}
          {(s === 'sent' || s === 'overdue') && !isUnsent(inv) && (
            <Btn kind="primary" size="tb" onClick={() => { const pvid = act.markPaid(inv.id); toast('Fakturan är markerad som betald', `Inbetalningen är bokförd som ${shortV(pvid)}.`) }}>
              Markera som betald
            </Btn>
          )}
          <Menu
            label="Fler alternativ"
            className="pa-btn is-ghost is-icon is-tb"
            align="end"
            trigger={<Icon name="ellipsisHorizontal" />}
            // A självfaktura is the customer's document: no copy, PDF or reminder of ours.
            items={[
              // The page's actions live in this menu, so booking a sent invoice is here too (the app's PH 244).
              ...(canBookAfterwards ? [{ label: 'Bokför', icon: 'documentCheck' as const, onSelect: () => setBookAsk(true) }, 'sep' as const] : []),
              ...(canCredit ? [{ label: 'Skapa kreditfaktura', icon: 'receiptRefund' as const, href: `/invoices/${inv.id}/credit` }] : []),
              ...(inv.state === 'credited' ? [{ label: 'Ångra kreditering', icon: 'arrowUturnLeft' as const, sub: 'Om kreditfakturan inte har lämnats till kunden', onSelect: () => setUncreditOpen(true) }] : []),
              ...(inv.self
                ? []
                : [
                    { label: 'Kopiera faktura', icon: 'square2Stack' as const, onSelect: copy },
                    { label: 'Ladda ner PDF', icon: 'arrowDownTray' as const, onSelect: () => { printInvoice(inv.id); } },
                    ...(isUnsent(inv) && way === 'email' ? [{ label: 'Markera som skickad', icon: 'paperAirplane' as const, sub: 'Använd om du redan skickat fakturan på annat sätt (post, annat system)', onSelect: () => startSend('manual') }] : []),
                    ...(s === 'overdue' ? [{ label: 'Skicka påminnelse', icon: 'bellAlert' as const, onSelect: () => { act.remind(inv.id); toast(`Påminnelse skickad till ${c?.email ?? 'kunden'}`) } }] : []),
                  ]),
              ...(v ? [{ label: 'Visa verifikation', icon: 'bookOpen' as const, href: `/bookkeeping/${v.id}` }] : []),
            ]}
          />
        </>
        )
      }
    >
      <div ref={probe} className="pa-so-probe" aria-hidden />
      <div className="pa-stack">
        <section style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h2 className="pa-h">{b.custName(inv.cust)}</h2>
            <p className="pa-muted">
              Skapad {dateText(inv.date)}
              {inv.sentAt && ` · Skickad ${dateText(inv.sentAt)}`}
              {b.ov.reminders[inv.id] && ' · Påminnelse skickad i dag'}
            </p>
          </div>
          <p className="pa-display" style={{ fontSize: 32, lineHeight: '40px' }}>{kr(inv.total)}</p>
        </section>
        <div className="pa-two">
          <div className="pa-stack">
            <Section title="Fakturarader">
              <LinesTable lines={inv.lines} net={inv.net} vat={inv.vat} total={inv.total} totalLabel={inv.self ? 'Totalt' : undefined} />
            </Section>
            {inv.note && (
              <Section title="Anteckningar">
                <p>{inv.note}</p>
              </Section>
            )}
            {inv.files && inv.files.length > 0 && (
              <Section title="Bilagor" action={<span className="pa-xs pa-muted">Skickades med fakturans mejl</span>}>
                <ul className="pa-attach-list">
                  {inv.files.map((f) => (
                    <li key={`${f.arkiv ?? ''}:${f.name}`}>
                      <Icon name="documentText" />
                      <span className="pa-attach-name" title={f.name}>{f.name}</span>
                      <span className="pa-attach-size">{fileSize(f.size)}</span>
                    </li>
                  ))}
                </ul>
                <p className="pa-xs pa-muted" style={{ marginTop: 8 }}>Sparas tillsammans med fakturan enligt bokföringslagen och kan inte längre tas bort.</p>
              </Section>
            )}
          </div>
          <div className="pa-stack">
            <Section title="Kund">
              <KV left rows={[['Namn', c?.name ?? ''], ['Org.nr', c?.org ?? ''], ['E-post', c?.email ?? ''], ['Ort', c?.city ?? ''], ['Er referens', c?.ref ?? '']]} />
            </Section>
            <Section title="Detaljer">
              <KV
                left
                rows={[
                  ...(inv.self
                    ? [['Fakturanummer (kundens)', inv.self.no] as [string, React.ReactNode], ...(inv.self.ref ? [['Avtalsreferens', inv.self.ref] as [string, React.ReactNode]] : [])]
                    : []),
                  ['Fakturadatum', inv.date],
                  ['Förfallodatum', inv.due],
                  ...(inv.self
                    ? []
                    : [
                        ['Valuta', 'SEK'] as [string, React.ReactNode],
                        ['Vår referens', inv.ourRef ?? (inv.by === 'Claude' || inv.by === 'ChatGPT' ? `${inv.by} för ${b.user.name}` : inv.by)] as [string, React.ReactNode],
                        ...(inv.yourRef ? [['Er referens', inv.yourRef] as [string, React.ReactNode]] : []),
                      ]),
                  ...(fromPf ? [['Konverterad från', <Link key="pf" href={`/invoices/${fromPf.id}`} className="pa-link">Proforma {pfNo(fromPf.pf)}</Link>] as [string, React.ReactNode]] : []),
                  ...(creditNote
                    ? [[
                        'Kreditfaktura',
                        <span key="kr">
                          <Link href={`/invoices/${creditNote.id}`} className="pa-link">{creditNote.credit?.no}</Link>
                          {creditNote.credit?.undone ? ' · Ångrad' : !creditNote.sentAt ? ' · Utkast' : ''}
                        </span>,
                      ] as [string, React.ReactNode]]
                    : []),
                  [
                    'Bokföring',
                    v ? (
                      <Link href={`/bookkeeping/${v.id}`} className="pa-link">Visa verifikation V{v.no}</Link>
                    ) : canBookAfterwards ? (
                      <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
                        <span className="pa-muted">{mode === 'defer' ? 'Ej bokförd ännu: fakturor bokförs i ett separat steg' : 'Ej bokförd ännu'}</span>
                        <Btn onClick={() => setBookAsk(true)}>Bokför</Btn>
                      </span>
                    ) : mode === 'defer' ? 'Ej bokförd ännu: fakturor bokförs i ett separat steg' : books ? 'Bokförs när den skickas' : 'Bokförs när betalningen kommer',
                  ],
                  ...(inv.order ? [['Kundorder', <Link key="o" href={`/sales-orders/${inv.order.id}`} className="pa-link">Öppna kundordern</Link>] as [string, React.ReactNode]] : []),
                  ...(inv.payLink ? [['Betallänk', <a key="l" href={inv.payLink} target="_blank" rel="noopener noreferrer" className="pa-link">{inv.payLink.replace(/^https:\/\//i, '')}</a>] as [string, React.ReactNode]] : []),
                ]}
              />
            </Section>
            {s === 'paid' && (
              <Section title="Betalning">
                <KV left rows={[['Betalt', inv.paid ?? ''], ['Återstår', '0'], ['Verifikat', pv ? <Link href={`/bookkeeping/${pv.id}`} className="pa-link">V{pv.no}</Link> : '']]} />
              </Section>
            )}
          </div>
        </div>
      </div>
      <Suspense fallback={null}>{uncreditOpen && <UncreditDialog id={inv.id} onClose={() => setUncreditOpen(false)} />}</Suspense>
      <Dialog
        open={bookAsk}
        onClose={() => setBookAsk(false)}
        title="Bokför faktura"
        narrow
        enter={bookNow}
        enterAll="primary"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setBookAsk(false)}>Avbryt</Btn>
            <Btn kind="primary" onClick={bookNow}>Bokför</Btn>
          </>
        }
      >
        <p>Bokförs som verifikat V{nextV}: faktura {invNo(inv)}, {kr(inv.total)}. Verifikatet kan inte ändras i efterhand, bara rättas eller stornas.</p>
      </Dialog>
      <Suspense fallback={null}>{sendHow && <SendInvoiceDialog key={`${inv.id}-${sendHow}`} open onClose={() => setSendHow(null)} how={sendHow} inv={inv} onConfirm={(files) => sent(sendHow, files)} />}</Suspense>
      <Suspense fallback={null}>{finalizing && (
        <FinalizeDialog
          open
          inv={inv}
          onClose={() => setFinalizing(false)}
          onConfirm={() => {
            const no = act.sendInvoice(inv.id, 'create')
            toast('Faktura skapad', `Faktura ${no} har skapats.`)
          }}
        />
      )}</Suspense>
    </Page>
  )
}

/**
 * A proforma's own page, as the app's: Proforma PF-001 with its status; Redigera while a draft,
 * Förhandsgranska, Skicka via e-post (or Markera som skickad), and Konvertera till faktura as the
 * primary until it is cancelled; Skapa order, Ladda ner PDF and Makulera under "...".
 */
function ProformaPage({ p }: { p: Proforma }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [probe, pageW] = usePageWidth()
  const c = b.customers.find((x) => x.id === p.cust)
  const no = pfNo(p.pf)
  const preview = (print = true) => printInvoice(p.id, print)
  const send = () => {
    act.sendProforma(p.id)
    toast('Skickad', `Fakturan har skickats till ${c?.email ?? 'kunden'}`)
  }
  const markSent = () => {
    act.sendProforma(p.id)
    preview()
    toast('Markerad som skickad')
  }
  const convert = () => {
    const r = act.convertProforma(p.id)
    if (!r) {
      toast('Konvertering misslyckades', 'Kunde inte skapa fakturan från dokumentet', { bad: true })
      return
    }
    toast('Konverterad till faktura', `Faktura ${r.no} har skapats`)
    navigate(`/invoices/${r.id}`)
  }
  const toOrder = () => {
    const r = act.proformaToOrder(p.id)
    if (!r) {
      toast('Kunde inte skapa ordern', undefined, { bad: true })
      return
    }
    toast('Kundorder skapad', `Kundorder OR-${r.no} har skapats`)
    navigate(`/sales-orders/${r.id}`)
  }
  const live = p.state !== 'cancelled'
  type A = { label: string; icon?: IconName; run: () => void }
  const outline: A[] = [
    ...(p.state === 'draft' ? [{ label: 'Redigera', icon: 'pencilSquare' as const, run: () => navigate(`/invoices/new?type=proforma&id=${p.id}`) }] : []),
    { label: 'Förhandsgranska', icon: 'eye', run: () => preview(false) },
    ...(p.state === 'draft' ? [c?.email ? { label: 'Skicka via e-post', icon: 'paperAirplane' as const, run: send } : { label: 'Markera som skickad', run: markSent }] : []),
  ]
  // As many outline actions as fit beside the title stay in the bar; the rest fold into "...".
  const shown = fitting(outline, barRoom(pageW, live ? 'Konvertera till faktura' : null))
  return (
    <Page
      title={`Proforma ${no}`}
      parent={{ label: 'Fakturor', href: '/invoices' }}
      meta={<ProformaStatus p={p} />}
      actions={
        <>
          {outline.slice(0, shown).map((a) => (
            <Btn key={a.label} size="tb" icon={a.icon} onClick={a.run}>{a.label}</Btn>
          ))}
          {live && <Btn kind="primary" size="tb" onClick={convert}>Konvertera till faktura</Btn>}
          <Menu
            label="Fler alternativ"
            className="pa-btn is-ghost is-icon is-tb"
            align="end"
            trigger={<Icon name="ellipsisHorizontal" />}
            items={[
              ...outline.slice(shown).map((a) => ({ label: a.label, icon: a.icon, onSelect: a.run })),
              ...(live ? [{ label: 'Skapa order', icon: 'clipboardDocumentList' as const, onSelect: toOrder }] : []),
              { label: 'Ladda ner PDF', icon: 'arrowDownTray', onSelect: () => preview() },
              ...(live
                ? [
                    'sep' as const,
                    { label: 'Makulera', danger: true, onSelect: () => { act.cancelProforma(p.id); toast('Uppdaterad', 'Fakturan är nu markerad som makulerad') } },
                  ]
                : []),
            ]}
          />
        </>
      }
    >
      <div ref={probe} className="pa-so-probe" aria-hidden />
      <div className="pa-stack">
        <section style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h2 className="pa-h">{b.custName(p.cust)}</h2>
            <p className="pa-muted">
              Skapad {dateText(p.date)}
              {p.sentAt && ` · Skickad ${dateText(p.sentAt)}`}
            </p>
          </div>
          <p className="pa-display" style={{ fontSize: 32, lineHeight: '40px' }}>{kr(p.total)}</p>
        </section>
        <div className="pa-two">
          <div className="pa-stack">
            <Section title="Fakturarader">
              <LinesTable lines={p.lines} net={p.net} vat={p.vat} total={p.total} totalLabel="Totalt" />
            </Section>
            {p.note && (
              <Section title="Anteckningar">
                <p style={{ whiteSpace: 'pre-wrap' }}>{p.note}</p>
              </Section>
            )}
          </div>
          <div className="pa-stack">
            <Section title="Kund">
              <KV left rows={[['Namn', c?.name ?? ''], ['Org.nr', c?.org ?? ''], ['E-post', c?.email ?? ''], ['Ort', c?.city ?? ''], ['Er referens', c?.ref ?? '']]} />
            </Section>
            <Section title="Detaljer">
              <KV left rows={[['Fakturadatum', p.date], ['Förfallodatum', p.due], ['Valuta', 'SEK'], ['Vår referens', p.by]]} />
            </Section>
          </div>
        </div>
      </div>
    </Page>
  )
}

export function LinesTable({ lines, net, vat, total, totalLabel = 'Att betala' }: { lines: InvLine[]; net: number; vat: number; total: number; totalLabel?: string }) {
  return (
    <div className="pa-tablewrap">
      <table className="pa-table">
        <thead>
          <tr>
            <th>Beskrivning</th>
            <th className="is-r">Antal</th>
            <th className="pa-hide-phone">Enhet</th>
            <th className="is-r pa-hide-phone">à-pris</th>
            <th className="is-r">Summa</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td className="is-strong">{l.text}</td>
              <td className="is-r">{num(l.qty)}</td>
              <td className="pa-hide-phone">{l.unit}</td>
              <td className="is-r pa-hide-phone">{num(l.price)}</td>
              <td className="is-r">{num(l.qty * l.price)}</td>
            </tr>
          ))}
          {/* The sums under the Summa column: on a phone (three columns) the label takes the first two. */}
          {([['Delsumma', num(net), 'pa-muted'], ['Moms 25 %', num(vat), 'pa-muted'], [totalLabel, kr(total), '']] as const).map(([label, value, tone], k) => (
            <tr key={label} className={k === 2 ? 'is-sum' : undefined}>
              <td colSpan={3} className="pa-hide-phone" />
              <td className={cx(tone, 'pa-hide-phone')}>{label}</td>
              <td className={cx(tone, 'pa-only-phone')} colSpan={2}>{label}</td>
              <td className="is-r">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Ladda ner PDF: the invoice as its PDF prints it, with Inställningar › Fakturor's look and
 *  Företagsuppgifter, in a tab of its own (/invoices/:id/pdf) whose print dialog saves it as PDF.
 *  Förhandsgranska opens the same tab without the dialog. */
export function printInvoice(id: string, print = true) {
  openDocTab(`/invoices/${id}/pdf${print ? '?utskrift=1' : ''}`)
}

/**
 * Antal and à-pris on an invoice row, as the app's RowNumberInput (#5161): a text field read with a
 * decimal comma (or point) whatever the browser's language, which keeps what is typed while it has
 * the focus (1, then 1,5) and shows the number with a comma once left. The demo's prices are whole
 * kronor.
 */
function RowNumber({ value, onChange, label, whole }: { value: number; onChange: (n: number) => void; label: string; whole?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <input
      className="pa-input is-num"
      inputMode="decimal"
      aria-label={label}
      value={draft ?? String(value).replace('.', ',')}
      onChange={(e) => {
        const t = e.target.value
        setDraft(t)
        const n = Number(t.replace(/\s/g, '').replace(',', '.'))
        onChange(Number.isFinite(n) ? Math.max(0, whole ? Math.round(n) : n) : 0)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

// ---------------------------------------------------------------- the editor

/**
 * The one-screen editor at /invoices/new, as the app's: a faktura, a proforma (?type=proforma) or a
 * självfaktura a customer issued (?type=self_billed). Each type is its own copy, so moving between
 * them from the split button starts afresh.
 */
/** What the editor holds when its document type is switched (the app keeps the form): the next editor
 *  starts from it once. */
type Carry = { cust: string; lines: InvLine[]; note: string }
let carried: Carry | null = null
export const carryForm = (c: Carry) => (carried = c)
/** Read in a state initializer; it is let go once the editor has mounted (useCarryDone), since a render
 *  can run more than once before it commits. */
export const takeCarry = (): Carry | null => carried
export const useCarryDone = () =>
  useEffect(() => {
    carried = null
  }, [])
/** The editor title's document types, as the app's (Följesedel is left out: the demo has none). */
export function docTypeItems(current: 'invoice' | 'proforma' | 'quote', settings: Record<string, string | boolean>, go: (type: 'invoice' | 'proforma' | 'quote') => void): MenuItem[] {
  const on = (k: string) => settings[k] !== false
  return [
    { label: 'Faktura', on: current === 'invoice', onSelect: () => current !== 'invoice' && go('invoice') },
    ...(current === 'proforma' || on('inv-type-proforma') ? [{ label: 'Proformafaktura', on: current === 'proforma', onSelect: () => current !== 'proforma' && go('proforma') }] : []),
    ...(current === 'quote' || on('inv-type-quote') ? [{ label: 'Offert', on: current === 'quote', onSelect: () => current !== 'quote' && go('quote') }] : []),
  ]
}
export const typeHref = (type: 'invoice' | 'proforma' | 'quote') => (type === 'invoice' ? '/invoices/new' : `/invoices/new?type=${type}`)

export function InvoiceEditor() {
  const [q] = useQuery()
  const type = q.get('type')
  const [QuoteForm, quoteReady] = useFilePart(() => QuotesFile?.QuoteEditor, QuoteEditor)
  if (type === 'self_billed') return <SelfBilledEditor key="sb" />
  if (type === 'quote')
    return quoteReady ? (
      <QuoteForm key={`qt:${q.get('id') ?? ''}`} />
    ) : (
      <Suspense fallback={<Page title={q.get('id') ? 'Offert' : 'Ny offert'} parent={{ label: 'Offerter', href: '/quotes' }}>{null}</Page>}>
        <QuoteForm key={`qt:${q.get('id') ?? ''}`} />
      </Suspense>
    )
  // Keyed by what it edits too, so a move from a draft to a new one never keeps the draft's rows.
  return <InvoiceForm key={`${type === 'proforma' ? 'pf' : 'inv'}:${q.get('id') ?? ''}:${q.get('offert') ?? ''}`} pf={type === 'proforma'} />
}

function InvoiceForm({ pf }: { pf: boolean }) {
  const { books: b, act } = useStore()
  useEffect(() => void loadSendKit(), [])
  const toast = useToast()
  const [, navigate] = useLocation()
  const [q] = useQuery()
  const existing = pf ? undefined : b.invoices.find((i) => i.id === q.get('id') && i.state === 'draft')
  // A proforma made and not yet sent opens here from Redigera; it keeps its PF- number.
  const existingPf = pf ? b.proformas.find((x) => x.id === q.get('id') && x.state === 'draft') : undefined
  const was = existing ?? existingPf
  const quote = b.quotes.find((x) => x.id === q.get('offert'))
  const [carry] = useState(() => (was ? null : takeCarry()))
  useCarryDone()
  const firstCust = was?.cust ?? carry?.cust ?? quote?.cust ?? b.customers.find((x) => !x.archived)?.id ?? ''
  const [cust, setCust] = useState(firstCust)
  const custTerms = (id: string) => b.customers.find((c) => c.id === id)?.terms ?? defaultTerms(b)
  const [date, setDate] = useState(was?.date ?? TODAY)
  const [due, setDue] = useState(was?.due ?? addDays(TODAY, custTerms(firstCust)))
  const [lines, setLines] = useState<InvLine[]>(
    was?.lines ?? carry?.lines ?? (quote ? [{ text: quote.text, qty: 1, unit: 'st', price: quote.net, vat: 25 }] : [{ text: b.articles[0]?.name ?? 'Utveckling', qty: 1, unit: b.articles[0]?.unit ?? 'tim', price: b.articles[0]?.price ?? 1000, vat: 25 }]),
  )
  // Standardtext på fakturor and Vår referens start a new invoice, as the app's editor (a draft keeps its own).
  const [note, setNote] = useState(was ? was.note ?? '' : carry ? carry.note : String(b.settings['inv-text'] ?? ''))
  const [ourRef, setOurRef] = useState(existing?.ourRef ?? (String(b.settings['inv-ref'] ?? '').trim() || b.user.name))
  const [yourRef, setYourRef] = useState<string | null>(existing?.yourRef ?? null)
  // Märkning and Leveransadress, as the app's editor: behind "+ Märkning" and "+ Leveransadress" until
  // they hold something. The customer's Märkning fills a new invoice's and follows a change of customer
  // while it was the customer's own.
  const custMarking = (id: string) => b.customers.find((x) => x.id === id)?.marking ?? ''
  const [marking, setMarking] = useState(existing?.marking ?? (was ? '' : custMarking(firstCust)))
  const [markingOpen, setMarkingOpen] = useState(false)
  const [delivery, setDelivery] = useState<Delivery>(existing?.delivery ?? noDelivery())
  const [deliveryOpen, setDeliveryOpen] = useState(false)
  const hasDelivery = deliveryLines(delivery).length > 0
  const markingShown = markingOpen || !!marking
  const deliveryShown = deliveryOpen || hasDelivery
  const setDel = (p: Partial<Delivery>) => setDelivery((d) => ({ ...d, ...p }))
  // Betalningslänk, as the app's editor: shown when Inställningar › Fakturor has it on, or when the
  // draft already carries a link; it must be an https address. A proforma has no payment section.
  const [payLink, setPayLink] = useState(existing?.payLink ?? '')
  const showPayLink = !pf && (b.settings['inv-paylink'] === true || !!existing?.payLink)
  const payLinkBad = showPayLink && payLink.trim() !== '' && !/^https:\/\/\S+$/i.test(payLink.trim())
  const [newCust, setNewCust] = useState(false)
  const [pane, paneSwitch, setPane] = usePane()
  const nextStep = nextStepOf(setPane, { cust, date, due, lines, payLinkBad })
  const net = lines.reduce((s, l) => s + Math.round(l.qty * l.price), 0)
  const vat = lines.reduce((s, l) => s + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
  const next = nextInvoiceNo(b)
  const nextNo = invNo({ no: next.no, pre: next.pre || undefined })
  const valid = cust && lines.length > 0 && lines.every((l) => l.text.trim() && l.qty > 0) && net > 0 && !payLinkBad
  const save = () =>
    act.saveInvoice({ id: existing?.id, cust, date, due, lines, note: note.trim() || undefined, payLink: (showPayLink && payLink.trim()) || undefined, ourRef: ourRef.trim() || undefined, yourRef: (yourRef ?? c?.ref ?? '').trim() || undefined, marking: marking.trim() || undefined, delivery: hasDelivery ? delivery : undefined })
  const c = b.customers.find((x) => x.id === cust)
  // As the app's resolveSendLabel: an e-mailed faktura is booked as it is sent under
  // faktureringsmetoden ("Skicka och bokför"); under kontantmetoden it is booked when paid ("Skicka").
  const books = booksOnSend(b)
  // Every send asks first, as the app's editor (SendConfirmDialog): the confirm states the number, who
  // gets it and the verifikat; a send the date lock refuses says so in a toast and opens nothing.
  const [confirm, setConfirm] = useState<SendHow | null>(null)
  const doc = { cust, date, due, net, vat, total: net + vat, lateInterest: existing?.lateInterest }
  const ask = (how: SendHow) => {
    if (!valid) return
    const refusal = sendRefusal(b, doc, how)
    if (refusal) return toast('Fakturan kan inte skickas än', refusal, { bad: true })
    setConfirm(how)
  }
  // The way the editor's primary sends: by e-mail when the customer has an address, else by hand.
  const way: 'email' | 'manual' = c?.email ? 'email' : 'manual'
  const sendLabel = (how: 'email' | 'manual') => (how === 'email' ? (books ? 'Skicka och bokför' : 'Skicka') : books ? 'Markera som skickad, bokför och ladda ner' : 'Markera som skickad och ladda ner')
  const done = (how: SendHow, account?: string, files?: Attach[]) => {
    setConfirm(null)
    const id = save()
    if (how === 'paid') {
      const r = act.issuePaid(id, account ?? '1930')
      printInvoice(id)
      toast('Kontantfaktura utfärdad och bokförd', r ? `Faktura ${r.no} är betald, bokförd som ${shortV(r.v)}.` : undefined)
    } else if (how === 'create') {
      const no = act.sendInvoice(id, 'create')
      toast('Faktura skapad', `Faktura ${no} har skapats. Skicka den från dess sida.`)
    } else if (how === 'manual') {
      const no = act.sendInvoice(id, 'manual')
      printInvoice(id)
      toast(books ? 'Markerad som skickad och bokförd' : 'Markerad som skickad', `Faktura ${no} öppnas som PDF, att spara eller skriva ut och skicka själv.`)
    } else {
      const no = act.sendInvoice(id, 'email', files)
      toast(books ? 'Skickad och bokförd' : 'Skickad', `Faktura ${no} har skickats till ${c?.email ?? 'kunden'}${files?.length ? `, med ${files.length === 1 ? 'en bilaga' : `${files.length} bilagor`}` : ''}.`)
    }
    navigate(`/invoices/${id}`)
  }
  const saveDraft = () => {
    const id = save()
    toast('Utkastet är sparat', 'Det ligger under Fakturor, Utkast.')
    navigate(`/invoices/new?id=${id}`, { replace: true })
  }
  // A saved draft opened from its page (Redigera): the primary saves and goes back to the page, as
  // the app's edit mode; sending it is in the caret.
  const saveChanges = () => {
    const id = save()
    toast('Utkast uppdaterat', 'Ändringarna har sparats.')
    navigate(`/invoices/${id}`)
  }
  // Cmd/Ctrl+Enter opens the primary's confirm, as the help text says; Enter in the confirm sends.
  useEffect(() => {
    if (pf) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey) || confirm || document.querySelector('.pa-dialog, .pa-drawer')) return
      e.preventDefault()
      if (existing) saveChanges()
      else ask(way)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  // A proforma, as the app's: never booked, so "Skicka" alone; by e-mail when the customer has an
  // address, else marked as sent with its PDF; or made without sending. Its PF- number is taken then.
  const pfNumber = pfNo(existingPf?.pf ?? b.nextPf)
  const mailable = !!c?.email
  const pfSave = () => act.saveProforma({ id: existingPf?.id, cust, date, due, lines, note: note.trim() || undefined })
  const pfCreate = () => {
    const r = pfSave()
    toast('Proformafaktura skapad', `Proformafaktura ${pfNo(r.pf)} har skapats`)
    navigate(`/invoices/${r.id}`)
  }
  const pfSend = () => {
    const r = pfSave()
    act.sendProforma(r.id)
    toast('Skickad', `Fakturan har skickats till ${c?.email ?? 'kunden'}`)
    navigate(`/invoices/${r.id}`)
  }
  const pfMark = () => {
    const r = pfSave()
    act.sendProforma(r.id)
    printInvoice(r.id)
    toast('Markerad som skickad')
    navigate(`/invoices/${r.id}`)
  }
  const pfUpdate = () => {
    const r = pfSave()
    toast('Utkast uppdaterat', 'Ändringarna har sparats.')
    navigate(`/invoices/${r.id}`)
  }
  const pfActions = existingPf ? (
    <span className="pa-split">
      <Btn kind="primary" size="tb" disabled={!valid} onClick={pfUpdate}>Spara ändringar</Btn>
      <Menu
        label="Fler sätt att skicka och spara"
        className="pa-btn is-primary is-tb"
        align="end"
        disabled={!valid}
        trigger={<Icon name="chevronDown" />}
        items={[
          ...(mailable ? [{ label: 'Skicka via e-post', onSelect: pfSend }] : []),
          { label: 'Markera som skickad och ladda ner', onSelect: pfMark },
        ]}
      />
    </span>
  ) : (
    <span className="pa-split">
      <Btn kind="primary" size="tb" icon="paperAirplane" disabled={!valid} onClick={mailable ? pfSend : pfMark}>
        {mailable ? 'Skicka' : 'Markera som skickad och ladda ner'}
      </Btn>
      <Menu
        label="Fler sätt att skicka och spara"
        className="pa-btn is-primary is-tb"
        align="end"
        disabled={!valid}
        trigger={<Icon name="chevronDown" />}
        items={[
          ...(mailable ? [{ label: 'Skicka via e-post', on: true, onSelect: pfSend }] : []),
          { label: 'Markera som skickad och ladda ner', on: !mailable, onSelect: pfMark },
          'sep',
          { label: 'Skapa utan att skicka', onSelect: pfCreate },
        ]}
      />
    </span>
  )
  return (
    <Page
      editor
      title={pf ? (existingPf ? 'Proformafaktura' : 'Ny proformafaktura') : existing ? 'Fakturautkast' : 'Ny faktura'}
      titleMenu={was ? undefined : docTypeItems(pf ? 'proforma' : 'invoice', b.settings, (type) => { carryForm({ cust, lines, note }); navigate(typeHref(type)) })}
      parent={{ label: 'Kundfakturor', href: '/invoices' }}
      help="Fyll i till vänster. Till höger ser du PDF:en som kunden får, uppdaterad medan du skriver. Numret låses först när du skickar eller skapar. Cmd/Ctrl+Enter skickar. Har kunden redan betalat, till exempel med Swish? Välj Kontantfaktura (redan betald) i pilmenyn bredvid knappen."
      meta={<span className="pa-recfacts">{existingPf ? 'Utkast' : `Utkast · får nummer ${pf ? pfNumber : nextNo} när den skickas`}</span>}
      actions={
        <>
        {paneSwitch}
        {pf ? pfActions :
        // As the app's editor bar: one split button. A new invoice's primary sends the customer's way
        // (e-post, else by hand); a saved draft's saves. The caret holds the other ways to send, a way
        // that cannot be taken greyed with why, then Kontantfaktura, Skapa utan att skicka and saving.
        <span className="pa-split">
          <Btn kind="primary" size="tb" icon={existing ? undefined : 'paperAirplane'} disabled={!valid} onClick={() => (existing ? saveChanges() : ask(way))}>
            {existing ? 'Spara ändringar' : sendLabel(way)}
          </Btn>
          <Menu
            label="Fler sätt att skicka och spara"
            className="pa-btn is-primary is-tb"
            align="end"
            disabled={!valid}
            trigger={<Icon name="chevronDown" />}
            items={[
              { label: books ? 'Skicka via e-post och bokför' : 'Skicka via e-post', icon: 'paperAirplane', on: !existing && way === 'email', disabled: !c?.email, sub: c?.email ? undefined : 'Kunden saknar e-postadress.', onSelect: () => ask('email') },
              { label: sendLabel('manual'), icon: 'paperAirplane', on: !existing && way === 'manual', onSelect: () => ask('manual') },
              'sep',
              { label: 'Kontantfaktura (redan betald)', icon: 'banknotes', sub: 'Kunden har redan betalat, till exempel med Swish, kort eller Klarna.', onSelect: () => ask('paid') },
              { label: 'Skapa utan att skicka', icon: 'documentText', onSelect: () => ask('create') },
              ...(existing ? [] : [{ label: 'Spara som utkast', icon: 'document' as const, onSelect: saveDraft }]),
            ]}
          />
        </span>}
        </>
      }
    >
      <EditorPanes
        pane={pane}
        toggle={paneSwitch}
        form={
        <div className="pa-form is-wide" style={{ gap: 28 }}>
          <Section title="Kund" action={<button type="button" className="pa-xs pa-link" onClick={() => setNewCust(true)}>+ Ny kund</button>}>
            <div className="pa-form">
              <Field label="Kund">
                <select
                  className="pa-select"
                  value={cust}
                  onChange={(e) => {
                    const prev = custMarking(cust)
                    setCust(e.target.value)
                    setYourRef(null)
                    setDue(addDays(date, custTerms(e.target.value)))
                    setMarking((m) => (!m || m === prev ? custMarking(e.target.value) : m))
                  }}
                >
                  {b.customers.length === 0 && <option value="">Lägg till en kund först</option>}
                  {b.customers.filter((x) => !x.archived || x.id === cust).map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="pa-row2">
                <Field label="Er referens">
                  <input className="pa-input" value={yourRef ?? c?.ref ?? ''} onChange={(e) => setYourRef(e.target.value)} />
                </Field>
                <Field label="Vår referens">
                  <input className="pa-input" value={ourRef} onChange={(e) => setOurRef(e.target.value)} />
                </Field>
              </div>
              {markingShown && (
                <Field label="Märkning">
                  <input className="pa-input" id="invoice_marking" maxLength={200} value={marking} onChange={(e) => setMarking(e.target.value)} placeholder="T.ex. kostnadsställe eller ordernr" />
                </Field>
              )}
              {deliveryShown && (
                <div className="pa-deliv" role="group" aria-labelledby="pa-deliv-title">
                  <p id="pa-deliv-title" className="pa-xs pa-muted">
                    Leveransadress
                  </p>
                  <Field label="Mottagare">
                    <input className="pa-input" id="delivery_name" value={delivery.name} onChange={(e) => setDel({ name: e.target.value })} />
                  </Field>
                  <div className="pa-row2">
                    <Field label="Gatuadress">
                      <input className="pa-input" value={delivery.street} onChange={(e) => setDel({ street: e.target.value })} />
                    </Field>
                    <Field label="Adressrad 2">
                      <input className="pa-input" value={delivery.street2} onChange={(e) => setDel({ street2: e.target.value })} />
                    </Field>
                  </div>
                  <div className="pa-custrow is-3">
                    <Field label="Postnummer">
                      <input className="pa-input" value={delivery.postal} onChange={(e) => setDel({ postal: e.target.value })} />
                    </Field>
                    <Field label="Ort">
                      <input className="pa-input" value={delivery.city} onChange={(e) => setDel({ city: e.target.value })} />
                    </Field>
                    <Field label="Land">
                      <select className="pa-select" value={delivery.country} onChange={(e) => setDel({ country: e.target.value })}>
                        <option value="">Kundens land</option>
                        {COUNTRY_LIST.map(([code, name]) => (
                          <option key={code} value={code}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                </div>
              )}
              {(!markingShown || !deliveryShown) && (
                <div className="pa-addlinks">
                  {!markingShown && (
                    <button
                      type="button"
                      className="pa-qlink pa-addlink"
                      onClick={() => {
                        setMarkingOpen(true)
                        window.setTimeout(() => document.getElementById('invoice_marking')?.focus(), 0)
                      }}
                    >
                      + Märkning
                    </button>
                  )}
                  {!deliveryShown && (
                    <button
                      type="button"
                      className="pa-qlink pa-addlink"
                      onClick={() => {
                        setDeliveryOpen(true)
                        window.setTimeout(() => document.getElementById('delivery_name')?.focus(), 0)
                      }}
                    >
                      + Leveransadress
                    </button>
                  )}
                </div>
              )}
            </div>
          </Section>
          <Section title="Detaljer">
            <div className="pa-row2">
              <Field label="Fakturadatum">
                <input
                  className="pa-input"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value)
                    setDue(addDays(e.target.value, custTerms(cust)))
                  }}
                />
              </Field>
              <Field label="Förfallodatum" hint={`${daysBetween(date, due)} dagar`}>
                <input className="pa-input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
              </Field>
            </div>
          </Section>
          <RowsEditor lines={lines} setLines={setLines} sumLabel={pf ? 'Totalt' : 'Att betala'} />
          <Section title="Anteckning" action={<span className="pa-xs pa-muted">Bara den här fakturan</span>}>
            <textarea className="pa-textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Skriv en rad till kunden (valfritt)" />
          </Section>
          {showPayLink && (
            <Section title="Betallänk">
              <Field
                label="Betalningslänk (valfritt)"
                error={payLinkBad ? 'Betalningslänken måste vara en https-adress' : undefined}
                hint="Klistra in en betalningslänk skapad för just denna faktura (t.ex. i Stripe). Kontrollera att beloppet stämmer och begränsa gärna länken till en betalning. Länken visas som en knapp i fakturamejlet och som QR-kod på PDF:en."
              >
                <input className="pa-input" type="url" inputMode="url" placeholder="https://buy.stripe.com/…" value={payLink} onChange={(e) => setPayLink(e.target.value)} />
              </Field>
            </Section>
          )}
          {existing && (
            <div>
              <Btn
                kind="danger"
                icon="trash"
                onClick={() => {
                  act.deleteDraft(existing.id)
                  toast('Utkastet är borttaget')
                  navigate('/invoices')
                }}
              >
                Ta bort utkastet
              </Btn>
            </div>
          )}
        </div>
        }
        preview={
          <Preview cust={c} date={date} due={due} lines={lines} net={net} vat={vat} no={nextNo} note={note} payLink={showPayLink && !payLinkBad ? payLink.trim() : ''} pf={pf ? pfNumber : undefined} ourRef={ourRef} yourRef={yourRef ?? c?.ref ?? ''} marking={marking} delivery={delivery} docId={existing?.id ?? existingPf?.id} step={nextStep} />
        }
      />
      <NewCustomer open={newCust} onClose={() => setNewCust(false)} onCreated={(id, terms) => { setCust(id); setDue(addDays(date, terms)) }} />
      <Suspense fallback={null}>{confirm && <SendConfirm open onClose={() => setConfirm(null)} how={confirm} doc={doc} onConfirm={(account, files) => done(confirm, account, files)} />}</Suspense>
    </Page>
  )
}

/** Rader, as the app's editor: the rows with their article, antal, à-pris and moms, Lägg till rad and the
 *  summering. Shared by fakturor, proformor and offerter. */
export function RowsEditor({ lines, setLines, sumLabel }: { lines: InvLine[]; setLines: React.Dispatch<React.SetStateAction<InvLine[]>>; sumLabel: string }) {
  const { books: b } = useStore()
  const net = lines.reduce((s, l) => s + Math.round(l.qty * l.price), 0)
  const vat = lines.reduce((s, l) => s + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
  const set = (i: number, patch: Partial<InvLine>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)))
  return (
    <Section title="Rader" action={<span className="pa-xs pa-muted">{lines.length} {lines.length === 1 ? 'rad' : 'rader'}</span>}>
      <div className="pa-lines-wrap">
        <table className="pa-lines is-rows">
          <thead>
            <tr>
              <th className="is-desc">Beskrivning</th>
              <th className="is-qty" style={{ width: 70 }}>Antal</th>
              <th className="is-price" style={{ width: 100 }}>à-pris</th>
              <th className="is-vat" style={{ width: 84 }}>Moms</th>
              <th className="is-amt" style={{ width: 90, textAlign: 'right' }}>Belopp</th>
              <th className="is-del" style={{ width: 30 }}><span className="pa-sr">Ta bort raden</span></th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td className="is-desc">
                  <input className="pa-input" list="pa-articles" value={l.text} aria-label="Beskrivning" onChange={(e) => {
                    const art = b.articles.find((a) => a.name === e.target.value)
                    set(i, art ? { text: art.name, unit: art.unit, price: art.price } : { text: e.target.value })
                  }} />
                </td>
                <td className="is-qty">
                  <RowNumber value={l.qty} label="Antal" onChange={(qty) => set(i, { qty })} />
                </td>
                <td className="is-price">
                  <RowNumber value={l.price} label="à-pris" whole onChange={(price) => set(i, { price })} />
                </td>
                <td className="is-vat">
                  <select className="pa-select" value={l.vat} aria-label="Moms" onChange={(e) => set(i, { vat: Number(e.target.value) })}>
                    {[25, 12, 6, 0].map((r) => (
                      <option key={r} value={r}>
                        {r} %
                      </option>
                    ))}
                  </select>
                </td>
                <td className="pa-num is-amt" style={{ textAlign: 'right', color: 'var(--pa-strong)' }}>{num(l.qty * l.price)}</td>
                <td className="is-del">
                  <Btn kind="ghost" size="icon" icon="trash" title="Ta bort raden" onClick={() => setLines((ls) => ls.filter((_, k) => k !== i))} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <datalist id="pa-articles">
          {b.articles.filter((a) => !a.inactive).map((a) => (
            <option key={a.id} value={a.name} />
          ))}
        </datalist>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
        <Btn kind="ghost" icon="plus" onClick={() => setLines((ls) => [...ls, { text: '', qty: 1, unit: 'st', price: 0, vat: 25 }])}>
          Lägg till rad
        </Btn>
        <div style={{ minWidth: 220 }}>
          {/* Summering ends "Att betala" on a faktura, "Totalt" on a proforma and "Summa" on an offert, as the app's. */}
          <KV rows={[['Delsumma', num(net)], ['Moms', num(vat)], [<b key="t">{sumLabel}</b>, <b key="v">{kr(net + vat)}</b>]]} />
        </div>
      </div>
    </Section>
  )
}

/**
 * Registrera självfaktura, as the app's: an invoice the customer wrote in our name under a
 * självfaktureringsavtal. Only the form (no preview: the document is the customer's), booked as a
 * sale when registered, never sent; it carries the customer's number, not one of ours.
 */
function SelfBilledEditor() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const custTerms = (id: string) => b.customers.find((c) => c.id === id)?.terms ?? defaultTerms(b)
  const [cust, setCust] = useState(b.customers.find((x) => !x.archived)?.id ?? '')
  const [no, setNo] = useState('')
  const [ref, setRef] = useState('')
  const [date, setDate] = useState(TODAY)
  const [arrived, setArrived] = useState(TODAY)
  const [due, setDue] = useState(addDays(TODAY, custTerms(cust)))
  const [lines, setLines] = useState<InvLine[]>([{ text: '', qty: 1, unit: 'st', price: 0, vat: 25 }])
  const [tried, setTried] = useState(false)
  const [newCust, setNewCust] = useState(false)
  const set = (i: number, patch: Partial<InvLine>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)))
  const net = lines.reduce((s2, l) => s2 + Math.round(l.qty * l.price), 0)
  const vat = lines.reduce((s2, l) => s2 + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
  const linesOk = lines.length > 0 && lines.every((l) => l.text.trim() && l.qty > 0) && net > 0
  const next = !no.trim() ? 'Nästa steg: ange kundens fakturanummer' : !arrived ? 'Nästa steg: ange ankomstdatum' : ''
  const register = () => {
    setTried(true)
    if (!cust || !no.trim() || !arrived || !linesOk) return
    const r = act.registerSelfBilled({ cust, no, ref, date, arrived, due, lines })
    if (r === 'duplicate') {
      toast('Kunde inte registrera självfakturan', 'En självfaktura med det fakturanumret finns redan för kunden.', { bad: true })
      return
    }
    toast('Självfaktura registrerad', `Självfaktura ${no.trim()} har bokförts som försäljning`)
    navigate(`/invoices/${r.id}`)
  }
  return (
    <Page
      title="Registrera självfaktura"
      parent={{ label: 'Kundfakturor', href: '/invoices' }}
      help="Registrera en självfaktura som kunden har utfärdat åt dig. Den bokförs när du registrerar den och skickas inte."
      actions={<Btn kind="primary" size="tb" onClick={register}>Registrera självfaktura</Btn>}
    >
      <div className="pa-form pa-sbform" style={{ gap: 28 }}>
        <Section title="Kund (utställare)" action={<button type="button" className="pa-xs pa-link" onClick={() => setNewCust(true)}>+ Ny kund</button>}>
          <div className="pa-form">
            <p className="pa-xs pa-muted">Kunden som ställt ut självfakturan, och fakturanumret de tilldelat.</p>
            <Field label="Kund">
              <select
                className="pa-select"
                value={cust}
                onChange={(e) => {
                  setCust(e.target.value)
                  setDue(addDays(date, custTerms(e.target.value)))
                }}
              >
                {b.customers.length === 0 && <option value="">Lägg till en kund först</option>}
                {b.customers.filter((x) => !x.archived || x.id === cust).map((x) => (
                  <option key={x.id} value={x.id}>{x.name}</option>
                ))}
              </select>
            </Field>
            <div className="pa-row2">
              <Field label="Fakturanummer (kundens)" error={tried && !no.trim() ? 'Fakturanummer krävs' : undefined}>
                <input className="pa-input" placeholder="t.ex. SF-2026-014" value={no} onChange={(e) => setNo(e.target.value)} />
              </Field>
              <Field label="Avtalsreferens">
                <input className="pa-input" placeholder="Självfaktureringsavtal" value={ref} onChange={(e) => setRef(e.target.value)} />
              </Field>
              <Field label="Fakturadatum">
                <input
                  className="pa-input"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value)
                    setDue(addDays(e.target.value, custTerms(cust)))
                  }}
                />
              </Field>
              <Field label="Ankomstdatum" error={tried && !arrived ? 'Ankomstdatum krävs' : undefined} hint="Dagen självfakturan kom in. Betaldatum sätts när fakturan markeras som betald.">
                <input className="pa-input" type="date" value={arrived} onChange={(e) => setArrived(e.target.value)} />
              </Field>
            </div>
          </div>
        </Section>
        <Section title="Detaljer">
          <div className="pa-row2">
            <Field label="Förfallodatum" hint={`${daysBetween(date, due)} dagar`}>
              <input className="pa-input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </Field>
            <Field label="Valuta">
              <select className="pa-select" value="SEK" disabled>
                <option>SEK</option>
              </select>
            </Field>
          </div>
        </Section>
        <Section title="Rader" action={<span className="pa-xs pa-muted">{lines.length} {lines.length === 1 ? 'rad' : 'rader'}</span>}>
          <div className="pa-lines-wrap">
            <table className="pa-lines is-rows">
              <thead>
                <tr>
                  <th className="is-desc">Beskrivning</th>
                  <th className="is-qty" style={{ width: 70 }}>Antal</th>
                  <th className="is-price" style={{ width: 100 }}>à-pris</th>
                  <th className="is-vat" style={{ width: 84 }}>Moms</th>
                  <th className="is-amt" style={{ width: 90, textAlign: 'right' }}>Belopp</th>
                  <th className="is-del" style={{ width: 30 }}><span className="pa-sr">Ta bort raden</span></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td className="is-desc">
                      <input className="pa-input" list="pa-articles-sb" value={l.text} aria-label="Beskrivning" onChange={(e) => {
                        const art = b.articles.find((a) => a.name === e.target.value)
                        set(i, art ? { text: art.name, unit: art.unit, price: art.price } : { text: e.target.value })
                      }} />
                    </td>
                    <td className="is-qty">
                      <RowNumber value={l.qty} label="Antal" onChange={(qty) => set(i, { qty })} />
                    </td>
                    <td className="is-price">
                      <RowNumber value={l.price} label="à-pris" whole onChange={(price) => set(i, { price })} />
                    </td>
                    <td className="is-vat">
                      <select className="pa-select" value={l.vat} aria-label="Moms" onChange={(e) => set(i, { vat: Number(e.target.value) })}>
                        {[25, 12, 6, 0].map((r) => (
                          <option key={r} value={r}>{r} %</option>
                        ))}
                      </select>
                    </td>
                    <td className="pa-num is-amt" style={{ textAlign: 'right', color: 'var(--pa-strong)' }}>{num(l.qty * l.price)}</td>
                    <td className="is-del">
                      <Btn kind="ghost" size="icon" icon="trash" title="Ta bort raden" onClick={() => setLines((ls) => ls.filter((_, k) => k !== i))} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <datalist id="pa-articles-sb">
              {b.articles.filter((a) => !a.inactive).map((a) => (
                <option key={a.id} value={a.name} />
              ))}
            </datalist>
          </div>
          {tried && !linesOk && <p className="pa-err">{lines.some((l) => l.qty <= 0) ? 'Antalet måste vara större än 0' : 'Lägg till minst en rad med beskrivning och belopp'}</p>}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginTop: 4, flexWrap: 'wrap' }}>
            <Btn kind="ghost" icon="plus" onClick={() => setLines((ls) => [...ls, { text: '', qty: 1, unit: 'st', price: 0, vat: 25 }])}>
              Lägg till rad
            </Btn>
            <div style={{ minWidth: 220 }}>
              <KV rows={[['Delsumma', num(net)], ['Moms', num(vat)], [<b key="t">Totalt</b>, <b key="v">{kr(net + vat)}</b>]]} />
            </div>
          </div>
        </Section>
        {next && <p className="pa-xs pa-muted pa-sbnext">{next}</p>}
      </div>
      <NewCustomer open={newCust} onClose={() => setNewCust(false)} onCreated={(id, terms) => { setCust(id); setDue(addDays(date, terms)) }} />
    </Page>
  )
}

/** The pane the editor shows Formulär or Förhandsgranskning in below 900 px of panel; kept per address. */
export function usePane(): [EditorPane, ReactNode, (p: EditorPane) => void] {
  const [pane, setPane] = useKeptHere<EditorPane>('editor-pane', 'form', (v) => v === 'form' || v === 'preview')
  const toggle = (
    <span className="pa-edswitch">
      <Seg
        label="Visa formulär eller förhandsgranskning"
        items={[
          { id: 'form', label: 'Formulär' },
          { id: 'preview', label: 'Förhandsgranskning' },
        ]}
        value={pane}
        onChange={setPane}
      />
    </span>
  )
  return [pane, toggle, setPane]
}
export type EditorPane = 'form' | 'preview'

/**
 * The status line's next step, as the app's editor: the first thing missing before the document can
 * go out, and a way to it (the form's pane, the field focused). null when nothing is missing.
 */
export function nextStepOf(
  setPane: (p: EditorPane) => void,
  { cust, date, due, dueLabel = 'ange förfallodatum', lines, payLinkBad }: { cust?: string; date?: string; due?: string; dueLabel?: string; lines: InvLine[]; payLinkBad?: boolean },
): { label: string; go: () => void } | undefined {
  const go = (sel: string, n = 0, text?: string) => () => {
    setPane('form')
    window.setTimeout(() => {
      const all = [...document.querySelectorAll<HTMLElement>(`.pa-edform ${sel}`)]
      const el = text ? all.find((x) => x.textContent?.trim() === text) : all[n]
      el?.scrollIntoView({ block: 'center' })
      el?.focus()
    }, 0)
  }
  // The app's order (invoice-editor-flow deriveNextStep): customer, dates, the rows one by one, the link.
  if (cust !== undefined && !cust) return { label: 'välj kund', go: go('select') }
  if (date !== undefined && !date) return { label: 'ange fakturadatum', go: go('input[type="date"]', 0) }
  if (due !== undefined && !due) return { label: dueLabel, go: go('input[type="date"]', 1) }
  if (lines.length === 0) return { label: 'lägg till en fakturarad', go: go('button', 0, 'Lägg till rad') }
  for (const [i, l] of lines.entries()) {
    if (!l.text.trim()) return { label: `komplettera rad ${i + 1}`, go: go('.pa-lines input[aria-label="Beskrivning"]', i) }
    if (!(l.qty > 0)) return { label: `komplettera rad ${i + 1}`, go: go('.pa-lines input[aria-label="Antal"]', i) }
  }
  if (payLinkBad) return { label: 'kontrollera betalningslänken', go: go('input[type="url"]') }
  return undefined
}

/**
 * The one-window editor, as the app's InvoiceEditorShell: the form in a 560 px column, the live PDF
 * filling the rest of the panel on the frame tone and staying in view while the form scrolls. Below
 * 900 px of panel the two do not fit side by side, and usePane's switch in the bar shows one at a time.
 * The page passes editor to Page, whose canvas is the container these widths are read from.
 */
export function EditorPanes({ pane, toggle, form, preview }: { pane: EditorPane; toggle: ReactNode; form: ReactNode; preview: ReactNode }) {
  return (
    <div className={cx('pa-edpanes', pane === 'preview' && 'is-preview')}>
      {/* On a phone the bar has no room beside the send button: the switch is the page's first row. */}
      <div className="pa-edphone">{toggle}</div>
      <div className="pa-edform">{form}</div>
      <div className="pa-edprev">{preview}</div>
    </div>
  )
}

/**
 * The editor's preview pane, as the app's EditorPreviewPane: the document's tab and Mejl (the mail it
 * goes out with, waiting for a customer with an e-mail address), the PDF as the customer gets it (the
 * same sheet as the document's own PDF, fitted to the pane: Hela sidan, or Sidbredd scrolling down the
 * page), Öppna i ny flik once the document has its own address, and the status line under it: the
 * next step, with a link to the field.
 */
export function Preview({
  cust,
  date,
  due,
  lines,
  net,
  vat,
  no,
  note,
  payLink,
  pf,
  quote,
  credit,
  creditRef,
  ourRef,
  yourRef,
  marking,
  delivery,
  docId,
  step,
}: {
  cust?: Customer
  date: string
  due: string
  lines: InvLine[]
  net: number
  vat: number
  no: string
  note: string
  payLink?: string
  pf?: string
  quote?: string
  credit?: string
  /** A kreditfaktura's original: printed under Fakturadatum and in its payment area. */
  creditRef?: string
  ourRef?: string
  yourRef?: string
  /** Märkning and Leveransadress as typed in the editor. */
  marking?: string
  delivery?: Delivery
  /** A saved document: its own PDF address (Öppna i ny flik). */
  docId?: string
  /** What is missing before it can go out ("välj kund"), and the way to the field. */
  step?: { label: string; go: () => void }
}) {
  const { books: b } = useStore()
  const [tab, setTab] = useKeptHere<'doc' | 'mail'>('förhandsgranskning', 'doc', (v) => v === 'doc' || v === 'mail')
  const [zoom, setZoom] = useKeptHere<'page' | 'width'>('förhandsgranskning-zoom', 'page', (v) => v === 'page' || v === 'width')
  const mailOk = !!cust?.email
  const showMail = tab === 'mail' && mailOk
  const kind = credit ? 'Kreditfaktura' : quote ? 'Offert' : pf ? 'Proformafaktura' : 'Faktura'
  const shownNo = credit ?? quote ?? pf ?? no
  // The document as it will print: the editor's rows that say something, the would-be number.
  const doc: SheetDoc = {
    kind,
    no: shownNo,
    date,
    due,
    ourRef: ourRef?.trim() || undefined,
    yourRef: yourRef?.trim() || undefined,
    to: { ...buyerOf(cust, ''), marking: marking?.trim() || undefined, delivery: deliveryLines(delivery, cust?.country) },
    lang: cust?.lang ?? 'sv',
    lines: lines.filter((l) => l.text.trim() || l.price).map((l) => ({ ...l, art: b.articles.find((a) => a.name === l.text)?.no })),
    net,
    vat,
    total: net + vat,
    note: note.trim() || undefined,
    payLink: payLink || undefined,
    creditRef,
  }
  return (
    <section className="pa-edpane" aria-label="Förhandsgranskning">
      <div className="pa-edpane-head">
        <div className="pa-seg" role="group" aria-label="Dokument eller mejl">
          <button type="button" aria-pressed={!showMail} onClick={() => setTab('doc')}>
            {kind}
          </button>
          <button type="button" aria-pressed={showMail} disabled={!mailOk} title={mailOk ? undefined : 'Kunden saknar e-postadress.'} onClick={() => setTab('mail')}>
            Mejl
          </button>
        </div>
        {!showMail && (
          <div className="pa-edpane-tools">
            {docId && (
              <a className="pa-btn is-ghost is-icon pa-edopen" href={`${((import.meta.env.VITE_PAGE_BASE as string | undefined) ?? '/').replace(/\/$/, '')}/app/invoices/${docId}/pdf`} target="_blank" rel="noreferrer" aria-label="Öppna i ny flik" title="Öppna i ny flik">
                <Icon name="arrowTopRightOnSquare" />
              </a>
            )}
            <Menu
              className="pa-edzoom"
              align="end"
              width={160}
              trigger={
                <>
                  {zoom === 'page' ? 'Hela sidan' : 'Sidbredd'}
                  <Icon name="chevronDown" />
                </>
              }
              items={[
                { label: 'Hela sidan', on: zoom === 'page', onSelect: () => setZoom('page') },
                { label: 'Sidbredd', on: zoom === 'width', onSelect: () => setZoom('width') },
              ]}
            />
          </div>
        )}
      </div>
      <div className="pa-edpane-body">
        {showMail ? (
          <div className="pa-edmail">
            <Suspense fallback={<div className="pa-card pa-mailprev" style={{ minHeight: 320 }} aria-busy="true" />}>
              <MailPreview
                doc={{ cust: cust?.id ?? '', date, due, total: net + vat }}
                no={shownNo}
                kind={kind}
                payRows={pf || quote || credit ? [] : mailPayRows(b, cust, no)}
                payLink={payLink || undefined}
              />
            </Suspense>
          </div>
        ) : (
          <div className={cx('pa-edpage', zoom === 'page' ? 'is-page' : 'is-width')}>
            <div className="pa-doc-page is-thumb">
              <InvoiceSheet b={b} doc={doc} />
            </div>
          </div>
        )}
      </div>
      <div className="pa-edpane-status" aria-live="polite">
        {step && !showMail && <AttnLine action={{ label: step.label, onClick: step.go }}>Nästa steg:</AttnLine>}
      </div>
    </section>
  )
}

/**
 * A new customer, as the app's: from the customer list a drawer (Ny kund, Avbryt and Skapa kund, terms
 * from Inställningar › Fakturor), from an editor a wide dialog (Lägg till kund, Spara kund, 30 days).
 * The form is the app's CustomerForm (views/custform.tsx).
 */
export function NewCustomer({ open, onClose, onCreated, from = 'editor' }: { open: boolean; onClose: () => void; onCreated?: (id: string, terms: number) => void; from?: 'editor' | 'list' }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const terms = from === 'list' ? defaultTerms(b) || 30 : 30
  const [f, setF] = useKeptHere<CustForm>(`ny-kund-${from}`, () => newForm(terms))
  const [errors, setErrors] = useState<CustErrors>({})
  const [was, setWas] = useState(open)
  // Each opening starts from an empty card.
  if (open !== was) {
    setWas(open)
    if (open) {
      setF(newForm(terms))
      setErrors({})
    }
  }
  const save = () => {
    const e = validateCustomer(f)
    setErrors(e)
    if (Object.keys(e).length) return
    const card = customerOf(f)
    const id = act.addCustomer(card)
    toast('Kund skapad', `${card.name} har lagts till`)
    onCreated?.(id, card.terms)
    onClose()
  }
  const set = (p: Partial<CustForm>) => setF((x) => ({ ...x, ...p }))
  return (
    <Dialog
      hold="edited"
      open={open}
      onClose={onClose}
      title={from === 'list' ? 'Ny kund' : 'Lägg till kund'}
      drawer={from === 'list'}
      wide={from === 'editor'}
      foot={
        from === 'list' ? (
          <>
            <Btn kind="ghost" onClick={onClose}>
              Avbryt
            </Btn>
            <Btn kind="primary" onClick={save}>
              Skapa kund
            </Btn>
          </>
        ) : (
          <Btn kind="primary" onClick={save}>
            Spara kund
          </Btn>
        )
      }
    >
      <CustomerFields f={f} set={set} errors={errors} />
    </Dialog>
  )
}

// ---------------------------------------------------------------- Kunder, Artiklar, Offerter

export function CustomersPage() {
  const { books: b } = useStore()
  const [, navigate] = useLocation()
  const [search, setSearch] = useKeptHere('sök', '')
  const [q, setQ] = useQuery()
  const billed = useMemo(() => {
    const m: Record<string, number> = {}
    for (const i of b.invoices) if (i.state !== 'draft' && i.date >= b.from && i.date <= b.to) m[i.cust] = (m[i.cust] ?? 0) + i.net
    return m
  }, [b])
  // An archived customer leaves the list, as the app's (its invoices still name it).
  const active = b.customers.filter((c) => !c.archived)
  const rows = active.filter((c) => !search || `${c.name} ${c.email} ${c.city}`.toLowerCase().includes(search.toLowerCase()))
  return (
    <Page title="Kunder" actions={<><RegisterMenu register="customers" /><Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Ny kund</Btn></>}>
      <div className="pa-toolbar">
        <Search value={search} onChange={setSearch} placeholder="Sök kunder" />
      </div>
      <Table
        rows={rows}
        rowKey={(c) => c.id}
        onRow={(c) => navigate(`/customers/${c.id}`)}
        empty={<Empty icon="users" title="Inga kunder ännu" text="Lägg till dina kunder för att enkelt skapa fakturor och hålla koll på betalningar."><Btn kind="primary" onClick={() => setQ('new', '1')}>Lägg till kund</Btn></Empty>}
        cols={[
          { key: 'n', label: 'Kundnr', cell: (c) => custNoOf(c), phone: false },
          { key: 'm', label: 'Namn', cell: (c) => <span style={{ color: 'var(--pa-strong)' }}>{c.name}</span>, cls: 'is-nowrap', phone: 'title' },
          { key: 'o', label: 'Org.nr', cell: (c) => c.org, cls: 'is-nowrap', phone: false },
          { key: 'e', label: 'E-post', cell: (c) => c.email, cls: 'is-cut', phone: 'sub', roomy: true },
          { key: 's', label: 'Stad', cell: (c) => c.city, phone: 'sub' },
          { key: 'f', label: b.year ? `Fakturerat ${b.year}` : 'Fakturerat', align: 'r', cell: (c) => num(billed[c.id] ?? 0), phone: 'amount' },
        ]}
      />
      <p className="pa-xs pa-muted" style={{ marginTop: 10 }}>{active.length} kunder</p>
      <NewCustomer from="list" open={q.get('new') === '1'} onClose={() => setQ('new', null)} />
    </Page>
  )
}

export function ArticlesPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  const [f, setF] = useState({ name: '', no: '', unit: 'st', price: '', kind: 'Tjänst' as 'Tjänst' | 'Vara' })
  const rows = b.articles.filter((a) => !search || `${a.name} ${a.no}`.toLowerCase().includes(search.toLowerCase()))
  // Row ticks and the bulk bar, as the app's RemoveArticlesBar: every article the search shows can be
  // ticked and removed; one used on an invoice stays, named in the toast.
  const sel = useBulkSelection('artiklar', rows.map((a) => a.id))
  const [removing, setRemoving] = useState(false)
  const removeTicked = () => {
    const ids = [...sel.ids]
    const kept: string[] = []
    for (const id of ids) if (act.removeArticle(id) === 'used') kept.push(b.articles.find((a) => a.id === id)?.name ?? '')
    const gone = ids.length - kept.length
    setRemoving(false)
    sel.clear()
    const names = kept.length > 3 ? `${kept.slice(0, 3).join(', ')} och ${kept.length - 3} till` : kept.join(', ')
    toast(
      gone === 0 ? 'Inga artiklar togs bort' : gone === 1 ? '1 artikel togs bort' : `${gone} artiklar togs bort`,
      kept.length === 0 ? undefined : kept.length === 1 ? `1 artikel har använts på en faktura och ligger kvar: ${names}. Öppna och inaktivera den i stället.` : `${kept.length} artiklar har använts på fakturor och ligger kvar: ${names}. Öppna och inaktivera dem i stället.`,
    )
  }
  return (
    <Page title="Artiklar" actions={<><RegisterMenu register="articles" /><Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Ny artikel</Btn></>}>
      <div className="pa-toolbar">
        <Search value={search} onChange={setSearch} placeholder="Sök artiklar" />
      </div>
      <Table
        rows={rows}
        rowKey={(a) => a.id}
        onRow={(a) => navigate(`/articles/${a.id}`)}
        select={{ sel, can: () => true, label: (a) => `Välj ${a.name}` }}
        cols={[
          { key: 'n', label: 'Artikelnummer', cell: (a) => a.no, phone: 'sub' },
          { key: 'b', label: 'Benämning', cell: (a) => <span style={{ color: 'var(--pa-strong)' }}>{a.name}{a.inactive && <span className="pa-xs pa-muted"> Inaktiv</span>}</span>, phone: 'title' },
          { key: 't', label: 'Typ', cell: (a) => a.kind, phone: 'sub' },
          { key: 'e', label: 'Enhet', cell: (a) => a.unit, phone: 'sub' },
          { key: 'p', label: 'Pris exkl. moms', align: 'r', cell: (a) => num(a.price), phone: 'amount' },
          { key: 'm', label: 'Moms', align: 'r', cell: () => '25 %', phone: false },
        ]}
      />
      <p className="pa-xs pa-muted" style={{ marginTop: 10 }}>{b.articles.length} artiklar</p>
      <BulkBar sel={sel} label={(n) => (n === 1 ? 'artikel vald' : 'artiklar valda')} selectAll={`Markera alla (${rows.length})`}>
        <Btn onClick={() => setRemoving(true)}>Ta bort</Btn>
      </BulkBar>
      <Dialog
        open={removing}
        narrow
        onClose={() => setRemoving(false)}
        title={sel.ids.size === 1 ? 'Ta bort 1 artikel?' : `Ta bort ${sel.ids.size} artiklar?`}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setRemoving(false)}>Avbryt</Btn>
            <Btn kind="primary" onClick={removeTicked}>Ta bort</Btn>
          </>
        }
      >
        <p className="pa-muted">
          {sel.ids.size === 1
            ? 'Artikeln och dess artikelnummer tas bort permanent. Har den använts på en faktura ligger den kvar.'
            : 'Artiklarna och deras artikelnummer tas bort permanent. De som har använts på en faktura ligger kvar.'}
        </p>
      </Dialog>
      <Dialog hold="edited"
        open={q.get('new') === '1'}
        onClose={() => setQ('new', null)}
        title="Ny artikel"
        drawer
        foot={
          <>
            <Btn kind="ghost" onClick={() => setQ('new', null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!f.name.trim() || !Number(f.price)}
              onClick={() => {
                act.addArticle({ name: f.name.trim(), no: f.no || String(400 + b.articles.length), unit: f.unit, price: Math.round(Number(f.price.replace(',', '.'))), kind: f.kind })
                toast(`${f.name.trim()} är tillagd`)
                setF({ name: '', no: '', unit: 'st', price: '', kind: 'Tjänst' })
                setQ('new', null)
              }}
            >
              Skapa artikel
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <Field label="Benämning">
            <input className="pa-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
          </Field>
          <div className="pa-row2">
            <Field label="Artikelnummer">
              <input className="pa-input" value={f.no} onChange={(e) => setF({ ...f, no: e.target.value })} placeholder={String(400 + b.articles.length)} />
            </Field>
            <Field label="Typ">
              <select className="pa-select" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as 'Tjänst' | 'Vara' })}>
                <option>Tjänst</option>
                <option>Vara</option>
              </select>
            </Field>
          </div>
          <div className="pa-row2">
            <Field label="Enhet">
              <select className="pa-select" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>
                {['st', 'tim', 'mån', 'dag', 'km'].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </Field>
            <Field label="Pris exkl. moms">
              <input className="pa-input is-num" inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
            </Field>
          </div>
        </div>
      </Dialog>
    </Page>
  )
}

// Kreditering and Offerter are files of their own (views/credit.tsx: Kreditera, a kreditfaktura's page
// and Ångra kreditering; views/quotes.tsx: the list, an offert's page and the editor in offert mode),
// fetched while the demo is idle (Portal.tsx) and at once on their pages. Once a file is in, its parts
// are drawn straight away: a lazy part shows its frame for a moment on every first draw. Which way a
// part is drawn is chosen when it mounts (useFilePart), so a file arriving later never swaps a part in
// use for a fresh copy.
let CreditFile: typeof import('./credit') | null = null
let QuotesFile: typeof import('./quotes') | null = null
export const loadCredit = () => import('./credit').then((m) => (CreditFile = m))
export const loadQuotes = () => import('./quotes').then((m) => (QuotesFile = m))
const CreditDoc = lazy(() => loadCredit().then((m) => ({ default: m.CreditNotePage })))
const CreditMaker = lazy(() => loadCredit().then((m) => ({ default: m.CreditPage })))
const UncreditDialog = lazy(() => loadCredit().then((m) => ({ default: m.UncreditDialog })))
const QuotesList = lazy(() => loadQuotes().then((m) => ({ default: m.QuotesPage })))
const QuoteEditor = lazy(() => loadQuotes().then((m) => ({ default: m.QuoteEditor })))
const QuoteDoc = lazy(() => loadQuotes().then((m) => ({ default: m.QuotePage })))
/** The part itself when its file is in, else its lazy stand-in (which needs a Suspense around it). */
function useFilePart<P extends object>(inFile: () => ComponentType<P> | undefined, lazyPart: ComponentType<P>): [ComponentType<P>, boolean] {
  const [part] = useState(() => {
    const ready = inFile()
    return [ready ?? lazyPart, !!ready] as [ComponentType<P>, boolean]
  })
  return part
}

/** /invoices/:id/credit: Kreditera. While its file comes, the page's own bar. */
export function CreditRoute() {
  const [Maker, ready] = useFilePart(() => CreditFile?.CreditPage, CreditMaker)
  if (ready) return <Maker />
  return (
    <Suspense fallback={<Page title="Kreditera" parent={{ label: 'Fakturor', href: '/invoices' }}>{null}</Page>}>
      <Maker />
    </Suspense>
  )
}

const newQuoteBtn = <Btn kind="primary" size="tb" icon="plus" href="/invoices/new?type=quote">Ny offert</Btn>

/** Offerter: the app's invoice list in its quotes variant. While its file comes, the page's own bar. */
export function QuotesPage() {
  const [List, ready] = useFilePart(() => QuotesFile?.QuotesPage, QuotesList)
  if (ready) return <List />
  return (
    <Suspense fallback={<Page title="Offerter" actions={newQuoteBtn}>{null}</Page>}>
      <List />
    </Suspense>
  )
}

export { cx }

// Offerter, as the app's: the invoice list in its quotes variant (Öppen, Accepterad, Avböjd, Utgången,
// Alla; Makulerade behind Status), an offert's own page under /invoices/:id with what each state allows
// and the app's confirms, and the editor in offert mode (/invoices/new?type=quote) with its send confirm.
// A file of its own: fetched while the demo is idle, and at once on its pages.
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { Icon, type IconName } from '../icons'
import { TODAY, type InvLine, type Quote } from '../model'
import { QUOTE_LABEL, nextQuoteNo, quoteBilled, quoteLines, quoteNo, quoteStatus, quoteSums, useStore, invNo, type QuoteStatus } from '../store'
import { Badge, Btn, Dialog, Empty, Field, KV, Menu, Page, Search, Section, Seg, barRoom, fitting, monthHead, sectionsOf, useKeptHere, usePageWidth, useQuery, useToast, type Col, type TableSection } from '../ui'
import { addDays, cx, daysBetween, kr, num } from '../format'
import { EditorPanes, LinesTable, NewCustomer, Preview, ResponsiveTable, RowsEditor, carryForm, docTypeItems, nextStepOf, printInvoice, takeCarry, typeHref, useCarryDone, usePane } from './sales'

/** An offert's status as the app's chips draw it: Makulerad and Avböjd grey, Utgången a warning, Ej
 *  skickad an outline, Accepterad and Öppen as quiet text. */
export function QuoteStatusTag({ q }: { q: Quote }) {
  const s = quoteStatus(q)
  if (s === 'accepted' || s === 'open') return <span className="pa-muted">{QUOTE_LABEL[s]}</span>
  return <Badge tone={s === 'expired' ? 'warn' : s === 'unsent' ? 'outline' : undefined}>{QUOTE_LABEL[s]}</Badge>
}

// ---------------------------------------------------------------- the list

type QView = 'open' | 'accepted' | 'declined' | 'expired' | 'alla' | 'cancelled'
const VIEWS: { id: Exclude<QView, 'cancelled'>; label: string }[] = [
  { id: 'open', label: 'Öppen' },
  { id: 'accepted', label: 'Accepterad' },
  { id: 'declined', label: 'Avböjd' },
  { id: 'expired', label: 'Utgången' },
  { id: 'alla', label: 'Alla' },
]
const GROUPS = ['customer', 'month', 'none'] as const
type QGroup = (typeof GROUPS)[number]
const GROUP_LABEL: Record<QGroup, string> = { customer: 'Kund', month: 'Månad', none: 'Ingen gruppering' }

/** Which view an offert is in: Öppen holds the unsent ones too; Alla everything but Makulerade. */
function inView(q: Quote, v: QView): boolean {
  if (v === 'cancelled') return !!q.cancelled
  if (q.cancelled) return false
  const s: QuoteStatus = quoteStatus(q)
  if (v === 'alla') return true
  if (v === 'open') return s === 'open' || s === 'unsent'
  return s === v
}

export function QuotesPage() {
  const { books: b } = useStore()
  const [, navigate] = useLocation()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  const [openCust, setOpenCust] = useKeptHere<ReadonlySet<string>>('kunder-öppna', () => new Set())
  const asked = q.get('status')
  const view: QView = asked === 'open' || asked === 'accepted' || asked === 'declined' || asked === 'expired' || asked === 'cancelled' ? asked : 'alla'
  // The sidebar's räkenskapsår, by the offert's date, as the app's list.
  const inYear = b.quotes.filter((x) => !b.year || (x.date >= b.from && x.date <= b.to))
  const count = (v: QView) => inYear.filter((x) => inView(x, v)).length
  const term = search.trim().toLowerCase()
  const total = (x: Quote) => quoteSums(x).total
  const rows = inYear
    .filter((x) => inView(x, view))
    .filter((x) => !term || `${quoteNo(x.no)} ${b.custName(x.cust)} ${total(x)}`.toLowerCase().includes(term))
    .sort((x, y) => (x.date !== y.date ? (x.date < y.date ? 1 : -1) : y.no - x.no))
  const g = q.get('group')
  const group: QGroup = g === 'customer' || g === 'month' ? g : 'none'
  const toggle = (key: string) =>
    setOpenCust((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  const sections: TableSection<Quote>[] | undefined =
    group === 'customer' && rows.length
      ? sectionsOf(rows, (x) => x.cust, (a, c) => b.custName(a).localeCompare(b.custName(c), 'sv'), (key, list) => ({
          head: null,
          fold: { open: openCust.has(key), onToggle: () => toggle(key), name: b.custName(key), count: list.length, sum: num(list.reduce((s, x) => s + total(x), 0)) },
        }))
      : group === 'month' && rows.length
        ? sectionsOf(rows, (x) => x.date.slice(0, 7), (a, c) => c.localeCompare(a), (key, list) => ({ head: `${monthHead(key)} (${list.length})` }))
        : undefined
  // The app's columns: Nr (a link), Kund, Giltig till (right), Belopp with moms, Status.
  const cols: Col<Quote>[] = [
    { key: 'n', label: 'Nr', cell: (x) => <span className="pa-num">{quoteNo(x.no)}</span>, cls: 'is-nowrap', shrink: true, phone: false },
    { key: 'k', label: 'Kund', cell: (x) => <span className="pa-invcust" title={b.custName(x.cust)}>{b.custName(x.cust)}</span>, cls: 'is-cut', phone: 'title' },
    { key: 'g', label: 'Giltig till', align: 'r', cell: (x) => x.valid, cls: 'is-date pa-invdue', phone: false },
    { key: 'b', label: 'Belopp', align: 'r', cell: (x) => <span className="pa-num">{num(total(x))}</span>, cls: 'is-nowrap', phone: 'amount' },
    { key: 's', label: 'Status', cell: (x) => <QuoteStatusTag q={x} />, cls: 'is-nowrap', phone: 'sub' },
  ]
  const phoneCols: Col<Quote>[] = [
    { key: 'k', label: 'Kund', cell: (x) => b.custName(x.cust), phone: 'title' },
    { key: 'b', label: 'Belopp', align: 'r', cell: (x) => num(total(x)), phone: 'amount' },
    { key: 'p', label: 'Nr', cell: (x) => `Offert ${quoteNo(x.no)} · ${x.date}`, phone: 'sub' },
    { key: 's', label: 'Status', cell: (x) => <QuoteStatusTag q={x} />, phone: 'sub' },
  ]
  const newBtn = <Btn kind="primary" size="tb" icon="plus" href="/invoices/new?type=quote">Ny offert</Btn>
  if (b.quotes.length === 0)
    return (
      <Page title="Offerter" actions={newBtn}>
        <Empty icon="document" title="Inga offerter ännu" text="Skapa en offert och skicka den till kunden.">
          <Btn kind="primary" icon="plus" href="/invoices/new?type=quote">Ny offert</Btn>
        </Empty>
      </Page>
    )
  const cancelled = count('cancelled')
  const empty = term ? (
    <Empty icon="magnifyingGlass" title={`Inga offerter matchar "${search.trim()}".`}>
      <Btn onClick={() => setSearch('')}>Rensa sökningen</Btn>
    </Empty>
  ) : inYear.length === 0 ? (
    <Empty icon="document" title={`Inga offerter i ${b.year}`} text="Det finns offerter i andra räkenskapsår." />
  ) : (
    <Empty icon="document" title="Inga offerter här" text={view === 'alla' ? undefined : 'Skapa en offert, eller byt vy för att se fler.'} />
  )
  return (
    <Page title="Offerter" actions={newBtn}>
      <div className="pa-toolbar">
        <Seg label="Filtrera på status" items={VIEWS.map((v) => ({ id: v.id, label: v.label, count: v.id === 'alla' ? undefined : count(v.id) }))} value={view === 'cancelled' ? ('' as 'alla') : view} onChange={(v) => setQ('status', v === 'alla' ? null : v)} />
        {/* Makulerade behind Status, as the app's picker; in use, it names the view and its count. */}
        <Menu
          label="Filtrera på status"
          className={cx('pa-btn is-outline pa-statuspick', view === 'cancelled' && 'is-on')}
          width={200}
          trigger={<>{view === 'cancelled' ? `Makulerade · ${cancelled}` : 'Status'} <Icon name="chevronDown" className="pa-chev" /></>}
          items={[{ label: 'Makulerade', sub: String(cancelled), on: view === 'cancelled', onSelect: () => setQ('status', 'cancelled') }]}
        />
        <span className="pa-spacer" />
        <Search value={search} onChange={setSearch} placeholder="Sök offerter" />
        <Menu
          label="Mer, gruppera offerter"
          className="pa-btn is-outline"
          align="end"
          width={224}
          trigger={<>Mer <Icon name="chevronDown" className="pa-chev" /></>}
          items={[{ heading: 'Gruppera' }, ...GROUPS.map((m) => ({ label: GROUP_LABEL[m], on: group === m, onSelect: () => setQ('group', m === 'none' ? null : m) }))]}
        />
      </div>
      <ResponsiveTable
        rows={rows}
        cols={cols}
        phoneCols={phoneCols}
        onRow={(x) => navigate(`/invoices/${x.id}`)}
        empty={empty}
        rowClass={(x) => (x.cancelled ? 'is-settled' : undefined)}
        sections={sections}
      />
    </Page>
  )
}

// ---------------------------------------------------------------- one offert

type Ask = { what: 'accept' | 'convert' | 'order'; why: 'unsent' | 'expired' }
const ASK_TITLE: Record<Ask['why'], Record<Ask['what'], string>> = {
  unsent: { accept: 'Offerten är inte skickad. Acceptera ändå?', convert: 'Offerten är inte skickad. Skapa faktura ändå?', order: 'Offerten är inte skickad. Skapa order ändå?' },
  expired: { accept: 'Offerten har gått ut. Acceptera ändå?', convert: 'Offerten har gått ut. Skapa faktura ändå?', order: 'Offerten har gått ut. Skapa order ändå?' },
}
const ASK_LABEL: Record<Ask['what'], string> = { accept: 'Acceptera', convert: 'Skapa faktura', order: 'Skapa order' }
function askText(a: Ask, no: string, valid: string): string {
  if (a.why === 'unsent')
    return a.what === 'accept'
      ? `${no} har inte skickats till kunden. Acceptera registrerar att kunden har tackat ja. Skicka offerten först om kunden inte har fått den.`
      : `${no} har inte skickats till kunden. En ${a.what === 'convert' ? 'faktura' : 'kundorder'} skapas från offerten, som markeras som accepterad. Skicka offerten först om kunden inte har fått den.`
  return a.what === 'accept'
    ? `Giltig till ${valid} har passerat. Offerten markeras som accepterad och kan sedan faktureras.`
    : `Giltig till ${valid} har passerat. En ${a.what === 'convert' ? 'faktura' : 'kundorder'} skapas från offerten, som markeras som accepterad.`
}

/** The facts under a send dialog's title, as the app's rows. */
function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="pa-sendrows">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

export function QuotePage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [probe, pageW] = usePageWidth()
  const [ask, setAsk] = useState<Ask | null>(null)
  const [sending, setSending] = useState(false)
  const [part, setPart] = useState(false)
  const qt = b.quotes.find((x) => x.id === id)
  if (!qt)
    return (
      <Page title="Offert" parent={{ label: 'Offerter', href: '/quotes' }}>
        <Empty icon="document" title="Offerten finns inte" text="Den kan ha tagits bort.">
          <Btn href="/quotes">Till Offerter</Btn>
        </Empty>
      </Page>
    )
  const no = quoteNo(qt.no)
  const s = quoteStatus(qt)
  const sums = quoteSums(qt)
  const billed = quoteBilled(b, qt)
  const invs = b.invoices.filter((i) => i.fromQuote?.id === qt.id)
  const order = b.orders.find((o) => o.quote === qt.id)
  const c = b.customers.find((x) => x.id === qt.cust)
  const mailable = !!c?.email
  const live = !qt.cancelled
  const unsent = !qt.sent
  const done = billed >= sums.net || !!order
  const partly = billed > 0 && !done
  const preview = (print = true) => printInvoice(qt.id, print)
  // Acceptera, Skapa faktura and Skapa order ask first: an offert not sent (unless accepted), then one
  // past Giltig till, as the app's.
  const run = (what: Ask['what']) => {
    if (what === 'accept') {
      act.setQuote(qt.id, 'accepted')
      toast('Offerten uppdaterad', 'Offerten är markerad som accepterad.')
    } else if (what === 'convert') {
      const r = act.quoteToInvoice(qt.id)
      if (!r) return toast('Konvertering misslyckades', 'Kunde inte skapa fakturan från dokumentet', { bad: true })
      toast('Konverterad till faktura', `Faktura ${r.no} har skapats`)
      navigate(`/invoices/${r.id}`)
    } else {
      const r = act.orderFromQuote(qt.id)
      if (!r) return toast('Kunde inte skapa ordern', undefined, { bad: true })
      toast('Kundorder skapad', `Kundorder OR-${r.no} har skapats`)
      navigate(`/sales-orders/${r.id}`)
    }
  }
  const tryRun = (what: Ask['what']) => {
    if (qt.state !== 'accepted' && unsent) return setAsk({ what, why: 'unsent' })
    if (qt.state !== 'accepted' && s === 'expired') return setAsk({ what, why: 'expired' })
    run(what)
  }
  const decline = () => {
    act.setQuote(qt.id, 'declined')
    toast('Offerten uppdaterad', 'Offerten är markerad som avböjd.')
  }
  const cancel = () => {
    act.cancelQuote(qt.id)
    toast('Uppdaterad', 'Fakturan är nu markerad som makulerad')
    navigate('/quotes')
  }
  type A = { label: string; icon?: IconName; run: () => void; danger?: boolean }
  const sendAct: A = mailable ? { label: 'Skicka via e-post', icon: 'paperAirplane', run: () => setSending(true) } : { label: 'Markera som skickad', run: () => setSending(true) }
  // What the bar holds and what the "..." menu holds, per state, as the app's quote page.
  let outline: A[] = [{ label: 'Förhandsgranska', icon: 'eye', run: () => preview(false) }]
  let primary: A | null = null
  let more: A[] = []
  const pdf: A = { label: 'Ladda ner PDF', icon: 'arrowDownTray', run: () => preview() }
  const makulera: A = { label: 'Makulera', danger: true, run: cancel }
  const avboj: A = { label: 'Avböj', run: decline }
  const partAct: A = { label: 'Skapa delfaktura', run: () => setPart(true) }
  if (!live) more = [pdf]
  else if (done) more = [pdf, makulera]
  else if (partly) {
    primary = { label: 'Fakturera resten', run: () => run('convert') }
    more = [partAct, pdf, makulera]
  } else if (qt.state === 'accepted') {
    if (unsent) outline = [...outline, sendAct]
    primary = { label: 'Skapa faktura', run: () => run('convert') }
    more = [{ label: 'Skapa order', icon: 'clipboardDocumentList', run: () => run('order') }, partAct, pdf, avboj, makulera]
  } else if (unsent) {
    if (qt.state === 'open') outline = [{ label: 'Redigera', icon: 'pencilSquare', run: () => navigate(`/invoices/new?type=quote&id=${qt.id}`) }, ...outline]
    primary = sendAct
    more = [
      { label: 'Acceptera', run: () => tryRun('accept') },
      ...(qt.state !== 'declined'
        ? [
            { label: 'Skapa faktura', run: () => tryRun('convert') },
            { label: 'Skapa order', icon: 'clipboardDocumentList' as const, run: () => tryRun('order') },
          ]
        : []),
      pdf,
      ...(qt.state === 'open' ? [avboj] : []),
      makulera,
    ]
  } else if (qt.state === 'declined') {
    outline = [...outline, { label: 'Acceptera', run: () => tryRun('accept') }]
    more = [pdf, makulera]
  } else {
    outline = [...outline, { label: 'Acceptera', run: () => tryRun('accept') }]
    primary = { label: 'Skapa faktura', run: () => tryRun('convert') }
    more = [{ label: 'Skapa order', icon: 'clipboardDocumentList', run: () => tryRun('order') }, pdf, avboj, makulera]
  }
  // As many outline actions as fit beside the title stay in the bar; the rest fold into "...".
  const shown = fitting(outline, barRoom(pageW, primary?.label ?? null))
  const menu = [...outline.slice(shown), ...more]
  const created = qt.created ? qt.created.replace('T', ' ').slice(0, 16) : qt.date
  return (
    <Page
      title={`Offert ${no}`}
      parent={{ label: 'Offerter', href: '/quotes' }}
      meta={<QuoteStatusTag q={qt} />}
      actions={
        <>
          {outline.slice(0, shown).map((a) => (
            <Btn key={a.label} size="tb" icon={a.icon} onClick={a.run}>{a.label}</Btn>
          ))}
          {primary && <Btn kind="primary" size="tb" icon={primary.icon} onClick={primary.run}>{primary.label}</Btn>}
          <Menu
            label="Fler alternativ"
            className="pa-btn is-ghost is-icon is-tb"
            align="end"
            trigger={<Icon name="ellipsisHorizontal" />}
            items={menu.flatMap((a) => [...(a.danger ? ['sep' as const] : []), { label: a.label, icon: a.icon, danger: a.danger, onSelect: a.run }])}
          />
        </>
      }
    >
      <div ref={probe} className="pa-so-probe" aria-hidden />
      <div className="pa-stack">
        <section style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h2 className="pa-h">{b.custName(qt.cust)}</h2>
            <p className="pa-muted">
              Skapad {created}
              {qt.sent && ` · Skickad ${qt.sent}`}
            </p>
          </div>
          <p className="pa-display" style={{ fontSize: 32, lineHeight: '40px' }}>{kr(sums.total)}</p>
        </section>
        <div className="pa-two">
          <div className="pa-stack">
            <Section title="Fakturarader">
              <LinesTable lines={quoteLines(qt)} net={sums.net} vat={sums.vat} total={sums.total} totalLabel="Summa" />
            </Section>
            {qt.note && (
              <Section title="Anteckningar">
                <p style={{ whiteSpace: 'pre-wrap' }}>{qt.note}</p>
              </Section>
            )}
          </div>
          <div className="pa-stack">
            <Section title="Kund">
              <KV left rows={[['Namn', c?.name ?? ''], ['Org.nr', c?.org ?? ''], ['E-post', c?.email ?? ''], ['Ort', c?.city ?? ''], ['Er referens', qt.yourRef ?? c?.ref ?? '']]} />
            </Section>
            <Section title="Detaljer">
              <KV
                left
                rows={[
                  ['Fakturadatum', qt.date],
                  ['Giltig till', qt.valid],
                  ['Valuta', 'SEK'],
                  ['Vår referens', qt.ourRef ?? b.user.name],
                  ...(invs.length
                    ? [[
                        'Fakturerad',
                        <span key="f">
                          {kr(billed)} av {kr(sums.net)} exkl. moms:{' '}
                          {invs.map((i, k) => (
                            <span key={i.id}>
                              {k > 0 && ', '}
                              <Link href={`/invoices/${i.id}`} className="pa-link">Faktura {invNo(i)}</Link>
                            </span>
                          ))}
                        </span>,
                      ] as [string, ReactNode]]
                    : []),
                  ...(order ? [['Kundorder', <Link key="o" href={`/sales-orders/${order.id}`} className="pa-link">OR-{order.no}</Link>] as [string, ReactNode]] : []),
                ]}
              />
            </Section>
          </div>
        </div>
      </div>
      <Dialog
        open={!!ask}
        onClose={() => setAsk(null)}
        title={ask ? ASK_TITLE[ask.why][ask.what] : ''}
        narrow
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAsk(null)}>Avbryt</Btn>
            <Btn kind="primary" onClick={() => { const a = ask; setAsk(null); if (a) run(a.what) }}>{ask ? ASK_LABEL[ask.what] : ''}</Btn>
          </>
        }
      >
        {ask && <p>{askText(ask, no, qt.valid)}</p>}
      </Dialog>
      <SendQuoteDialog open={sending} onClose={() => setSending(false)} q={qt} />
      {part && <PartDialog q={qt} onClose={() => setPart(false)} />}
    </Page>
  )
}

/**
 * The offert page's send step, as the app's SendInvoiceDialog for a quote: by e-mail when the customer
 * has an address ("Skicka offert"), else marked as sent ("Markera som skickad"). An offert books nothing.
 */
function SendQuoteDialog({ open, onClose, q }: { open: boolean; onClose: () => void; q: Quote }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const c = b.customers.find((x) => x.id === q.cust)
  const email = c?.email
  const no = quoteNo(q.no)
  const send = () => {
    onClose()
    if (email) {
      act.sendQuote(q.id, 'email')
      toast('Offert skickad', `Offerten har skickats till ${email}`)
    } else {
      act.sendQuote(q.id, 'manual')
      toast('Offert markerad som skickad', undefined, { label: 'Ladda ner PDF', run: () => printInvoice(q.id) })
    }
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={email ? `Skicka offert: ${no}` : `Markera som skickad: ${no}`}
      enter={send}
      enterAll="primary"
      foot={
        <>
          <p className="pa-consequence">{email ? `Mejlas till ${email}.` : 'Inget mejlas härifrån.'}</p>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" onClick={send}>{email ? 'Skicka offert' : 'Markera som skickad'}</Btn>
        </>
      }
    >
      <div className="pa-sendbody">
        <p className="pa-senddesc">
          {c?.name ?? ''} · <span className="pa-nobr">{kr(quoteSums(q).total)}</span>
        </p>
        <p>{email ? `Offerten skickas som PDF till ${email}. En offert bokförs inte, så ingen verifikation skapas.` : 'Offerten markeras som skickad, men inget e-postmeddelande skickas. En offert bokförs inte.'}</p>
      </div>
    </Dialog>
  )
}

/** Skapa delfaktura: a percent or an amount of what is left, as the app's dialog. */
function PartDialog({ q, onClose }: { q: Quote; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [mode, setMode] = useState<'percent' | 'amount'>('percent')
  const [value, setValue] = useState('')
  const sums = quoteSums(q)
  const billed = quoteBilled(b, q)
  const left = sums.net - billed
  const n = Number(value.replace(/\s/g, '').replace(',', '.'))
  const amount = !value.trim() || !Number.isFinite(n) ? 0 : mode === 'percent' ? Math.round((sums.net * n) / 100) : Math.round(n)
  const ok = amount > 0 && amount <= left
  const make = () => {
    if (!ok) return
    const r = act.quoteToInvoice(q.id, amount)
    onClose()
    if (!r) return toast('Konvertering misslyckades', 'Kunde inte skapa fakturan från dokumentet', { bad: true })
    toast('Konverterad till faktura', `Faktura ${r.no} har skapats`)
    navigate(`/invoices/${r.id}`)
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Delfaktura från offert ${quoteNo(q.no)}`}
      narrow
      enter={make}
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={!ok} onClick={make}>Skapa delfaktura</Btn>
        </>
      }
    >
      <div className="pa-form">
        <p className="pa-muted">Fakturera en del av offerten. Varje rad på offerten faktureras med sin andel och sin moms, och offerten visar vad som är fakturerat.</p>
        <p>Offerten {kr(sums.net)} exkl. moms. Fakturerat {kr(billed)}, kvar {kr(left)}.</p>
        <Seg
          label="Del som procent eller belopp"
          items={[
            { id: 'percent' as const, label: 'Procent' },
            { id: 'amount' as const, label: 'Belopp' },
          ]}
          value={mode}
          onChange={(v) => {
            setMode(v)
            setValue('')
          }}
        />
        <Field
          label={mode === 'percent' ? 'Andel av offerten (%)' : 'Belopp exkl. moms'}
          error={value.trim() && !ok ? `Ange en del över noll och högst det som återstår (${kr(left)}).` : undefined}
          hint={ok ? (amount === left ? `Fakturan tar resten av offerten: ${kr(amount)} exkl. moms, och får ett F-nummer.` : `Fakturan blir ${kr(amount)} exkl. moms och får ett F-nummer.`) : undefined}
        >
          <input className="pa-input is-num" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- the editor in offert mode

type How = 'email' | 'manual' | 'create'

/**
 * Ny offert, as the app's editor in quote mode: Offertdatum and Giltig till (30 days on, set once), the
 * rows summed as Summa, no payment section, and the preview as the customer's PDF (OFFERT, no payment
 * area). The primary sends the customer's way (e-post, else marked as sent with the PDF); the caret
 * also makes it without sending. Every way asks first; the OF- number is taken then.
 */
export function QuoteEditor() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [q] = useQuery()
  // Redigera: an offert made and not yet sent opens here and keeps its OF- number.
  const existing = b.quotes.find((x) => x.id === q.get('id') && !x.sent && !x.cancelled)
  const [carry] = useState(() => (existing ? null : takeCarry()))
  useCarryDone()
  const firstCust = existing?.cust ?? carry?.cust ?? b.customers.find((x) => !x.archived)?.id ?? ''
  const [cust, setCust] = useState(firstCust)
  const [date, setDate] = useState(existing?.date ?? TODAY)
  const [valid, setValid] = useState(existing?.valid ?? addDays(TODAY, 30))
  const [lines, setLines] = useState<InvLine[]>(
    existing ? quoteLines(existing).map((l) => ({ ...l })) : carry?.lines ?? [{ text: b.articles[0]?.name ?? 'Utveckling', qty: 1, unit: b.articles[0]?.unit ?? 'tim', price: b.articles[0]?.price ?? 1000, vat: 25 }],
  )
  const [note, setNote] = useState(existing?.note ?? carry?.note ?? '')
  const [ourRef, setOurRef] = useState(existing?.ourRef ?? (String(b.settings['inv-ref'] ?? '').trim() || b.user.name))
  const [yourRef, setYourRef] = useState<string | null>(existing?.yourRef ?? null)
  const [newCust, setNewCust] = useState(false)
  const [confirm, setConfirm] = useState<How | null>(null)
  const [pane, paneSwitch, setPane] = usePane()
  const c = b.customers.find((x) => x.id === cust)
  const net = lines.reduce((s, l) => s + Math.round(l.qty * l.price), 0)
  const vat = lines.reduce((s, l) => s + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
  const no = quoteNo(existing?.no ?? nextQuoteNo(b))
  const validBad = !valid
  const ok = !!cust && lines.length > 0 && lines.every((l) => l.text.trim() && l.qty > 0) && net > 0 && !validBad
  const way: How = c?.email ? 'email' : 'manual'
  const label = (how: How) => (how === 'email' ? 'Skicka offert' : how === 'manual' ? 'Markera som skickad och ladda ner' : 'Skapa utan att skicka')
  const save = () => act.saveQuote({ id: existing?.id, cust, date, valid, lines, note: note.trim() || undefined, ourRef: ourRef.trim() || undefined, yourRef: (yourRef ?? c?.ref ?? '').trim() || undefined })
  const go = (how: How) => {
    setConfirm(null)
    const r = save()
    act.sendQuote(r.id, how)
    if (how === 'email') toast('Skickad', `Offert ${quoteNo(r.no)} har skickats till ${c?.email ?? 'kunden'}.`)
    else if (how === 'manual') {
      printInvoice(r.id)
      toast('Markerad som skickad', `Offert ${quoteNo(r.no)} öppnas som PDF, att spara eller skriva ut och skicka själv.`)
    } else toast('Offert skapad', `Offert ${quoteNo(r.no)} har skapats`)
    navigate(`/invoices/${r.id}`)
  }
  const saveChanges = () => {
    const r = save()
    toast('Utkast uppdaterat', 'Ändringarna har sparats.')
    navigate(`/invoices/${r.id}`)
  }
  const ask = (how: How) => ok && setConfirm(how)
  // Cmd/Ctrl+Enter opens the primary's confirm, as the invoice editor's; Enter in the confirm sends.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey) || confirm || document.querySelector('.pa-dialog, .pa-drawer')) return
      e.preventDefault()
      if (existing) saveChanges()
      else ask(way)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const saved = existing?.created ? existing.created.slice(11, 16) : ''
  return (
    <Page
      editor
      title={existing ? 'Offert' : 'Ny offert'}
      // A saved offert keeps its type (its OF- number is its own series), as the app's.
      titleMenu={existing ? undefined : docTypeItems('quote', b.settings, (type) => { carryForm({ cust, lines, note }); navigate(typeHref(type)) })}
      parent={{ label: 'Offerter', href: '/quotes' }}
      help="Fyll i till vänster. Till höger ser du PDF:en som kunden får, uppdaterad medan du skriver. Numret låses när offerten sparas. Cmd/Ctrl+Enter skickar."
      meta={<span className="pa-recfacts">{existing ? `Utkast${saved ? ` · sparat ${saved}` : ''}` : `Utkast · får nummer ${no} när den sparas`}</span>}
      actions={
        <>
        {paneSwitch}
        <span className="pa-split">
          <Btn kind="primary" size="tb" icon={existing ? undefined : 'paperAirplane'} disabled={!ok} onClick={() => (existing ? saveChanges() : ask(way))}>
            {existing ? 'Spara ändringar' : label(way)}
          </Btn>
          <Menu
            label="Fler sätt att skicka och spara"
            className="pa-btn is-primary is-tb"
            align="end"
            disabled={!ok}
            trigger={<Icon name="chevronDown" />}
            items={[
              { label: 'Skicka via e-post', icon: 'paperAirplane', on: !existing && way === 'email', disabled: !c?.email, sub: c?.email ? undefined : 'Kunden saknar e-postadress.', onSelect: () => ask('email') },
              { label: 'Markera som skickad och ladda ner', icon: 'paperAirplane', on: !existing && way === 'manual', onSelect: () => ask('manual') },
              ...(existing ? [] : ['sep' as const, { label: 'Skapa utan att skicka', icon: 'documentText' as const, onSelect: () => ask('create') }]),
            ]}
          />
        </span>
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
                    setCust(e.target.value)
                    setYourRef(null)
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
            </div>
          </Section>
          <Section title="Detaljer">
            <div className="pa-row2">
              <Field label="Offertdatum">
                <input className="pa-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              {/* Giltig till is set once, 30 days on; it does not follow Offertdatum, as the app's. */}
              <Field label="Giltig till" hint={validBad ? undefined : `${daysBetween(date, valid)} dagar`} error={validBad ? 'Giltig till krävs' : undefined}>
                <input className="pa-input" type="date" value={valid} onChange={(e) => setValid(e.target.value)} />
              </Field>
            </div>
          </Section>
          <RowsEditor lines={lines} setLines={setLines} sumLabel="Summa" />
          <Section title="Anteckning" action={<span className="pa-xs pa-muted">Bara den här offerten</span>}>
            <textarea className="pa-textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Skriv en rad till kunden (valfritt)" />
          </Section>
        </div>
        }
        preview={<Preview cust={c} date={date} due={valid} lines={lines} net={net} vat={vat} no={no} note={note} quote={no} ourRef={ourRef} yourRef={yourRef ?? c?.ref ?? ''} docId={existing?.id} step={nextStepOf(setPane, { cust, date, due: valid, dueLabel: 'ange giltig till', lines })} />}
      />
      <NewCustomer open={newCust} onClose={() => setNewCust(false)} onCreated={(cid) => setCust(cid)} />
      <QuoteConfirm open={!!confirm} how={confirm ?? way} no={no} name={c?.name ?? 'kunden'} email={c?.email} total={net + vat} valid={valid} label={label(confirm ?? way)} onClose={() => setConfirm(null)} onConfirm={() => confirm && go(confirm)} />
    </Page>
  )
}

/** The editor's confirm, as the app's for an offert: the question as the title, then Till (or Utskick),
 *  Nummer and Summa with its Giltig till. Nothing is booked. Enter confirms. */
function QuoteConfirm({ open, how, no, name, email, total, valid, label, onClose, onConfirm }: { open: boolean; how: How; no: string; name: string; email?: string; total: number; valid: string; label: string; onClose: () => void; onConfirm: () => void }) {
  const title = how === 'email' ? `Skicka offert ${no} till ${name}?` : how === 'manual' ? `Markera offert ${no} som skickad?` : `Skapa offert ${no}?`
  const rows: [string, ReactNode][] = [
    ...(how === 'email' ? [['Till', `${email ?? ''}, med PDF`] as [string, ReactNode]] : []),
    ...(how === 'manual' ? [['Utskick', 'Du skickar själv. PDF:en laddas ner.'] as [string, ReactNode]] : []),
    ['Nummer', `${no}, låses nu`],
    ['Summa', `${kr(total)}, giltig till ${valid}`],
  ]
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      enter={onConfirm}
      enterAll="primary"
      foot={
        <>
          {how === 'create' && <p className="pa-consequence">Inget skickas nu. Du skickar den från dess sida.</p>}
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" onClick={onConfirm}>{label}</Btn>
        </>
      }
    >
      <div className="pa-sendbody">
        <Facts rows={rows} />
      </div>
    </Dialog>
  )
}

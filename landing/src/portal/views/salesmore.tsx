// Försäljning's rarer pages, a file of their own (fetched while the demo is idle): Kundorder (the app's
// /sales-orders: the list, the form, the order with its deliveries and invoices) and Återkommande
// fakturor (/invoices/recurring: the schedules and their dialog). Nothing on an order is booked; an
// order's invoices are ordinary drafts.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { Icon } from '../icons'
import { TODAY, type Order, type OrderLine, type Schedule, type SchedLine, type Trip } from '../model'
import { defaultTerms, invNo, nextRun, quoteNo, useStore, type Books } from '../store'
import { Badge, Btn, Dialog, Empty, Help, Menu, Page, Search, Table, barRoom, fitting, useIsPhone, useKeptHere, usePageWidth, useQuery, useToast, type Col } from '../ui'
import { addDays, cx, kr, num } from '../format'
import { InvoiceStatus } from './sales'


// ---------------------------------------------------------------- what an order shows

type OrderStatus = Order['state'] | 'completed'
const STATUS_LABEL: Record<OrderStatus, string> = { draft: 'Utkast', confirmed: 'Bekräftad', completed: 'Slutförd', cancelled: 'Makulerad' }
const UNITS = ['st', 'tim', 'dag', 'månad', 'km', 'kg', 'm', 'kvm', 'år', 'l', 'm3', 'vecka']
const VATS: [number, string][] = [[25, '25%'], [12, '12%'], [6, '6%'], [0, '0% (momsfritt)']]
const CURRENCIES = ['SEK', 'EUR', 'USD', 'GBP', 'NOK', 'DKK', 'CHF', 'CAD', 'AUD']

const lineNet = (l: OrderLine) => (l.textRow ? 0 : Math.round(l.qty * l.price * (1 - (l.disc ?? 0) / 100)))
const lineVat = (l: OrderLine) => Math.round((lineNet(l) * l.vat) / 100)
const orderNet = (o: { lines: OrderLine[] }) => o.lines.reduce((s, l) => s + lineNet(l), 0)
const orderVat = (o: { lines: OrderLine[] }) => o.lines.reduce((s, l) => s + lineVat(l), 0)
/** A quantity as the app prints it: up to three decimals, a decimal comma (2,5). */
const qtyText = (n: number) => String(Math.round(n * 1000) / 1000).replace('.', ',')

/** How much of each row is on the order's invoices (drafts count; a removed draft does not). */
export function invoicedOf(b: Books, o: Order): number[] {
  const out = o.lines.map(() => 0)
  for (const i of b.invoices) {
    if (i.order?.id !== o.id || i.note === 'deleted') continue
    i.order.qty.forEach((q, k) => {
      if (k < out.length) out[k] += q
    })
  }
  return out
}
const products = (o: Order) => o.lines.map((l, i) => ({ l, i })).filter(({ l }) => !l.textRow && l.qty > 0)

/** Slutförd is never a button: a confirmed order whose every row is fully invoiced. */
export function statusOf(b: Books, o: Order): OrderStatus {
  if (o.state !== 'confirmed') return o.state
  const inv = invoicedOf(b, o)
  const ps = products(o)
  return ps.length > 0 && ps.every(({ l, i }) => inv[i] >= l.qty) ? 'completed' : 'confirmed'
}
function progress(o: Order, got: (i: number) => number, words: [string, string, string]) {
  const ps = products(o)
  if (ps.length > 0 && ps.every(({ l, i }) => got(i) >= l.qty)) return words[2]
  return ps.some(({ i }) => got(i) > 0) ? words[1] : words[0]
}
const deliveryText = (o: Order) => progress(o, (i) => o.lines[i].delivered ?? 0, ['Ej levererad', 'Delvis levererad', 'Levererad'])
const invoicingText = (o: Order, inv: number[]) => progress(o, (i) => inv[i], ['Ej fakturerad', 'Delvis fakturerad', 'Fakturerad'])

function OrderChip({ s }: { s: OrderStatus }) {
  if (s === 'draft') return <Badge tone="outline">Utkast</Badge>
  if (s === 'cancelled') return <Badge tone="bad">Makulerad</Badge>
  return <span className="pa-muted">{STATUS_LABEL[s]}</span>
}

// ---------------------------------------------------------------- Kundorder, the list

export function OrdersPage() {
  const { books: b } = useStore()
  const [, navigate] = useLocation()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  const st = q.get('status') as OrderStatus | null
  const status: OrderStatus | null = st && st in STATUS_LABEL ? st : null
  const term = search.trim().toLowerCase()
  const rows = b.orders
    .filter((o) => !status || statusOf(b, o) === status)
    .filter((o) => !term || `or-${o.no} ${b.custName(o.cust)}`.toLowerCase().includes(term))
  const cols: Col<Order>[] = [
    { key: 'n', label: 'Nr', cell: (o) => <span className="pa-muted pa-num">OR-{o.no}</span>, cls: 'is-nowrap', shrink: true, phone: false },
    {
      key: 'k',
      label: 'Kund',
      cell: (o) => (
        <Link href={`/customers/${o.cust}`} className="pa-so-cust" onClick={(e) => e.stopPropagation()}>
          {b.custName(o.cust)}
        </Link>
      ),
      cls: 'is-cut',
      phone: false,
    },
    // On a phone the whole row opens the order, so its title is the customer's name as text.
    { key: 'kp', label: 'Kund', cell: (o) => b.custName(o.cust), desk: false, phone: 'title' },
    { key: 'd', label: 'Orderdatum', cell: (o) => o.date, cls: 'is-date', phone: false },
    { key: 's', label: 'Status', cell: (o) => <OrderChip s={statusOf(b, o)} />, cls: 'is-nowrap', phone: 'sub' },
    { key: 'l', label: 'Leverans', cell: (o) => <span className="pa-muted">{deliveryText(o)}</span>, cls: 'is-nowrap', roomy: true, phone: false },
    { key: 'f', label: 'Fakturering', cell: (o) => <span className="pa-muted">{invoicingText(o, invoicedOf(b, o))}</span>, cls: 'is-nowrap', roomy: true, phone: false },
    { key: 'b', label: 'Belopp', align: 'r', cell: (o) => <span className="pa-num">{num(orderNet(o) + orderVat(o))}</span>, cls: 'is-nowrap', phone: 'amount' },
    { key: 'p', label: 'Nr', cell: (o) => `OR-${o.no} · ${o.date}`, desk: false, phone: 'sub' },
  ]
  const none = b.orders.length === 0
  return (
    <Page title="Kundorder" actions={<Btn kind="primary" size="tb" icon="plus" href="/sales-orders/new">Ny kundorder</Btn>}>
      {none ? (
        <Empty icon="clipboardDocumentList" title="Inga kundorder ännu" text="Skapa en kundorder när ni är överens om ett åtagande. Ordern bokförs inte; leverans och fakturering registreras steg för steg.">
          <Btn kind="primary" href="/sales-orders/new">Skapa kundorder</Btn>
        </Empty>
      ) : (
        <>
          <div className="pa-toolbar">
            <Menu
              label={`Status: ${status ? STATUS_LABEL[status] : 'Alla'}`}
              className="pa-btn is-outline"
              width={200}
              trigger={<>{status ? STATUS_LABEL[status] : 'Alla'} <Icon name="chevronDown" className="pa-chev" /></>}
              items={[
                { label: 'Alla', on: !status, onSelect: () => setQ('status', null) },
                ...(['draft', 'confirmed', 'completed', 'cancelled'] as const).map((k) => ({ label: STATUS_LABEL[k], on: status === k, onSelect: () => setQ('status', k) })),
              ]}
            />
            <span className="pa-spacer" />
            <Search value={search} onChange={setSearch} placeholder="Sök ordernummer eller kund" />
          </div>
          <Table
            rows={rows}
            cols={cols}
            rowKey={(o) => o.id}
            onRow={(o) => navigate(`/sales-orders/${o.id}`)}
            foot={rows.length > 0 ? <td colSpan={7}>{rows.length} kundorder</td> : undefined}
            empty={
              term ? (
                <p className="pa-so-none">
                  Ingen kundorder matchar "{search.trim()}".{' '}
                  <button type="button" className="pa-link" onClick={() => setSearch('')}>Rensa sökningen</button>
                </p>
              ) : (
                <p className="pa-so-none">Inga kundorder med den statusen.</p>
              )
            }
          />
        </>
      )}
    </Page>
  )
}

// ---------------------------------------------------------------- Ny kundorder, Redigera

type FormLine = { text: string; qty: string; unit: string; price: string; disc: string; vat: number; textRow?: boolean; delivered?: number }
const blankLine = (): FormLine => ({ text: '', qty: '1', unit: 'st', price: '', disc: '', vat: 25 })
const numIn = (v: string) => Number(v.replace(/\s/g, '').replace(',', '.')) || 0

/** Ny kundorder and Redigera share the form; keyed by the order, so moving between them starts afresh. */
export function OrderEditor() {
  const { id } = useParams<{ id?: string }>()
  return <OrderForm key={id ?? 'new'} />
}

function OrderForm() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const { id } = useParams<{ id?: string }>()
  const o = id ? b.orders.find((x) => x.id === id) : undefined
  const editing = !!id
  const inv = o ? invoicedOf(b, o) : []
  const [f, setF] = useState(() => ({
    cust: o?.cust ?? '',
    date: o?.date ?? TODAY,
    want: o?.want ?? '',
    currency: o?.currency ?? 'SEK',
    yourRef: o?.yourRef ?? '',
    ourRef: o?.ourRef ?? '',
    mark: o?.mark ?? '',
    notes: o?.notes ?? '',
  }))
  const [lines, setLines] = useState<FormLine[]>(() =>
    o ? o.lines.map((l) => ({ text: l.text, qty: qtyText(l.qty), unit: l.unit, price: String(l.price), disc: l.disc ? String(l.disc) : '', vat: l.vat, textRow: l.textRow, delivered: l.delivered })) : [blankLine()],
  )
  const [tried, setTried] = useState(false)
  // Only an Utkast or a Bekräftad order can be edited: any other goes back to its page, as the app's.
  const locked = !!o && statusOf(b, o) !== 'draft' && statusOf(b, o) !== 'confirmed'
  useEffect(() => {
    if (!locked || !o) return
    toast('Kundordern kan inte redigeras i sin nuvarande status.', undefined, { bad: true })
    navigate(`/sales-orders/${o.id}`, { replace: true })
  }, [locked]) // eslint-disable-line react-hooks/exhaustive-deps
  if (editing && !o)
    return (
      <Page title="Kundordern hittades inte" parent={{ label: 'Kundorder', href: '/sales-orders' }}>
        <Empty icon="clipboardDocumentList" title="Kundordern hittades inte">
          <Btn href="/sales-orders">Tillbaka till listan</Btn>
        </Empty>
      </Page>
    )
  if (locked) return null
  const set = (k: number, p: Partial<FormLine>) => setLines((ls) => ls.map((l, i) => (i === k ? { ...l, ...p } : l)))
  const asLines = (): OrderLine[] =>
    lines.map((l) =>
      l.textRow
        ? { text: l.text, qty: 0, unit: '', price: 0, vat: 0, textRow: true }
        : { text: l.text.trim(), qty: numIn(l.qty), unit: l.unit, price: Math.round(numIn(l.price)), vat: l.vat, ...(numIn(l.disc) ? { disc: Math.min(100, numIn(l.disc)) } : {}), ...(l.delivered ? { delivered: l.delivered } : {}) },
    )
  const cur = asLines()
  const net = orderNet({ lines: cur })
  const vat = orderVat({ lines: cur })
  const custErr = tried && !f.cust ? 'Välj en kund' : undefined
  const linesErr = tried && !cur.some((l) => !l.textRow && l.text) ? 'Lägg till minst en orderrad med beskrivning' : undefined
  const back = o ? `/sales-orders/${o.id}` : '/sales-orders'
  const submit = () => {
    setTried(true)
    if (!f.cust || !cur.some((l) => !l.textRow && l.text)) return
    const r = act.saveOrder({
      id: o?.id,
      cust: f.cust,
      date: f.date || TODAY,
      want: f.want || undefined,
      currency: f.currency,
      yourRef: f.yourRef.trim() || undefined,
      ourRef: f.ourRef.trim() || undefined,
      mark: f.mark.trim() || undefined,
      notes: f.notes.trim() || undefined,
      lines: cur.filter((l) => l.textRow || l.text),
      lastDelivery: o?.lastDelivery,
      confSent: o?.confSent,
      quote: o?.quote,
    })
    toast(o ? 'Kundordern är sparad' : `Kundorder OR-${r.no} skapad`)
    navigate(`/sales-orders/${r.id}`)
  }
  const articles = b.articles.filter((a) => !a.inactive)
  return (
    <Page
      title={o ? `Redigera kundorder OR-${o.no}` : 'Ny kundorder'}
      parent={{ label: 'Kundorder', href: '/sales-orders' }}
      actions={
        <>
          <Btn kind="ghost" size="tb" onClick={() => navigate(back)}>Avbryt</Btn>
          <Btn kind="primary" size="tb" onClick={submit}>{o ? 'Spara ändringar' : 'Skapa kundorder'}</Btn>
        </>
      }
    >
      <div className="pa-so-form">
        <DSec kicker="Kund">
          <label className="pa-field pa-so-custpick">
            <select className="pa-select" aria-label="Kund" value={f.cust} onChange={(e) => setF({ ...f, cust: e.target.value, yourRef: f.yourRef || (b.customers.find((c) => c.id === e.target.value)?.ref ?? '') })}>
              <option value="">{b.customers.length ? 'Välj kund' : 'Inga kunder ännu. Lägg till en kund först.'}</option>
              {b.customers.filter((c) => !c.archived || c.id === f.cust).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            {custErr && <span className="pa-err">{custErr}</span>}
          </label>
        </DSec>
        <DSec kicker="Uppgifter">
          <div className="pa-so-grid">
            <OptField label="Orderdatum">
              <input className="pa-input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            </OptField>
            <OptField label="Önskat leveransdatum" opt>
              <input className="pa-input" type="date" value={f.want} onChange={(e) => setF({ ...f, want: e.target.value })} />
            </OptField>
            <OptField label="Valuta">
              <select className="pa-select" value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>
                {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </OptField>
            <OptField label="Er referens" opt>
              <input className="pa-input" maxLength={200} value={f.yourRef} onChange={(e) => setF({ ...f, yourRef: e.target.value })} />
            </OptField>
            <OptField label="Vår referens" opt>
              <input className="pa-input" maxLength={200} value={f.ourRef} onChange={(e) => setF({ ...f, ourRef: e.target.value })} />
            </OptField>
            <OptField label="Märkning" opt>
              <input className="pa-input" placeholder="T.ex. kundens inköpsordernummer" value={f.mark} onChange={(e) => setF({ ...f, mark: e.target.value })} />
            </OptField>
            <OptField label="Anteckningar" opt wide>
              <textarea className="pa-textarea" rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
            </OptField>
          </div>
        </DSec>
        <DSec kicker="Orderrader">
          <div className="pa-so-lines-wrap">
            <table className="pa-so-lines">
              <thead>
                <tr>
                  <th className="is-desc">Beskrivning</th>
                  <th className="is-qty">Antal</th>
                  <th className="is-unit">Enhet</th>
                  <th className="is-price">À-pris</th>
                  <th className="is-disc">Rabatt %</th>
                  <th className="is-vat">Moms</th>
                  <th className="is-amt">Belopp</th>
                  <th className="is-del"><span className="pa-sr">Ta bort rad</span></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, k) =>
                  l.textRow ? (
                    <tr key={k} className="is-text">
                      <td className="is-textcell" colSpan={7}>
                        <input className="pa-input" placeholder="Textrad" aria-label="Textrad" value={l.text} onChange={(e) => set(k, { text: e.target.value })} />
                      </td>
                      <td className="is-del">
                        <Btn kind="ghost" size="icon" icon="trash" title="Ta bort rad" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((_, i) => i !== k))} />
                      </td>
                    </tr>
                  ) : (
                    <tr key={k}>
                      <td className="is-desc">
                        <input
                          className="pa-input"
                          list="pa-so-articles"
                          placeholder="Beskrivning"
                          aria-label="Beskrivning"
                          value={l.text}
                          onChange={(e) => {
                            const a = articles.find((x) => x.name === e.target.value)
                            set(k, a ? { text: a.name, unit: a.unit, price: String(a.price) } : { text: e.target.value })
                          }}
                        />
                        {editing && inv[k] > 0 && <span className="pa-xs pa-muted pa-so-billed">{qtyText(inv[k])} fakturerat</span>}
                      </td>
                      <td className="is-qty">
                        <input className="pa-input is-num" inputMode="decimal" aria-label="Antal" value={l.qty} onChange={(e) => set(k, { qty: e.target.value })} />
                      </td>
                      <td className="is-unit">
                        <select className="pa-select" aria-label="Enhet" value={l.unit} onChange={(e) => set(k, { unit: e.target.value })}>
                          {(UNITS.includes(l.unit) ? UNITS : [l.unit, ...UNITS]).map((u) => <option key={u}>{u}</option>)}
                        </select>
                      </td>
                      <td className="is-price">
                        <input className="pa-input is-num" inputMode="decimal" aria-label="À-pris" value={l.price} onChange={(e) => set(k, { price: e.target.value })} />
                      </td>
                      <td className="is-disc">
                        <input className="pa-input is-num" inputMode="decimal" aria-label="Rabatt %" value={l.disc} onChange={(e) => set(k, { disc: e.target.value })} />
                      </td>
                      <td className="is-vat">
                        <select className="pa-select" aria-label="Moms" value={l.vat} onChange={(e) => set(k, { vat: Number(e.target.value) })}>
                          {VATS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                        </select>
                      </td>
                      <td className="is-amt pa-num">{num(lineNet(cur[k]))}</td>
                      <td className="is-del">
                        <Btn kind="ghost" size="icon" icon="trash" title="Ta bort rad" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((_, i) => i !== k))} />
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
            <datalist id="pa-so-articles">
              {articles.map((a) => <option key={a.id} value={a.name}>{`${a.no}: ${a.name}`}</option>)}
            </datalist>
          </div>
          {linesErr && <p className="pa-err">{linesErr}</p>}
          <div className="pa-so-foot">
            <div className="pa-so-add">
              <Btn icon="plus" onClick={() => setLines((ls) => [...ls, blankLine()])}>Lägg till rad</Btn>
              <Btn kind="ghost" className="pa-so-addtext" onClick={() => setLines((ls) => [...ls, { ...blankLine(), qty: '0', textRow: true }])}>Lägg till textrad</Btn>
            </div>
            <Totals net={net} vat={vat} />
          </div>
        </DSec>
      </div>
    </Page>
  )
}

/** A form field whose label may say "valfritt", as the app's order form. */
function OptField({ label, opt, wide, children }: { label: string; opt?: boolean; wide?: boolean; children: ReactNode }) {
  return (
    <label className={cx('pa-field', wide && 'pa-so-wide')}>
      <span className="pa-label">
        {label}
        {opt && <span className="pa-so-opt">valfritt</span>}
      </span>
      {children}
    </label>
  )
}

function Totals({ net, vat }: { net: number; vat: number }) {
  return (
    <dl className="pa-so-totals">
      <div><dt>Netto</dt><dd className="pa-num">{kr(net)}</dd></div>
      <div><dt>Moms</dt><dd className="pa-num">{kr(vat)}</dd></div>
      <div className="is-sum"><dt>Totalt</dt><dd className="pa-num">{kr(net + vat)}</dd></div>
    </dl>
  )
}

// ---------------------------------------------------------------- the order's own page


type OrderDialog = '' | 'confirm' | 'cancel' | 'reopen' | 'delete' | 'deliver' | 'invoice' | 'send'

export function OrderPage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [dialog, setDialog] = useKeptHere<OrderDialog>('dialog', '')
  const [probe, pageW] = usePageWidth()
  const o = b.orders.find((x) => x.id === id)
  if (!o)
    return (
      <Page title="Kundordern hittades inte" parent={{ label: 'Kundorder', href: '/sales-orders' }}>
        <Empty icon="clipboardDocumentList" title="Kundordern hittades inte" text="Den kan ha tagits bort.">
          <Btn href="/sales-orders">Tillbaka till listan</Btn>
        </Empty>
      </Page>
    )
  const s = statusOf(b, o)
  const inv = invoicedOf(b, o)
  const invoices = b.invoices.filter((i) => i.order?.id === o.id && i.note !== 'deleted')
  const c = b.customers.find((x) => x.id === o.cust)
  const quote = o.quote ? b.quotes.find((x) => x.id === o.quote) : undefined
  const close = () => setDialog('')
  const refused = () => toast('Åtgärden misslyckades', 'Kundordern kan inte makuleras: det finns fakturor som skapats från den. Makulera eller kreditera fakturorna först.', { bad: true })
  // The bar's actions by status, as the app's order page; on a phone the outline ones fold into "...".
  type A = { label: string; icon?: 'pencilSquare' | 'check' | 'envelope' | 'truck' | 'documentText'; primary?: boolean; run: () => void }
  const acts: A[] =
    s === 'draft'
      ? [
          { label: 'Redigera', icon: 'pencilSquare', run: () => navigate(`/sales-orders/${o.id}/edit`) },
          { label: 'Bekräfta', icon: 'check', primary: true, run: () => setDialog('confirm') },
        ]
      : s === 'confirmed'
        ? [
            { label: 'Redigera', icon: 'pencilSquare', run: () => navigate(`/sales-orders/${o.id}/edit`) },
            { label: 'Skicka orderbekräftelse', icon: 'envelope', run: () => setDialog('send') },
            { label: 'Registrera leverans', icon: 'truck', run: () => setDialog('deliver') },
            { label: 'Skapa faktura', icon: 'documentText', primary: true, run: () => setDialog('invoice') },
          ]
        : s === 'completed'
          ? [{ label: 'Registrera leverans', icon: 'truck', primary: true, run: () => setDialog('deliver') }]
          : [{ label: 'Återöppna', primary: true, run: () => (invoices.length ? refused() : setDialog('reopen')) }]
  // As many outline actions as fit beside the title stay in the bar; the rest fold into "...".
  const primary = acts.find((a) => a.primary)
  const outline = acts.filter((a) => !a.primary)
  const room = barRoom(pageW, primary?.label ?? null)
  // Without a "..." (everything fits) its 44 px are free for the buttons.
  const shown = fitting(outline, room + 44) === outline.length ? outline.length : fitting(outline, room)
  const quiet = outline.slice(shown)
  const net = orderNet(o)
  const vat = orderVat(o)
  return (
    <Page
      title={`Kundorder OR-${o.no}`}
      parent={{ label: 'Kundorder', href: '/sales-orders' }}
      meta={<OrderChip s={s} />}
      actions={
        <>
          {outline.slice(0, shown).map((a) => (
            <Btn key={a.label} kind="outline" size="tb" icon={a.icon} onClick={a.run}>
              {a.label}
            </Btn>
          ))}
          {primary && (
            <Btn kind="primary" size="tb" icon={primary.icon} onClick={primary.run}>
              {primary.label}
            </Btn>
          )}
          {quiet.length > 0 && (
            <Menu
              label="Fler alternativ"
              className="pa-btn is-ghost is-icon is-tb"
              align="end"
              trigger={<Icon name="ellipsisHorizontal" />}
              items={quiet.map((a) => ({ label: a.label, icon: a.icon, onSelect: a.run }))}
            />
          )}
        </>
      }
    >
      <div ref={probe} className="pa-so-probe" aria-hidden />
      <div className="pa-stack">
        <DSec kicker="Uppgifter">
          <div className="pa-so-facts">
            <Fact k="Kund"><Link href={`/customers/${o.cust}`} className="pa-so-cust">{b.custName(o.cust)}</Link></Fact>
            <Fact k="Orderdatum">{o.date}</Fact>
            <Fact k="Önskad leverans">{o.want ?? '–'}</Fact>
            {o.lastDelivery && <Fact k="Senaste leverans">{o.lastDelivery}</Fact>}
            <Fact k="Leverans">{deliveryText(o)}</Fact>
            <Fact k="Fakturering">{invoicingText(o, inv)}</Fact>
            {(s === 'confirmed' || o.confSent) && (
              <Fact k="Orderbekräftelse">
                {o.confSent ? `Skickad ${o.confSent}` : 'Inte skickad'}
                {s !== 'cancelled' && (
                  <>
                    {' · '}
                    <button type="button" className="pa-link" onClick={() => printOrder(b, o)}>Ladda ner PDF</button>
                  </>
                )}
              </Fact>
            )}
            <Fact k="Valuta">{o.currency}</Fact>
            {o.yourRef && <Fact k="Er referens">{o.yourRef}</Fact>}
            {o.ourRef && <Fact k="Vår referens">{o.ourRef}</Fact>}
            {o.mark && <Fact k="Märkning">{o.mark}</Fact>}
            {quote && <Fact k="Skapad från"><Link href={`/invoices/${quote.id}`} className="pa-link">Offert {quoteNo(quote.no)}</Link></Fact>}
            {o.proforma && <Fact k="Skapad från"><Link href={`/invoices/${o.proforma}`} className="pa-link">Proformafaktura</Link></Fact>}
            {o.notes && <Fact k="Anteckningar"><span style={{ whiteSpace: 'pre-wrap' }}>{o.notes}</span></Fact>}
          </div>
        </DSec>
        <DSec kicker="Orderrader">
          <div className="pa-tablewrap is-cq pa-so-scroll">
            <table className="pa-table pa-so-rows">
              <thead>
                <tr>
                  <th>Beskrivning</th>
                  <th className="is-r">Antal</th>
                  <th className="is-r">Levererat</th>
                  <th className="is-r">Fakturerat</th>
                  <th className="is-r">Återstår</th>
                  <th className="is-r is-roomy">À-pris</th>
                  <th className="is-r is-roomy">Rabatt</th>
                  <th className="is-r is-roomy">Moms</th>
                  <th className="is-r">Belopp</th>
                </tr>
              </thead>
              <tbody>
                {o.lines.map((l, k) =>
                  l.textRow ? (
                    <tr key={k}>
                      <td colSpan={9} className="pa-muted">{l.text}</td>
                    </tr>
                  ) : (
                    <tr key={k}>
                      <td className="is-strong">{l.text}</td>
                      <td className="is-r is-nowrap">{qtyText(l.qty)} {l.unit}</td>
                      <td className="is-r">{qtyText(l.delivered ?? 0)}</td>
                      <td className="is-r">{qtyText(inv[k])}</td>
                      <td className="is-r">{qtyText(Math.max(0, l.qty - inv[k]))}</td>
                      <td className="is-r is-roomy">{num(l.price)}</td>
                      <td className="is-r is-roomy">{l.disc ? `${qtyText(l.disc)} %` : ''}</td>
                      <td className="is-r is-roomy">{l.vat} %</td>
                      <td className="is-r">{num(lineNet(l))}</td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          <div className="pa-so-foot is-end">
            <Totals net={net} vat={vat} />
          </div>
        </DSec>
        {invoices.length > 0 && (
          <DSec kicker="Fakturor">
            <div className="pa-tablewrap">
              <table className="pa-table">
                <thead>
                  <tr>
                    <th>Faktura</th>
                    <th>Status</th>
                    <th className="is-r">Belopp</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((i) => (
                    <tr key={i.id} className="is-click" onClick={() => navigate(`/invoices/${i.id}`)}>
                      <td>
                        <Link href={`/invoices/${i.id}`} className="pa-link" onClick={(e) => e.stopPropagation()}>
                          {i.no ?? 'Utkast'}
                        </Link>
                      </td>
                      <td><InvoiceStatus i={i} /></td>
                      <td className="is-r pa-num">{num(i.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DSec>
        )}
        {(s === 'draft' || s === 'confirmed' || s === 'cancelled') && (
          <div className="pa-so-bottom">
            {(s === 'draft' || s === 'confirmed') && (
              <Btn kind="ghost" onClick={() => (invoices.length ? refused() : setDialog('cancel'))}>Makulera</Btn>
            )}
            {(s === 'draft' || s === 'cancelled') && invoices.length === 0 && (
              <Btn kind="ghost" className="pa-recact-del" onClick={() => setDialog('delete')}>Ta bort</Btn>
            )}
          </div>
        )}
      </div>

      <Confirm
        open={dialog === 'confirm'}
        onClose={close}
        title={`Bekräfta kundorder OR-${o.no}?`}
        text="Ordern blir bekräftad och kan levereras och faktureras. Raderna kan fortfarande redigeras."
        button="Bekräfta"
        run={() => {
          act.setOrderState(o.id, 'confirmed')
          toast('Kundordern är bekräftad')
        }}
      />
      <Confirm
        open={dialog === 'cancel'}
        onClose={close}
        title={`Makulera kundorder OR-${o.no}?`}
        text="Ordern markeras som makulerad. Inget bokförs. Den kan återöppnas som utkast senare."
        button="Makulera"
        danger
        run={() => {
          act.setOrderState(o.id, 'cancelled')
          toast('Kundordern är makulerad')
        }}
      />
      <Confirm
        open={dialog === 'reopen'}
        onClose={close}
        title={`Återöppna kundorder OR-${o.no}?`}
        text="Ordern återgår till utkast."
        button="Återöppna"
        run={() => {
          act.setOrderState(o.id, 'draft')
          toast('Kundordern är återöppnad')
        }}
      />
      <Confirm
        open={dialog === 'delete'}
        onClose={close}
        title={`Ta bort kundorder OR-${o.no}?`}
        text="Ordern tas bort permanent. Detta går inte att ångra."
        button="Ta bort"
        danger
        run={() => {
          act.removeOrder(o.id)
          toast('Kundordern är borttagen')
          navigate('/sales-orders')
        }}
      />
      {dialog === 'deliver' && <DeliverDialog o={o} onClose={close} />}
      {dialog === 'invoice' && <InvoiceDialog o={o} inv={inv} onClose={close} />}
      {dialog === 'send' && <SendConfirmation o={o} email={c?.email ?? ''} onClose={close} />}
    </Page>
  )
}

/** A group of facts or rows: a 12 px kicker over a hairline (the app's DetailSection). */
function DSec({ kicker, children }: { kicker: string; children: ReactNode }) {
  return (
    <section className="pa-dsec">
      <div className="pa-dsec-head">
        <h2>{kicker}</h2>
      </div>
      <div className="pa-dsec-body">{children}</div>
    </section>
  )
}

/** A label and its value on one line (the app's DefRow). */
function Fact({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="pa-defrow">
      <div className="pa-defrow-k">{k}</div>
      <div className="pa-defrow-v">{children}</div>
    </div>
  )
}

function Confirm({ open, onClose, title, text, button, danger, run }: { open: boolean; onClose: () => void; title: string; text: string; button: string; danger?: boolean; run: () => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind={danger ? 'danger' : 'primary'}
            onClick={() => {
              onClose()
              run()
            }}
          >
            {button}
          </Btn>
        </>
      }
    >
      <p>{text}</p>
    </Dialog>
  )
}

/** Registrera leverans: the total delivered per row, one dialog for a whole or a part delivery. */
function DeliverDialog({ o, onClose }: { o: Order; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [date, setDate] = useState(TODAY)
  const [got, setGot] = useState(() => o.lines.map((l) => qtyText(l.delivered ?? 0)))
  const rows = o.lines.map((l, i) => ({ l, i })).filter(({ l }) => !l.textRow)
  return (
    <Dialog
      open
      onClose={onClose}
      title="Registrera leverans"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            onClick={() => {
              const v = got.map((g) => numIn(g))
              if (rows.some(({ l, i }) => v[i] > l.qty) || v.some((x) => x < 0)) {
                toast('Kunde inte registrera leveransen', 'Levererat antal kan inte överstiga beställt antal.', { bad: true })
                return
              }
              act.deliverOrder(o.id, v, date || TODAY)
              toast('Leveransen är registrerad')
              onClose()
            }}
          >
            Registrera
          </Btn>
        </>
      }
    >
      <div className="pa-stack-sm">
        <p className="pa-muted">Ange totalt levererat antal per rad. Värdet är ackumulerat, inte en delleverans.</p>
        <label className="pa-field pa-so-date">
          <span className="pa-label">Leveransdatum</span>
          <input className="pa-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <table className="pa-table pa-so-qtytable">
          <thead>
            <tr>
              <th>Beskrivning</th>
              <th className="is-r">Beställt</th>
              <th className="is-r">Levererat</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ l, i }) => (
              <tr key={i}>
                <td>{l.text}</td>
                <td className="is-r is-nowrap">{qtyText(l.qty)} {l.unit}</td>
                <td className="is-r">
                  <input className="pa-input is-num pa-so-qty" inputMode="decimal" aria-label={`Levererat, ${l.text}`} value={got[i]} onChange={(e) => setGot((g) => g.map((x, k) => (k === i ? e.target.value : x)))} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div>
          <Btn kind="ghost" onClick={() => setGot(o.lines.map((l) => qtyText(l.textRow ? 0 : l.qty)))}>Markera allt som levererat</Btn>
        </div>
      </div>
    </Dialog>
  )
}

/** Skapa faktura från ordern: how much of each row to invoice, made as a draft to check and send. */
function InvoiceDialog({ o, inv, onClose }: { o: Order; inv: number[]; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const left = (i: number) => Math.max(0, o.lines[i].qty - inv[i])
  const allLeft = () => o.lines.map((l, i) => (l.textRow || left(i) === 0 ? '' : qtyText(left(i))))
  const [pick, setPick] = useState(allLeft)
  const [date, setDate] = useState('')
  const [due, setDue] = useState('')
  const rows = o.lines.map((l, i) => ({ l, i })).filter(({ l, i }) => !l.textRow && left(i) > 0)
  const v = pick.map((p) => numIn(p))
  const any = rows.some(({ i }) => v[i] > 0)
  return (
    <Dialog
      open
      onClose={onClose}
      title="Skapa faktura från ordern"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!any}
            onClick={() => {
              if (!any) {
                toast('Ange ett antal på minst en rad', undefined, { bad: true })
                return
              }
              const capped = v.map((x, i) => (o.lines[i].textRow ? 0 : Math.min(Math.max(0, x), left(i))))
              const iid = act.invoiceOrder(o.id, capped, date || undefined, due || undefined)
              onClose()
              if (iid) toast('Fakturautkast skapat', 'Öppna fakturan för att granska och skicka den.', { label: 'Öppna fakturan', run: () => navigate(`/invoices/${iid}`) })
            }}
          >
            Skapa faktura
          </Btn>
        </>
      }
    >
      <div className="pa-stack-sm">
        <p className="pa-muted">Ange antal att fakturera per rad. Fakturan skapas som utkast som du granskar och skickar som vanligt.</p>
        <div className="pa-so-pickbtns">
          <Btn onClick={() => setPick(allLeft())}>Allt som återstår</Btn>
          <Btn onClick={() => setPick(o.lines.map((l, i) => (l.textRow ? '' : (() => { const n = Math.min(left(i), Math.max(0, (l.delivered ?? 0) - inv[i])); return n > 0 ? qtyText(n) : '' })())))}>Levererat ej fakturerat</Btn>
        </div>
        <table className="pa-table pa-so-qtytable">
          <thead>
            <tr>
              <th>Beskrivning</th>
              <th className="is-r">Återstår</th>
              <th className="is-r">Fakturera</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ l, i }) => (
              <tr key={i}>
                <td>{l.text}</td>
                <td className="is-r is-nowrap">{qtyText(left(i))} {l.unit}</td>
                <td className="is-r">
                  <input className="pa-input is-num pa-so-qty" inputMode="decimal" aria-label={`Fakturera, ${l.text}`} value={pick[i]} onChange={(e) => setPick((p) => p.map((x, k) => (k === i ? e.target.value : x)))} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="pa-row2">
          <label className="pa-field">
            <span className="pa-label">Fakturadatum</span>
            <input className="pa-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="pa-field">
            <span className="pa-label">Förfallodatum</span>
            <input className="pa-input" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </label>
        </div>
      </div>
    </Dialog>
  )
}

/** Skicka orderbekräftelse: the order as a PDF to the customer's e-mail, nothing booked. */
function SendConfirmation({ o, email, onClose }: { o: Order; email: string; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const subject0 = `Orderbekräftelse OR-${o.no} från ${b.name}`
  const message0 = 'Tack för din beställning! Bifogat hittar du vår orderbekräftelse.'
  const [own, setOwn] = useState(false)
  const [subject, setSubject] = useState(subject0)
  const [message, setMessage] = useState(message0)
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Skicka orderbekräftelse: OR-${o.no}`}
      foot={
        <>
          {email && <span className="pa-xs pa-muted pa-so-mailto">Mejlas till {email}.</span>}
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!email}
            onClick={() => {
              act.sendOrderConfirmation(o.id)
              toast('Orderbekräftelsen är skickad', `Skickad till ${email}.`)
              onClose()
            }}
          >
            Skicka orderbekräftelse
          </Btn>
        </>
      }
    >
      <div className="pa-stack-sm">
        <p className="pa-muted">Kunden får ordern som PDF. Inget bokförs.</p>
        {!email && (
          <p className="pa-so-notice">
            Kunden saknar e-postadress. <Link href={`/customers/${o.cust}`} className="pa-link">Öppna kunden</Link>
          </p>
        )}
        <div className="pa-so-facts is-mail">
          <Fact k="Till">
            <span className="pa-so-to">
              {email || '–'}
              <Help label="Om mottagare">Fasta CC- och BCC-adresser läggs till på varje utskick. De hämtas från e-postinställningarna för fakturor och från kundkortet.</Help>
            </span>
          </Fact>
          <Fact k="Bilaga">
            <button type="button" className="pa-link" onClick={() => printOrder(b, o)}>Visa PDF</button>
          </Fact>
          <Fact k="Ämne">{own ? <input className="pa-input" aria-label="Ämne" value={subject} onChange={(e) => setSubject(e.target.value)} /> : subject}</Fact>
          <Fact k="Meddelande">{own ? <textarea className="pa-textarea" rows={3} aria-label="Meddelande" value={message} onChange={(e) => setMessage(e.target.value)} /> : message}</Fact>
        </div>
        <div>
          <button
            type="button"
            className="pa-link pa-xs"
            onClick={() => {
              if (own) {
                setSubject(subject0)
                setMessage(message0)
              }
              setOwn(!own)
            }}
          >
            {own ? 'Återställ texten' : 'Redigera text för det här mejlet'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}

/** Ladda ner PDF: the orderbekräftelse as a printable page, which the browser saves as PDF. */
function printOrder(b: Books, o: Order) {
  const w = window.open('', '_blank', 'width=820,height=1000')
  if (!w) return
  const esc = (t: string) => t.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch)
  const rows = o.lines
    .map((l) => (l.textRow ? `<tr><td colspan="4" class="m">${esc(l.text)}</td></tr>` : `<tr><td>${esc(l.text)}</td><td style="text-align:right">${qtyText(l.qty)} ${esc(l.unit)}</td><td style="text-align:right">${num(l.price)}</td><td style="text-align:right">${num(lineNet(l))}</td></tr>`))
    .join('')
  const net = orderNet(o)
  const vat = orderVat(o)
  w.document.write(`<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>Orderbekräftelse OR-${o.no}</title><style>body{font:14px/1.5 system-ui,sans-serif;color:#1a1410;margin:48px}table{width:100%;border-collapse:collapse;margin-top:24px}td,th{padding:8px 0;border-bottom:1px solid #e6e2dc;text-align:left}h1{font-size:28px;margin:0}.m{color:#6e6254}</style></head><body><h1>Orderbekräftelse OR-${o.no}</h1><p class="m">${esc(b.name)}${b.co.address ? ` · ${esc(b.co.address)}` : ''}</p><p><b>${esc(b.custName(o.cust))}</b><br>Orderdatum ${o.date}${o.want ? ` · Önskad leverans ${o.want}` : ''}${o.mark ? `<br>Märkning ${esc(o.mark)}` : ''}</p><table><tr><th>Beskrivning</th><th style="text-align:right">Antal</th><th style="text-align:right">À-pris</th><th style="text-align:right">Belopp</th></tr>${rows}<tr><td colspan="3">Netto</td><td style="text-align:right">${num(net)}</td></tr><tr><td colspan="3">Moms</td><td style="text-align:right">${num(vat)}</td></tr><tr><td colspan="3"><b>Totalt</b></td><td style="text-align:right"><b>${kr(net + vat)}</b></td></tr></table><script>window.print()</script></body></html>`)
  w.document.close()
}

// ---------------------------------------------------------------- Återkommande fakturor

const EVERY_WORD: Record<number, string> = { 3: 'Kvartalsvis', 6: 'Halvårsvis', 12: 'Årsvis' }
const EVERY_OPTION: [number, string][] = [[1, 'Varje månad'], [3, 'Varje kvartal'], [6, 'Varje halvår'], [12, 'Varje år']]
const hourText = (h: number) => `kl ${String(h).padStart(2, '0')}:00`

type RecDialog = '' | `run:${string}` | `delete:${string}` | `resume:${string}`

export function RecurringPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  const [ask, setAsk] = useKeptHere<RecDialog>('fråga', '')
  const phone = useIsPhone()
  const term = search.trim().toLowerCase()
  const rows = b.schedules.filter((x) => !term || `${x.name} ${b.custName(x.cust)}`.toLowerCase().includes(term))
  const editId = q.get('edit')
  const editing = editId ? b.schedules.find((x) => x.id === editId) : undefined
  const asked = (kind: string) => (ask.startsWith(`${kind}:`) ? b.schedules.find((x) => x.id === ask.slice(kind.length + 1)) : undefined)
  const toRun = asked('run')
  const toDelete = asked('delete')
  const toResume = asked('resume')
  const cols: Col<Schedule>[] = [
    {
      key: 'n',
      label: 'Namn',
      cell: (x) => (
        <button type="button" className="pa-rs-name" onClick={(e) => { e.stopPropagation(); setQ('edit', x.id) }}>
          {x.name}
        </button>
      ),
      cls: 'is-cut pa-rs-wname',
      phone: 'title',
    },
    { key: 'k', label: 'Kund', cell: (x) => <span className="pa-muted">{b.custName(x.cust)}</span>, cls: 'is-cut pa-rs-wcust', phone: 'sub' },
    {
      key: 'd',
      label: 'Dag',
      cell: (x) => (
        <span className="is-nowrap">
          {x.day}
          <span className="pa-muted"> · {hourText(x.hour)}</span>
          {x.every !== 1 && <span className="pa-muted"> · {EVERY_WORD[x.every] ?? `Var ${x.every}:e månad`}</span>}
        </span>
      ),
      cls: 'is-nowrap',
      roomy: true,
      phone: false,
    },
    { key: 'x', label: 'Nästa körning', cell: (x) => x.next, cls: 'is-date', phone: 'sub' },
    { key: 's', label: 'Status', cell: (x) => (x.paused ? <Badge tone="outline">Pausad</Badge> : <span className="pa-xs pa-muted">Aktiv</span>), cls: 'is-nowrap', phone: 'sub' },
    { key: 'c', label: 'Skapade', align: 'r', cell: (x) => <span className="pa-num">{x.count}</span>, cls: 'is-nowrap', roomy: true, phone: false },
    { key: 'a', label: 'Åtgärder', align: 'r', cell: (x) => rowActs(x), cls: 'is-nowrap', phone: false },
    // On a phone the row's actions are a line of their own, always shown, as the app's on touch.
    { key: 'ap', label: 'Åtgärder', cell: (x) => rowActs(x), desk: false, phone: 'sub' },
  ]
  function rowActs(x: Schedule) {
    return (
        <span className="pa-rowacts pa-rs-acts" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="pa-qlink" onClick={() => setAsk(`run:${x.id}`)}>Skapa faktura nu</button>
          {x.paused ? (
            <button
              type="button"
              className="pa-qlink"
              onClick={() => {
                if (x.auto) setAsk(`resume:${x.id}`)
                else {
                  act.pauseSchedule(x.id, false)
                  toast('Schema återaktiverat')
                }
              }}
            >
              Aktivera
            </button>
          ) : (
            <button type="button" className="pa-qlink" onClick={() => { act.pauseSchedule(x.id, true); toast('Schema pausat') }}>Pausa</button>
          )}
          <button type="button" className="pa-qlink" onClick={() => setAsk(`delete:${x.id}`)}>Ta bort</button>
        </span>
    )
  }
  return (
    <Page title="Återkommande fakturor" parent={{ label: 'Fakturor', href: '/invoices' }} actions={<Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Nytt schema</Btn>}>
      {b.schedules.length === 0 ? (
        <Empty icon="arrowPathRoundedSquare" title="Inga återkommande fakturor" text="Skapa ett schema för att automatiskt fakturera kunder månadsvis, kvartalsvis, halvårsvis eller årsvis.">
          <Btn kind="primary" onClick={() => setQ('new', '1')}>Nytt schema</Btn>
        </Empty>
      ) : (
        <>
          <div className="pa-toolbar">
            <span className="pa-spacer" />
            <Search value={search} onChange={setSearch} placeholder="Sök namn eller kund" />
          </div>
          <Table
            rows={rows}
            cols={cols}
            rowKey={(x) => x.id}
            // On a phone the row carries its own links (the name opens the schedule), so it is no button itself.
            onRow={phone ? undefined : (x) => setQ('edit', x.id)}
            empty={
              <p className="pa-so-none">
                Inga scheman matchar "{search.trim()}".{' '}
                <button type="button" className="pa-link" onClick={() => setSearch('')}>Rensa sökningen</button>
              </p>
            }
          />
        </>
      )}
      {(q.get('new') === '1' || editing) && <ScheduleDialog key={editing?.id ?? 'new'} x={editing} onClose={() => { setQ('new', null); setQ('edit', null) }} />}
      <Confirm
        open={!!toRun}
        onClose={() => setAsk('')}
        title="Skapa faktura nu?"
        text={`Skapa en faktura för "${toRun?.name ?? ''}" nu? Om schemat har automatiskt utskick skickas den direkt till kunden. Nästa schemalagda körning påverkas inte, utom om den är idag eller redan har passerat: då ersätter den här fakturan den körningen.`}
        button="Skapa faktura nu"
        run={() => {
          if (!toRun) return
          act.runSchedule(toRun.id)
          toast('Faktura skapad')
        }}
      />
      <Confirm
        open={!!toResume}
        onClose={() => setAsk('')}
        title="Återuppta automatiska utskick?"
        text={`Aktivera "${toResume?.name ?? ''}" igen? Detta återupptar automatiska utskick till kunden enligt schemats intervall.`}
        button="Aktivera"
        run={() => {
          if (!toResume) return
          act.pauseSchedule(toResume.id, false)
          toast('Schema återaktiverat')
        }}
      />
      <Confirm
        open={!!toDelete}
        onClose={() => setAsk('')}
        title="Ta bort schemat?"
        text={`Ta bort schemat "${toDelete?.name ?? ''}"? Redan skapade fakturor påverkas inte.`}
        button="Ta bort"
        danger
        run={() => {
          if (!toDelete) return
          act.removeSchedule(toDelete.id)
          toast('Schema borttaget')
        }}
      />
    </Page>
  )
}

type SLine = { text: string; qty: string; unit: string; price: string; textRow?: boolean }
const VARS = '{månad} {nästa månad} {föregående månad} {år} {periodstart} {periodslut} {nästa periodstart}'

/** The first run day on or after today for a day of the month (29-31: the month's last day when shorter). */
function firstOnOrAfter(day: number): string {
  const here = nextRun(`${TODAY.slice(0, 7)}-01`, 0, day)
  return here >= TODAY ? here : nextRun(here, 1, day)
}

/** Nytt återkommande schema / Redigera schema, as the app's dialog: Schema, Rader and Övrigt. */
function ScheduleDialog({ x, onClose }: { x?: Schedule; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [f, setF] = useState(() => ({
    name: x?.name ?? '',
    cust: x?.cust ?? '',
    every: x?.every ?? 1,
    day: String(x?.day ?? 15),
    next: x?.next ?? firstOnOrAfter(15),
    end: x?.end ?? '',
    hour: x?.hour ?? 8,
    terms: String(x?.terms ?? defaultTerms(b)),
    currency: x?.currency ?? 'SEK',
    auto: x?.auto ?? false,
    yourRef: x?.yourRef ?? '',
    ourRef: x?.ourRef ?? String(b.settings['inv-ref'] ?? '').trim(),
    notes: x?.notes ?? '',
    periodStart: x?.periodStart ?? '',
  }))
  const [lines, setLines] = useState<SLine[]>(() => (x ? x.lines.map((l) => ({ text: l.text, qty: qtyText(l.qty), unit: l.unit, price: String(l.price), textRow: l.textRow })) : [{ text: '', qty: '1', unit: 'st', price: '0' }]))
  const [tried, setTried] = useState(false)
  const c = b.customers.find((y) => y.id === f.cust)
  const day = Math.min(31, Math.max(1, Math.round(numIn(f.day)) || 1))
  const after = useMemo(() => {
    const out: string[] = []
    let d = f.next
    for (let i = 0; i < 3 && d; i++) {
      d = nextRun(d, f.every, day)
      if (f.end && d > f.end) break
      out.push(d)
    }
    return out
  }, [f.next, f.every, day, f.end])
  const set = (k: number, p: Partial<SLine>) => setLines((ls) => ls.map((l, i) => (i === k ? { ...l, ...p } : l)))
  const typed: SchedLine[] = lines.map((l) => (l.textRow ? { text: l.text, qty: 0, unit: '', price: 0, textRow: true } : { text: l.text.trim(), qty: numIn(l.qty), unit: l.unit, price: Math.round(numIn(l.price)) }))
  const subtotal = typed.reduce((s, l) => s + (l.textRow ? 0 : Math.round(l.qty * l.price)), 0)
  const moved = !!x && f.next !== x.next
  const errs = {
    name: !f.name.trim() ? 'Namn krävs' : undefined,
    cust: !f.cust ? 'Välj en kund' : undefined,
    next: !f.next ? 'Ange ett datum' : !x && f.next < TODAY ? 'Datumet får inte vara passerat' : moved && f.next <= TODAY ? 'Datumet måste vara efter idag' : Number(f.next.slice(8)) !== Math.min(day, Number(nextRun(`${f.next.slice(0, 7)}-01`, 0, day).slice(8))) ? `Datumet måste ligga på dag ${day} i månaden` : undefined,
    end: f.end && f.next && f.end < f.next ? 'Slutdatumet ligger före faktureringsdatumet' : undefined,
    lines: typed.length === 0 ? 'Minst en rad krävs' : !typed.some((l) => !l.textRow && l.qty * l.price > 0) ? 'Minst en rad med belopp krävs; textrader räcker inte' : undefined,
  }
  const lineErr = (l: SLine) => (l.textRow ? undefined : !l.text.trim() ? 'Beskrivning krävs' : numIn(l.qty) < 0.01 ? 'Minst 0.01' : undefined)
  const bad = Object.values(errs).some(Boolean) || lines.some((l) => lineErr(l))
  const save = () => {
    setTried(true)
    if (bad) {
      toast('Kontrollera uppgifterna', 'Något fält saknas eller är felaktigt. Rätta de markerade fälten och försök igen.', { bad: true })
      // Then to the first field marked, as the app's dialog.
      window.setTimeout(() => document.querySelector('.pa-rs-cards .pa-err')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30)
      return
    }
    act.saveSchedule({
      id: x?.id,
      name: f.name.trim(),
      cust: f.cust,
      every: f.every,
      day,
      next: f.next,
      end: f.end || undefined,
      hour: f.hour,
      terms: Math.min(90, Math.max(0, Math.round(numIn(f.terms)))),
      currency: f.currency,
      auto: f.auto && !!c?.email,
      lines: typed,
      yourRef: f.yourRef.trim() || undefined,
      ourRef: f.ourRef.trim() || undefined,
      notes: f.notes.trim() || undefined,
      periodStart: f.periodStart || undefined,
      paused: x?.paused,
    })
    toast(x ? 'Schema uppdaterat' : 'Schema skapat')
    onClose()
  }
  const show = (e?: string) => (tried ? e : undefined)
  const articles = b.articles.filter((a) => !a.inactive)
  return (
    <Dialog hold="form"
      open
      onClose={onClose}
      wide
      title={x ? 'Redigera schema' : 'Nytt återkommande schema'}
      foot={
        <>
          <Btn onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" onClick={save}>{x ? 'Spara ändringar' : 'Skapa schema'}</Btn>
        </>
      }
    >
      <div className="pa-rs-cards">
        <section className="pa-rs-card">
          <h3>Schema</h3>
          <label className="pa-field">
            <span className="pa-label">Namn</span>
            <input className="pa-input" placeholder="t.ex. Månadsretainer Acme AB" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            {show(errs.name) && <span className="pa-err">{errs.name}</span>}
          </label>
          <label className="pa-field">
            <span className="pa-label">Kund</span>
            <select className="pa-select" value={f.cust} onChange={(e) => {
              const nc = b.customers.find((y) => y.id === e.target.value)
              setF({ ...f, cust: e.target.value, terms: nc ? String(nc.terms) : f.terms, auto: f.auto && !!nc?.email })
            }}>
              <option value="">Välj kund</option>
              {b.customers.filter((y) => !y.archived || y.id === f.cust).map((y) => (
                <option key={y.id} value={y.id}>{y.name}</option>
              ))}
            </select>
            {c && (
              <span className="pa-xs pa-muted pa-rs-custlines">
                <span>{c.city}</span>
                <span>Org.nr {c.org}</span>
                {c.email && <span>{c.email}</span>}
              </span>
            )}
            {show(errs.cust) && <span className="pa-err">{errs.cust}</span>}
          </label>
          <div className="pa-rs-grid">
            <label className="pa-field">
              <span className="pa-label">Intervall</span>
              <select className="pa-select" value={f.every} onChange={(e) => setF({ ...f, every: Number(e.target.value) })}>
                {(EVERY_OPTION.some(([n]) => n === f.every) ? EVERY_OPTION : [...EVERY_OPTION, [f.every, `Var ${f.every}:e månad`] as [number, string]]).map(([n, t]) => (
                  <option key={n} value={n}>{t}</option>
                ))}
              </select>
            </label>
            <label className="pa-field">
              <span className="pa-label">Dag i månaden</span>
              <input
                className="pa-input is-num"
                type="number"
                min={1}
                max={31}
                value={f.day}
                onChange={(e) => {
                  const d = Math.min(31, Math.max(1, Math.round(Number(e.target.value)) || 1))
                  const nd = f.next ? nextRun(`${f.next.slice(0, 7)}-01`, 0, d) : ''
                  setF({ ...f, day: e.target.value, next: nd && (x || nd >= TODAY) ? nd : firstOnOrAfter(d) })
                }}
              />
              <span className="pa-hint">29-31 körs sista dagen i kortare månader.</span>
            </label>
            <label className="pa-field">
              <span className="pa-label">{x ? 'Nästa faktureringsdatum' : 'Första faktureringsdatum'}</span>
              <input className="pa-input" type="date" min={x ? undefined : TODAY} value={f.next} onChange={(e) => setF({ ...f, next: e.target.value, day: e.target.value ? String(Number(e.target.value.slice(8))) : f.day })} />
              {show(errs.next) ? <span className="pa-err">{errs.next}</span> : <span className="pa-hint">{after.length ? `Därefter: ${after.join(', ')}` : 'Styr vilken månad fakturan skapas, t.ex. februari varje år.'}</span>}
            </label>
            <label className="pa-field">
              <span className="pa-label">Slutdatum</span>
              <input className="pa-input" type="date" min={f.next || undefined} value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />
              {show(errs.end) ? <span className="pa-err">{errs.end}</span> : <span className="pa-hint">Valfritt. Ingen faktura skapas efter detta datum, och schemat pausas då av sig självt.</span>}
            </label>
            <label className="pa-field">
              <span className="pa-label">Skicka klockan</span>
              <select className="pa-select" value={f.hour} onChange={(e) => setF({ ...f, hour: Number(e.target.value) })}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{`${String(h).padStart(2, '0')}:00`}</option>)}
              </select>
              <span className="pa-hint">Svensk tid</span>
            </label>
            <label className="pa-field">
              <span className="pa-label">Betalningsvillkor (dagar)</span>
              <input className="pa-input is-num" type="number" min={0} max={90} value={f.terms} onChange={(e) => setF({ ...f, terms: e.target.value })} />
            </label>
            <label className="pa-field">
              <span className="pa-label">Valuta</span>
              <select className="pa-select" value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>
                {CURRENCIES.map((y) => <option key={y}>{y}</option>)}
              </select>
            </label>
          </div>
          <div className={cx('pa-rs-auto', c && !c.email && 'is-off')}>
            <label className="pa-rs-check">
              <input type="checkbox" checked={f.auto && !!(c?.email ?? true)} disabled={!!c && !c.email} onChange={(e) => setF({ ...f, auto: e.target.checked })} />
              <span className="pa-strong">Skapa och skicka automatiskt</span>
            </label>
            <p className="pa-xs pa-muted">
              {c && !c.email
                ? 'Kunden saknar e-postadress. Lägg till en e-postadress på kundkortet för att kunna skicka automatiskt.'
                : 'När markerad: fakturan skickas till kunden direkt vid skapande, på samma sätt som från fakturalistan: kundens Skickas som och sedan företagets ordning, som e-faktura eller till Kivra eller Billo om det går, annars med e-post. Annars skapas den som utkast för manuell granskning.'}
            </p>
          </div>
        </section>
        <section className="pa-rs-card">
          <h3>Rader</h3>
          <div className="pa-rs-lines">
            {lines.map((l, k) =>
              l.textRow ? (
                <div key={k} className="pa-rs-line is-text">
                  <Icon name="bars3" />
                  <input className="pa-input" placeholder="Förklarande text: lämna tom för en tomrad" aria-label="Textrad" value={l.text} onChange={(e) => set(k, { text: e.target.value })} />
                  <Btn kind="ghost" size="icon" icon="trash" title="Ta bort rad" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, i) => i !== k) : ls))} />
                </div>
              ) : (
                <div key={k} className="pa-rs-line">
                  <label className="pa-field is-desc">
                    <span className="pa-label">Beskrivning</span>
                    <input
                      className="pa-input"
                      list="pa-rs-articles"
                      value={l.text}
                      onChange={(e) => {
                        const a = articles.find((y) => y.name === e.target.value)
                        set(k, a ? { text: a.name, unit: a.unit, price: String(a.price) } : { text: e.target.value })
                      }}
                    />
                    {show(lineErr(l)) && <span className="pa-err">{lineErr(l)}</span>}
                  </label>
                  <label className="pa-field is-qty">
                    <span className="pa-label">Antal</span>
                    <input className="pa-input is-num" inputMode="decimal" value={l.qty} onChange={(e) => set(k, { qty: e.target.value })} />
                  </label>
                  <label className="pa-field is-unit">
                    <span className="pa-label">Enhet</span>
                    <select className="pa-select" value={l.unit} onChange={(e) => set(k, { unit: e.target.value })}>
                      {(UNITS.includes(l.unit) ? UNITS : [l.unit, ...UNITS]).map((u) => <option key={u}>{u}</option>)}
                    </select>
                  </label>
                  <label className="pa-field is-price">
                    <span className="pa-label">à-pris</span>
                    <input className="pa-input is-num" inputMode="decimal" value={l.price} onChange={(e) => set(k, { price: e.target.value })} />
                  </label>
                  <span className="is-del">
                    <Btn kind="ghost" size="icon" icon="trash" title="Ta bort rad" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((_, i) => i !== k) : ls))} />
                  </span>
                </div>
              ),
            )}
            <datalist id="pa-rs-articles">
              {articles.map((a) => <option key={a.id} value={a.name}>{`${a.no}: ${a.name}`}</option>)}
            </datalist>
          </div>
          {show(errs.lines) && <p className="pa-err">{errs.lines}</p>}
          <div className="pa-rs-linebtns">
            <Btn icon="plus" onClick={() => setLines((ls) => [...ls, { text: '', qty: '1', unit: 'st', price: '0' }])}>Lägg till rad</Btn>
            <Btn kind="ghost" onClick={() => setLines((ls) => [...ls, { text: '', qty: '0', unit: '', price: '0', textRow: true }])}>Lägg till textrad</Btn>
            <span className="pa-spacer" />
            <span className="pa-rs-sub">Delsumma exkl. moms: {kr(subtotal)}</span>
          </div>
          <p className="pa-xs pa-muted">
            Variabler som ersätts när fakturan skapas: <code className="pa-rs-vars">{VARS}</code>
          </p>
        </section>
        <section className="pa-rs-card">
          <h3>Övrigt</h3>
          <div className="pa-row2">
            <label className="pa-field">
              <span className="pa-label">Er referens</span>
              <input className="pa-input" value={f.yourRef} onChange={(e) => setF({ ...f, yourRef: e.target.value })} />
            </label>
            <label className="pa-field">
              <span className="pa-label">Vår referens</span>
              <input className="pa-input" value={f.ourRef} onChange={(e) => setF({ ...f, ourRef: e.target.value })} />
            </label>
          </div>
          <label className="pa-field">
            <span className="pa-label">Anteckningar (skrivs på varje faktura)</span>
            <textarea className="pa-textarea" rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
            <span className="pa-hint">
              Variabler som ersätts när fakturan skapas: <code className="pa-rs-vars">{VARS}</code>
            </span>
          </label>
          <label className="pa-field pa-rs-half">
            <span className="pa-label">Periodstart</span>
            <input className="pa-input" type="date" value={f.periodStart} onChange={(e) => setF({ ...f, periodStart: e.target.value })} />
            {tried && !f.periodStart && /\{(periodstart|periodslut|nästa periodstart)\}/.test(`${f.notes} ${lines.map((l) => l.text).join(' ')}`) ? (
              <span className="pa-err">Ange Periodstart för att kunna använda periodvariablerna (periodstart, periodslut, nästa periodstart)</span>
            ) : (
              <span className="pa-hint">Första dagen i perioden nästa faktura avser. Flyttas fram ett intervall efter varje faktura; krävs för periodvariablerna och för periodisering.</span>
            )}
          </label>
        </section>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Dröjsmålsränta

/** Riksbankens referensränta per half-year, as the app's table (Räntelagen 9 §); a later date keeps the last. */
const REFERENSRANTA: [string, number][] = [
  ['2022-01-01', 0], ['2022-07-01', 0.005], ['2023-01-01', 0.025], ['2023-07-01', 0.035], ['2024-01-01', 0.04],
  ['2024-07-01', 0.04], ['2025-01-01', 0.03], ['2025-07-01', 0.02], ['2026-01-01', 0.02], ['2026-07-01', 0.02],
]
/** The statutory yearly rate on a day: the referensränta of its half-year plus eight percentage points. */
const lateRate = (iso: string) => (REFERENSRANTA.filter(([from]) => from <= iso).pop()?.[1] ?? 0) + 0.08
/** Interest on an amount from the day after its due date to `until` inclusive, each day at its half-year's
 *  rate over 365, rounded once to öre (as the app's). */
function lateInterest(amount: number, due: string, until: string): number {
  let sum = 0
  for (let d = addDays(due, 1); d <= until; d = addDays(d, 1)) sum += (amount * lateRate(d)) / 365
  return Math.round(sum * 100) / 100
}
const daysAfter = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000)
/** Öre as the app writes them (60,66); whole kronor as the demo writes them. */
const ore = (n: number) => (Number.isInteger(n) ? num(n) : `${num(Math.trunc(n))},${String(Math.round(Math.abs(n) * 100) % 100).padStart(2, '0')}`)

/**
 * Dröjsmålsränta, as the app's /invoices/late-payment-interest: the rate today, invoices paid after
 * their due date with the interest their late payment earned (Skapa räntefaktura charges those not
 * yet charged), and overdue invoices with the interest running.
 */
export function LateInterestPage() {
  const { books: b } = useStore()
  const [, navigate] = useLocation()
  const [open, setOpen] = useState(false)
  const charged = new Map<string, { id: string; no: number | null }>()
  for (const i of b.invoices) if (i.lateInterest && i.note !== 'deleted') for (const x of i.lateInterest) charged.set(x, { id: i.id, no: i.no })
  const late = b.invoices
    .filter((i) => i.state === 'paid' && i.paid && i.paid > i.due && !i.lateInterest)
    .map((i) => ({ i, days: daysAfter(i.due, i.paid!), interest: lateInterest(i.total, i.due, i.paid!) }))
    .filter((r) => r.interest > 0)
    .sort((x, y) => (x.i.paid! < y.i.paid! ? 1 : x.i.paid! > y.i.paid! ? -1 : (y.i.no ?? 0) - (x.i.no ?? 0)))
  const overdue = b.invoices
    .filter((i) => i.state === 'sent' && i.due < TODAY && !i.lateInterest)
    .map((i) => ({ i, days: daysAfter(i.due, TODAY), interest: lateInterest(i.total, i.due, TODAY) }))
    .sort((x, y) => (x.i.due < y.i.due ? -1 : x.i.due > y.i.due ? 1 : (x.i.no ?? 0) - (y.i.no ?? 0)))
  const chargeable = late.filter((r) => !charged.has(r.i.id))
  const sum = (rs: { interest: number }[]) => Math.round(rs.reduce((t, r) => t + r.interest, 0) * 100) / 100
  const invLink = (id: string, label: string) => (
    <Link href={`/invoices/${id}`} className="pa-link" onClick={(e) => e.stopPropagation()}>
      {label}
    </Link>
  )
  return (
    <Page
      title="Dröjsmålsränta"
      parent={{ label: 'Fakturor', href: '/invoices' }}
      help="Räntan räknas enligt räntelagen: Riksbankens referensränta för varje halvår plus åtta procentenheter, eller företagets egen räntesats om ni har angett en. Varje betalning som kom in efter förfallodagen ger ränta på sitt eget belopp, från förfallodagen till betalningsdagen. Bara betalningar som bokförts i Bokföring.ai räknas, så fakturor som betalades för sent innan ni flyttade hit syns inte. Skapa räntefaktura gör ett utkast per kund med räntan på slutbetalda fakturor, utan moms. Ingenting skickas eller bokförs förrän du skickar utkastet, och en räntefaktura ger ingen ny ränta."
    >
      <p className="pa-xs pa-muted pa-lpi-rate">Räntesats idag {Math.round(lateRate(TODAY) * 10000) / 100} % per år, referensräntan plus åtta procentenheter. Beräknat till och med {TODAY}.</p>
      {late.length === 0 && overdue.length === 0 ? (
        <Empty icon="percentBadge" title="Ingen dröjsmålsränta" text="Ingen faktura har betalats för sent och ingen är förfallen." />
      ) : (
        <div className="pa-stack">
          <section>
            <div className="pa-lpi-head">
              <h2>Betalda för sent</h2>
              {chargeable.length > 0 && <Btn size="tb" onClick={() => setOpen(true)}>Skapa räntefaktura</Btn>}
            </div>
            <p className="pa-xs pa-muted" style={{ margin: '0 0 8px' }}>Bara betalningar som bokförts i Bokföring.ai räknas. Betalningsdatum från importerad historik ingår inte.</p>
            {late.length === 0 ? (
              <p className="pa-so-none">Ingen faktura har betalats för sent.</p>
            ) : (
              <div className="pa-tablewrap pa-so-scroll">
                <table className="pa-table pa-lpi-table">
                  <thead>
                    <tr>
                      <th>Faktura</th>
                      <th>Kund</th>
                      <th>Förfallodag</th>
                      <th>Betald</th>
                      <th className="is-r">Dagar sent</th>
                      <th className="is-r">Betalt sent</th>
                      <th className="is-r">Ränta</th>
                      <th>Räntefaktura</th>
                    </tr>
                  </thead>
                  <tbody>
                    {late.map(({ i, days, interest }) => {
                      const c = charged.get(i.id)
                      return (
                        <tr key={i.id}>
                          <td>{invLink(i.id, invNo(i))}</td>
                          <td className="is-strong">{b.custName(i.cust)}</td>
                          <td className="is-date">{i.due}</td>
                          <td className="is-date">{i.paid}</td>
                          <td className="is-r">{days}</td>
                          <td className="is-r pa-num">{num(i.total)}</td>
                          <td className="is-r pa-num">{ore(interest)}</td>
                          <td>{c ? <Link href={`/invoices/${c.id}`} className="pa-link">{c.no ? String(c.no) : '(Utkast)'}</Link> : ''}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="is-sum">
                      <td colSpan={6}>Summa</td>
                      <td className="is-r pa-num">{ore(sum(late))} kr</td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>
          <section>
            <div className="pa-lpi-head">
              <h2>Förfallna och obetalda</h2>
            </div>
            {overdue.length === 0 ? (
              <p className="pa-so-none">Ingen faktura är förfallen.</p>
            ) : (
              <div className="pa-tablewrap pa-so-scroll">
                <table className="pa-table pa-lpi-table">
                  <thead>
                    <tr>
                      <th>Faktura</th>
                      <th>Kund</th>
                      <th>Förfallodag</th>
                      <th className="is-r">Dagar</th>
                      <th className="is-r">Kvar att betala</th>
                      <th className="is-r">Upplupen ränta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overdue.map(({ i, days, interest }) => (
                      <tr key={i.id}>
                        <td>{invLink(i.id, invNo(i))}</td>
                        <td className="is-strong">{b.custName(i.cust)}</td>
                        <td className="is-date">{i.due}</td>
                        <td className="is-r">{days}</td>
                        <td className="is-r pa-num">{num(i.total)}</td>
                        <td className="is-r pa-num">{ore(interest)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="is-sum">
                      <td colSpan={5}>Summa</td>
                      <td className="is-r pa-num">{ore(sum(overdue))} kr</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
      {open && <InterestDialog rows={chargeable} onClose={() => setOpen(false)} onMade={(ids) => (ids.length === 1 ? navigate(`/invoices/${ids[0]}`) : navigate('/invoices?f=draft'))} />}
    </Page>
  )
}

/** Skapa räntefakturor: a row per customer, all ticked; a draft each, nothing sent or booked. */
function InterestDialog({ rows, onClose, onMade }: { rows: { i: import('../model').Invoice; interest: number }[]; onClose: () => void; onMade: (ids: string[]) => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const groups = useMemo(() => {
    const m = new Map<string, typeof rows>()
    for (const r of rows) m.set(r.i.cust, [...(m.get(r.i.cust) ?? []), r])
    return [...m.entries()].sort((x, y) => b.custName(x[0]).localeCompare(b.custName(y[0]), 'sv'))
  }, [rows, b])
  const [on, setOn] = useState<Set<string>>(() => new Set(groups.map(([c]) => c)))
  const n = groups.filter(([c]) => on.has(c)).length
  const make = () => {
    const picked = groups.filter(([c]) => on.has(c))
    const ids = act.createInterestInvoices(
      picked.map(([cust, rs]) => ({ cust, items: rs.map(({ i, interest }) => ({ id: i.id, no: invNo(i), due: i.due, paidLate: i.total, last: i.paid ?? TODAY, interest })) })),
    )
    onClose()
    toast(ids.length === 1 ? 'Räntefakturan är skapad som utkast' : `${ids.length} räntefakturor är skapade som utkast`, 'Granska och skicka dem under Fakturor.', { label: 'Visa', run: () => onMade(ids) })
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title="Skapa räntefakturor"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={n === 0} onClick={make}>{n ? `Skapa ${n} utkast` : 'Skapa utkast'}</Btn>
        </>
      }
    >
      <div className="pa-stack-sm">
        <p className="pa-muted">Ett fakturautkast per kund med räntan på de fakturor som är slutbetalda och inte redan har en räntefaktura. Räntan bokförs på konto 8313 utan moms, eftersom dröjsmålsränta inte är försäljning. Inget skickas eller bokförs förrän du har granskat och skickat utkastet.</p>
        <div className="pa-lpi-groups">
          {groups.map(([cust, rs]) => (
            <label key={cust} className="pa-lpi-group">
              <input
                type="checkbox"
                checked={on.has(cust)}
                onChange={() =>
                  setOn((prev) => {
                    const next = new Set(prev)
                    if (next.has(cust)) next.delete(cust)
                    else next.add(cust)
                    return next
                  })
                }
              />
              <span className="pa-strong">{b.custName(cust)}</span>
              <span className="pa-muted">{rs.length === 1 ? '1 faktura' : `${rs.length} fakturor`}</span>
              <span className="pa-spacer" />
              <span className="pa-num">{ore(Math.round(rs.reduce((t, r) => t + r.interest, 0) * 100) / 100)} kr</span>
            </label>
          ))}
        </div>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Körjournal

const VEHICLE: [Trip['vehicle'], string][] = [['own', 'Egen bil'], ['benefit', 'Förmånsbil (bensin/diesel)'], ['benefit_el', 'Förmånsbil (el)']]
const kmText = (n: number) => n.toLocaleString('sv-SE', { maximumFractionDigits: 1 })
type TripForm = { id?: string; date: string; vehicle: Trip['vehicle']; from: string; to: string; purpose: string; km: string; round: boolean; reg: string; odoStart: string; odoEnd: string; visited: string; note: string }

/**
 * Körjournal, as the app's /mileage: trips logged with date, route and purpose, then booked as
 * skattefri milersättning on 7331 (Bokför milersättning), a month at a time or all at once.
 */
export function MileagePage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [month, setMonth] = useKeptHere<string>('månad', '')
  const [form, setForm] = useState<TripForm | null>(null)
  const [booking, setBooking] = useState(false)
  const trips = [...b.ov.trips].sort((x, y) => (x.date === y.date ? 0 : x.date < y.date ? 1 : -1))
  const shown = month ? trips.filter((t) => t.date.startsWith(month)) : trips
  const drafts = shown.filter((t) => !t.v)
  const months = [...new Set([TODAY.slice(0, 7), ...trips.map((t) => t.date.slice(0, 7))])].sort().reverse()
  const blank = (): TripForm => ({ date: TODAY, vehicle: 'own', from: '', to: '', purpose: '', km: '', round: false, reg: '', odoStart: '', odoEnd: '', visited: '', note: '' })
  const fromTrip = (t: Trip, copy: boolean): TripForm => ({
    id: copy ? undefined : t.id, date: copy ? TODAY : t.date, vehicle: t.vehicle, from: t.from, to: t.to, purpose: t.purpose,
    km: String(copy && t.round ? t.km / 2 : t.km).replace('.', ','), round: copy ? !!t.round : false, reg: t.reg ?? '', odoStart: copy ? '' : t.odoStart ?? '', odoEnd: copy ? '' : t.odoEnd ?? '', visited: t.visited ?? '', note: t.note ?? '',
  })
  const csv = () => {
    const head = 'Datum;Förare;Fordon;Registreringsnummer;Mätarställning start;Mätarställning slut;Antal km;Från;Till;Ärende;Besökt (kund/plats);Tur och retur;Status;Verifikat'
    const rows = [...shown].reverse().map((t) => [t.date, '', VEHICLE.find(([k]) => k === t.vehicle)?.[1] ?? '', t.reg ?? '', t.odoStart ?? '', t.odoEnd ?? '', kmText(t.km), t.from, t.to, t.purpose, t.visited ?? '', t.round ? 'Ja' : 'Nej', t.v ? 'Bokförd' : 'Utkast', t.v ? (b.voucher(t.v) ? `V${b.voucher(t.v)!.no}` : '') : ''].join(';'))
    const blob = new Blob(['\ufeff' + [head, ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = month ? `korjournal_${month}-01_${month}-${String(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()).padStart(2, '0')}.csv` : 'korjournal.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const cols: Col<Trip>[] = [
    { key: 'd', label: 'Datum', cell: (t) => t.date, cls: 'is-date', phone: 'sub' },
    { key: 'r', label: 'Resa', cell: (t) => `${t.from} – ${t.to}${t.round ? ' (tur och retur)' : ''}`, cls: 'is-cut pa-rs-wname', phone: 'title' },
    { key: 'e', label: 'Ärende', cell: (t) => <span title={t.purpose}>{t.purpose}</span>, cls: 'is-cut pa-muted pa-rs-wcust', phone: 'sub' },
    { key: 'k', label: 'Km', align: 'r', cell: (t) => <span className="pa-num">{kmText(t.km)}</span>, cls: 'is-nowrap', phone: 'amount' },
    { key: 's', label: 'Status', cell: (t) => (t.v ? <span className="pa-xs pa-muted">Bokförd</span> : <Badge tone="outline">Utkast</Badge>), cls: 'is-nowrap', phone: 'sub' },
    { key: 'a', label: '', align: 'r', cell: (t) => tripActs(t), cls: 'is-nowrap', phone: false },
    // On a phone the actions are a line of their own under the trip, always shown (the rows are no buttons).
    { key: 'ap', label: '', cell: (t) => tripActs(t), desk: false, phone: 'sub' },
  ]
  function tripActs(t: Trip) {
    return (
      <span className="pa-rowacts" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="pa-qlink" aria-label="Kopiera resa" onClick={() => setForm(fromTrip(t, true))}>Kopiera</button>
        {!t.v && <button type="button" className="pa-qlink" aria-label="Ändra resa" onClick={() => setForm(fromTrip(t, false))}>Ändra</button>}
        {!t.v && <button type="button" className="pa-qlink is-bad" aria-label="Ta bort resa" onClick={() => { act.removeTrip(t.id); toast('Resan togs bort') }}>Ta bort</button>}
      </span>
    )
  }
  return (
    <Page
      title="Körjournal"
      actions={
        <>
          {trips.length > 0 && (
            <Menu
              label="Fler alternativ"
              className="pa-btn is-ghost is-icon is-tb"
              align="end"
              trigger={<Icon name="ellipsisHorizontal" />}
              items={[
                ...(drafts.length ? [{ label: 'Bokför milersättning', icon: 'bookOpen' as const, onSelect: () => setBooking(true) }, 'sep' as const] : []),
                { label: 'Exportera CSV', icon: 'arrowDownTray' as const, onSelect: csv },
              ]}
            />
          )}
          <Btn kind="primary" size="tb" icon="plus" onClick={() => setForm(blank())}>Ny resa</Btn>
        </>
      }
    >
      {trips.length === 0 ? (
        <Empty icon="map" title="Inga resor ännu" text="Logga tjänsteresor med datum, sträcka och ärende. Milersättningen bokförs sedan skattefritt enligt schablon (25 kr/mil för egen bil).">
          <Btn kind="primary" onClick={() => setForm(blank())}>Ny resa</Btn>
        </Empty>
      ) : (
        <>
          <div className="pa-toolbar">
            {drafts.length > 0 && (
              <span className="pa-xs pa-muted">
                {drafts.length === 1 ? '1 obokförd resa' : `${drafts.length} obokförda resor`} · {Math.round(drafts.reduce((t, x) => t + x.km, 0) * 10) / 10} km
              </span>
            )}
            <span className="pa-spacer" />
            <Menu
              label="Filtrera på månad"
              className="pa-btn is-outline"
              align="end"
              width={180}
              trigger={<>{month || 'Alla månader'} <Icon name="chevronDown" className="pa-chev" /></>}
              items={[{ label: 'Alla månader', on: !month, onSelect: () => setMonth('') }, ...months.map((m) => ({ label: m, on: month === m, onSelect: () => setMonth(m) }))]}
            />
          </div>
          <Table rows={shown} cols={cols} rowKey={(t) => t.id} empty={<p className="pa-so-none">Inga resor den här månaden.</p>} />
        </>
      )}
      {form && <TripDialog f={form} onClose={() => setForm(null)} />}
      {booking && <BookMileage month={month} onClose={() => setBooking(false)} />}
    </Page>
  )
}

function TripDialog({ f: f0, onClose }: { f: TripForm; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [f, setF] = useState(f0)
  const editing = !!f0.id
  const [more, setMore] = useState(editing && !!(f0.reg || f0.odoStart || f0.odoEnd || f0.visited || f0.note) || f0.vehicle !== 'own')
  const places = [...new Set(b.ov.trips.flatMap((t) => [t.from, t.to]))]
  const set = (p: Partial<TripForm>) => setF((x) => ({ ...x, ...p }))
  const save = () => {
    const km = Number(f.km.replace(/\s/g, '').replace(',', '.')) || 0
    if (!f.date || km <= 0 || !f.from.trim() || !f.to.trim() || !f.purpose.trim()) {
      toast('Fyll i datum, sträcka, från, till och ärende', undefined, { bad: true })
      return
    }
    if (f.vehicle !== 'own' && !f.reg.trim()) {
      toast('Valideringsfel: vehicle_registration: Ange registreringsnummer för förmånsbilen.', undefined, { bad: true })
      return
    }
    if (f.odoStart && f.odoEnd && Number(f.odoEnd) <= Number(f.odoStart)) {
      toast('Valideringsfel: Mätarställning vid ankomst måste vara högre än vid start.', undefined, { bad: true })
      return
    }
    act.saveTrip({
      id: f.id, date: f.date, vehicle: f.vehicle, from: f.from.trim(), to: f.to.trim(), purpose: f.purpose.trim(), km: !editing && f.round ? km * 2 : km, round: f.round || undefined,
      reg: f.reg.trim() || undefined, odoStart: f.odoStart || undefined, odoEnd: f.odoEnd || undefined, visited: f.visited.trim() || undefined, note: f.note.trim() || undefined,
    })
    toast(editing ? 'Resan uppdaterades' : 'Resan sparades')
    onClose()
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title={editing ? 'Ändra resa' : 'Ny resa'}
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" onClick={save}>Spara resa</Btn>
        </>
      }
    >
      <div className="pa-form">
        <div className="pa-row2">
          <label className="pa-field">
            <span className="pa-label">Datum</span>
            <input className="pa-input" type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
          </label>
          <label className="pa-field">
            <span className="pa-label">Fordon</span>
            <select className="pa-select" value={f.vehicle} onChange={(e) => { set({ vehicle: e.target.value as Trip['vehicle'] }); if (e.target.value !== 'own') setMore(true) }}>
              {VEHICLE.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
          </label>
          <label className="pa-field">
            <span className="pa-label">Från</span>
            <input className="pa-input" list="pa-trip-places" value={f.from} onChange={(e) => set({ from: e.target.value })} />
          </label>
          <label className="pa-field">
            <span className="pa-label">Till</span>
            <input className="pa-input" list="pa-trip-places" value={f.to} onChange={(e) => set({ to: e.target.value })} />
          </label>
        </div>
        <datalist id="pa-trip-places">{places.map((p) => <option key={p} value={p} />)}</datalist>
        <label className="pa-field">
          <span className="pa-label">Ärende</span>
          <input className="pa-input" placeholder="T.ex. kundbesök, materialinköp" value={f.purpose} onChange={(e) => set({ purpose: e.target.value })} />
        </label>
        <div className="pa-row2">
          <label className="pa-field">
            <span className="pa-label">{editing ? 'Sträcka (km totalt)' : 'Sträcka (km, enkel väg)'}</span>
            <input className="pa-input is-num" inputMode="decimal" value={f.km} onChange={(e) => set({ km: e.target.value })} />
          </label>
          {!editing && (
            <label className="pa-rs-check pa-trip-round">
              <input type="checkbox" checked={f.round} onChange={(e) => set({ round: e.target.checked })} />
              <span>Tur och retur</span>
            </label>
          )}
        </div>
        <button type="button" className="pa-xs pa-link pa-trip-more" aria-expanded={more} onClick={() => setMore(!more)}>
          Fler fält <Icon name={more ? 'chevronUp' : 'chevronDown'} className="pa-chev" />
        </button>
        {more && (
          <>
            <div className="pa-trip-three">
              <label className="pa-field">
                <span className="pa-label">Regnr</span>
                <input className="pa-input" value={f.reg} onChange={(e) => set({ reg: e.target.value.toUpperCase() })} />
              </label>
              <label className="pa-field">
                <span className="pa-label">Mätarställning start</span>
                <input className="pa-input is-num" inputMode="numeric" value={f.odoStart} onChange={(e) => set({ odoStart: e.target.value })} />
              </label>
              <label className="pa-field">
                <span className="pa-label">Mätarställning slut</span>
                <input className="pa-input is-num" inputMode="numeric" value={f.odoEnd} onChange={(e) => set({ odoEnd: e.target.value })} />
              </label>
            </div>
            <label className="pa-field">
              <span className="pa-label">Besökt (kund/plats)</span>
              <input className="pa-input" value={f.visited} onChange={(e) => set({ visited: e.target.value })} />
            </label>
            <label className="pa-field">
              <span className="pa-label">Anteckning</span>
              <input className="pa-input" value={f.note} onChange={(e) => set({ note: e.target.value })} />
            </label>
          </>
        )}
      </div>
    </Dialog>
  )
}

/** Bokför milersättning: every unbooked trip in the period as one verifikat, against the chosen account. */
function BookMileage({ month, onClose }: { month: string; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const m = month || TODAY.slice(0, 7)
  const last = `${m}-${String(new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate()).padStart(2, '0')}`
  const [from, setFrom] = useState(`${m}-01`)
  const [to, setTo] = useState(last)
  const [date, setDate] = useState(last > TODAY ? TODAY : last)
  const [acc, setAcc] = useState('2820')
  return (
    <Dialog
      open
      onClose={onClose}
      title="Bokför milersättning"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            onClick={() => {
              const r = act.bookTrips(from, to, date, acc)
              if (!r) {
                toast('Inga obokförda resor i den valda perioden', undefined, { bad: true })
                return
              }
              onClose()
              toast(`Verifikat ${r.v.replace(/^V\d{4}-/, 'V')} bokfört`, `${r.count} resor, totalt ${ore(r.total)} kr`)
            }}
          >
            Bokför
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <div className="pa-row2">
          <label className="pa-field">
            <span className="pa-label">Period från</span>
            <input className="pa-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="pa-field">
            <span className="pa-label">Period till</span>
            <input className="pa-input" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <label className="pa-field">
            <span className="pa-label">Bokföringsdatum</span>
            <input className="pa-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="pa-field">
            <span className="pa-label">Motkonto</span>
            <select className="pa-select" value={acc} onChange={(e) => setAcc(e.target.value)}>
              <option value="2820">2820 – Skuld till anställda</option>
              <option value="2893">2893 – Avräkning aktieägare</option>
              <option value="1930">1930 – Redan utbetald från bank</option>
            </select>
          </label>
        </div>
        <p className="pa-xs pa-muted">Alla obokförda resor i perioden bokförs som ett verifikat: milersättning på konto 7331 enligt skattefri schablon, med valt motkonto.</p>
      </div>
    </Dialog>
  )
}

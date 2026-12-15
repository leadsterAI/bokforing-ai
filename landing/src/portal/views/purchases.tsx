// Inköp: Alla inköp, Leverantörsfakturor (list, one invoice, Registrera faktura), Betalningar,
// Leverantörer and Utlägg.
import { useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { Icon } from '../icons'
import { ACCOUNTS, COMPANY, TODAY, vatOf, type Expense, type ExpenseReport, type SInvoice, type Voucher } from '../model'
import { guessAccount, isStorno, lockRefusal, sinvStatus, useStore, type DimTags, type XPay } from '../store'
import { DimFieldsSlot, displayAmount, needsDoc, tagCodes, VoucherPeek } from './ledger'
import { AccountSelect, VatSelect, accLabel, RegisterMenu } from '../dialogs'
import { Badge, BulkBar, Btn, DetailPager, Dialog, Empty, Field, Help, KV, Menu, monthHead, Page, listBack, rememberList, Search, Section, sectionsOf, Seg, Table, useBulkSelection, useIsPhone, useQuery, useToast, type Col, type TableSection, useKeptHere } from '../ui'
import { BankPayDialog, PayFileDialog, canPick } from './sinvbulk'
import { addDays, bankDayOnOrAfter, dateText, kr, num } from '../format'
import { bookingMode } from './invkit'

const shortV = (id?: string) => (id ? id.replace(/^V\d{4}-/, 'V') : '')

// ---------------------------------------------------------------- Alla inköp

/** A purchase account, as the app's isPurchaseAccount (bas-data/purchase-accounts.ts): goods and
 *  costs (40-48, 5, 6), 76 but 767, and the 12 assets but their accumulated contra accounts. */
const isPurchaseAccount = (a: string) =>
  /^4[0-8]\d\d$/.test(a) || /^[56]\d{3}$/.test(a) || (/^76\d\d$/.test(a) && !/^767/.test(a)) || (/^12\d\d$/.test(a) && !/^1[012][0-79][89]$/.test(a))

type PurchaseKind = 'sinv' | 'bank' | 'expense' | 'other'
/** The way a verifikat was booked, as the app's KIND_BY_SOURCE; the paths not listed book no purchase
 *  (salaries, sales, VAT, tax, depreciation, periodiseringar, payments). */
const KIND_OF: Partial<Record<Voucher['kind'], PurchaseKind>> = { purchase: 'sinv', card: 'bank', fee: 'bank', upload: 'bank', staff: 'expense', manual: 'other' }
const KIND_LABEL: Record<PurchaseKind, string> = { sinv: 'Leverantörsfaktura', bank: 'Bank och kort', expense: 'Utlägg', other: 'Verifikat' }
const FILTER_LABEL: Record<'alla' | PurchaseKind, string> = { alla: 'Alla', sinv: 'Leverantörsfakturor', bank: 'Bank och kort', expense: 'Utlägg', other: 'Verifikat' }

type Purchase = { id: string; date: string; v: Voucher; what: string; acc: string; more: number; kind: PurchaseKind; missing: boolean; amount: number }

/** The purchase a verifikat records, as the app's purchaseOf: from a purchase path, not a storno or a
 *  reversed original, its purchase lines not netting to zero and outweighing any sale on it. Belopp is
 *  the verifikat's own Belopp, negative for a kreditfaktura or a refund. */
function purchaseOf(v: Voucher): Purchase | null {
  const kind = KIND_OF[v.kind] ?? (v.src === 'correction' ? 'other' : undefined)
  if (!kind || isStorno(v) || v.revBy) return null
  const byAcc = new Map<string, number>()
  let revenue = 0
  for (const l of v.lines) {
    if (isPurchaseAccount(l.a)) byAcc.set(l.a, (byAcc.get(l.a) ?? 0) + l.d - l.c)
    else if (/^3\d{3}$/.test(l.a)) revenue += l.d - l.c
  }
  const purchase = Math.round([...byAcc.values()].reduce((x, y) => x + y, 0) * 100) / 100
  if (purchase === 0 || Math.abs(revenue) >= Math.abs(purchase)) return null
  const sign = purchase > 0 ? 1 : -1
  const ranked = [...byAcc.entries()].filter(([, n]) => n * sign > 0).sort((x, y) => y[1] * sign - x[1] * sign || x[0].localeCompare(y[0]))
  return {
    id: v.id,
    date: v.date,
    v,
    what: v.text,
    acc: ranked[0][0],
    more: ranked.length - 1,
    kind,
    missing: needsDoc(v),
    amount: displayAmount(v).amount * sign,
  }
}

export function PurchasesPage() {
  const { books: b } = useStore()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  const f = (q.get('f') ?? 'alla') as 'alla' | PurchaseKind
  const rows = useMemo(() => {
    const out: Purchase[] = []
    for (const v of b.vouchers) {
      if (v.date < b.from || v.date > b.to) continue
      const p = purchaseOf(v)
      if (p) out.push(p)
    }
    // Newest first, then the voucher order within a day, as the app's comparePurchases.
    return out.sort((x, y) => y.date.localeCompare(x.date) || y.v.no - x.v.no)
  }, [b])
  const needle = search.trim().toLowerCase()
  // The search reads what the app's reads: the text, the account's number and name, and the number.
  const hit = (r: Purchase) => !needle || `${r.what} ${r.acc} ${ACCOUNTS[r.acc] ?? ''} V${r.v.no}`.toLowerCase().includes(needle)
  const shown = rows.filter((r) => (f === 'alla' || r.kind === f) && hit(r))
  const count = (k: 'alla' | PurchaseKind) => rows.filter((r) => (k === 'alla' || r.kind === k) && hit(r)).length
  // A segment shows only when it has rows, or is the one chosen.
  const segs = (['alla', 'sinv', 'bank', 'expense', 'other'] as const).filter((k) => k === 'alla' || k === f || count(k) > 0)
  const cols: Col<Purchase>[] = [
    { key: 'd', label: 'Datum', cell: (r) => r.date, cls: 'is-date', phone: 'sub' },
    { key: 'v', label: 'Verifikat', cell: (r) => <span className="pa-mono pa-muted">V{r.v.no}</span>, phone: false },
    { key: 'w', label: 'Vad', cell: (r) => <span style={{ color: 'var(--pa-strong)' }}>{r.what || 'Utan beskrivning'}</span>, cls: 'is-cut', phone: 'title' },
    {
      key: 'k',
      label: 'Konto',
      cell: (r) => (
        <span className="pa-accchipwrap">
          <AccChip acc={r.acc} />
          {r.more > 0 && <span className="pa-xs pa-muted">+{r.more}</span>}
        </span>
      ),
      phone: false,
    },
    { key: 't', label: 'Typ', cell: (r) => KIND_LABEL[r.kind], phone: false },
    { key: 'u', label: 'Underlag', cell: (r) => (r.missing ? <span className="pa-muted">Saknas</span> : null), phone: false },
    { key: 'b', label: 'Belopp', align: 'r', cell: (r) => num(r.amount), phone: 'amount' },
  ]
  const clear = () => {
    setSearch('')
    setQ('f', null)
  }
  return (
    <Page
      title="Alla inköp"
      help="Allt bolaget har köpt under året, hur det än bokfördes: leverantörsfakturor, köp med kort eller från banken, utlägg och verifikat bokförda för hand eller importerade. Listan läses ur bokföringen, så varje köp står en gång, även när en leverantörsfaktura sedan betalas. En kreditfaktura eller en återbetalning står med minus. Attest och betalning av fakturor sköts under Leverantörsfakturor."
    >
      {rows.length === 0 ? (
        // Nothing bought in the year: no toolbar, the empty state (the app's convention 17).
        <Empty icon={null} title="Inga inköp bokförda i år" text="Köp som bokförs från banken, från Inkommande eller som leverantörsfakturor hamnar här." />
      ) : (
        <>
          <div className="pa-toolbar">
            <Seg label="Visa" items={segs.map((k) => ({ id: k, label: FILTER_LABEL[k], count: count(k) }))} value={f} onChange={(v) => setQ('f', v === 'alla' ? null : v)} />
            <span className="pa-spacer" />
            <Search value={search} onChange={setSearch} placeholder="Sök inköp" />
          </div>
          <div className="pa-purchlist">
          <Table
            rows={shown}
            cols={cols}
            rowKey={(r) => r.id}
            limit={300}
            // A row reads its verifikat in the side panel, so the list keeps its place.
            onRow={(r) => setQ('verifikat', r.v.id)}
            empty={
              <p className="pa-nohits">
                Inga inköp matchar.{' '}
                <button type="button" className="pa-link pa-nohits-clear" onClick={clear}>
                  Rensa sökningen
                </button>
              </p>
            }
            foot={<><td colSpan={6}>Summa, {shown.length} inköp</td><td className="is-r">{num(shown.reduce((s, r) => s + r.amount, 0))}</td></>}
          />
          </div>
        </>
      )}
      <VoucherPeek id={q.get('verifikat')} onClose={() => setQ('verifikat', null)} />
    </Page>
  )
}

/** An account as the app's AccountChip: the name, then its number in mono. */
function AccChip({ acc }: { acc: string }) {
  const name = ACCOUNTS[acc]
  return (
    <span className="pa-accchip" title={name ? `${acc} ${name}` : acc}>
      <span className="pa-accchip-name">{name ?? acc}</span>
      {name && <span className="pa-mono pa-muted">{acc}</span>}
    </span>
  )
}

// ---------------------------------------------------------------- Leverantörsfakturor

export function SinvStatus({ s }: { s: SInvoice }) {
  const { books: b } = useStore()
  const st = sinvStatus(s)
  if (st === 'proposed') return <Badge tone="blue">Förslag från agenten</Badge>
  if (st === 'attest') return <Badge tone="outline">Registrerad</Badge>
  if (st === 'paid') return <span className="pa-muted">Betald {s.paid}</span>
  // A payment through the bank under way, as the app's chip: one that waits for its signature leads
  // to Betalningar, where it is signed; a signed one is I betalning.
  const order = b.payOrders.find((o) => o.sinv === s.id && o.status !== 'cancelled')
  const chip = order ? (
    order.status === 'accepted' ? (
      <Badge tone="outline">I betalning</Badge>
    ) : (
      <Link href="/payments" className="pa-chiplink" title="Till Betalningar" onClick={(e) => e.stopPropagation()}>
        <Badge tone="outline">Väntar på signering</Badge>
      </Link>
    )
  ) : null
  if (st === 'overdue') return <span className="pa-sinvst"><Badge tone="warn">Förfallen</Badge>{chip}</span>
  return <span className="pa-sinvst"><span className="pa-muted">{chip ? 'Attesterad' : 'Attesterad, att betala'}</span>{chip}</span>
}

export function SupplierInvoicesPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  const f = (q.get('f') ?? 'hantera') as 'hantera' | 'betala' | 'ibetalning' | 'betalda' | 'alla'
  const all = [...b.sinvoices].sort((x, y) => (x.date < y.date ? 1 : -1))
  // An invoice whose payment through the bank is under way is paid from Betalningar, not again here:
  // it leaves Att betala for I betalning, as the app's list tabs.
  const ordered = new Set(b.payOrders.filter((o) => o.status !== 'cancelled').map((o) => o.sinv))
  const handle = all.filter((s) => ['proposed', 'attest', 'overdue', 'topay'].includes(sinvStatus(s)))
  const pay = all.filter((s) => ['topay', 'overdue'].includes(sinvStatus(s)) && !ordered.has(s.id))
  const inPay = all.filter((s) => !s.paid && ordered.has(s.id))
  const paid = all.filter((s) => s.paid && s.date >= b.from && s.date <= b.to)
  const rows = (f === 'hantera' ? handle : f === 'betala' ? pay : f === 'ibetalning' ? inPay : f === 'betalda' ? paid : all.filter((s) => s.date >= b.from && s.date <= b.to)).filter(
    (s) => !search || `${b.supName(s.sup)} ${s.ref} ${s.total}`.toLowerCase().includes(search.toLowerCase()),
  )
  // Gruppera behind Mer, as the app's supplier invoice list: status, supplier, month or none (?group=).
  const g = q.get('group')
  const group: SupGroup = g === 'status' || g === 'supplier' || g === 'month' ? g : 'none'
  // Row ticks and the bulk bar, as the app's list: the invoices that can be paid, to pay them through
  // the bank or in a betalfil; the bar says what the ticked ones come to. Never a paid one or one an
  // agent's proposal still holds.
  const sections = supplierSections(rows, group, b.supName)
  const payable = (s: SInvoice) => canPick(s) && !ordered.has(s.id)
  const pickable = (sections ? sections.flatMap((x) => x.rows) : rows).filter(payable)
  const sel = useBulkSelection('lev-fakturor', pickable.map((s) => s.id))
  const ticked = pickable.filter((s) => sel.ids.has(s.id))
  const [bulk, setBulk] = useState<null | 'file' | 'bank'>(null)
  // Betalningar via banken is on for the demo company (Inställningar › Betalningar via banken).
  const bankPay = b.demo
  const action = (s: SInvoice) => {
    const st = sinvStatus(s)
    const stop = (e: React.MouseEvent) => e.stopPropagation()
    if (st === 'attest') return <span onClick={stop}><Btn onClick={() => { act.attest(s.id); toast(`Faktura ${s.ref} är attesterad`) }}>Attestera</Btn></span>
    if ((st === 'topay' || st === 'overdue') && !ordered.has(s.id)) return <span onClick={stop}><Btn onClick={() => { act.pay(s.id); toast(`Betalningen till ${b.supName(s.sup)} är skickad`, 'Den är bokförd och syns under Bankrader.') }}>Betala</Btn></span>
    if (st === 'proposed') return <span onClick={stop}><Btn href="/pending">Granska</Btn></span>
    return null
  }
  return (
    <Page
      title="Leverantörsfakturor"
      help="Attesten frigör fakturan för betalning. Markera fakturor med kryssrutan och skapa en betalfil som laddas upp i internetbanken, eller bocka i I banken på raden när du lagt in betalningen för hand. Betalningar prickas av automatiskt när de matchas mot banken, och bocken försvinner då av sig själv."
      actions={<Btn kind="primary" size="tb" icon="plus" href="/supplier-invoices/new">Registrera faktura</Btn>}
    >
      <p className="pa-lead" style={{ marginBottom: 14 }}>
        Här finns leverantörsfakturor, köp som betalas i efterhand. Kvitton på köp som redan är betalda, och utlägg som någon har betalat privat, laddar du upp under <Link href="/inkorg" className="pa-link">Inkommande</Link>.
      </p>
      <div className="pa-toolbar is-tight">
        <Seg
          label="Visa"
          items={[
            { id: 'hantera', label: 'Att hantera', count: handle.length },
            { id: 'betala', label: 'Att betala', count: pay.length },
            { id: 'ibetalning', label: 'I betalning', count: inPay.length },
            { id: 'betalda', label: 'Betalda', count: paid.length },
            { id: 'alla', label: 'Alla' },
          ]}
          value={f}
          onChange={(v) => setQ('f', v === 'hantera' ? null : v)}
        />
        {/* The way into paying several at once while nothing is ticked, as the app's. */}
        {sel.ids.size === 0 && pickable.length > 1 && <Btn onClick={sel.selectAll}>Välj alla betalbara ({pickable.length})</Btn>}
        <span className="pa-spacer" />
        <Search value={search} onChange={setSearch} placeholder="Sök leverantörsfaktura" />
        <Menu
          label="Mer, gruppera leverantörsfakturor"
          className="pa-btn is-outline"
          align="end"
          width={208}
          trigger={<>Mer <Icon name="chevronDown" className="pa-chev" /></>}
          items={[
            // Betalfiler first, as the app's Mer: the files made from this list.
            { label: 'Betalfiler', icon: 'documentText' as const, href: '/supplier-invoices/payment-files' },
            'sep' as const,
            { heading: 'Gruppera' },
            ...SUP_GROUPS.map((m) => ({ label: SUP_GROUP_LABEL[m], on: group === m, onSelect: () => setQ('group', m === 'none' ? null : m) })),
          ]}
        />
      </div>
      <Table
        rows={rows}
        rowKey={(s) => s.id}
        onRow={(s) => {
          rememberList('supplier-invoices', rows.map((x) => x.id))
          navigate(`/supplier-invoices/${s.id}`)
        }}
        sections={sections}
        select={{ sel, can: payable, label: () => 'Välj faktura för betalfil' }}
        empty={
          f === 'hantera' ? (
            <Empty title="Inga fakturor att hantera." text="Allt är attesterat och betalt.">
              <Btn onClick={() => setQ('f', 'alla')}>Visa alla</Btn>
            </Empty>
          ) : (
            <Empty icon="wallet" title="Inga fakturor" text="Registrera leverantörsfakturor för att hålla koll på inköp och betalningar." />
          )
        }
        cols={[
          { key: 'l', label: 'Leverantör', cell: (s) => <span style={{ color: 'var(--pa-strong)' }}>{b.supName(s.sup)}</span>, cls: 'is-cut', phone: 'title' },
          { key: 'n', label: 'Fakturanr', cell: (s) => s.ref, cls: 'is-nowrap', phone: 'sub' },
          { key: 'd', label: 'Fakturadatum', cell: (s) => s.date, cls: 'is-date', phone: false },
          { key: 'f', label: 'Förfaller', cell: (s) => s.due, cls: 'is-date', phone: 'sub' },
          { key: 'b', label: 'Belopp', align: 'r', cell: (s) => num(s.total), phone: 'amount' },
          { key: 's', label: 'Status', cell: (s) => <SinvStatus s={s} />, cls: 'is-nowrap', phone: 'sub' },
          { key: 'a', label: '', cell: action, cls: 'is-nowrap', phone: 'sub' },
        ]}
      />
      <BulkBar sel={sel} label={(n) => (n === 1 ? 'faktura vald' : 'fakturor valda')} amount={kr(ticked.reduce((x, s) => x + s.total, 0))} selectAll={`Välj alla betalbara (${pickable.length})`}>
        {bankPay && <Btn kind="primary" onClick={() => setBulk('bank')}>Betala via banken</Btn>}
        <Btn kind={bankPay ? 'outline' : 'primary'} onClick={() => setBulk('file')}>Skapa betalfil</Btn>
      </BulkBar>
      {bulk === 'file' && <PayFileDialog open ids={ticked.map((s) => s.id)} onClose={() => setBulk(null)} onDone={sel.clear} />}
      {bulk === 'bank' && <BankPayDialog open ids={ticked.map((s) => s.id)} onClose={() => setBulk(null)} onDone={(paid) => sel.deselect(paid)} />}
    </Page>
  )
}

const SUP_GROUPS = ['status', 'supplier', 'month', 'none'] as const
type SupGroup = (typeof SUP_GROUPS)[number]
const SUP_GROUP_LABEL: Record<SupGroup, string> = { status: 'Status', supplier: 'Leverantör', month: 'Månad', none: 'Ingen gruppering' }

/** The supplier invoice list in the app's sections (supplier-invoices/page.tsx): waiting for payment
 *  before paid (headers only when both occur), suppliers by name, months newest first. */
function supplierSections(rows: SInvoice[], mode: SupGroup, supName: (id: string) => string): TableSection<SInvoice>[] | undefined {
  if (mode === 'none' || rows.length === 0) return undefined
  if (mode === 'supplier') return sectionsOf(rows, (s) => s.sup, (a, c) => supName(a).localeCompare(supName(c), 'sv'), (key, list) => ({ head: `${supName(key)} (${list.length})` }))
  if (mode === 'month') return sectionsOf(rows, (s) => s.date.slice(0, 7), (a, c) => c.localeCompare(a), (key, list) => ({ head: `${monthHead(key)} (${list.length})` }))
  const sections = sectionsOf(rows, (s) => (s.paid ? 'settled' : 'awaiting'), ['awaiting', 'settled'], (key, list) => ({ head: `${key === 'awaiting' ? 'Väntar på betalning' : 'Betalda och avslutade'} (${list.length})` }))
  return sections.length > 1 ? sections : undefined
}

export function SupplierInvoicePage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const toast = useToast()
  const [bookAsk, setBookAsk] = useState(false)
  const s = b.sinvoices.find((x) => x.id === id)
  if (!s)
    return (
      <Page title="Fakturan hittades inte" parent={{ label: 'Leverantörsfakturor', href: '/supplier-invoices' }}>
        <Empty icon="wallet" title="Fakturan hittades inte">
          <Btn href="/supplier-invoices">Till leverantörsfakturorna</Btn>
        </Empty>
      </Page>
    )
  const st = sinvStatus(s)
  const v = b.voucher(s.v)
  const pv = b.voucher(s.pv)
  const prop = b.openProposals.find((p) => 'sinv' in p.apply && p.apply.sinv === s.id)
  const sup = b.suppliers.find((x) => x.id === s.sup)
  const bookIt = () => {
    setBookAsk(false)
    const why = lockRefusal(b, s.date)
    if (why) return toast('Kunde inte bokföra', why, { bad: true })
    if (act.bookSinvNow(s.id)) toast('Fakturan bokförd', 'Registreringsverifikationen har skapats.')
    else toast('Kunde inte bokföra', undefined, { bad: true })
  }
  return (
    <Page
      title={`${b.supName(s.sup)}, faktura ${s.ref}`}
      parent={{ label: 'Leverantörsfakturor', href: listBack('supplier-invoices', s.id, '/supplier-invoices') }}
      pager={<DetailPager list="supplier-invoices" base="/supplier-invoices" id={s.id} keyboard={!bookAsk} />}
      help="Stegen visar var fakturan står. Attesten frigör fakturan för betalning, och betalningen matchas när den syns på bankkontot. Fakturan blir avstämd med månadens bankavstämning."
      meta={<SinvStatus s={s} />}
      actions={
        st === 'attest' ? (
          <Btn kind="primary" size="tb" onClick={() => { act.attest(s.id); toast(`Faktura ${s.ref} är attesterad`) }}>Attestera</Btn>
        ) : st === 'topay' || st === 'overdue' ? (
          <Btn kind="primary" size="tb" onClick={() => { const pvid = act.pay(s.id); toast(`Betalningen är skickad`, `Bokförd som ${shortV(pvid)}.`) }}>Betala</Btn>
        ) : prop ? (
          b.settings['bk-direct'] === false ? (
            <Btn kind="primary" size="tb" href="/pending">Granska</Btn>
          ) : (
            <Btn kind="primary" size="tb" onClick={() => { const why = lockRefusal(b, s.date); if (why) return toast('Perioden är låst', why, { bad: true }); const vid = act.approve(prop.id); toast(`Bokförd som ${shortV(vid)}`) }}>Bokför</Btn>
          )
        ) : undefined
      }
    >
      <div className="pa-two">
        <div className="pa-stack">
          <section style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h2 className="pa-h">{s.text}</h2>
              <p className="pa-muted">Fakturadatum {dateText(s.date)} · Förfaller {dateText(s.due)}</p>
            </div>
            <p className="pa-display" style={{ fontSize: 32, lineHeight: '40px' }}>{kr(s.total)}</p>
          </section>
          <Section title="Kontering">
            <KV rows={[[accLabel(s.acc), num(s.net)], ['2641 Debiterad ingående moms', num(s.vat)], ['2440 Leverantörsskulder', `-${num(s.total)}`]]} />
          </Section>
          {prop && (
            <div className="pa-note is-blue">
              <Icon name="sparkles" />
              <div>
                <p className="pa-strong">Agenten föreslår: {prop.title}</p>
                <p className="pa-muted pa-xs">{prop.why}</p>
              </div>
            </div>
          )}
        </div>
        <div className="pa-stack">
          <Section title="Leverantör">
            <KV left rows={[['Namn', sup?.name ?? ''], ['Org.nr', sup?.org ?? ''], ['Betalsätt', sup?.pay ?? ''], ['E-post', sup?.email ?? '']]} />
          </Section>
          <Section title="Detaljer">
            <KV
              left
              rows={[
                ['Fakturanummer', s.ref],
                ['Underlag', `faktura-${s.ref}.pdf`],
                [
                  'Bokföring',
                  v ? (
                    <Link href={`/bookkeeping/${v.id}`} className="pa-link">V{v.no}</Link>
                  ) : !prop && !s.proposed ? (
                    // Registered without its verifikat (Registrera först): Bokför, as the app's.
                    <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
                      <span className="pa-muted">Ej bokförd ännu</span>
                      <Btn onClick={() => setBookAsk(true)}>Bokför</Btn>
                    </span>
                  ) : (
                    'Inte bokförd än'
                  ),
                ],
                ['Betalning', pv ? <Link href={`/bookkeeping/${pv.id}`} className="pa-link">{s.paid}, V{pv.no}</Link> : st === 'attest' ? 'Väntar på attest' : 'Inte betald'],
              ]}
            />
          </Section>
        </div>
      </div>
      <Dialog
        open={bookAsk}
        onClose={() => setBookAsk(false)}
        title="Bokför fakturan?"
        narrow
        enter={() => bookIt()}
        enterAll="primary"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setBookAsk(false)}>Avbryt</Btn>
            <Btn kind="primary" onClick={() => bookIt()}>Bokför</Btn>
          </>
        }
      >
        <p>Fakturan bokförs som registreringsverifikation med datum {s.date}. Verifikationen kan därefter inte ändras, bara rättas eller stornas.</p>
      </Dialog>
    </Page>
  )
}

export function NewSupplierInvoice() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  // Ny faktura on a supplier's card comes with ?supplier=<id>, so the form opens with that supplier
  // chosen and its account, moms and dimensions applied, as the app's (#5137); an unknown id picks nothing.
  const [q] = useQuery()
  const first = b.suppliers.find((x) => x.id === q.get('supplier')) ?? b.suppliers[0]
  const [f, setF] = useState({ sup: first?.id ?? '', ref: '', date: TODAY, due: addDays(TODAY, 30), gross: '', vat: first?.vat ?? 25, acc: first?.acc ?? '5410', text: '', dims: { ...(first?.dims ?? {}) } as DimTags })
  const dimsOn = b.settings['bk-dimensions'] !== false
  // The tags start from the supplier's Dimensioner (standard), as the app's form.
  const supDims = b.suppliers.find((x) => x.id === f.sup)?.dims ?? {}
  const fromSupplier = tagCodes(f.dims) !== '' && tagCodes(f.dims) === tagCodes(supDims)
  const [reading, setReading] = useState<string | null>(null)
  const [newSup, setNewSup] = useState(false)
  const gross = Math.round(Number(f.gross.replace(/\s/g, '').replace(',', '.')) || 0)
  const vat = vatOf(gross, f.vat)
  const ok = f.sup && f.ref.trim() && gross > 0
  const onFile = (file: File) => {
    setReading(file.name)
    setTimeout(() => {
      const g = guessAccount(file.name)
      const sup = b.suppliers.find((x) => file.name.toLowerCase().includes(x.name.split(' ')[0].toLowerCase()))
      let h = 11
      for (const ch of file.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
      setF((x) => ({
        ...x,
        sup: sup?.id ?? x.sup,
        acc: sup?.acc ?? g.acc,
        vat: sup?.vat ?? g.vat,
        ref: x.ref || String(10000 + (h % 89999)),
        gross: x.gross || String(5 * (100 + ((h + file.size) % 1900))),
        text: x.text || file.name.replace(/\.[a-z0-9]+$/i, ''),
      }))
      setReading(null)
      toast('Fakturan är läst', 'Kontrollera uppgifterna och registrera.')
    }, 1500)
  }
  return (
    <Page title="Registrera leverantörsfaktura" parent={{ label: 'Leverantörsfakturor', href: '/supplier-invoices' }}>
      <div className="pa-form is-wide" style={{ gap: 28 }}>
        <Section title="Underlag">
          <label className="pa-card" style={{ display: 'grid', placeItems: 'center', gap: 6, padding: 24, textAlign: 'center', cursor: 'pointer', boxShadow: 'inset 0 0 0 1px var(--pa-line-strong)', borderRadius: 10, background: 'var(--pa-wash-35)' }}>
            {reading ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--pa-blue)' }}>
                <span className="pa-dot pa-breathe" /> Agenten läser {reading}
              </span>
            ) : (
              <>
                <Icon name="arrowUpTray" />
                <span className="pa-strong">Släpp fakturan här så fyller vi i den åt dig</span>
                <span className="pa-xs pa-muted">eller klicka för att välja en fil</span>
              </>
            )}
            <input
              type="file"
              accept=".pdf,image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) onFile(file)
              }}
            />
          </label>
        </Section>
        <Section title="Leverantör" action={<button type="button" className="pa-xs pa-link" onClick={() => setNewSup(true)}>Skapa leverantör</button>}>
          <select
            className="pa-select"
            value={f.sup}
            aria-label="Leverantör"
            onChange={(e) => {
              const s = b.suppliers.find((x) => x.id === e.target.value)
              setF({ ...f, sup: e.target.value, acc: s?.acc ?? f.acc, vat: s?.vat ?? f.vat, dims: { ...(s?.dims ?? {}) } })
            }}
          >
            {b.suppliers.length === 0 && <option value="">Skapa en leverantör först</option>}
            {b.suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Section>
        <Section title="Fakturauppgifter">
          <div className="pa-form is-wide">
            <div className="pa-row2">
              <Field label="Leverantörens fakturanummer">
                <input className="pa-input" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} />
              </Field>
              <Field label="Beskrivning">
                <input className="pa-input" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder="T.ex. Drift december" />
              </Field>
            </div>
            <div className="pa-row2">
              <Field label="Fakturadatum">
                <input className="pa-input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
              </Field>
              <Field label="Förfallodatum">
                <input className="pa-input" type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
              </Field>
            </div>
            <div className="pa-row2">
              <Field label="Fakturabelopp (inkl. moms)">
                <input className="pa-input is-num" inputMode="numeric" value={f.gross} onChange={(e) => setF({ ...f, gross: e.target.value })} />
              </Field>
              <Field label="Moms">
                <VatSelect value={f.vat} onChange={(v) => setF({ ...f, vat: v })} />
              </Field>
            </div>
            <Field label="Konto">
              <AccountSelect value={f.acc} onChange={(v) => setF({ ...f, acc: v })} />
            </Field>
            {dimsOn && (
              <div className="pa-field">
                <span className="pa-label">Dimensioner</span>
                <DimFieldsSlot value={f.dims} onChange={(t) => setF({ ...f, dims: t })} />
                {fromSupplier && <span className="pa-hint">Från leverantörens standard. Ändra här för just den här fakturan.</span>}
              </div>
            )}
          </div>
        </Section>
        <Section title="Summering">
          <KV rows={[['Netto (exkl. moms)', num(gross - vat)], ['Moms', num(vat)], [<b key="t">Totalt att betala</b>, <b key="v">{kr(gross)}</b>]]} />
        </Section>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <Btn kind="ghost" href="/supplier-invoices">Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!ok}
            onClick={() => {
              const tags = Object.fromEntries(Object.entries(f.dims).filter(([, c]) => !!c)) as DimTags
              const id = act.registerSinv({ sup: f.sup, ref: f.ref.trim(), date: f.date, due: f.due, acc: f.acc, gross, vat: f.vat, text: f.text.trim() || 'Faktura', ...(dimsOn && Object.keys(tags).length ? { dims: tags } : {}) })
              toast(`Faktura ${f.ref.trim()} är registrerad`, bookingMode(b) === 'defer' ? 'Verifikationen bokförs först när du väljer Bokför på fakturan.' : 'Den är bokförd och ligger under Att betala.')
              navigate(`/supplier-invoices/${id}`)
            }}
          >
            Granska och registrera
          </Btn>
        </div>
      </div>
      <NewSupplier open={newSup} onClose={() => setNewSup(false)} onCreated={(id, acc) => setF((x) => ({ ...x, sup: id, acc }))} />
    </Page>
  )
}

function NewSupplier({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (id: string, acc: string) => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [f, setF] = useState({ name: '', org: '', pay: '', email: '', acc: '5410' })
  return (
    <Dialog hold="edited"
      open={open}
      onClose={onClose}
      title="Ny leverantör"
      drawer
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!f.name.trim()}
            onClick={() => {
              const id = act.addSupplier({ name: f.name.trim(), org: f.org, pay: f.pay ? `BG ${f.pay}` : 'Bankgiro saknas', email: f.email, acc: f.acc, vat: 25, what: ACCOUNTS[f.acc] ?? '' })
              toast(`${f.name.trim()} är tillagd som leverantör`)
              onCreated?.(id, f.acc)
              setF({ name: '', org: '', pay: '', email: '', acc: '5410' })
              onClose()
            }}
          >
            Skapa leverantör
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <Field label="Namn">
          <input className="pa-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
        </Field>
        <Field label="Org.nr">
          <input className="pa-input" value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} />
        </Field>
        <Field label="Bankgiro">
          <input className="pa-input" value={f.pay} onChange={(e) => setF({ ...f, pay: e.target.value })} placeholder="0000-0000" />
        </Field>
        <Field label="E-post">
          <input className="pa-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label="Konto för inköpen">
          <AccountSelect value={f.acc} onChange={(v) => setF({ ...f, acc: v })} />
        </Field>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Leverantörer and Utlägg

export function SuppliersPage() {
  const { books: b } = useStore()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  const [, navigate] = useLocation()
  const bought = useMemo(() => {
    const m: Record<string, number> = {}
    for (const s of b.sinvoices) if (s.v && s.date >= b.from && s.date <= b.to) m[s.sup] = (m[s.sup] ?? 0) + s.net
    return m
  }, [b])
  const rows = b.suppliers.filter((s) => !search || `${s.name} ${s.email} ${s.org}`.toLowerCase().includes(search.toLowerCase()))
  return (
    <Page title="Leverantörer" actions={<><RegisterMenu register="suppliers" /><Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Ny leverantör</Btn></>}>
      <div className="pa-toolbar">
        <Search value={search} onChange={setSearch} placeholder="Sök på namn, e-post eller org.nr" />
      </div>
      <Table
        rows={rows}
        rowKey={(s) => s.id}
        onRow={(s) => navigate(`/suppliers/${s.id}`)}
        empty={<Empty icon="truck" title="Inga leverantörer" text="Lägg till din första leverantör för att börja registrera inköpsfakturor."><Btn kind="primary" onClick={() => setQ('new', '1')}>Ny leverantör</Btn></Empty>}
        cols={[
          { key: 'n', label: 'Namn', cell: (s) => <span style={{ color: 'var(--pa-strong)' }}>{s.name}</span>, cls: 'is-nowrap', phone: 'title' },
          { key: 'w', label: 'Vad', cell: (s) => s.what, phone: 'sub' },
          { key: 'p', label: 'Betalsätt', cell: (s) => s.pay, cls: 'is-nowrap', phone: false },
          { key: 'e', label: 'E-post', cell: (s) => s.email, cls: 'is-cut', phone: false, roomy: true },
          { key: 'o', label: 'Org.nr', cell: (s) => s.org, cls: 'is-nowrap', phone: false },
          { key: 'b', label: b.year ? `Köpt ${b.year}` : 'Köpt', align: 'r', cell: (s) => num(bought[s.id] ?? 0), phone: 'amount' },
        ]}
      />
      <p className="pa-xs pa-muted" style={{ marginTop: 10 }}>{b.suppliers.length} leverantörer</p>
      <NewSupplier open={q.get('new') === '1'} onClose={() => setQ('new', null)} />
    </Page>
  )
}

/**
 * Utlägg från anställda att godkänna (#5091): what the staff reported from their own login, each with
 * its receipt. Godkänn opens the utlägg form with what the employee stated, locked to that person and
 * receipt; registering it books the utlägg as one typed here. Avslå asks first and keeps the report
 * with the decision and an optional note the employee sees. Shown only while something waits.
 */
function ExpenseReportsToDecide() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [receipt, setReceipt] = useState<ExpenseReport | null>(null)
  const [approving, setApproving] = useState<ExpenseReport | null>(null)
  const [rejecting, setRejecting] = useState<ExpenseReport | null>(null)
  const [note, setNote] = useState('')
  const [f, setF] = useState({ date: TODAY, text: '', amount: '', acc: '5800', vat: 6 })
  const waiting = b.base.expenseReports.filter((r) => !b.ov.expenseReports[r.id])
  if (waiting.length === 0) return null
  const who = (r: ExpenseReport) => b.employees.find((e) => e.id === r.emp)?.name ?? 'Anställd'
  const amount = Math.round(Number(f.amount.replace(',', '.')) || 0)
  const approve = (r: ExpenseReport) => {
    setF({ date: r.date, text: r.text ?? '', amount: String(r.stated ?? r.amount ?? ''), acc: r.acc, vat: r.vat })
    setApproving(r)
  }
  return (
    <div style={{ marginBottom: 24 }}>
      <Section
        title={`Utlägg från anställda att godkänna (${waiting.length})`}
        action={
          <Help label="Om utlägg att godkänna">
            <p>Utlägg som anställda har skickat in själva, med kvitto. När du godkänner registreras utlägget och bokförs som en skuld till den anställda, med kvittot som underlag. Ett avslaget utlägg sparas med beslutet.</p>
          </Help>
        }
      >
        <div className="pa-tablewrap" style={{ overflowX: 'auto' }}>
          <table className="pa-table">
            <thead>
              <tr>
                <th>Anställd</th>
                <th className="pa-hide-phone">Datum</th>
                <th style={{ width: '100%' }}>Beskrivning</th>
                <th className="pa-hide-phone"><span className="pa-sr">Visa kvitto</span></th>
                <th className="is-r">Belopp</th>
                <th><span className="pa-sr">Åtgärder</span></th>
              </tr>
            </thead>
            <tbody>
              {waiting.map((r) => (
                <tr key={r.id}>
                  <td className="is-strong is-nowrap">{who(r)}</td>
                  <td className="is-date pa-hide-phone">{r.date}</td>
                  <td>{r.text ?? <span className="pa-muted">Inget angivet</span>}</td>
                  <td className="pa-hide-phone">
                    <button type="button" className="pa-link pa-xs is-nowrap" onClick={() => setReceipt(r)}>Visa kvitto</button>
                  </td>
                  <td className="is-r is-nowrap">
                    {r.stated != null ? (
                      <Badge tone="warn">Den anställda anger {num(r.stated)}</Badge>
                    ) : r.amount != null ? (
                      <span className="pa-num">{num(r.amount)}</span>
                    ) : (
                      <span className="pa-xs pa-muted">anges vid godkännande</span>
                    )}
                  </td>
                  <td className="is-nowrap">
                    <span style={{ display: 'inline-flex', gap: 4 }}>
                      <Btn kind="ghost" onClick={() => { setNote(''); setRejecting(r) }}>Avslå</Btn>
                      <Btn onClick={() => approve(r)}>Godkänn</Btn>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Dialog open={!!receipt} onClose={() => setReceipt(null)} title={receipt?.receipt ?? 'Kvitto'} narrow foot={<Btn kind="ghost" onClick={() => setReceipt(null)}>Stäng</Btn>}>
        {receipt && (
          <div className="pa-receiptcard">
            <p className="pa-strong" style={{ fontSize: 15 }}>{receipt.merchant}</p>
            <p className="pa-muted pa-xs">{receipt.date}</p>
            <p style={{ marginTop: 10 }}>{receipt.text ?? 'Kvitto'}</p>
            <p className="pa-num pa-strong" style={{ marginTop: 10, fontSize: 18 }}>{num(receipt.stated ?? receipt.amount ?? 0)} kr</p>
            <p className="pa-xs pa-muted">varav moms {receipt.vat} %</p>
          </div>
        )}
      </Dialog>
      <Dialog
        open={!!approving}
        onClose={() => setApproving(null)}
        title="Registrera utlägg"
        drawer
        foot={
          <>
            <Btn kind="ghost" onClick={() => setApproving(null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!f.text.trim() || amount <= 0}
              onClick={() => {
                if (!approving) return
                const v = act.decideExpenseReport(approving.id, true, { date: f.date, text: f.text.trim(), amount, acc: f.acc, vat: f.vat })
                toast('Utlägget är registrerat', v ? `Bokfört som ${shortV(v)}.` : undefined)
                setApproving(null)
              }}
            >
              Registrera utlägg
            </Btn>
          </>
        }
      >
        {approving && (
          <div className="pa-form">
            <div className="pa-row2">
              <Field label="Datum">
                <input className="pa-input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
              </Field>
              <Field label="Person">
                <select className="pa-select" value={who(approving)} disabled>
                  <option>{who(approving)}</option>
                </select>
              </Field>
            </div>
            <Field label="Beskrivning">
              <input className="pa-input" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder="T.ex. Taxi till kundmöte" />
            </Field>
            <div className="pa-row2">
              <Field label="Belopp (inkl. moms)">
                <input className="pa-input is-num" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
              </Field>
              <Field label="Moms">
                <VatSelect value={f.vat} onChange={(v) => setF({ ...f, vat: v })} />
              </Field>
            </div>
            <Field label="Konto">
              <AccountSelect value={f.acc} onChange={(v) => setF({ ...f, acc: v })} />
            </Field>
            <p className="pa-xs pa-muted">Underlag: {approving.receipt}</p>
          </div>
        )}
      </Dialog>
      <Dialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Avslå utlägget?"
        narrow
        foot={
          <>
            <Btn kind="ghost" onClick={() => setRejecting(null)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                if (rejecting) {
                  act.decideExpenseReport(rejecting.id, false, undefined, note)
                  toast('Utlägget är avslaget', `${who(rejecting)} ser beslutet.`)
                }
                setRejecting(null)
              }}
            >
              Avslå
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <p>Inget bokförs. Utlägget sparas som avslaget och den anställda ser beslutet.</p>
          <Field label="Meddelande till den anställda (valfritt)">
            <textarea className="pa-textarea" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      </Dialog>
    </div>
  )
}

export function ExpensesPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const phone = useIsPhone()
  const [q, setQ] = useQuery()
  const [, navigate] = useLocation()
  const who = b.employees[0]?.name ?? b.user.name
  const [f, setF] = useState({ date: TODAY, text: '', who, amount: '', acc: '5800', vat: 6 })
  // The app's Utlägg page: tick the utlägg to pay (or a person's line above the list), then Betala ut
  // books the payout, and Betala via banken makes a bank payment of them (#5077).
  const [sel, setSel] = useState<Set<string>>(() => new Set())
  const [dialog, setDialog] = useState<'' | 'payout' | 'bank'>('')
  const earliest = bankDayOnOrAfter(addDays(TODAY, 1))
  const [pay, setPay] = useState({ date: TODAY, msg: '', day: earliest })
  /** Registered and in no bank payment: waits for its payout (the app's awaits_payout). */
  const awaits = (x: Expense) => x.state === 'open' && !x.bank
  const open = b.expenses.filter(awaits)
  const owed: Record<string, number> = {}
  for (const x of open) owed[x.who] = (owed[x.who] ?? 0) + x.amount
  const rows = [...b.expenses].sort((x, y) => (x.date < y.date ? 1 : -1))
  const picked = rows.filter((x) => sel.has(x.id) && awaits(x))
  const pickedTotal = picked.reduce((t, x) => t + x.amount, 0)
  // One payout is for one person and one liability account (every utlägg here is on 2890).
  const pickValid = picked.length > 0 && new Set(picked.map((x) => x.who)).size === 1
  // The bank pays to the account on the person's employee card.
  const viaBank = pickValid && picked.every((x) => b.employees.some((e) => e.name === x.who))
  const selectable = open.map((x) => x.id)
  const allOn = selectable.length > 0 && selectable.every((id) => sel.has(id))
  const someOn = selectable.some((id) => sel.has(id))
  const toggle = (id: string) =>
    setSel((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const tick = (x: Expense) =>
    awaits(x) ? <input type="checkbox" className="pa-check" checked={sel.has(x.id)} onChange={() => toggle(x.id)} onClick={(e) => e.stopPropagation()} aria-label="Välj utlägg för utbetalning" /> : null
  const status = (x: Expense) =>
    x.bank ? (
      <Link href="/payments" className="pa-qlink" onClick={(e) => e.stopPropagation()}>Betalas via banken {x.bank.date}</Link>
    ) : (
      <span className="pa-muted pa-xs">{x.state === 'paid' ? 'Utbetalt' : 'Registrerat'}</span>
    )
  const amount = Math.round(Number(f.amount.replace(',', '.')) || 0)
  const name = picked[0]?.who ?? ''
  const count = picked.length === 1 ? 'Ett utlägg' : `${picked.length} utlägg`
  const fromAccount = b.demo ? `${COMPANY.bank} ${COMPANY.account}` : b.ov.banks[0]?.bank ?? ''
  const close = () => setDialog('')
  return (
    <Page title="Utlägg" actions={<Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Nytt utlägg</Btn>}>
      <p className="pa-lead" style={{ marginBottom: 14 }}>Köp du eller en anställd betalat privat. Registrering bokför kostnaden mot ett skuldkonto; utbetalningen nollar skulden.</p>
      <ExpenseReportsToDecide />
      {Object.keys(owed).length > 0 && (
        <div className="pa-owed">
          {Object.entries(owed).map(([person, sum]) => (
            <button
              key={person}
              type="button"
              title="Klicka för att markera personens utlägg"
              onClick={() => setSel(new Set(open.filter((x) => x.who === person).map((x) => x.id)))}
            >
              <span className="pa-muted">Att betala till {person}:</span> <span className="pa-num" style={{ fontWeight: 500 }}>{kr(sum)}</span>
            </button>
          ))}
        </div>
      )}
      {picked.length > 0 && (
        <div className="pa-toolbar" style={{ marginBottom: 12 }}>
          <Btn size="tb" disabled={!pickValid} title={pickValid ? undefined : 'En utbetalning kan bara avse en person med samma skuldkonto'} onClick={() => setDialog('payout')}>
            Betala ut {picked.length} utlägg · {kr(pickedTotal)}
          </Btn>
          {viaBank && (
            <Btn size="tb" onClick={() => { setPay((p) => ({ ...p, msg: '', day: earliest })); setDialog('bank') }}>
              Betala via banken
            </Btn>
          )}
        </div>
      )}
      <Table
        rows={rows}
        rowKey={(x) => x.id}
        // A row opens its verifikat, as the app's Utlägg list does.
        onRow={(x) => {
          if (x.v) navigate(`/bookkeeping/${x.v}`)
        }}
        empty={<Empty icon="receiptRefund" title="Inga utlägg ännu" text="Registrera kvitton som du eller anställda betalat privat, och betala ut dem när det passar." />}
        cols={[
          {
            key: 'c',
            label: selectable.length > 0 ? (
              <input
                type="checkbox"
                className="pa-check"
                checked={allOn}
                ref={(el) => { if (el) el.indeterminate = someOn && !allOn }}
                onChange={() => setSel(allOn ? new Set() : new Set(selectable))}
                aria-label="Markera alla"
              />
            ) : '',
            cell: tick,
            shrink: true,
            phone: false,
          },
          { key: 'd', label: 'Datum', cell: (x) => x.date, cls: 'is-date', phone: 'sub' },
          {
            key: 't',
            label: 'Beskrivning',
            cell: (x) => (
              <span style={{ color: 'var(--pa-strong)' }}>
                {phone && tick(x) && <span style={{ marginRight: 8, verticalAlign: '-2px' }}>{tick(x)}</span>}
                {x.text}
              </span>
            ),
            cls: 'is-cut',
            phone: 'title',
          },
          { key: 'p', label: 'Person', cell: (x) => x.who, cls: 'is-nowrap', phone: 'sub' },
          { key: 's', label: 'Status', cell: status, cls: 'is-nowrap', phone: 'sub' },
          { key: 'b', label: 'Belopp', align: 'r', cell: (x) => num(x.amount), phone: 'amount' },
        ]}
      />
      <Dialog
        open={dialog === 'payout' && pickValid}
        onClose={close}
        title="Betala ut utlägg"
        foot={
          <>
            <Btn kind="ghost" onClick={close}>Avbryt</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                const v = act.payExpenses(picked.map((x) => x.id), pay.date)
                if (v) toast('Utbetalning bokförd', `Bokfört som ${shortV(v)}.`)
                setSel(new Set())
                close()
              }}
            >
              Bokför utbetalning
            </Btn>
          </>
        }
      >
        <p className="pa-muted" style={{ marginBottom: 14 }}>
          {count} till {name}, totalt {kr(pickedTotal)}. Ett verifikat bokförs: skuldkontot debiteras och likvidkontot krediteras. Gör själva banköverföringen med samma belopp.
        </p>
        <div className="pa-form">
          <Field label="Utbetalningsdatum">
            <input className="pa-input" type="date" value={pay.date} onChange={(e) => setPay({ ...pay, date: e.target.value || TODAY })} />
          </Field>
          <Field label="Likvidkonto">
            <select className="pa-select" defaultValue="1930">
              <option value="1930">1930 Företagskonto / affärskonto</option>
            </select>
          </Field>
        </div>
      </Dialog>
      <Dialog
        open={dialog === 'bank' && viaBank}
        onClose={close}
        title="Betala utlägg via banken"
        foot={
          <>
            <Btn kind="ghost" onClick={close}>Avbryt</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                const day = bankDayOnOrAfter(pay.day < earliest ? earliest : pay.day)
                const made = act.payExpensesViaBank(picked.map((x) => x.id), day, pay.msg.trim() || 'Utlägg')
                if (made) toast('Betalningen är skapad', day !== pay.day ? `Betaldagen flyttades till ${day}, nästa bankdag. Den ligger under Att godkänna på Betalningar.` : 'Den ligger under Att godkänna på Betalningar.')
                setSel(new Set())
                close()
              }}
            >
              Skapa betalning
            </Btn>
          </>
        }
      >
        <p className="pa-muted" style={{ marginBottom: 14 }}>En betalning av utläggen till kontot på personalkortet. När bankens dragning kommer och kan bokföras mot betalningen, bokförs utläggen som utbetalda.</p>
        {/* As the app's account picker with one account to pay from: a line, not a menu. */}
        <p className="pa-payfrom">
          <span className="pa-muted">Från</span>
          <span style={{ fontWeight: 500 }}>1930 Företagskonto</span>
          <span className="pa-muted pa-num">{fromAccount}</span>
        </p>
        <dl className="pa-paydl">
          <div><dt>Till</dt><dd>{name}</dd></div>
          <div><dt>Belopp</dt><dd className="pa-num">{picked.length} utlägg · {kr(pickedTotal)}</dd></div>
          <div>
            <dt><label htmlFor="xpay-msg">Meddelande</label></dt>
            <dd><input id="xpay-msg" className="pa-input" value={pay.msg} placeholder="Utlägg" maxLength={50} onChange={(e) => setPay({ ...pay, msg: e.target.value })} /></dd>
          </div>
          <div>
            <dt><label htmlFor="xpay-day">Betaldag</label></dt>
            <dd><input id="xpay-day" className="pa-input pa-num" type="date" min={earliest} value={pay.day} onChange={(e) => setPay({ ...pay, day: e.target.value || earliest })} /></dd>
          </div>
        </dl>
        <p className="pa-muted pa-xs" style={{ marginTop: 12 }}>Pengarna går till clearing- och kontonumret på personalkortet under Anställda.</p>
        <p className="pa-muted pa-xs" style={{ marginTop: 6 }}>
          Betalningen hamnar under Att godkänna. Där godkänns den och signeras med BankID som andra betalningar.{' '}
          <Link href="/payments" className="pa-link" style={{ whiteSpace: 'nowrap' }}>Till Betalningar</Link>
        </p>
      </Dialog>
      <Dialog
        open={q.get('new') === '1'}
        onClose={() => setQ('new', null)}
        title="Nytt utlägg"
        drawer
        foot={
          <>
            <Btn kind="ghost" onClick={() => setQ('new', null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!f.text.trim() || amount <= 0}
              onClick={() => {
                const v = act.addExpense({ date: f.date, text: f.text.trim(), who: f.who, amount, acc: f.acc, vat: f.vat })
                toast('Utlägget är registrerat', `Bokfört som ${shortV(v)}.`)
                setF({ ...f, text: '', amount: '' })
                setQ('new', null)
              }}
            >
              Registrera utlägg
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <div className="pa-row2">
            <Field label="Datum">
              <input className="pa-input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            </Field>
            <Field label="Person">
              <select className="pa-select" value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })}>
                {[...new Set([b.user.name, ...b.employees.map((e) => e.name)])].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Beskrivning">
            <input className="pa-input" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value, ...guessAccount(e.target.value) })} placeholder="T.ex. Taxi till kundmöte" />
          </Field>
          <div className="pa-row2">
            <Field label="Belopp (inkl. moms)">
              <input className="pa-input is-num" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
            </Field>
            <Field label="Moms">
              <VatSelect value={f.vat} onChange={(v) => setF({ ...f, vat: v })} />
            </Field>
          </div>
          <Field label="Konto">
            <AccountSelect value={f.acc} onChange={(v) => setF({ ...f, acc: v })} />
          </Field>
        </div>
      </Dialog>
    </Page>
  )
}

// Företaget: Översikt, Motparter, Aktiebok and Styrelse.
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'wouter'
import { Icon } from '../icons'
import { ACCOUNTS, BOARD, COMPANY, OPEN_YEAR, SHARE_EVENTS, SHAREHOLDERS, TODAY } from '../model'
import { useStore } from '../store'
import { Badge, Btn, Dialog, Empty, Field, KV, Note, Page, Search, Section, Seg, Table, useQuery, useToast, type Col, useKeptHere } from '../ui'
import { dateText, kr, num, pct } from '../format'
import { download } from './ledger'
import { cadenceWord } from '../vatperiods'

type Role = { id?: string; role: string; name: string; since: string; source: string; to?: string }
type ShareEvent = { date: string; text: string; shares: string }

const parse = <T,>(v: unknown, fallback: T): T => {
  try {
    return typeof v === 'string' ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

const BASE_ROLES: Role[] = [
  { id: 'b1', role: 'Styrelseordförande', name: 'Sara Lind', since: '2019-03-12', source: 'Från registret' },
  { id: 'b2', role: 'Verkställande direktör', name: 'Sara Lind', since: '2019-03-12', source: 'Från registret' },
  { id: 'b3', role: 'Styrelseledamot', name: 'Johan Ek', since: '2022-05-18', source: 'Från registret' },
  { id: 'b4', role: 'Styrelsesuppleant', name: 'Maria Holm', since: '2022-05-18', source: 'Från registret' },
]
/** Every role as it stands: the register's (the demo's), those put in here, with Ändra, Avsluta and Ta bort applied. */
function rolesOf(b: { demo: boolean; settings: Record<string, string | boolean> }): Role[] {
  const extra = parse<Role[]>(b.settings.roles, []).map((r, i) => ({ ...r, id: r.id ?? `x${i}` }))
  const patches = parse<Record<string, Partial<Role> & { gone?: boolean }>>(b.settings.rolePatch, {})
  return [...(b.demo ? BASE_ROLES : []), ...extra].map((r) => ({ ...r, ...patches[r.id ?? ''] })).filter((r) => !patches[r.id ?? '']?.gone)
}

/** "Ja, registrerat för båda", or which of F-skatt and arbetsgivare the company is registered for. */
const registered = (fskatt: boolean, employer: boolean) =>
  fskatt && employer ? 'Ja, registrerat för båda' : fskatt ? 'F-skatt, inte arbetsgivare' : employer ? 'Arbetsgivare, inte F-skatt' : 'Inte registrerat för någon'

export function CompanyOverviewPage() {
  const { books: b } = useStore()
  const roles = rolesOf(b)
  // The board's line, as the app's overview: its ledamöter (ordförande and ledamöter in office) and the firmateckning.
  const members = [...new Set(roles.filter((r) => (!r.to || r.to >= TODAY) && (r.role === 'Styrelseordförande' || r.role === 'Styrelseledamot')).map((r) => r.name))]
  const boardLine = members.length ? `${members.length === 1 ? '1 ledamot' : `${members.length} ledamöter`}: ${members.join(', ')}` : 'Ingen styrelse registrerad'
  const run = b.runs.find((r) => r.state === 'draft')
  const nextPay = b.sinvoices.filter((s) => !s.proposed && !s.paid).sort((x, y) => (x.due < y.due ? -1 : 1))[0]
  const rows: [string, React.ReactNode, string][] = b.demo
    ? [
        ['Ägare', `${SHAREHOLDERS.length} ägare, ${COMPANY.shares} aktier · alla aktier fördelade`, '/bolaget/aktiebok'],
        ['Styrelse', `${boardLine} · firmateckning: styrelsen, VD i den löpande förvaltningen`, '/bolaget/styrelse'],
        ['Nästa möte', `Årsstämma ${OPEN_YEAR + 1}, senast ${dateText(`${OPEN_YEAR + 1}-06-30`)}`, '/deadlines'],
        ['Kommande betalningar', [run && `Lön ${dateText(run.payday, true)}, ${kr(run.rows.reduce((s, x) => s + x.net, 0))}`, nextPay && `${b.supName(nextPay.sup)} ${dateText(nextPay.due, true)}`].filter(Boolean).join(' · '), '/reports/likviditetsprognos'],
        ['Avtal', '3 aktiva avtal: hyra, drift och support, anställning', '/arkiv'],
      ]
    : [
        ['Ägare', 'Inga ägare i aktieboken än', '/bolaget/aktiebok'],
        ['Styrelse', boardLine, '/bolaget/styrelse'],
        ['Kommande betalningar', 'Inga betalningar de närmaste 90 dagarna', '/reports/likviditetsprognos'],
      ]
  return (
    <Page
      title="Översikt"
      help="Översikten visar det viktigaste ur bolagets register: ägarna och aktieboken, styrelsen och firmateckningen, nästa möte, kommande betalningar och avtalen. Varje rad leder till sin sida, där registret förs."
    >
      <div className="pa-stack">
        <ul className="pa-list">
          {rows.map(([k, v, href]) => (
            <li key={k} className="pa-li is-link">
              <span className="pa-muted" style={{ width: 170, flex: 'none' }}>{k}</span>
              <Link href={href} className="pa-li-main pa-stretch pa-li-title" style={{ whiteSpace: 'normal' }}>
                {v}
              </Link>
              <Icon name="chevronRight" className="pa-li-go" />
            </li>
          ))}
        </ul>
        <Section title="Bolaget" action={<Link href="/settings/company" className="pa-xs pa-link">Ändra uppgifter</Link>}>
          <KV
            left
            rows={
              b.demo
                ? [
                    ['Företagsnamn', <span key="n">{b.name} <Badge tone="blue">Demoföretag</Badge></span>],
                    ['Organisationsnummer', b.org],
                    ['Bolagsform', COMPANY.form],
                    ['Säte', b.co.seat],
                    ['Registrerat', COMPANY.founded],
                    ['Aktiekapital', kr(COMPANY.capital)],
                    ['Räkenskapsår', 'Kalenderår'],
                    // As Inställningar › Moms och skatt and Löner say now.
                    ['Momsperiod', cadenceWord(b.settings)],
                    ['F-skatt och arbetsgivare', registered(b.settings['tax-f'] !== false, b.settings['sal-employer'] !== false)],
                    ['Verksamhet', COMPANY.sni],
                  ]
                : [
                    ['Företagsnamn', b.name],
                    ...(b.org ? [['Organisationsnummer', b.org] as [string, string]] : []),
                    ['Bolagsform', b.form === 'AB' ? 'Aktiebolag' : 'Enskild firma'],
                    ...(b.co.seat ? [['Säte', b.co.seat] as [string, string]] : []),
                    ['Räkenskapsår', 'Kalenderår'],
                  ]
            }
          />
        </Section>
        {b.demo && <Note tone="blue" icon="sparkles">Exempelbolaget AB är ett påhittat demoföretag. Namn, nummer och belopp är exempel.</Note>}
      </div>
    </Page>
  )
}

// ---------------------------------------------------------------- Motparter

type Party = {
  name: string; as: string; rows: number; inn: number; out: number; last: string
  first: string
  /** The register card it is, when it is one. */
  cust?: string
  sup?: string
  /** Its verifikat, newest last, and how often each account took its cost or income. */
  vids: string[]
  accs: Record<string, number>
}

export function PartiesPage() {
  const { books: b } = useStore()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  const span = q.get('tid') === 'alla' ? 'alla' : '12'
  const from = span === 'alla' ? '0000' : `${Number(TODAY.slice(0, 4)) - 1}${TODAY.slice(4)}`
  const parties = useMemo(() => {
    const m = new Map<string, Party>()
    const add = (name: string, as: string, amount: number, date: string, ref: { cust?: string; sup?: string; v?: string } = {}) => {
      if (date < from) return
      const p = m.get(name) ?? { name, as, rows: 0, inn: 0, out: 0, last: date, first: date, vids: [], accs: {}, cust: ref.cust, sup: ref.sup }
      p.rows++
      if (amount > 0) p.inn += amount
      else p.out -= amount
      if (date > p.last) p.last = date
      if (date < p.first) p.first = date
      const v = b.voucher(ref.v)
      if (v) {
        p.vids.push(v.id)
        // The result account it was booked on: income for a sale, the cost for a purchase.
        const line = v.lines.find((l) => (amount > 0 ? l.a[0] === '3' && l.c > 0 : Number(l.a[0]) >= 4 && Number(l.a[0]) <= 7 && l.d > 0))
        if (line) p.accs[line.a] = (p.accs[line.a] ?? 0) + 1
      }
      m.set(name, p)
    }
    for (const i of b.invoices) if (i.state !== 'draft') add(b.custName(i.cust), 'Kund', i.total, i.date, { cust: i.cust, v: i.v })
    for (const s of b.sinvoices) if (s.v) add(b.supName(s.sup), 'Leverantör', -s.total, s.date, { sup: s.sup, v: s.v })
    for (const r of b.bank) if (r.card) add(r.text.replace(/^Kortköp /, ''), 'Kortköp', r.amount, r.date, { v: r.v })
    return [...m.values()].sort((x, y) => (x.last < y.last ? 1 : -1))
  }, [b, from])
  const rows = parties.filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()))
  // ?party=<name> opens the dossier, as the app's ?party=<id>: a reload or a shared address opens it too.
  const openName = q.get('party')
  const open = openName ? (parties.find((p) => p.name === openName) ?? null) : null
  return (
    <Page
      title="Motparter"
      help="Den andra sidan av varje transaktion: leverantörer, kunder, myndigheter och betaltjänster i en lista. Namnen läses ur bankens text, ur underlagen och ur registret; en osäker läsning är markerad tills du säger annat. Under Nya står motparter som bokföringen känner igen men som inte finns i ditt register än: lägg upp dem som leverantör eller kund från raden, eller avfärda dem. Ingenting bokförs härifrån."
    >
      <p className="pa-lead" style={{ marginBottom: 14 }}>Du behöver inte göra något här för att kunna bokföra. Listan fylls i av sig själv från banken och bokföringen.</p>
      <div className="pa-toolbar">
        <Seg
          label="Tid"
          items={[
            { id: '12', label: 'Senaste 12 mån' },
            { id: 'alla', label: 'Hela historiken' },
          ]}
          value={span}
          onChange={(v) => setQ('tid', v === '12' ? null : v)}
        />
        <span className="pa-spacer" />
        <Search value={search} onChange={setSearch} placeholder="Sök motpart" />
      </div>
      <Table
        rows={rows}
        rowKey={(p) => p.name}
        onRow={(p) => setQ('party', p.name)}
        empty={<Empty icon="users" title="Inga motparter ännu" text="De läses in när banken är kopplad eller bokföringen har verifikat." />}
        cols={[
          { key: 'n', label: 'Motpart', cell: (p) => <span style={{ color: 'var(--pa-strong)' }}>{p.name}</span>, cls: 'is-cut', phone: 'title' },
          { key: 'a', label: 'Bokförs som', cell: (p) => p.as, phone: 'sub' },
          { key: 'r', label: 'Rader', align: 'r', cell: (p) => p.rows, phone: false },
          { key: 'i', label: 'In', align: 'r', cell: (p) => (p.inn ? num(p.inn) : ''), phone: false },
          { key: 'o', label: 'Ut', align: 'r', cell: (p) => (p.out ? num(p.out) : ''), phone: false },
          { key: 'x', label: 'Belopp', align: 'r', cell: (p) => num(p.inn - p.out), phone: 'amount', desk: false },
          { key: 's', label: 'Senast', cell: (p) => p.last, cls: 'is-date', phone: 'sub' },
        ] as Col<Party>[]}
      />
      <PartyDossier p={open} span={span} onClose={() => setQ('party', null)} />
    </Page>
  )
}

/**
 * The app's party dossier (PartyDossier): who the counterparty is to the company, what money went
 * each way, where its costs or income are booked, what is known about it and its verifikat.
 */
function PartyDossier({ p, span, onClose }: { p: Party | null; span: '12' | 'alla'; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  if (!p) return null
  // A card purchase put up as a supplier here is that supplier from then on.
  const sup = p.sup ? b.suppliers.find((x) => x.id === p.sup) : b.suppliers.find((x) => x.name === p.name)
  const cust = p.cust ? b.customers.find((x) => x.id === p.cust) : undefined
  const role = sup ? 'Leverantör' : cust ? 'Kund' : 'I registret'
  const period = span === '12' ? 'senaste 12 mån' : 'hela historiken'
  const [acc, accN] = Object.entries(p.accs).sort((x, y) => y[1] - x[1])[0] ?? ['', 0]
  const vouchers = p.vids.map((id) => b.voucher(id)).filter((v) => !!v).sort((x, y) => (x.date < y.date ? 1 : -1)).slice(0, 12)
  const amountOf = (v: (typeof vouchers)[number]) => v.lines.filter((l) => l.a === '1930' || l.a === '1510' || l.a === '2440').reduce((t, l) => t + l.d + l.c, 0) || v.lines.reduce((t, l) => t + l.d, 0)
  const giro = sup?.pay && /^(BG|PG)\s/.test(sup.pay) ? sup.pay : ''
  return (
    <Dialog open onClose={onClose} title={p.name} drawer>
      <div className="pa-dossier">
        <div className="pa-dossier-top">
          <div>
            <p className="pa-dossier-kicker">{role}</p>
            <p className="pa-muted">Sedd {p.rows} gånger · senast {p.last}</p>
          </div>
          {!sup && !cust && (
            <div>
              <Btn
                kind="primary"
                onClick={() => {
                  act.addSupplier({ name: p.name, org: '', pay: 'Bankgiro saknas', email: '', acc: acc || '5800', vat: 25, what: '' })
                  toast(`${p.name} är upplagd som leverantör`)
                }}
              >
                Lägg upp som leverantör
              </Btn>
            </div>
          )}
        </div>
        <section>
          <h3 className="pa-dossier-h">Pengar</h3>
          <table className="pa-vtable">
            <tbody>
              {(p.out > 0 || !p.inn) && <VRow label="Kostnad" value={kr(p.out)} note={period} />}
              {p.inn > 0 && <VRow label="Intäkt" value={kr(p.inn)} note={period} />}
              <VRow label="Första gången" value={p.first} note={period} />
              <VRow label="Senast" value={p.last} />
            </tbody>
          </table>
        </section>
        <section>
          <h3 className="pa-dossier-h">Bokföring</h3>
          <table className="pa-vtable">
            <tbody>
              <VRow label="Konto" value={acc ? `${acc} ${ACCOUNTS[acc] ?? ''}` : '–'} note={acc ? `Bokförd hit i ${accN} av ${p.rows} fall` : undefined} />
              <VRow label="Vid bokföring" value="Föreslås, bokförs aldrig utan dig" />
            </tbody>
          </table>
        </section>
        <section>
          <h3 className="pa-dossier-h">Vad Bokföring.ai vet</h3>
          <table className="pa-vtable">
            <tbody>
              <VRow label="Namn" value={p.name} />
              <VRow label="Org.nr" value={(sup?.org || cust?.org) ?? <span className="pa-muted">Saknas</span>} />
              <VRow label="Momsnr" value={<span className="pa-muted">Saknas</span>} />
              {giro && <VRow label={giro.startsWith('PG') ? 'Plusgiro' : 'Bankgiro'} value={giro.replace(/^(BG|PG)\s*/, '')} note={`${p.rows} underlag · känd`} />}
            </tbody>
          </table>
        </section>
        <section>
          <h3 className="pa-dossier-h">Underlag och verifikat</h3>
          {vouchers.length ? (
            <table className="pa-vtable">
              <tbody>
                {vouchers.map((v) => (
                  <tr key={v.id}>
                    <td className="is-date">{v.date}</td>
                    <td className="is-text">
                      <Link href={`/bookkeeping/${v.id}`} className="pa-dossier-v" onClick={onClose}>
                        <span className="pa-muted">V{v.no} · </span>
                        {v.text}
                      </Link>
                    </td>
                    <td className="is-amt">{num(amountOf(v))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="pa-muted">Inga verifikat hittade.</p>
          )}
        </section>
      </div>
    </Dialog>
  )
}

function VRow({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <tr>
      <th>{label}</th>
      <td>
        <div className="pa-num">{value}</div>
        {note && <div className="pa-vtable-note">{note}</div>}
      </td>
    </tr>
  )
}

// ---------------------------------------------------------------- Aktiebok

export function ShareRegisterPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const [f, setF] = useState({ date: TODAY, text: '' })
  const extra = parse<ShareEvent[]>(b.settings.shareEvents, [])
  const help = 'Aktieboken (5 kap. aktiebolagslagen) visar vem som äger varje aktie, med datum för varje ändring. Varje händelse förs in med nästa nummer och kan aldrig ändras, bara rättas med en ny anteckning. Skriv ut aktieboken per ett datum till bolagsstämman, ett utdrag per ägare eller ett aktiebrev.'
  if (!b.demo && extra.length === 0)
    return (
      <Page title="Aktiebok" help={help}>
        <Empty icon="bookOpen" title="Aktieboken är tom" text="Lägg in aktierna från bolagets bildande, eller dagens ägare om bolaget har haft sin aktiebok någon annanstans.">
          <Btn kind="primary" onClick={() => setQ('new', '1')}>Lägg in ägarna</Btn>
        </Empty>
        <EventDialog f={f} setF={setF} open={q.get('new') === '1'} onClose={() => setQ('new', null)} onSave={() => { act.setSetting('shareEvents', JSON.stringify([...extra, { date: f.date, text: f.text, shares: '' }])); toast('Händelsen är införd i aktieboken'); setQ('new', null) }} />
      </Page>
    )
  const holders = SHAREHOLDERS.map((s) => ({ ...s, n: s.to - s.from + 1 }))
  const history = [...SHARE_EVENTS, ...extra]
  return (
    <Page
      title="Aktiebok"
      help={help}
      actions={
        <>
          <Btn
            size="tb"
            icon="arrowDownTray"
            className="pa-hide-phone"
            onClick={() => {
              download('aktiebok.csv', '﻿' + ['Ägare;Aktier;Aktienummer;Andel', ...holders.map((h) => `${h.name};${h.n};${h.from}-${h.to};${Math.round((h.n / COMPANY.shares) * 100)} %`)].join('\r\n'), 'text/csv;charset=utf-8')
              toast('Aktieboken är nedladdad')
            }}
          >
            Exportera
          </Btn>
          <Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Ny händelse</Btn>
        </>
      }
    >
      <div className="pa-stack">
        <Section title="Ägare" action={<span className="pa-xs pa-muted">{COMPANY.shares} aktier, {COMPANY.shares} röster per {TODAY}</span>}>
          <div className="pa-tablewrap">
            <table className="pa-table">
              <thead>
                <tr>
                  <th>Ägare</th>
                  <th className="is-r">Aktier</th>
                  <th className="is-r pa-hide-phone">Kapital</th>
                  <th className="is-r pa-hide-phone">Röster</th>
                  <th className="pa-hide-phone">Aktienummer</th>
                  <th className="is-r">Andel</th>
                </tr>
              </thead>
              <tbody>
                {holders.map((h) => (
                  <tr key={h.name}>
                    <td className="is-strong">{h.name}{BOARD.some((x) => x.name === h.name) && <span className="pa-muted pa-xs" style={{ fontWeight: 400 }}> · styrelse</span>}</td>
                    <td className="is-r">{num(h.n)}</td>
                    <td className="is-r pa-hide-phone">{num(h.n * 25)}</td>
                    <td className="is-r pa-hide-phone">{num(h.n)}</td>
                    <td className="pa-hide-phone">{h.from}-{h.to}</td>
                    <td className="is-r">{pct((h.n / COMPANY.shares) * 100, 0)}</td>
                  </tr>
                ))}
                <tr className="is-sum">
                  <td>Summa</td>
                  <td className="is-r">{num(COMPANY.shares)}</td>
                  <td className="is-r pa-hide-phone">{num(COMPANY.capital)}</td>
                  <td className="is-r pa-hide-phone">{num(COMPANY.shares)}</td>
                  <td className="pa-hide-phone" />
                  <td className="is-r">100 %</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>
        <Section title="Aktieslag och förbehåll">
          <KV left rows={[['Aktieslag', 'Ett slag, 1 röst per aktie'], ['Kvotvärde', '25 kr'], ['Förbehåll', 'Hembud']]} />
        </Section>
        <Section title="Historik">
          <ul className="pa-list">
            {history.map((e, i) => (
              <li key={i} className="pa-li">
                <span className="pa-xs pa-muted pa-num" style={{ width: 24, flex: 'none' }}>{i + 1}</span>
                <span className="pa-xs pa-num" style={{ width: 84, flex: 'none' }}>{e.date}</span>
                <span className="pa-li-main pa-li-title" style={{ whiteSpace: 'normal' }}>{e.text}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
      <EventDialog
        f={f}
        setF={setF}
        open={q.get('new') === '1'}
        onClose={() => setQ('new', null)}
        onSave={() => {
          act.setSetting('shareEvents', JSON.stringify([...extra, { date: f.date, text: f.text.trim(), shares: '' }]))
          toast('Händelsen är införd i aktieboken')
          setF({ date: TODAY, text: '' })
          setQ('new', null)
        }}
      />
    </Page>
  )
}

function EventDialog({ open, onClose, onSave, f, setF }: { open: boolean; onClose: () => void; onSave: () => void; f: { date: string; text: string }; setF: (f: { date: string; text: string }) => void }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Ny händelse i aktieboken"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={!f.text.trim()} onClick={onSave}>För in</Btn>
        </>
      }
    >
      <div className="pa-form">
        <Field label="Datum">
          <input className="pa-input" type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Händelse" hint="T.ex. en överlåtelse, en nyemission eller en ändrad adress">
          <textarea className="pa-textarea" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} />
        </Field>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Styrelse

const ROLES = ['Styrelseledamot', 'Styrelseordförande', 'Styrelsesuppleant', 'Verkställande direktör', 'Särskild firmatecknare', 'Revisor']

export function BoardPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const [f, setF] = useState({ role: ROLES[0], name: '', since: TODAY })
  const extra = parse<Role[]>(b.settings.roles, []).map((r, i) => ({ ...r, id: r.id ?? `x${i}` }))
  const patches = parse<Record<string, Partial<Role> & { gone?: boolean }>>(b.settings.rolePatch, {})
  const setPatch = (id: string, p: Partial<Role> & { gone?: boolean }) => act.setSetting('rolePatch', JSON.stringify({ ...patches, [id]: { ...patches[id], ...p } }))
  const all = rolesOf(b)
  const ended = all.filter((r) => r.to && r.to < TODAY).length
  const [showEnded, setShowEnded] = useKeptHere('visa-tidigare', false)
  const roles = showEnded ? all : all.filter((r) => !r.to || r.to >= TODAY)
  const editing = all.find((r) => r.id === q.get('roll')) ?? null
  const ending = all.find((r) => r.id === q.get('avsluta')) ?? null
  return (
    <Page
      title="Styrelse"
      help="Vem som sitter i styrelsen, är verkställande direktör, tecknar firman eller är revisor, och sedan när (8 kap. aktiebolagslagen). En roll avslutas med ett datum och finns kvar i historiken. En roll som lagts in fel ändras eller tas bort. Här finns också bolagets verkliga huvudmän, föreslagna från aktieboken, med den dokumentation lagen kräver."
      actions={<Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Ny roll</Btn>}
    >
      <div className="pa-stack">
        <Section
          title="Roller"
          action={ended > 0 ? <Btn kind="ghost" onClick={() => setShowEnded(!showEnded)}>{showEnded ? 'Dölj tidigare' : 'Visa tidigare'}</Btn> : undefined}
        >
          <Table
            rows={roles}
            rowKey={(r) => r.id ?? `${r.role}-${r.name}`}
            rowClass={(r) => (r.to && r.to < TODAY ? 'is-ended' : undefined)}
            empty={<Empty icon="user" title="Inga roller ännu" text="Lägg in styrelseledamöter, verkställande direktör och revisor med det datum de tillträdde." />}
            cols={[
              { key: 'r', label: 'Roll', cell: (r) => r.role, phone: 'sub' },
              { key: 'n', label: 'Namn', cell: (r) => <span style={{ color: r.to && r.to < TODAY ? undefined : 'var(--pa-strong)' }}>{r.name}</span>, phone: 'title' },
              { key: 'f', label: 'Från', cell: (r) => r.since || 'Okänt', cls: 'is-date', phone: 'sub' },
              { key: 't', label: 'Till', cell: (r) => r.to ?? '', cls: 'is-date', phone: 'sub' },
              { key: 'k', label: 'Källa', cell: (r) => <span className="pa-muted">{r.source}</span>, phone: false },
              {
                key: 'a',
                label: '',
                cell: (r) => (
                  <span className="pa-rowacts is-shown">
                    <button type="button" className="pa-qlink" onClick={() => setQ('roll', r.id ?? null)}>Ändra</button>
                    {!r.to && <button type="button" className="pa-qlink" onClick={() => setQ('avsluta', r.id ?? null)}>Avsluta</button>}
                  </span>
                ),
                cls: 'is-nowrap',
                phone: 'sub',
              },
            ]}
          />
        </Section>
        <Section title="Firmateckning">
          <p>{b.demo ? 'Styrelsen tecknar firman. Verkställande direktören tecknar firman i den löpande förvaltningen.' : 'Ingen firmateckning är registrerad här.'}</p>
        </Section>
        {b.demo && (
          <Section title="Verkliga huvudmän">
            <KV left rows={[['Sara Lind', 'Äger 60 % av aktierna och rösterna']]} />
          </Section>
        )}
      </div>
      {editing && <EditRole r={editing} onClose={() => setQ('roll', null)} onSave={(p) => { setPatch(editing.id ?? '', p); toast('Rollen är ändrad'); setQ('roll', null) }} onRemove={() => { setPatch(editing.id ?? '', { gone: true }); toast('Rollen är borttagen'); setQ('roll', null) }} />}
      {ending && <EndRole r={ending} onClose={() => setQ('avsluta', null)} onEnd={(to) => { setPatch(ending.id ?? '', { to }); toast('Rollen är avslutad'); setQ('avsluta', null) }} />}
      <Dialog
        open={q.get('new') === '1'}
        onClose={() => setQ('new', null)}
        title="Ny roll"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setQ('new', null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!f.name.trim()}
              onClick={() => {
                act.setSetting('roles', JSON.stringify([...extra, { id: `x${Date.now().toString(36)}`, role: f.role, name: f.name.trim(), since: f.since, source: 'Inlagd' }]))
                toast(`${f.name.trim()} är inlagd som ${f.role.toLowerCase()}`)
                setF({ role: ROLES[0], name: '', since: TODAY })
                setQ('new', null)
              }}
            >
              Lägg till roll
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <Field label="Roll">
            <select className="pa-select" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field label="Namn">
            <input className="pa-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Från">
            <input className="pa-input" type="date" value={f.since} onChange={(e) => setF({ ...f, since: e.target.value })} />
          </Field>
        </div>
      </Dialog>
    </Page>
  )
}

/** Ändra roll: a role put in wrong is corrected, or removed (Ta bort); one that ended is avslutad instead. */
function EditRole({ r, onClose, onSave, onRemove }: { r: Role; onClose: () => void; onSave: (p: Partial<Role>) => void; onRemove: () => void }) {
  const [f, setF] = useKeptHere('ändra-roll', () => ({ role: r.role, name: r.name, since: r.since }))
  const [sure, setSure] = useState(false)
  if (sure)
    return (
      <Dialog
        open
        onClose={() => setSure(false)}
        title={`Ta bort rollen för ${r.name}?`}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setSure(false)}>Avbryt</Btn>
            <Btn kind="danger" onClick={onRemove}>Ta bort</Btn>
          </>
        }
      >
        <p>För en roll som lagts in av misstag. En roll som har upphört avslutas istället, så finns den kvar i historiken.</p>
      </Dialog>
    )
  return (
    <Dialog
      open
      onClose={onClose}
      title="Ändra roll"
      foot={
        <>
          <Btn kind="ghost" className="pa-recact pa-recact-del" onClick={() => setSure(true)}>Ta bort</Btn>
          <span className="pa-spacer" />
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={!f.name.trim() || !f.since} onClick={() => onSave({ role: f.role, name: f.name.trim(), since: f.since })}>Spara</Btn>
        </>
      }
    >
      <div className="pa-form">
        <Field label="Roll">
          <select className="pa-select" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {[...new Set([...ROLES, f.role])].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
        <Field label="Namn">
          <input className="pa-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Från">
          <input className="pa-input" type="date" value={f.since} onChange={(e) => setF({ ...f, since: e.target.value })} />
        </Field>
        <p className="pa-xs pa-muted">En ändring i styrelsen gäller först när anmälan har kommit in till Bolagsverket (8 kap. 13 § ABL). Anmälan görs på verksamt.se.</p>
      </div>
    </Dialog>
  )
}

/** Avsluta: the role ends on a last day and stays in the history. */
function EndRole({ r, onClose, onEnd }: { r: Role; onClose: () => void; onEnd: (to: string) => void }) {
  const [to, setTo] = useKeptHere('sista-dag', TODAY)
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Avsluta rollen för ${r.name}`}
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={!to || to < r.since} onClick={() => onEnd(to)}>Avsluta</Btn>
        </>
      }
    >
      <div className="pa-form">
        <p>Rollen som {r.role.toLowerCase()} avslutas med sista dagen nedan. Den finns kvar i historiken. En ändring i styrelsen anmäls till Bolagsverket.</p>
        <Field label="Sista dag i rollen">
          <input className="pa-input" type="date" value={to} min={r.since} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}

// Att göra: Hem (what needs you, the agent's proposals, its questions, what it did), Att bokföra,
// Att godkänna, Frågor and Gjort. Drawn as the app's "calm Hem": a date line, one headline made of
// counts, then Först, Behöver dig by verb, and the rest.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'wouter'
import { Icon, type IconName } from '../icons'
import { ACCOUNTS, TODAY, type Proposal } from '../model'
import { balanceAt, invNo, invStatus, invTitle, isUnsent, lockRefusal, lockedThrough, movement, nowAt, proposalDate, quoteBilled, quoteNo, quoteStatus, quoteSums, sinvStatus, skattekontoNow, useStore, type Books } from '../store'
import { cadenceOf, isBig, monthAfter, nextBankDay, periodsOf, vatBoxes, vatDeadlineId } from '../vatperiods'
import { AccountSelect, BankConnect, EditBooking, McpBox, VAT_RATES, accLabel, ClaudeConnect } from '../dialogs'
import { Badge, BulkBar, Btn, Dialog, Empty, Menu, Page, Portal, RowTick, Section, Seg, useBulkSelection, useShell, useToast, useQuery } from '../ui'
import { cap, cx, dateText, daysBetween, isoOf, kr, lastDayOf, MON, MONTHS, num, realToday, weekdayLine } from '../format'

// ---------------------------------------------------------------- what needs the person

type Group = 'attest' | 'pay' | 'book' | 'decide' | 'review' | 'upload' | 'watch'
const VERB: Record<Group, string> = { attest: 'Attestera', pay: 'Betala', book: 'Bokför', decide: 'Bestäm', review: 'Granska', upload: 'Ladda upp', watch: 'Bevaka' }
// The app's order of the groups (need-model.ts NEED_GROUPS, without the signing group the demo has no rows for).
const GROUPS: Group[] = ['attest', 'pay', 'book', 'decide', 'review', 'upload', 'watch']
export type NeedRow = {
  key: string
  group: Group
  icon: IconName
  label: string
  detail?: string
  href: string
  due?: string
  amount?: number
  count?: number
  /** A count beside the label, as the app's CountTile, for a row whose label does not say it. */
  tile?: number
  act?: { label: string; run: () => void }
}

const dueState = (due?: string) => {
  if (!due) return null
  const d = daysBetween(TODAY, due)
  return d < 0 ? 'overdue' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : 'later'
}

export function useNeedRows(): NeedRow[] {
  const { books: b, act } = useStore()
  const shell = useShell()
  const toast = useToast()
  return useMemo(() => {
    const rows: NeedRow[] = []
    for (const si of b.sinvoices.filter((x) => sinvStatus(x) === 'attest'))
      rows.push({
        key: `att-${si.id}`, group: 'attest', icon: 'documentCheck', label: b.supName(si.sup), detail: `faktura ${si.ref}`, href: `/supplier-invoices/${si.id}`, due: si.due, amount: si.total,
        act: { label: 'Attestera', run: () => { act.attest(si.id); toast(`Faktura ${si.ref} är attesterad`, 'Den ligger nu under Att betala.') } },
      })
    for (const r of b.runs.filter((x) => x.state === 'draft' && !x.approved))
      rows.push({
        key: `run-${r.id}`, group: 'attest', icon: 'banknotes', label: `Lönekörning ${r.month}`, detail: `${r.rows.length} anställda, utbetalning ${dateText(r.payday, true)}`, href: `/salary/${r.id}`, due: r.payday,
        amount: r.rows.reduce((s, x) => s + x.net, 0),
        act: { label: 'Godkänn', run: () => { act.approveRun(r.id); toast(`Lönekörning ${r.month} är godkänd`, `Lönerna betalas ut ${dateText(r.payday, true)}.`) } },
      })
    // An invoice with a payment through the bank under way is in Betalningar, not to pay here.
    const ordered = new Set(b.payOrders.filter((o) => o.status !== 'cancelled').map((o) => o.sinv))
    for (const si of b.sinvoices.filter((x) => ['topay', 'overdue'].includes(sinvStatus(x)) && !ordered.has(x.id)).sort((x, y) => (x.due < y.due ? -1 : 1)))
      rows.push({
        key: `pay-${si.id}`, group: 'pay', icon: 'creditCard', label: b.supName(si.sup), detail: `faktura ${si.ref}`, href: `/supplier-invoices/${si.id}`, due: si.due, amount: si.total,
        act: { label: 'Betala', run: () => { act.pay(si.id); toast(`Betalningen till ${b.supName(si.sup)} är skickad`, 'Den syns under Bankrader och är bokförd.') } },
      })
    for (const x of b.expenses.filter((e) => e.state === 'open' && !e.bank && !b.settings[`expense-paid-${e.id}`]))
      rows.push({
        key: `exp-${x.id}`, group: 'pay', icon: 'receiptRefund', label: `Utlägg till ${x.who}`, detail: x.text.toLowerCase(), href: '/expenses', amount: x.amount,
        act: { label: 'Betala ut', run: () => { act.payExpense(x.id); toast(`Utlägget till ${x.who} är utbetalt`) } },
      })
    // Bank payments made and not yet signed (Betala via banken, #5077), drafts and approved ones: one
    // row, as the app's "Signera N betalningar", opening Betalningar.
    const unsigned = [
      ...b.xpays.filter((p) => p.state === 'draft' || p.state === 'approved').map((p) => ({ date: p.date, amount: p.amount, draft: p.state === 'draft' })),
      ...b.payOrders.filter((o) => o.status === 'draft' || o.status === 'approved').map((o) => ({ date: o.date, amount: o.amount, draft: o.status === 'draft' })),
    ]
    if (unsigned.length > 0) {
      const first = unsigned.map((p) => p.date).sort()[0]
      const drafts = unsigned.filter((p) => p.draft).length
      rows.push({
        key: 'payments-to-sign', group: 'pay', icon: 'pencilSquare', label: unsigned.length === 1 ? 'Signera 1 betalning' : `Signera ${unsigned.length} betalningar`,
        detail: drafts > 0 ? `${drafts} att godkänna först · första betalningsdag ${first}` : `Första betalningsdag ${first}`, href: '/payments', due: first, amount: unsigned.reduce((sum, p) => sum + p.amount, 0),
      })
    }
    const propBanks = new Set(b.openProposals.flatMap((p) => ('bank' in p.apply ? [p.apply.bank] : [])))
    const qBanks = new Set(b.questions.filter((q) => !q.ans).flatMap((q) => q.options.flatMap((o) => (o.book ? ['bank' in o.book ? o.book.bank : o.book.match] : []))))
    const toBook = b.bank.filter((r) => !r.v && !r.ignored && !r.missing && !propBanks.has(r.id) && !qBanks.has(r.id))
    if (toBook.length > 0)
      rows.push({ key: 'book-bank', group: 'book', icon: 'arrowsRightLeft', label: toBook.length === 1 ? '1 bankrad att bokföra' : `${toBook.length} bankrader att bokföra`, href: '/att-bokfora', count: toBook.length, due: toBook[0].date > TODAY ? undefined : undefined })
    const missing = b.bank.filter((r) => r.missing && !r.v && !r.ignored && !b.uploads.some((u) => u.bank === r.id && u.state !== 'rejected'))
    if (missing.length > 0)
      rows.push({
        key: 'upload', group: 'upload', icon: 'documentMagnifyingGlass', label: missing.length === 1 ? 'Ett kortköp saknar kvitto' : `${missing.length} kortköp saknar kvitto`,
        detail: missing.map((r) => r.text.replace(/^Kortköp /, '')).join(', '), href: '/inkorg', count: missing.length,
        act: { label: 'Ladda upp', run: () => shell.pickFiles('inkorg') },
      })
    for (const inv of b.invoices.filter((i) => invStatus(i) === 'overdue'))
      rows.push({
        key: `od-${inv.id}`, group: 'watch', icon: 'bellAlert', label: `Faktura ${invNo(inv)}, ${b.custName(inv.cust)}`, detail: b.ov.reminders[inv.id] ? 'påminnelse skickad i dag' : 'inte betald', href: `/invoices/${inv.id}`, due: inv.due, amount: inv.total,
        act: b.ov.reminders[inv.id] ? undefined : { label: 'Påminn', run: () => { act.remind(inv.id); toast(`Påminnelse skickad till ${b.custName(inv.cust)}`) } },
      })
    for (const d of b.deadlines.filter((x) => !x.doneAt && x.date >= TODAY && daysBetween(TODAY, x.date) <= 14))
      rows.push({ key: `dl-${d.id}`, group: 'watch', icon: 'calendarDays', label: d.title, href: d.href, due: d.date, act: { label: 'Markera klar', run: () => { act.deadlineDone(d.id, d.title); toast(`${d.title}: klar`) } } })
    // The agent's questions are one row that opens the list, as the app's "Frågor om företaget".
    const openQs = b.questions.filter((q) => !q.ans).length
    if (openQs > 0) rows.push({ key: 'questions', group: 'decide', icon: 'questionMarkCircle', label: 'Frågor om företaget', href: '/questions', count: openQs, tile: openQs })
    return rows.sort((x, y) => GROUPS.indexOf(x.group) - GROUPS.indexOf(y.group))
  }, [b, act, shell, toast])
}

const thingsOf = (rows: NeedRow[]) => rows.reduce((s, r) => s + (r.count ?? 1), 0)

/** Hem's count for the sidebar: the things the page lists (the questions' row among them) and its proposals. */
export function useNeedCount(): number {
  const rows = useNeedRows()
  const { books } = useStore()
  return thingsOf(rows) + books.openProposals.length
}

function WhenCell({ due }: { due?: string }) {
  const s = dueState(due)
  if (!s) return null
  if (s === 'later') return <span className="pa-xs pa-muted">{due}</span>
  return <Badge tone="warn">{s === 'overdue' ? `Förfallen ${-daysBetween(TODAY, due as string)} dgr` : s === 'today' ? 'I dag' : 'I morgon'}</Badge>
}

function NeedLine({ r }: { r: NeedRow }) {
  return (
    <li className="pa-li is-link">
      <span className="pa-li-icon">
        <Icon name={r.icon} />
      </span>
      <p className="pa-li-main" style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          <Link href={r.href} className="pa-stretch pa-strong" style={{ fontWeight: 400 }}>
            {r.label}
          </Link>
          {r.detail && <span className="pa-muted"> · {r.detail}</span>}
        </span>
        {r.tile !== undefined && <span className="pa-tile">{r.tile}</span>}
      </p>
      {r.act && (
        <span className="pa-li-acts">
          <Btn onClick={r.act.run}>{r.act.label}</Btn>
        </span>
      )}
      <span className="pa-li-when">
        <WhenCell due={r.due} />
      </span>
      <span className="pa-li-amt">{r.amount !== undefined ? num(r.amount) : ''}</span>
      <Icon name="chevronRight" className="pa-li-go" />
    </li>
  )
}

function NeedList({ rows, grouped }: { rows: NeedRow[]; grouped: boolean }) {
  const [open, setOpen] = useState<Set<string>>(new Set())
  const groups = grouped ? GROUPS.filter((g) => rows.some((r) => r.group === g)) : []
  const head = (
    <div className="pa-listhead">
      <span style={{ flex: 1 }}>Vad</span>
      <span style={{ width: 96 }}>När</span>
      <span style={{ width: 96, textAlign: 'right' }}>Belopp</span>
      <span style={{ width: 14 }} />
    </div>
  )
  if (!grouped)
    return (
      <div>
        <ul className="pa-list" style={{ marginTop: 8 }}>
          {rows.map((r) => (
            <NeedLine key={r.key} r={r} />
          ))}
        </ul>
      </div>
    )
  return (
    <div style={{ marginTop: 8 }}>
      {head}
      {groups.map((g) => {
        const gr = rows.filter((r) => r.group === g)
        // As the app's shownRows: ten rows before "Visa alla N", and never one lone row hidden.
        const shown = open.has(g) || gr.length <= 11 ? gr : gr.slice(0, 10)
        return (
          <section key={g} id={g}>
            <h3 className="pa-grouphead">
              {VERB[g]}
              {gr.length > 1 && <span>{thingsOf(gr)}</span>}
            </h3>
            <ul className="pa-list" style={{ borderTop: 0 }}>
              {shown.map((r) => (
                <NeedLine key={r.key} r={r} />
              ))}
            </ul>
            {gr.length > shown.length && (
              <button type="button" className="pa-more" style={{ width: 'calc(100% + 16px)', margin: '0 -8px', borderBottom: '0.5px solid var(--pa-line)' }} onClick={() => setOpen((s) => new Set(s).add(g))}>
                Visa alla {gr.length}
              </button>
            )}
          </section>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- the agent's proposals

const shortV = (id?: string) => (id ? id.replace(/^V\d{4}-/, 'V') : '')

export function ProposalCard({ p, compact = false, tick }: { p: Proposal; compact?: boolean; tick?: { on: boolean; can: boolean; toggle: (extend: boolean) => void } }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [edit, setEdit] = useState(false)
  const [pick, setPick] = useState(false)
  // A proposal that books on a locked day waits, as the app's: the lock or the proposal has to move.
  const day = proposalDate(b, p)
  const locked = day ? lockRefusal(b, day) : null
  const approve = (e?: { acc?: string; vat?: number; inv?: string }) => {
    if (locked) return toast('Perioden är låst', locked, { bad: true })
    const v = act.approve(p.id, e)
    toast(v && v !== 'ok' ? `Godkänt och bokfört som ${shortV(v)}` : 'Godkänt', p.apply.k === 'rule' ? 'Regeln ligger under Bokföringsregler.' : 'Förslaget ligger nu under Gjort.')
  }
  const a = p.apply
  const accVat = a.k === 'bank' ? { acc: a.acc, vat: a.vat } : a.k === 'sinv' ? { acc: b.sinvoices.find((s) => s.id === a.sinv)?.acc ?? '6540', vat: 25 } : a.k === 'rule' ? { acc: a.rule.acc, vat: a.rule.vat } : { acc: '1790', vat: 25 }
  const openInvoices = b.invoices.filter((i) => i.state === 'sent')
  return (
    <div className={cx('pa-prop', tick && 'has-tick', tick?.on && 'is-picked')}>
      {/* The tick's place is kept on a proposal that cannot be ticked, as the app's list. */}
      {tick && <span className="pa-prop-tick">{tick.can && <RowTick on={tick.on} label="Välj förslaget" onToggle={tick.toggle} />}</span>}
      <Icon name={p.apply.k === 'rule' ? 'adjustmentsHorizontal' : p.apply.k === 'match' ? 'link' : 'lightBulb'} />
      <div style={{ minWidth: 0 }}>
        <p className="pa-prop-title">
          <span className="pa-muted">{p.kind}: </span>
          {p.title}
        </p>
        <p className="pa-prop-why">{p.why}</p>
        {locked && (
          // The app's locked note: what is locked, and the two ways on.
          <div className="pa-prop-lock" role="note">
            <Icon name="lockClosed" />
            <div>
              <p className="pa-strong">Bokföringen är låst t.o.m. {lockedThrough(b)}.</p>
              <p>Förslaget bokför på {day} och kan inte godkännas så länge det datumet är låst. Flytta låsdatumet under Inställningar, Bokföring, eller avvisa förslaget och låt agenten föreslå det med ett datum i en öppen period.</p>
            </div>
          </div>
        )}
        {!compact && p.lines && (
          <div className="pa-prop-lines">
            {p.lines.map((l, i) => (
              <span key={i} className="pa-badge is-outline" title={ACCOUNTS[l.a]}>
                {l.a} {(ACCOUNTS[l.a] ?? '').split(/[,(]/)[0].trim()} {l.d ? num(l.d) : `-${num(l.c)}`}
              </span>
            ))}
          </div>
        )}
      </div>
      <p className="pa-prop-amt">{p.amount !== undefined ? kr(p.amount) : ''}</p>
      <div className="pa-prop-acts">
        <Btn kind="primary" disabled={!!locked} title={locked ? 'Perioden är låst' : undefined} onClick={() => approve()}>Godkänn</Btn>
        <Btn onClick={() => (a.k === 'match' ? setPick(true) : setEdit(true))}>Ändra</Btn>
        <Menu
          label="Fler val"
          className="pa-btn is-ghost is-icon"
          trigger={<Icon name="ellipsisHorizontal" />}
          items={[
            { label: 'Inte nu', sub: 'Frågar igen om 30 dagar', onSelect: () => { act.reject(p.id, 'later'); toast('Förslaget är bortlagt för nu') } },
            { label: 'Avvisa', sub: 'Agenten föreslår inte detta igen', danger: true, onSelect: () => { act.reject(p.id, 'no'); toast('Förslaget är avvisat') } },
          ]}
        />
        <span className="pa-xs pa-muted" style={{ alignSelf: 'center', marginLeft: 4 }}>
          #{p.no} · {p.by} · {dateText(p.at.slice(0, 10), true)}
        </span>
      </div>
      <EditBooking open={edit} onClose={() => setEdit(false)} title={`Ändra: ${p.kind.toLowerCase()}`} acc={accVat.acc} vat={accVat.vat} onSave={(acc, vat) => approve({ acc, vat })} saveLabel="Godkänn med ändringen" />
      <Dialog open={pick} onClose={() => setPick(false)} title="Vilken faktura gäller inbetalningen?">
        <div className="pa-list">
          {openInvoices.map((i) => (
            <button
              key={i.id}
              type="button"
              className="pa-li is-link"
              style={{ width: 'calc(100% + 16px)', textAlign: 'left' }}
              onClick={() => {
                setPick(false)
                approve({ inv: i.id })
              }}
            >
              <span className="pa-li-main">
                <span className="pa-li-title">
                  {invTitle(i)}, {b.custName(i.cust)}
                </span>
                <span className="pa-li-sub" style={{ display: 'block' }}>Förfaller {i.due}</span>
              </span>
              <span className="pa-li-amt">{num(i.total)}</span>
            </button>
          ))}
        </div>
      </Dialog>
    </div>
  )
}

// ---------------------------------------------------------------- questions

export function QuestionCard({ qid }: { qid: string }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const q = b.questions.find((x) => x.id === qid)
  const [own, setOwn] = useState<string | null>(null)
  if (!q) return null
  if (q.ans)
    return (
      <div className="pa-prop" style={{ gridTemplateColumns: '18px minmax(0,1fr)' }}>
        <Icon name="checkCircle" />
        <div>
          <p className="pa-prop-title">{q.text}</p>
          <p className="pa-prop-why">
            Du svarade: <span className="pa-strong" style={{ fontWeight: 500 }}>{q.ans.a}</span>. {q.ans.result}
          </p>
        </div>
      </div>
    )
  const answer = (i: number, text?: string) => {
    const res = act.answer(q.id, i, text)
    toast('Svaret är sparat', res)
  }
  return (
    <div className="pa-prop" style={{ gridTemplateColumns: '18px minmax(0,1fr)' }}>
      <Icon name="questionMarkCircle" />
      <div style={{ minWidth: 0 }}>
        <p className="pa-prop-title">{q.text}</p>
        <div style={{ marginTop: 6, display: 'grid', gap: 2 }}>
          {q.evidence.map((e, i) => (
            <p key={i} className="pa-xs" style={{ display: 'flex', gap: 8 }}>
              <span className="pa-muted" style={{ flex: 'none' }}>{e.date}</span>
              <span style={{ flex: 1, minWidth: 0 }}>{e.label}</span>
              {e.amount !== undefined && <span className="pa-num">{num(e.amount)}</span>}
            </p>
          ))}
        </div>
        <p className="pa-prop-why" style={{ marginTop: 6 }}>{q.why}</p>
        {own === null ? (
          <div className="pa-prop-acts" style={{ gridColumn: 'auto' }}>
            {q.options.map((o, i) => (
              <Btn key={o.label} onClick={() => answer(i)}>
                {o.label}
              </Btn>
            ))}
            <Btn kind="ghost" onClick={() => setOwn('')}>Egna ord</Btn>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8, marginTop: 8, maxWidth: 520 }}>
            <textarea className="pa-textarea" value={own} onChange={(e) => setOwn(e.target.value)} placeholder="Svara med egna ord" aria-label="Svara med egna ord" />
            <div style={{ display: 'flex', gap: 8 }}>
              <Btn kind="primary" disabled={!own.trim()} onClick={() => answer(-1, own.trim())}>Spara</Btn>
              <Btn kind="ghost" onClick={() => setOwn(null)}>Avbryt</Btn>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- key numbers

type KnownGroup = 'vat' | 'supplier_invoices' | 'salary' | 'tax'
type KnownRow = { group: KnownGroup; date: string | null; period: string | null; count: number; amount: number }
const KNOWN_ORDER: KnownGroup[] = ['vat', 'supplier_invoices', 'salary', 'tax']

/**
 * Hem's facts line, as the app's lib/forecast/known-left.ts: what is left in the bank after the
 * payments the company already knows it must make, through the end of next month. Counted: open booked
 * supplier invoices (overdue ones too), an approved pay run's net pay on its payday, and the taxes:
 * Skatteverket's coming debits, F-skatt on its förfallodag and the moms of every period that has ended
 * (a filed one is left to Skatteverket's debits). Each tax is met first by the skattekonto's saldo, in
 * due order; only the rest leaves the bank. A running period's moms, an AGI not yet filed, a draft pay
 * run and customers' payments are not counted.
 */
export function leftAfterKnown(b: Books) {
  const y0 = Number(TODAY.slice(0, 4))
  const m0 = Number(TODAY.slice(5, 7))
  const nm = monthAfter(y0, m0, 1)
  const through = isoOf(nm.y, nm.m, lastDayOf(nm.y, nm.m))
  const inWin = (d: string) => d >= TODAY && d <= through
  const bank = b.bank.length ? b.bank[b.bank.length - 1].balance : 0
  const rows = new Map<string, KnownRow>()
  const add = (group: KnownGroup, date: string | null, amount: number, period: string | null = null) => {
    const counted = group === 'supplier_invoices'
    const key = counted ? group : `${group}:${date}:${period ?? ''}`
    const row = rows.get(key) ?? { group, date: counted ? null : date, period, count: 0, amount: 0 }
    row.amount += amount
    row.count += 1
    rows.set(key, row)
  }
  for (const s of b.sinvoices) if (!s.proposed && !s.paid && s.due <= through) add('supplier_invoices', null, s.total)
  for (const r of b.runs) if (r.state === 'draft' && r.approved && inWin(r.payday)) add('salary', r.payday, r.rows.reduce((s, x) => s + x.net, 0))

  // The taxes, each met first by the skattekonto's saldo.
  type Charge = { date: string; amount: number; known: boolean; group: 'tax' | 'vat'; period?: string }
  const charges: Charge[] = []
  const sk = skattekontoNow(b)
  const debits = -sk.upcoming.reduce((s, x) => s + Math.min(0, x.amount), 0)
  if (debits > 0 && inWin(sk.next)) charges.push({ date: sk.next, amount: debits, known: true, group: 'tax' })
  const debited = (re: RegExp) => sk.upcoming.some((x) => re.test(x.text))
  const fs = Number(String(b.settings['tax-prelim'] ?? (b.demo ? '2600' : '')).replace(/\s/g, '')) || 0
  const fsFromSet = String(b.settings['tax-prelim-from'] ?? '')
  const fsFrom = /^\d{4}-\d{2}-\d{2}$/.test(fsFromSet) ? fsFromSet.slice(0, 7) : ''
  const big = isBig(b.settings)
  for (let k = 0; k <= 2; k++) {
    const p = monthAfter(y0, m0, k)
    // F-skatt on the 12th (17th in January and August), unless Skatteverket's debits that day hold it.
    const due = nextBankDay(isoOf(p.y, p.m, p.m === 1 || p.m === 8 ? 17 : 12))
    if (fs > 0 && inWin(due) && due.slice(0, 7) >= fsFrom && !(due === sk.next && debited(/preliminärskatt/))) charges.push({ date: due, amount: fs, known: true, group: 'tax' })
    // The AGI of the month before: on Skatteverket's debits once filed; else the month's pay run, as
    // derived, which meets the saldo but is no known payment.
    const pm = monthAfter(p.y, p.m, -1)
    const agiDay = nextBankDay(isoOf(p.y, p.m, big ? 26 : p.m === 1 || p.m === 8 ? 17 : 12))
    const agiDone = b.deadlines.find((d) => d.id === `agi-${pm.y}-${pm.m}`)?.doneAt
    const run = b.runs.find((r) => r.id === `run-${pm.y}-${String(pm.m).padStart(2, '0')}`)
    if (inWin(agiDay) && !agiDone && !debited(new RegExp(`Avdragen skatt ${MON[pm.m - 1]} ${pm.y}`)) && run)
      charges.push({ date: agiDay, amount: run.rows.reduce((s, x) => s + x.tax, 0) + run.fees, known: false, group: 'tax' })
  }
  const cadence = cadenceOf(b.settings)
  if (cadence)
    for (const p of periodsOf(cadence, b.years, b.settings, b.form)) {
      if (!inWin(p.due) || b.ov.vat[p.key] || b.deadlines.find((d) => d.id === vatDeadlineId(p))?.doneAt) continue
      const due = vatBoxes(b, p).b49
      if (due > 0) charges.push({ date: p.due, amount: due, known: p.to < TODAY, group: 'vat', period: p.cadence === 'monthly' ? `${p.y}-${String(p.n).padStart(2, '0')}` : p.cadence === 'quarterly' ? `${p.y}-Q${p.n}` : String(p.y) })
    }
  let saldo = Math.max(0, sk.saldo)
  for (const c of charges.map((c, i) => ({ c, i })).sort((x, z) => (x.c.date === z.c.date ? x.i - z.i : x.c.date < z.c.date ? -1 : 1)).map((x) => x.c)) {
    const covered = Math.min(saldo, c.amount)
    saldo -= covered
    if (c.amount - covered > 0 && c.known) add(c.group, c.date, c.amount - covered, c.period ?? null)
  }
  const payments = [...rows.values()].sort((x, z) => KNOWN_ORDER.indexOf(x.group) - KNOWN_ORDER.indexOf(z.group) || (x.date ?? '').localeCompare(z.date ?? ''))
  return { through, bank, payments, left: bank - payments.reduce((s, p) => s + p.amount, 0) }
}

const knownLabel = (r: KnownRow) =>
  r.group === 'vat' ? `Moms ${r.period ?? ''}`.trim() : r.group === 'supplier_invoices' ? `Leverantörsfakturor (${r.count})` : r.group === 'salary' ? 'Lön' : 'Skatt och avgifter'


// ---------------------------------------------------------------- Hem

export function HemPage() {
  const [loc] = useLocation()
  const [q] = useQuery()
  if (loc === '/' && q.get('vy') === 'gjort') return <GjortPage />
  return <Hem />
}

function LeftLine() {
  const { books: b } = useStore()
  const l = leftAfterKnown(b)
  const cell = { padding: '5px 0', verticalAlign: 'top' } as const
  return (
    <Menu
      label={`Kvar efter kända betalningar: ${kr(l.left)}`}
      className="pa-bar-meta"
      trigger={
        <span>
          {l.left < 0 && <Icon name="exclamationTriangle" className="pa-i pa-attn" />}
          Kvar efter kända betalningar: <b className="pa-num">{kr(l.left)}</b>
        </span>
      }
      width={360}
      render={(close) => (
        <div style={{ padding: '10px 12px 8px', fontSize: 13 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              <tr>
                <td style={cell}>På banken</td>
                <td style={cell} />
                <td className="pa-num" style={{ ...cell, textAlign: 'right' }}>{num(l.bank)}</td>
              </tr>
              {l.payments.map((r) => (
                <tr key={`${r.group}:${r.date ?? ''}:${r.period ?? ''}`}>
                  <td style={cell}>{knownLabel(r)}</td>
                  <td className="pa-muted pa-num" style={{ ...cell, whiteSpace: 'nowrap', paddingRight: 12 }}>{r.date ?? ''}</td>
                  <td className="pa-num" style={{ ...cell, textAlign: 'right', whiteSpace: 'nowrap' }}>{num(-r.amount)}</td>
                </tr>
              ))}
              <tr className="pa-strong">
                <td colSpan={2} style={{ ...cell, borderTop: '0.5px solid var(--pa-line-strong)', paddingTop: 7 }}>Kvar</td>
                <td className="pa-num" style={{ ...cell, borderTop: '0.5px solid var(--pa-line-strong)', paddingTop: 7, textAlign: 'right', whiteSpace: 'nowrap' }}>{kr(l.left)}</td>
              </tr>
            </tbody>
          </table>
          <p className="pa-xs pa-muted" style={{ marginTop: 10 }}>Till och med {l.through}. Moms räknas för avslutade perioder, obetalda kundfakturor inte.</p>
          <Link href="/reports/likviditetsprognos" onClick={close} className="pa-xs pa-link" style={{ display: 'inline-block', marginTop: 6 }}>
            Visa likviditetsprognos
          </Link>
        </div>
      )}
    />
  )
}

function Hem() {
  const { books: b } = useStore()
  const rows = useNeedRows()
  const first = rows.filter((r) => ['overdue', 'today', 'tomorrow'].includes(dueState(r.due) ?? ''))
  const firstKeys = new Set(first.map((r) => r.key))
  const rest = rows.filter((r) => !firstKeys.has(r.key))
  const props = b.openProposals
  const total = thingsOf(rows) + props.length
  const urgent = thingsOf(first)
  const next = b.deadlines.find((d) => !d.doneAt && d.date >= TODAY)
  const headline =
    !b.demo && total === 0 && !b.bankConnected
      ? 'Bokföringen är inte igång än.'
      : total === 0
        ? 'Allt är klart. Inget behöver dig i dag.'
        : urgent > 0
          ? `${urgent === 1 ? '1 sak brådskar.' : `${urgent} saker brådskar.`}${total - urgent > 0 ? ` ${total - urgent} till väntar.` : ''}`
          : total === 1
            ? '1 sak väntar.'
            : `${total} saker väntar.`
  const startHref = first[0]?.href ?? rest[0]?.href ?? (props.length ? '/pending' : null)
  return (
    <Page
      title="Hem"
      help="Hem visar hur det står till: vad som brådskar, vad som väntar på dig och vad som är förberett åt dig. Behöver dig är hela listan, Att godkänna är förslagen som väntar på dig och Gjort är det som är avgjort."
      meta={b.demo ? <LeftLine /> : undefined}
      actions={startHref ? <Btn kind="primary" size="tb" href={startHref} className="pa-hide-phone">Börja med {total === 1 ? '1 sak' : `${total} saker`}</Btn> : undefined}
    >
      <div className="pa-stack">
        <section>
          <p className="pa-date">{weekdayLine(b.demo ? TODAY : realToday())}</p>
          <h2 className="pa-h" style={{ marginTop: 6 }}>{headline}</h2>
          {next && (
            <p style={{ marginTop: 6 }} className="pa-muted">
              <Link href="/deadlines" className="pa-nextdl pa-tap">
                <span>Nästa frist</span>
                <span>
                  {dateText(next.date, true)}, {next.title}
                </span>
              </Link>
            </p>
          )}
        </section>

        {/* No key figures here, as the app's Hem since its KPI widgets left the page: the bar's
            "Kvar efter kända betalningar" and Rapporter › Nyckeltal hold them. */}
        {!b.demo && <FirstSteps />}

        {first.length > 0 && (
          <section>
            <h2 className="pa-h3">Först</h2>
            <NeedList rows={first} grouped={false} />
          </section>
        )}

        {rest.length > 0 && (
          <section>
            <h2 className="pa-h3">Behöver dig</h2>
            <NeedList rows={rest} grouped />
          </section>
        )}

        {/* As the app's Hem: the proposals are one line and one way in, the queue, which opens on the first. */}
        {props.length > 0 && (
          <section>
            <h2 className="pa-h3">Att godkänna</h2>
            <div className="pa-rutin">
              <p>{props.length} förslag väntar på dig.</p>
              <Btn href="/pending">Granska förslagen</Btn>
            </div>
          </section>
        )}

        <Resume />

        <nav className="pa-hemfoot" aria-label="Mer i Att göra">
          <Link href="/?vy=gjort">
            Gjort
            <Icon name="chevronRight" />
          </Link>
        </nav>
      </div>
    </Page>
  )
}

// ---------------------------------------------------------------- Fortsätt

/** How long ago, in the app's words (rel_today, rel_yesterday, rel_days). */
const ago = (day: string) => {
  const d = daysBetween(day, TODAY)
  return d <= 0 ? 'i dag' : d === 1 ? 'i går' : `för ${d} dagar sedan`
}

/**
 * "Fortsätt", as the app's ResumePane (lib/worklist/resume.ts): work someone started and left, to jump
 * back into. Invoice drafts, invoices made and not sent ("Skicka faktura", late once their date has
 * passed), offerter made and not sent ("Skicka offert") and accepted ones not yet invoiced or ordered
 * ("Skapa faktura från offert") and voucher drafts ("Slutför verifikatutkast", their text after). Late
 * first, then the latest touched; three at most. The app also lists pay runs; the demo's pay run is under
 * Att göra. Nothing when there is nothing.
 */
function Resume() {
  const { books: b } = useStore()
  type Item = { key: string; href: string; title: string; meta: string; late: boolean; at: string; icon: IconName }
  const items: Item[] = []
  for (const d of b.drafts) items.push({ key: d.id, href: `/bookkeeping/${d.id}`, title: 'Slutför verifikatutkast', meta: d.text, late: false, at: d.at, icon: 'bookOpen' })
  for (const i of b.invoices) {
    if (i.state === 'draft' && i.total > 0) items.push({ key: i.id, href: `/invoices/${i.id}`, title: `Utkast: faktura till ${b.custName(i.cust)}`, meta: kr(i.total), late: false, at: i.date, icon: 'documentText' })
    else if (isUnsent(i)) items.push({ key: i.id, href: `/invoices/${i.id}`, title: `Skicka faktura ${invNo(i)}`, meta: `${b.custName(i.cust)} · ${kr(i.total)}`, late: i.date < TODAY, at: i.date, icon: 'documentText' })
  }
  for (const q of b.quotes) {
    const st = quoteStatus(q)
    const at = q.created?.slice(0, 10) ?? q.date
    const meta = `${b.custName(q.cust)} · ${kr(quoteSums(q).total)}`
    if (st === 'unsent') items.push({ key: q.id, href: `/invoices/${q.id}`, title: `Skicka offert ${quoteNo(q.no)}`, meta, late: false, at, icon: 'documentText' })
    else if (st === 'accepted' && quoteBilled(b, q) < quoteSums(q).net && !b.orders.some((o) => o.quote === q.id))
      items.push({ key: q.id, href: `/invoices/${q.id}`, title: `Skapa faktura från offert ${quoteNo(q.no)}`, meta, late: false, at, icon: 'documentText' })
  }
  const shown = items.sort((x, y) => (x.late !== y.late ? (x.late ? -1 : 1) : y.at.localeCompare(x.at))).slice(0, 3)
  if (shown.length === 0) return null
  return (
    <section aria-label="Fortsätt">
      <h2 className="pa-h3">Fortsätt</h2>
      <ul className="pa-list" style={{ marginTop: 8 }}>
        {shown.map((it) => (
          <li key={it.key}>
            <Link href={it.href} className="pa-resume">
              <Icon name={it.icon} />
              <span className="pa-resume-text">
                {it.title}
                {it.meta && <span className="pa-muted"> · {it.meta}</span>}
              </span>
              <span className="pa-resume-end">
                {it.late && <Badge tone="warn">Försenad</Badge>}
                <span className="pa-xs pa-muted" title={`ändrad ${ago(it.at.slice(0, 10))}`}>{ago(it.at.slice(0, 10))}</span>
                <Icon name="chevronRight" className="pa-resume-chev" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

// ---------------------------------------------------------------- a new company's first steps

function FirstSteps() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [bankOpen, setBankOpen] = useState(false)
  const [sieState, setSieState] = useState<'idle' | 'reading'>('idle')
  const [email, setEmail] = useState('')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const s = b.steps
  const steps: { key: string; title: string; text: string; done?: string; doneText: string; action: ReactNode; body?: ReactNode }[] = [
    {
      key: 'bank',
      title: 'Koppla banken',
      text: 'Bankraderna kommer in av sig själva, och agenten föreslår hur de ska bokföras.',
      done: s.bank,
      doneText: `${b.ov.banks[0]?.bank ?? 'Banken'} är kopplad. ${b.ov.banks[0]?.rows ?? 0} bankrader väntar under Att bokföra.`,
      action: <Btn kind="primary" onClick={() => setBankOpen(true)}>Koppla banken</Btn>,
    },
    {
      key: 'sie',
      title: 'Hämta bokföringen från förra systemet',
      text: 'Ladda upp en SIE-fil från Fortnox, Spiris, Bokio eller revisorn. Räkenskapsår, kontoplan och verifikat följer med.',
      done: s.sie,
      doneText: 'SIE-filen är inläst. Ingående balanser och tidigare verifikat finns i Bokföring.',
      action: (
        <label className={cx('pa-btn is-outline', sieState === 'reading' && 'is-ghost')} style={{ cursor: 'pointer' }}>
          {sieState === 'reading' ? (
            <>
              <span className="pa-dot pa-breathe" style={{ color: 'var(--pa-blue)' }} /> Läser SIE-filen
            </>
          ) : (
            <>
              <Icon name="arrowUpTray" /> Välj SIE-fil
            </>
          )}
          <input
            type="file"
            accept=".se,.si,.sie,.txt"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              setSieState('reading')
              setTimeout(() => {
                act.importFile('SIE', f.name)
                setSieState('idle')
                toast(`${f.name} är inläst`, 'Räkenskapsår, kontoplan och verifikat följde med.')
              }, 1600)
            }}
          />
        </label>
      ),
    },
    {
      key: 'konsult',
      title: 'Bjud in redovisningskonsulten',
      text: 'Konsulten får egen inloggning och ser samma bokföring som du.',
      done: s.konsult,
      doneText: `Inbjudan är skickad till ${b.ov.invites.find((i) => i.konsult)?.email ?? 'konsulten'}.`,
      action: <Btn onClick={() => setInviteOpen(true)}>Bjud in</Btn>,
    },
    {
      key: 'ai',
      title: 'Koppla din AI',
      text: 'Claude, ChatGPT eller en annan agent kopplas med en adress (MCP). Då kan den läsa och bokföra med det du godkänner.',
      done: s.ai,
      doneText: 'Din AI är kopplad. Det den gör syns under Agenter.',
      action: <Btn onClick={() => setAiOpen(true)}>Koppla</Btn>,
    },
  ]
  const left = steps.filter((x) => !x.done).length
  return (
    <section>
      <div className="pa-sechead">
        <h2 className="pa-h3">Kom igång</h2>
        <span className="pa-xs pa-muted">{left === 0 ? 'Allt klart' : `${4 - left} av 4 klara`}</span>
      </div>
      <div className="pa-steps" style={{ marginTop: 8 }}>
        {steps.map((x, i) => (
          <div key={x.key} className="pa-step" data-done={x.done ? '1' : '0'}>
            <span className="pa-step-n">{x.done ? <Icon name="check" /> : i + 1}</span>
            <div style={{ minWidth: 0 }}>
              <p className="pa-step-title">{x.title}</p>
              <p className="pa-step-text">{x.done ? x.doneText : x.text}</p>
            </div>
            <div className="pa-step-act">{x.done ? <Badge tone="ok">Klart</Badge> : x.action}</div>
          </div>
        ))}
      </div>
      <BankConnect open={bankOpen} onClose={() => setBankOpen(false)} />
      <Dialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Bjud in redovisningskonsulten"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setInviteOpen(false)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!/^\S+@\S+\.\S+$/.test(email)}
              onClick={() => {
                act.invite(email, 'Medlem', true)
                setInviteOpen(false)
                toast(`Inbjudan skickad till ${email}`)
              }}
            >
              Skicka inbjudan
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <label className="pa-field">
            <span className="pa-label">Konsultens e-post</span>
            <input className="pa-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="namn@byran.se" autoFocus />
            <span className="pa-hint">Konsulten får rollen Redovisningskonsult och kan bokföra, stämma av och göra bokslut.</span>
          </label>
        </div>
      </Dialog>
      <Dialog
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        title="Koppla din AI"
        foot={
          <>
            <ClaudeConnect className="pa-btn is-outline" onDone={() => setAiOpen(false)}>
              Anslut Claude
            </ClaudeConnect>
            <Btn
              kind="primary"
              onClick={() => {
                act.step('ai')
                setAiOpen(false)
                toast('Din AI är kopplad')
              }}
            >
              Klar, jag har kopplat
            </Btn>
          </>
        }
      >
        <div style={{ display: 'grid', gap: 12 }}>
          <p>Lägg till adressen som en ny koppling (connector) i Claude, ChatGPT eller en annan MCP-klient. Du godkänner behörigheterna när du loggar in.</p>
          <McpBox />
        </div>
      </Dialog>
    </section>
  )
}

// ---------------------------------------------------------------- Gjort

function dayHead(day: string) {
  const d = daysBetween(day, TODAY)
  const long = weekdayLine(day).toLowerCase()
  return d === 0 ? `I dag, ${long}` : d === 1 ? `I går, ${long}` : cap(long)
}

function DoneList({ items, grouped = false }: { items: Books['done']; grouped?: boolean }) {
  const { books: b } = useStore()
  const days: { day: string; items: Books['done'] }[] = []
  for (const it of items) {
    const day = it.at.slice(0, 10)
    const last = days[days.length - 1]
    if (last && last.day === day) last.items.push(it)
    else days.push({ day, items: [it] })
  }
  const row = (it: Books['done'][number]) => {
    const v = b.voucher(it.v)
    return (
      <li key={it.id} className="pa-li">
        <span className="pa-xs pa-muted pa-num" style={{ width: 44, flex: 'none' }}>{it.at.slice(11, 16)}</span>
        <span className="pa-li-main">
          <span className="pa-li-title" style={{ display: 'block' }}>{it.title}</span>
          <span className="pa-li-sub" style={{ display: 'block' }}>
            {it.by}
            {v && (
              <>
                {' · '}
                <Link href={`/bookkeeping/${v.id}`} className="pa-link">
                  V{v.no}
                </Link>
              </>
            )}
          </span>
        </span>
        {it.status === 'ok' ? <span className="pa-xs pa-muted">{it.by === 'Claude' || it.by === 'ChatGPT' ? 'Gjort av agenten' : 'Godkänd'}</span> : <Badge>Avvisad</Badge>}
      </li>
    )
  }
  if (!grouped) return <ul className="pa-list">{items.map(row)}</ul>
  return (
    <div>
      {days.map((d) => (
        <section key={d.day}>
          <h3 className="pa-grouphead">
            {dayHead(d.day)}
            <span>{d.items.length}</span>
          </h3>
          <ul className="pa-list" style={{ borderTop: 0 }}>
            {d.items.map(row)}
          </ul>
        </section>
      ))}
    </div>
  )
}

export function GjortPage() {
  const { books: b } = useStore()
  return (
    <Page title="Gjort" parent={{ label: 'Hem', href: '/' }}>
      <div className="pa-stack-sm">
        <div className="pa-sechead">
          <h2 className="pa-h">{b.done.length === 0 ? 'Inget är gjort än.' : `${b.done.length} saker är gjorda de senaste veckorna.`}</h2>
          <Link href="/pending" className="pa-xs pa-link">
            Öppna Att godkänna
          </Link>
        </div>
        {b.done.length === 0 ? (
          <Empty icon="clipboardDocumentCheck" title="Inget är avgjort än." text="Förslag du godkänner eller avvisar, och det agenten bokför, hamnar här." />
        ) : (
          <DoneList items={b.done} grouped />
        )}
      </div>
    </Page>
  )
}

// ---------------------------------------------------------------- Att godkänna

/** What approving does to each kind of proposal, one line per kind, as the app's bulk summary says it. */
const APPROVE_LINES: Record<Proposal['apply']['k'], (n: number) => string> = {
  sinv: (n) => (n === 1 ? 'En leverantörsfaktura bokförs.' : `${n} leverantörsfakturor bokförs.`),
  bank: (n) => (n === 1 ? 'En transaktion kategoriseras och bokförs.' : `${n} transaktioner kategoriseras och bokförs.`),
  match: (n) => (n === 1 ? 'En transaktion matchas mot en faktura.' : `${n} transaktioner matchas mot fakturor.`),
  accrual: (n) => (n === 1 ? 'En kostnad periodiseras.' : `${n} kostnader periodiseras.`),
  rule: (n) => (n === 1 ? 'En regel sparas.' : `${n} regler sparas.`),
}

/**
 * Godkänn alla, as the app's top bar has it since 11 Dec: the first press arms the button and opens what
 * the approval does beside it; the second press on the same button, or Enter, approves. Esc or a press
 * outside cancels. The button keeps the width of its longer label, so it does not move under the pointer.
 */
function ApproveAll({ props, onApprove }: { props: Proposal[]; onApprove: () => void }) {
  const [armed, setArmed] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const n = props.length
  const idle = `Godkänn ${n} förslag`
  const sure = `Ja, godkänn ${n}`
  const approve = useRef(onApprove)
  useEffect(() => {
    approve.current = onApprove
  })
  const counts = new Map<Proposal['apply']['k'], number>()
  for (const p of props) counts.set(p.apply.k, (counts.get(p.apply.k) ?? 0) + 1)
  useLayoutEffect(() => {
    if (!armed) return setPos(null)
    const place = () => {
      if (!btn.current || !panel.current) return
      const r = btn.current.getBoundingClientRect()
      const w = panel.current.offsetWidth
      setPos({ top: r.bottom + 8, left: Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)) })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [armed])
  useEffect(() => {
    if (!armed) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return setArmed(false)
      if (e.key !== 'Enter' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      // A focused control answers its own Enter (the armed button's is its second press).
      if ((e.target as HTMLElement | null)?.closest?.('button, a, input, textarea, select, summary, [role="button"]')) return
      e.preventDefault()
      setArmed(false)
      approve.current()
    }
    const down = (e: MouseEvent) => {
      const t = e.target as Node
      if (!btn.current?.contains(t) && !panel.current?.contains(t)) setArmed(false)
    }
    window.addEventListener('keydown', key)
    document.addEventListener('mousedown', down)
    return () => {
      window.removeEventListener('keydown', key)
      document.removeEventListener('mousedown', down)
    }
  }, [armed])
  return (
    <>
      <button
        ref={btn}
        type="button"
        className="pa-btn is-primary is-tb"
        aria-expanded={armed}
        aria-keyshortcuts={armed ? 'Enter' : undefined}
        onClick={() => {
          if (!armed) return setArmed(true)
          setArmed(false)
          onApprove()
        }}
      >
        <span className="pa-reserve">
          <span>{armed ? sure : idle}</span>
          <span aria-hidden="true">{armed ? idle : sure}</span>
        </span>
      </button>
      {armed && (
        <Portal>
          <div
            ref={panel}
            className="pa-pop pa-anchored"
            role="dialog"
            aria-modal="false"
            aria-labelledby="pa-approve-all"
            style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? undefined : 'hidden' }}
          >
            <p id="pa-approve-all" className="pa-anch-title">
              Godkänn {n} förslag?
            </p>
            <ul className="pa-anch-list">
              {[...counts].map(([k, c]) => (
                <li key={k}>{APPROVE_LINES[k](c)}</li>
              ))}
            </ul>
            <div className="pa-anch-foot">
              <p>Förslagen körs i ordning. De som inte går igenom står kvar i listan med orsaken.</p>
              <p className="pa-anch-keys" aria-hidden="true">
                <span>
                  <kbd className="pa-kbd">⏎</kbd> godkänn
                </span>
                <span>
                  <kbd className="pa-kbd">Esc</kbd> avbryt
                </span>
              </p>
            </div>
          </div>
        </Portal>
      )}
    </>
  )
}

export function PendingPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const view = q.get('vy') === 'historik' ? 'historik' : 'vantar'
  const open = b.openProposals
  const decided = b.proposals.filter((p) => p.st)
  const bands = useMemo(() => {
    const out: { key: string; label: string; items: Proposal[] }[] = []
    for (const p of open) {
      const key = `${p.by}-${p.at.slice(0, 10)}`
      const band = out.find((x) => x.key === key)
      if (band) band.items.push(p)
      else out.push({ key, label: `${p.by} · ${dateText(p.at.slice(0, 10), true)}`, items: [p] })
    }
    return out
  }, [open])
  // Godkänn alla counts what can be approved: a proposal on a locked day waits.
  const ready = open.filter((p) => {
    const d = proposalDate(b, p)
    return !d || !lockRefusal(b, d)
  })
  // Row ticks and the bulk bar, as the app's Att godkänna: a proposal that can be approved now can
  // be ticked (one on a locked day keeps its tick's place empty), to approve or reject many at once.
  const readyIds = new Set(ready.map((p) => p.id))
  const sel = useBulkSelection('forslag', view === 'vantar' ? bands.flatMap((x) => x.items).filter((p) => readyIds.has(p.id)).map((p) => p.id) : [])
  const ticked = ready.filter((p) => sel.ids.has(p.id))
  const [bulk, setBulk] = useState<null | 'approve' | 'reject'>(null)
  const [note, setNote] = useState<string | null>(null)
  const approveTicked = () => {
    const ids = ticked.map((p) => p.id)
    for (const id of ids) act.approve(id)
    setBulk(null)
    sel.deselect(ids)
    toast('Godkänt', `${ids.length === 1 ? '1 godkänd' : `${ids.length} godkända`}. De ligger nu under Gjort.`)
  }
  const rejectTicked = (why: string) => {
    const ids = ticked.map((p) => p.id)
    for (const id of ids) act.reject(id, 'no')
    setBulk(null)
    setNote(null)
    sel.deselect(ids)
    toast('Avvisade', `${ids.length} avvisade${why ? ` (${why.toLowerCase()})` : ''}`)
  }
  // Markera typ, as the app's: when two kinds or more have two proposals or more each.
  const kinds = [...new Set(ready.map((p) => p.kind))].map((k) => ({ k, n: ready.filter((p) => p.kind === k).length }))
  const typePick = kinds.filter((x) => x.n >= 2).length >= 2
  useEffect(() => {
    if (bulk !== 'approve') return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return setBulk(null)
      if (e.key !== 'Enter' || e.repeat || (e.target as HTMLElement | null)?.closest?.('button, a, input, textarea, select')) return
      e.preventDefault()
      approveTicked()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <Page
      title="Att godkänna"
      actions={
        view === 'vantar' && ready.length > 0 ? (
          <ApproveAll
            props={ready}
            onApprove={() => {
              // Proposals on a locked day stay, as the app's approve-all leaves them.
              const n = ready.length
              for (const p of ready) act.approve(p.id)
              const left = open.length - n
              toast('Godkänt', `${n === 1 ? '1 godkänd' : `${n} godkända`}. De ligger nu under Gjort.${left ? ` ${left === 1 ? '1 väntar' : `${left} väntar`} på en låst period.` : ''}`)
            }}
          />
        ) : undefined
      }
    >
      <div className="pa-stack-sm">
        <h2 className="pa-h">{open.length === 0 ? 'Allt klart.' : `${open.length} förslag väntar på dig.`}</h2>
        <div className="pa-toolbar">
          <Seg
            label="Visa"
            items={[
              { id: 'vantar', label: 'Väntar', count: open.length },
              { id: 'historik', label: 'Historik' },
            ]}
            value={view}
            onChange={(v) => setQ('vy', v === 'vantar' ? null : v)}
          />
        </div>
        {view === 'vantar' ? (
          open.length === 0 ? (
            <Empty title="Allt klart." text="Inget väntar på din granskning. Förslag som behöver ditt godkännande visas här." />
          ) : (
            bands.map((band) => (
              <section key={band.key}>
                <h3 className="pa-grouphead" style={{ margin: 0, padding: '8px 0 6px' }}>
                  {band.label} · {band.items.length === 1 ? '1 förslag' : `${band.items.length} förslag`}
                </h3>
                {band.items.map((p) => (
                  <ProposalCard key={p.id} p={p} tick={{ on: sel.ids.has(p.id), can: readyIds.has(p.id), toggle: (x) => sel.toggle(p.id, x) }} />
                ))}
              </section>
            ))
          )
        ) : decided.length === 0 ? (
          <Empty title="Ingen historik ännu" text="Förslag du har godkänt eller avvisat visas här." />
        ) : (
          <ul className="pa-list">
            {decided.map((p) => (
              <li key={p.id} className="pa-li">
                <span style={{ width: 80, flex: 'none' }}>{p.st?.s === 'ok' ? <span className="pa-xs pa-muted">Godkänd</span> : <Badge>{p.st?.s === 'later' ? 'Inte nu' : 'Avvisad'}</Badge>}</span>
                <span className="pa-li-main">
                  <span className="pa-li-title" style={{ display: 'block' }}>{p.title}</span>
                  <span className="pa-li-sub" style={{ display: 'block' }}>
                    #{p.no} · {p.st?.at.slice(11, 16)} · {p.kind}
                    {p.st?.v && (
                      <>
                        {' · '}
                        <Link href={`/bookkeeping/${p.st.v}`} className="pa-link">
                          {shortV(p.st.v)}
                        </Link>
                      </>
                    )}
                  </span>
                </span>
                <span className="pa-li-amt">{p.amount !== undefined ? num(p.amount) : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <BulkBar
        sel={sel}
        label={(n) => (n === 1 ? 'markerad' : 'markerade')}
        selectAll={`Markera alla (${ready.length})`}
        clear="Avmarkera"
        panel={
          bulk === 'approve' ? (
            <div className="pa-bpanel" role="dialog" aria-label={`Godkänn ${ticked.length} förslag?`}>
              <p className="pa-bpanel-title">Godkänn {ticked.length} förslag?</p>
              <p className="pa-muted">Förslagen körs i ordning. De som inte går igenom står kvar i listan med orsaken.</p>
              <p className="pa-bpanel-keys">
                <kbd className="pa-kbd">Enter</kbd> godkänn <kbd className="pa-kbd">Esc</kbd> avbryt
              </p>
            </div>
          ) : bulk === 'reject' ? (
            <div className="pa-bpanel" role="dialog" aria-label={`Avvisa ${ticked.length} förslag?`}>
              <p className="pa-bpanel-title">Avvisa {ticked.length} förslag?</p>
              <p className="pa-muted">Varför?</p>
              <div className="pa-bchips">
                {['Fel kategori / konto', 'Fel belopp', 'Dubblett', 'Fel period', 'Annat'].map((w) => (
                  <button key={w} type="button" className="pa-bchip" onClick={() => rejectTicked(w)}>
                    {w}
                  </button>
                ))}
              </div>
              {note === null ? (
                <button type="button" className="pa-qlink" onClick={() => setNote('')}>Skriv en notering</button>
              ) : (
                <div className="pa-bpanel-note">
                  <input className="pa-input" autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notering till agenten" />
                  <Btn onClick={() => rejectTicked(note.trim() || 'Annat')}>Avvisa</Btn>
                </div>
              )}
            </div>
          ) : undefined
        }
      >
        <Btn kind="primary" onClick={() => (bulk === 'approve' ? approveTicked() : setBulk('approve'))}>
          {bulk === 'approve' ? `Ja, godkänn ${ticked.length}` : `Godkänn ${ticked.length}`}
        </Btn>
        <Btn onClick={() => setBulk(bulk === 'reject' ? null : 'reject')}>Avvisa {ticked.length}</Btn>
        {typePick && (
          <Menu
            label="Markera typ"
            className="pa-qlink"
            trigger={<>Markera typ</>}
            items={kinds.filter((x) => x.n > 0).map((x) => ({ label: `${x.k} (${x.n})`, onSelect: () => sel.selectOnly(ready.filter((p) => p.kind === x.k).map((p) => p.id)) }))}
          />
        )}
      </BulkBar>
    </Page>
  )
}

// ---------------------------------------------------------------- Frågor

export function QuestionsPage() {
  const { books: b } = useStore()
  const open = b.questions.filter((q) => !q.ans)
  const answered = b.questions.filter((q) => q.ans)
  return (
    <Page title="Frågor" help="Det här är frågor som bara du kan svara på, och varje svar sparas som fakta om företaget.">
      <div className="pa-stack">
        <section>
          <h2 className="pa-h">{open.length === 0 ? 'Inga frågor väntar på svar.' : open.length === 1 ? 'Agenten har en fråga.' : `Agenten har ${open.length} frågor.`}</h2>
          <p className="pa-lead" style={{ marginTop: 4 }}>Svaren sparas på bolaget, så agenten frågar inte samma sak igen.</p>
        </section>
        {open.length > 0 ? (
          <div style={{ borderTop: '0.5px solid var(--pa-line)' }}>
            {open.map((q) => (
              <QuestionCard key={q.id} qid={q.id} />
            ))}
          </div>
        ) : (
          b.questions.length === 0 && <Empty icon="questionMarkCircle" title="Inga frågor just nu." text="När agenten är osäker på något frågar den här, i stället för att gissa." />
        )}
        {answered.length > 0 && (
          <Section title="Besvarade">
            <div style={{ borderTop: '0.5px solid var(--pa-line)' }}>
              {answered.map((q) => (
                <QuestionCard key={q.id} qid={q.id} />
              ))}
            </div>
          </Section>
        )}
      </div>
    </Page>
  )
}

// ---------------------------------------------------------------- Att bokföra

type ToBook = { id: string; date: string; what: string; underlag: ReactNode; amount: number; action: ReactNode; filter: 'missing' | 'found' | 'match' | 'other' }

export function AttBokforaPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const shell = useShell()
  const [, navigate] = useLocation()
  const [q, setQ] = useQuery()
  const [booking, setBooking] = useState<string | null>(null)
  // Bokföring › Bokföring med ett klick (on by default): off, every proposal opens its review first.
  const direct = b.settings['bk-direct'] !== false
  const f = (q.get('f') ?? 'alla') as 'alla' | 'missing' | 'found' | 'match'
  // A row on a locked day is not booked, as the app's lock (Inställningar › Bokföring › Periodlåsning).
  const refused = (date: string) => {
    const why = lockRefusal(b, date)
    if (why) toast('Perioden är låst', why, { bad: true })
    return !!why
  }
  const items: ToBook[] = []
  for (const r of b.bank.filter((x) => !x.v && !x.ignored)) {
    const prop = b.openProposals.find((p) => 'bank' in p.apply && p.apply.bank === r.id)
    const question = b.questions.find((qq) => !qq.ans && qq.options.some((o) => o.book && ('bank' in o.book ? o.book.bank === r.id : o.book.match === r.id)))
    const upload = b.uploads.find((u) => u.bank === r.id && u.state === 'proposal')
    const guess = { ...guessFor(r.text, r.amount) }
    let action: ReactNode
    let filter: ToBook['filter'] = 'other'
    if (prop) {
      filter = prop.apply.k === 'match' ? 'match' : 'found'
      action = !direct ? (
        <Btn kind="primary" href="/pending">Granska</Btn>
      ) : (
        <Btn
          kind="primary"
          onClick={() => {
            if (refused(r.date)) return
            const v = act.approve(prop.id)
            toast(`Bokfört som ${shortV(v)}`)
          }}
        >
          {prop.apply.k === 'match' ? 'Matcha' : 'Bokför'}
        </Btn>
      )
    } else if (question) {
      action = <Btn href="/questions">Svara på frågan</Btn>
    } else if (upload) {
      filter = 'found'
      action = <Btn href="/inkorg">Granska kvittot</Btn>
    } else if (r.missing) {
      filter = 'missing'
      action = (
        <>
          <Btn onClick={() => shell.pickFiles('inkorg')}>Ladda upp kvitto</Btn>
          <Btn kind="ghost" onClick={() => setBooking(r.id)}>Bokför ändå</Btn>
        </>
      )
    } else {
      action = !direct ? (
        <Btn kind="primary" onClick={() => setBooking(r.id)}>Granska</Btn>
      ) : (
        <>
          <Btn kind="primary" onClick={() => { if (refused(r.date)) return; const v = act.bookRow(r.id, guess.acc, guess.vat); toast(`Bokfört som ${shortV(v)}`, accLabel(guess.acc)) }}>
            Bokför
          </Btn>
          <Btn kind="ghost" onClick={() => setBooking(r.id)}>Ändra</Btn>
        </>
      )
    }
    items.push({
      id: r.id,
      date: r.date,
      what: r.text,
      underlag: prop ? <Badge tone="outline">{prop.apply.k === 'match' ? 'Faktura hittad' : 'Kvitto hittat'}</Badge> : upload ? <Badge tone="outline">Kvitto hittat</Badge> : r.missing ? <span className="pa-muted">Saknas</span> : question ? <span className="pa-muted">Fråga till dig</span> : <span className="pa-muted">{guess.acc} {(ACCOUNTS[guess.acc] ?? '').split(',')[0]}</span>,
      amount: r.amount,
      action,
      filter,
    })
  }
  for (const p of b.openProposals.filter((x) => x.apply.k === 'sinv' || x.apply.k === 'accrual')) {
    const sid = 'sinv' in p.apply ? p.apply.sinv : ''
    const si = b.sinvoices.find((s) => s.id === sid)
    if (!si) continue
    items.push({
      id: p.id,
      date: si.date,
      what: `${b.supName(si.sup)}, faktura ${si.ref}`,
      underlag: <span className="pa-muted">Bifogat</span>,
      amount: -si.total,
      action: !direct ? (
        <Btn kind="primary" href="/pending">Granska</Btn>
      ) : (
        <Btn kind="primary" onClick={() => { if (refused(si.date)) return; const v = act.approve(p.id); toast(`Bokfört som ${shortV(v)}`) }}>
          Bokför
        </Btn>
      ),
      filter: 'found',
    })
  }
  items.sort((x, y) => (x.date < y.date ? 1 : -1))
  const shown = f === 'alla' ? items : items.filter((x) => x.filter === f)
  const row = booking ? b.bank.find((x) => x.id === booking) : undefined
  const g = row ? guessFor(row.text, row.amount) : { acc: '5410', vat: 25 }
  return (
    <Page
      title="Att bokföra"
      help="Här står det som ska bokföras: bankrader utan verifikat och underlag utan bankrad. Ett köp blir ett verifikat med betalningen och kvittot eller fakturan ihop, så det spelar ingen roll var du börjar. Släpp underlaget i Inkommande så letar vi upp bankraden, eller öppna bankraden och lägg till underlaget. Kvitto hittat betyder att vi redan har parat ihop dem. Utan bankrad är underlag vars betalning inte syns i banken än."
    >
      <div className="pa-toolbar">
        <Seg
          label="Filter"
          items={[
            { id: 'alla', label: 'Alla', count: items.length },
            { id: 'missing', label: 'Saknar underlag', count: items.filter((x) => x.filter === 'missing').length },
            { id: 'found', label: 'Kvitto hittat', count: items.filter((x) => x.filter === 'found').length },
            { id: 'match', label: 'Att matcha', count: items.filter((x) => x.filter === 'match').length },
          ]}
          value={f}
          onChange={(v) => setQ('f', v === 'alla' ? null : v)}
        />
      </div>
      {shown.length === 0 ? (
        <Empty
          title={items.length === 0 ? 'Allt är bokfört' : 'Inget här just nu'}
          text={items.length === 0 ? (b.bankConnected ? 'Nya rader kommer från banken och brevlådorna.' : 'Koppla banken så kommer bankraderna hit, med agentens förslag.') : undefined}
        >
          {!b.bankConnected && <Btn kind="primary" href="/accounts">Koppla banken</Btn>}
        </Empty>
      ) : (
        <ToBookTable items={shown} onOpen={(it) => (it.id.startsWith('p') ? navigate('/pending') : navigate(`/transactions?rad=${it.id}`))} />
      )}
      <EditBooking
        open={!!row}
        onClose={() => setBooking(null)}
        title={row ? `Bokför ${row.text.toLowerCase()}` : ''}
        acc={g.acc}
        vat={g.vat}
        saveLabel="Bokför"
        onSave={(acc, vat) => {
          if (!row || refused(row.date)) return
          const v = act.bookRow(row.id, acc, vat)
          toast(`Bokfört som ${shortV(v)}`, accLabel(acc))
        }}
      />
    </Page>
  )
}

function ToBookTable({ items, onOpen }: { items: ToBook[]; onOpen: (it: ToBook) => void }) {
  return (
    <div className="pa-tobook">
      <div className="pa-listhead">
        <span style={{ width: 84 }}>Datum</span>
        <span style={{ flex: 1 }}>Vad</span>
        <span className="pa-tobook-under" style={{ width: 150 }}>Underlag</span>
        <span style={{ width: 90, textAlign: 'right' }}>Belopp</span>
        <span style={{ width: 232 }} />
      </div>
      <ul className="pa-list" style={{ borderTop: 0 }}>
        {items.map((it) => (
          // As the app's ToBookList: the row washes under the pointer and the whole row is the way in
          // (the name stretched over it); the buttons sit above that.
          <li key={it.id} className="pa-li is-link">
            <span className="pa-xs pa-num" style={{ width: 84, flex: 'none' }}>{it.date}</span>
            <button type="button" className="pa-li-main pa-stretch pa-li-title" style={{ textAlign: 'left' }} onClick={() => onOpen(it)}>
              {it.what}
            </button>
            <span className="pa-xs pa-tobook-under" style={{ width: 150, flex: 'none' }}>{it.underlag}</span>
            <span className={cx('pa-li-amt', it.amount > 0 && 'pa-pos')} style={{ width: 90 }}>
              {it.amount > 0 ? '+' : ''}
              {num(it.amount)}
            </span>
            {/* Wide enough for two buttons (Ladda upp kvitto, Bokför ändå), so they never cover the amount. */}
            <span className="pa-li-acts" style={{ width: 232, flex: 'none', justifyContent: 'flex-end' }}>{it.action}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The agent's guess for a bank row: by its words, and by direction (money in from a customer is a sale). */
export function guessFor(text: string, amount: number): { acc: string; vat: number } {
  const t = text.toLowerCase()
  if (amount > 0) {
    if (/aktiekapital/.test(t)) return { acc: '2081', vat: 0 }
    if (/privat|eget/.test(t)) return { acc: '2018', vat: 0 }
    return { acc: '3001', vat: 25 }
  }
  if (/avgift/.test(t)) return { acc: '6570', vat: 0 }
  if (/tåg|taxi|resa/.test(t)) return { acc: '5800', vat: 6 }
  if (/kafé|fika|lunch/.test(t)) return { acc: '6071', vat: 12 }
  if (/kontorsvaruhuset/.test(t)) return { acc: '5410', vat: 25 }
  if (/friskvård/.test(t)) return { acc: '7699', vat: 0 }
  return { acc: '5410', vat: 25 }
}

export const MONTH_LIST = MONTHS
export { VAT_RATES, AccountSelect, balanceAt, nowAt }

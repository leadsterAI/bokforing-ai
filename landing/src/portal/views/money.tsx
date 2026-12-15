// Pengar: Bankrader and Konton och saldo. The bank's rows carry their running balance; a row is
// booked (its voucher) or waits to be booked, with the agent's guess at the account.
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'wouter'
import { Icon } from '../icons'
import { ACCOUNTS, COMPANY, TODAY } from '../model'
import { balanceAt, lockRefusal, useStore, type BankView } from '../store'
import { AccountSelect, BankConnect, EditBooking, VatSelect, accLabel } from '../dialogs'
import { Badge, BulkBar, Btn, Dialog, Empty, Field, KV, Menu, Page, Search, Seg, Table, useBulkSelection, useQuery, useToast, type Col, useKeptHere } from '../ui'
import { BankConfirm, BatchBookDialog, BulkTogetherDialog, togetherOf, useBatch } from './bankbulk'
import { cx, dateText, kr, num } from '../format'
import { guessFor } from './home'

const shortV = (id?: string) => (id ? id.replace(/^V\d{4}-/, 'V') : '')

/** Ta bort when every ticked row came from the bank: nothing to remove, said as the app's red toast. */
function RefuseDelete({ onShown }: { onShown: () => void }) {
  const toast = useToast()
  useEffect(() => {
    toast('Inget att ta bort', 'De valda transaktionerna är importerade och kan endast ignoreras, inte raderas.', { bad: true })
    onShown()
    // Once, as it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}

export function TransactionsPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const [, navigate] = useLocation()
  const [search, setSearch] = useKeptHere('sök', '')
  const [editing, setEditing] = useState<BankView | null>(null)
  // Bokföring med ett klick off: a row opens its review first, as the app's.
  const direct = b.settings['bk-direct'] !== false
  const view = q.get('vy') === 'alla' ? 'alla' : 'bokfora'
  const open = q.get('rad')
  const inYear = b.bank.filter((r) => r.date >= b.from && r.date <= b.to)
  const unbooked = b.bank.filter((r) => !r.v && !r.ignored)
  const list = (view === 'alla' ? [...inYear].reverse() : [...unbooked].reverse()).filter((r) => !search || `${r.text} ${r.amount}`.toLowerCase().includes(search.toLowerCase()))
  // Row ticks and the bulk bar, as the app's Bankrader: an unbooked row can be ticked, to book many
  // with one category, book a day's rows in one samlingsverifikation, ignore them, or remove the ones
  // made here.
  const tickable = (r: BankView) => !r.v && !r.ignored
  const sel = useBulkSelection('bankrader', list.filter(tickable).map((r) => r.id))
  const ticked = list.filter((r) => sel.ids.has(r.id))
  const [bulk, setBulk] = useState<null | 'book' | 'klump' | 'ignore' | 'delete'>(null)
  const runBatch = useBatch()
  const together = togetherOf(ticked)
  const mine = new Set(b.ov.bank.map((r) => r.id))
  const proposalFor = (id: string) => b.openProposals.find((p) => 'bank' in p.apply && p.apply.bank === id)
  // A row on a locked day is not booked, as the app's lock (Inställningar › Bokföring › Periodlåsning).
  const refused = (date: string) => {
    const why = lockRefusal(b, date)
    if (why) toast('Perioden är låst', why, { bad: true })
    return !!why
  }
  const bookNow = (r: BankView): boolean => {
    if (refused(r.date)) return false
    const p = proposalFor(r.id)
    if (p) {
      const v = act.approve(p.id)
      toast(`Bokfört som ${shortV(v)}`)
      return true
    }
    const g = guessFor(r.text, r.amount)
    const v = act.bookRow(r.id, g.acc, g.vat)
    toast(`Bokfört som ${shortV(v)}`, accLabel(g.acc))
    return true
  }
  // The walk, as the app's booking screen opened from Bankrader (#5162): the rows Att bokföra would
  // step through (unbooked, no suggested match), newest first; Bokför opens the next one, J and K
  // step, and the last one, Esc or a match goes back to the list.
  const walk = [...unbooked].reverse().filter((r) => proposalFor(r.id)?.apply.k !== 'match')
  const [walkNext, setWalkNext] = useState<string | null>(null)
  const status = (r: BankView) => {
    if (r.ignored)
      return (
        <span className="pa-xs pa-muted" onClick={(e) => e.stopPropagation()}>
          Ignorerad ·{' '}
          <button type="button" className="pa-qlink" onClick={() => { act.ignoreRows([r.id], false); toast('Raden är återställd', 'Den ligger under Att bokföra igen.') }}>
            Återställ
          </button>
        </span>
      )
    if (r.v) {
      const v = b.voucher(r.v)
      return (
        <span className="pa-xs pa-muted">
          Bokförd{' '}
          {v && (
            <Link href={`/bookkeeping/${v.id}`} className="pa-link" onClick={(e) => e.stopPropagation()}>
              V{v.no}
            </Link>
          )}
        </span>
      )
    }
    const p = proposalFor(r.id)
    return (
      <span style={{ display: 'inline-flex', gap: 6 }} onClick={(e) => e.stopPropagation()}>
        {!direct ? (
          p ? <Btn href="/pending">Granska</Btn> : <Btn onClick={() => setEditing(r)}>Granska och bokför</Btn>
        ) : p?.apply.k === 'match' ? (
          <Btn onClick={() => bookNow(r)}>Matcha faktura</Btn>
        ) : r.missing ? (
          <Btn onClick={() => setEditing(r)}>Granska och bokför</Btn>
        ) : (
          <Btn kind="primary" onClick={() => bookNow(r)}>Bokför</Btn>
        )}
      </span>
    )
  }
  const cols: Col<BankView>[] = [
    { key: 'd', label: 'Datum', cell: (r) => r.date, cls: 'is-date', phone: 'sub' },
    { key: 't', label: 'Beskrivning', cell: (r) => <span className="is-strong">{r.text}</span>, cls: 'is-cut', phone: 'title' },
    ...(view === 'bokfora'
      ? [
          {
            key: 'k',
            label: 'Kategori',
            cell: (r: BankView) => {
              const p = proposalFor(r.id)
              const g = p && p.apply.k === 'bank' ? { acc: p.apply.acc, vat: p.apply.vat } : guessFor(r.text, r.amount)
              return (
                <button
                  type="button"
                  className="pa-badge is-outline"
                  onClick={(e) => {
                    e.stopPropagation()
                    setEditing(r)
                  }}
                >
                  {p?.apply.k === 'match' ? 'Kundfaktura' : `${g.acc} ${(ACCOUNTS[g.acc] ?? '').split(',')[0]}`}
                </button>
              )
            },
            phone: false as const,
          },
        ]
      : []),
    { key: 'a', label: 'Belopp', align: 'r', cell: (r) => <span className={cx('pa-num', r.amount > 0 && 'pa-pos')}>{r.amount > 0 ? '+' : ''}{num(r.amount)}</span>, phone: 'amount' },
    ...(view === 'alla' ? [{ key: 'b', label: 'Saldo', align: 'r' as const, cell: (r: BankView) => <span className="pa-num pa-muted">{num(r.balance)}</span>, phone: false as const }] : []),
    { key: 's', label: 'Status', cell: status, cls: 'is-nowrap', phone: 'sub' },
  ]
  const row = open ? b.bank.find((r) => r.id === open) : undefined
  const at = row && !row.v ? walk.findIndex((r) => r.id === row.id) : -1
  const nextRow = at >= 0 ? walk[at + 1] ?? null : null
  useEffect(() => {
    if (at < 0) return
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.metaKey || e.ctrlKey || e.altKey || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable))) return
      const to = e.key === 'j' ? walk[at + 1] : e.key === 'k' ? walk[at - 1] : undefined
      if (to) {
        e.preventDefault()
        setQ('rad', to.id)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const g = editing ? guessFor(editing.text, editing.amount) : { acc: '5410', vat: 25 }
  return (
    <Page
      title="Bankrader"
      actions={
        <>
          {b.bankConnected && (
            <Menu
              label="Banken"
              className="pa-btn is-outline is-tb pa-hide-phone"
              trigger={
                <>
                  Banken <Icon name="chevronDown" className="pa-chev" />
                </>
              }
              items={[
                {
                  label: 'Synka bank nu',
                  sub: 'Hämtar nya transaktioner från banken',
                  icon: 'arrowPath',
                  onSelect: () => {
                    // A customer's payment with its OCR: booked at once with Bokför kundbetalningar
                    // automatiskt on, else a proposal to confirm.
                    const r = act.syncBank()
                    if (r.kind === 'none') toast('Banken är synkad', 'Inga nya transaktioner sedan i morse.')
                    else if (r.kind === 'booked') toast('Banken är synkad', `En inbetalning på ${kr(r.amount)} från ${r.cust} kom in och bokfördes mot faktura ${r.no} med OCR-numret. Fakturan är betald.`)
                    else toast('Banken är synkad', `En inbetalning på ${kr(r.amount)} från ${r.cust} kom in. Förslaget att matcha den mot faktura ${r.no} väntar under Att godkänna.`)
                  },
                },
                { label: 'Importera bankfil', sub: 'CSV- eller SIE-fil från banken', icon: 'arrowUpTray', href: '/import' },
              ]}
            />
          )}
          <Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>
            Ny transaktion
          </Btn>
        </>
      }
    >
      {!b.bankConnected && b.bank.length === 0 ? (
        <StartBank />
      ) : (
        <>
          <div className="pa-toolbar">
            <Seg
              label="Visa"
              items={[
                { id: 'bokfora', label: 'Att bokföra', count: unbooked.length },
                { id: 'alla', label: 'Alla' },
              ]}
              value={view}
              onChange={(v) => setQ('vy', v === 'bokfora' ? null : v)}
            />
            <span className="pa-spacer" />
            <Search value={search} onChange={setSearch} placeholder="Sök transaktioner" />
          </div>
          <Table
            rows={list}
            cols={cols}
            rowKey={(r) => r.id}
            onRow={(r) => setQ('rad', r.id)}
            rowClass={(r) => (r.id === open ? 'is-new' : r.ignored ? 'is-settled' : undefined)}
            select={{ sel, can: tickable, label: () => 'Välj transaktion' }}
            empty={
              search ? (
                <Empty icon="magnifyingGlass" title="Inga transaktioner matchar din sökning." />
              ) : (
                <Empty title="Alla transaktioner bokförda!" text="Bra jobbat. Alla transaktioner är bokförda. Nya rader kommer från banken varje natt." >
                  <Btn onClick={() => setQ('vy', 'alla')}>Visa alla</Btn>
                </Empty>
              )
            }
          />
        </>
      )}
      <NewTransaction open={q.get('new') === '1'} onClose={() => setQ('new', null)} />
      <BulkBar sel={sel} label={(n) => (n === 1 ? 'markerad' : 'markerade')} selectAll={`Markera alla (${list.filter(tickable).length})`} clear="Avmarkera">
        <Btn kind="primary" onClick={() => setBulk('book')}>Granska och bokför</Btn>
        <Btn disabled={!together} title={together ? undefined : 'Välj minst två transaktioner från samma datum och samma riktning'} onClick={() => setBulk('klump')}>
          Bokför i klump
        </Btn>
        <button type="button" className="pa-qlink pa-qlink-danger" onClick={() => setBulk('delete')}>Ta bort</button>
        <button type="button" className="pa-qlink" onClick={() => setBulk('ignore')}>Ignorera</button>
      </BulkBar>
      {bulk === 'book' && (
        <BatchBookDialog
          open
          rows={ticked}
          onClose={() => setBulk(null)}
          onBook={async (acc, vat, step) => {
            const ids = ticked.filter((r) => !lockRefusal(b, r.date)).map((r) => r.id)
            const done = await runBatch(ids, (id) => !!act.bookRow(id, acc, vat), step)
            setBulk(null)
            sel.deselect(done)
            const failed = ticked.length - done.length
            toast(
              failed ? 'Delvis klart' : 'Klart',
              `${done.length === 1 ? '1 transaktion bokförd' : `${done.length} transaktioner bokförda`}${failed ? `, ${failed} misslyckades` : ''}`,
              done.length
                ? {
                    label: 'Ångra alla',
                    run: () => {
                      const n = act.unbookRows(done)
                      toast('Klart', n === 1 ? '1 bokföring ångrad' : `${n} bokföringar ångrade`)
                    },
                  }
                : undefined,
            )
          }}
        />
      )}
      {bulk === 'klump' && together && <BulkTogetherDialog open rows={ticked} onClose={() => setBulk(null)} onDone={() => sel.deselect(ticked.map((r) => r.id))} />}
      {bulk === 'ignore' && (
        <BankConfirm
          open
          onClose={() => setBulk(null)}
          title={ticked.length === 1 ? 'Ignorera 1 rad?' : `Ignorera ${ticked.length} rader?`}
          text="Transaktionerna försvinner från listan utan att bokföras. Du kan återställa dem under Alla → Ignorerade."
          cta="Ignorera"
          onConfirm={() => {
            const n = act.ignoreRows(ticked.map((r) => r.id))
            setBulk(null)
            sel.clear()
            toast('Klart', n === 1 ? '1 rad ignorerad' : `${n} rader ignorerade`, { label: 'Visa ignorerade', run: () => setQ('vy', 'alla') })
          }}
        />
      )}
      {bulk === 'delete' &&
        (ticked.some((r) => mine.has(r.id)) ? (
          <BankConfirm
            open
            onClose={() => setBulk(null)}
            title={`Ta bort ${ticked.filter((r) => mine.has(r.id)).length} transaktioner?`}
            text={ticked.some((r) => !mine.has(r.id)) ? `${ticked.filter((r) => !mine.has(r.id)).length} importerade transaktioner hoppas över (kan endast ignoreras). Åtgärden kan inte ångras.` : 'Åtgärden kan inte ångras.'}
            cta="Ta bort"
            onConfirm={() => {
              const n = act.deleteRows(ticked.map((r) => r.id))
              setBulk(null)
              sel.clear()
              toast('Klart', `${n} transaktioner borttagna`)
            }}
          />
        ) : (
          <RefuseDelete onShown={() => setBulk(null)} />
        ))}
      <Dialog hold="form" open={!!row} onClose={() => setQ('rad', null)} title={row?.text ?? ''} drawer>
        {row && (
          <div className="pa-stack-sm">
            {at >= 0 && walk.length > 1 && (
              <p className="pa-xs pa-muted pa-walkpos">
                Rad {at + 1} av {walk.length} att bokföra<span className="pa-hide-phone"> · J och K stegar</span>
              </p>
            )}
            <p className={cx('pa-display', row.amount > 0 && 'pa-pos')} style={{ fontSize: 28, lineHeight: '36px' }}>
              {row.amount > 0 ? '+' : ''}
              {kr(row.amount)}
            </p>
            <KV
              rows={[
                ['Datum', row.date],
                ['Konto', `Företagskonto, ${b.demo ? COMPANY.bank : b.ov.banks[0]?.bank ?? 'banken'}`],
                ['Saldo efter', kr(row.balance)],
                ['Underlag', row.missing && !row.v ? 'Saknas' : row.v ? 'Bifogat' : 'Behövs inte'],
                ['Status', row.v ? `Bokförd, ${shortV(row.v)}` : 'Att bokföra'],
              ]}
            />
            {row.v ? (
              <Btn href={`/bookkeeping/${row.v}`} onClick={() => setQ('rad', null)}>
                Visa verifikat
              </Btn>
            ) : (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Btn
                  kind="primary"
                  onClick={() => {
                    if (!bookNow(row)) return
                    setQ('rad', at >= 0 && nextRow ? nextRow.id : null)
                  }}
                >
                  {proposalFor(row.id)?.apply.k === 'match' ? 'Matcha mot fakturan' : 'Bokför med förslaget'}
                </Btn>
                <Btn onClick={() => { setWalkNext(at >= 0 && nextRow ? nextRow.id : null); setEditing(row); setQ('rad', null) }}>Välj konto</Btn>
                {row.missing && <Btn kind="ghost" onClick={() => navigate('/inkorg')}>Ladda upp kvitto</Btn>}
              </div>
            )}
            {at >= 0 && (
              <p className="pa-xs pa-muted">
                {nextRow ? (
                  <>
                    Nästa: {nextRow.text} · {kr(nextRow.amount)}
                  </>
                ) : (
                  'Sista raden att bokföra'
                )}
              </p>
            )}
          </div>
        )}
      </Dialog>
      <EditBooking
        open={!!editing}
        onClose={() => {
          setEditing(null)
          setWalkNext(null)
        }}
        title={editing ? `Bokför ${editing.text.toLowerCase()}` : ''}
        acc={g.acc}
        vat={g.vat}
        saveLabel="Bokför"
        onSave={(acc, vat) => {
          if (!editing || refused(editing.date)) return
          const v = act.bookRow(editing.id, acc, vat)
          // Opened from a row in the walk: the next row opens (#5162).
          if (walkNext) setQ('rad', walkNext)
          setWalkNext(null)
          toast(`Bokfört som ${shortV(v)}`, accLabel(acc))
        }}
      />
    </Page>
  )
}

function StartBank() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Empty icon="buildingLibrary" title="Koppla banken, så ligger bokföringen steget före." text="Transaktionerna hämtas varje natt och agenten föreslår hur de ska bokföras.">
        <Btn kind="primary" onClick={() => setOpen(true)}>Koppla bankkonto</Btn>
        <Btn href="/import">Importera bankfil</Btn>
      </Empty>
      <BankConnect open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function NewTransaction({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [date, setDate] = useState(TODAY)
  const [text, setText] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const value = Math.round(Number(amount.replace(/\s/g, '').replace(',', '.')))
  const ok = text.trim() && value && Number.isFinite(value)
  return (
    <Dialog hold="edited"
      open={open}
      onClose={onClose}
      title="Ny transaktion"
      drawer
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!ok}
            onClick={() => {
              act.addTransaction({ date, text: text.trim(), amount: value })
              toast('Transaktionen är sparad', 'Den väntar under Att bokföra, med agentens förslag.')
              setText('')
              setAmount('')
              setNote('')
              onClose()
            }}
          >
            Spara transaktion
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <div className="pa-row2">
          <Field label="Datum">
            <input className="pa-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Valuta">
            <select className="pa-select" defaultValue="SEK">
              <option>SEK</option>
            </select>
          </Field>
        </div>
        <Field label="Beskrivning">
          <input className="pa-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="T.ex. Kontorsvaruhuset" />
        </Field>
        <Field label="Belopp (negativt för utgift)" hint="Ange positivt belopp för intäkter, negativt för kostnader">
          <input className="pa-input is-num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="-500" />
        </Field>
        <Field label="Anteckningar (valfritt)">
          <textarea className="pa-textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Valfria anteckningar..." />
        </Field>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Konton och saldo

const ADD_OPTIONS: { id: string; label: string; sub: string }[] = [
  { id: 'bank', label: 'Bankkonto', sub: 'Koppla banken med BankID och hämta transaktionerna' },
  { id: 'skv', label: 'Skattekonto', sub: 'Hämta saldo och händelser från Skatteverket' },
  { id: 'Stripe', label: 'Stripe', sub: 'Utbetalningar och avgifter från kortbetalningar' },
  { id: 'Företagskort', label: 'Företagskort', sub: 'Kortköp med kvitton från kortutgivaren' },
  { id: 'PayPal', label: 'PayPal eller valutakonto', sub: 'Konto i annan valuta, omräknat till kronor' },
]

export function AccountsPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [add, setAdd] = useState(false)
  const [bank, setBank] = useState(false)
  const [others, setOthers] = useKeptHere('andra-konton', false)
  const [open, setOpen] = useKeptHere<string | null>('konto-öppet', null)
  const bankBal = b.bank.length ? b.bank[b.bank.length - 1].balance : 0
  const ledger1930 = balanceAt(b, '1930', TODAY)
  const unbooked = b.bank.filter((r) => !r.v && !r.ignored)
  const skv = b.base.skv.reduce((s, r) => s + r.amount, 0)
  const rows = useMemo(() => {
    const out: { id: string; name: string; no: string; read: string; recon: string; review: number; diff: number; bal: number }[] = []
    if (b.bankConnected && (b.demo || b.bank.length > 0))
      out.push({ id: '1930', name: 'Företagskonto', no: b.demo ? `${COMPANY.bank} ${COMPANY.account}` : b.ov.banks[0]?.bank ?? '', read: 'i dag 06:12', recon: b.demo ? '2026-11-30' : 'aldrig', review: unbooked.length, diff: bankBal - ledger1930, bal: bankBal })
    if (b.demo) out.push({ id: '1630', name: 'Skattekonto', no: 'Skatteverket', read: 'i dag 06:14', recon: '2026-11-30', review: 0, diff: 0, bal: skv })
    for (const x of b.ov.banks.slice(b.demo ? 0 : 1)) out.push({ id: `x-${x.bank}`, name: x.bank, no: 'Kopplat i dag', read: 'i dag', recon: 'aldrig', review: 0, diff: 0, bal: 0 })
    return out
  }, [b, bankBal, ledger1930, unbooked.length, skv])
  const other = ['1510', '2440', '2650', '2710', '2731', '2890'].map((a) => ({ a, bal: balanceAt(b, a, TODAY) })).filter((x) => x.bal !== 0)
  return (
    <Page
      title="Konton och saldo"
      help="Alla konton med en sanning utanför bokföringen: bankkonton, skattekontot och övriga balanskonton. Raden visar när kontot senast lästes, till vilket datum det är avstämt, hur många rader som väntar och vad som är oförklarat från 1 januari till i dag. Klicka på ett konto för att stämma av det, månad för månad. Ett konto som kopplats in av misstag och aldrig bokförts tar du bort under Inställningar → Bokföring."
      actions={<Btn kind="primary" size="tb" icon="plus" onClick={() => setAdd(true)}>Lägg till konto</Btn>}
    >
      {rows.length === 0 ? (
        <Empty icon="buildingLibrary" title="Inga konton kopplade än." text="Koppla banken så hämtas saldot och transaktionerna av sig själva.">
          <Btn kind="primary" onClick={() => setBank(true)}>Koppla bank</Btn>
        </Empty>
      ) : (
        <div className="pa-stack">
          <Table
            rows={rows}
            rowKey={(r) => r.id}
            onRow={(r) => setOpen(open === r.id ? null : r.id)}
            cols={[
              {
                key: 'k',
                label: 'Konto',
                cell: (r) => (
                  <span>
                    <span className="is-strong" style={{ color: 'var(--pa-strong)' }}>{r.name}</span> <span className="pa-muted pa-xs">{r.no}</span>
                  </span>
                ),
                phone: 'title',
              },
              { key: 'r', label: 'Senast läst', cell: (r) => r.read, phone: 'sub' },
              { key: 'a', label: 'Avstämt t.o.m.', cell: (r) => r.recon, phone: false },
              { key: 'g', label: 'Att granska', cell: (r) => (r.review ? <Link href="/att-bokfora" className="pa-link" onClick={(e) => e.stopPropagation()}>{r.review} rader</Link> : <span className="pa-muted">0 rader</span>), phone: 'sub' },
              { key: 'o', label: 'Oförklarat', align: 'r', cell: (r) => <span className={r.diff === 0 ? 'pa-pos pa-num' : 'pa-attn pa-num'}>{num(r.diff)}</span>, phone: false },
              { key: 's', label: 'Saldo', align: 'r', cell: (r) => <span className="pa-num is-strong">{num(r.bal)}</span>, phone: 'amount' },
            ]}
          />
          {open === '1930' && (
            <section className="pa-card pa-card-pad">
              <h2 className="pa-h3">Avstämning, företagskontot</h2>
              <div style={{ marginTop: 8 }}>
                <KV
                  rows={[
                    ['Saldo i banken', kr(bankBal)],
                    ['Bokfört saldo, 1930', kr(ledger1930)],
                    ['Skillnad', <span className={bankBal - ledger1930 === 0 ? 'pa-pos' : 'pa-attn'}>{kr(bankBal - ledger1930)}</span>],
                    ['Förklaras av', `${unbooked.length} bankrader som inte är bokförda än`],
                  ]}
                />
              </div>
              {unbooked.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <Btn href="/att-bokfora">Bokför {unbooked.length} rader</Btn>
                </div>
              )}
            </section>
          )}
          {other.length > 0 && (
            <section>
              <button type="button" className="pa-sechead" style={{ width: '100%' }} onClick={() => setOthers((v) => !v)} aria-expanded={others}>
                <span className="pa-h3">Övriga balanskonton <span className="pa-muted pa-xs">{other.length}</span></span>
                <span className="pa-xs pa-link">{others ? 'Dölj' : `Visa ${other.length} konton`}</span>
              </button>
              {others && (
                <div style={{ marginTop: 8 }}>
                  <KV rows={other.map((x) => [accLabel(x.a), <Link href={`/reports/huvudbok?konto=${x.a}`} className="pa-link pa-num">{num(x.bal)}</Link>])} />
                </div>
              )}
            </section>
          )}
        </div>
      )}
      <Dialog open={add} onClose={() => setAdd(false)} title="Lägg till konto">
        <div className="pa-list">
          {ADD_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              className="pa-li is-link"
              style={{ width: 'calc(100% + 16px)', textAlign: 'left' }}
              onClick={() => {
                setAdd(false)
                if (o.id === 'bank') setBank(true)
                else if (o.id === 'skv') toast('Skattekontot är redan kopplat', 'Saldot hämtas från Skatteverket varje morgon.')
                else {
                  act.connectBank(o.label)
                  toast(`${o.label} är kopplat`, 'Det syns nu bland kontona.')
                }
              }}
            >
              <span className="pa-li-main">
                <span className="pa-li-title" style={{ display: 'block' }}>{o.label}</span>
                <span className="pa-li-sub" style={{ display: 'block' }}>{o.sub}</span>
              </span>
              <Icon name="chevronRight" className="pa-chev" />
            </button>
          ))}
        </div>
      </Dialog>
      <BankConnect open={bank} onClose={() => setBank(false)} />
    </Page>
  )
}

export { AccountSelect, VatSelect, Badge, dateText }

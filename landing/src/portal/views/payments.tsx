// Betalningar, as the app's PaymentOrdersPage: payments through the bank by section (Att godkänna,
// Att signera, Planerade, Betalda, Avslutade). Att signera ticks the payments one BankID signing
// takes; Be någon annan signera sends a signing link instead. The demo signs without BankID.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'wouter'
import { ACCOUNTS, COMPANY, TODAY, type PayOrder } from '../model'
import { skattekontoNow, useStore } from '../store'
import { accLabel } from '../dialogs'
import { nextBankDay } from '../vatperiods'
import { addDays } from '../format'
import { QrBox } from '../dialogs'
import { AttnLine, Badge, BulkBar, Btn, Dialog, Empty, Field, Menu, Page, Table, barRoom, copyText, fitting, useBulkSelection, useIsPhone, usePageWidth, useQuery, useToast, type Col } from '../ui'
import { Icon } from '../icons'
import { cx, kr, MONTHS, num } from '../format'

type Status = 'draft' | 'approved' | 'accepted' | 'executed' | 'cancelled'
/** One row of the page: a supplier invoice's payment or an utlägg payment, as the app's payment order. */
export type PayRow = { id: string; kind: 'sinv' | 'xpay'; name: string; ref: string; to: string; date: string; amount: number; status: Status; link?: PayOrder['link'] }

const payee = (pay: string) => pay.replace(/^BG\s+/, 'Bankgiro ').replace(/^PG\s+/, 'Plusgiro ')
const STATUS: Record<Status, string> = { draft: 'Att godkänna', approved: 'Att betala', accepted: 'Planerad', executed: 'Betald', cancelled: 'Avbruten' }
const byDate = (x: PayRow, y: PayRow) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0)
const countText = (n: number) => (n === 1 ? 'En betalning' : `${n} betalningar`)
const PAGE_BASE = ((import.meta.env.VITE_PAGE_BASE as string | undefined) ?? '/').replace(/\/$/, '')

export function PaymentsPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const [approving, setApproving] = useState<PayRow[] | null>(null)
  const [signing, setSigning] = useState<PayRow[] | null>(null)
  const [requesting, setRequesting] = useState<PayRow[] | null>(null)
  const [cancelling, setCancelling] = useState<PayRow | null>(null)
  const [adding, setAdding] = useState<null | 'manual' | 'skv'>(null)
  // The bar's two actions, as the app's: as many as fit beside the title, the rest under "...".
  const [probe, pageW] = usePageWidth()
  const adds = [
    { label: 'Ny betalning', icon: 'plus' as const, run: () => setAdding('manual') },
    { label: 'Ny betalning till Skatteverket', icon: 'plus' as const, run: () => setAdding('skv') },
  ]
  const addsShown = fitting(adds, barRoom(pageW, null, 160))
  const sup = (id: string) => b.suppliers.find((x) => x.id === id)
  const rows: PayRow[] = [
    ...b.xpays.map((p) => ({
      id: p.id,
      kind: 'xpay' as const,
      name: p.who,
      // The payment's own message when someone wrote one, else how many utlägg it pays.
      ref: p.msg !== 'Utlägg' ? p.msg : p.claims.length === 1 ? 'ett utlägg' : `${p.claims.length} utlägg`,
      to: 'Personalkortet',
      date: p.date,
      amount: p.amount,
      status: (p.state === 'signed' ? 'accepted' : p.state) as Status,
      link: p.link,
    })),
    ...b.payOrders.map((o) => {
      if (o.payee) return { id: o.id, kind: 'sinv' as const, name: o.payee.name, ref: o.payee.ref, to: o.payee.to, date: o.date, amount: o.amount, status: o.status as Status, link: o.link }
      const s = b.sinvoices.find((x) => x.id === o.sinv)
      return { id: o.id, kind: 'sinv' as const, name: s ? b.supName(s.sup) : 'Okänd leverantör', ref: s?.ref ?? '', to: payee((s && sup(s.sup)?.pay) || ''), date: o.date, amount: o.amount, status: o.status as Status, link: o.link }
    }),
  ]
  const of = (st: Status) => rows.filter((r) => r.status === st).sort(byDate)
  const toApprove = of('draft')
  const toSign = of('approved')
  const planned = of('accepted')
  const closed = of('cancelled')
  // Betalda: the year's paid supplier invoices, newest first.
  const paid: PayRow[] = b.sinvoices
    .filter((s) => s.paid && s.paid >= b.from && s.paid <= b.to)
    .sort((x, y) => ((x.paid ?? '') < (y.paid ?? '') ? 1 : -1))
    .map((s) => ({ id: s.id, kind: 'sinv', name: b.supName(s.sup), ref: s.ref, to: payee(sup(s.sup)?.pay ?? ''), date: s.paid as string, amount: s.total, status: 'executed' }))
  // Att signera: every one can share a signing (one account, 1930, and kronor).
  const sel = useBulkSelection('betalningar', toSign.map((r) => r.id))
  const picked = toSign.filter((r) => sel.ids.has(r.id))
  // A signing link opened (?signera=<ids>): the signing of those payments, as the link's page.
  const linkIds = q.get('signera')
  useEffect(() => {
    if (!linkIds) return
    const want = linkIds.split(',')
    const list = toSign.filter((r) => want.includes(r.id))
    setQ('signera', null)
    if (list.length) setSigning(list)
    else toast('Länken gäller inte längre', 'Betalningarna är redan signerade, eller länken är avbruten.')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkIds])
  const actions = (r: PayRow) => (
    <span className="pa-rowacts pa-payacts">
      {r.status === 'draft' && (
        <button type="button" className="pa-qlink" onClick={() => setApproving([r])}>
          Godkänn
        </button>
      )}
      {r.status === 'approved' && (
        <>
          <button type="button" className="pa-qlink" onClick={() => setSigning([r])}>
            Signera
          </button>
          <button
            type="button"
            className="pa-qlink"
            onClick={() => {
              act.unapprovePayment(r.id)
              sel.deselect([r.id])
            }}
          >
            Ångra godkännande
          </button>
        </>
      )}
      {(r.status === 'draft' || r.status === 'approved' || r.status === 'accepted') && (
        <button type="button" className="pa-qlink" onClick={() => setCancelling(r)}>
          Avbryt
        </button>
      )}
    </span>
  )
  const statusCell = (r: PayRow) => (
    <>
      {r.status === 'cancelled' ? <Badge>{STATUS[r.status]}</Badge> : <span className="pa-muted">{STATUS[r.status]}</span>}
      {r.status === 'approved' && r.link && (
        <span className="pa-paylink">
          <span>Väntar på signering av {r.link.email}</span>
          <button
            type="button"
            className="pa-qlink"
            onClick={() => {
              act.linkPayments([r.id], null)
              toast('Länken är avbruten')
            }}
          >
            Avbryt länken
          </button>
        </span>
      )}
    </>
  )
  const cols = (withStatus: boolean, withActs: boolean): Col<PayRow>[] => [
    {
      key: 'l',
      label: 'Leverantör och faktura',
      // One line: the reference is a muted suffix that gives way to the name.
      cell: (r) => (
        <span className="pa-paylabel">
          <span className="pa-paylabel-name">{r.name}</span>
          {r.ref && <span className="pa-paylabel-ref">{r.ref}</span>}
        </span>
      ),
      cls: 'is-cut',
      phone: 'title',
    },
    { key: 't', label: 'Till konto', cell: (r) => r.to, cls: 'is-nowrap pa-num', phone: false },
    { key: 'd', label: 'Betalningsdag', cell: (r) => r.date, cls: 'is-date', phone: 'sub' },
    ...(withStatus ? [{ key: 's', label: 'Status', cell: statusCell, cls: 'pa-paystatus', phone: 'sub' as const }] : []),
    {
      key: 'b',
      label: 'Belopp',
      align: 'r',
      // The paying account before the amount, so the amounts still align right.
      cell: (r) => (
        <span className="pa-payamt">
          <span className="pa-payfrom-acc" title={`Betalas från 1930, ${COMPANY.bank}`}>
            <Icon name="buildingLibrary" />
            1930
          </span>
          {num(r.amount)}
        </span>
      ),
      phone: 'amount',
    },
    ...(withActs ? [{ key: 'a', label: '', cell: actions, cls: 'is-nowrap is-r pa-payacts-cell', phone: 'sub' as const }] : []),
  ]
  const head = (title: string, n: number, side?: React.ReactNode) => (
    <div className="pa-payhead">
      <h2>
        {title} <span className="pa-num">({n})</span>
      </h2>
      {side}
    </div>
  )
  const nothing = rows.length === 0 && paid.length === 0
  const phone = useIsPhone()
  // Planerade sums what the payments will take, under the amount column (a line of its own on a phone).
  const plannedSum = kr(planned.reduce((x, r) => x + r.amount, 0))
  const sumFoot = phone ? (
    <span className="pa-paysum">
      <span>Summa</span>
      <span className="pa-num">{plannedSum}</span>
    </span>
  ) : (
    <>
      <td colSpan={4}>Summa</td>
      <td className="is-r pa-num">{plannedSum}</td>
      <td />
    </>
  )
  return (
    <Page
      title="Betalningar"
      actions={
        <>
          {adds.slice(0, addsShown).map((a) => (
            <Btn key={a.label} size="tb" icon={a.icon} onClick={a.run}>{a.label}</Btn>
          ))}
          {addsShown < adds.length && (
            <Menu
              label="Fler alternativ"
              className="pa-btn is-ghost is-icon is-tb"
              align="end"
              trigger={<Icon name="ellipsisHorizontal" />}
              items={adds.slice(addsShown).map((a) => ({ label: a.label, icon: a.icon, onSelect: a.run }))}
            />
          )}
        </>
      }
      help="Betalningar via banken förbereds från Leverantörsfakturor med Betala via banken. Här godkänner du dem, signerar med BankID (flera betalningar i en signering), följer vad banken svarar och avbryter det som inte ska betalas. En betalning bokförs när dragningen syns på kontot och matchas mot fakturan. Betalfiler för uppladdning i internetbanken finns under länken längst ner."
    >
      <div ref={probe} className="pa-so-probe" aria-hidden />
      <div className="pa-stack">
        {nothing && (
          <Empty icon="buildingLibrary" title="Inga betalningar via banken" text="Markera fakturor under Leverantörsfakturor och välj Betala via banken. Betalningarna hamnar här för godkännande och signering.">
            <Btn kind="primary" href="/supplier-invoices">Till leverantörsfakturor</Btn>
          </Empty>
        )}
        {toApprove.length > 0 && (
          <section className="pa-paysec">
            {head('Att godkänna', toApprove.length, <Btn onClick={() => setApproving(toApprove)}>{toApprove.length === 1 ? 'Godkänn' : `Godkänn alla (${toApprove.length})`}</Btn>)}
            <Table rows={toApprove} rowKey={(r) => r.id} cols={cols(false, true)} />
          </section>
        )}
        {toSign.length > 0 && (
          <section className="pa-paysec">
            {head(
              'Att signera',
              toSign.length,
              toSign.length > 1 && (
                <button type="button" className="pa-qlink" onClick={() => (sel.allSelected ? sel.clear() : sel.selectAll())}>
                  {sel.allSelected ? 'Rensa' : `Välj alla (${toSign.length})`}
                </button>
              ),
            )}
            <Table
              rows={toSign}
              rowKey={(r) => r.id}
              cols={cols(true, true)}
              onRow={(r) => sel.toggle(r.id)}
              select={{ sel, can: () => true, label: () => 'Välj betalning för signering', reveal: false }}
            />
          </section>
        )}
        {planned.length > 0 && (
          <section className="pa-paysec">
            {head('Planerade', planned.length)}
            <Table rows={planned} rowKey={(r) => r.id} cols={cols(true, true)} foot={sumFoot} />
          </section>
        )}
        {paid.length > 0 && (
          <section className="pa-paysec">
            {head('Betalda', paid.length)}
            <Table rows={paid} rowKey={(r) => r.id} cols={cols(true, false)} limit={25} />
          </section>
        )}
        {closed.length > 0 && (
          <section className="pa-paysec">
            {head('Avslutade', closed.length)}
            <Table rows={closed} rowKey={(r) => r.id} cols={cols(true, false)} />
          </section>
        )}
        {/* Betalfiler, as the app's Betalningar ends: where the files for the internet bank are. */}
        <section className="pa-filesnote">
          <h2>Betalfiler</h2>
          <p>
            Betalningar som laddas upp som fil i internetbanken (pain.001) skapas från Leverantörsfakturor och finns under Betalfiler.{' '}
            <Link href="/supplier-invoices/payment-files" className="pa-qlink">Öppna betalfiler</Link>
          </p>
        </section>
      </div>
      <BulkBar sel={sel} label={(n) => (n === 1 ? 'betalning vald' : 'betalningar valda')}>
        <Btn onClick={() => setRequesting(picked)}>Be någon annan signera</Btn>
        <Btn kind="primary" onClick={() => setSigning(picked)}>
          {picked.length === 1 ? 'Signera betalningen' : `Signera ${picked.length} betalningar`}
        </Btn>
      </BulkBar>
      {approving && (
        <ApproveDialog
          rows={approving}
          onClose={() => setApproving(null)}
          onDone={(then) => {
            const ids = approving.map((r) => r.id)
            act.approvePayments(ids)
            setApproving(null)
            if (then === 'request') setRequesting(approving.map((r) => ({ ...r, status: 'approved' })))
            else toast(ids.length === 1 ? 'Betalningen är godkänd' : `${ids.length} betalningar är godkända`, 'De ligger under Att signera.')
          }}
        />
      )}
      {signing && (
        <SignDialog
          rows={signing}
          onSigned={() => {
            act.signPayments(signing.map((r) => r.id))
            sel.deselect(signing.map((r) => r.id))
          }}
          onClose={() => setSigning(null)}
        />
      )}
      {requesting && <LinkDialog rows={requesting} onClose={() => setRequesting(null)} />}
      {adding === 'manual' && <ManualPaymentDialog onClose={() => setAdding(null)} />}
      {adding === 'skv' && <SkvPaymentDialog onClose={() => setAdding(null)} />}
      <Dialog
        open={!!cancelling}
        onClose={() => setCancelling(null)}
        narrow
        title="Avbryt betalningen?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setCancelling(null)}>Behåll</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                if (!cancelling) return
                act.cancelPayment(cancelling.id)
                sel.deselect([cancelling.id])
                setCancelling(null)
                toast('Betalningen är avbruten')
              }}
            >
              Avbryt betalningen
            </Btn>
          </>
        }
      >
        {cancelling && (
          <p>
            {cancelling.status === 'accepted'
              ? `Banken ombeds återkalla ${cancelling.name}, ${cancelling.ref}. Betalningen avbryts bara om banken bekräftar det.`
              : `${cancelling.name}, ${cancelling.ref} tas bort från betalningarna. ${cancelling.kind === 'sinv' ? 'Fakturan' : 'Utläggen'} kan betalas igen senare.`}
          </p>
        )}
      </Dialog>
    </Page>
  )
}

/** The payments of a dialog: name and amount on a line, the account under it. */
function PayList({ rows }: { rows: PayRow[] }) {
  return (
    <ul className="pa-paylist">
      {rows.map((r) => (
        <li key={r.id}>
          <div>
            <span className="pa-paylist-name">
              {r.name} <span className="pa-muted">· {r.ref}</span>
            </span>
            <span className="pa-num">{kr(r.amount)}</span>
          </div>
          <p>
            {r.to} · {r.date}
          </p>
        </li>
      ))}
    </ul>
  )
}

/** Godkänn, as the app's ApprovePaymentOrdersDialog: what is approved, then Godkänn or Godkänn och be någon annan signera. */
function ApproveDialog({ rows, onClose, onDone }: { rows: PayRow[]; onClose: () => void; onDone: (then: 'close' | 'request') => void }) {
  const total = rows.reduce((x, r) => x + r.amount, 0)
  return (
    <Dialog
      open
      onClose={onClose}
      title={rows.length === 1 ? 'Godkänn betalningen' : `Godkänn ${rows.length} betalningar`}
      foot={
        <>
          <Btn onClick={onClose}>Avbryt</Btn>
          <Btn onClick={() => onDone('request')}>Godkänn och be någon annan signera</Btn>
          <Btn kind="primary" onClick={() => onDone('close')}>
            {rows.length === 1 ? 'Godkänn betalningen' : `Godkänn ${rows.length} betalningar`}
          </Btn>
        </>
      }
    >
      <p className="pa-muted" style={{ marginTop: -4, marginBottom: 10 }}>
        Totalt {kr(total)}. Godkända betalningar signeras sedan med BankID; ingenting skickas till banken förrän då.
      </p>
      <PayList rows={rows} />
    </Dialog>
  )
}

/**
 * Signera betalningarna, as the app's SignPaymentOrdersDialog and its BankID flow: the method, the
 * code to scan (or BankID on this device), then Betalningarna är skickade with each one's status.
 * The demo signs by itself after a moment.
 */
function SignDialog({ rows, onSigned, onClose, start = 'pick' }: { rows: PayRow[]; onSigned: () => void; onClose: () => void; start?: 'pick' | 'qr' }) {
  const [step, setStep] = useState<'pick' | 'qr' | 'device' | 'done'>(start)
  const [left, setLeft] = useState(30)
  const signed = useRef(false)
  const total = rows.reduce((x, r) => x + r.amount, 0)
  useEffect(() => {
    if (step !== 'qr' && step !== 'device') return
    const tick = window.setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000)
    const done = window.setTimeout(() => {
      if (signed.current) return
      signed.current = true
      onSigned()
      setStep('done')
    }, 2600)
    return () => {
      window.clearInterval(tick)
      window.clearTimeout(done)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])
  return (
    <Dialog
      open
      onClose={onClose}
      title={step === 'done' ? 'Betalningarna är skickade' : 'Signera betalningarna'}
      foot={
        step === 'pick' ? (
          <>
            <Btn kind="ghost" onClick={onClose}>Stäng</Btn>
            <Btn onClick={() => setStep('device')}>BankID på den här enheten</Btn>
            <Btn kind="primary" onClick={() => setStep('qr')}>Signera med BankID</Btn>
          </>
        ) : (
          <Btn kind={step === 'done' ? 'primary' : 'ghost'} onClick={onClose}>Stäng</Btn>
        )
      }
    >
      {step === 'pick' && (
        <div className="pa-cbody">
          <p className="pa-muted">Signering med BankID hos {COMPANY.bank}</p>
          <p>{countText(rows.length)} om totalt {kr(total)} signeras med en BankID-signering.</p>
          <PayList rows={rows} />
        </div>
      )}
      {step === 'qr' && (
        <div className="pa-cbody pa-signqr" role="status">
          <QrBox />
          <p>Öppna BankID-appen och skanna QR-koden.</p>
          <p className="pa-muted pa-xs">QR-koden gäller i cirka {left} sekunder till.</p>
          <p className="pa-muted pa-xs">Demoföretaget signerar utan BankID.</p>
        </div>
      )}
      {step === 'device' && (
        <div className="pa-cbody" role="status">
          <p>Öppna BankID på den här enheten för att signera.</p>
          <p className="pa-muted pa-xs">Demoföretaget signerar utan BankID.</p>
        </div>
      )}
      {step === 'done' && (
        <div className="pa-cbody">
          <ul className="pa-paylist">
            {rows.map((r) => (
              <li key={r.id}>
                <div>
                  <span className="pa-paylist-name">
                    {r.name} <span className="pa-muted">· {r.ref}</span>
                  </span>
                  <span className="pa-paydone">
                    <span className="pa-muted">{r.date <= TODAY ? 'I betalning' : 'Planerad'}</span>
                    <span className="pa-num">{kr(r.amount)}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <p className="pa-muted">Betalningarna bokförs när dragningen syns på kontot.</p>
        </div>
      )}
    </Dialog>
  )
}

/**
 * Be någon annan signera, as the app's RequestSigningLinkDialog: an address to mail the link to (or
 * copy it), an optional message; then the link itself with Kopiera. The link opens the signing of
 * these payments on Betalningar.
 */
export function LinkDialog({ rows, onClose }: { rows: PayRow[]; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [made, setMade] = useState<null | 'sent' | 'created'>(null)
  const total = rows.reduce((x, r) => x + r.amount, 0)
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const url = `${window.location.origin}${PAGE_BASE}/app/payments?signera=${rows.map((r) => r.id).join(',')}`
  const make = (how: 'sent' | 'created') => {
    act.linkPayments(
      rows.map((r) => r.id),
      { email: email.trim(), note: note.trim() || undefined, at: new Date().toISOString().slice(0, 16) },
    )
    setMade(how)
  }
  const copy = async () => {
    const ok = await copyText(url)
    toast(ok ? 'Länken är kopierad' : 'Länken kunde inte kopieras', undefined, ok ? undefined : { bad: true })
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title="Be någon annan signera"
      foot={
        made ? (
          <Btn kind="primary" onClick={onClose}>Stäng</Btn>
        ) : (
          <>
            <Btn onClick={onClose}>Avbryt</Btn>
            <Btn
              onClick={async () => {
                make('created')
                await copy()
              }}
            >
              Kopiera länk
            </Btn>
            <Btn kind="primary" disabled={!valid} onClick={() => make('sent')}>
              Skicka länk
            </Btn>
          </>
        )
      }
    >
      <p className="pa-muted" style={{ marginTop: -4, marginBottom: 12 }}>
        {countText(rows.length)} om totalt {kr(total)}. Den du skickar länken till granskar och signerar med BankID utan att logga in i Bokföring.ai.
      </p>
      {made ? (
        <div className="pa-cbody">
          <p>{made === 'sent' ? `Länken är skickad till ${email.trim()}.` : 'Länken är skapad. Skicka den till den som ska signera.'}</p>
          <Field label="Signeringslänk">
            <div className="pa-signlinkrow">
              <input className="pa-input pa-mono" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
              <Btn onClick={copy}>Kopiera</Btn>
            </div>
          </Field>
        </div>
      ) : (
        <div className={cx('pa-form')} style={{ gap: 14 }}>
          <Field label="E-post till den som ska signera" hint="Vi mejlar länken. Du kan också kopiera länken och skicka den själv.">
            <input className="pa-input" type="email" placeholder="namn@foretaget.se" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Meddelande (valfritt)">
            <textarea className="pa-input" rows={3} maxLength={500} placeholder="Till exempel: Leverantörsbetalningarna för oktober." value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <p className="pa-muted pa-xs">Länken gäller i 72 timmar och bara för de här betalningarna. Inget betalas förrän den som får länken har signerat.</p>
        </div>
      )}
    </Dialog>
  )
}

/** The account a payment is made from: with one account a line, as the app's PaymentAccountPicker. */
function PayFrom() {
  return (
    <p className="pa-payfrom">
      <span className="pa-muted">Från</span>
      <Icon name="buildingLibrary" />
      <span style={{ fontWeight: 500 }}>1930 Företagskonto</span>
      <span className="pa-muted pa-num">SE00 0000 0000 0000 0000 0000</span>
    </p>
  )
}

/** "14 december 2026", as the app's formatDateLong. */
const dateLong = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`

/** "1 234,56" or "2340" as a number of kronor, or NaN. */
const amountOf = (t: string) => Number(t.replace(/\s/g, '').replace(',', '.'))

/** What Bokförs mot offers, as the app's manual-counter-account: balance sheet accounts other than the
 *  bank's, the customer and supplier ledgers, moms and the skattekonto's tax accounts. */
const COUNTER = Object.keys(ACCOUNTS).filter(
  (a) => /^[12]/.test(a) && !/^19/.test(a) && !/^26/.test(a) && !['1510', '1513', '1630', '2440', '2510', '2512', '2514', '2518', '2710', '2730', '2731', '2099', '2069'].includes(a),
)

/**
 * Ny betalning, as the app's NewManualPaymentDialog: a payment that is no supplier invoice's (a loan,
 * a dividend, a debt already booked). It is made as a draft under Att godkänna, approved and signed
 * there like the others.
 */
function ManualPaymentDialog({ onClose }: { onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const earliest = nextBankDay(addDays(TODAY, 1))
  const [f, setF] = useState({ name: '', kind: 'bank' as 'bank' | 'bg' | 'pg', clearing: '', account: '', giro: '', amount: '', msg: '', day: earliest, counter: '' })
  const amount = amountOf(f.amount)
  const amountBad = f.amount.trim() !== '' && !(amount > 0)
  const ready = f.name.trim() && (f.kind === 'bank' ? f.clearing.trim() && f.account.trim() : f.giro.trim()) && amount > 0 && f.msg.trim() && f.counter
  const create = () => {
    const day = f.day < earliest ? earliest : nextBankDay(f.day)
    const to = f.kind === 'bank' ? `Bankkonto ${f.clearing.trim()}-${f.account.trim()}` : `${f.kind === 'bg' ? 'Bankgiro' : 'Plusgiro'} ${f.giro.trim()}`
    act.createPayment({ payee: { name: f.name.trim(), to, ref: f.msg.trim(), counter: f.counter, kind: 'manual' }, date: day, amount: Math.round(amount * 100) / 100 }, 'draft')
    toast('Betalningen är skapad', `Den ligger under Att godkänna.${day !== f.day ? ` Betaldagen flyttades till ${day}, nästa bankdag.` : ''}`)
    onClose()
  }
  const row = (label: string, id: string, field: React.ReactNode) => (
    <div className="pa-mpay-row">
      <label htmlFor={id}>{label}</label>
      {field}
    </div>
  )
  return (
    <Dialog
      open
      onClose={onClose}
      title="Ny betalning"
      foot={
        <>
          <Btn onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={!ready} onClick={create}>Skapa betalning</Btn>
        </>
      }
    >
      <p className="pa-muted" style={{ marginTop: -4, marginBottom: 12 }}>
        En betalning utan leverantörsfaktura, till exempel återbetalning av ett lån, en utdelning eller ett utlägg som redan är bokfört som skuld.
      </p>
      <PayFrom />
      <div className="pa-mpay">
        {row('Mottagare', 'mp-name', <input id="mp-name" className="pa-input" maxLength={70} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />)}
        {row(
          'Till',
          'mp-kind',
          <select id="mp-kind" className="pa-select" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as typeof f.kind })}>
            <option value="bank">Bankkonto</option>
            <option value="bg">Bankgiro</option>
            <option value="pg">Plusgiro</option>
          </select>,
        )}
        {f.kind === 'bank' ? (
          <>
            {row('Clearingnummer', 'mp-clr', <input id="mp-clr" className="pa-input pa-num" inputMode="numeric" value={f.clearing} onChange={(e) => setF({ ...f, clearing: e.target.value })} />)}
            {row('Kontonummer', 'mp-acc', <input id="mp-acc" className="pa-input pa-num" inputMode="numeric" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value })} />)}
          </>
        ) : (
          row(f.kind === 'bg' ? 'Bankgironummer' : 'Plusgironummer', 'mp-giro', <input id="mp-giro" className="pa-input pa-num" inputMode="numeric" value={f.giro} onChange={(e) => setF({ ...f, giro: e.target.value })} />)
        )}
        {row('Belopp (kr)', 'mp-amt', <input id="mp-amt" className="pa-input pa-num" inputMode="decimal" style={{ textAlign: 'right' }} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />)}
        {row('Meddelande', 'mp-msg', <input id="mp-msg" className="pa-input" maxLength={25} value={f.msg} onChange={(e) => setF({ ...f, msg: e.target.value })} />)}
        {row('Betaldag', 'mp-day', <input id="mp-day" className="pa-input pa-num" type="date" min={earliest} value={f.day} onChange={(e) => setF({ ...f, day: e.target.value || earliest })} />)}
        {row(
          'Bokförs mot',
          'mp-ctr',
          <select id="mp-ctr" className="pa-select" value={f.counter} onChange={(e) => setF({ ...f, counter: e.target.value })}>
            <option value="" disabled>
              Välj konto
            </option>
            {COUNTER.map((a) => (
              <option key={a} value={a}>
                {accLabel(a)}
              </option>
            ))}
          </select>,
        )}
      </div>
      {amountBad && <p className="pa-err" style={{ marginTop: 8 }}>Ange ett belopp över noll.</p>}
      <p className="pa-muted pa-xs" style={{ marginTop: 12 }}>Välj kontot som betalningen reglerar, till exempel lånet eller skulden. Det bokförs utan moms när banken har dragit pengarna.</p>
      <p className="pa-muted pa-xs" style={{ marginTop: 6 }}>Betalningen hamnar under Att godkänna. Där godkänns den och signeras med BankID som andra betalningar.</p>
    </Dialog>
  )
}

/**
 * Betala in till Skatteverket, as the app's PaySkattekontoViaBankDialog: bankgiro 5050-1055 with the
 * company's OCR, the shortfall for the next draw suggested (nothing when the saldo covers it), the
 * last bank day before the draw. Signing approves and signs in one step; closed unsigned, the payment
 * waits under Att signera.
 */
function SkvPaymentDialog({ onClose }: { onClose: () => void }) {
  const { books: b, act } = useStore()
  const { saldo, next, upcoming } = skattekontoNow(b)
  const charge = -upcoming.reduce((x, u) => x + u.amount, 0)
  const onTheWay = b.payOrders.filter((o) => o.payee?.kind === 'skv' && o.status !== 'cancelled').reduce((x, o) => x + o.amount, 0)
  const missing = Math.max(0, Math.round((charge - saldo - onTheWay) * 100) / 100)
  const earliest = nextBankDay(addDays(TODAY, 1))
  // The last bank day before the draw, never before the next bank day.
  let before = addDays(next, -1)
  while (nextBankDay(before) !== before) before = addDays(before, -1)
  const [amountText, setAmountText] = useState(missing > 0 ? num(missing) : '')
  const [day, setDay] = useState(before < earliest ? earliest : before)
  const [signing, setSigning] = useState<PayRow[] | null>(null)
  const amount = amountOf(amountText.replace(/,(?=\d{3}\b)/g, ''))
  const bad = amountText.trim() !== '' && !(amount > 0)
  const late = amount > 0 && upcoming.length > 0 && day >= next
  const sign = () => {
    const id = act.createPayment({ payee: { name: 'Skatteverket', to: 'Bankgiro 5050-1055', ref: 'OCR 1600000000000', kind: 'skv' }, date: day, amount }, 'approved')
    if (id) setSigning([{ id, kind: 'sinv', name: 'Skatteverket', ref: 'OCR 1600000000000', to: 'Bankgiro 5050-1055', date: day, amount, status: 'approved' }])
  }
  if (signing) return <SignDialog rows={signing} start="qr" onSigned={() => act.signPayments(signing.map((r) => r.id))} onClose={onClose} />
  return (
    <Dialog
      open
      onClose={onClose}
      title="Betala in till Skatteverket"
      foot={
        <>
          <Btn onClick={onClose}>Avbryt</Btn>
          {amount > 0 && <Btn kind="primary" onClick={sign}>Signera betalningen med BankID</Btn>}
        </>
      }
    >
      <PayFrom />
      <p className="pa-muted" style={{ margin: '4px 0 12px' }}>Pengarna går till bankgiro 5050-1055 med ert OCR-nummer.</p>
      <div className="pa-mpay">
        <div className="pa-mpay-row">
          <label htmlFor="skv-ocr">OCR-nummer</label>
          <input id="skv-ocr" className="pa-input pa-num" readOnly value="1600000000000" />
        </div>
        <div className="pa-mpay-row">
          <label htmlFor="skv-amt">Belopp</label>
          <input id="skv-amt" className="pa-input pa-num" inputMode="decimal" style={{ textAlign: 'right', maxWidth: 160 }} value={amountText} onChange={(e) => setAmountText(e.target.value)} />
        </div>
        <div className="pa-mpay-row">
          <label htmlFor="skv-day">Betalningsdag</label>
          <input id="skv-day" className="pa-input pa-num" type="date" min={earliest} value={day} onChange={(e) => setDay(e.target.value || earliest)} />
        </div>
      </div>
      {bad && <p className="pa-err" style={{ marginTop: 8 }}>Ange ett belopp över noll.</p>}
      {missing > 0 ? (
        <p className="pa-muted pa-xs" style={{ marginTop: 10 }}>
          Dragningen {dateLong(next)} är {kr(charge)}. På skattekontot saknas {kr(missing)}.
        </p>
      ) : (
        !amountText.trim() && <p className="pa-muted pa-xs" style={{ marginTop: 10 }}>Det finns inget att betala in just nu. Ange ett belopp om du vill betala in ändå.</p>
      )}
      {late && (
        <div style={{ marginTop: 10 }}>
          <AttnLine>Betalningsdagen är samma dag som dragningen {dateLong(next)} eller senare. Skatteverket tar ut kostnadsränta på det som saknas på skattekontot.</AttnLine>
        </div>
      )}
      <p className="pa-muted pa-xs" style={{ marginTop: 10 }}>Du godkänner och signerar i ett steg. Bankraden bokför du som vanligt när den kommer.</p>
    </Dialog>
  )
}

// Kreditering, as the app's: Skapa kreditfaktura on a sent, overdue or paid invoice opens Kreditera
// (/invoices/:id/credit, the whole invoice with its rows negated), which makes a kreditfaktura KR-<no>
// as a draft or issues it at once; its own page sends it, removes the draft or registers a refund; and
// Ångra kreditering on the credited invoice makes the kreditfaktura's verifikat void with a storno. A
// file of its own: fetched while the demo is idle, and at once on its pages.
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { Icon, type IconName } from '../icons'
import { TODAY, type Invoice, type Line } from '../model'
import { invNo, invStatus, invTitle, isUnsent, useStore, type Books } from '../store'
import { Btn, Dialog, Empty, Field, KV, Menu, Page, Section, useToast } from '../ui'
import { dateText, daysBetween, kr, num } from '../format'
import { bookingMode, saleLines } from './invkit'
import { VoucherTable } from './invsend'
import { EditorPanes, InvoiceStatus, LinesTable, Preview, printInvoice, usePane } from './sales'

type How = 'email' | 'manual' | 'create'

/** Whether an invoice can be credited, as the app's: sent, overdue or paid, ours, and with no
 *  kreditfaktura yet (an undone one ends it). */
export function canCredit(b: Pick<Books, 'invoices'>, o: Invoice): boolean {
  return !o.self && !o.credit && !o.creditUndone && (o.state === 'sent' || o.state === 'paid') && !isUnsent(o) && !b.invoices.some((x) => x.credit?.of === o.id && !x.credit.undone)
}

/** The original's status in words, as the list writes it. */
function statusWords(o: Invoice): string {
  const s = invStatus(o)
  return s === 'paid' ? `Betald ${o.paid ?? ''}`.trim() : s === 'overdue' ? `Förfallen ${-daysBetween(TODAY, o.due)} dgr` : 'Skickad'
}

/** What issuing books: the original's sale reversed (3001 and 2611 against 1510), or nothing when the
 *  original was never booked (kontantmetoden and unpaid). first: the original is booked before it. */
function reversalOf(b: Books, o: Invoice): { lines: Line[] | null; first: boolean } {
  const cash = bookingMode(b) === 'cash'
  if (cash && !o.v && o.state !== 'paid') return { lines: null, first: false }
  return { lines: saleLines(o).map((l) => ({ a: l.a, d: l.c, c: l.d })), first: !o.v && !cash }
}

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

// ---------------------------------------------------------------- Kreditera

export function CreditPage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const o = b.invoices.find((i) => i.id === id)
  const [reason, setReason] = useState(o ? `Krediterar faktura ${invNo(o)}` : '')
  const [confirm, setConfirm] = useState<How | null>(null)
  const [pane, paneSwitch] = usePane()
  const ok = !!o && canCredit(b, o)
  useEffect(() => {
    if (o && !ok) {
      toast('Kan inte krediteras', 'Endast skickade, betalda eller förfallna fakturor kan krediteras', { bad: true })
      navigate(`/invoices/${o.id}`, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (!o)
    return (
      <Page title="Kreditera" parent={{ label: 'Fakturor', href: '/invoices' }}>
        <Empty icon="documentText" title="Kunde inte ladda faktura">
          <Btn href="/invoices">Till fakturorna</Btn>
        </Empty>
      </Page>
    )
  const c = b.customers.find((x) => x.id === o.cust)
  const no = `KR-${invNo(o)}`
  const lines = o.lines.map((l) => ({ ...l, qty: -l.qty }))
  const rev = reversalOf(b, o)
  const books = !!rev.lines
  const way: 'email' | 'manual' = c?.email ? 'email' : 'manual'
  const label = (how: How) =>
    how === 'create' ? 'Skapa utan att skicka' : how === 'email' ? (books ? 'Skicka och bokför' : 'Skicka') : books ? 'Markera som skickad, bokför och ladda ner' : 'Markera som skickad och ladda ner'
  const rates = [...new Set(o.lines.map((l) => l.vat))].sort((x, y) => y - x)
  const vatAt = (r: number) => -o.lines.filter((l) => l.vat === r).reduce((t, l) => t + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
  const go = (how: How) => {
    setConfirm(null)
    const r = act.createCredit(o.id, reason)
    if (!r) return toast('Kunde inte skapa kreditfaktura', undefined, { bad: true })
    if (how === 'create') toast('Kreditfaktura skapad', `Kreditfaktura ${r.no} har skapats som utkast.`)
    else {
      act.issueCredit(r.id, how)
      if (how === 'manual') printInvoice(r.id)
      toast(how === 'email' ? (books ? 'Skickad och bokförd' : 'Skickad') : books ? 'Markerad som skickad och bokförd' : 'Markerad som skickad')
    }
    navigate(`/invoices/${r.id}`)
  }
  return (
    <Page
      editor
      title="Kreditera"
      parent={{ label: `Faktura ${invNo(o)}`, href: `/invoices/${o.id}` }}
      help="Alla belopp blir negativa. Originalfakturan markeras som krediterad först när kreditfakturan skickas eller markeras som skickad. Bokföringen hanteras då enligt företagets valda bokföringsmetod."
      meta={<span className="pa-recfacts">Kreditfaktura {no}</span>}
      actions={
        <>
        {paneSwitch}
        <span className="pa-split">
          <Btn kind="primary" size="tb" icon="paperAirplane" disabled={!ok} onClick={() => setConfirm(way)}>
            {label(way)}
          </Btn>
          <Menu
            label="Fler sätt att skicka och spara"
            className="pa-btn is-primary is-tb"
            align="end"
            disabled={!ok}
            trigger={<Icon name="chevronDown" />}
            items={[
              { label: 'Skicka via e-post', icon: 'paperAirplane', on: way === 'email', disabled: !c?.email, sub: c?.email ? undefined : 'Kunden saknar e-postadress.', onSelect: () => setConfirm('email') },
              { label: 'Markera som skickad och ladda ner', icon: 'paperAirplane', on: way === 'manual', onSelect: () => setConfirm('manual') },
              'sep',
              { label: 'Skapa utan att skicka', icon: 'documentText', onSelect: () => setConfirm('create') },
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
          <p className="pa-muted">
            Krediterar hela faktura {invNo(o)} · {o.date} · {kr(o.total)} · {statusWords(o)}
          </p>
          <Section title="Kund">
            <div className="pa-card pa-card-pad">
              <p className="pa-strong">{c?.name ?? b.custName(o.cust)}</p>
              <p className="pa-xs pa-muted">{[c?.org, c?.city, c?.email].filter(Boolean).join(' · ')}</p>
            </div>
            <p className="pa-xs pa-muted" style={{ marginTop: 8 }}>Datum {TODAY} · SEK · svenska</p>
          </Section>
          <Section title="Rader">
            <div className="pa-tablewrap">
              <table className="pa-table">
                <thead>
                  <tr>
                    <th>Beskrivning</th>
                    <th className="is-r">Antal</th>
                    <th className="is-r">à-pris</th>
                    <th className="is-r">Summa</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l, i) => (
                    <tr key={i}>
                      <td className="is-strong">{l.text}</td>
                      <td className="is-r pa-num">{num(l.qty)}</td>
                      <td className="is-r pa-num">{num(l.price)}</td>
                      <td className="is-r pa-num">{num(Math.round(l.qty * l.price))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display: 'grid', justifyContent: 'end', gap: 4, marginTop: 10, textAlign: 'right' }}>
              <p className="pa-muted">Delsumma <span className="pa-num" style={{ marginLeft: 12 }}>{num(-o.net)}</span></p>
              {rates.map((r) => (
                <p key={r} className="pa-muted">Moms ({r}%) <span className="pa-num" style={{ marginLeft: 12 }}>{num(vatAt(r))}</span></p>
              ))}
              <p className="pa-strong" style={{ fontSize: 18 }}>Att kreditera <span className="pa-num" style={{ marginLeft: 12 }}>{kr(-o.total)}</span></p>
            </div>
          </Section>
          <Section title="Anledning" action={<span className="pa-xs pa-muted">Visas på kreditfakturan</span>}>
            <Field label="Anledning">
              <textarea className="pa-textarea" value={reason} placeholder="T.ex. Felaktig fakturering, returnerade varor..." onChange={(e) => setReason(e.target.value)} />
            </Field>
          </Section>
        </div>
        }
        preview={<Preview cust={c} date={TODAY} due={TODAY} lines={lines} net={-o.net} vat={-o.vat} no={no} note={reason} credit={no} creditRef={invNo(o)} ourRef={o.ourRef} yourRef={o.yourRef ?? c?.ref} />}
      />
      <Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm === 'email' ? `Skicka kreditfaktura ${no} till ${c?.name ?? 'kunden'}?` : confirm === 'manual' ? `Markera kreditfaktura ${no} som skickad?` : `Skapa kreditfaktura ${no}?`}
        enter={() => confirm && go(confirm)}
        enterAll="primary"
        foot={
          <>
            {confirm === 'create' ? (
              <p className="pa-consequence">Inget skickas och inget bokförs nu. Du skickar den från dess sida.</p>
            ) : !books ? (
              <p className="pa-consequence">Ingen verifikation: originalfakturan är inte bokförd (kontantmetoden), så det finns inget att vända.</p>
            ) : null}
            <Btn kind="ghost" onClick={() => setConfirm(null)}>Avbryt</Btn>
            <Btn kind="primary" onClick={() => confirm && go(confirm)}>{confirm ? label(confirm) : ''}</Btn>
          </>
        }
      >
        <div className="pa-sendbody">
          <Facts
            rows={[
              ...(confirm === 'email' ? [['Till', `${c?.email ?? ''}, med PDF`] as [string, ReactNode]] : []),
              ...(confirm === 'manual' ? [['Utskick', 'Du skickar själv. PDF:en laddas ner.'] as [string, ReactNode]] : []),
              ['Nummer', no],
              ['Att kreditera', kr(-o.total)],
            ]}
          />
          {confirm !== 'create' && rev.lines && (
            <section className="pa-sendv-wrap" aria-label={`Verifikation som bokförs ${TODAY}`}>
              <p className="pa-sendlabel">Verifikation som bokförs {TODAY}</p>
              <VoucherTable lines={rev.lines} />
              {rev.first && <p className="pa-xs pa-muted" style={{ marginTop: 6 }}>Bokförs först, på sitt fakturadatum {o.date}, eftersom den inte är bokförd än. Sedan bokförs krediteringen.</p>}
            </section>
          )}
        </div>
      </Dialog>
    </Page>
  )
}

// ---------------------------------------------------------------- a kreditfaktura's page

export function CreditNotePage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [sendHow, setSendHow] = useState<'email' | 'manual' | null>(null)
  const [remove, setRemove] = useState(false)
  const [refund, setRefund] = useState(false)
  const k = b.invoices.find((i) => i.id === id)
  const o = k?.credit ? b.invoices.find((i) => i.id === k.credit!.of) : undefined
  if (!k || !k.credit || !o) return null
  const cr = k.credit
  const c = b.customers.find((x) => x.id === k.cust)
  const mailable = !!c?.email
  const draft = !k.sentAt && !cr.undone
  const rev = reversalOf(b, o)
  const books = draft ? !!rev.lines : !!k.v
  const v = b.voucher(k.v)
  const refundable = !draft && !cr.undone && !!k.v && !cr.refund && (o.before === 'paid' || !!o.paid)
  const sendLabel = (how: 'email' | 'manual') => (how === 'email' ? (books ? 'Skicka via e-post och bokför' : 'Skicka via e-post') : books ? 'Markera som skickad och bokför' : 'Markera som skickad')
  type A = { label: string; icon?: IconName; run: () => void }
  const outline: A[] = [{ label: 'Förhandsgranska', icon: 'eye', run: () => printInvoice(k.id, false) }]
  const primary: A | null = draft ? { label: sendLabel(mailable ? 'email' : 'manual'), icon: 'paperAirplane', run: () => setSendHow(mailable ? 'email' : 'manual') } : refundable ? { label: 'Registrera återbetalning', run: () => setRefund(true) } : null
  return (
    <Page
      title={invTitle(k)}
      parent={{ label: 'Fakturor', href: '/invoices' }}
      meta={<InvoiceStatus i={k} />}
      actions={
        <>
          {outline.map((a) => (
            <Btn key={a.label} size="tb" icon={a.icon} className="pa-hide-phone" onClick={a.run}>{a.label}</Btn>
          ))}
          {primary && <Btn kind="primary" size="tb" icon={primary.icon} onClick={primary.run}>{primary.label}</Btn>}
          <Menu
            label="Fler alternativ"
            className="pa-btn is-ghost is-icon is-tb"
            align="end"
            trigger={<Icon name="ellipsisHorizontal" />}
            items={[
              { label: 'Förhandsgranska', icon: 'eye', onSelect: () => printInvoice(k.id, false) },
              { label: 'Ladda ner PDF', icon: 'arrowDownTray', onSelect: () => printInvoice(k.id) },
              ...(draft && mailable ? [{ label: sendLabel('manual'), icon: 'paperAirplane' as const, sub: 'Använd om du redan skickat fakturan på annat sätt (post, annat system)', onSelect: () => setSendHow('manual') }] : []),
              ...(v ? [{ label: 'Visa verifikation', icon: 'bookOpen' as const, href: `/bookkeeping/${v.id}` }] : []),
              ...(draft ? ['sep' as const, { label: 'Ta bort kreditutkast', icon: 'trash' as const, danger: true, onSelect: () => setRemove(true) }] : []),
            ]}
          />
        </>
      }
    >
      <div className="pa-stack">
        <section style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h2 className="pa-h">{b.custName(k.cust)}</h2>
            <p className="pa-muted">
              Skapad {dateText(k.date)}
              {k.sentAt && ` · Skickad ${dateText(k.sentAt)}`}
            </p>
          </div>
          <p className="pa-display pa-neg" style={{ fontSize: 32, lineHeight: '40px' }}>{kr(k.total)}</p>
        </section>
        <div className="pa-two">
          <div className="pa-stack">
            <Section title="Fakturarader">
              <LinesTable lines={k.lines} net={k.net} vat={k.vat} total={k.total} totalLabel="Att kreditera" />
            </Section>
            {k.note && (
              <Section title="Anteckningar">
                <p style={{ whiteSpace: 'pre-wrap' }}>{k.note}</p>
              </Section>
            )}
          </div>
          <div className="pa-stack">
            <Section title="Kund">
              <KV left rows={[['Namn', c?.name ?? ''], ['Org.nr', c?.org ?? ''], ['E-post', c?.email ?? ''], ['Ort', c?.city ?? '']]} />
            </Section>
            <Section title="Detaljer">
              <KV
                left
                rows={[
                  ['Fakturadatum', k.date],
                  ['Valuta', 'SEK'],
                  ['Krediterar', <Link key="o" href={`/invoices/${o.id}`} className="pa-link">Faktura {invNo(o)}</Link>],
                  ['Bokföring', v ? <Link key="v" href={`/bookkeeping/${v.id}`} className="pa-link">Visa verifikation V{v.no}</Link> : draft ? 'Bokförs när den skickas' : 'Ingen verifikation'],
                  ...(cr.refund ? [['Återbetalt', `${kr(-k.total)} · ${cr.refund.date}`] as [string, ReactNode]] : []),
                ]}
              />
            </Section>
          </div>
        </div>
      </div>
      {sendHow && <CreditSendDialog k={k} o={o} how={sendHow} onClose={() => setSendHow(null)} />}
      <Dialog
        open={remove}
        onClose={() => setRemove(false)}
        title="Ta bort kreditutkast?"
        narrow
        foot={
          <>
            <Btn kind="ghost" onClick={() => setRemove(false)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                setRemove(false)
                act.removeCreditDraft(k.id)
                toast('Utkast borttaget', 'Utkastet har tagits bort.')
                navigate(`/invoices/${o.id}`)
              }}
            >
              Ta bort utkast
            </Btn>
          </>
        }
      >
        <p>Kreditfakturan har inte utfärdats eller bokförts. Utkastet och dess rader tas bort permanent och kan skapas på nytt.</p>
      </Dialog>
      {refund && <RefundDialog k={k} onClose={() => setRefund(false)} />}
    </Page>
  )
}

/** The kreditfaktura's send step, as the app's SendInvoiceDialog for a credit note. */
function CreditSendDialog({ k, o, how, onClose }: { k: Invoice; o: Invoice; how: 'email' | 'manual'; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const c = b.customers.find((x) => x.id === k.cust)
  const rev = reversalOf(b, o)
  const books = !!rev.lines
  const no = k.credit?.no ?? ''
  const send = () => {
    onClose()
    act.issueCredit(k.id, how)
    if (how === 'email') toast(books ? 'Kreditfaktura skickad och bokförd' : 'Kreditfaktura skickad', `Kreditfakturan har skickats till ${c?.email ?? 'kunden'} och utfärdats.`)
    else
      toast(
        books ? 'Kreditfaktura skickad och bokförd' : 'Kreditfaktura utfärdad',
        books ? 'Kreditfakturan är markerad som skickad och verifikationen har skapats.' : 'Kreditfakturan är markerad som skickad. Kontantmetoden kräver ingen verifikation för en obetald originalfaktura.',
        { label: 'Ladda ner PDF', run: () => printInvoice(k.id) },
      )
  }
  const consequence = how === 'email' ? (books ? `Mejlas till ${c?.email ?? ''} och bokförs.` : `Mejlas till ${c?.email ?? ''}.`) : books ? 'Inget mejlas härifrån. Verifikationen skapas.' : 'Inget mejlas härifrån.'
  const label = how === 'email' ? (books ? 'Skicka och bokför kreditfaktura' : 'Skicka kreditfaktura') : books ? 'Markera som skickad och bokför' : 'Markera som skickad'
  return (
    <Dialog
      open
      onClose={onClose}
      title={how === 'email' ? `Skicka kreditfaktura: ${no}` : `Markera kreditfaktura som skickad: ${no}`}
      enter={send}
      enterAll="primary"
      foot={
        <>
          <p className="pa-consequence">{consequence}</p>
          <Btn kind="ghost" onClick={onClose}>Gör senare</Btn>
          <Btn kind="primary" onClick={send}>{label}</Btn>
        </>
      }
    >
      <div className="pa-sendbody">
        <p className="pa-senddesc">
          {c?.name ?? ''} · <span className="pa-nobr">{kr(k.total)}</span>
        </p>
        {rev.lines ? (
          <section className="pa-sendv-wrap" aria-label={`Det här bokförs den ${TODAY}`}>
            <p className="pa-sendlabel">Det här bokförs den {TODAY}</p>
            <VoucherTable lines={rev.lines} />
          </section>
        ) : (
          <p className="pa-muted">Kontantmetoden: originalfakturan är obetald, så ingen verifikation skapas när kreditfakturan utfärdas.</p>
        )}
      </div>
    </Dialog>
  )
}

/** Registrera återbetalning: the customer's credit paid back, 1510 against the account it left from. */
function RefundDialog({ k, onClose }: { k: Invoice; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [date, setDate] = useState(TODAY)
  const [acc, setAcc] = useState('1930')
  const amount = -k.total
  return (
    <Dialog
      open
      onClose={onClose}
      title="Registrera återbetalning"
      narrow
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!/^\d{4}-\d{2}-\d{2}$/.test(date)}
            onClick={() => {
              onClose()
              if (act.refundCredit(k.id, date, acc)) toast('Återbetalning registrerad', `Återbetalningen på ${k.credit?.no ?? ''} är bokförd: debet 1510, kredit bankkontot.`)
            }}
          >
            Bokför återbetalning
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <p>Kunden har {kr(amount)} tillgodo på kreditfakturan. Ange dagen pengarna betalades tillbaka och kontot de gick ut från.</p>
        <Field label="Återbetalningsdatum">
          <input className="pa-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Betalt från konto">
          <select className="pa-select" value={acc} onChange={(e) => setAcc(e.target.value)}>
            <option value="1930">1930 Företagskonto / affärskonto</option>
          </select>
        </Field>
        <VoucherTable lines={[{ a: '1510', d: amount, c: 0 }, { a: acc, d: 0, c: amount }]} />
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Ångra kreditering

/** On a credited invoice: undo the crediting while the customer has not got the kreditfaktura. */
export function UncreditDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [attest, setAttest] = useState(false)
  const o = b.invoices.find((i) => i.id === id)
  const k = o?.creditedBy ? b.invoices.find((i) => i.id === o.creditedBy) : undefined
  if (!o || !k?.credit) return null
  const cr = k.credit
  const no = invNo(o)
  const v = b.voucher(k.v)
  const emailed = cr.how === 'email'
  const status = o.before === 'paid' ? 'Betald' : 'Skickad'
  const copy = () => {
    const nid = act.saveInvoice({ cust: o.cust, date: TODAY, due: o.due < TODAY ? TODAY : o.due, lines: o.lines, note: o.note, yourRef: o.yourRef })
    onClose()
    toast('Fakturan är kopierad', 'Ett nytt utkast är öppet.')
    navigate(`/invoices/new?id=${nid}`)
  }
  const run = () => {
    onClose()
    if (act.uncredit(o.id)) toast('Kreditering ångrad', `Faktura ${no} är återställd. Kreditfakturan ${cr.no} finns kvar som ångrad.`)
    else toast('Krediteringen kunde inte ångras', undefined, { bad: true })
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Ångra kreditering av faktura ${no}`}
      narrow
      foot={
        emailed ? (
          <>
            <Btn kind="ghost" onClick={onClose}>Stäng</Btn>
            <Btn kind="primary" onClick={copy}>Kopiera faktura</Btn>
          </>
        ) : (
          <>
            <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
            <Btn kind="primary" disabled={!attest} onClick={run}>Ångra kreditering</Btn>
          </>
        )
      }
    >
      <div className="pa-form">
        <p className="pa-muted">En kreditering kan ångras så länge kunden inte har fått kreditfakturan.</p>
        {emailed ? (
          <p>Kreditfakturan har skickats till kunden och kan inte ångras. Skapa en ny faktura som kopia av originalet i stället.</p>
        ) : (
          <>
            <p>
              {v
                ? `Kreditfakturans verifikation V${v.no} makuleras med en rättelsepost (storno) daterad ${v.date}. Kreditfakturan ${cr.no} finns kvar som ångrad, och faktura ${no} får status ${status} igen.`
                : `Kreditfakturans verifikation är redan makulerad, eller så bokfördes ingen, så ingenting bokförs. Kreditfakturan ${cr.no} finns kvar som ångrad, och faktura ${no} får status ${status} igen.`}
            </p>
            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <input type="checkbox" checked={attest} onChange={(e) => setAttest(e.target.checked)} style={{ marginTop: 3 }} />
              <span>
                Jag intygar att kreditfakturan {cr.no} inte har lämnats till kunden
                <span className="pa-xs pa-muted" style={{ display: 'block' }}>Den är markerad som skickad. En kreditfaktura som kunden har fått kan inte ångras: skapa i stället en ny faktura som kopia.</span>
              </span>
            </label>
          </>
        )}
      </div>
    </Dialog>
  )
}

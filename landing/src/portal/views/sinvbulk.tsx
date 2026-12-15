// The supplier invoice list's bulk actions, as the app's (supplier-invoices/page.tsx): Skapa betalfil
// (PaymentFileDialog: a pain.001 file the bank's internet bank takes) and Betala via banken
// (PayViaBankDialog: the payments signed with one BankID signing).
import { useEffect, useRef, useState } from 'react'
import { Link } from 'wouter'
import { COMPANY, TODAY, type SInvoice } from '../model'
import { sinvStatus, useStore, type PayFile } from '../store'
import { AttnLine, Badge, Btn, Dialog, Empty, Page, Table, useToast } from '../ui'
import { addDays, dateText, kr, num } from '../format'
import { bankDay, nextBankDay } from '../vatperiods'
import { saveBlob } from '../xlsx'
import { invoiceAccount } from './invkit'
import { LinkDialog, type PayRow } from './payments'

/** Whether a supplier invoice can be ticked for payment, as the app's: registered, attested or
 *  overdue, unpaid; never one an agent's proposal still holds, and never a paid one. */
export const canPick = (s: SInvoice) => ['attest', 'topay', 'overdue'].includes(sinvStatus(s))

/** "Bankgiro 0000-1021" from the card's "BG 0000-1021". */
const payeeLabel = (pay: string) => pay.replace(/^BG\s+/, 'Bankgiro ').replace(/^PG\s+/, 'Plusgiro ')

/** The day a payment is made: the due date, or the bank day before when it falls on a weekend or a
 *  holiday, at the earliest the next bank day. */
export function payDayOf(due: string): string {
  let d = due
  while (!bankDay(d)) d = addDays(d, -1)
  const earliest = nextBankDay(addDays(TODAY, 1))
  return d < earliest ? earliest : d
}

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const amt = (n: number) => n.toFixed(2)

/** The file: ISO 20022 pain.001.001.03, one payment group per payment day, bankgiro payees as BGNR. */
function pain001(company: { name: string; org: string; iban: string }, lines: { name: string; giro: string; ref: string; date: string; amount: number; id: string }[]): string {
  const stamp = `${TODAY}T${new Date().toTimeString().slice(0, 8)}`
  const msg = `BF${TODAY.replace(/-/g, '')}${Date.now().toString(36).toUpperCase()}`
  const days = [...new Set(lines.map((l) => l.date))].sort()
  const sum = (ls: typeof lines) => amt(ls.reduce((x, l) => x + l.amount, 0))
  const groups = days.map((d, i) => {
    const ls = lines.filter((l) => l.date === d)
    const tx = ls
      .map(
        (l) => `      <CdtTrfTxInf>
        <PmtId><EndToEndId>${esc(l.id)}</EndToEndId></PmtId>
        <Amt><InstdAmt Ccy="SEK">${amt(l.amount)}</InstdAmt></Amt>
        <CdtrAgt><FinInstnId><ClrSysMmbId><ClrSysId><Cd>SESBA</Cd></ClrSysId><MmbId>9900</MmbId></ClrSysMmbId></FinInstnId></CdtrAgt>
        <Cdtr><Nm>${esc(l.name)}</Nm></Cdtr>
        <CdtrAcct><Id><Othr><Id>${esc(l.giro.replace(/\D/g, ''))}</Id><SchmeNm><Prtry>BGNR</Prtry></SchmeNm></Othr></Id></CdtrAcct>
        <RmtInf><Ustrd>${esc(l.ref)}</Ustrd></RmtInf>
      </CdtTrfTxInf>`,
      )
      .join('\n')
    return `    <PmtInf>
      <PmtInfId>${msg}-${i + 1}</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <NbOfTxs>${ls.length}</NbOfTxs>
      <CtrlSum>${sum(ls)}</CtrlSum>
      <PmtTpInf><SvcLvl><Cd>NURG</Cd></SvcLvl><CtgyPurp><Cd>SUPP</Cd></CtgyPurp></PmtTpInf>
      <ReqdExctnDt>${d}</ReqdExctnDt>
      <Dbtr><Nm>${esc(company.name)}</Nm></Dbtr>
      <DbtrAcct><Id><IBAN>${esc(company.iban.replace(/\s/g, ''))}</IBAN></Id></DbtrAcct>
      <DbtrAgt><FinInstnId><Othr><Id>NOTPROVIDED</Id></Othr></FinInstnId></DbtrAgt>
${tx}
    </PmtInf>`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.03">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>${msg}</MsgId>
      <CreDtTm>${stamp}</CreDtTm>
      <NbOfTxs>${lines.length}</NbOfTxs>
      <CtrlSum>${sum(lines)}</CtrlSum>
      <InitgPty><Nm>${esc(company.name)}</Nm><Id><OrgId><Othr><Id>${esc(company.org.replace(/\D/g, ''))}</Id><SchmeNm><Cd>BANK</Cd></SchmeNm></Othr></OrgId></Id></InitgPty>
    </GrpHdr>
${groups.join('\n')}
  </CstmrCdtTrfInitn>
</Document>
`
}

type Books = ReturnType<typeof useStore>['books']
/** The demo company's sending IBAN is a made-up one, as its bankgiro is. */
const ibanOf = (b: Books) => invoiceAccount(b)?.iban || (b.demo ? 'SE00 0000 0000 0000 0000 0000' : '')

/** Writes a file's pain.001 and downloads it. */
function saveFile(b: Books, iban: string, lines: PayFile['lines'], day = TODAY) {
  const rows = lines.flatMap((l, i) => {
    const s = b.sinvoices.find((x) => x.id === l.sinv)
    if (!s) return []
    const pay = b.suppliers.find((x) => x.id === s.sup)?.pay ?? ''
    return [{ id: `${s.ref}-${i + 1}`.slice(0, 35), name: b.supName(s.sup), giro: pay, ref: s.ref, date: l.date, amount: l.amount }]
  })
  saveBlob(`betalfil-${day}.xml`, new Blob([pain001({ name: b.name, org: b.org || COMPANY.org, iban }, rows)], { type: 'application/xml' }))
}

/**
 * Skapa betalfil, as the app's PaymentFileDialog: the ticked invoices that can be paid as rows of
 * Leverantör, Mottagare, Referens, Betaldatum and Belopp (date and amount can be changed), Summa, the
 * ones left out and why, and Skapa och ladda ner, which downloads the pain.001 file. An invoice in a
 * file already is marked, and a new file for it asks for a tick first.
 */
export function PayFileDialog({ open, onClose, ids, onDone }: { open: boolean; onClose: () => void; ids: string[]; onDone: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const list = ids.map((id) => b.sinvoices.find((s) => s.id === id)).filter((s): s is SInvoice => !!s)
  const sup = (s: SInvoice) => b.suppliers.find((x) => x.id === s.sup)
  const excluded = list.flatMap((s) => (sinvStatus(s) === 'attest' ? [{ s, why: 'fakturan behöver attesteras innan den kan betalas' }] : !sup(s)?.pay ? [{ s, why: 'leverantören saknar bankgiro, plusgiro eller bankkonto' }] : []))
  const eligible = list.filter((s) => !excluded.some((x) => x.s.id === s.id))
  const filed = new Set(b.payFiles.filter((f) => !f.cancelled).flatMap((f) => f.lines.map((l) => l.sinv)))
  const [dates, setDates] = useState<Record<string, string>>({})
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [again, setAgain] = useState(false)
  const amountOf = (s: SInvoice) => {
    const raw = amounts[s.id]
    if (raw === undefined) return s.total
    const n = Number(raw.replace(/\s/g, '').replace(',', '.'))
    return Number.isFinite(n) ? n : 0
  }
  const dateOf = (s: SInvoice) => dates[s.id] ?? payDayOf(s.due)
  const total = eligible.reduce((x, s) => x + amountOf(s), 0)
  const badAmount = eligible.some((s) => amountOf(s) <= 0 || amountOf(s) > s.total)
  const anyFiled = eligible.some((s) => filed.has(s.id))
  const iban = ibanOf(b)
  const can = eligible.length > 0 && !!iban && !badAmount && (!anyFiled || again)
  const create = () => {
    if (!can) return
    const lines = eligible.map((s) => ({ sinv: s.id, date: dateOf(s), amount: Math.round(amountOf(s) * 100) / 100 }))
    saveFile(b, iban, lines)
    act.createPayFile(lines)
    toast('Betalfil nedladdad')
    onClose()
    onDone()
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title="Skapa betalfil"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={!can} onClick={create}>Skapa och ladda ner</Btn>
        </>
      }
    >
      <div className="pa-cbody pa-payfile">
        {!iban && (
          <AttnLine action={{ label: 'Öppna Inställningar → Fakturor', href: '/settings/invoicing' }}>Företagets IBAN saknas och behövs som avsändarkonto i betalfilen.</AttnLine>
        )}
        {eligible.length > 0 ? (
          <div className="pa-payfile-wrap">
            <table className="pa-payfile-table">
              <thead>
                <tr>
                  <th>Leverantör</th>
                  <th>Mottagare</th>
                  <th>Referens</th>
                  <th>Betaldatum</th>
                  <th className="is-r">Belopp</th>
                </tr>
              </thead>
              <tbody>
                {eligible.map((s) => (
                  <tr key={s.id}>
                    <td className="is-sup">
                      <span className="pa-payfile-name">{b.supName(s.sup)}</span>
                      <span className="pa-payfile-sub">
                        <span className="pa-num">{s.ref}</span>
                        {filed.has(s.id) && <Badge tone="warn">I betalfil</Badge>}
                      </span>
                    </td>
                    <td className="pa-num is-nowrap">{payeeLabel(sup(s)?.pay ?? '')}</td>
                    <td className="pa-num pa-muted is-ref">{s.ref}</td>
                    <td className="is-nowrap">
                      <input className="pa-input pa-payfile-date" type="date" aria-label={`Betaldatum, ${b.supName(s.sup)}`} value={dateOf(s)} onChange={(e) => setDates((d) => ({ ...d, [s.id]: e.target.value }))} />
                    </td>
                    <td className="is-r is-nowrap">
                      <input
                        className="pa-input pa-payfile-amt"
                        inputMode="decimal"
                        aria-label={`Belopp, ${b.supName(s.sup)}`}
                        aria-invalid={amountOf(s) <= 0 || amountOf(s) > s.total}
                        value={amounts[s.id] ?? String(s.total)}
                        onChange={(e) => setAmounts((a) => ({ ...a, [s.id]: e.target.value }))}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4} className="is-r pa-muted">Summa</td>
                  <td className="is-r pa-num pa-strong is-nowrap">{kr(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <p className="pa-muted">Ingen av de valda fakturorna kan ingå i en betalfil.</p>
        )}
        {excluded.length > 0 && (
          <div className="pa-payfile-out">
            <p className="pa-strong">Ingår inte i betalfilen</p>
            {excluded.map((x) => (
              <p key={x.s.id}>
                {b.supName(x.s.sup)} {x.s.ref}: {x.why}
              </p>
            ))}
          </div>
        )}
        {anyFiled && (
          <label className="pa-bsend-resend pa-payfile-again">
            <input type="checkbox" className="pa-check" checked={again} onChange={(e) => setAgain(e.target.checked)} />
            <span>En eller flera fakturor ingår redan i en aktiv betalfil. Jag förstår att en ny fil skapar ytterligare en betalning för dem.</span>
          </label>
        )}
      </div>
    </Dialog>
  )
}

/**
 * Betala via banken, as the app's PayViaBankDialog: the payments from the company's account on each
 * invoice's payment day (or one day for all), signed with one BankID signing, then sent. The demo
 * signs without BankID and pays them as the list's Betala does.
 */
export function BankPayDialog({ open, onClose, ids, onDone }: { open: boolean; onClose: () => void; ids: string[]; onDone: (paid: string[]) => void }) {
  const { books: b, act } = useStore()
  const [list] = useState(() => ids.map((id) => b.sinvoices.find((s) => s.id === id)).filter((s): s is SInvoice => !!s))
  const skipped = list.filter((s) => sinvStatus(s) === 'attest')
  const pays = list.filter((s) => !skipped.includes(s))
  const [step, setStep] = useState<'pick' | 'sign' | 'done'>('pick')
  const [oneDay, setOneDay] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const alive = useRef(true)
  useEffect(() => () => void (alive.current = false), [])
  const total = pays.reduce((x, s) => x + s.total, 0)
  const sup = (s: SInvoice) => b.suppliers.find((x) => x.id === s.sup)
  const dayOf = (s: SInvoice) => oneDay ?? payDayOf(s.due)
  // Signed payments wait as Planerade under Betalningar until their day, as the app's; one whose day
  // has come goes at once.
  const sign = () => {
    setStep('sign')
    window.setTimeout(() => {
      if (!alive.current) return
      const now = pays.filter((s) => dayOf(s) <= TODAY)
      now.forEach((s) => act.pay(s.id))
      act.createPayOrders(pays.filter((s) => !now.includes(s)).map((s) => ({ sinv: s.id, date: dayOf(s), amount: s.total })), 'accepted')
      setStep('done')
      onDone(pays.map((s) => s.id))
    }, 1600)
  }
  // Be någon annan signera: the payments are approved and wait under Att signera for the one the link goes to.
  const [linkRows, setLinkRows] = useState<PayRow[] | null>(null)
  const request = () => {
    const ids = act.createPayOrders(pays.map((s) => ({ sinv: s.id, date: dayOf(s), amount: s.total })), 'approved') ?? []
    onDone(pays.map((s) => s.id))
    setLinkRows(pays.map((s, i) => ({ id: ids[i], kind: 'sinv', name: b.supName(s.sup), ref: s.ref, to: payeeLabel(sup(s)?.pay ?? ''), date: dayOf(s), amount: s.total, status: 'approved' })))
  }
  if (linkRows) return <LinkDialog rows={linkRows} onClose={onClose} />
  const title = step === 'pick' ? 'Betala via banken' : step === 'sign' ? 'Signera betalningarna' : 'Betalningarna är skickade'
  return (
    <Dialog
      open={open}
      onClose={() => step !== 'sign' && onClose()}
      wide
      title={title}
      foot={
        step === 'pick' ? (
          <>
            <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
            {pays.length > 0 && <Btn onClick={request}>Be någon annan signera</Btn>}
            <Btn kind="primary" disabled={pays.length === 0} onClick={sign}>
              {pays.length === 1 ? 'Signera betalningen med BankID' : `Signera ${pays.length} betalningar med BankID`}
            </Btn>
          </>
        ) : step === 'done' ? (
          <Btn kind="primary" onClick={onClose}>Stäng</Btn>
        ) : (
          <Btn kind="ghost" disabled>Avbryt</Btn>
        )
      }
    >
      {step === 'pick' && (
        <div className="pa-cbody">
          <div className="pa-bankpay-from">
            <span className="pa-muted">Betala från</span>
            <span>Företagskonto (1930){b.demo ? `, ${COMPANY.bank}` : ''}</span>
          </div>
          <div className="pa-bankpay-day">
            {editing ? (
              <>
                <span className="pa-muted">Betalningsdag</span>
                <input className="pa-input pa-payfile-date" type="date" aria-label="Betalningsdag för alla" value={oneDay ?? payDayOf(TODAY)} min={nextBankDay(addDays(TODAY, 1))} onChange={(e) => setOneDay(e.target.value || null)} />
                <button type="button" className="pa-qlink" onClick={() => { setOneDay(null); setEditing(false) }}>Per faktura</button>
              </>
            ) : (
              <>
                <span>{oneDay ? `Betalningsdag: ${dateText(oneDay)} för alla` : 'Betalningsdag: förfallodagen, eller bankdagen före om den infaller på en helg eller röd dag, tidigast nästa bankdag'}</span>
                <button type="button" className="pa-qlink" onClick={() => setEditing(true)}>Ändra</button>
              </>
            )}
          </div>
          {pays.length > 0 && (
            <div className="pa-bsend-wrap">
              <table className="pa-table pa-bsend">
                <thead>
                  <tr>
                    <th>Leverantör</th>
                    <th>Till</th>
                    <th>Betalningsdag</th>
                    <th className="is-r">Belopp</th>
                  </tr>
                </thead>
                <tbody>
                  {pays.map((s) => (
                    <tr key={s.id}>
                      <td className="is-cut">
                        {b.supName(s.sup)} <span className="pa-muted pa-num">· {s.ref}</span>
                      </td>
                      <td className="pa-num is-nowrap">{payeeLabel(sup(s)?.pay ?? '')}</td>
                      <td className="pa-num is-nowrap">{oneDay ?? payDayOf(s.due)}</td>
                      <td className="is-r pa-num is-nowrap">{num(s.total)} kr</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3} className="pa-muted">Totalt</td>
                    <td className="is-r pa-num pa-strong is-nowrap">{kr(total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          {skipped.length > 0 && (
            <div className="pa-payfile-out">
              <p className="pa-strong">{skipped.length === 1 ? '1 faktura kan inte betalas via banken' : `${skipped.length} fakturor kan inte betalas via banken`}</p>
              {skipped.map((s) => (
                <p key={s.id}>
                  {b.supName(s.sup)} {s.ref}: fakturan behöver attesteras innan den kan betalas
                </p>
              ))}
            </div>
          )}
          <p className="pa-muted pa-xs">Du godkänner och signerar i ett steg. Vill någon annan signera ligger betalningarna kvar under <Link href="/payments" className="pa-link">Betalningar</Link>, Att signera.</p>
        </div>
      )}
      {step === 'sign' && (
        <div className="pa-cbody pa-bankpay-sign" role="status">
          <p>{pays.length === 1 ? 'En betalning' : `${pays.length} betalningar`} om totalt {kr(total)} signeras med en BankID-signering.</p>
          <p className="pa-muted">Öppna BankID-appen på din telefon och godkänn signeringen där. Vi väntar på bankens svar.</p>
          <p className="pa-muted pa-xs">Demoföretaget signerar utan BankID.</p>
        </div>
      )}
      {step === 'done' && (
        <div className="pa-cbody">
          <ul className="pa-paylist">
            {pays.map((s) => (
              <li key={s.id}>
                <div>
                  <span className="pa-paylist-name">
                    {b.supName(s.sup)} <span className="pa-muted">· {s.ref}</span>
                  </span>
                  <span className="pa-paydone">
                    <span className="pa-muted">{dayOf(s) <= TODAY ? 'Betald' : 'Planerad'}</span>
                    <span className="pa-num">{kr(s.total)}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <p className="pa-muted">
            Betalningarna bokförs när dragningen syns på kontot. De finns under <Link href="/payments" className="pa-link">Betalningar</Link>.
          </p>
        </div>
      )}
    </Dialog>
  )
}

/**
 * Betalfiler, as the app's payment-files page: every file made here, newest first, with Skapad, Antal,
 * Summa and how many of its invoices are paid, or Makulerad. Ladda ner igen and Makulera show on a
 * row's hover; a press on the row lists what the file pays.
 */
export function PaymentFilesPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [open, setOpen] = useState<string | null>(null)
  const [cancel, setCancel] = useState<string | null>(null)
  const files = [...b.payFiles].reverse()
  const paidOf = (f: PayFile) => f.lines.filter((l) => b.sinvoices.find((s) => s.id === l.sinv)?.paid).length
  const shown = files.find((f) => f.id === open)
  const stop = (e: React.MouseEvent) => e.stopPropagation()
  return (
    <Page title="Betalfiler" parent={{ label: 'Leverantörsfakturor', href: '/supplier-invoices' }}>
      {files.length === 0 ? (
        <Empty icon="documentText" title="Inga betalfiler" text="Markera fakturor på leverantörsfakturasidan och skapa en betalfil som laddas upp i internetbanken.">
          <Btn kind="primary" href="/supplier-invoices">Till leverantörsfakturor</Btn>
        </Empty>
      ) : (
        <Table
          rows={files}
          rowKey={(f) => f.id}
          onRow={(f) => setOpen(f.id)}
          cols={[
            { key: 'c', label: 'Skapad', cell: (f) => f.at.slice(0, 10), cls: 'is-date', phone: 'title', shrink: true },
            { key: 'n', label: 'Antal', align: 'r', cell: (f) => f.lines.length, phone: false, shrink: true },
            { key: 't', label: 'Summa', align: 'r', cell: (f) => num(f.total), cls: 'is-nowrap', phone: 'amount', shrink: true },
            {
              key: 's',
              label: 'Status',
              cell: (f) => (f.cancelled ? <Badge tone="outline">Makulerad</Badge> : <span className="pa-muted">{paidOf(f)} av {f.lines.length} betalda</span>),
              phone: 'sub',
            },
            {
              key: 'a',
              label: '',
              cls: 'is-nowrap is-r',
              phone: false,
              shrink: true,
              cell: (f) =>
                f.cancelled ? null : (
                  <span className="pa-rowacts" onClick={stop}>
                    <button type="button" className="pa-qlink" onClick={() => saveFile(b, ibanOf(b), f.lines, f.at.slice(0, 10))}>Ladda ner igen</button>
                    <button type="button" className="pa-qlink" onClick={() => setCancel(f.id)}>Makulera</button>
                  </span>
                ),
            },
          ]}
        />
      )}
      <Dialog open={!!shown} drawer onClose={() => setOpen(null)} title={shown ? `Betalfil ${shown.at.slice(0, 10)}` : ''}>
        {shown && (
          <div className="pa-cbody">
            <p className="pa-muted">
              {shown.lines.length === 1 ? 'En betalning' : `${shown.lines.length} betalningar`} om totalt {kr(shown.total)}. {shown.cancelled ? 'Makulerad.' : `${paidOf(shown)} av ${shown.lines.length} betalda.`}
            </p>
            <table className="pa-table pa-bsend">
              <thead>
                <tr>
                  <th>Leverantör</th>
                  <th>Betaldatum</th>
                  <th className="is-r">Belopp</th>
                </tr>
              </thead>
              <tbody>
                {shown.lines.map((l) => {
                  const s = b.sinvoices.find((x) => x.id === l.sinv)
                  return (
                    <tr key={l.sinv}>
                      <td className="is-cut">
                        <Link href={`/supplier-invoices/${l.sinv}`} className="pa-link">{s ? b.supName(s.sup) : 'Faktura'}</Link> <span className="pa-muted pa-num">· {s?.ref}</span>
                      </td>
                      <td className="pa-num is-nowrap">{l.date}</td>
                      <td className="is-r pa-num is-nowrap">{num(l.amount)} kr</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Dialog>
      <Dialog
        open={!!cancel}
        narrow
        onClose={() => setCancel(null)}
        title="Makulera betalfilen?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setCancel(null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                if (cancel) act.cancelPayFile(cancel)
                setCancel(null)
                toast('Betalfilen makulerad')
              }}
            >
              Makulera
            </Btn>
          </>
        }
      >
        <p className="pa-muted">Betalfilen kan inte laddas ner igen efter makulering. En fil som redan laddats upp till banken återkallas inte av detta; makulera i så fall uppdraget i internetbanken.</p>
      </Dialog>
    </Page>
  )
}

// Sending a faktura, as the app's (a file of its own, fetched when the demo is idle or a send opens): the editor's confirm before a send (SendConfirmDialog, design
// convention 10) and the invoice page's send dialog (SendInvoiceDialog), which on a draft also gives it
// its number in the same press (#5163). Both state the whole outcome before anything happens: the
// number it locks to, who gets it and what the mail says, and the verifikat it books, or why none.
import { useRef, useState, type ReactNode } from 'react'
import { ACCOUNTS, COMPANY, type Invoice, type Line } from '../model'
import { useStore } from '../store'
import { Btn, Dialog, Help, Search } from '../ui'
import { Icon } from '../icons'
import { dateText, kr, num } from '../format'
import { MAIL_TEXTS, MAIL_WORDS, bookingMode, booksOnSend, fixedCopies, greetingName, invoiceAccounts, invoiceAccount, invoiceMail, mailAmount, mailLang, saleLines } from './invkit'
import { bookDay, fileSize, numberFor, type Attach, type SendDoc, type SendHow } from './sendhelp'

/** A verifikat as the app's flat ledger table: Konto with its name, Debet, Kredit and the sums. */
export function VoucherTable({ lines }: { lines: Line[] }) {
  const total = lines.reduce((s, l) => s + l.d, 0)
  return (
    <div className="pa-tablewrap">
      <table className="pa-table">
        <thead>
          <tr>
            <th>Konto</th>
            <th className="is-r">Debet</th>
            <th className="is-r">Kredit</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i}>
              <td>
                <span className="pa-strong">{l.a}</span> <span className="pa-muted">{ACCOUNTS[l.a] ?? ''}</span>
              </td>
              <td className="is-r pa-num">{l.d ? num(l.d) : ''}</td>
              <td className="is-r pa-num">{l.c ? num(l.c) : ''}</td>
            </tr>
          ))}
          <tr className="is-sum">
            <td>Summa</td>
            <td className="is-r pa-num">{num(total)}</td>
            <td className="is-r pa-num">{num(total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

/** A confirm's facts as hairline rows: the label, then the value. */
function Facts({ rows }: { rows: [string, ReactNode, ReactNode?][] }) {
  return (
    <dl className="pa-sendrows">
      {rows.map(([k, v, extra]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
          {extra && <dd className="pa-sendrows-x">{extra}</dd>}
        </div>
      ))}
    </dl>
  )
}

/** The footer: what happens, said quietly on the left, then Avbryt and the one primary. */
function Foot({ note, label, onClose, onConfirm, disabled }: { note?: string; label: string; onClose: () => void; onConfirm: () => void; disabled?: boolean }) {
  return (
    <>
      {note && <p className="pa-consequence">{note}</p>}
      <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
      <Btn kind="primary" disabled={disabled} onClick={onConfirm}>{label}</Btn>
    </>
  )
}

/**
 * The editor's confirm (the app's SendConfirmDialog): the question as the title ("Skicka faktura F-007
 * till Kund AB?"), the facts as rows (Till or Utskick, Nummer, Att betala), and the verifikat the send
 * books as a flat table; where none books, why, on the footer's left. Enter confirms.
 */
export function SendConfirm({ open, onClose, how, doc, onConfirm }: { open: boolean; onClose: () => void; how: SendHow; doc: SendDoc; onConfirm: (account?: string, files?: Attach[]) => void }) {
  const { books: b } = useStore()
  const c = b.customers.find((x) => x.id === doc.cust)
  const name = c?.name ?? 'kunden'
  const no = numberFor(b, doc)
  const books = booksOnSend(b)
  const accounts = [...new Set(invoiceAccounts(b).map((a) => a.ledger || '1930'))]
  const [account, setAccount] = useState(invoiceAccount(b)?.ledger || '1930')
  const [files, setFiles] = useState<Attach[]>([])
  const title =
    how === 'email' ? `Skicka faktura ${no} till ${name}?`
    : how === 'manual' ? `Markera faktura ${no} som skickad?`
    : how === 'paid' ? `Utfärda kontantfaktura ${no} till ${name}?`
    : `Skapa faktura ${no}?`
  const rows: [string, ReactNode][] = [
    ...(how === 'email' ? [['Till', `${c?.email ?? ''}, med PDF`] as [string, ReactNode]] : []),
    ...(how === 'manual' ? [['Utskick', 'Du skickar själv. PDF:en laddas ner.'] as [string, ReactNode]] : []),
    ...(how === 'paid' ? [['Utskick', 'Du lämnar kvittot själv. PDF:en laddas ner.'] as [string, ReactNode]] : []),
    ['Nummer', `${no}, låses nu`],
    how === 'paid' ? ['Betald', `${kr(doc.total)}, ${doc.date}`] : ['Att betala', `${kr(doc.total)}, förfaller ${doc.due}`],
  ]
  const lines: Line[] | null =
    how === 'paid' ? [{ a: account, d: doc.total, c: 0 }, ...saleLines(doc).filter((l) => l.a !== '1510')]
    : how !== 'create' && books ? saleLines(doc)
    : null
  const note =
    how === 'create' ? 'Inget skickas och inget bokförs nu. Du skickar den från dess sida.'
    : !lines ? (bookingMode(b) === 'defer' ? 'Markeras som skickad utan verifikation. Bokföringen görs i ett eget steg.' : 'Bokförs när betalningen kommer (kontantmetoden).')
    : undefined
  const label =
    how === 'create' ? 'Skapa utan att skicka'
    : how === 'paid' ? 'Utfärda som betald'
    : how === 'email' ? (books ? 'Skicka och bokför' : 'Skicka')
    : books ? 'Markera som skickad, bokför och ladda ner' : 'Markera som skickad och ladda ner'
  const go = () => onConfirm(how === 'paid' ? account : undefined, how === 'email' ? files : undefined)
  return (
    <Dialog open={open} onClose={onClose} title={title} enter={go} enterAll="primary" foot={<Foot note={note} label={label} onClose={onClose} onConfirm={go} />}>
      <div className="pa-sendbody">
        <Facts rows={rows} />
        {how === 'email' && <AttachSection files={files} onChange={setFiles} />}
        {how === 'paid' && (
          <label className="pa-sendfield">
            <span>Betald till</span>
            <select className="pa-select" value={account} onChange={(e) => setAccount(e.target.value)}>
              {accounts.map((a) => (
                <option key={a} value={a}>
                  {a} {ACCOUNTS[a] ?? ''}
                </option>
              ))}
            </select>
          </label>
        )}
        {lines && (
          <section className="pa-sendv-wrap" aria-label={`Verifikation som bokförs ${bookDay(doc)}`}>
            <p className="pa-sendlabel">Verifikation som bokförs {bookDay(doc)}</p>
            <VoucherTable lines={lines} />
          </section>
        )}
      </div>
    </Dialog>
  )
}

/**
 * The invoice page's send dialog (the app's SendInvoiceDialog): "Skicka faktura" or "Markera som
 * skickad", the customer, the amount and the due day under the title; Nummer when the send gives the
 * draft its number (#5163), Till with the fixed copies from Inställningar › Utskick, the mail's Ämne
 * and Meddelande (editable for this send), and what books. The footer states the outcome in one line.
 */
export function SendInvoiceDialog({ open, onClose, how, inv, onConfirm }: { open: boolean; onClose: () => void; how: 'email' | 'manual'; inv: Invoice; onConfirm: (files: Attach[]) => void }) {
  const { books: b } = useStore()
  const c = b.customers.find((x) => x.id === inv.cust)
  const creates = !inv.no
  const no = numberFor(b, inv)
  const books = booksOnSend(b) && !inv.v
  const copies = fixedCopies(b, c)
  const mail = invoiceMail(b, inv, no)
  const [editing, setEditing] = useState(false)
  const [subject, setSubject] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [files, setFiles] = useState<Attach[]>([])
  const close = () => {
    setFiles([])
    setEditing(false)
    setSubject(null)
    setMessage(null)
    onClose()
  }
  const sendWords = how === 'email' ? (c?.email ? `Mejlas till ${c.email}${books ? ' och bokförs' : ''}.` : '') : books ? 'Inget mejlas härifrån. Verifikationen skapas.' : 'Inget mejlas härifrån.'
  const consequence = [
    ...(creates ? [`Skapas som faktura ${no}.`] : []),
    sendWords,
    ...(!books && !inv.v ? [bookingMode(b) === 'defer' ? 'Registrera utan bokföring: fakturan markeras som skickad utan verifikation. Bokföringen görs i ett separat steg.' : 'Bokförs när betalningen kommer (kontantmetoden).'] : []),
  ].filter(Boolean).join(' ')
  const label = how === 'email' ? (books ? 'Skicka och bokför' : 'Skicka faktura') : books ? 'Markera som skickad och bokför' : 'Markera som skickad'
  const numberRow: [string, ReactNode] = ['Nummer', `${no}, låses nu`]
  return (
    <Dialog
      open={open}
      onClose={close}
      title={`${how === 'email' ? 'Skicka faktura' : 'Markera som skickad'}${creates ? '' : `: ${no}`}`}
      hold="edited"
      foot={<Foot note={consequence} label={label} onClose={close} onConfirm={() => { onConfirm(how === 'email' ? files : []); close() }} disabled={how === 'email' && !c?.email} />}
    >
      <div className="pa-sendbody">
        <p className="pa-senddesc">
          {c?.name ?? ''} · <span className="pa-nobr">{kr(inv.total)}</span> · <span className="pa-nobr">förfaller {inv.due}</span>
        </p>
        {how === 'manual' ? (
          creates && <Facts rows={[numberRow]} />
        ) : (
          <>
          <div>
            <Facts
              rows={[
                ...(creates ? [numberRow] : []),
                [
                  'Till',
                  c?.email || 'Kunden saknar e-postadress.',
                  <Help key="h" label="Om mottagarna">
                    <p>Fasta CC- och BCC-adresser läggs till på varje utskick. De hämtas från e-postinställningarna för fakturor, under Inställningar, Utskick.</p>
                  </Help>,
                ],
                ['Fast CC', copies.cc.length ? copies.cc.join(', ') : 'Ingen'],
                ['Fast BCC', copies.bcc.length ? copies.bcc.join(', ') : 'Ingen'],
              ]}
            />
            {editing ? (
              <div className="pa-sendmail is-edit">
                <label>
                  <span>Ämne</span>
                  <input className="pa-input" aria-label="Ämne" value={subject ?? mail.subject} onChange={(e) => setSubject(e.target.value)} />
                </label>
                <label>
                  <span>Meddelande</span>
                  <textarea className="pa-textarea" aria-label="Meddelande" rows={4} value={message ?? mail.message} onChange={(e) => setMessage(e.target.value)} />
                </label>
                <button
                  type="button"
                  className="pa-link pa-xs"
                  onClick={() => {
                    setSubject(null)
                    setMessage(null)
                    setEditing(false)
                  }}
                >
                  Återställ texten
                </button>
              </div>
            ) : (
              <dl className="pa-sendmail">
                <div>
                  <dt>Ämne</dt>
                  <dd>{subject ?? mail.subject}</dd>
                </div>
                <div>
                  <dt>Meddelande</dt>
                  <dd className="pa-sendmsg">{message ?? mail.message}</dd>
                </div>
              </dl>
            )}
            {!editing && (
              <button type="button" className="pa-link pa-xs pa-sendmail-edit" onClick={() => setEditing(true)}>
                Redigera text för den här fakturan
              </button>
            )}
          </div>
          <AttachSection files={files} onChange={setFiles} />
          </>
        )}
        {books && (
          <section className="pa-sendv-wrap" aria-label={`Det här bokförs den ${bookDay(inv)}`}>
            <p className="pa-sendlabel">Det här bokförs den {bookDay(inv)}</p>
            <VoucherTable lines={saleLines(inv)} />
          </section>
        )}
      </div>
    </Dialog>
  )
}

/**
 * Skapa utan att skicka from a draft's own page: the app's finalize dialog. The draft gets its number
 * and becomes a faktura that is not sent yet ("Ej skickad"); nothing books until it is sent.
 */
export function FinalizeDialog({ open, onClose, inv, onConfirm }: { open: boolean; onClose: () => void; inv: Invoice; onConfirm: () => void }) {
  const { books: b } = useStore()
  const no = numberFor(b, inv)
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Skapa faktura?"
      narrow
      enterAll="primary"
      enter={() => { onConfirm(); onClose() }}
      foot={<Foot label="Skapa faktura" onClose={onClose} onConfirm={() => { onConfirm(); onClose() }} />}
    >
      <div className="pa-sendbody">
        <p className="pa-muted">Ett fakturanummer tilldelas och utkastet blir en faktura. Du skickar den sedan från dess sida, och den kan inte längre tas bort.</p>
        <Facts rows={[['Fakturanummer', no]]} />
      </div>
    </Dialog>
  )
}

/**
 * The editor's Mejl tab (the app's EditorEmailPreview): the mail this faktura goes out with, from the
 * company's name, Svar till (Inställningar › Utskick, else the company's address), Till and the fixed
 * copies, the subject, and the mail itself as the app's template writes it: the greeting, the message,
 * the summary and the payment rows, Betala online when there is a link, and the sign-off. With Enkelt
 * mejl on, only the greeting, the message and the sign-off, the company's details last.
 */
export function MailPreview({ doc, no, kind, payRows, payLink }: { doc: Pick<Invoice, 'cust' | 'date' | 'due' | 'total'>; no: string; kind: 'Faktura' | 'Proformafaktura' | 'Offert' | 'Kreditfaktura'; payRows: [string, string][]; payLink?: string }) {
  const { books: b } = useStore()
  const c = b.customers.find((x) => x.id === doc.cust)
  const copies = fixedCopies(b, c)
  const mail = invoiceMail(b, doc, no)
  // The customer's Fakturaspråk: the mail in English, as the app's invoice-templates.
  const lang = mailLang(c)
  const M = MAIL_WORDS[lang]
  const name = M.doc[kind]
  // Custom texts are for a standard faktura only, as the app's; a proforma keeps the stock words.
  const own = kind === 'Faktura'
  const text = (k: 'hello' | 'bye') => {
    const v = b.settings[`mail-${lang}-${k}`]
    return own && typeof v === 'string' && v.trim() ? v.trim() : MAIL_TEXTS[lang][k]
  }
  const hello = text('hello').replace('{förnamn}', greetingName(c))
  const subject = own ? mail.subject : `${name} ${no} ${lang === 'en' ? 'from' : 'från'} ${b.name}`
  // An offert, as the app's quote mail: its validity in the message, a neutral Summa, no payment rows.
  const quote = kind === 'Offert'
  const message = own ? mail.message : quote ? M.bodyQuote(doc.due) : kind === 'Kreditfaktura' ? M.bodyCreditNote : M.bodyInvoice
  const replyTo = String(b.settings['send-reply'] ?? '').trim() || b.co.email
  const simple = own && b.settings['send-simple'] === true
  const s = b.settings
  const vatNo = s['tax-vat'] !== false ? String(s['tax-vatno'] ?? (b.demo ? COMPANY.vatNo : '')).trim() : ''
  // F-skatt stays in Swedish in both languages: the app keeps the statutory phrase.
  const details = [b.co.org && `${M.orgNo} ${b.co.org}`, b.co.seat && `${M.seat} ${b.co.seat}`, vatNo && `${M.vat} ${vatNo}`, s['tax-f'] !== false && 'Innehar F-skattsedel'].filter(Boolean).join(' · ')
  return (
    <div className="pa-card pa-mailprev">
      <dl className="pa-mailhead">
        <div>
          <dt>Från</dt>
          <dd>{b.name}</dd>
        </div>
        {replyTo && (
          <div>
            <dt>Svar till</dt>
            <dd>{replyTo}</dd>
          </div>
        )}
        <div>
          <dt>Till</dt>
          <dd>{c?.email ? <span className="pa-mailchip">{c.email}</span> : <span className="pa-muted">Välj en kund med e-postadress.</span>}</dd>
        </div>
        {copies.cc.length > 0 && (
          <div>
            <dt>Kopia</dt>
            <dd>
              {copies.cc.map((a) => (
                <span key={a} className="pa-mailchip">{a}</span>
              ))}
            </dd>
          </div>
        )}
        <div>
          <dt>Ämne</dt>
          <dd className="pa-strong">{subject}</dd>
        </div>
      </dl>
      <div className="pa-mailbody">
        {!simple && <p className="pa-mailtitle">{M.from(name, b.name)}</p>}
        <p>{hello}</p>
        <p className="pa-sendmsg">{message}</p>
        {!simple && (
          <div className="pa-mailsum">
            <p className="pa-mailsub">{M.summary(name)}</p>
            <dl>
              <dt>{M.number(name)}</dt>
              <dd>{no}</dd>
              <dt>{M.date(name)}</dt>
              <dd>{doc.date}</dd>
              <dt>{quote ? M.validUntil : M.dueDate}</dt>
              <dd>{doc.due}</dd>
              <dt className="is-total">{quote ? M.total : kind === 'Kreditfaktura' ? M.toCredit : M.toPay}</dt>
              <dd className="is-total">{mailAmount(doc.total, lang)}</dd>
            </dl>
            {payRows.length > 0 && (
              <>
                <p className="pa-mailsub">{M.paymentHeading}</p>
                <dl>
                  {payRows.map(([k, v]) => (
                    <div key={k} style={{ display: 'contents' }}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </div>
        )}
        {payLink && <span className="pa-mailpay">{M.payOnline}</span>}
        {!simple && <p>{quote ? M.questionsQuote : M.questions}</p>}
        <p>
          {text('bye')}
          <br />
          {b.name}
        </p>
        <p className="pa-mailfoot">
          {b.name}
          {details && <><br />{details}</>}
        </p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Bilagor

const MAX_FILES = 10
const FILE_MAX = 10 * 1024 * 1024
const TOTAL_MAX = 25 * 1024 * 1024
const OK_TYPE = /\.(pdf|png|jpe?g|gif|webp|heic|tiff?|docx?|xlsx?|pptx?|od[tsp]|rtf|csv)$/i

/** An archive document's size in the demo: steady per document, as a scanned receipt or a PDF is. */
const archiveSize = (id: string) => {
  let h = 2166136261
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  return (60 + (h % 840)) * 1024
}

/**
 * Bilagor, as the app's InvoiceAttachmentsSection in the send step: files picked from the computer
 * (Bifoga filer) or from Arkivet (Välj från arkivet) go with the mail after the invoice's PDF; at
 * most 10 files, 10 MB each and 25 MB together, of the types the app takes. The demo keeps their
 * names and sizes, not their contents.
 */
export function AttachSection({ files, onChange }: { files: Attach[]; onChange: (f: Attach[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [picker, setPicker] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const full = files.length >= MAX_FILES
  const add = (more: Attach[]) => {
    setError(null)
    const next = [...files]
    for (const f of more) {
      if (!OK_TYPE.test(f.name)) return setError(`${f.name} har en filtyp som inte kan bifogas. Tillåtna: PDF, bilder, Word, Excel, PowerPoint, OpenDocument, RTF och CSV.`)
      if (f.size > FILE_MAX) return setError(`${f.name} är ${fileSize(f.size)}, och en bilaga får vara högst 10 MB. Komprimera filen eller dela upp den och försök igen.`)
      if (next.length >= MAX_FILES) return setError(`En faktura kan ha högst ${MAX_FILES} bilagor.`)
      if (next.reduce((t, x) => t + x.size, 0) + f.size > TOTAL_MAX) return setError('Bilagorna får vara högst 25 MB tillsammans. Ta bort en bilaga eller komprimera filen.')
      if (!next.some((x) => x.name === f.name && x.arkiv === f.arkiv)) next.push(f)
    }
    onChange(next)
  }
  return (
    <section className="pa-attach" aria-label="Bilagor">
      <div className="pa-attach-head">
        <p className="pa-attach-title">
          Bilagor
          <Help label="Om bilagor">
            <p>Filerna skickas med i mejlet efter fakturans PDF, till exempel en tidrapport, en specifikation eller ett kvitto som vidarefaktureras. Högst 10 filer, 10 MB per fil och 25 MB totalt.</p>
            <p>Välj från arkivet bifogar ett dokument som redan finns där, till exempel grossistens faktura för material du fakturerar vidare. Dokumentet flyttas inte: fakturan får bara en hänvisning till det.</p>
            <p>När fakturan har skickats sparas bilagorna tillsammans med den enligt bokföringslagen och kan inte längre tas bort.</p>
          </Help>
        </p>
        <span className="pa-attach-acts">
          <Btn icon="archiveBox" disabled={full} onClick={() => setPicker(true)}>Välj från arkivet</Btn>
          <Btn icon="documentArrowUp" disabled={full} onClick={() => input.current?.click()}>Bifoga filer</Btn>
        </span>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.heic,.tif,.tiff,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf,.csv"
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []).map((f) => ({ name: f.name, size: f.size }))
            e.target.value = ''
            if (picked.length) add(picked)
          }}
        />
      </div>
      {error && <p className="pa-attach-err" role="alert">{error}</p>}
      {files.length > 0 && (
        <ul className="pa-attach-list">
          {files.map((f) => (
            <li key={`${f.arkiv ?? ''}:${f.name}`}>
              <Icon name="documentText" />
              <span className="pa-attach-name" title={f.name}>{f.name}</span>
              <span className="pa-attach-size">{fileSize(f.size)}</span>
              <Btn kind="ghost" size="icon" icon="xMark" title={`Ta bort ${f.name}`} onClick={() => onChange(files.filter((x) => x !== f))} />
            </li>
          ))}
        </ul>
      )}
      {picker && <ArchivePicker taken={files.filter((f) => f.arkiv).map((f) => f.arkiv!)} onClose={() => setPicker(false)} onPick={(more) => add(more)} />}
    </section>
  )
}

/** Välj från arkivet: the archive's documents with a tick each, as the app's picker; Bifoga N filer. */
function ArchivePicker({ taken, onClose, onPick }: { taken: string[]; onClose: () => void; onPick: (f: Attach[]) => void }) {
  const { books: b } = useStore()
  const [search, setSearch] = useState('')
  const [ticked, setTicked] = useState<string[]>([])
  const docs = b.archive.filter((d) => d.file)
  const q = search.trim().toLowerCase()
  const shown = q ? docs.filter((d) => `${d.party ?? ''} ${d.file} ${d.title}`.toLowerCase().includes(q)) : docs
  const pick = () => {
    onPick(docs.filter((d) => ticked.includes(d.id)).map((d) => ({ name: d.file, size: archiveSize(d.id), arkiv: d.id })))
    onClose()
  }
  const label = ticked.length === 0 ? 'Bifoga' : ticked.length === 1 ? 'Bifoga 1 fil' : `Bifoga ${ticked.length} filer`
  return (
    <Dialog
      open
      onClose={onClose}
      title="Välj från arkivet"
      wide
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={ticked.length === 0} onClick={pick}>{label}</Btn>
        </>
      }
    >
      <div className="pa-stack-sm">
        <p className="pa-muted pa-xs">Bocka i det som ska följa med fakturan, till exempel en leverantörsfaktura för material du fakturerar vidare. Inget flyttas från sin verifikation.</p>
        <Search value={search} onChange={setSearch} placeholder="Sök leverantör, filnamn eller text i dokumentet…" />
        {shown.length === 0 ? (
          <p className="pa-muted">{q ? `Inga dokument matchar "${search.trim()}".` : 'Arkivet har inga dokument än.'}</p>
        ) : (
          <div className="pa-list">
            {shown.map((d) => {
              const on = ticked.includes(d.id)
              const had = taken.includes(d.id)
              return (
                <label key={d.id} className={`pa-li pa-arkpick-row${had ? ' is-had' : ''}`}>
                  <input
                    type="checkbox"
                    checked={on || had}
                    disabled={had}
                    onChange={() => setTicked((t) => (on ? t.filter((x) => x !== d.id) : [...t, d.id]))}
                  />
                  <span className="pa-li-main">
                    <span className="pa-li-title">{d.party ?? d.title}</span>
                    <span className="pa-li-sub">
                      {dateText(d.date)} · {d.file}
                      {d.v && ` · På ${d.v.replace(/^V\d{4}-/, 'V')}`}
                      {had && ' · Bifogad'}
                    </span>
                  </span>
                  <span className="pa-li-amt">{fileSize(archiveSize(d.id))}</span>
                </label>
              )
            })}
          </div>
        )}
      </div>
    </Dialog>
  )
}

// The invoice list's bulk actions, as the app's (invoices/page.tsx, BulkSendInvoicesDialog): ticked
// rows are booked after one confirm, or sent to their customers one at a time, each row saying how it
// goes out and then how it went.
import { useEffect, useRef, useState } from 'react'
import type { Invoice } from '../model'
import { invNo, useStore } from '../store'
import { AttnLine, Btn, Dialog, useToast } from '../ui'
import { cx, dateText, num } from '../format'
import { bookingMode } from './invkit'

type Mode = ReturnType<typeof bookingMode>
const plain = (i: Pick<Invoice, 'credit' | 'self'>) => !i.credit && !i.self

/**
 * Whether Bokför takes the invoice, as the app's bulk book: where invoices book as they go out, a
 * draft (numbered and booked as sent); where they wait for Bokför, a sent one without its verifikat;
 * under kontantmetoden none (the payment books it).
 */
export const canBook = (i: Invoice, mode: Mode) => plain(i) && (mode === 'send' ? i.state === 'draft' : mode === 'defer' ? i.state === 'sent' && !i.v : false)
/** Whether Skicka takes it: a draft or an unpaid invoice, as the app's. */
export const canSend = (i: Invoice) => plain(i) && (i.state === 'draft' || i.state === 'sent')

/** The confirm before Bokför, as the app's ConfirmationDialog for the list's bulk book. */
export function BulkBookConfirm({ open, onClose, ids, onDone }: { open: boolean; onClose: () => void; ids: string[]; onDone: (booked: string[]) => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const list = ids.map((id) => b.invoices.find((i) => i.id === id)).filter((i): i is Invoice => !!i)
  const drafts = list.filter((i) => i.state === 'draft').length
  const sent = list.length - drafts
  const run = () => {
    const booked: string[] = []
    // A draft gets its number and is booked as sent, without a mail; a sent one gets its verifikat.
    for (const i of list) if (i.state === 'draft' ? act.sendInvoice(i.id, 'manual') : act.bookInvoice(i.id)) booked.push(i.id)
    onClose()
    onDone(booked)
    toast('Bokfört', booked.length === 1 ? '1 faktura bokfördes' : `${booked.length} fakturor bokfördes`)
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title={list.length === 1 ? '1 faktura bokförs' : `${list.length} fakturor bokförs`}
      enter={run}
      enterAll="primary"
      foot={
        <div className="pa-cfoot">
          <AttnLine>Verifikat skapas och kan inte ändras efteråt, bara rättas eller stornas.</AttnLine>
          <div className="pa-cfoot-btns">
            <Btn kind="ghost" onClick={onClose}>Tillbaka</Btn>
            <Btn kind="primary" onClick={run}>Bokför</Btn>
          </div>
        </div>
      }
    >
      <div className="pa-cbody">
        <p className="pa-muted">Granska uppgifterna innan du bekräftar</p>
        {drafts > 0 && <p>{drafts === 1 ? '1 utkast får fakturanummer och bokförs som skickat' : `${drafts} utkast får fakturanummer och bokförs som skickade`}</p>}
        {sent > 0 && <p>{sent === 1 ? '1 skickad faktura bokförs' : `${sent} skickade fakturor bokförs`}</p>}
      </div>
    </Dialog>
  )
}

/** How one invoice goes out in a bulk send, as the app's send plan. */
type Step = { id: string; action: 'issue' | 'deliver' } | { id: string; action: 'skip'; why: string; quiet?: boolean }
type Outcome = 'sending' | 'sent'

/** The day an invoice already out was last mailed from here, or null when it never was (marked as sent). */
function mailedOn(i: Invoice): string | null {
  if (i.mailedAt) return i.mailedAt
  // Marked as sent, or made without being sent (Ej skickad): never mailed from here.
  if (i.via === 'manual' || !i.sentAt) return null
  return i.sentAt
}

/**
 * Skicka, as the app's BulkSendInvoicesDialog: every ticked invoice to its customer by e-mail, one at
 * a time. A draft is numbered first (and booked, where invoices book as they go out); one only marked
 * as sent goes out as it is, a copy; one already mailed from here is left out unless the copy box is
 * ticked; a customer without an e-mail address is left out. The rows say how each goes, then how it
 * went, and the dialog ends with how many went.
 */
export function BulkSendDialog({ open, onClose, ids, onDone }: { open: boolean; onClose: () => void; ids: string[]; onDone: (sent: string[]) => void }) {
  const { books: b, act } = useStore()
  const mode = bookingMode(b)
  const booksAtIssue = mode === 'send'
  // The invoices as they were when the dialog opened: the rows keep their place while they go out.
  const [list] = useState(() => ids.map((id) => b.invoices.find((i) => i.id === id)).filter((i): i is Invoice => !!i))
  const [resend, setResend] = useState(false)
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({})
  const [running, setRunning] = useState(false)
  const [ran, setRan] = useState<string[] | null>(null)
  const alive = useRef(true)
  useEffect(() => () => void (alive.current = false), [])
  const email = (i: Invoice) => b.customers.find((c) => c.id === i.cust)?.email?.trim()
  const plan: Step[] = list.map((i) => {
    if (!email(i)) return { id: i.id, action: 'skip', why: 'Skickas inte: kunden saknar e-postadress' }
    if (i.state === 'draft') return { id: i.id, action: 'issue' }
    const on = mailedOn(i)
    if (on && !resend) return { id: i.id, action: 'skip', why: `Skickas inte: mejlad ${dateText(on)}`, quiet: true }
    return { id: i.id, action: 'deliver' }
  })
  const resendable = list.filter((i) => i.state !== 'draft' && email(i) && mailedOn(i)).length
  const toSend = plan.filter((s) => s.action !== 'skip')
  const issues = toSend.some((s) => s.action === 'issue')
  const done = Object.values(outcomes).filter((o) => o === 'sent').length
  const go = async () => {
    if (running || toSend.length === 0) return
    setRunning(true)
    const sent: string[] = []
    for (const s of toSend) {
      if (!alive.current) return
      setOutcomes((o) => ({ ...o, [s.id]: 'sending' }))
      await new Promise((r) => setTimeout(r, 320))
      const ok = s.action === 'issue' ? act.sendInvoice(s.id, 'email') : act.mailInvoice(s.id)
      if (ok) sent.push(s.id)
      setOutcomes((o) => ({ ...o, [s.id]: 'sent' }))
    }
    if (!alive.current) return
    setRunning(false)
    setRan(sent)
    onDone(sent)
  }
  const statusOf = (s: Step): { text: string; tone?: 'muted' | 'attn' } => {
    const o = outcomes[s.id]
    const way = s.action === 'deliver' ? 'E-post, som kopia' : 'E-post'
    if (o === 'sending') return { text: 'Skickar…', tone: 'muted' }
    if (o === 'sent') return { text: `Skickad (${way})` }
    if (s.action === 'skip') return { text: s.why, tone: s.quiet ? 'muted' : 'attn' }
    return { text: way }
  }
  const warning = !issues ? 'Fakturorna, bokföringen och påminnelserna påverkas inte.' : booksAtIssue ? 'En skickad faktura kan inte ändras, bara krediteras. Verifikaten kan bara rättas eller stornas.' : 'En skickad faktura kan inte ändras, bara krediteras.'
  return (
    <Dialog
      open={open}
      onClose={() => !running && onClose()}
      wide
      title={toSend.length === 1 ? '1 faktura skickas' : `${toSend.length} fakturor skickas`}
      foot={
        ran ? (
          <Btn kind="primary" onClick={onClose}>Stäng</Btn>
        ) : (
          <div className="pa-cfoot">
            {toSend.length > 0 && <AttnLine>{warning}</AttnLine>}
            <div className="pa-cfoot-btns">
              <Btn kind="ghost" onClick={onClose} disabled={running}>Avbryt</Btn>
              <Btn kind="primary" onClick={() => void go()} disabled={running || toSend.length === 0}>
                {running ? `Skickar ${done} av ${toSend.length}…` : issues && booksAtIssue ? 'Bokför och skicka' : 'Skicka'}
              </Btn>
            </div>
          </div>
        )
      }
    >
      <div className="pa-cbody">
        <p className="pa-muted">
          {booksAtIssue
            ? 'Varje faktura skickas till sin kund på det sätt kundkortet anger, en i taget. Ett utkast får fakturanummer och bokförs först. En faktura som bara markerats som skickad skickas som den är, och en som redan har skickats härifrån hoppas över.'
            : 'Varje faktura skickas till sin kund på det sätt kundkortet anger, en i taget. Ett utkast får fakturanummer först. En faktura som bara markerats som skickad skickas som den är, och en som redan har skickats härifrån hoppas över.'}
        </p>
        <div className="pa-bsend-wrap">
          <table className="pa-table pa-bsend" aria-label="Fakturor som skickas">
            <thead>
              <tr>
                <th>Faktura</th>
                <th>Kund</th>
                <th className="is-r">Belopp</th>
                <th>Skickas som</th>
              </tr>
            </thead>
            <tbody>
              {list.map((i, k) => {
                const st = statusOf(plan[k])
                const now = b.invoices.find((x) => x.id === i.id) ?? i
                return (
                  <tr key={i.id}>
                    <td className="pa-num is-nowrap">{now.state === 'draft' ? 'Utkast' : invNo(now)}</td>
                    <td className="is-cut">{b.custName(i.cust)}</td>
                    <td className="is-r pa-num is-nowrap">{num(i.total)} kr</td>
                    <td className={cx(st.tone === 'muted' && 'pa-muted', st.tone === 'attn' && 'pa-attn')}>{st.text}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {resendable > 0 && !ran && (
          <label className="pa-bsend-resend">
            <input type="checkbox" className="pa-check" checked={resend} disabled={running} onChange={(e) => setResend(e.target.checked)} />
            <span>{resendable === 1 ? 'Mejla en kopia även till den som redan har fått fakturan med e-post' : `Mejla en kopia även till de ${resendable} som redan har fått fakturan med e-post`}</span>
          </label>
        )}
        {toSend.length === 0 && !ran && <p className="pa-muted">Inget av det markerade kan skickas härifrån.</p>}
        {ran && <p>{ran.length === 1 ? '1 faktura skickades.' : `${ran.length} fakturor skickades.`}</p>}
      </div>
    </Dialog>
  )
}


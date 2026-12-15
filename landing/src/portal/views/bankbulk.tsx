// Bankrader's bulk actions, as the app's transactions page: Granska och bokför (BatchCategorySelector:
// one category, and its moms, for every ticked row, one verifikat each), Bokför i klump (BulkBookDialog:
// one samlingsverifikation for rows of one day and one direction), Ignorera and Ta bort.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ACCOUNTS, type Line } from '../model'
import { useStore, type BankView } from '../store'
import { Btn, Dialog, useToast } from '../ui'
import { cx, dateText, kr, num } from '../format'

/** The app's categories (transaction-types.ts EXPENSE_ and INCOME_CATEGORIES) with their accounts. */
const EXPENSES: [label: string, acc: string, vat: number][] = [
  ['Representation', '6072', 0],
  ['Utrustning', '5410', 25],
  ['Programvara', '5420', 25],
  ['Material', '5460', 25],
  ['Resor', '5800', 6],
  ['Kontor', '6110', 25],
  ['Bil & drivmedel', '5611', 25],
  ['Telefon & internet', '6200', 25],
  ['Marknadsföring', '5910', 25],
  ['Konsulter', '6530', 25],
  ['Utbildning', '6991', 25],
  ['Bankavgift', '6570', 0],
  ['Kortavgift', '6570', 0],
  ['Valutaväxling', '7960', 0],
  ['Övrigt', '6991', 25],
]
const INCOMES: [label: string, acc: string, vat: number][] = [
  ['Tjänster', '3001', 25],
  ['Produkter', '3001', 25],
  ['Övrigt', '3900', 0],
]
/** Momsbehandling: Enligt kategori, or one rate for all. */
const VAT_CHOICES: [key: string, label: string, rate: number | null][] = [
  ['auto', 'Enligt kategori', null],
  ['25', 'Moms 25%', 25],
  ['12', 'Moms 12%', 12],
  ['6', 'Moms 6%', 6],
  ['0', 'Ingen moms', 0],
]

/**
 * Granska och bokför, as the app's BatchCategorySelector: "Bokför N transaktioner", a category chip
 * for all of them (Kostnader and Intäkter), Momsbehandling, and one verifikat per row; while it runs
 * the title counts ("Bokför 2/5...").
 */
export function BatchBookDialog({ open, onClose, rows, onBook }: { open: boolean; onClose: () => void; rows: BankView[]; onBook: (acc: string, vat: number, step: (done: number) => void) => Promise<void> }) {
  const [pick, setPick] = useState<{ acc: string; vat: number; key: string } | null>(null)
  const [vatKey, setVatKey] = useState('auto')
  const [done, setDone] = useState<number | null>(null)
  // How many as the dialog opened: booked rows leave the list while it runs.
  const [n] = useState(rows.length)
  const run = async () => {
    if (!pick || done !== null) return
    const rate = VAT_CHOICES.find((v) => v[0] === vatKey)?.[2] ?? null
    setDone(0)
    await onBook(pick.acc, rate ?? pick.vat, (k) => setDone(k))
  }
  const chips = (label: string, list: typeof EXPENSES, kind: string) => (
    <div className="pa-bchipgroup">
      <p className="pa-bchiplabel">{label}</p>
      <div className="pa-bchips">
        {list.map(([l, acc, vat]) => {
          const key = `${kind}-${l}`
          return (
            <button key={key} type="button" className="pa-bchip" aria-pressed={pick?.key === key} disabled={done !== null} onClick={() => setPick({ acc, vat, key })}>
              {l}
            </button>
          )
        })}
      </div>
    </div>
  )
  return (
    <Dialog
      open={open}
      onClose={() => done === null && onClose()}
      wide
      title={done !== null ? `Bokför ${done}/${n}...` : `Bokför ${n} transaktioner`}
      foot={
        <>
          <p className="pa-consequence">{done !== null ? `${done} av ${n} klara` : 'Ett verifikat per transaktion. Underlag bifogas sedan till varje transaktion.'}</p>
          <Btn kind="ghost" onClick={onClose} disabled={done !== null}>Avbryt</Btn>
          <Btn kind="primary" onClick={() => void run()} disabled={!pick || done !== null}>
            Bokför {n} transaktioner
          </Btn>
        </>
      }
    >
      <div className="pa-cbody">
        <p className="pa-muted">{done !== null ? 'Vänta medan transaktionerna bokförs' : 'Välj en kategori som ska tillämpas på alla valda transaktioner'}</p>
        {chips('Kostnader', EXPENSES, 'x')}
        {chips('Intäkter', INCOMES, 'i')}
        {pick && (
          <label className="pa-sendfield">
            <span>Momsbehandling</span>
            <select className="pa-select" value={vatKey} disabled={done !== null} onChange={(e) => setVatKey(e.target.value)}>
              {VAT_CHOICES.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </Dialog>
  )
}

/** The rows' common day and direction, or why they cannot be booked together. */
export function togetherOf(rows: BankView[]): { date: string; income: boolean } | null {
  if (rows.length < 2) return null
  const date = rows[0].date
  const income = rows[0].amount > 0
  return rows.every((r) => r.date === date && r.amount > 0 === income) ? { date, income } : null
}

/**
 * Bokför i klump, as the app's BulkBookDialog: one samlingsverifikation for the ticked rows of one day
 * and one direction (BFL 5 kap 6 §), from a category with its moms, with a line per transaction or
 * the amounts summed per account, the verifikat's text, a preview of its lines and the checks that it
 * balances and matches the bank.
 */
export function BulkTogetherDialog({ open, onClose, rows, onDone }: { open: boolean; onClose: () => void; rows: BankView[]; onDone: (v: string) => void }) {
  const { act } = useStore()
  const toast = useToast()
  const common = togetherOf(rows)
  const list = common?.income ? INCOMES : EXPENSES
  const [pick, setPick] = useState(0)
  const [mode, setMode] = useState<'per' | 'sum'>('per')
  const [text, setText] = useState(common ? `Samlingsverifikation ${dateText(common.date)}` : '')
  const [label, acc, rate] = list[Math.min(pick, list.length - 1)]
  const lines: Line[] = useMemo(() => {
    const per = rows.map((r) => {
      const gross = Math.abs(r.amount)
      const tax = Math.round((gross * rate) / (100 + rate))
      return { r, gross, tax }
    })
    const out: Line[] = []
    const income = !!common?.income
    const vatAcc = income ? (rate === 12 ? '2621' : rate === 6 ? '2631' : '2611') : '2641'
    if (mode === 'per') {
      for (const { gross, tax } of per) {
        out.push(income ? { a: acc, d: 0, c: gross - tax } : { a: acc, d: gross - tax, c: 0 })
        if (tax) out.push(income ? { a: vatAcc, d: 0, c: tax } : { a: vatAcc, d: tax, c: 0 })
      }
    } else {
      const net = per.reduce((s, x) => s + x.gross - x.tax, 0)
      const tax = per.reduce((s, x) => s + x.tax, 0)
      out.push(income ? { a: acc, d: 0, c: net } : { a: acc, d: net, c: 0 })
      if (tax) out.push(income ? { a: vatAcc, d: 0, c: tax } : { a: vatAcc, d: tax, c: 0 })
    }
    const total = per.reduce((s, x) => s + x.gross, 0)
    out.push(income ? { a: '1930', d: total, c: 0 } : { a: '1930', d: 0, c: total })
    return out
  }, [rows, acc, rate, mode, common?.income])
  const debit = lines.reduce((s, l) => s + l.d, 0)
  const credit = lines.reduce((s, l) => s + l.c, 0)
  const total = rows.reduce((s, r) => s + Math.abs(r.amount), 0)
  const book = () => {
    if (!common || debit !== credit) return
    const v = act.bookTogether(rows.map((r) => r.id), { date: common.date, text: text.trim() || `Samlingsverifikation ${dateText(common.date)}`, lines })
    if (!v) return toast('Bokföringen misslyckades', 'Raderna är redan bokförda.', { bad: true })
    toast('Samlingsverifikation skapad', `${rows.length} transaktioner bokförda till verifikat ${v.replace(/^V\d{4}-/, 'V')}.`)
    onClose()
    onDone(v)
  }
  if (!common) return null
  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title={`Bokför ${rows.length} transaktioner från ${dateText(common.date)}`}
      foot={
        <>
          <p className="pa-consequence">Skapar en samlingsverifikation på {kr(total)} för {rows.length} transaktioner.</p>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" onClick={book} disabled={debit !== credit}>Bekräfta bokföring</Btn>
        </>
      }
    >
      <div className="pa-cbody pa-klump">
        <p className="pa-muted">{common.income ? 'Skapa en samlingsverifikation som täcker alla valda inbetalningar (BFL 5 kap 6§).' : 'Skapa en samlingsverifikation som täcker alla valda utbetalningar (BFL 5 kap 6§).'}</p>
        <section>
          <h3 className="pa-bchiplabel">Kategori</h3>
          <div className="pa-bchips">
            {list.map(([l], i) => (
              <button key={l} type="button" className="pa-bchip" aria-pressed={i === pick} onClick={() => setPick(i)}>
                {l}
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3 className="pa-bchiplabel">Hur ska raderna grupperas?</h3>
          <div className="pa-klump-modes" role="radiogroup" aria-label="Hur ska raderna grupperas?">
            {(
              [
                ['per', 'En rad per transaktion', 'Behåller spårbarhet per transaktion: fler rader.'],
                ['sum', 'Summera per konto', 'Kompakt verifikation: alla belopp summeras per konto.'],
              ] as const
            ).map(([k, l, h]) => (
              <label key={k} className={cx('pa-klump-mode', mode === k && 'is-on')}>
                <input type="radio" name="klump-mode" checked={mode === k} onChange={() => setMode(k)} />
                <span>
                  <span className="pa-strong">{l}</span>
                  <span className="pa-muted pa-xs" style={{ display: 'block' }}>{h}</span>
                </span>
              </label>
            ))}
          </div>
        </section>
        <label className="pa-sendfield">
          <span>Beskrivning på verifikationen</span>
          <input className="pa-input" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <section>
          <h3 className="pa-bchiplabel">Förhandsvisning ({lines.length} rader)</h3>
          <table className="pa-table pa-bsend">
            <thead>
              <tr>
                <th>Konto</th>
                <th>Beskrivning</th>
                <th className="is-r">Debet</th>
                <th className="is-r">Kredit</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td className="pa-num">{l.a}</td>
                  <td className="is-cut pa-muted">{l.a === acc ? `${label}, ${ACCOUNTS[l.a] ?? ''}`.replace(/, $/, '') : ACCOUNTS[l.a] ?? ''}</td>
                  <td className="is-r pa-num">{l.d ? num(l.d) : ''}</td>
                  <td className="is-r pa-num">{l.c ? num(l.c) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={cx('pa-xs', debit === credit ? 'pa-muted' : 'pa-attn')} style={{ marginTop: 6 }}>
            {debit === credit ? 'Verifikationen balanserar.' : `Verifikationen balanserar inte (differens ${num(debit - credit)}).`} Bankraden matchar transaktionerna.
          </p>
        </section>
      </div>
    </Dialog>
  )
}

/** Ignorera or Ta bort's confirm, as the app's: what happens, and the one button that does it. */
export function BankConfirm({ open, onClose, title, text, cta, onConfirm }: { open: boolean; onClose: () => void; title: string; text: string; cta: string; onConfirm: () => void }) {
  return (
    <Dialog
      open={open}
      narrow
      onClose={onClose}
      title={title}
      enter={onConfirm}
      enterAll="primary"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" onClick={onConfirm}>{cta}</Btn>
        </>
      }
    >
      <p className="pa-muted">{text}</p>
    </Dialog>
  )
}

/** Runs the batch a few rows at a time, as the app books five at once, and says how far it is. */
export function useBatch() {
  const alive = useRef(true)
  useEffect(() => () => void (alive.current = false), [])
  return async (ids: string[], each: (id: string) => boolean, step: (done: number) => void) => {
    const ok: string[] = []
    for (let i = 0; i < ids.length; i++) {
      if (!alive.current) break
      if (each(ids[i])) ok.push(ids[i])
      step(i + 1)
      await new Promise((r) => setTimeout(r, 140))
    }
    return ok
  }
}


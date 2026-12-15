// Rättelser of a booked verifikat, as the app's: Stryk rader i verifikatet, Ändra text eller datum,
// Rätta rader (ändringsverifikat), Rätta datum, Återför (storno) and Radera verifikat, each its own
// dialog. Opened from the verifikat's page and from its row in Verifikat (?ratta=<kind> on the page),
// this file is fetched when either is drawn, so it is in before a way is picked.
import { useState, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { Icon } from '../icons'
import { ACCOUNTS, OPEN_YEAR, TODAY, type Line, type Voucher } from '../model'
import { canDeleteVoucher, filedVatAt, firstOpenDay, invNo, isUnsent, lockedThrough, pathsOf, periodOf, useStore, type Books } from '../store'
import { accLabel } from '../dialogs'
import { AttnLine, Badge, Btn, Dialog, Field, useToast } from '../ui'
import { cx, num } from '../format'

export type RattaKind = 'stryk' | 'text' | 'rader' | 'datum' | 'storno' | 'radera'
export const RATTA_KINDS: RattaKind[] = ['stryk', 'text', 'rader', 'datum', 'storno', 'radera']

const LAW = 'En bokförd verifikation kan inte ändras direkt: enligt bokföringslagen måste varje rättelse vara spårbar i efterhand.'
const explain = (...more: string[]) => (
  <>
    <p>{LAW}</p>
    {more.map((t) => (
      <p key={t}>{t}</p>
    ))}
  </>
)
const label = (v: Voucher) => `V${v.no}`
/** A whole-krona amount from what was typed ("1 250", "1250,00"). */
const n = (s: string) => Math.round(Number(s.replace(/\s/g, '').replace(',', '.')) || 0)
const side = (l: Line) => (l.d > 0 ? `${num(l.d)} D` : `${num(l.c)} K`)

/** The right dialog for the way picked; Rätta rader, Rätta datum and Återför ask first when an
 *  invoice, a pay run, an asset or a periodisering owns the verifikat, as the app's. */
export function RattaDialog({ v, kind, onClose }: { v: Voucher; kind: RattaKind; onClose: () => void }) {
  const { books: b } = useStore()
  const owner = kind === 'rader' || kind === 'datum' || kind === 'storno' ? ownerOf(b, v) : null
  const [past, setPast] = useState(false)
  if (owner && !past) return <OwnerDialog owner={owner} intent={kind === 'storno' ? 'reverse' : 'correct'} onProceed={() => setPast(true)} onClose={onClose} />
  if (kind === 'stryk') return <StrikeDialog v={v} onClose={onClose} />
  if (kind === 'text') return <MetaDialog v={v} onClose={onClose} />
  if (kind === 'rader') return <CorrectLinesDialog v={v} onClose={onClose} />
  if (kind === 'datum') return <RecordateDialog v={v} onClose={onClose} />
  if (kind === 'storno') return <ReverseDialog v={v} onClose={onClose} />
  return <DeleteDialog v={v} onClose={onClose} />
}

// ---------------------------------------------------------------- who owns a verifikat

type OwnerKind = 'invoice' | 'credit_note' | 'supplier_invoice' | 'salary_run' | 'asset' | 'accrual_schedule'
type OwnerAction = 'credit_invoice' | 'open_invoice' | 'open_supplier_invoice' | 'open_salary_run' | 'open_asset' | 'open_accrual'
type Owner = { kind: OwnerKind; label: string; action: OwnerAction; href: string }

const OWNER_NAME: Record<OwnerKind, string> = {
  invoice: 'faktura',
  credit_note: 'kreditfaktura',
  supplier_invoice: 'leverantörsfaktura',
  salary_run: 'lönekörning',
  asset: 'anläggningstillgång',
  accrual_schedule: 'periodisering',
}
const OWNER_BODY: Record<OwnerAction, string> = {
  credit_invoice: 'Ska fakturan bort ur bokföringen, kreditera den. Då följer fakturan, kundreskontran och periodiseringarna med.',
  open_invoice: 'Ändringar av fakturan görs på fakturan, så att reskontran följer med.',
  open_supplier_invoice: 'Ändringar av fakturan görs på fakturan, så att reskontran följer med.',
  open_accrual: 'Periodiseringen bokför sina månader själv. Ändringar görs på periodiseringen, så att månaderna följer med.',
  open_asset: 'Avskrivningar och avyttringar bokförs från anläggningsregistret. Ändringar görs där, så att registret följer med.',
  open_salary_run: 'Lönekörningens verifikationer hör ihop. Korrigera hela lönekörningen, så vänds de tillsammans.',
}
const OWNER_LEFT: Record<OwnerKind, string> = {
  invoice: 'Ändrar du bara verifikationen följer inte fakturan med, och en senare kreditering utgår från fakturan, inte från din ändring.',
  credit_note: 'Ändrar du bara verifikationen står fakturan kvar som krediterad.',
  supplier_invoice: 'Ändrar du bara verifikationen följer inte fakturan med, och en senare kreditering utgår från fakturan, inte från din ändring.',
  accrual_schedule: 'Ändrar du bara verifikationen räknar periodiseringen fortfarande med månaden som bokförd.',
  asset: 'Ändrar du bara verifikationen räknar anläggningsregistret fortfarande med den.',
  salary_run: 'Ändrar du bara verifikationen står lönekörningen kvar som bokförd.',
}
const OWNER_GO: Record<OwnerAction, string> = {
  credit_invoice: 'Kreditera fakturan',
  open_invoice: 'Öppna fakturan',
  open_supplier_invoice: 'Öppna fakturan',
  open_accrual: 'Öppna periodiseringar',
  open_asset: 'Öppna anläggningsregistret',
  open_salary_run: 'Öppna lönekörningen',
}

/** What owns a verifikat, as the app's voucher-owner (the chain's first verifikat decides): the invoice
 *  it books (Kreditera while it can be credited), a supplier invoice, a pay run, an asset's
 *  depreciation or a periodisering's month. Payments and the rest are nobody's. */
function ownerOf(b: Books, v: Voucher): Owner | null {
  let root = v
  for (let i = 0; i < 8 && root.corr; i++) root = b.voucher(root.corr) ?? root
  if (root.kind === 'sale' && root.ref) {
    const inv = b.invoices.find((i) => i.id === root.ref)
    if (!inv) return null
    const no = invNo(inv)
    if (inv.credit) return { kind: 'credit_note', label: no, action: 'open_invoice', href: `/invoices/${inv.id}` }
    // As the app's isCreditableInvoiceStatus: sent, overdue or paid, and not credited already.
    const credit = !inv.self && !inv.creditUndone && (inv.state === 'sent' || inv.state === 'paid') && !isUnsent(inv) && !b.invoices.some((x) => x.credit?.of === inv.id && !x.credit.undone)
    return { kind: 'invoice', label: no, action: credit ? 'credit_invoice' : 'open_invoice', href: credit ? `/invoices/${inv.id}/credit` : `/invoices/${inv.id}` }
  }
  if (root.kind === 'purchase' && root.ref) {
    const s = b.sinvoices.find((x) => x.id === root.ref)
    return s ? { kind: 'supplier_invoice', label: s.ref, action: 'open_supplier_invoice', href: `/supplier-invoices/${s.id}` } : null
  }
  if (root.kind === 'salary' && root.ref?.startsWith('run-')) return { kind: 'salary_run', label: '', action: 'open_salary_run', href: `/salary/${root.ref}` }
  if (root.kind === 'dep') return { kind: 'asset', label: '', action: 'open_asset', href: '/assets' }
  if (root.kind === 'accrual') return { kind: 'accrual_schedule', label: '', action: 'open_accrual', href: '/bookkeeping/periodiseringar' }
  return null
}

function OwnerDialog({ owner, intent, onProceed, onClose }: { owner: Owner; intent: 'reverse' | 'correct'; onProceed: () => void; onClose: () => void }) {
  const [, navigate] = useLocation()
  return (
    <Dialog
      open
      narrow
      onClose={onClose}
      title={`Verifikationen hör till ${`${OWNER_NAME[owner.kind]} ${owner.label}`.trim()}`}
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn onClick={onProceed}>{intent === 'reverse' ? 'Vänd bara verifikationen' : 'Rätta bara verifikationen'}</Btn>
          <Btn kind="primary" onClick={() => navigate(owner.href)}>{OWNER_GO[owner.action]}</Btn>
        </>
      }
    >
      <p className="pa-muted">
        {OWNER_BODY[owner.action]} {OWNER_LEFT[owner.kind]}
      </p>
    </Dialog>
  )
}

// ---------------------------------------------------------------- lines typed in a dialog

type Row = { a: string; d: string; c: string }
const rowOf = (l: Line): Row => ({ a: l.a, d: l.d ? String(l.d) : '', c: l.c ? String(l.c) : '' })
const lineOf = (r: Row): Line => ({ a: r.a, d: n(r.d), c: n(r.c) })
const ACCOUNT_LIST = Object.keys(ACCOUNTS)

/** Rows of a verifikat being written: Konto, Debet, Kredit and a way to take a row away. */
function RowsEditor({ rows, onChange, minRows = 0 }: { rows: Row[]; onChange: (r: Row[]) => void; minRows?: number }) {
  const set = (i: number, p: Partial<Row>) => onChange(rows.map((x, k) => (k === i ? { ...x, ...p } : x)))
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="pa-lines is-vouch">
        <thead>
          <tr>
            <th>Konto</th>
            <th style={{ width: 110 }}>Debet</th>
            <th style={{ width: 110 }}>Kredit</th>
            <th style={{ width: 40 }} />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td className="is-acc">
                <select className="pa-select" value={r.a} aria-label="Konto" onChange={(e) => set(i, { a: e.target.value })}>
                  {r.a === '' && (
                    <option value="" disabled>
                      Välj konto
                    </option>
                  )}
                  {(ACCOUNT_LIST.includes(r.a) || r.a === '' ? ACCOUNT_LIST : [r.a, ...ACCOUNT_LIST]).map((a) => (
                    <option key={a} value={a}>
                      {accLabel(a)}
                    </option>
                  ))}
                </select>
              </td>
              <td className="is-d">
                <span className="pa-cell-label" aria-hidden="true">Debet</span>
                <input className="pa-input is-num" inputMode="numeric" value={r.d} aria-label="Debet" onChange={(e) => set(i, { d: e.target.value, c: e.target.value ? '' : r.c })} />
              </td>
              <td className="is-c">
                <span className="pa-cell-label" aria-hidden="true">Kredit</span>
                <input className="pa-input is-num" inputMode="numeric" value={r.c} aria-label="Kredit" onChange={(e) => set(i, { c: e.target.value, d: e.target.value ? '' : r.d })} />
              </td>
              <td className="is-del">
                <Btn kind="ghost" size="icon" icon="trash" title="Ta bort rad" aria-label="Ta bort rad" disabled={rows.length <= minRows} onClick={() => onChange(rows.filter((_, k) => k !== i))} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------- Stryk rader i verifikatet

function StrikeDialog({ v, onClose }: { v: Voucher; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [struck, setStruck] = useState<number[]>([])
  const [rows, setRows] = useState<Row[]>([])
  const filed = periodOf(b, v.date) === 'open' ? filedVatAt(b, v.date) : null
  const kept = v.lines.filter((_, i) => !struck.includes(i))
  const after = [...kept, ...rows.map(lineOf)]
  const debit = after.reduce((s, l) => s + l.d, 0)
  const credit = after.reduce((s, l) => s + l.c, 0)
  const changed = struck.length > 0 || rows.length > 0
  const balanced = debit === credit && debit > 0
  const rowsOk = rows.every((r) => /^\d{4}$/.test(r.a) && (n(r.d) > 0) !== (n(r.c) > 0))
  const ok = changed && balanced && rowsOk && after.length >= 2
  const why = !changed ? null : !balanced ? 'Debet och kredit måste vara lika och större än 0 efter rättelsen.' : after.length < 2 ? 'Verifikationen måste ha minst två rader efter rättelsen. Använd Återför (storno) för att makulera hela verifikatet.' : null
  const save = () => {
    if (!ok) return
    if (!act.strikeLines(v.id, struck, rows.map(lineOf))) return toast('Kunde inte rätta verifikationen', 'Verifikatet kan inte rättas i en låst period.', { bad: true })
    toast('Verifikationen rättad', 'De strukna raderna visas överstrukna i verifikatet.')
    onClose()
  }
  return (
    <Dialog
      open
      wide
      hold="edited"
      onClose={onClose}
      title="Stryk rader i verifikatet"
      help={explain(
        'Här stryks felaktiga rader och ersätts direkt i samma verifikat, utan ändringsverifikation. Det fungerar bara i öppna, olåsta perioder.',
        'Varje rättelse loggas med vem och när, och de ursprungliga raderna förblir synliga i verifikatets rättelsehistorik.',
        'Om månaden redan är momsdeklarerad kan en ändring av momskonton påverka den inlämnade deklarationen.',
      )}
      foot={
        <>
          {why && <p className="pa-consequence pa-ratta-bad">{why}</p>}
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={!ok} onClick={save}>Rätta verifikatet</Btn>
        </>
      }
    >
      <div className="pa-form is-wide pa-ratta">
        <p className="pa-muted">De strukna raderna förblir synliga (överstrukna) i verifikatet.</p>
        {filed && <AttnLine>Momsdeklarationen för {filed.period} är redan inlämnad ({filed.on}). Ändrar rättelsen underlaget för den kan deklarationen behöva rättas.</AttnLine>}
        <div>
          <p className="pa-label">Markera rader som ska strykas</p>
          <div className="pa-strikelist">
            {v.lines.map((l, i) => {
              const on = struck.includes(i)
              return (
                <label key={i} className={cx('pa-strikerow', on && 'is-struck')}>
                  <input type="checkbox" checked={on} onChange={() => setStruck((s) => (on ? s.filter((x) => x !== i) : [...s, i]))} />
                  <span className="pa-strikerow-acc">
                    <span className="pa-mono">{l.a}</span> {ACCOUNTS[l.a] ?? ''}
                  </span>
                  <span className="pa-num">{side(l)}</span>
                </label>
              )
            })}
          </div>
        </div>
        <div>
          <p className="pa-label">Ersättningsrader</p>
          <p className="pa-xs pa-muted" style={{ marginTop: 2 }}>Lägg till de rader som ska gälla i stället. Verifikationen måste balansera efter rättelsen.</p>
          {rows.length > 0 && (
            <div style={{ marginTop: 10 }}>
              <RowsEditor rows={rows} onChange={setRows} />
            </div>
          )}
          <Btn kind="ghost" icon="plus" onClick={() => setRows((r) => [...r, { a: '', d: '', c: '' }])}>
            Lägg till rad
          </Btn>
        </div>
        <p className={cx('pa-ratta-sums', changed && !balanced && 'is-off')}>
          <span>Debet efter rättelse: {num(debit)}</span>
          <span>Kredit efter rättelse: {num(credit)}</span>
        </p>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Ändra text eller datum

function MetaDialog({ v, onClose }: { v: Voucher; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [text, setText] = useState(v.text)
  const [date, setDate] = useState(v.date)
  const fixed = v.kind === 'vat'
  const inYear = date >= `${v.y}-01-01` && date <= `${v.y}-12-31`
  const lock = date !== v.date && periodOf(b, date) === 'locked' ? `Perioden är låst t.o.m. ${lockedThrough(b)}.` : null
  const dateError = !date ? undefined : !inYear ? `Nytt datum måste ligga inom samma bokföringsperiod (${v.y}-01-01 till ${v.y}-12-31). Använd "Rätta datum" för att byta period.` : lock ?? undefined
  // A move out of the verifikat's own filed momsperiod, or into a filed one, may change what went in.
  const from = filedVatAt(b, v.date)
  const to = inYear && date !== v.date ? filedVatAt(b, date) : null
  const moveNote = date !== v.date && inYear && (to ?? from) && (to?.period ?? null) !== (from?.period ?? null) ? (to ? `Momsdeklarationen för ${to.period} är redan inlämnad (${to.on}). Ändrar flytten underlaget för den kan deklarationen behöva rättas.` : `Momsdeklarationen för ${from?.period} är redan inlämnad (${from?.on}). Ändrar rättelsen underlaget för den kan deklarationen behöva rättas.`) : null
  const ok = ((text.trim() !== v.text && text.trim() !== '') || (date !== v.date && date !== '')) && !dateError
  const save = () => {
    if (!ok) return
    if (!act.correctMeta(v.id, text, date)) return toast('Kunde inte rätta verifikationen', 'Ingenting ändrades.', { bad: true })
    toast('Verifikationen rättad', 'Ändringen har loggats i verifikatets rättelsehistorik.')
    onClose()
  }
  return (
    <Dialog
      open
      narrow
      hold="edited"
      enter={save}
      onClose={onClose}
      title="Ändra text eller datum"
      help={explain(
        'Verifikationstexten och datumet kan rättas här utan ändringsverifikation.',
        'Varje rättelse loggas med vem och när, och det ursprungliga innehållet förblir synligt i verifikatets rättelsehistorik.',
        'Om månaden redan är momsdeklarerad kan en datumflytt påverka den inlämnade deklarationen.',
      )}
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={!ok} onClick={save}>Spara rättelse</Btn>
        </>
      }
    >
      <div className="pa-form">
        <p className="pa-muted">Datumet kan bara flyttas inom samma bokföringsperiod: använd "Rätta datum" för att byta period.</p>
        <Field label="Verifikationstext">
          <input className="pa-input" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Field label="Datum" error={dateError} hint={fixed ? 'Datumet på den här verifikationstypen kan inte ändras.' : undefined}>
          <input className="pa-input" type="date" value={date} disabled={fixed} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {moveNote && <AttnLine>{moveNote}</AttnLine>}
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Rätta rader (ändringsverifikat)

/** Each account's net (debet − kredit) in some lines. */
function netByAccount(lines: Line[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const l of lines) m.set(l.a, (m.get(l.a) ?? 0) + l.d - l.c)
  return m
}
const signed = (x: number) => (x === 0 ? '-' : `${x > 0 ? '+' : '−'}${num(Math.abs(x))}`)

function CorrectLinesDialog({ v, onClose }: { v: Voucher; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const period = periodOf(b, v.date)
  const open = period === 'open'
  const prefill = `Rättelse: ${v.text}`
  const [text, setText] = useState(prefill)
  const [date, setDate] = useState(open ? v.date : '')
  const [rows, setRows] = useState<Row[]>(() => v.lines.map(rowOf))
  const [swapAsk, setSwapAsk] = useState(false)
  const lines = rows.map(lineOf)
  const debit = lines.reduce((s, l) => s + l.d, 0)
  const credit = lines.reduce((s, l) => s + l.c, 0)
  const balanced = debit === credit && debit > 0
  const filled = rows.length >= 2 && rows.every((r) => /^\d{4}$/.test(r.a))
  const dateOk = !date || periodOf(b, date) === 'open'
  const ok = balanced && filled && (!!date || !open) && dateOk
  const same = (x: Line[], y: Line[]) => x.length === y.length && x.every((l, i) => l.a === y[i].a && l.d === y[i].d && l.c === y[i].c)
  const swapped = same(lines, v.lines.map((l) => ({ a: l.a, d: l.c, c: l.d })))
  // Effekt per konto: what the storno and the rättelse do to each account, on top of the original.
  const orig = netByAccount(v.lines)
  const corr = netByAccount(lines.filter((l) => /^\d{4}$/.test(l.a)))
  const accounts = [...new Set([...orig.keys(), ...corr.keys()])].sort()
  const book = () => {
    if (same(lines, v.lines)) return toast('Kunde inte spara ändringsverifikation', 'Rättelsen är identisk med originalverifikationen: inget har ändrats.', { bad: true })
    const out = act.correctLines(v.id, { text: text.trim() !== prefill && text.trim() ? text.trim() : undefined, date: date && date !== (open ? v.date : '') ? date : undefined, lines })
    if (!out) return toast('Kunde inte spara ändringsverifikation', 'Det finns ingen öppen period att bokföra rättelsen i.', { bad: true })
    toast('Ändringsverifikation skapad', 'Storno och rättelse har bokförts.', { label: 'Visa rättelsen', run: () => navigate(`/bookkeeping/${out.corrected}`) })
    onClose()
  }
  const submit = () => {
    if (!ok) return
    if (swapped) return setSwapAsk(true)
    book()
  }
  const day = firstOpenDay(b)
  return (
    <>
      <Dialog
        open
        wide
        hold="edited"
        onClose={onClose}
        title="Skapa ändringsverifikation"
        help={explain(
          'Här skapas automatiskt en stornoverifikation som nollställer originalet och en ny verifikation med dina rättade uppgifter. Stornon bokförs på originalets datum, rättelsen på det datum du anger: samma som originalets om du inte ändrar det.',
          'Spårbarheten ligger i stornokedjan: originalet, stornoverifikationen och ändringsverifikationen förblir synliga i bokföringen och länkade till varandra.',
          'Tar du bort ett konto ur de rättade raderna nollställs det (stornon återför det). Vill du bara återföra hela verifikatet utan att ersätta det, använd Återför (storno) istället.',
        )}
        foot={
          <>
            <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
            <Btn kind="primary" disabled={!ok} onClick={submit}>Skapa ändringsverifikation</Btn>
          </>
        }
      >
        <div className="pa-form is-wide pa-ratta">
          <div className="pa-ratta-orig">
            <p>
              <span className="pa-muted">Original</span>
              <span className="pa-mono">{label(v)}</span>
              <span className="pa-muted">{v.date}</span>
            </p>
            <p className="pa-strong">{v.text}</p>
          </div>
          <div>
            <p className="pa-ratta-head">
              <span className="pa-label">Effekt per konto</span>
              <span className="pa-xs pa-muted">Debet − Kredit</span>
            </p>
            <div className="pa-tablewrap">
              <table className="pa-table pa-ratta-effect">
                <thead>
                  <tr>
                    <th>Konto</th>
                    <th className="is-r">Original</th>
                    <th className="is-r">Storno</th>
                    <th className="is-r">Rättelse</th>
                    <th className="is-r">Förändring</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((a) => {
                    const o = orig.get(a) ?? 0
                    const c = corr.get(a)
                    return (
                      <tr key={a}>
                        <td title={ACCOUNTS[a]}>
                          <span className="pa-mono">{a}</span> <span className="pa-muted pa-accname">{ACCOUNTS[a] ?? ''}</span>
                        </td>
                        <td className="is-r pa-num">{signed(o)}</td>
                        <td className="is-r pa-num">{signed(-o)}</td>
                        <td className="is-r pa-num">{c === undefined ? <span className="pa-muted">tas bort</span> : signed(c)}</td>
                        <td className="is-r pa-num pa-strong">{signed(-o + (c ?? 0))}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="pa-xs pa-muted" style={{ marginTop: 6 }}>Förändring = storno + rättelse. Det är det netto som tillkommer ovanpå originalet när du bokför. Ett konto du tar bort nollställs av stornon.</p>
            {!balanced && <p className="pa-xs pa-ratta-bad" style={{ marginTop: 4 }}>Förslaget balanserar inte ännu: debet och kredit i rättelsen måste vara lika.</p>}
          </div>
          <Field label="Verifikationstext" hint="Texten på den nya verifikationen. Ändra den om originalets beskrivning inte längre stämmer, till exempel när rättelsen byter konto.">
            <input className="pa-input" value={text} placeholder={prefill} onChange={(e) => setText(e.target.value)} />
          </Field>
          <Field
            label="Datum för rättelsen"
            error={date && !dateOk ? (periodOf(b, date) === 'locked' ? `Perioden är låst t.o.m. ${lockedThrough(b)}.` : `Räkenskapsåret ${OPEN_YEAR} är det enda öppna.`) : undefined}
            hint={open ? `Stornon bokförs på originalets datum (${v.date}). Rättelsen bokförs på det här datumet, i det räkenskapsår datumet hör till.` : `Originalets period är låst eller stängd. Stornot bokförs i första öppna period och rättelsen samma dag, om du inte väljer ett eget datum. Båda hänvisar till ${label(v)} (${v.date}), som står kvar oförändrat.`}
          >
            <input className="pa-input" type="date" value={date} placeholder={day} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {period === 'closed' && (
            <AttnLine>Felet hör till ett år som är stängt med bokslut. Rättelsen bokförs i det öppna året och påverkar dess resultat. Är felet väsentligt och följer företaget K3 rättas det i stället mot eget kapital vid årets ingång (rättelse av fel, K3 punkt 10.12); K2 tillåter båda vägarna (punkt 2.12). Ändrar rättelsen varken resultatet eller balansräkningen, till exempel ett konto inom samma post, behövs ingen bokning.</AttnLine>
          )}
          <div>
            <p className="pa-label">Rättade rader</p>
            <p className="pa-xs pa-muted" style={{ margin: '2px 0 10px' }}>Stornon som nollställer {label(v)} bokförs automatiskt, den ska du inte skriva själv. Ange raderna som verifikationen borde ha haft: alla konton som ska finnas kvar måste stå kvar.</p>
            <RowsEditor rows={rows} onChange={setRows} minRows={2} />
            <Btn kind="ghost" icon="plus" onClick={() => setRows((r) => [...r, { a: '', d: '', c: '' }])}>
              Lägg till rad
            </Btn>
            {swapped && (
              <AttnLine action={{ label: 'Börja om från originalets rader', onClick: () => setRows(v.lines.map(rowOf)) }}>
                Raderna är originalets med debet och kredit omkastade, en andra återföring av {label(v)}.
              </AttnLine>
            )}
          </div>
          <p className={cx('pa-ratta-sums', debit !== credit && 'is-off')}>
            <span>Debet: {num(debit)}</span>
            <span>Kredit: {num(credit)}</span>
          </p>
          {debit !== credit && debit + credit > 0 && <p className="pa-xs pa-ratta-bad">Debet och kredit måste vara lika och större än 0.</p>}
        </div>
      </Dialog>
      <Dialog
        open={swapAsk}
        narrow
        onClose={() => setSwapAsk(false)}
        title="Rättelsen vänder originalet en gång till"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setSwapAsk(false)}>Avbryt</Btn>
            <Btn kind="primary" onClick={() => { setSwapAsk(false); book() }}>Sidorna var omkastade, rätta</Btn>
          </>
        }
      >
        <p className="pa-muted">
          Raderna är originalets med debet och kredit omkastade. Stornon nollställer redan {label(v)}, så rättelsen skulle vända beloppen en gång till och kontona hamnar på minus originalet. Vill du bara ta bort verifikationen: avbryt och använd Återför (storno). Fortsätt bara om {label(v)} bokfördes med debet och kredit omkastade.
        </p>
      </Dialog>
    </>
  )
}

// ---------------------------------------------------------------- Rätta datum

function RecordateDialog({ v, onClose }: { v: Voucher; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [date, setDate] = useState(v.date)
  const target = periodOf(b, date)
  const moved = !!date && date !== v.date
  const ok = moved && target === 'open'
  const filed = moved && target === 'open' ? filedVatAt(b, date) : null
  let says: ReactNode = null
  if (moved) {
    if (target === 'none') says = <p className="pa-xs pa-ratta-bad">Det finns ingen räkenskapsperiod som täcker datumet. Skapa eller öppna räkenskapsåret först.</p>
    else if (target === 'closed')
      says = (
        <p className="pa-xs pa-ratta-bad">
          Räkenskapsåret som täcker datumet är stängt med bokslut, så inget kan bokföras eller stornas där. Är årsredovisningen för året inte undertecknad, fastställd eller inskickad kan företagets ägare öppna året igen under Inställningar → Bokföring → Räkenskapsår. Annars rättar du verifikatet med Rätta rader: stornot och det rättade verifikatet bokförs då i första öppna period, med hänvisning till originalet.
        </p>
      )
    else if (target === 'locked') says = <p className="pa-xs pa-ratta-bad">Perioden är låst t.o.m. {lockedThrough(b)}. Lås upp perioden för att flytta verifikationen dit.</p>
    else
      says = (
        <>
          <p className="pa-xs pa-muted">→ Flyttas till Räkenskapsår {date.slice(0, 4)}</p>
          {filed ? (
            <AttnLine>Momsdeklarationen för {filed.period} är redan inlämnad ({filed.on}). Ändrar flytten underlaget för den kan deklarationen behöva rättas.</AttnLine>
          ) : date < TODAY ? (
            <p className="pa-xs pa-muted">Om momsen för perioden redan är inlämnad kan du behöva lämna en rättad momsdeklaration.</p>
          ) : null}
        </>
      )
  }
  const save = () => {
    if (!ok) return
    const out = act.recordate(v.id, date)
    if (!out) return toast('Kunde inte flytta verifikationen', 'Perioden är inte öppen.', { bad: true })
    toast('Verifikationen flyttad', 'En storno och en rättelse med rätt datum har bokförts.', { label: 'Visa rättelsen', run: () => navigate(`/bookkeeping/${out.corrected}`) })
    onClose()
  }
  return (
    <Dialog
      open
      hold="edited"
      enter={save}
      onClose={onClose}
      title="Rätta datum"
      help={explain(
        'Raderna behålls oförändrade: en stornoverifikation nollställer originalet i sin period, och en ny verifikation bokförs med samma rader på det nya datumet.',
        'Spårbarheten ligger i stornokedjan: originalet, stornoverifikationen och den nya verifikationen förblir synliga i bokföringen och länkade till varandra.',
      )}
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={!ok} onClick={save}>Flytta verifikationen</Btn>
        </>
      }
    >
      <div className="pa-form">
        <div className="pa-ratta-orig">
          <p>
            <span className="pa-mono">{label(v)}</span>
            <span className="pa-muted">{v.date}</span>
            <Badge tone="outline">Original</Badge>
          </p>
          <p className="pa-strong">{v.text}</p>
        </div>
        <Field label="Nytt datum">
          <input className="pa-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {says}
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Återför (storno)

function ReverseDialog({ v, onClose }: { v: Voucher; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const go = () => {
    const nv = act.reverse(v.id)
    if (!nv) return toast('Kunde inte återföra verifikat', 'Verifikatet kan bara återföras i en öppen period.', { bad: true })
    toast('Storno skapad', `Stornoverifikation ${nv.replace(/^V\d{4}-/, 'V')} har bokförts.`)
    onClose()
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title="Återför verifikat"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Tillbaka</Btn>
          <Btn kind="primary" onClick={go}>Skapa storno</Btn>
        </>
      }
    >
      <div className="pa-form">
        <p className="pa-muted pa-xs" style={{ marginTop: -4 }}>Granska uppgifterna innan du bekräftar</p>
        <div>
          <p className="pa-strong">Återför {label(v)} med en storno</p>
          <p className="pa-muted" style={{ marginTop: 4 }}>
            En stornoverifikation som speglar och nollställer verifikatet bokförs. Originalet raderas inte: det markeras som omfört och kedjan original → storno förblir spårbar (BFL 5 kap. 5 §). Vill du istället byta konton eller belopp, använd Rätta.
          </p>
        </div>
        <AttnLine>Kopplade banktransaktioner återgår till "Att bokföra" och eventuell faktura- eller betalningsstatus återställs. En stornoverifikation skapas och kan inte ändras efteråt.</AttnLine>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Radera verifikat

function DeleteDialog({ v, onClose }: { v: Voucher; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const can = canDeleteVoucher(b, v)
  const go = () => {
    if (!act.deleteVoucher(v.id)) {
      toast('Kunde inte radera', 'Bara det sista verifikatet i serien kan raderas, i en öppen period.', { bad: true })
      return onClose()
    }
    toast('Verifikat raderat', `Verifikat ${label(v)} har raderats.`)
    navigate('/bookkeeping')
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title="Radera verifikat"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Tillbaka</Btn>
          <Btn kind="danger" disabled={!can} onClick={go}>Radera permanent</Btn>
        </>
      }
    >
      <div className="pa-form">
        <p className="pa-muted pa-xs" style={{ marginTop: -4 }}>Granska uppgifterna innan du bekräftar</p>
        <p className="pa-muted">Verifikatet och dess kontorader tas bort. Kopplade transaktioner och fakturor behåller sina uppgifter men markeras som ej bokförda. Underlag (kvitton, dokument) behålls men avlänkas.</p>
        <AttnLine>Verifikat {label(v)} raderas permanent. Denna åtgärd kan inte ångras.</AttnLine>
      </div>
    </Dialog>
  )
}

/** Whether a way is open on this verifikat now (a reload or a shared address may ask for one that is not). */
export function rattaOpen(b: Books, v: Voucher, kind: RattaKind): boolean {
  const p = pathsOf(b, v)
  if (kind === 'stryk') return p.inline.includes('strike')
  if (kind === 'text') return p.inline.includes('meta')
  if (kind === 'rader') return p.storno.includes('lines')
  if (kind === 'datum') return p.storno.includes('date')
  if (kind === 'storno') return p.storno.includes('reverse')
  return canDeleteVoucher(b, v)
}


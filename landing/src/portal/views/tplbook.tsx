// Bokför från mall, as the app's TemplateBookDialog: the template picker (Vanliga mallar by family,
// Fler mallar behind a fold, a search over all of them), then date, amount and verifikationstext, and
// the mall's kontering computed from the amount, editable before booking, booked once it balances.
// Its own file (with the standard templates and their BAS names), fetched while Verifikat is open.
import { useMemo, useState } from 'react'
import { useLocation } from 'wouter'
import { Icon } from '../icons'
import { ACCOUNTS, OPEN_YEAR, TODAY, type Line } from '../model'
import { useStore } from '../store'
import { Btn, Dialog, Field, useToast } from '../ui'
import { cx, num } from '../format'
import STD from './stdTemplates.json'
import BAS from './basNames.json'

type Std = [id: string, name: string, group: string, debit: string, credit: string, vat: number, dir: string, text: string, abOnly: number, common: number, treatment: string]
const TEMPLATES = STD as unknown as Std[]
const NAMES = BAS as Record<string, string>
const accName = (a: string) => ACCOUNTS[a] ?? NAMES[a] ?? ''
/** Every account a line can take: the company's and the ones the templates book on. */
const ACCOUNT_OPTIONS = [...new Set([...Object.keys(ACCOUNTS), ...Object.keys(NAMES)])].sort()

/** The note the app's dense row gives a template's VAT (tx_template_picker vat_*). */
const VAT_NOTE: Record<string, string> = {
  standard_25: '25% moms',
  reduced_12: '12% moms',
  reduced_6: '6% moms',
  reverse_charge: 'Omvänd moms',
  export: 'Momsfri (export)',
  exempt: 'Momsfri',
}
/** The account a row shows: the cost or income side, not the bank (the app's categoryAccount). */
const categoryAccount = (t: Std) => (t[3].startsWith('19') ? t[4] : t[3])

type EditLine = { a: string; d: string; c: string }

/** The mall's kontering for a total including VAT, as the app computes a static template's lines. */
function seedLines(t: Std, total: number): EditLine[] {
  const [, , , debit, credit, rate, dir, , , , treatment] = t
  const r2 = (n: number) => Math.round(n * 100) / 100
  const s = (n: number) => (n ? String(r2(n)).replace('.', ',') : '')
  const vat = rate ? r2((total * rate) / (1 + rate)) : 0
  if (treatment === 'reverse_charge') {
    // Omvänd skattskyldighet: the purchase at its full amount, and 25 % both as beräknad ingående moms
    // and as utgående moms, so nothing is paid to the seller for it.
    const rc = r2(total * 0.25)
    return [
      { a: debit, d: s(total), c: '' },
      { a: '2645', d: s(rc), c: '' },
      { a: '2614', d: '', c: s(rc) },
      { a: credit, d: '', c: s(total) },
    ]
  }
  if (dir === 'income') {
    const out = rate === 0.12 ? '2621' : rate === 0.06 ? '2631' : '2611'
    return [{ a: debit, d: s(total), c: '' }, { a: credit, d: '', c: s(total - vat) }, ...(vat ? [{ a: out, d: '', c: s(vat) }] : [])]
  }
  if (dir === 'expense') return [{ a: debit, d: s(total - vat), c: '' }, ...(vat ? [{ a: '2641', d: s(vat), c: '' }] : []), { a: credit, d: '', c: s(total) }]
  return [{ a: debit, d: s(total), c: '' }, { a: credit, d: '', c: s(total) }]
}

/** Kronor as the demo writes them, with öre only when there are any: 1250 kr, 13,000 kr, 999,20 kr. */
const money = (n: number) => {
  const r = Math.round(n * 100) / 100
  if (Number.isInteger(r)) return `${num(r)} kr`
  const whole = Math.trunc(r)
  return `${num(whole)},${String(Math.round(Math.abs(r - whole) * 100)).padStart(2, '0')} kr`
}

const parse = (v: string) => {
  const n = Number(v.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : NaN
}

export function TemplateBookDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const hidden = String(b.settings['tpl-hidden'] ?? '').split(',').filter(Boolean)
  const shown = TEMPLATES.filter((t) => !hidden.includes(t[0]))
  const [sel, setSel] = useState<Std | null>(null)
  const [search, setSearch] = useState('')
  const [more, setMore] = useState(false)
  const [date, setDate] = useState(TODAY)
  const [amount, setAmount] = useState('')
  const [text, setText] = useState<string | null>(null)
  const [edits, setEdits] = useState<EditLine[] | null>(null)
  const total = parse(amount)
  const seeded = useMemo(() => (sel && total > 0 ? seedLines(sel, total) : []), [sel, total])
  const lines = edits ?? seeded
  const reset = () => {
    setSel(null)
    setSearch('')
    setMore(false)
    setDate(TODAY)
    setAmount('')
    setText(null)
    setEdits(null)
  }
  const close = () => {
    reset()
    onClose()
  }
  const pick = (t: Std) => {
    setSel(t)
    setEdits(null)
    setText(null)
  }
  const edit = (i: number, patch: Partial<EditLine>) => setEdits(lines.map((l, k) => (k === i ? { ...l, ...patch } : l)))
  const debit = lines.reduce((s, l) => s + (parse(l.d) || 0), 0)
  const credit = lines.reduce((s, l) => s + (parse(l.c) || 0), 0)
  const incomplete = lines.some((l) => !l.a || Number.isNaN(parse(l.d || '0')) || Number.isNaN(parse(l.c || '0')))
  const diff = Math.round((debit - credit) * 100) / 100
  const description = (text ?? sel?.[1] ?? '').trim()
  const inYear = date.startsWith(String(OPEN_YEAR))
  const balanced = !incomplete && diff === 0 && debit > 0
  const ok = !!sel && lines.length > 0 && balanced && !!description && inYear
  const next = Math.max(0, ...b.vouchers.filter((v) => v.y === OPEN_YEAR).map((v) => v.no)) + 1
  const book = () => {
    const booked: Line[] = lines.filter((l) => parse(l.d) || parse(l.c)).map((l) => ({ a: l.a, d: parse(l.d) || 0, c: parse(l.c) || 0 }))
    const v = act.manualVoucher({ date, text: description, lines: booked })
    toast('Verifikat bokfört', `Verifikat V${next} har bokförts.`)
    close()
    if (v) navigate(`/bookkeeping/${v}`)
  }

  // The picker: with nothing typed the common templates by family and the rest behind Fler mallar;
  // typed, every template whose name, description, family or account has the words.
  const needle = search.trim().toLowerCase()
  const hits = needle ? shown.filter((t) => needle.split(/\s+/).every((w) => `${t[1]} ${t[7]} ${t[2]} ${t[3]} ${t[4]} ${accName(categoryAccount(t))}`.toLowerCase().includes(w))) : []
  const byGroup = (list: Std[]) => {
    const groups: [string, Std[]][] = []
    for (const t of list) {
      const g = groups.find(([name]) => name === t[2])
      if (g) g[1].push(t)
      else groups.push([t[2], [t]])
    }
    return groups
  }
  const row = (t: Std) => (
    <button key={t[0]} type="button" className="pa-tplpick-row" onClick={() => pick(t)}>
      <span className="pa-tplpick-name">{t[1]}</span>
      {VAT_NOTE[t[10]] && <span className="pa-tplpick-note">{VAT_NOTE[t[10]]}</span>}
      <span className="pa-tplpick-acc">{categoryAccount(t)}</span>
    </button>
  )
  const common = shown.filter((t) => t[9])
  const rest = shown.filter((t) => !t[9])

  return (
    <Dialog
      open={open}
      onClose={close}
      title={sel ? sel[1] : 'Bokför från mall'}
      wide={!!sel}
      foot={
        sel ? (
          <>
            <Btn kind="ghost" onClick={close}>Avbryt</Btn>
            <Btn kind="primary" disabled={!ok} onClick={book}>Bokför</Btn>
          </>
        ) : undefined
      }
    >
      {!sel ? (
        <div className="pa-tplpick">
          <div className="pa-tplpick-search">
            <Icon name="magnifyingGlass" className="pa-i" />
            <input className="pa-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Sök mall..." aria-label="Sök mall" autoFocus />
          </div>
          <div className="pa-tplpick-list">
            {needle ? (
              <div>
                <p className="pa-tplpick-head">{hits.length === 0 ? 'Inga resultat' : `${hits.length} resultat`}</p>
                <div className="pa-tplpick-rows">{hits.map(row)}</div>
              </div>
            ) : (
              <>
                <div>
                  <p className="pa-tplpick-head">Vanliga mallar</p>
                  {byGroup(common).map(([g, list]) => (
                    <div key={g} className="pa-tplpick-group">
                      <p className="pa-tplpick-sub">{g}</p>
                      <div className="pa-tplpick-rows">{list.map(row)}</div>
                    </div>
                  ))}
                </div>
                {rest.length > 0 && (
                  <div>
                    <button type="button" className="pa-tplpick-more" aria-expanded={more} onClick={() => setMore((v) => !v)}>
                      <span>Fler mallar ({rest.length})</span>
                      <Icon name={more ? 'chevronUp' : 'chevronDown'} className="pa-i" />
                    </button>
                    {more &&
                      byGroup(rest).map(([g, list]) => (
                        <div key={g} className="pa-tplpick-group">
                          <p className="pa-tplpick-sub">{g}</p>
                          <div className="pa-tplpick-rows">{list.map(row)}</div>
                        </div>
                      ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="pa-form is-wide" style={{ gap: 16 }}>
          <button type="button" className="pa-tplback" onClick={() => setSel(null)}>
            <Icon name="arrowLeft" className="pa-i" />
            Välj en annan mall
          </button>
          <div className="pa-row2 is-fixed">
            <Field label="Datum" error={inYear ? undefined : `Det finns inget räkenskapsår som täcker det valda datumet. ${OPEN_YEAR} är det öppna.`}>
              <input className="pa-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Belopp (inkl. moms)">
              <input
                className="pa-input pa-num"
                inputMode="decimal"
                placeholder="0,00"
                value={amount}
                autoFocus
                onChange={(e) => {
                  setAmount(e.target.value)
                  setEdits(null)
                }}
              />
            </Field>
          </div>
          <Field label="Beskrivning" error={description ? undefined : 'Ange en beskrivning'}>
            <input className="pa-input" value={text ?? sel[1]} placeholder="Verifikationstext..." onChange={(e) => setText(e.target.value)} />
          </Field>
          {lines.length === 0 ? (
            <p className="pa-tplempty">Ange ett belopp så räknas konteringen fram</p>
          ) : (
            <div className="pa-tplwrap">
              <p className="pa-xs pa-muted">Ändra konton och belopp innan du bokför, mallen ändras inte. Dubbelklicka på ett belopp så fylls skillnaden i.</p>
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
                    {lines.map((l, i) => {
                      // Double-click: the amount that makes the verifikat balance, on this side.
                      const fill = (side: 'd' | 'c') => {
                        const others = lines.reduce((s, x, k) => (k === i ? s : s + (parse(x.d) || 0) - (parse(x.c) || 0)), 0)
                        const want = side === 'd' ? -others : others
                        if (want > 0) edit(i, side === 'd' ? { d: String(Math.round(want * 100) / 100).replace('.', ','), c: '' } : { c: String(Math.round(want * 100) / 100).replace('.', ','), d: '' })
                      }
                      return (
                        <tr key={i}>
                          <td className="is-acc">
                            <select className="pa-select" value={l.a} aria-label="Konto" onChange={(e) => edit(i, { a: e.target.value })}>
                              {!l.a && <option value="">Välj konto</option>}
                              {ACCOUNT_OPTIONS.map((a) => (
                                <option key={a} value={a}>
                                  {`${a} ${accName(a)}`.trim()}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="is-d">
                            <span className="pa-cell-label" aria-hidden="true">Debet</span>
                            <input className="pa-input is-num" inputMode="decimal" value={l.d} aria-label="Debet" title="Dubbelklicka för att fylla i beloppet som får verifikatet att balansera" onDoubleClick={() => fill('d')} onChange={(e) => edit(i, { d: e.target.value, c: e.target.value ? '' : l.c })} />
                          </td>
                          <td className="is-c">
                            <span className="pa-cell-label" aria-hidden="true">Kredit</span>
                            <input className="pa-input is-num" inputMode="decimal" value={l.c} aria-label="Kredit" title="Dubbelklicka för att fylla i beloppet som får verifikatet att balansera" onDoubleClick={() => fill('c')} onChange={(e) => edit(i, { c: e.target.value, d: e.target.value ? '' : l.d })} />
                          </td>
                          <td className="is-del">
                            {lines.length > 2 && <Btn kind="ghost" size="icon" icon="trash" title="Ta bort raden" onClick={() => setEdits(lines.filter((_, k) => k !== i))} />}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <div className="pa-tplfoot">
                <Btn kind="ghost" icon="plus" onClick={() => setEdits([...lines, { a: '', d: '', c: '' }])}>Lägg till rad</Btn>
                {edits && (
                  <Btn kind="ghost" icon="arrowUturnLeft" onClick={() => setEdits(null)}>
                    Återställ mallens rader
                  </Btn>
                )}
              </div>
              <div className={cx('pa-tplbal', balanced ? 'is-ok' : 'is-off')}>
                <span>
                  {balanced && <Icon name="check" className="pa-i" />}
                  {balanced ? 'Balanserar' : incomplete ? 'En rad saknar konto eller har ett ogiltigt belopp' : diff !== 0 ? `Balanserar inte, differens ${money(Math.abs(diff))}` : 'Balanserar inte'}
                </span>
                <span className="pa-num">
                  {money(debit)} / {money(credit)}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </Dialog>
  )
}

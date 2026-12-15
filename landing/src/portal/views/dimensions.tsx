// Dimensioner, as the app's: the register (DimensionsManager) with its value drawer and dimension
// dialogs, Tagga historik (BulkTagWorkbench), the value picker (DimensionCombobox), the line fields
// (LineDimensionFields) and Ändra dimensioner on a posted line (RetagLineDialog). A file of its own,
// fetched while the demo is idle or at once when the address is one of its pages.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'wouter'
import { Icon } from '../icons'
import { ACCOUNTS, OPEN_YEAR, TODAY, type Dim, type DimVal, type Voucher } from '../model'
import { reversesOf, useStore, type Books, type DimTags } from '../store'
import { Badge, Btn, Dialog, Empty, Field, Page, Portal, Search, Switch, Table, useKeptHere, useQuery, useToast, type Col } from '../ui'
import { cx, kr, num } from '../format'
import { exportName, saveBlob, xlsx } from '../xlsx'

/** The app's code rule (types.ts): 1-20 letters (Å, Ä and Ö too), digits, _ + and -. */
export const CODE_RE = /^[A-Za-z0-9ÅÄÖåäö_+-]{1,20}$/

/** "Kostnadsställe UTV · Projekt P001", as the workbench's chips. */
const chipText = (b: Books, tags: DimTags) =>
  Object.entries(tags)
    .filter(([, code]) => !!code)
    .sort(([x], [y]) => Number(x) - Number(y))
    .map(([no, code]) => `${b.dims.find((x) => x.no === Number(no))?.name ?? `Dim ${no}`} ${code}`)
    .join(' · ')

// ---------------------------------------------------------------- the value picker

/**
 * The app's DimensionCombobox: a mono field, "Sök värde…", a list of the dimension's active values
 * (the code, then the name when it differs), and "Skapa ny "KOD"" for a new valid code, which makes
 * the value with its code as name. Unknown text goes back on blur; an emptied field clears the tag.
 */
export function DimPicker({ dim, value, onChange, id, small, noCreate, withArchived }: { dim: Dim; value: string; onChange: (code: string) => void; id?: string; small?: boolean; noCreate?: boolean; withArchived?: boolean }) {
  const { books: b, act } = useStore()
  const vals = b.dimVals.filter((v) => v.dim === dim.no && (v.active || withArchived))
  const [text, setText] = useState(value)
  const [open, setOpen] = useState(false)
  const [mark, setMark] = useState(0)
  const [err, setErr] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ top: -9999, left: -9999, width: 320 })
  useEffect(() => setText(value), [value])
  const q = text.trim().toLowerCase()
  const typing = text !== value
  const hits = typing && q ? vals.filter((v) => v.code.toLowerCase().includes(q) || v.name.toLowerCase().includes(q)) : vals
  const canCreate = !noCreate && typing && CODE_RE.test(text.trim()) && !b.dimVals.some((v) => v.dim === dim.no && v.code.toLowerCase() === q)
  const rows = hits.length + (canCreate ? 1 : 0)
  const picked = b.dimVals.find((v) => v.dim === dim.no && v.code === value)
  useLayoutEffect(() => {
    if (!open || !field.current) return
    const place = () => {
      const r = field.current!.getBoundingClientRect()
      const width = Math.max(320, r.width)
      setPos({ top: r.bottom + 4, left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), width: Math.min(width, window.innerWidth - 16) })
    }
    place()
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
    }
  }, [open])
  const pick = (code: string) => {
    onChange(code)
    setText(code)
    setOpen(false)
    setErr('')
  }
  const create = () => {
    const code = text.trim()
    const e = act.addDimVal({ dim: dim.no, code, name: code, active: true })
    if (e) return setErr(e)
    pick(code)
  }
  return (
    <div className="pa-dimpick">
      <input
        ref={field}
        id={id}
        className={cx('pa-input pa-mono', small && 'is-small')}
        value={text}
        placeholder="Sök värde…"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-label={dim.name}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value)
          setOpen(true)
          setMark(0)
          setErr('')
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setOpen(true)
            setMark((m) => Math.min(rows - 1, m + 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setMark((m) => Math.max(0, m - 1))
          } else if (e.key === 'Enter' && open) {
            e.preventDefault()
            if (mark < hits.length) pick(hits[mark].code)
            else if (canCreate) create()
          } else if (e.key === 'Escape' && open) {
            e.stopPropagation()
            setOpen(false)
            setText(value)
          }
        }}
        onBlur={(e) => {
          if (list.current?.contains(e.relatedTarget as Node | null)) return
          setOpen(false)
          if (!text.trim()) {
            if (value) onChange('')
            setText('')
          } else {
            const exact = vals.find((v) => v.code.toLowerCase() === text.trim().toLowerCase())
            if (exact) pick(exact.code)
            else setText(value)
          }
        }}
      />
      {picked && picked.name !== picked.code && !typing && <span className="pa-dimpick-name">{picked.name}</span>}
      {open && (
        <Portal>
          <div ref={list} className="pa-pop pa-dimpick-list" style={{ top: pos.top, left: pos.left, width: pos.width }} role="listbox" data-dialog-companion="">
            {hits.length === 0 && !canCreate && <p className="pa-dimpick-none">Hittade inget värde som matchar.</p>}
            {hits.map((v, i) => (
              <button
                key={v.id}
                type="button"
                role="option"
                aria-selected={v.code === value}
                className={cx('pa-dimpick-row', i === mark && 'is-mark')}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setMark(i)}
                onClick={() => pick(v.code)}
              >
                <span className="pa-mono">{v.code}</span>
                <span className="pa-muted">{v.name !== v.code ? v.name : ''}</span>
                {!v.active && <Badge tone="outline">Arkiverad</Badge>}
              </button>
            ))}
            {canCreate && (
              <button
                type="button"
                role="option"
                aria-selected={false}
                className={cx('pa-dimpick-row is-create', mark === hits.length && 'is-mark')}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setMark(hits.length)}
                onClick={create}
              >
                <Icon name="plus" />
                <span>Skapa ny "{text.trim()}"</span>
              </button>
            )}
            {err && <p className="pa-dimpick-err">{err}</p>}
          </div>
        </Portal>
      )}
    </div>
  )
}

/** The app's LineDimensionFields: one picker per active dimension, two columns, the name above each. */
export function DimFields({ value, onChange, small }: { value: DimTags; onChange: (v: DimTags) => void; small?: boolean }) {
  const { books: b } = useStore()
  return (
    <div className={cx('pa-dimfields', small && 'is-stacked')}>
      {b.dims
        .filter((d) => d.active)
        .map((d) => (
          <label key={d.no} className="pa-dimfield">
            <span className="pa-dimfield-label">{d.name}</span>
            <DimPicker dim={d} value={value[d.no] ?? ''} small={small} onChange={(code) => onChange({ ...value, [d.no]: code })} />
          </label>
        ))}
    </div>
  )
}

// ---------------------------------------------------------------- the register

type SortKey = 'code' | 'name' | 'start' | 'end' | 'status'
const collate = new Intl.Collator('sv', { sensitivity: 'base', numeric: true })

/** /dimensions: one segment per dimension, its values in a sortable table, "Tagga historik" and "Nytt värde". */
export function DimensionsPage() {
  const { books: b } = useStore()
  const [q, setQ] = useQuery()
  const dims = b.dims
  const cur = dims.find((d) => String(d.no) === q.get('dim')) ?? dims[0]
  const [search, setSearch] = useKeptHere('dim-sok', '')
  const [sort, setSort] = useKeptHere<{ key: SortKey; dir: 1 | -1 }>('dim-sort', { key: 'code', dir: 1 })
  const valueId = q.get('varde')
  const dimDlg = q.get('dimension')
  const vals = cur ? b.dimVals.filter((v) => v.dim === cur.no) : []
  const term = search.trim().toLowerCase()
  const shown = (term ? vals.filter((v) => v.code.toLowerCase().includes(term) || v.name.toLowerCase().includes(term)) : vals).slice().sort((x, y) => {
    const by = (k: SortKey) =>
      k === 'status' ? Number(!x.active) - Number(!y.active) || collate.compare(x.code, y.code) : k === 'start' ? (x.start ?? '').localeCompare(y.start ?? '') : k === 'end' ? (x.end ?? '').localeCompare(y.end ?? '') : collate.compare(x[k], y[k])
    return by(sort.key) * sort.dir
  })
  const head = (key: SortKey, label: string) => (
    <button type="button" className="pa-sorthead" onClick={() => setSort((s) => ({ key, dir: s.key === key ? ((-s.dir) as 1 | -1) : 1 }))}>
      {label}
      <Icon name={sort.key === key ? (sort.dir === 1 ? 'chevronUp' : 'chevronDown') : 'chevronUpDown'} />
    </button>
  )
  const accumulating = !!cur && !cur.resets
  const cols: Col<DimVal>[] = [
    { key: 'code', label: head('code', 'Kod'), cell: (v) => <span className="pa-mono">{v.code}</span>, phone: 'sub', shrink: true },
    { key: 'name', label: head('name', 'Namn'), cell: (v) => <span className="pa-dimval-name">{v.name}</span>, phone: 'title' },
    ...(accumulating
      ? ([
          { key: 'start', label: head('start', 'Start'), cell: (v) => <span className="pa-muted">{v.start ?? ''}</span>, align: 'r', phone: false, shrink: true },
          { key: 'end', label: head('end', 'Slut'), cell: (v) => <span className="pa-muted">{v.end ?? ''}</span>, align: 'r', phone: false, shrink: true },
        ] as Col<DimVal>[])
      : []),
    { key: 'status', label: head('status', 'Status'), cell: (v) => (v.active ? <span className="pa-muted">Aktiv</span> : <Badge tone="outline">Arkiverad</Badge>), phone: 'amount', shrink: true },
  ]
  const parent = cur?.parent ? dims.find((d) => d.no === cur.parent) : undefined
  return (
    <Page
      title="Dimensioner"
      actions={
        <>
          <Btn kind="ghost" size="tb" href="/dimensions/tagging" className="pa-quietlink">Tagga historik</Btn>
          <Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('varde', 'ny')} disabled={!cur}>Nytt värde</Btn>
        </>
      }
    >
      <div className="pa-dimtools">
        {dims.length > 0 && (
          <div className="pa-seg" role="group" aria-label="Dimension">
            {dims.map((d) => {
              const n = b.dimVals.filter((v) => v.dim === d.no).length
              return (
                <button
                  key={d.no}
                  type="button"
                  aria-pressed={d.no === cur?.no}
                  onClick={() => {
                    setQ('dim', String(d.no))
                    setSearch('')
                  }}
                >
                  {d.name}
                  {n > 0 && <span className="pa-c">{n}</span>}
                  {!d.active && <Badge tone="outline">Arkiverad</Badge>}
                </button>
              )
            })}
          </div>
        )}
        <Btn size="tb" icon="plus" onClick={() => setQ('dimension', 'ny')}>Ny dimension</Btn>
        {cur && <Btn size="tb" onClick={() => setQ('dimension', 'redigera')}>Redigera dimension</Btn>}
        <div className="pa-dimtools-search">
          <Search value={search} onChange={setSearch} placeholder="Sök på kod eller namn…" />
        </div>
      </div>
      {cur?.parent && <p className="pa-xs pa-muted pa-dimsub">Underdimension till {parent?.name ?? `#${cur.parent}`}</p>}
      {cur && vals.length === 0 ? (
        <Empty icon="hashtag" title="Inga värden ännu" text={`Skapa värden för ${cur.name} för att kunna tagga verifikatrader och följa upp resultatet.`}>
          <Btn icon="plus" onClick={() => setQ('varde', 'ny')}>Nytt värde</Btn>
        </Empty>
      ) : shown.length === 0 && term ? (
        <p className="pa-dl-none">
          Inget värde matchar ”{search.trim()}”.{' '}
          <button type="button" className="pa-quiet" onClick={() => setSearch('')}>
            Rensa sökningen
          </button>
        </p>
      ) : (
        <Table rows={shown} cols={cols} rowKey={(v) => v.id} onRow={(v) => setQ('varde', v.id)} limit={200} />
      )}
      {cur && valueId && <ValueDrawer dim={cur} val={valueId === 'ny' ? null : b.dimVals.find((v) => v.id === valueId) ?? null} onClose={() => setQ('varde', null)} />}
      {dimDlg === 'ny' && <NewDimDialog onClose={() => setQ('dimension', null)} onMade={(no) => { setQ('dimension', null); setQ('dim', String(no)); setSearch('') }} />}
      {dimDlg === 'redigera' && cur && <EditDimDialog dim={cur} onClose={() => setQ('dimension', null)} onGone={() => { setQ('dimension', null); setQ('dim', null) }} />}
    </Page>
  )
}

/** Nytt värde / Redigera värde, as the app's drawer and DimensionValueForm. */
function ValueDrawer({ dim, val, onClose }: { dim: Dim; val: DimVal | null; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const key = val ? val.id : `ny-${dim.no}`
  const [draft, setDraft] = useKeptHere<{ for: string; code: string; name: string; start: string; end: string; active: boolean } | null>('dimvarde-utkast', null)
  const f = draft && draft.for === key ? draft : { for: key, code: val?.code ?? '', name: val?.name ?? '', start: val?.start ?? '', end: val?.end ?? '', active: val?.active ?? true }
  const set = (p: Partial<typeof f>) => setDraft({ ...f, ...p })
  const [tried, setTried] = useState(false)
  const [ask, setAsk] = useState(false)
  const accumulating = !dim.resets
  const errCode = !val && !CODE_RE.test(f.code.trim()) ? 'Ogiltig kod: 1-20 tecken, endast bokstäver, siffror samt _ + -' : ''
  const errName = !f.name.trim() || f.name.trim().length > 120 ? 'Ange ett namn (1-120 tecken).' : ''
  const errEnd = accumulating && f.start && f.end && f.end < f.start ? 'Slutdatum kan inte vara före startdatum.' : ''
  const close = () => {
    setDraft(null)
    onClose()
  }
  const save = () => {
    setTried(true)
    if (errCode || errName || errEnd) return
    const fields = { name: f.name.trim(), active: f.active, start: accumulating ? f.start || undefined : undefined, end: accumulating ? f.end || undefined : undefined }
    const e = val ? act.editDimVal(val.id, fields) : act.addDimVal({ dim: dim.no, code: f.code.trim(), ...fields })
    if (e) return toast('Kunde inte spara', e, { bad: true })
    if (val) toast('Värde uppdaterat')
    else toast('Värde skapat', `${f.code.trim()} har lagts till i registret`)
    close()
  }
  return (
    <>
      <Dialog open drawer hold="edited" onClose={close} title={val ? 'Redigera värde' : `Nytt värde: ${dim.name}`}>
        <form
          className="pa-form"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <Field label="Kod" hint={val ? 'Koden kan inte ändras efter att värdet har skapats.' : '1-20 tecken: bokstäver, siffror samt _ + -'} error={tried ? errCode : undefined}>
            <input className="pa-input pa-mono" value={f.code} disabled={!!val} autoFocus={!val} onChange={(e) => set({ code: e.target.value })} />
          </Field>
          <Field label="Namn" error={tried ? errName : undefined}>
            <input className="pa-input" value={f.name} autoFocus={!!val} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          {accumulating && (
            <div className="pa-row2">
              <Field label="Startdatum">
                <input className="pa-input" type="date" value={f.start} onChange={(e) => set({ start: e.target.value })} />
              </Field>
              <Field label="Slutdatum" error={tried ? errEnd : undefined}>
                <input className="pa-input" type="date" value={f.end} onChange={(e) => set({ end: e.target.value })} />
              </Field>
            </div>
          )}
          <SwitchRow label="Aktivt" help="Arkiverade värden döljs i väljare men finns kvar på bokförda verifikat." on={f.active} onChange={(v) => set({ active: v })} />
          <div className="pa-formbtns">
            {val && <Btn kind="danger-outline" icon="trash" onClick={() => setAsk(true)}>Ta bort</Btn>}
            <Btn kind="primary" type="submit">{val ? 'Spara' : 'Skapa värde'}</Btn>
          </div>
        </form>
      </Dialog>
      {val && (
        <Dialog
          open={ask}
          narrow
          onClose={() => setAsk(false)}
          title="Ta bort värdet?"
          foot={
            <>
              <Btn kind="ghost" onClick={() => setAsk(false)}>Avbryt</Btn>
              <Btn
                kind="danger"
                onClick={() => {
                  setAsk(false)
                  const e = act.removeDimVal(val.id)
                  if (e) return toast('Kunde inte ta bort', e, { bad: true })
                  toast('Värde borttaget')
                  close()
                }}
              >
                Ta bort
              </Btn>
            </>
          }
        >
          <p className="pa-muted">”{val.code}” tas bort permanent. Värden som används på bokförda verifikat kan inte tas bort: arkivera dem istället.</p>
        </Dialog>
      )}
    </>
  )
}

function SwitchRow({ label, help, on, onChange }: { label: string; help: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="pa-switchrow">
      <span>
        <span className="pa-strong">{label}</span>
        <span className="pa-xs pa-muted" style={{ display: 'block' }}>{help}</span>
      </span>
      <Switch on={on} label={label} onChange={onChange} />
    </div>
  )
}

/** Ny dimension: Namn and Nummer (20 and up; empty takes the next free), whether it resets each year, and under Avancerat its parent. */
function NewDimDialog({ onClose, onMade }: { onClose: () => void; onMade: (no: number) => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [f, setF] = useKeptHere('ny-dimension', { name: '', no: '', resets: true, parent: '', adv: false })
  const [tried, setTried] = useState(false)
  const errName = !f.name.trim() || f.name.trim().length > 60 ? 'Ange ett namn (1-60 tecken).' : ''
  const errNo = f.no.trim() && !(/^\d+$/.test(f.no.trim()) && Number(f.no) >= 20) ? 'Ange ett heltal, 20 eller högre.' : ''
  const reset = () => setF({ name: '', no: '', resets: true, parent: '', adv: false })
  const save = () => {
    setTried(true)
    if (errName || errNo) return
    const r = act.addDim({ name: f.name.trim(), no: f.no.trim() ? Number(f.no) : undefined, resets: f.resets, parent: f.parent ? Number(f.parent) : undefined })
    if (typeof r === 'string') return toast('Kunde inte spara', r, { bad: true })
    toast('Dimension skapad')
    reset()
    onMade(r)
  }
  return (
    <Dialog open onClose={() => { reset(); onClose() }} title="Ny dimension">
      <form
        className="pa-form"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="pa-row2">
          <Field label="Namn" error={tried ? errName : undefined}>
            <input className="pa-input" value={f.name} autoFocus onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Nummer" hint="Lämna tomt för nästa lediga (20+). SIE reserverar 1-19." error={tried ? errNo : undefined}>
            <input className="pa-input" type="number" min={20} value={f.no} onChange={(e) => setF({ ...f, no: e.target.value })} />
          </Field>
        </div>
        <SwitchRow label="Nollställs varje räkenskapsår" help="Saldon per värde börjar om vid nytt räkenskapsår." on={f.resets} onChange={(v) => setF({ ...f, resets: v })} />
        <button type="button" className="pa-disclose" aria-expanded={f.adv} onClick={() => setF({ ...f, adv: !f.adv })}>
          <Icon name="chevronRight" />
          Avancerat
        </button>
        {f.adv && (
          <Field label="Överordnad dimension" hint="Gör den nya dimensionen till en underdimension (SIE #UNDERDIM) av den valda.">
            <select className="pa-select" value={f.parent} onChange={(e) => setF({ ...f, parent: e.target.value })}>
              <option value="">Ingen</option>
              {b.dims
                .filter((d) => d.active)
                .map((d) => (
                  <option key={d.no} value={d.no}>
                    {d.name} ({d.no})
                  </option>
                ))}
            </select>
          </Field>
        )}
        <div className="pa-formbtns">
          <Btn kind="primary" type="submit">Skapa</Btn>
        </div>
      </form>
    </Dialog>
  )
}

/** Redigera dimension: its name (not for Kostnadsställe and Projekt), its place among the others, Aktiv, and Ta bort dimension for one of the company's own. */
function EditDimDialog({ dim, onClose, onGone }: { dim: Dim; onClose: () => void; onGone: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const others = b.dims.filter((d) => d.no !== dim.no)
  const at = b.dims.findIndex((d) => d.no === dim.no)
  const [name, setName] = useState(dim.name)
  const [place, setPlace] = useState(at <= 0 ? 'first' : String(b.dims[at - 1].no))
  const [active, setActive] = useState(dim.active)
  const [ask, setAsk] = useState(false)
  const [tried, setTried] = useState(false)
  const errName = !name.trim() || name.trim().length > 60 ? 'Ange ett namn (1-60 tecken).' : ''
  const save = () => {
    setTried(true)
    if (errName) return
    const e = act.editDim(dim.no, { name: dim.system ? undefined : name.trim(), active }, place === 'first' ? 'first' : Number(place))
    if (e) return toast('Kunde inte spara', e, { bad: true })
    toast('Dimension uppdaterad')
    onClose()
  }
  return (
    <>
      <Dialog open onClose={onClose} title="Redigera dimension">
        <form
          className="pa-form"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <Field label="Namn" hint={dim.system ? 'Systemdimensioner kan inte döpas om.' : undefined} error={tried ? errName : undefined}>
            <input className="pa-input" value={name} disabled={dim.system} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Placering" hint="Styr ordningen på flikarna här och på dimensionsfälten när du taggar rader.">
            <select className="pa-select" value={place} onChange={(e) => setPlace(e.target.value)}>
              <option value="first">Först</option>
              {others.map((d) => (
                <option key={d.no} value={d.no}>
                  Efter {d.name}
                </option>
              ))}
            </select>
          </Field>
          <SwitchRow label="Aktiv" help="Arkiverade dimensioner döljs i väljare men finns kvar på bokförda verifikat." on={active} onChange={setActive} />
          <div className="pa-formbtns">
            {!dim.system && <Btn kind="danger-outline" icon="trash" onClick={() => setAsk(true)}>Ta bort dimension</Btn>}
            <Btn kind="primary" type="submit">Spara</Btn>
          </div>
        </form>
      </Dialog>
      <Dialog
        open={ask}
        narrow
        onClose={() => setAsk(false)}
        title="Ta bort dimensionen?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAsk(false)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                setAsk(false)
                const e = act.removeDim(dim.no)
                if (e) return toast('Kunde inte ta bort', e, { bad: true })
                toast('Dimension borttagen')
                onGone()
              }}
            >
              Ta bort
            </Btn>
          </>
        }
      >
        <p className="pa-muted">”{dim.name}” och alla dess värden tas bort permanent. Det går bara när inget verifikat är bokfört på dimensionen, annars avaktiverar du den istället.</p>
      </Dialog>
    </>
  )
}

// ---------------------------------------------------------------- Ändra dimensioner on a posted line

/** The app's RetagLineDialog: the line's tags, a reason of at least three characters, logged with before and after. */
export function RetagDialog({ v, i, onClose }: { v: Voucher; i: number; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const l = v.lines[i]
  const [tags, setTags] = useState<DimTags>(() => ({ ...b.lineDims(v.id, i) }))
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  return (
    <Dialog
      open
      hold="form"
      onClose={onClose}
      title="Ändra dimensioner"
      foot={
        <>
          <Btn onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={reason.trim().length < 3}
            onClick={() => {
              const r = act.retag(v.id, i, tags, reason.trim())
              if (r === 'same') {
                toast('Inga ändringar', 'Dimensionerna var redan de valda.')
                return onClose()
              }
              if (r) return setErr(r)
              toast('Dimensioner ändrade', 'Ändringen är loggad i ändringshistoriken.')
              onClose()
            }}
          >
            Spara ändring
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <p className="pa-xs pa-muted" style={{ margin: 0 }}>Påverkar endast internredovisningen, inte verifikatet. Ändringen loggas med före/efter och anledning.</p>
        <div className="pa-retag-line">
          <span className="pa-strong">
            {l.a} <span className="pa-muted" style={{ fontWeight: 400 }}>{ACCOUNTS[l.a] ?? ''}</span>
          </span>
          <span className="pa-retag-sub">
            <span className="pa-muted">-</span>
            <span className="pa-num">{l.d ? `${kr(l.d)} Debet` : `${kr(l.c)} Kredit`}</span>
          </span>
        </div>
        <DimFields value={tags} onChange={setTags} />
        <Field label="Anledning">
          <input className="pa-input" maxLength={500} value={reason} placeholder="t.ex. Raden hörde till projekt P002" onChange={(e) => setReason(e.target.value)} />
        </Field>
        {err && <p className="pa-err" role="alert" style={{ margin: 0 }}>{err}</p>}
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Tagga historik

type LineRef = { vid: string; i: number }
const lineKey = (r: LineRef) => `${r.vid}:${r.i}`

/** Why a line cannot be re-tagged: the demo's closed years are stängda perioder. */
const lockOf = (v: Voucher) => (v.y < OPEN_YEAR ? 'Stängd period' : null)

/** /dimensions/tagging, the app's BulkTagWorkbench: find posted verifikat, pick lines, tag them with a reason. */
export function TaggingPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [f, setF] = useKeptHere('tagga-filter', { from: `${OPEN_YEAR}-01-01`, to: TODAY, accFrom: '3000', accTo: '7999', text: '', untagged: false, reversed: false })
  const [ran, setRan] = useKeptHere<typeof f | null>('tagga-hamtat', null)
  const [sel, setSel] = useKeptHere<string[]>('tagga-valda', [])
  const [openV, setOpenV] = useKeptHere<string[]>('tagga-oppna', [])
  const [pickedTags, setPickedTags] = useKeptHere<DimTags>('tagga-varden', {})
  const [replace, setReplace] = useKeptHere('tagga-ersatt', false)
  const [reason, setReason] = useKeptHere('tagga-anledning', '')
  const [failed, setFailed] = useState<Record<string, string>>({})
  const [askPair, setAskPair] = useState<string[] | null>(null)
  const [last, setLast] = useState(-1)
  const fetchNow = () => {
    for (const [k, label] of [['accFrom', 'Konto från'], ['accTo', 'Konto till']] as const)
      if (f[k] && !/^\d{4}$/.test(f[k])) return toast('Ogiltigt kontonummer', `${label} måste vara exakt 4 siffror.`, { bad: true })
    setRan({ ...f })
    setSel([])
    setFailed({})
  }
  // Storno pairs: a storno and the verifikat it reverses.
  const pairOf = new Map<string, string>()
  for (const v of b.vouchers) {
    const of = reversesOf(v)
    if (of && b.voucher(of)) {
      pairOf.set(v.id, of)
      pairOf.set(of, v.id)
    }
  }
  const inRange = (a: string, c: { accFrom: string; accTo: string }) => (!c.accFrom || a >= c.accFrom) && (!c.accTo || a <= c.accTo)
  const found: Voucher[] = []
  let more = false
  if (ran) {
    const t = ran.text.trim().toLowerCase()
    for (const v of b.vouchers) {
      if (v.date < ran.from || v.date > ran.to) continue
      if (!ran.reversed && pairOf.has(v.id)) continue
      if (t && !v.text.toLowerCase().includes(t)) continue
      const hit = v.lines.some((l, i) => inRange(l.a, ran) && (!ran.untagged || Object.values(b.lineDims(v.id, i)).every((x) => !x)))
      if (!hit) continue
      if (found.length === 150) {
        more = true
        break
      }
      found.push(v)
    }
  }
  const linesOf = (v: Voucher) => v.lines.map((_, i) => ({ vid: v.id, i }))
  const selSet = new Set(sel)
  const toggleLines = (refs: LineRef[], on: boolean) => {
    const keys = refs.map(lineKey)
    setSel((s) => (on ? [...new Set([...s, ...keys])] : s.filter((k) => !keys.includes(k))))
  }
  const selected = sel.map((k) => ({ vid: k.slice(0, k.lastIndexOf(':')), i: Number(k.slice(k.lastIndexOf(':') + 1)) }))
  const selV = [...new Set(selected.map((r) => r.vid))]
  const lockedCount = selected.filter((r) => {
    const v = b.voucher(r.vid)
    return v && lockOf(v)
  }).length
  const anyPicked = Object.values(pickedTags).some((x) => !!x)
  const ready = selected.length > 0 && reason.trim().length >= 3 && (anyPicked || replace)
  const missingPairs = selV.filter((id) => pairOf.has(id) && !selV.includes(pairOf.get(id)!))
  const apply = () => {
    const r = act.bulkTag(selected, pickedTags, replace, reason.trim())
    const bad = r.failed.length > 0
    toast(bad ? 'Omtaggningen slutfördes delvis' : 'Verifikat omtaggade', `${r.changed} rader ändrade, ${r.same} oförändrade${bad ? `, ${r.failed.length} misslyckades` : ''}.`, bad ? { bad: true } : undefined)
    const fails: Record<string, string> = {}
    for (const x of r.failed) fails[lineKey(x)] = x.error
    setFailed(fails)
    if (bad) {
      setSel(r.failed.map(lineKey))
      setOpenV((o) => [...new Set([...o, ...r.failed.map((x) => x.vid)])])
    } else {
      setSel([])
      setPickedTags({})
      setReason('')
    }
  }
  const allKeys = found.flatMap((v) => linesOf(v).map(lineKey))
  const allOn = allKeys.length > 0 && allKeys.every((k) => selSet.has(k))
  return (
    <Page title="Tagga historik" parent={{ label: 'Verifikat', href: '/bookkeeping' }}>
      <div className={cx('pa-tagwb', selected.length > 0 && 'has-panel')}>
        <div className="pa-card pa-tagfilter">
          <div className="pa-tagfilter-row">
            <Field label="Från datum">
              <input className="pa-input" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
            </Field>
            <Field label="Till datum">
              <input className="pa-input" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
            </Field>
            <Field label="Konto från">
              <input className="pa-input pa-mono" inputMode="numeric" maxLength={4} placeholder="3000" value={f.accFrom} onChange={(e) => setF({ ...f, accFrom: e.target.value.replace(/\D/g, '') })} />
            </Field>
            <Field label="Konto till">
              <input className="pa-input pa-mono" inputMode="numeric" maxLength={4} placeholder="7999" value={f.accTo} onChange={(e) => setF({ ...f, accTo: e.target.value.replace(/\D/g, '') })} />
            </Field>
          </div>
          <div className="pa-tagfilter-row is-second">
            <div className="pa-tagfilter-search">
              <Icon name="magnifyingGlass" />
              <input
                className="pa-input"
                placeholder="Sök i beskrivning…"
                aria-label="Sök i beskrivning"
                value={f.text}
                onChange={(e) => setF({ ...f, text: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') fetchNow()
                }}
              />
            </div>
            <label className="pa-tagcheck">
              <input type="checkbox" checked={f.untagged} onChange={(e) => setF({ ...f, untagged: e.target.checked })} />
              Endast otaggade
            </label>
            <label className="pa-tagcheck">
              <input type="checkbox" checked={f.reversed} onChange={(e) => setF({ ...f, reversed: e.target.checked })} />
              Visa annullerade
            </label>
            <Btn icon="magnifyingGlass" onClick={fetchNow}>Hämta verifikat</Btn>
          </div>
        </div>
        {!ran ? (
          <div className="pa-card pa-tagempty">
            <Icon name="hashtag" />
            <p className="pa-strong">Hämta verifikat att tagga</p>
            <p className="pa-muted">Välj filter ovan och klicka på Hämta verifikat för att bläddra bland bokförda verifikat.</p>
          </div>
        ) : found.length === 0 ? (
          <Empty icon="hashtag" title="Inga verifikat matchade filtren" text="Justera datum, kontointervall eller söktext och försök igen." />
        ) : (
          <div className="pa-card pa-taglist">
            <div className="pa-taglist-head">
              <label className="pa-tagcheck">
                <input type="checkbox" checked={allOn} ref={(el) => { if (el) el.indeterminate = !allOn && allKeys.some((k) => selSet.has(k)) }} onChange={(e) => toggleLines(found.flatMap(linesOf), e.target.checked)} />
                {found.length} verifikat
              </label>
              {more && <span className="pa-xs pa-muted">Visar de första {found.length} verifikaten: förfina filtren för att se fler.</span>}
            </div>
            {found.map((v, vi) => {
              const refs = linesOf(v)
              const on = refs.filter((r) => selSet.has(lineKey(r))).length
              const isOpen = openV.includes(v.id)
              const sets = [...new Set(refs.map((r) => chipText(b, b.lineDims(v.id, r.i))).filter((x) => !!x))]
              const tagged = refs.filter((r) => Object.values(b.lineDims(v.id, r.i)).some((x) => !!x)).length
              const lock = lockOf(v)
              const anyFail = refs.some((r) => failed[lineKey(r)])
              const debit = v.lines.reduce((s, l) => s + l.d, 0)
              return (
                <div key={v.id} className="pa-tagv">
                  <div
                    className="pa-tagv-row"
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('button, input')) return
                      if (e.shiftKey && last >= 0) {
                        const [a, z] = [Math.min(last, vi), Math.max(last, vi)]
                        toggleLines(found.slice(a, z + 1).flatMap(linesOf), true)
                      } else toggleLines(refs, on < refs.length)
                      setLast(vi)
                    }}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Välj V${v.no}`}
                      checked={on === refs.length}
                      ref={(el) => { if (el) el.indeterminate = on > 0 && on < refs.length }}
                      onChange={(e) => {
                        toggleLines(refs, e.target.checked)
                        setLast(vi)
                      }}
                    />
                    <button type="button" className="pa-tagv-chev" aria-label={`${isOpen ? 'Dölj' : 'Visa'} rader för V${v.no}`} aria-expanded={isOpen} onClick={() => setOpenV((o) => (isOpen ? o.filter((x) => x !== v.id) : [...o, v.id]))}>
                      <Icon name={isOpen ? 'chevronDown' : 'chevronRight'} />
                    </button>
                    <span className="pa-mono pa-muted pa-tagv-no">V{v.no}</span>
                    <span className="pa-tagv-main">
                      <span className="pa-tagv-text">
                        {v.text}
                        {pairOf.has(v.id) && <span title="Verifikatet ingår i ett storno-par"> <Icon name="arrowUturnLeft" className="pa-i pa-muted" /></span>}
                      </span>
                      <span className="pa-tagv-meta">
                        <span>{v.date}</span>
                        <span>{v.lines.length} rader</span>
                        {sets.map((s) => (
                          <Badge key={s} tone="outline">{s}</Badge>
                        ))}
                        {tagged > 0 && tagged < refs.length && <span>Delvis taggad</span>}
                        {lock && (
                          <Badge tone="outline">
                            <Icon name="lockClosed" className="pa-i" /> {lock}
                          </Badge>
                        )}
                      </span>
                      {anyFail && !isOpen && <span className="pa-xs pa-err">Vissa rader kunde inte taggas: visa raderna för detaljer.</span>}
                    </span>
                    <span className="pa-num pa-tagv-sum">{num(debit)}</span>
                  </div>
                  {isOpen && (
                    <div className="pa-tagv-lines">
                      {v.lines.map((l, i) => {
                        const k = lineKey({ vid: v.id, i })
                        const t = b.lineDims(v.id, i)
                        const chips = chipText(b, t)
                        return (
                          <label key={i} className="pa-tagl">
                            <input type="checkbox" checked={selSet.has(k)} onChange={(e) => toggleLines([{ vid: v.id, i }], e.target.checked)} />
                            <span className="pa-mono">{l.a}</span>
                            <span className="pa-tagl-main">
                              <span className="pa-xs pa-muted">{ACCOUNTS[l.a] ?? ''}</span>
                              {chips ? <Badge tone="outline">{chips}</Badge> : <span className="pa-xs pa-muted">Otaggad</span>}
                              {failed[k] && <span className="pa-xs pa-err">{failed[k]}</span>}
                            </span>
                            <span className="pa-num">{num(l.d ? l.d : -l.c)}</span>
                          </label>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
      {selected.length > 0 && (
        <div className="pa-tagpanel" role="region" aria-label="Tagga valda rader">
          {missingPairs.length > 0 && (
            <div className="pa-tagpanel-warn">
              <span>Du taggar ett verifikat men inte dess motverifikat: projektresultatet kan bli skevt.</span>
              <Btn size="tb" onClick={() => toggleLines(missingPairs.flatMap((id) => linesOf(b.voucher(pairOf.get(id)!)!)), true)}>Inkludera motverifikat</Btn>
            </div>
          )}
          <div className="pa-tagpanel-status">
            <Badge>{`${selV.length} verifikat · ${selected.length} rader${lockedCount ? ` · ${lockedCount} kan inte taggas om` : ''}`}</Badge>
            <Btn kind="ghost" size="tb" icon="xMark" onClick={() => setSel([])}>Avmarkera</Btn>
            <span className="pa-tagpanel-replace">
              <Switch on={replace} label="Ersätt tagg" onChange={setReplace} />
              <span className="pa-xs">Ersätt tagg</span>
            </span>
          </div>
          <DimFields value={pickedTags} onChange={setPickedTags} />
          <div className="pa-tagpanel-apply">
            <Field label="Anledning">
              <input className="pa-input" maxLength={500} value={reason} placeholder="T.ex. rättelse av projektkod (minst 3 tecken)" onChange={(e) => setReason(e.target.value)} />
            </Field>
            <Btn kind="primary" icon="hashtag" disabled={!ready} onClick={() => (missingPairs.length > 0 ? setAskPair(missingPairs) : apply())}>
              {`Tagga ${selV.length} verifikat`}
            </Btn>
          </div>
          <p className="pa-xs pa-muted" style={{ margin: 0 }}>
            {replace ? 'Ersätter hela taggningen på raderna med exakt de valda värdena. ' : ''}Påverkar endast internredovisningen, inte verifikatet.
          </p>
        </div>
      )}
      <Dialog
        open={!!askPair}
        narrow
        onClose={() => setAskPair(null)}
        title="Motverifikat är inte valda"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAskPair(null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                setAskPair(null)
                apply()
              }}
            >
              Tagga ändå
            </Btn>
          </>
        }
      >
        <p className="pa-muted">
          Du taggar verifikat utan deras motverifikat ({(askPair ?? []).map((id) => `V${b.voucher(id)?.no ?? ''}`).join(', ')}). Projektresultatet blir skevt tills båda sidorna bär samma dimensioner. Vill du tagga ändå?
        </p>
      </Dialog>
    </Page>
  )
}


// ---------------------------------------------------------------- reports

/**
 * The app's DimensionFilter: "Dimension", the dimension (Projekt first chosen) and a value. One value
 * shows in the field with an X; with `multi`, each further pick adds a chip under the row (up to 10).
 * Filtered, a warning says the report is not complete.
 */
export function DimFilter({ dimNo, codes, multi, onChange }: { dimNo: number; codes: string[]; multi?: boolean; onChange: (dimNo: number, codes: string[]) => void }) {
  const { books: b } = useStore()
  const dim = b.dims.find((d) => d.no === dimNo) ?? b.dims[0]
  if (!dim) return null
  return (
    <div className="pa-dimfilter-wrap">
      <div className="pa-dimfilter">
        <span className="pa-dimfilter-label">Dimension</span>
        <select className="pa-select pa-dimfilter-dim" aria-label="Dimension" value={dim.no} onChange={(e) => onChange(Number(e.target.value), [])}>
          {b.dims.map((d) => (
            <option key={d.no} value={d.no}>
              {d.name}
            </option>
          ))}
        </select>
        <div className="pa-dimfilter-val">
          <DimPicker
            dim={dim}
            noCreate
            withArchived
            value={codes.length === 1 ? codes[0] : ''}
            onChange={(code) => {
              if (!code) return onChange(dim.no, codes.length === 1 ? [] : codes)
              if (!multi) return onChange(dim.no, [code])
              if (codes.includes(code)) return
              onChange(dim.no, [...codes, code].slice(0, 10))
            }}
          />
        </div>
        {codes.length === 1 && (
          <button type="button" className="pa-dimfilter-x" aria-label="Rensa dimensionsfilter" onClick={() => onChange(dim.no, [])}>
            <Icon name="xMark" />
          </button>
        )}
      </div>
      {codes.length > 1 && (
        <div className="pa-dimchips">
          {codes.map((c) => (
            <span key={c} className="pa-badge is-outline pa-mono">
              {c}
              <button type="button" aria-label={`Ta bort ${c} ur filtret`} onClick={() => onChange(dim.no, codes.filter((x) => x !== c))}>
                <Icon name="xMark" />
              </button>
            </span>
          ))}
        </div>
      )}
      {codes.length > 0 && (
        <span className="pa-badge is-warn pa-dimfilter-warn">
          Filtrerad: {dim.name} {codes.join(', ')}, ej fullständig rapport
        </span>
      )}
    </div>
  )
}

const RESULT_CLASS_LABELS: Record<string, string> = {
  '3': '3 Rörelsens inkomster/intäkter',
  '4': '4 Material- och varukostnader',
  '5': '5 Övriga externa kostnader',
  '6': '6 Övriga externa kostnader',
  '7': '7 Personalkostnader',
  '8': '8 Finansiella poster och bokslutsdispositioner',
}
/** The report year's window: the chosen year, up to today in the open one. */
const windowOf = (b: Books) => {
  const y = b.year || OPEN_YEAR
  return { y, from: `${y}-01-01`, to: y === OPEN_YEAR ? TODAY : `${y}-12-31` }
}
const sumCell = (n: number) => (Math.abs(n) >= 0.5 ? num(n) : '')

/** /reports/resultat-per-dimension, the app's DimensionPnlView: a column per value, (Utan dimension) and Totalt. */
export function DimPnlPage() {
  const { books: b } = useStore()
  const [q, setQ] = useQuery()
  const dims = b.dims
  const pivot = dims.find((d) => String(d.no) === q.get('dim')) ?? dims.find((d) => d.no === 6) ?? dims[0]
  const { y, from, to } = windowOf(b)
  // Per account (classes 3-8): the signed amount (credit minus debit) per tagged code, and the total.
  const per = new Map<string, Map<string, number>>()
  const total = new Map<string, number>()
  const seen = new Set<string>()
  for (const v of b.vouchers) {
    if (v.date < from || v.date > to) continue
    v.lines.forEach((l, i) => {
      if (Number(l.a[0]) < 3) return
      const amt = l.c - l.d
      total.set(l.a, (total.get(l.a) ?? 0) + amt)
      const code = pivot ? b.lineDims(v.id, i)[pivot.no] : undefined
      if (!code) return
      seen.add(code)
      const m = per.get(l.a) ?? new Map<string, number>()
      m.set(code, (m.get(code) ?? 0) + amt)
      per.set(l.a, m)
    })
  }
  const codes = [...seen].sort((x, z) => x.localeCompare(z, 'sv'))
  const accounts = [...total.keys()].sort()
  const untagged = (a: string) => (total.get(a) ?? 0) - codes.reduce((s, c) => s + (per.get(a)?.get(c) ?? 0), 0)
  const anyUntagged = accounts.some((a) => Math.abs(untagged(a)) >= 0.5)
  const cols = [...codes.map((c) => ({ code: c as string | null })), ...(anyUntagged ? [{ code: null }] : [])]
  const cellOf = (a: string, code: string | null) => (code === null ? untagged(a) : per.get(a)?.get(code) ?? 0)
  const classes = [...new Set(accounts.map((a) => a[0]))]
  const picker =
    dims.length > 1 ? (
      <div className="pa-seg" role="group" aria-label="Dimension">
        {dims.map((d) => (
          <button key={d.no} type="button" aria-pressed={d.no === pivot?.no} onClick={() => setQ('dim', String(d.no))}>
            {d.name}
          </button>
        ))}
      </div>
    ) : null
  const exportIt = () => {
    const head = ['Konto', 'Kontonamn', ...cols.map((c) => c.code ?? '(Utan dimension)'), 'Totalt']
    const rows = accounts.map((a) => [a, ACCOUNTS[a] ?? '', ...cols.map((c) => Math.round(cellOf(a, c.code))), Math.round(total.get(a) ?? 0)])
    saveBlob(exportName('resultat-per-dimension', b.name, TODAY, 'xlsx'), xlsx('Resultat per dimension', [head, ...rows]))
  }
  const parent = { label: 'Fler rapporter', href: '/reports' }
  if (codes.length === 0)
    return (
      <Page title="Resultat per dimension" parent={parent}>
        <div className="pa-stack-sm">
          {picker}
          <Empty icon="chartBar" title="Inga taggade poster" text="Inga intäkter eller kostnader är taggade med en dimension i den valda perioden." />
        </div>
      </Page>
    )
  const net = (code: string | null) => accounts.reduce((s, a) => s + cellOf(a, code), 0)
  const netTotal = accounts.reduce((s, a) => s + (total.get(a) ?? 0), 0)
  return (
    <Page title="Resultat per dimension" parent={parent} actions={<Btn size="tb" icon="arrowDownTray" onClick={exportIt}>Exportera Excel</Btn>}>
      <div className="pa-dimrep">
        <div className="pa-dimrep-tools">
          {picker}
          <p className="pa-muted pa-num" style={{ margin: 0 }}>
            Period: {from} till {to}
          </p>
        </div>
        <div className="pa-card pa-dimrep-card">
          <table className="pa-dimrep-table">
            <thead>
              <tr>
                <th>Konto</th>
                <th>Kontonamn</th>
                {cols.map((c) => (
                  <th key={c.code ?? '-'} className="is-r">{c.code ?? '(Utan dimension)'}</th>
                ))}
                <th className="is-r">Totalt</th>
              </tr>
            </thead>
            <tbody>
              {classes.map((k) => {
                const rows = accounts.filter((a) => a[0] === k)
                return [
                  <tr key={`h${k}`} className="is-group">
                    <td colSpan={cols.length + 3}>{RESULT_CLASS_LABELS[k] ?? k}</td>
                  </tr>,
                  ...rows.map((a) => (
                    <tr key={a}>
                      <td className="pa-mono">{a}</td>
                      <td>{ACCOUNTS[a] ?? ''}</td>
                      {cols.map((c) => (
                        <td key={c.code ?? '-'} className="is-r pa-num">{sumCell(cellOf(a, c.code))}</td>
                      ))}
                      <td className="is-r pa-num pa-strong">{num(total.get(a) ?? 0)}</td>
                    </tr>
                  )),
                  <tr key={`s${k}`} className="is-sum">
                    <td colSpan={2} className="is-r pa-muted">Summa</td>
                    {cols.map((c) => (
                      <td key={c.code ?? '-'} className="is-r pa-num">{num(rows.reduce((s, a) => s + cellOf(a, c.code), 0))}</td>
                    ))}
                    <td className="is-r pa-num">{num(rows.reduce((s, a) => s + (total.get(a) ?? 0), 0))}</td>
                  </tr>,
                ]
              })}
            </tbody>
          </table>
        </div>
        <div className="pa-card pa-dimrep-card">
          <table className="pa-dimrep-table is-net">
            <tbody>
              <tr>
                <td className="pa-strong">Beräknat resultat</td>
                <td />
                {cols.map((c) => (
                  <td key={c.code ?? '-'} className={cx('is-r pa-num pa-strong', net(c.code) >= 0 ? 'pa-pos' : 'pa-neg')}>{num(net(c.code))}</td>
                ))}
                <td className={cx('is-r pa-num pa-dimrep-total', netTotal >= 0 ? 'pa-pos' : 'pa-neg')}>{kr(netTotal)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="pa-xs pa-muted" style={{ margin: 0 }}>Räkenskapsår {y}.</p>
      </div>
    </Page>
  )
}

type CrossMeasure = 'result' | 'revenue' | 'costs' | 'range'
/** /reports/resultat-per-tva-dimensioner, the app's DimensionCrossView: one dimension's values as rows, another's as columns. */
export function DimCrossPage() {
  const { books: b } = useStore()
  const [q, setQ] = useQuery()
  const dims = b.dims.filter((d) => d.active)
  const parent = { label: 'Fler rapporter', href: '/reports' }
  const a = dims.find((d) => String(d.no) === q.get('rader')) ?? dims[0]
  const c = dims.find((d) => String(d.no) === q.get('kolumner') && d.no !== a?.no) ?? dims.find((d) => d.no !== a?.no)
  const measure = (['revenue', 'costs', 'range'].includes(q.get('belopp') ?? '') ? q.get('belopp') : 'result') as CrossMeasure
  const [range, setRange] = useKeptHere('kors-intervall', { from: '3000', to: '3999' })
  const [open, setOpen] = useState<{ r: string | null; k: string | null } | null>(null)
  const { from, to } = windowOf(b)
  if (!a || !c)
    return (
      <Page title="Resultat per två dimensioner" parent={parent}>
        <Empty icon="chartBar" title="Två dimensioner behövs" text="Rapporten ställer två dimensioner mot varandra. Lägg upp minst två dimensioner under Inställningar." />
      </Page>
    )
  const okRange = /^\d{4}$/.test(range.from) && /^\d{4}$/.test(range.to) && range.from >= '3000' && range.to <= '8999' && range.from <= range.to
  const span = measure === 'revenue' ? { from: '3000', to: '3999' } : measure === 'costs' ? { from: '4000', to: '7999' } : measure === 'range' ? (okRange ? range : null) : { from: '3000', to: '8999' }
  type Hit = { vid: string; no: number; date: string; acc: string; text: string; amt: number; r: string | null; k: string | null }
  const hits: Hit[] = []
  if (span)
    for (const v of b.vouchers) {
      if (v.date < from || v.date > to) continue
      v.lines.forEach((l, i) => {
        if (l.a < span.from || l.a > span.to) return
        const t = b.lineDims(v.id, i)
        const r = t[a.no] || null
        const k = t[c.no] || null
        if (!r && !k) return
        hits.push({ vid: v.id, no: v.no, date: v.date, acc: l.a, text: v.text, amt: l.c - l.d, r, k })
      })
    }
  const keys = (pick: (h: Hit) => string | null) => {
    const set = [...new Set(hits.map(pick))]
    const named = set.filter((x): x is string => x !== null).sort((x, z) => x.localeCompare(z, 'sv'))
    return [...named, ...(set.includes(null) ? [null] : [])]
  }
  const rows = keys((h) => h.r)
  const cols = keys((h) => h.k)
  const cell = (r: string | null, k: string | null) => hits.filter((h) => h.r === r && h.k === k).reduce((s, h) => s + h.amt, 0)
  const name = (dim: number, code: string | null) => (code === null ? null : b.dimVals.find((v) => v.dim === dim && v.code === code)?.name)
  const label = (code: string | null) => code ?? '(Utan dimension)'
  const axis = (key: 'rader' | 'kolumner', cur: number, other: number) => (
    <label className="pa-crossfield">
      <span className="pa-muted">{key === 'rader' ? 'Rader' : 'Kolumner'}</span>
      <select
        className="pa-select"
        value={cur}
        onChange={(e) => {
          const no = Number(e.target.value)
          if (no === other) {
            setQ(key === 'rader' ? 'kolumner' : 'rader', String(cur))
          }
          setQ(key, String(no))
        }}
      >
        {dims.map((d) => (
          <option key={d.no} value={d.no}>
            {d.name}
          </option>
        ))}
      </select>
    </label>
  )
  const lines = open ? hits.filter((h) => h.r === open.r && h.k === open.k) : []
  return (
    <Page title="Resultat per två dimensioner" parent={parent}>
      <div className="pa-dimrep">
        <div className="pa-dimrep-tools">
          {axis('rader', a.no, c.no)}
          <Btn
            kind="ghost"
            size="icon"
            icon="arrowsRightLeft"
            title="Byt rader och kolumner"
            onClick={() => {
              setQ('rader', String(c.no))
              setQ('kolumner', String(a.no))
            }}
          />
          {axis('kolumner', c.no, a.no)}
          <label className="pa-crossfield">
            <span className="pa-muted">Belopp</span>
            <select className="pa-select" value={measure} onChange={(e) => setQ('belopp', e.target.value === 'result' ? null : e.target.value)}>
              <option value="result">Resultat</option>
              <option value="revenue">Intäkter 3000-3999</option>
              <option value="costs">Kostnader 4000-7999</option>
              <option value="range">Kontointervall</option>
            </select>
          </label>
          {measure === 'range' && (
            <>
              <input className="pa-input pa-num pa-crossacc" aria-label="Från konto" inputMode="numeric" maxLength={4} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value.replace(/\D/g, '') })} />
              <input className="pa-input pa-num pa-crossacc" aria-label="Till konto" inputMode="numeric" maxLength={4} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value.replace(/\D/g, '') })} />
            </>
          )}
        </div>
        {measure === 'range' && !okRange ? (
          <p className="pa-muted" style={{ margin: 0 }}>Ange två fyrsiffriga resultatkonton mellan 3000 och 8999, det första inte efter det andra.</p>
        ) : hits.length === 0 ? (
          <Empty icon="chartBar" title="Inga taggade poster" text="Inga resultatposter i perioden är taggade med någon av de två dimensionerna." />
        ) : (
          <>
            <p className="pa-muted pa-num" style={{ margin: 0 }}>
              Period: {from} till {to}
            </p>
            <div className="pa-crosswrap">
              <table className="pa-crosstable">
                <thead>
                  <tr>
                    <th>
                      {a.name} / {c.name}
                    </th>
                    {cols.map((k) => (
                      <th key={k ?? '-'} className="is-r">{label(k)}</th>
                    ))}
                    <th className="is-r">Totalt</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r ?? '-'}>
                      <td className="pa-crossrow">
                        {label(r)}
                        {name(a.no, r) && <span className="pa-muted"> {name(a.no, r)}</span>}
                      </td>
                      {cols.map((k) => {
                        const n = cell(r, k)
                        return (
                          <td key={k ?? '-'} className="is-r pa-num">
                            {Math.abs(n) >= 0.5 ? (
                              <button type="button" className="pa-crosscell" aria-label={`Visa rader för ${label(r)} och ${label(k)}`} onClick={() => setOpen({ r, k })}>
                                {num(n)}
                              </button>
                            ) : (
                              ''
                            )}
                          </td>
                        )
                      })}
                      <td className="is-r pa-num pa-strong">{num(cols.reduce((s, k) => s + cell(r, k), 0))}</td>
                    </tr>
                  ))}
                  <tr className="is-total">
                    <td>Totalt</td>
                    {cols.map((k) => (
                      <td key={k ?? '-'} className="is-r pa-num">{num(rows.reduce((s, r) => s + cell(r, k), 0))}</td>
                    ))}
                    <td className="is-r pa-num pa-strong">{num(hits.reduce((s, h) => s + h.amt, 0))}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      <Dialog open={!!open} drawer onClose={() => setOpen(null)} title={open ? `${label(open.r)} / ${label(open.k)}` : ''}>
        <p className="pa-xs pa-muted" style={{ margin: '0 0 8px' }}>Rader bakom beloppet</p>
        {lines.length === 0 ? (
          <p className="pa-muted">Inga rader.</p>
        ) : (
          <table className="pa-table">
            <thead>
              <tr>
                <th>Datum</th>
                <th>Verifikat</th>
                <th>Konto</th>
                <th className="is-r">Belopp</th>
              </tr>
            </thead>
            <tbody>
              {lines.slice(0, 50).map((h, i) => (
                <tr key={i}>
                  <td className="is-date">{h.date}</td>
                  <td>
                    <Link href={`/bookkeeping/${h.vid}`} className="pa-link">V{h.no}</Link>
                    <span className="pa-xs pa-muted" style={{ display: 'block' }}>{h.text}</span>
                  </td>
                  <td className="pa-mono">{h.acc}</td>
                  <td className="is-r pa-num">{num(h.amt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Dialog>
    </Page>
  )
}

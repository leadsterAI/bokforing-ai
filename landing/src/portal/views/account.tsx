// Kontoplan › Redigera konto, as the app's EditAccountDialog: Kontonamn, Beskrivning, the momskod and
// (on a 26xx account) the momsruta for the momsdeklaration, Standard moms, SRU-kod, Dimensionsregler
// while Dimensioner is on, and Aktivt konto. What each account may take comes from the app's own
// rules (.tools/gen/accmeta.ts writes accountMeta.json). A file of its own, fetched when opened.
import { useState } from 'react'
import { ACCOUNTS } from '../model'
import { useStore, type DimRule } from '../store'
import { Btn, Dialog, Field, Switch, useToast } from '../ui'
import { Icon } from '../icons'
import { DimPicker } from './dimensions'
import meta from './accountMeta.json'

type Meta = { sru?: string; tr: string[]; box?: string | null }
const ACC_META = meta.accounts as Record<string, Meta>
const BOXES = meta.boxes as Record<string, string>

/** The app's momskoder (chart_of_accounts.vat_treatment_*). */
const TR_LABEL: Record<string, string> = {
  standard_25: 'Försäljning Sverige, 25 % (ruta 05)',
  reduced_12: 'Försäljning Sverige, 12 % (ruta 05)',
  reduced_6: 'Försäljning Sverige, 6 % (ruta 05)',
  exempt: 'Momsfri försäljning (ruta 42)',
  reverse_charge_domestic: 'Omvänd skattskyldighet Sverige (ruta 41/23/24)',
  reverse_charge_eu_goods: 'EU-varor (ruta 35/20)',
  triangulation_eu_goods: 'Trepartshandel, mellanman (ruta 37/38)',
  own_use: 'Momspliktiga uttag (ruta 06)',
  import_goods: 'Beskattningsunderlag vid import (ruta 50)',
  reverse_charge_eu_services: 'EU-tjänster (ruta 39/21)',
  reverse_charge_non_eu_services: 'Inköp av tjänster utanför EU (ruta 22)',
  export_goods: 'Export av varor utanför EU (ruta 36)',
  export_services: 'Tjänster utanför EU (ruta 40)',
  vmb: 'Vinstmarginalbeskattning (ruta 07)',
  rental_voluntary: 'Frivillig moms på uthyrning (ruta 08)',
  oss: 'OSS-försäljning till EU-konsumenter (redovisas i OSS, inte i momsdeklarationen)',
}
const RULE_LABEL: Record<DimRule['type'], string> = { required: 'Krävs', default: 'Förval', fixed: 'Låst' }
const RULE_HELP: Record<DimRule['type'], string> = {
  required: 'Krävs: verifikat på kontot kan inte bokföras utan värde',
  default: 'Förval: värdet föreslås men kan ändras',
  fixed: 'Låst: värdet sätts alltid automatiskt',
}

export function EditAccountDialog({ acc, onClose }: { acc: string; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const m: Meta = ACC_META[acc] ?? { tr: [] }
  const e = b.accEdit[acc] ?? {}
  const baseName = ACCOUNTS[acc] ?? String(b.settings[`acc-${acc}`] ?? '')
  const [f, setF] = useState({ name: e.name ?? baseName, desc: e.desc ?? '', vatTr: e.vatTr ?? 'none', vatBox: e.vatBox ?? 'bas', vatRate: e.vatRate ?? 'none', sru: e.sru ?? m.sru ?? '', active: e.active ?? true })
  const cls = Number(acc[0])
  const relevant = cls === 3 || (cls >= 4 && cls <= 6)
  const dimsOn = b.settings['bk-dimensions'] !== false
  const rules = b.dimRules.filter((r) => r.acc === acc)
  const free = b.dims.filter((d) => d.active && !rules.some((r) => r.dim === d.no))
  const [adding, setAdding] = useState(false)
  const [nr, setNr] = useState<{ dim: string; type: DimRule['type']; code: string }>({ dim: '', type: 'required', code: '' })
  const nrDim = b.dims.find((d) => String(d.no) === nr.dim)
  const canAdd = !!nrDim && (nr.type === 'required' || !!nr.code)
  const dimName = (no: number) => b.dims.find((d) => d.no === no)?.name ?? `Dim ${no}`
  const valName = (no: number, code?: string) => {
    const v = b.dimVals.find((x) => x.dim === no && x.code === code)
    return v && v.name !== v.code ? ` ${v.name}` : ''
  }
  const save = () => {
    act.editAccount(acc, {
      name: f.name.trim() !== baseName ? f.name.trim() : undefined,
      desc: f.desc.trim() || undefined,
      vatTr: f.vatTr !== 'none' ? f.vatTr : undefined,
      vatBox: f.vatBox !== 'bas' ? f.vatBox : undefined,
      vatRate: f.vatRate !== 'none' ? f.vatRate : undefined,
      sru: f.sru.trim() !== (m.sru ?? '') ? f.sru.trim() : undefined,
      active: f.active ? undefined : false,
    })
    onClose()
  }
  const addRule = () => {
    if (!nrDim) return
    const err = act.addDimRule({ acc, dim: nrDim.no, type: nr.type, ...(nr.type !== 'required' ? { code: nr.code } : {}) })
    if (err) return toast('Kunde inte lägga till regeln', err, { bad: true })
    toast('Regel tillagd')
    setAdding(false)
    setNr({ dim: '', type: 'required', code: '' })
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Redigera konto ${acc}`}
      foot={
        <>
          <Btn onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={!f.name.trim()} onClick={save}>Spara</Btn>
        </>
      }
    >
      <div className="pa-form">
        <Field label="Kontonamn">
          <input className="pa-input" value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} />
        </Field>
        <Field label="Beskrivning">
          <textarea className="pa-textarea" rows={2} value={f.desc} placeholder="Kort beskrivning av kontots användning" onChange={(x) => setF({ ...f, desc: x.target.value })} />
        </Field>
        <Field label="Momskod för momsdeklarationen" hint={relevant ? 'Styr vilken ruta kontots belopp hamnar i. En vald momskod går före BAS-standarden.' : 'Momskod kan väljas för intäkts- och inköpskonton i klass 3-6.'}>
          <select className="pa-select" value={f.vatTr} disabled={!relevant} onChange={(x) => setF({ ...f, vatTr: x.target.value })}>
            <option value="none">Använd BAS-standard</option>
            {m.tr.map((t) => (
              <option key={t} value={t}>
                {TR_LABEL[t] ?? t}
              </option>
            ))}
          </select>
        </Field>
        {m.box !== undefined && (
          <Field label="Momsruta i momsdeklarationen" hint="Styr vilken ruta kontots saldo hamnar i. Välj bara om kontoplanen avviker från BAS, t.ex. import på 2616 eller tjänster utanför EU på 2617.">
            <select className="pa-select" value={f.vatBox} onChange={(x) => setF({ ...f, vatBox: x.target.value })}>
              <option value="bas">{m.box ? `Enligt BAS: ruta ${m.box} (${BOXES[m.box]})` : 'Enligt BAS: ingen ruta (kontonumret finns inte i BAS)'}</option>
              {Object.entries(BOXES).map(([code, label]) => (
                <option key={code} value={code}>
                  Ruta {code}: {label}
                </option>
              ))}
            </select>
          </Field>
        )}
        <div className="pa-row2">
          <Field label="Standard moms">
            <select className="pa-select" value={f.vatRate} onChange={(x) => setF({ ...f, vatRate: x.target.value })}>
              <option value="none">Ingen standard</option>
              <option value="0">Ingen moms</option>
              <option value="0.25">25 %</option>
              <option value="0.12">12 %</option>
              <option value="0.06">6 %</option>
            </select>
          </Field>
          <Field label="SRU-kod">
            <input className="pa-input pa-num" value={f.sru} placeholder="T.ex. 7201" onChange={(x) => setF({ ...f, sru: x.target.value })} />
          </Field>
        </div>
        {dimsOn && (
          <div className="pa-accrules">
            <p className="pa-strong" style={{ margin: 0 }}>Dimensionsregler</p>
            {rules.length === 0 && !adding && (
              <div className="pa-accrules-empty">
                <p className="pa-xs pa-muted" style={{ margin: 0 }}>Inga dimensionsregler för det här kontot.</p>
                <Btn kind="ghost" icon="plus" onClick={() => setAdding(true)}>Lägg till regel</Btn>
              </div>
            )}
            {rules.map((r) => (
              <div key={r.id} className="pa-accrule">
                <div className="pa-accrule-main">
                  <p className="pa-strong">{dimName(r.dim)}</p>
                  <p className="pa-xs pa-muted">
                    {RULE_LABEL[r.type]}
                    {r.code && (
                      <>
                        {' · '}
                        <span className="pa-mono">{r.code}</span>
                        {valName(r.dim, r.code)}
                      </>
                    )}
                  </p>
                </div>
                <Switch on={r.on} label={`Regel för ${dimName(r.dim)} aktiv`} onChange={(v) => act.setDimRule(r.id, v)} />
                <button
                  type="button"
                  className="pa-accrule-x"
                  aria-label={`Ta bort regel för ${dimName(r.dim)}`}
                  onClick={() => {
                    act.removeDimRule(r.id)
                    toast('Regel borttagen')
                  }}
                >
                  <Icon name="xMark" />
                </button>
              </div>
            ))}
            {rules.length > 0 && !adding && free.length > 0 && (
              <Btn kind="ghost" icon="plus" onClick={() => setAdding(true)}>Lägg till regel</Btn>
            )}
            {adding && (
              <div className="pa-accrule-add">
                <div className="pa-row2">
                  <label className="pa-dimfield">
                    <span className="pa-dimfield-label">Dimension</span>
                    <select className="pa-select" value={nr.dim} onChange={(x) => setNr({ ...nr, dim: x.target.value, code: '' })}>
                      <option value="" disabled>
                        Välj dimension
                      </option>
                      {free.map((d) => (
                        <option key={d.no} value={d.no}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="pa-dimfield">
                    <span className="pa-dimfield-label">Typ</span>
                    <select className="pa-select" value={nr.type} onChange={(x) => setNr({ ...nr, type: x.target.value as DimRule['type'] })}>
                      {(['required', 'default', 'fixed'] as const).map((t) => (
                        <option key={t} value={t}>
                          {RULE_LABEL[t]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <p className="pa-xs pa-muted" style={{ margin: 0 }}>{RULE_HELP[nr.type]}</p>
                {nr.type !== 'required' && nrDim && (
                  <label className="pa-dimfield">
                    <span className="pa-dimfield-label">Värde</span>
                    <DimPicker dim={nrDim} value={nr.code} onChange={(code) => setNr({ ...nr, code })} />
                  </label>
                )}
                <div className="pa-formbtns">
                  <Btn kind="ghost" onClick={() => setAdding(false)}>Avbryt</Btn>
                  <Btn kind="primary" disabled={!canAdd} onClick={addRule}>Lägg till</Btn>
                </div>
              </div>
            )}
          </div>
        )}
        <div className="pa-switchrow">
          <span className="pa-strong">Aktivt konto</span>
          <Switch on={f.active} label="Aktivt konto" onChange={(v) => setF({ ...f, active: v })} />
        </div>
      </div>
    </Dialog>
  )
}

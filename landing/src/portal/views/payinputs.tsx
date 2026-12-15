// Löner › Löneunderlag, as the app's page (salary/pay-inputs/page.tsx, PayInputsTable, PayImportDialog):
// the pay-input register month by month, every sender's rows (a time system's file, the API, an
// agent), which the month's salary run makes payslip lines of. "Läs in fil" reads a PAXml or CSV
// file: the demo reads no file's contents, it shows what a time report for the company's people
// looks like and saves those rows. One sender's rows for a month can be removed.
import { useState } from 'react'
import { TODAY } from '../model'
import { useStore } from '../store'
import { Btn, Dialog, Empty, Page, Section, Seg, Table, useIsPhone, useToast } from '../ui'
import { cap, dateText, isoOf, lastDayOf, MONTHS, num } from '../format'
import { DropZone } from './importflows'
import { PAY_INPUTS_KEY, payInputsOf, type PayInput } from './paykit'

const amountOf = (r: PayInput) => (r.qty !== null && r.price !== null ? Math.round(r.qty * r.price * 100) / 100 : null)
const figure = (n: number) => (Number.isInteger(n) ? num(n) : n.toFixed(2).replace('.', ','))
const monthKey = (iso: string) => iso.slice(0, 7)
/** The register as the demo keeps it: the company's own rows once changed, else the demo's. */
function usePayInputs() {
  const { books: b, act } = useStore()
  const all = payInputsOf(b)
  const save = (rows: PayInput[]) => act.setSetting(PAY_INPUTS_KEY, JSON.stringify(rows))
  // Rows from the same sender for the same dates replace the old ones, as the app's import.
  const add = (src: string, rows: PayInput[]) => {
    const days = new Set(rows.map((r) => r.date))
    save([...all.filter((r) => !(r.source === src && days.has(r.date))), ...rows])
  }
  return { all, save, add }
}

export function PayInputsPage() {
  const { books: b } = useStore()
  const toast = useToast()
  const phone = useIsPhone()
  const { all, save, add } = usePayInputs()
  const [month, setMonth] = useState({ y: Number(TODAY.slice(0, 4)), m: Number(TODAY.slice(5, 7)) })
  const [source, setSource] = useState('__all')
  const [importOpen, setImportOpen] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const key = `${month.y}-${String(month.m).padStart(2, '0')}`
  const label = `${cap(MONTHS[month.m - 1])} ${month.y}`
  const rows = all.filter((r) => monthKey(r.date) === key).sort((x, y) => x.date.localeCompare(y.date))
  const sources = [...new Set(rows.map((r) => r.source))].sort()
  const shown = rows.filter((r) => source === '__all' || r.source === source)
  const name = (id: string) => b.employees.find((e) => e.id === id)?.name ?? ''
  const step = (by: number) => {
    const i = month.y * 12 + (month.m - 1) + by
    setMonth({ y: Math.floor(i / 12), m: (i % 12) + 1 })
    setSource('__all')
  }
  const total = shown.reduce((s, r) => s + (amountOf(r) ?? 0), 0)
  const showSource = source === '__all' && sources.length > 1

  return (
    <Page
      title="Löneunderlag"
      actions={
        <Btn kind="primary" size="tb" icon="arrowUpTray" onClick={() => setImportOpen(true)}>
          Läs in fil
        </Btn>
      }
    >
      <div className="pa-toolbar">
        {sources.length > 1 && (
          <Seg
            label="Källa"
            items={[{ id: '__all', label: 'Alla', count: rows.length }, ...sources.map((s) => ({ id: s, label: s, count: rows.filter((r) => r.source === s).length }))]}
            value={source}
            onChange={setSource}
          />
        )}
        <span className="pa-spacer" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <Btn kind="ghost" size="icon" className="is-tb" icon="chevronLeft" title="Föregående månad" onClick={() => step(-1)} />
          <span className="pa-strong" style={{ minWidth: 128, textAlign: 'center', fontSize: 13, fontWeight: 500 }}>{label}</span>
          <Btn kind="ghost" size="icon" className="is-tb" icon="chevronRight" title="Nästa månad" onClick={() => step(1)} />
        </div>
      </div>

      {shown.length === 0 ? (
        <Empty icon="queueList" title={`Inget löneunderlag för ${label.toLowerCase()}`}>
          <Btn kind="primary" icon="arrowUpTray" onClick={() => setImportOpen(true)}>Läs in fil</Btn>
        </Empty>
      ) : (
        <div className="pa-stack-sm">
          <Table
            rows={shown}
            rowKey={(r) => r.id}
            cols={[
              { key: 'd', label: 'Datum', cell: (r) => <span className="pa-muted pa-num">{dateText(r.date, true)}</span>, phone: 'sub' },
              { key: 'e', label: 'Anställd', cell: (r) => name(r.emp), phone: 'title' },
              { key: 't', label: 'Löneart', cell: (r) => <><span className="pa-mono pa-xs pa-muted">{r.code}</span> {r.text}</>, phone: 'sub' },
              { key: 'q', label: 'Antal', align: 'r', cell: (r) => (r.qty !== null ? figure(r.qty) : ''), phone: false },
              { key: 'p', label: 'À-pris', align: 'r', cell: (r) => (r.price !== null ? figure(r.price) : ''), phone: false },
              { key: 'a', label: 'Belopp', align: 'r', cell: (r) => { const a = amountOf(r); return a !== null ? <span className="pa-strong">{figure(a)}</span> : '' }, phone: 'amount' },
              ...(showSource ? [{ key: 's', label: 'Källa', cell: (r: PayInput) => <span className="pa-muted">{r.source}</span>, phone: 'sub' as const }] : []),
            ]}
            foot={
              phone ? undefined : (
                <>
                  <td colSpan={5}>{shown.length === 1 ? '1 rad' : `${shown.length} rader`}</td>
                  <td className="is-r pa-num">{total !== 0 ? figure(total) : ''}</td>
                  {showSource && <td />}
                </>
              )
            }
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {(source === '__all' ? sources : [source]).map((s) => (
              <Btn key={s} kind="ghost" onClick={() => setRemoving(s)}>
                Ta bort raderna från {s} för {label.toLowerCase()}
              </Btn>
            ))}
          </div>
        </div>
      )}

      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={`Ta bort raderna från ${removing ?? ''}?`}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setRemoving(null)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                save(all.filter((r) => !(r.source === removing && monthKey(r.date) === key)))
                setRemoving(null)
                setSource('__all')
                toast(`Raderna från ${removing} är borttagna`)
              }}
            >
              Ta bort
            </Btn>
          </>
        }
      >
        <p>Löneunderlaget från {removing} för {label.toLowerCase()} tas bort. Lönekörningen för perioden behöver beräknas om.</p>
      </Dialog>

      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        month={month}
        onCommit={(src, rows) => {
          add(src, rows)
          setImportOpen(false)
          toast('Löneunderlaget är inläst', 'Beräkna om lönekörningen för perioden.')
        }}
      />
    </Page>
  )
}

/** The file's rows as the demo reads them: a time report for each of the company's people. */
function reportFor(employees: { id: string; salary: Record<number, number> }[], y: number, m: number, src: string): PayInput[] {
  const days = [3, 7, 10]
  return employees.slice(0, 3).map((e, i) => {
    const monthly = e.salary[y] ?? Object.values(e.salary).pop() ?? 40000
    return {
      id: `pi-${src}-${y}${m}-${e.id}`,
      emp: e.id,
      date: isoOf(y, m, days[i]),
      code: '310',
      text: 'Övertid 50 %',
      qty: [4, 2.5, 3][i],
      price: Math.round((monthly / 165) * 1.5),
      source: src,
    }
  })
}

function ImportDialog({ open, onClose, month, run, onCommit }: { open: boolean; onClose: () => void; month: { y: number; m: number }; run?: string; onCommit: (src: string, rows: PayInput[]) => void }) {
  const { books: b } = useStore()
  const [file, setFile] = useState<{ name: string; src: string } | null>(null)
  const [reading, setReading] = useState(false)
  const close = () => {
    setFile(null)
    setReading(false)
    onClose()
  }
  const rows = file ? reportFor(b.employees, month.y, month.m, file.src) : []
  const from = isoOf(month.y, month.m, 1)
  const to = isoOf(month.y, month.m, 10)
  return (
    <Dialog
      open={open}
      onClose={close}
      title="Läs in löneunderlag"
      wide
      foot={
        <>
          <Btn kind="ghost" onClick={close}>Avbryt</Btn>
          <Btn kind="primary" disabled={!file || reading || rows.length === 0} onClick={() => { onCommit(file!.src, rows); setFile(null) }}>
            Läs in
          </Btn>
        </>
      }
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <p className="pa-muted">
          {run
            ? `Lönekörning ${run} · avvikelseperiod ${dateText(isoOf(month.y, month.m, 1), true)} till ${dateText(isoOf(month.y, month.m, lastDayOf(month.y, month.m)), true)}`
            : 'En PAXml- eller CSV-fil från ett tid- eller personalsystem'}
        </p>
        {!file ? (
          <DropZone
            accept=".xml,.paxml,.csv,.txt"
            title="Släpp en PAXml- eller CSV-fil här, eller klicka för att välja"
            sub="De flesta tid- och personalsystem exporterar PAXml. En CSV-fil behöver kolumnerna anställningsnummer, datum, kod och antal eller belopp."
            phone={['Tryck för att välja en fil', 'PAXml eller CSV från ert tid- eller personalsystem']}
            onFiles={([f]) => {
              setFile({ name: f.name, src: /\.csv$/i.test(f.name) ? 'csv' : 'paxml' })
              setReading(true)
              setTimeout(() => setReading(false), 900)
            }}
          />
        ) : reading ? (
          <div className="pa-dropzone is-busy" aria-live="polite">
            <p className="pa-strong">Läser filen</p>
            <p className="pa-xs pa-muted">{file.name}</p>
          </div>
        ) : b.employees.length === 0 ? (
          <div style={{ display: 'grid', gap: 8 }}>
            <p className="pa-strong">{file.name}</p>
            <p>Företaget har inga anställda än, så raderna har ingen att höra till. Lägg till de anställda först och läs sedan in filen igen.</p>
            <div><Btn href="/salary/employees?new=1" onClick={close}>Lägg till anställd</Btn></div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 12px' }}>
              <span className="pa-strong">{file.name}</span>
              <span className="pa-xs pa-muted">
                {file.src === 'csv' ? 'CSV' : 'PAXml 2.0'} · {dateText(from, true)} till {dateText(to, true)} · {rows.length} transaktioner
              </span>
              <button type="button" className="pa-link pa-xs" onClick={() => setFile(null)}>Byt fil</button>
            </div>
            <div>
              <p className="pa-label">Anställda</p>
              <p className="pa-muted pa-xs">{rows.length} av {rows.length} hittade på anställningsnummer.</p>
            </div>
            <p className="pa-label" style={{ marginBottom: -6 }}>Per anställd</p>
            <table className="pa-table">
              <thead>
                <tr>
                  <th>Anställd</th>
                  <th className="is-r">Timmar</th>
                  <th className="is-r">Belopp</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{b.employees.find((e) => e.id === r.emp)?.name}</td>
                    <td className="is-r pa-num">{figure(r.qty ?? 0)}</td>
                    <td className="is-r pa-num">{figure(amountOf(r) ?? 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="pa-xs pa-muted">Läser du in samma datum från {file.src} igen ersätts raderna. Sparar {rows.length} rader. Beräkna sedan om lönekörningen.</p>
          </div>
        )}
      </div>
    </Dialog>
  )
}

/**
 * A salary run's Löneunderlag, as the app's RunPayInputsFold: the rows dated in the run's month,
 * which the calculation makes payslip lines of. On a draft run, Läs in löneunderlag reads a file
 * for the period and a sender's rows can be removed; a paid run only shows them, and only when
 * there are any.
 */
export function RunPayInputs({ period, label, draft }: { period: string; label: string; draft: boolean }) {
  const { books: b } = useStore()
  const toast = useToast()
  const { all, save, add } = usePayInputs()
  const [importOpen, setImportOpen] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const rows = all.filter((r) => monthKey(r.date) === period).sort((x, y) => x.date.localeCompare(y.date))
  const sources = [...new Set(rows.map((r) => r.source))].sort()
  const [y, m] = period.split('-').map(Number)
  if (rows.length === 0 && !draft) return null
  const name = (id: string) => b.employees.find((e) => e.id === id)?.name ?? ''
  const total = rows.reduce((s, r) => s + (amountOf(r) ?? 0), 0)
  return (
    <Section
      title={rows.length === 0 ? 'Löneunderlag' : `Löneunderlag (${rows.length === 1 ? '1 rad' : `${rows.length} rader`})`}
      action={draft ? <Btn icon="arrowUpTray" onClick={() => setImportOpen(true)}>Läs in löneunderlag</Btn> : undefined}
    >
      {rows.length === 0 ? (
        <p className="pa-muted">Inget löneunderlag för perioden. Ett tid- eller personalsystem kan skicka det, eller läs in en fil.</p>
      ) : (
        <>
          <div className="pa-tablewrap">
            <table className="pa-table">
              <thead>
                <tr>
                  <th>Datum</th>
                  <th>Anställd</th>
                  <th className="pa-hide-phone">Löneart</th>
                  <th className="is-r pa-hide-phone">Antal</th>
                  <th className="is-r">Belopp</th>
                  {sources.length > 1 && <th className="pa-hide-phone">Källa</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const a = amountOf(r)
                  return (
                    <tr key={r.id}>
                      <td><span className="pa-muted pa-num">{dateText(r.date, true)}</span></td>
                      <td>{name(r.emp)}</td>
                      <td className="pa-hide-phone"><span className="pa-mono pa-xs pa-muted">{r.code}</span> {r.text}</td>
                      <td className="is-r pa-hide-phone">{r.qty !== null ? figure(r.qty) : ''}</td>
                      <td className="is-r">{a !== null ? figure(a) : ''}</td>
                      {sources.length > 1 && <td className="pa-muted pa-hide-phone">{r.source}</td>}
                    </tr>
                  )
                })}
                <tr className="is-sum">
                  <td>{rows.length === 1 ? '1 rad' : `${rows.length} rader`}</td>
                  <td />
                  <td className="pa-hide-phone" />
                  <td className="pa-hide-phone" />
                  <td className="is-r">{figure(total)}</td>
                  {sources.length > 1 && <td className="pa-hide-phone" />}
                </tr>
              </tbody>
            </table>
          </div>
          {draft && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 12 }}>
              {sources.map((s) => (
                <Btn key={s} kind="ghost" onClick={() => setRemoving(s)}>Ta bort raderna från {s}</Btn>
              ))}
            </div>
          )}
        </>
      )}
      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={`Ta bort raderna från ${removing ?? ''}?`}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setRemoving(null)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                save(all.filter((r) => !(r.source === removing && monthKey(r.date) === period)))
                setRemoving(null)
                toast(`Raderna från ${removing} är borttagna`, 'Lönekörningen räknas om med det som är kvar.')
              }}
            >
              Ta bort
            </Btn>
          </>
        }
      >
        <p>Löneunderlaget från {removing} daterat {dateText(isoOf(y, m, 1), true)} till {dateText(isoOf(y, m, lastDayOf(y, m)), true)} tas bort. Lönekörningen behöver beräknas om.</p>
      </Dialog>
      <ImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        month={{ y, m }}
        run={label}
        onCommit={(src, rows2) => {
          add(src, rows2)
          setImportOpen(false)
          toast('Löneunderlaget är inläst', 'Raderna blir lönerader när lönekörningen räknas om.')
        }}
      />
    </Section>
  )
}

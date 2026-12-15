// Two of Import och flytt's flows, as the app runs them (import/page.tsx, SIEUploadStep.tsx and the
// underlag import): a rail with "Tillbaka till val" and the flow's steps over one card per step.
// SIE-fil reads the file the visitor picks and imports it; Underlag till importerade verifikat
// matches file names like A31.pdf to the vouchers of the chosen year and links them.
import { useRef, useState, type ReactNode } from 'react'
import { Icon } from '../icons'
import { useStore } from '../store'
import { Badge, Btn, Field, useToast } from '../ui'

function Rail({ steps, current, onBack }: { steps: string[]; current: number; onBack: () => void }) {
  return (
    <div className="pa-wizrail">
      <button type="button" className="pa-wizrail-back" onClick={onBack}>
        <Icon name="chevronLeft" />
        Tillbaka till val
      </button>
      <span className="pa-wizrail-sep" aria-hidden />
      <ol className="pa-wizrail-steps" aria-label="Importens steg">
        {steps.map((s, i) => (
          <li key={s} className={i < current ? 'is-done' : i === current ? 'is-current' : undefined} aria-current={i === current ? 'step' : undefined}>
            <span className="pa-wizrail-n">{i < current ? <Icon name="check" /> : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
    </div>
  )
}

function Card({ icon, title, children }: { icon: 'arrowUpTray' | 'link'; title: string; children: ReactNode }) {
  return (
    <section className="pa-card pa-wizcard">
      <h2 className="pa-wizcard-title">
        <Icon name={icon} />
        {title}
      </h2>
      {children}
    </section>
  )
}

/** A file picked or dropped on the zone. */
/** What a dropped file opens, as the app's classifyImportFile reads it: an SIE file, a bank file or a
 *  skattekonto statement opens its import; a table asks what it holds; a PDF or a picture is underlag. */
type DropKind = 'sie' | 'bank' | 'skattekonto' | 'csv' | 'underlag'
type DropState = { step: 'idle' } | { step: 'ask'; name: string; sheet: boolean } | { step: 'underlag'; name: string } | { step: 'refused'; text: string }

/**
 * The import page's one drop zone (the app's ImportDropZone, #5086): a file dropped or picked opens the
 * import that reads it. The demo recognises it by its name, as the app's SIE name rule does; a table
 * no reader claims is never guessed at: the zone asks what it holds.
 */
export function ImportDrop({ reading, onOpen }: { reading: string | null; onOpen: (kind: DropKind, name: string) => void }) {
  const [state, setState] = useState<DropState>({ step: 'idle' })
  const take = (f: File) => {
    const n = f.name.toLowerCase()
    if (/\.(se|si|sie)$/.test(n)) return onOpen('sie', f.name)
    if (/\.(zip|rar|7z)$/.test(n)) return setState({ step: 'refused', text: `${f.name} är ett zip-arkiv. Packa upp det och släpp filen som ligger i det.` })
    if (/\.(pdf|png|jpe?g|heic|gif|webp|tiff?)$/.test(n)) return setState({ step: 'underlag', name: f.name })
    if (/\.ofx$/.test(n) || /(kontoutdrag|transaktioner|bank)/.test(n)) return onOpen('bank', f.name)
    if (/skattekonto/.test(n)) return onOpen('skattekonto', f.name)
    if (/\.(csv|txt|tsv|xlsx|xls)$/.test(n)) return setState({ step: 'ask', name: f.name, sheet: /\.xlsx?$/.test(n) })
    setState({ step: 'refused', text: `${f.name} går inte att importera. Släpp en SIE-fil, en bankfil, ett skattekontoutdrag eller en CSV- eller Excel-fil.` })
  }
  const reset = () => setState({ step: 'idle' })
  if (state.step === 'ask' || state.step === 'underlag')
    return (
      <div className="pa-card pa-dropask">
        <p className="pa-dropask-file">
          <Icon name="documentText" />
          <span className="pa-strong">{state.name}</span>
        </p>
        <p className="pa-muted">{state.step === 'ask' ? 'Vad innehåller filen?' : 'PDF-filer och bilder är underlag. Här kopplas de till verifikat från en SIE-import. Nya kvitton och fakturor laddar du upp under Dokument.'}</p>
        <div className="pa-dropask-acts">
          {state.step === 'ask' ? (
            <>
              <Btn onClick={() => onOpen('bank', state.name)}>Bankfil</Btn>
              {['Kunder', 'Leverantörer', 'Artiklar', 'Ingående balanser'].map((x) => (
                <Btn key={x} onClick={() => onOpen('csv', state.name)}>{x}</Btn>
              ))}
              {!state.sheet && <Btn onClick={() => onOpen('skattekonto', state.name)}>Skattekontoutdrag</Btn>}
            </>
          ) : (
            <Btn onClick={() => onOpen('underlag', state.name)}>Underlag till importerade verifikat</Btn>
          )}
          <Btn kind="ghost" onClick={reset}>Byt fil</Btn>
        </div>
      </div>
    )
  return (
    <div className="pa-stack-sm">
      <DropZone
        title={reading ? `Läser ${reading.toLowerCase()}...` : 'Släpp en fil här, eller klicka för att välja'}
        sub="Filen känns igen och rätt import öppnas. Inget bokförs innan du har granskat."
        phone={['Tryck för att välja en fil', 'Filen känns igen och rätt import öppnas. Inget bokförs innan du har granskat.']}
        onFiles={(files) => {
          reset()
          if (files[0]) take(files[0])
        }}
      />
      {state.step === 'refused' && <p className="pa-xs" role="alert" style={{ color: 'var(--pa-bad)' }}>{state.text}</p>}
    </div>
  )
}

export function DropZone({ onFiles, title, sub, phone, accept, multiple = false, small = false }: { onFiles: (f: File[]) => void; title: string; sub: string; phone?: [string, string]; accept?: string; multiple?: boolean; small?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div
      role="button"
      tabIndex={0}
      className={`pa-dropzone${small ? ' is-sm' : ''}${over ? ' is-over' : ''}`}
      onClick={() => input.current?.click()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), input.current?.click())}
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const files = Array.from(e.dataTransfer.files)
        if (files.length) onFiles(multiple ? files : files.slice(0, 1))
      }}
    >
      <Icon name="arrowUpTray" className="pa-dropzone-icon" />
      {/* As the app: a phone has nothing to drag, so it is told to tap. */}
      <p className={`pa-strong${phone ? ' pa-hide-phone' : ''}`}>{title}</p>
      <p className={`pa-xs pa-muted${phone ? ' pa-hide-phone' : ''}`}>{sub}</p>
      {phone && (
        <>
          <p className="pa-strong pa-only-phone">{phone[0]}</p>
          <p className="pa-xs pa-muted pa-only-phone">{phone[1]}</p>
        </>
      )}
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (files.length) onFiles(files)
        }}
      />
    </div>
  )
}

// ---------------------------------------------------------------- SIE-fil

type SieFacts = { name: string; kb: number; years: string[]; accounts: number; vouchers: number; program?: string }

/** What a SIE file says about itself, read from its own lines (#RAR, #KONTO, #VER, #PROGRAM). */
async function readSie(f: File): Promise<SieFacts> {
  const text = await f.text().catch(() => '')
  const years = Array.from(text.matchAll(/^#RAR\s+0\s+(\d{4})\d{4}\s+(\d{4})\d{4}/gm)).map((m) => (m[1] === m[2] ? m[1] : `${m[1]}/${m[2]}`))
  const count = (re: RegExp) => (text.match(re) ?? []).length
  const program = /^#PROGRAM\s+"?([^"\r\n]+)"?/m.exec(text)?.[1]?.trim()
  return { name: f.name, kb: f.size / 1024, years, accounts: count(/^#KONTO\s/gm), vouchers: count(/^#VER\s/gm), program }
}

export function SieImport({ onBack }: { onBack: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [step, setStep] = useState(0)
  const [phase, setPhase] = useState<string | null>(null)
  const [facts, setFacts] = useState<SieFacts | null>(null)
  const pick = async (files: File[]) => {
    const f = files[0]
    if (!/\.(se|si|sie|txt)$/i.test(f.name)) {
      toast('Filen kan inte användas', `Filen "${f.name}" stöds inte. Välj en SIE-fil som slutar på .se, .si eller .sie.`)
      return
    }
    for (const p of ['Läser fil...', 'Tolkar SIE-data...', 'Matchar konton mot BAS-kontoplanen...']) {
      setPhase(p)
      await new Promise((r) => setTimeout(r, 450))
    }
    setFacts(await readSie(f))
    setPhase(null)
    setStep(1)
  }
  return (
    <div className="pa-stack">
      <Rail steps={['Ladda upp', 'Förhandsgranskning', 'Bekräfta']} current={step} onBack={onBack} />
      {step === 0 && (
        <Card icon="arrowUpTray" title="Ladda upp SIE-fil">
          <p className="pa-muted pa-wizcard-lead">
            Exportera en SIE4-fil ur det nuvarande bokföringsprogrammet och ladda upp den här. SIE4 tar med hela historiken, SIE1 bara årssaldona.
          </p>
          {phase ? (
            <div className="pa-dropzone is-busy" aria-live="polite">
              <span className="pa-spinner" aria-hidden />
              <p className="pa-strong">{phase}</p>
              <p className="pa-xs pa-muted">Lämna inte sidan förrän analysen är klar</p>
            </div>
          ) : (
            <DropZone onFiles={pick} title="Dra och släpp SIE-fil här" sub="eller klicka för att välja fil" phone={['Tryck för att välja SIE-fil', '.se-, .si- och .sie-filer']} accept=".se,.si,.sie,.txt" />
          )}
        </Card>
      )}
      {step === 1 && facts && (
        <Card icon="arrowUpTray" title="Förhandsgranskning">
          <dl className="pa-wizfacts">
            <div><dt>Fil</dt><dd>{facts.name} <span className="pa-muted">· {facts.kb.toFixed(1)} KB</span></dd></div>
            <div><dt>Räkenskapsår</dt><dd>{facts.years.length ? facts.years.join(', ') : 'Står inte i filen'}</dd></div>
            <div><dt>Konton</dt><dd>{facts.accounts}</dd></div>
            <div><dt>Verifikat</dt><dd>{facts.vouchers}</dd></div>
            {facts.program && <div><dt>Från</dt><dd>{facts.program}</dd></div>}
          </dl>
          <div className="pa-wizfoot">
            <Btn kind="ghost" onClick={() => setStep(0)}>Tillbaka</Btn>
            <Btn kind="primary" onClick={() => setStep(2)}>Fortsätt</Btn>
          </div>
        </Card>
      )}
      {step === 2 && facts && (
        <Card icon="arrowUpTray" title="Bekräfta">
          <p className="pa-wizcard-lead">
            {facts.vouchers} verifikat och kontoplanen läses in{facts.years.length ? ` för ${facts.years.join(', ')}` : ''}. Sidan kan stängas när importen har startat; den syns under Importhistorik.
          </p>
          <div className="pa-wizfoot">
            <Btn kind="ghost" onClick={() => setStep(1)}>Tillbaka</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                act.importFile('SIE', facts.name)
                toast(`${facts.name} är importerad`, 'Räkenskapsår, kontoplan och verifikat följde med.')
                onBack()
              }}
            >
              Starta import
            </Btn>
          </div>
        </Card>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- Underlag till importerade verifikat

type Match = { file: string; ref: string | null; voucher: number | null; take: boolean }

/** The old system's voucher number in a file name: A31_abc123.pdf, A31.pdf, A-31 kvitto.pdf, 2024-A-31.pdf. */
const refIn = (name: string) => {
  const m = /(?:^|[^A-Za-z0-9])([A-Z])[-_ ]?(\d{1,5})(?=[^0-9]|$)/.exec(name.replace(/\.[a-z0-9]+$/i, ''))
  return m ? { series: m[1], no: Number(m[2]) } : null
}

export function UnderlagImport({ onBack }: { onBack: () => void }) {
  const { books: b } = useStore()
  const toast = useToast()
  const [step, setStep] = useState(0)
  const [year, setYear] = useState('')
  const [rows, setRows] = useState<Match[]>([])
  const folder = useRef<HTMLInputElement>(null)
  const files = useRef<HTMLInputElement>(null)
  const years = [...b.years].sort((x, y) => y - x)
  const pick = (list: File[]) => {
    const docs = list.filter((f) => /\.(pdf|jpe?g|png|webp)$/i.test(f.name))
    if (!docs.length) return toast('Inga underlag', 'Mappen innehåller inga PDF- eller bildfiler (PDF, JPEG, PNG, WebP).')
    const inYear = b.vouchers.filter((v) => v.date.startsWith(year))
    setRows(
      docs.map((f) => {
        const r = refIn(f.name)
        const v = r ? inYear.find((x) => x.no === r.no) : undefined
        return { file: f.name, ref: r ? `${r.series}${r.no}` : null, voucher: v ? v.no : null, take: !!v }
      }),
    )
    setStep(1)
  }
  const chosen = rows.filter((r) => r.take)
  return (
    <div className="pa-stack">
      <Rail steps={['Välj filer', 'Granska', 'Resultat']} current={step} onBack={onBack} />
      {step === 0 && (
        <Card icon="link" title="Underlag till importerade verifikat">
          <p className="pa-muted pa-wizcard-lead">
            En SIE-fil innehåller bokföringen men inte underlagen. Döpte det gamla systemet varje underlag efter sitt verifikat kopplas de automatiskt. Filnamn som fungerar: A31_abc123.pdf, A31.pdf, A-31 kvitto.pdf och 2024-A-31.pdf.
          </p>
          <div className="pa-form" style={{ maxWidth: 420, marginTop: 16 }}>
            <Field label="Vilket räkenskapsår gäller underlagen?" hint="Verifikatnumret börjar om varje år, så A31 pekar bara ut ett verifikat inom ett år. Filerna kopplas aldrig till något annat år.">
              <select className="pa-select" value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">Välj räkenskapsår</option>
                {years.map((y) => (
                  <option key={y} value={String(y)}>Räkenskapsår {y}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="pa-wizfoot is-start">
            <Btn kind="primary" icon="arrowUpTray" disabled={!year} onClick={() => folder.current?.click()}>Välj mapp</Btn>
            <Btn disabled={!year} onClick={() => files.current?.click()}>Välj filer</Btn>
            <input ref={folder} type="file" hidden multiple {...({ webkitdirectory: '' } as object)} onChange={(e) => { pick(Array.from(e.target.files ?? [])); e.target.value = '' }} />
            <input ref={files} type="file" hidden multiple accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => { pick(Array.from(e.target.files ?? [])); e.target.value = '' }} />
          </div>
        </Card>
      )}
      {step === 1 && (
        <Card icon="link" title="Granska">
          <p className="pa-wizcard-lead">{rows.filter((r) => r.voucher).length} av {rows.length} filer matchade ett verifikat i {year}.</p>
          <ul className="pa-list">
            {rows.map((r, i) => (
              <li key={r.file + i} className="pa-li">
                <input
                  type="checkbox"
                  aria-label={`Ta med ${r.file}`}
                  checked={r.take}
                  disabled={!r.voucher}
                  onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, take: e.target.checked } : x)))}
                />
                <div className="pa-li-main">
                  <p className="pa-li-title">{r.file}</p>
                  <p className="pa-li-sub">{r.ref ? `Tolkat ${r.ref}` : 'Inget verifikatnummer'}{r.voucher ? ` · verifikat V${r.voucher} (ursprungligt ${r.ref})` : ''}</p>
                </div>
                {r.voucher ? <Badge tone="ok">Matchad</Badge> : r.ref ? <Badge tone="warn">Ingen träff</Badge> : <Badge>Kan inte tolkas</Badge>}
              </li>
            ))}
          </ul>
          <div className="pa-wizfoot">
            <Btn kind="ghost" onClick={() => setStep(0)}>Börja om</Btn>
            <Btn
              kind="primary"
              disabled={!chosen.length}
              onClick={() => {
                toast('Underlagen är kopplade', `${chosen.length} kopplade, 0 misslyckades.`)
                setStep(2)
              }}
            >
              {chosen.length === 1 ? 'Koppla 1 underlag' : `Koppla ${chosen.length} underlag`}
            </Btn>
          </div>
        </Card>
      )}
      {step === 2 && (
        <Card icon="link" title="Alla underlag kopplade">
          <p className="pa-wizcard-lead">Varje vald fil ligger nu som underlag på sitt verifikat.</p>
          <div className="pa-wizfoot is-start">
            <Btn onClick={() => { setRows([]); setStep(0) }}>Importera fler underlag</Btn>
          </div>
        </Card>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- CSV eller Excel

// The app's CSV/Excel wizard (CSVDataImportWizard, RegisterUploadStep): the register picker under
// the rail, then upload, review and result. The demo reads CSV in the browser (an Excel file is
// asked for as CSV, said plainly), finds the usual columns by their names, and adds the new rows
// to the register; a row matching one there already is skipped, as the app's "Hoppas över".
export type CsvRegister = 'opening_balance' | 'customers' | 'suppliers' | 'articles' | 'employees'
const CSV_TABS: [CsvRegister, string][] = [
  ['opening_balance', 'Ingående balanser'],
  ['customers', 'Kunder'],
  ['suppliers', 'Leverantörer'],
  ['articles', 'Artiklar'],
  ['employees', 'Anställda'],
]
const CSV_COPY: Record<CsvRegister, { title: string; lead: string; hint: string; done: string; list?: [string, string] }> = {
  opening_balance: {
    title: 'Ladda upp fil med ingående balanser',
    lead: 'Ladda upp en Excel- eller CSV-fil med kontonas saldon när räkenskapsåret börjar, till exempel ur förra årets bokslut.',
    hint: 'Vanliga kolumner identifieras automatiskt: t.ex. "Konto", "Kontonamn", "Saldo", "Debet", "Kredit".',
    done: 'Ingående balanser inlästa',
  },
  customers: {
    title: 'Ladda upp fil med kunder',
    lead: 'Ladda upp en Excel- eller CSV-fil med ditt kundregister. Filen bör innehålla minst en kolumn med kundnamn.',
    hint: 'Vanliga kolumner identifieras automatiskt: t.ex. "Namn", "Orgnr", "E-post", "Telefon", "Adress", "Postort".',
    done: 'Kunder importerade',
    list: ['/customers', 'Visa alla kunder'],
  },
  suppliers: {
    title: 'Ladda upp fil med leverantörer',
    lead: 'Ladda upp en Excel- eller CSV-fil med ditt leverantörsregister. Filen bör innehålla minst en kolumn med leverantörsnamn.',
    hint: 'Vanliga kolumner identifieras automatiskt: t.ex. "Namn", "Orgnr", "Bankgiro", "Plusgiro", "IBAN", "E-post".',
    done: 'Leverantörer importerade',
    list: ['/suppliers', 'Visa alla leverantörer'],
  },
  articles: {
    title: 'Ladda upp fil med artiklar',
    lead: 'Ladda upp en Excel- eller CSV-fil med ditt artikelregister. Filen bör innehålla minst en kolumn med benämning.',
    hint: 'Vanliga kolumner identifieras automatiskt: t.ex. "Benämning", "Artikelnummer", "Pris", "Moms", "Enhet".',
    done: 'Artiklar importerade',
    list: ['/articles', 'Visa alla artiklar'],
  },
  employees: {
    title: 'Ladda upp fil med anställda',
    lead: 'Ladda upp en Excel- eller CSV-fil med personalregistret från ditt tidigare lönesystem. Varje rad behöver namn, anställningsdatum och lön.',
    hint: 'Vanliga kolumner identifieras automatiskt: t.ex. "Förnamn", "Efternamn", "Anställningsdatum", "Månadslön", "Skattetabell", "Befattning".',
    done: 'Anställda importerade',
    list: ['/salary/employees', 'Visa alla anställda'],
  },
}

/** Which of a register's fields each usual column name fills. */
const CSV_FIELDS: Record<string, string[]> = {
  name: ['namn', 'name', 'kundnamn', 'leverantörsnamn', 'leverantör', 'kund', 'företag', 'företagsnamn', 'benämning', 'artikelnamn', 'artikel', 'beskrivning'],
  first: ['förnamn', 'first name', 'firstname'],
  last: ['efternamn', 'last name', 'lastname'],
  org: ['orgnr', 'org.nr', 'org nr', 'orgnummer', 'organisationsnummer', 'org-/personnummer', 'org-nr', 'personnummer'],
  email: ['e-post', 'epost', 'email', 'e-mail', 'mejl', 'mail'],
  city: ['ort', 'postort', 'stad', 'city'],
  terms: ['betalningsvillkor', 'betalningsvillkor (dagar)', 'villkor', 'kredittid'],
  no: ['kundnummer', 'artikelnummer', 'art.nr', 'artnr', 'nummer', 'nr', 'konto', 'kontonummer'],
  pay: ['bankgiro', 'bg', 'plusgiro', 'pg'],
  price: ['pris', 'försäljningspris', 'pris exkl moms', 'a-pris', 'á-pris', 'saldo', 'belopp'],
  unit: ['enhet', 'unit'],
  kind: ['typ', 'typ (vara/tjänst)', 'artikeltyp'],
  role: ['befattning', 'titel', 'roll', 'tjänst'],
  start: ['anställningsdatum', 'startdatum', 'anställd sedan', 'anställd från'],
  salary: ['månadslön', 'lön', 'grundlön', 'fast lön'],
  table: ['skattetabell', 'tabell'],
}

/** A CSV file's rows: the separator is the one the head row uses most (; , or tab); quotes are honoured. */
function readCsv(text: string): string[][] {
  const head = text.split(/\r?\n/, 1)[0] ?? ''
  const sep = [';', ',', '\t'].sort((a, b) => head.split(b).length - head.split(a).length)[0]
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') (cell += '"'), i++
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === sep) row.push(cell.trim()), (cell = '')
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell.trim())
      if (row.some((c) => c !== '')) rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  row.push(cell.trim())
  if (row.some((c) => c !== '')) rows.push(row)
  return rows
}

export type CsvRecord = Record<string, string>

function recordsOf(rows: string[][]): { fields: string[]; records: CsvRecord[] } {
  const [head = [], ...body] = rows
  const keys = head.map((h) => {
    const n = h.replace(/^﻿/, '').trim().toLowerCase()
    return Object.keys(CSV_FIELDS).find((f) => CSV_FIELDS[f].includes(n)) ?? null
  })
  const records = body.map((r) => {
    const rec: CsvRecord = {}
    keys.forEach((k, i) => {
      if (k && r[i] && !rec[k]) rec[k] = r[i]
    })
    if (!rec.name && (rec.first || rec.last)) rec.name = [rec.first, rec.last].filter(Boolean).join(' ')
    return rec
  })
  return { fields: [...new Set(keys.filter((k): k is string => !!k))], records }
}

/** The columns the review shows for a register, with the app's names. */
const REVIEW_COLS: Record<CsvRegister, [string, string][]> = {
  opening_balance: [['no', 'Konto'], ['name', 'Kontonamn'], ['price', 'Saldo']],
  customers: [['name', 'Namn'], ['org', 'Org-/personnummer'], ['email', 'E-post'], ['city', 'Ort']],
  suppliers: [['name', 'Namn'], ['org', 'Org-/personnummer'], ['pay', 'Bankgiro'], ['email', 'E-post']],
  articles: [['no', 'Artikelnummer'], ['name', 'Benämning'], ['unit', 'Enhet'], ['price', 'Pris exkl moms']],
  employees: [['name', 'Namn'], ['role', 'Befattning'], ['start', 'Anställningsdatum'], ['salary', 'Månadslön']],
}

export function CsvImport({ register, onRegister, onBack }: { register: CsvRegister; onRegister: (r: CsvRegister) => void; onBack: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [step, setStep] = useState(0)
  const [file, setFile] = useState<{ name: string; records: CsvRecord[] } | null>(null)
  const [result, setResult] = useState<{ made: number; skipped: number } | null>(null)
  const copy = CSV_COPY[register]
  // A row is skipped when the register holds it already (same name, number or org.nr) or it has no name.
  const known = (r: CsvRecord) => {
    const name = (r.name ?? '').trim().toLowerCase()
    if (register === 'opening_balance') return !r.no
    if (!name) return true
    if (register === 'customers') return b.customers.some((c) => c.name.toLowerCase() === name || (!!r.org && c.org === r.org))
    if (register === 'suppliers') return b.suppliers.some((s) => s.name.toLowerCase() === name || (!!r.org && s.org === r.org))
    if (register === 'articles') return b.articles.some((a) => a.name.toLowerCase() === name || (!!r.no && a.no === r.no))
    return b.employees.some((e) => e.name.toLowerCase() === name)
  }
  const pick = async (files: File[]) => {
    const f = files[0]
    if (/\.(xlsx|xls|ods)$/i.test(f.name)) {
      toast('Spara filen som CSV', `Demot läser CSV-filer. Öppna ${f.name} och spara den som CSV (semikolonavgränsad), så läses den här. Appen läser Excel direkt.`)
      return
    }
    if (!/\.(csv|txt)$/i.test(f.name)) {
      toast('Filen kan inte användas', `Filen "${f.name}" stöds inte. Välj en CSV- eller Excel-fil.`)
      return
    }
    const { records } = recordsOf(readCsv(await f.text().catch(() => '')))
    if (records.length === 0) {
      toast('Inga rader i filen', `${f.name} har en rubrikrad men inga rader under den.`)
      return
    }
    setFile({ name: f.name, records })
    setStep(1)
  }
  const fresh = file ? file.records.filter((r) => !known(r)) : []
  const shown = file ? file.records.slice(0, 8) : []
  const reset = () => {
    setFile(null)
    setResult(null)
    setStep(0)
  }
  return (
    <div className="pa-stack">
      <Rail steps={['Ladda upp', 'Granska', 'Resultat']} current={step} onBack={onBack} />
      {step === 0 && (
        <div className="pa-csvtabs" role="group" aria-label="Vad filen innehåller">
          {CSV_TABS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={id === register} onClick={() => (onRegister(id), reset())}>
              {id === register && <Icon name="check" />}
              {label}
            </button>
          ))}
        </div>
      )}
      {step === 0 && (
        <Card icon="arrowUpTray" title={copy.title}>
          <p className="pa-muted pa-wizcard-lead">{copy.lead}</p>
          <DropZone onFiles={pick} title="Dra och släpp din fil här" sub="XLSX, XLS, CSV, ODS: max 10 MB" phone={['Tryck för att välja fil', 'XLSX, XLS, CSV, ODS: max 10 MB']} accept=".csv,.txt,.xlsx,.xls,.ods" />
          <div className="pa-note" style={{ marginTop: 16 }}>
            <Icon name="tableCells" />
            <span>
              <span className="pa-strong" style={{ display: 'block' }}>Filformat</span>
              {copy.hint}
            </span>
          </div>
        </Card>
      )}
      {step === 1 && file && (
        <Card icon="arrowUpTray" title="Granska">
          <p className="pa-wizcard-lead">
            {file.records.length} {file.records.length === 1 ? 'rad' : 'rader'} i {file.name}.{' '}
            {register === 'opening_balance'
              ? 'Saldona läses in som ingående balanser.'
              : `${fresh.length} ${fresh.length === 1 ? 'är ny' : 'är nya'}${file.records.length - fresh.length ? `, ${file.records.length - fresh.length} hoppas över (finns redan eller saknar namn)` : ''}.`}
          </p>
          <div style={{ overflowX: 'auto', marginTop: 12 }}>
            <table className="pa-table is-compact">
              <thead>
                <tr>
                  {REVIEW_COLS[register].map(([, label]) => (
                    <th key={label}>{label}</th>
                  ))}
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr key={i}>
                    {REVIEW_COLS[register].map(([k]) => (
                      <td key={k}>{r[k] ?? <span className="pa-muted">–</span>}</td>
                    ))}
                    <td>{known(r) ? <Badge>Hoppas över</Badge> : <Badge tone="ok">Ny</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {file.records.length > shown.length && <p className="pa-xs pa-muted" style={{ marginTop: 8 }}>Visar {shown.length} av {file.records.length} rader. Alla rader importeras.</p>}
          <div className="pa-wizfoot">
            <Btn kind="ghost" onClick={reset}>Tillbaka</Btn>
            <Btn
              kind="primary"
              disabled={register !== 'opening_balance' && fresh.length === 0}
              onClick={() => {
                const made = register === 'opening_balance' ? file.records.length : act.importRegister(register, file.name, fresh)
                setResult({ made, skipped: file.records.length - (register === 'opening_balance' ? file.records.length : fresh.length) })
                setStep(2)
              }}
            >
              {register === 'opening_balance' ? `Importera ${file.records.length} ${file.records.length === 1 ? 'rad' : 'rader'}` : `Importera ${fresh.length} ${fresh.length === 1 ? 'rad' : 'rader'}`}
            </Btn>
          </div>
        </Card>
      )}
      {step === 2 && file && result && (
        <Card icon="arrowUpTray" title={copy.done}>
          <p className="pa-wizcard-lead">
            {register === 'opening_balance'
              ? `${result.made} saldon från ${file.name} är inlästa. Demoföretagets egna ingående balanser ändras inte.`
              : `${result.made} ${result.made === 1 ? 'ny rad' : 'nya rader'} från ${file.name}${result.skipped ? `, ${result.skipped} hoppades över` : ''}. Importen syns under Importhistorik.`}
          </p>
          <div className="pa-wizfoot">
            <Btn kind="ghost" onClick={reset}>Importera fler</Btn>
            {copy.list ? <Btn kind="primary" href={copy.list[0]}>{copy.list[1]}</Btn> : <Btn kind="primary" onClick={onBack}>Klar</Btn>}
          </div>
        </Card>
      )}
    </div>
  )
}

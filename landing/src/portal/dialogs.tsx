// Pieces several views share: connecting a bank, the rows an upload makes while the agent reads
// it, the MCP address with its copy button, and the account and VAT pickers.
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'wouter'
import { API_LIVE, CLAUDE_ADD, MCP_URL } from '../brand'
import { GLYPH_BY_NAME, Glyph } from '../glyphs'
import { Icon } from './icons'
import { ACCOUNTS, COST_ACCOUNTS } from './model'
import { useStore, type Upload } from './store'
import { Badge, Btn, copyText, Dialog, Menu, RowTick, Search, useShell, useTick, useToast, type BulkSelection } from './ui'
import { cx, dateText, num, sizeText } from './format'
import { csvText, exportName, saveBlob, xlsx } from './xlsx'
import { TODAY } from './model'

/** A service's own mark (a bank, Claude, Stripe), 28 px with 8 px corners as the app's lists; a bank without one gets the bank mark. */
export function ServiceMark({ name, size = 28 }: { name: string; size?: number }) {
  const g = (GLYPH_BY_NAME as Record<string, (typeof GLYPH_BY_NAME)[keyof typeof GLYPH_BY_NAME] | undefined>)[name]
  return <Glyph name={g ?? 'bank'} size={size} radius={size >= 28 ? 8 : 6} />
}

export const BANKS = ['Swedbank', 'Handelsbanken', 'SEB', 'Nordea', 'Danske Bank', 'Länsförsäkringar', 'Sparbanken', 'ICA Banken', 'Skandiabanken', 'Ålandsbanken']

/** Koppla banken: pick the bank, sign with BankID, then the connected state. */
/** chosen: a bank already picked (Inställningar › Bank lists them itself), so the dialog starts at its sign-in. */
export function BankConnect({ open, onClose, bank: chosen }: { open: boolean; onClose: () => void; bank?: string }) {
  const { act, books } = useStore()
  const toast = useToast()
  const [step, setStep] = useState<'pick' | 'auth' | 'done'>('pick')
  const [bank, setBank] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    if (open) {
      setStep(chosen ? 'auth' : 'pick')
      if (chosen) setBank(chosen)
      setQ('')
    }
  }, [open, chosen])
  useEffect(() => {
    if (step !== 'auth') return
    const t = setTimeout(() => {
      act.connectBank(bank)
      setStep('done')
      toast(`${bank} är kopplad`)
    }, 1900)
    return () => clearTimeout(t)
  }, [step, bank, act, toast])
  const rows = books.ov.banks.find((x) => x.bank === bank)?.rows ?? 0
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={step === 'pick' ? 'Koppla banken' : step === 'auth' ? `Logga in hos ${bank}` : 'Banken är kopplad'}
      foot={
        step === 'done' ? (
          <>
            {rows > 0 && <Btn href="/att-bokfora" onClick={onClose}>Visa bankraderna</Btn>}
            <Btn kind="primary" onClick={onClose}>Klar</Btn>
          </>
        ) : step === 'auth' ? (
          <Btn onClick={() => setStep('pick')}>Tillbaka</Btn>
        ) : undefined
      }
    >
      {step === 'pick' && (
        <div style={{ display: 'grid', gap: 12 }}>
          <p className="pa-muted">Transaktionerna hämtas automatiskt. Kopplingen kan bara läsa, aldrig flytta pengar.</p>
          <Search value={q} onChange={setQ} placeholder="Sök bank" />
          <div className="pa-list" style={{ margin: 0 }}>
            {BANKS.filter((x) => x.toLowerCase().includes(q.toLowerCase())).map((x) => (
              <button
                key={x}
                type="button"
                className="pa-li is-link"
                style={{ width: '100%', textAlign: 'left' }}
                onClick={() => {
                  setBank(x)
                  setStep('auth')
                }}
              >
                <ServiceMark name={x} />
                <span className="pa-li-main pa-li-title">{x}</span>
                <Icon name="chevronRight" className="pa-chev" />
              </button>
            ))}
          </div>
        </div>
      )}
      {step === 'auth' && (
        <div style={{ display: 'grid', justifyItems: 'center', gap: 14, padding: '8px 0 12px', textAlign: 'center' }}>
          <QrBox />
          <p className="pa-strong">Öppna BankID-appen och skanna koden</p>
          <p className="pa-muted pa-xs" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="pa-dot pa-breathe" style={{ color: 'var(--pa-blue)' }} /> Väntar på BankID
          </p>
        </div>
      )}
      {step === 'done' && (
        <div style={{ display: 'grid', gap: 10 }}>
          <p className="pa-strong" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icon name="checkCircle" className="pa-i pa-pos" /> {bank} är kopplad.
          </p>
          <p className="pa-muted">
            {rows > 0
              ? `Vi hämtade ${rows} bankrader från den senaste månaden. Agenten har förslag på hur de ska bokföras under Att bokföra.`
              : 'Nya transaktioner hämtas varje natt och när du öppnar Bankrader.'}
          </p>
        </div>
      )}
    </Dialog>
  )
}

/** A stand-in for the BankID code: a square pattern, the same every time. */
export function QrBox() {
  const cells: [number, number][] = []
  let h = 2166136261
  for (let y = 0; y < 21; y++)
    for (let x = 0; x < 21; x++) {
      h = Math.imul(h ^ (x * 31 + y * 17), 16777619) >>> 0
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13)
      if (!finder && h % 3 === 0) cells.push([x, y])
    }
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width="7" height="7" fill="#1a1410" />
      <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
      <rect x={x + 2} y={y + 2} width="3" height="3" fill="#1a1410" />
    </g>
  )
  return (
    <svg viewBox="-2 -2 25 25" width="168" height="168" style={{ borderRadius: 10, boxShadow: 'var(--pa-sh)', background: '#fff' }} aria-label="QR-kod för BankID">
      {cells.map(([x, y]) => (
        <rect key={`${x}.${y}`} x={x} y={y} width="1" height="1" fill="#1a1410" />
      ))}
      {finder(0, 0)}
      {finder(14, 0)}
      {finder(0, 14)}
    </svg>
  )
}

export const VAT_RATES = [25, 12, 6, 0]
export const accLabel = (a: string) => `${a} ${ACCOUNTS[a] ?? ''}`.trim()

export function AccountSelect({ value, onChange, accounts = COST_ACCOUNTS }: { value: string; onChange: (v: string) => void; accounts?: string[] }) {
  const list = accounts.includes(value) ? accounts : [value, ...accounts]
  return (
    <select className="pa-select" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Konto">
      {list.map((a) => (
        <option key={a} value={a}>
          {accLabel(a)}
        </option>
      ))}
    </select>
  )
}

export function VatSelect({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <select className="pa-select" value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label="Moms">
      {VAT_RATES.map((r) => (
        <option key={r} value={r}>
          {r === 0 ? 'Ingen moms' : `${r} %`}
        </option>
      ))}
    </select>
  )
}

/** Ändra: the account and the VAT the agent proposed, before saying yes. */
export function EditBooking({
  open,
  onClose,
  title,
  acc,
  vat,
  onSave,
  saveLabel = 'Godkänn',
}: {
  open: boolean
  onClose: () => void
  title: string
  acc: string
  vat: number
  onSave: (acc: string, vat: number) => void
  saveLabel?: string
}) {
  const [a, setA] = useState(acc)
  const [v, setV] = useState(vat)
  useEffect(() => {
    if (open) {
      setA(acc)
      setV(vat)
    }
  }, [open, acc, vat])
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            onClick={() => {
              onSave(a, v)
              onClose()
            }}
          >
            {saveLabel}
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <label className="pa-field">
          <span className="pa-label">Konto</span>
          <AccountSelect value={a} onChange={setA} />
        </label>
        <label className="pa-field">
          <span className="pa-label">Moms</span>
          <VatSelect value={v} onChange={setV} />
        </label>
      </div>
    </Dialog>
  )
}

/** The files a visitor uploaded: read by the agent for a moment, then its proposal with Godkänn. */
export function UploadRows({ where, empty, select }: { where?: 'inkorg' | 'arkiv'; empty?: boolean; select?: { sel: BulkSelection; can: (u: Upload) => boolean } }) {
  const { books, act } = useStore()
  const toast = useToast()
  const [edit, setEdit] = useState<Upload | null>(null)
  const list = books.uploads.filter((u) => u.state !== 'rejected' && (!where || u.where === where || where === 'inkorg'))
  const reading = list.some((u) => u.readyAt > Date.now())
  useTick(reading)
  if (list.length === 0) return empty ? null : null
  const approve = (u: Upload, e?: { acc: string; vat: number }) => {
    const v = act.approveUpload(u.id, e)
    if (v) toast(`Bokfört som ${v.replace(/^V\d{4}-/, 'V')}`, u.bank ? 'Kvittot är kopplat till kortköpet.' : 'Bokfört som utlägg att betala tillbaka.')
  }
  return (
    <div className="pa-list">
      {list.map((u) => {
        const isReading = u.readyAt > Date.now()
        const v = u.v ? books.voucher(u.v) : undefined
        const ticked = !!select?.sel.ids.has(u.id)
        return (
          <div key={u.id} className={cx('pa-li', ticked && 'is-picked')}>
            {select?.can(u) && (
              <span className="pa-li-tick">
                <RowTick on={ticked} label={`Välj ${u.party && u.party !== 'Kvitto' ? u.party : u.name}`} onToggle={(x) => select.sel.toggle(u.id, x)} />
              </span>
            )}
            <span className="pa-li-icon">
              <Icon name="document" />
            </span>
            <div className="pa-li-main">
              <p className="pa-li-title">{u.name}</p>
              <p className="pa-li-sub">
                {isReading ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--pa-blue)' }}>
                    <span className="pa-dot pa-breathe" /> Läses av agenten
                  </span>
                ) : u.state === 'booked' ? (
                  <>
                    Bokfört {v ? <Link href={`/bookkeeping/${v.id}`} className="pa-link">V{v.no}</Link> : null} · Konto {u.acc} · {u.vat ? `Moms ${u.vat} %` : 'Ingen moms'}
                  </>
                ) : (
                  <>
                    <span className="pa-strong" style={{ fontWeight: 500 }}>
                      Konto {u.acc} · {u.vat ? `Moms ${u.vat} %` : 'Ingen moms'}
                    </span>
                    {' · '}
                    {u.bank ? `Matchar kortköpet ${u.party}, ${dateText(books.bank.find((r) => r.id === u.bank)?.date ?? '', true)}` : 'Inget kortköp hittades: bokförs som utlägg'}
                  </>
                )}
              </p>
            </div>
            <span className="pa-li-amt">{isReading ? '' : num(u.gross)}</span>
            <span className="pa-li-acts">
              {isReading ? (
                <span className="pa-xs pa-muted">{sizeText(u.size)}</span>
              ) : u.state === 'booked' ? (
                <Badge tone="ok">Bokförd</Badge>
              ) : (
                <>
                  <Btn kind="ghost" onClick={() => act.rejectUpload(u.id)}>Avvisa</Btn>
                  <Btn onClick={() => setEdit(u)}>Ändra</Btn>
                  <Btn kind="primary" onClick={() => approve(u)}>Godkänn</Btn>
                </>
              )}
            </span>
          </div>
        )
      })}
      <EditBooking
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit ? `Bokför ${edit.name}` : ''}
        acc={edit?.acc ?? '5410'}
        vat={edit?.vat ?? 25}
        onSave={(acc, vat) => edit && approve(edit, { acc, vat })}
      />
    </div>
  )
}

/** The MCP server's address with a working copy button. */
export function McpBox({ onCopied }: { onCopied?: () => void }) {
  const [copied, setCopied] = useState(false)
  const toast = useToast()
  return (
    <div style={{ position: 'relative', padding: '12px 48px 12px 12px', borderRadius: 8, background: 'var(--pa-wash-35)', boxShadow: 'inset 0 0 0 0.5px var(--pa-line)' }}>
      <code className="pa-mono" style={{ display: 'block', overflowWrap: 'anywhere', color: 'var(--pa-strong)', userSelect: 'all' }}>
        {MCP_URL}
      </code>
      <button
        type="button"
        className="pa-btn is-outline is-icon"
        aria-label={copied ? 'Kopierad' : 'Kopiera'}
        title={copied ? 'Kopierad' : 'Kopiera'}
        style={{ position: 'absolute', top: 8, right: 8 }}
        onClick={async () => {
          const ok = await copyText(MCP_URL)
          setCopied(true)
          toast(ok ? 'Adressen är kopierad' : 'Markera adressen och kopiera den', ok ? 'Klistra in den som en ny koppling (connector) i din AI.' : undefined)
          onCopied?.()
          setTimeout(() => setCopied(false), 2000)
        }}
      >
        <Icon name={copied ? 'check' : 'clipboardDocument'} />
      </button>
    </div>
  )
}

export const CLAUDE_CONNECT = CLAUDE_ADD

/** Is Claude connected to the open company: the demo's own Claude unless it was disconnected, or one the visitor connected. */
export function useClaudeOn() {
  const { books: b } = useStore()
  const base = b.demo ? b.base.agents.find((a) => a.name === 'Claude') : undefined
  return { base, on: base ? !b.settings[`agent-off-${base.id}`] : !!b.settings['agent-on-claude'] }
}

/**
 * Anslut till Claude. With the app live it opens Claude's add-connector dialog with the address
 * filled in. In the stand-in nothing answers at that address, so the click connects Claude here
 * at once, as the app shows it once Claude has signed in.
 */
export function ClaudeConnect({ className, children, onDone }: { className: string; children: ReactNode; onDone?: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const { base, on } = useClaudeOn()
  if (API_LIVE)
    return (
      <a className={className} href={CLAUDE_CONNECT} target="_blank" rel="noreferrer">
        {children}
      </a>
    )
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        if (on) toast('Claude är redan ansluten', 'Fråga Claude vad som behöver göras i bokföringen den här veckan.')
        else {
          if (base) act.setSetting(`agent-off-${base.id}`, false)
          else act.setSetting('agent-on-claude', true)
          if (!b.demo) act.step('ai')
          toast('Claude är ansluten', 'Claude kan läsa bokföringen och föreslå bokningar som du godkänner.')
        }
        onDone?.()
      }}
    >
      {children}
    </button>
  )
}

/** Ladda upp: opens the file dialog from the click itself (browsers allow nothing else). */
export function UploadButton({ where, label = 'Ladda upp', kind = 'primary' }: { where: 'inkorg' | 'arkiv'; label?: string; kind?: 'primary' | 'outline' }) {
  const shell = useShell()
  return (
    <Btn kind={kind} size="tb" icon="arrowUpTray" onClick={() => shell.pickFiles(where)}>
      {label}
    </Btn>
  )
}

export type Register = 'customers' | 'suppliers' | 'articles' | 'employees'

/** The ⋯ beside "Ny ..." on a register page (the app's RegisterActionsMenu): Importera opens the
 *  CSV/Excel import with the register picked, and the register downloads as Excel or CSV with the
 *  app's columns and file name. Anställda has no export (it would carry personnummer). */
export function RegisterMenu({ register }: { register: Register }) {
  const { books: b } = useStore()
  const toast = useToast()
  const table = (): { slug: string; sheet: string; rows: (string | number)[][] } => {
    if (register === 'customers')
      return {
        slug: 'kunder',
        sheet: 'Kunder',
        // The app's columns (api/export/customers): the type and country as stored, a personnummer masked.
        rows: [
          ['Namn', 'Org-/personnummer', 'Kundtyp', 'E-post', 'Telefon', 'Adress', 'Adressrad 2', 'Postnummer', 'Ort', 'Land', 'VAT-nummer', 'Betalningsvillkor', 'Anteckning', 'Kundnummer'],
          ...b.customers.map((c) => [
            c.name,
            c.type === 'individual' && c.org ? `********-${c.org.replace(/\D/g, '').slice(-4)}` : c.org,
            c.type ?? 'swedish_business',
            c.email,
            c.phone ?? '',
            c.street ?? '',
            c.street2 ?? '',
            c.postal ?? '',
            c.city,
            c.country ?? 'SE',
            c.vat ?? '',
            c.terms,
            c.notes ?? '',
            c.custNo !== undefined ? c.custNo : String(c.no),
          ]),
        ],
      }
    if (register === 'suppliers')
      return {
        slug: 'leverantorer',
        sheet: 'Leverantörer',
        rows: [['Namn', 'Org-/personnummer', 'Leverantörstyp', 'E-post', 'Land', 'Bankgiro', 'Valuta'], ...b.suppliers.map((s) => [s.name, s.org, 'Företag', s.email, 'Sverige', s.pay.replace(/^BG\s*/, ''), 'SEK'])],
      }
    return {
      slug: 'artiklar',
      sheet: 'Artiklar',
      rows: [['Artikelnummer', 'Benämning', 'Typ', 'Enhet', 'Försäljningspris', 'Valuta'], ...b.articles.map((a) => [a.no, a.name, a.kind, a.unit, a.price, 'SEK'])],
    }
  }
  const save = (ext: 'xlsx' | 'csv') => {
    const t = table()
    const name = exportName(t.slug, b.name, TODAY, ext)
    saveBlob(name, ext === 'xlsx' ? xlsx(t.sheet, t.rows) : new Blob([csvText(t.rows)], { type: 'text/csv;charset=utf-8' }))
    toast(`${t.sheet} är nedladdade`, name)
  }
  return (
    <Menu
      label="Fler alternativ"
      className="pa-btn is-ghost is-icon is-tb"
      align="end"
      trigger={<Icon name="ellipsisHorizontal" />}
      items={[
        { label: 'Importera', icon: 'arrowUpTray', href: `/import?steg=csv&register=${register}` },
        ...(register === 'employees'
          ? []
          : [
              'sep' as const,
              { label: 'Exportera till Excel', icon: 'arrowDownTray' as const, onSelect: () => save('xlsx') },
              { label: 'Exportera till CSV', icon: 'arrowDownTray' as const, onSelect: () => save('csv') },
            ]),
      ]}
    />
  )
}

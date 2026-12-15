// Inställningar › Fakturor, laid out as the app's InvoicingSettingsContent with the app's own words:
// the bank accounts invoices show, the numbering and terms (through the save bar), the invoice types,
// self-billing, the payment link and the print look. Förhandsvisa faktura draws a sample invoice with
// what is chosen here, as the app's preview does.
import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'wouter'
import { Icon } from '../icons'
import { TODAY } from '../model'
import { defaultTerms, invNo, nextInvoiceNo, nextQuoteNo, useStore } from '../store'
import { FONTS, invoiceAccounts, parseSetting, type Account } from './invkit'
import { InvoiceSheet, type SheetDoc } from './docs'
import { Btn, Dialog, Help, Switch, useKeptHere, useToast } from '../ui'
import { addDays } from '../format'
import { SForm, SGroup, SInput, SNote, SReveal, SRow, STextarea, useSetting } from './setkit'

const FIELDS: [keyof Account, string, string?][] = [
  ['bank', 'Bank', 't.ex. Nordea'],
  ['clearing', 'Clearingnummer'],
  ['number', 'Kontonummer'],
  ['bankgiro', 'Bankgiro'],
  ['plusgiro', 'Plusgiro'],
  ['swish', 'Swish'],
  ['iban', 'IBAN', 'SE00 0000 0000 0000 0000 0000'],
  ['bic', 'BIC/SWIFT'],
]
const CURRENCIES = ['SEK', 'EUR', 'USD', 'GBP', 'NOK', 'DKK', 'CHF', 'CAD', 'AUD']

const parse = parseSetting

/** The invoice accounts: the company's own 1930 account first (with the demo's bankgiro), then any added. */
function useAccounts(): [Account[], (next: Account[]) => void] {
  const { books: b, act } = useStore()
  return [invoiceAccounts(b), (next) => act.setSetting('inv-accounts', JSON.stringify(next))]
}
const paymentParts = (a: Account) =>
  [a.bankgiro && `BG ${a.bankgiro}`, a.plusgiro && `PG ${a.plusgiro}`, a.swish && `Swish ${a.swish}`, a.iban && `IBAN ${a.iban}`, !a.bankgiro && !a.iban && a.number && `Konto ${[a.clearing, a.number].filter(Boolean).join('-')}`].filter(Boolean).join(' · ')

/** Top bar: Förhandsvisa faktura. */
export function PreviewAction() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Btn size="tb" icon="eye" onClick={() => setOpen(true)}>Förhandsvisa faktura</Btn>
      <InvoicePreview open={open} onClose={() => setOpen(false)} />
    </>
  )
}

export function InvoicingSection() {
  const { books: b } = useStore()
  const nextInvoice = nextInvoiceNo(b).no
  const nextQuote = nextQuoteNo({ quotes: b.quotes, settings: {} })
  return (
    <>
      <InvoiceAccounts />
      <SForm id="invoicing">
        <SGroup label="Fakturainställningar">
          <SRow label="Fakturaprefix" htmlFor="inv-prefix">
            <SInput name="inv-prefix" placeholder="t.ex. F-" />
          </SRow>
          <SRow label="Nästa fakturanummer" htmlFor="inv-next">
            <SInput name="inv-next" def={String(nextInvoice)} inputMode="numeric" />
          </SRow>
          <SRow label="Nästa offertnummer" htmlFor="inv-next-quote" help="Offerter numreras OF-001, OF-002 och så vidare. Ange numret som nästa offert ska få, till exempel 13 för OF-013, för att fortsätta en serie från ett tidigare system.">
            <SInput name="inv-next-quote" def={String(nextQuote)} inputMode="numeric" />
          </SRow>
          <SRow label="Betalningsvillkor (dagar)" htmlFor="inv-terms">
            <SInput name="inv-terms" def="30" inputMode="numeric" />
          </SRow>
          <SRow label="Startnummer för leverantörsfakturor" htmlFor="inv-sinv-start" help="Ankomstnumret som din första leverantörsfaktura får. Sätt det en gång för att fortsätta serien från ett tidigare system, till exempel Fortnox. Därefter räknas numret upp automatiskt.">
            <SInput name="inv-sinv-start" def="1" inputMode="numeric" />
          </SRow>
          <SRow label="Standardtext på fakturor" htmlFor="inv-text" help="Föreslås automatiskt vid ny faktura." align="baseline">
            <STextarea name="inv-text" placeholder="T.ex. betalningsvillkor, leveransinfo..." />
          </SRow>
          <SRow label="Standard för Vår referens" htmlFor="inv-ref" help="Förifylls automatiskt på nya fakturor. Kan ändras per faktura.">
            <SInput name="inv-ref" placeholder="T.ex. ditt namn" />
          </SRow>
        </SGroup>
        <SGroup label="Fakturatyper" help="Välj vilka typer av dokument som visas i menyn Ny faktura och i fakturalistan. Avstängda typer försvinner från gränssnittet men befintliga dokument finns kvar under Alla och fungerar som vanligt.">
          <div className="pa-sw2">
            <SmallSwitch name="inv-type-quote" label="Offert" help="Visar Offerter som egen sida i menyn under Försäljning. Befintliga offerter finns kvar och sidan nås via länk även när den är avstängd." />
            <SmallSwitch name="inv-type-proforma" label="Proformafaktura" help="Visar Skapa proforma i menyn Ny faktura och vyn Proforma i fakturalistan." />
            <SmallSwitch name="inv-type-recurring" label="Återkommande" help="Visar Återkommande faktura i menyn Ny faktura. Befintliga scheman fortsätter att skapa fakturor." />
            <SmallSwitch name="inv-type-self" label="Självfaktura" help="Visar Skapa självfaktura i menyn Ny faktura." />
          </div>
        </SGroup>
        <SGroup>
          <SRow label="Kundorder" help="Visar Kundorder under Försäljning. Där registrerar du ordrar, delleveranser och fakturerar det levererade eller hela ordern. En bekräftad order kan skickas till kunden som orderbekräftelse. Ordrar som skapats via API eller MCP finns kvar även när kundorder är avstängt.">
            <OwnSwitch name="inv-orders" def={false} label="Aktivera kundorder" start open={{ href: '/sales-orders', label: 'Öppna kundorder' }} />
          </SRow>
        </SGroup>
        <SGroup label="Självfakturor (inköp)" help={'Fakturor ni utfärdar i en leverantörs namn enligt ett självfaktureringsavtal. De numreras i en egen serie och dokumentet görs av bokföring.ai.'}>
          <SRow label="Prefix" htmlFor="sf-prefix" help="Står före numret, till exempel SF- ger SF-001. Bokstäver, siffror och bindestreck, högst 12 tecken, inte en siffra sist.">
            <SInput name="sf-prefix" def="SF-" />
          </SRow>
          <SRow label="Nästa nummer" htmlFor="sf-next" help="Numret nästa självfaktura får. Ett nummer som redan använts ges aldrig igen.">
            <SInput name="sf-next" def="1" inputMode="numeric" />
          </SRow>
          <SRow label="Godkännandeklausul" htmlFor="sf-clause" align="baseline" help="Texten om hur säljaren godkänner fakturan, som står på varje självfaktura. Tomt ger standardtexten.">
            <STextarea name="sf-clause" placeholder="Standardtext: fakturan är upprättad av köparen enligt avtalet och godkänd om ingen invändning lämnats inom den tid avtalet anger." />
          </SRow>
        </SGroup>
      </SForm>
      <SGroup label="Betalningslänk">
        <SRow label="Betalningslänk på fakturor" help="Visar betalningslänksfältet i fakturaredigeraren. Med Stripe anslutet skapas en betalningslänk automatiskt när fakturan skickas." borderless>
          <OwnSwitch name="inv-paylink" def={false} label="Betalningslänk på fakturor" />
        </SRow>
      </SGroup>
      <PrintSettings />
    </>
  )
}

/** A switch that saves on its own even inside the save bar's form (the app's invoice types). */
function OwnSwitch({ name, def, label, start, open }: { name: string; def: boolean; label: string; start?: boolean; open?: { href: string; label: string } }) {
  const { books: b, act } = useStore()
  const on = (b.settings[name] ?? def) === true
  return (
    <>
      <Switch on={on} label={label} onChange={(v) => act.setSetting(name, v)} />
      {start && (
        <span className="pa-switch-state" aria-hidden onClick={() => act.setSetting(name, !on)}>
          {label}
        </span>
      )}
      {/* On, the page it turns on is one click away (the app's NavGateToggle). */}
      {open && on && (
        <Link href={open.href} className="pa-setopen">
          <Icon name="arrowTopRightOnSquare" />
          {open.label}
        </Link>
      )}
    </>
  )
}

function SmallSwitch({ name, label, help, def = true }: { name: string; label: string; help: ReactNode; def?: boolean }) {
  const { books: b, act } = useStore()
  const on = (b.settings[name] ?? def) === true
  return (
    <span className="pa-sw2-item">
      <Switch small on={on} label={label} onChange={(v) => act.setSetting(name, v)} />
      <span className="pa-sw2-label" onClick={() => act.setSetting(name, !on)}>
        {label}
      </span>
      <Help>{help}</Help>
    </span>
  )
}

// ---------------------------------------------------------------- Bankkonton för kundfakturor

function InvoiceAccounts() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [accounts, setAccounts] = useAccounts()
  const [editing, setEditing] = useKeptHere<string | null>('konto-redigeras', null)
  const [draft, setDraft] = useState<Account | null>(null)
  const [adding, setAdding] = useState<Account | null>(null)
  const [newCurrency, setNewCurrency] = useState('')
  const defaults = parse<Record<string, string>>(b.settings['inv-default'], { SEK: '1930' })
  const currencies = Object.keys(defaults)
  const usable = accounts.filter((a) => paymentParts(a))
  const start = (a: Account) => {
    setEditing(a.id)
    setDraft({ ...a })
  }
  const field = (acc: Account, set: (a: Account) => void, [key, label, ph]: (typeof FIELDS)[number]) => (
    <SRow key={key} label={label} htmlFor={`acc-${acc.id}-${key}`}>
      <input id={`acc-${acc.id}-${key}`} className="pa-input" value={String(acc[key] ?? '')} placeholder={ph} onChange={(e) => set({ ...acc, [key]: e.target.value })} />
    </SRow>
  )
  return (
    <SGroup label="Bankkonton för kundfakturor" help="Varje bankkonto kan ha egna betaluppgifter (bankgiro, plusgiro, kontonummer, IBAN, Swish). Per valuta väljer du vilket konto en faktura visar som standard; i fakturan kan du välja ett annat. En faktura i utländsk valuta behöver ett konto med IBAN, eller för USD, GBP och AUD bankkod, kontonummer och BIC/SWIFT. Kontot kan vara i SEK: välj det som standard för valutan.">
      {accounts.map((a) => {
        const isDefault = Object.entries(defaults).filter(([, id]) => id === a.id).map(([c]) => c)
        const open = editing === a.id && draft
        return (
          <div key={a.id}>
            <SRow label={`${a.name} (${a.ledger})`}>
              <SNote fill>
                <span style={{ color: 'var(--pa-fg)' }}>{paymentParts(a) || 'Inga betaluppgifter'}</span>
                {isDefault.length > 0 && <> · Standard för {isDefault.join(', ')}</>}
                {a.hidden && <> · Döljs på fakturor</>}
              </SNote>
              <button type="button" className="pa-textlink pa-xs" onClick={() => (open ? setEditing(null) : start(a))}>
                Redigera
              </button>
            </SRow>
            <SReveal open={!!open}>
              {draft && editing === a.id && (
                <>
                  <SRow label="Namn" htmlFor={`acc-${a.id}-name`}>
                    <input id={`acc-${a.id}-name`} className="pa-input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                    <SNote>
                      {draft.currency} · {draft.ledger}
                    </SNote>
                  </SRow>
                  {FIELDS.map((f) => field(draft, setDraft, f))}
                  <div className="pa-sactions">
                    <button type="button" className="pa-textlink pa-xs pa-mr-auto" onClick={() => setDraft({ ...draft, hidden: !draft.hidden })}>
                      {draft.hidden ? 'Visa på fakturor' : 'Dölj på fakturor'}
                    </button>
                    <Btn kind="ghost" onClick={() => setEditing(null)}>Avbryt</Btn>
                    <Btn
                      kind="primary"
                      onClick={() => {
                        setAccounts(accounts.map((x) => (x.id === a.id ? draft : x)))
                        setEditing(null)
                        toast('Sparat', `Betaluppgifterna för ${draft.name} är sparade.`)
                      }}
                    >
                      Spara konto
                    </Btn>
                  </div>
                </>
              )}
            </SReveal>
          </div>
        )
      })}
      {adding ? (
        <div className="pa-saccount">
          <SRow label="Namn" htmlFor="acc-new-name">
            <input id="acc-new-name" className="pa-input" value={adding.name} placeholder="T.ex. Företagskonto SEB" onChange={(e) => setAdding({ ...adding, name: e.target.value })} autoFocus />
          </SRow>
          <SRow label="Valuta" htmlFor="acc-new-currency">
            <select id="acc-new-currency" className="pa-select" value={adding.currency} onChange={(e) => setAdding({ ...adding, currency: e.target.value })}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </SRow>
          <SRow label="Bokföringskonto" htmlFor="acc-new-ledger">
            <input id="acc-new-ledger" className="pa-input" inputMode="numeric" value={adding.ledger} placeholder="Väljs automatiskt" onChange={(e) => setAdding({ ...adding, ledger: e.target.value.replace(/\D/g, '').slice(0, 4) })} />
            <SNote>Lämna tomt för nästa lediga konto, eller ange ett eget i 1920-1999, till exempel 1920 för plusgiro.</SNote>
          </SRow>
          {FIELDS.map((f) => field(adding, setAdding, f))}
          <div className="pa-sactions">
            <Btn kind="ghost" onClick={() => setAdding(null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!adding.name.trim() || (!!adding.ledger && !(Number(adding.ledger) >= 1920 && Number(adding.ledger) <= 1999))}
              onClick={() => {
                const used = new Set(accounts.map((x) => x.ledger))
                let ledger = adding.ledger
                if (!ledger) for (let n = 1931; n <= 1999 && !ledger; n++) if (!used.has(String(n))) ledger = String(n)
                setAccounts([...accounts, { ...adding, name: adding.name.trim(), ledger, id: ledger }])
                setAdding(null)
                toast('Sparat', `${adding.name.trim()} är tillagt.`)
              }}
            >
              Lägg till konto
            </Btn>
          </div>
        </div>
      ) : (
        <div className="pa-sactions is-start">
          <Btn icon="plus" onClick={() => setAdding({ id: '', name: '', ledger: '', currency: 'SEK', bank: '', clearing: '', number: '', bankgiro: '', plusgiro: '', swish: '', iban: '', bic: '' })}>
            Lägg till bankkonto
          </Btn>
        </div>
      )}
      <p className="pa-ssub">Standardkonto per valuta</p>
      {currencies.map((c) => (
        <SRow key={c} label={`Standard ${c}`} htmlFor={`def-${c}`}>
          <select
            id={`def-${c}`}
            className="pa-select"
            value={defaults[c] ?? ''}
            onChange={(e) => {
              const next = { ...defaults, [c]: e.target.value }
              act.setSetting('inv-default', JSON.stringify(next))
              const acc = accounts.find((x) => x.id === e.target.value)
              toast('Sparat', acc ? `Fakturor i ${c} visar nu ${acc.name}.` : undefined)
            }}
          >
            <option value="">Inget</option>
            {usable.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.ledger})
              </option>
            ))}
          </select>
        </SRow>
      ))}
      <SRow label="Lägg till valuta" htmlFor="def-new" borderless>
        <select id="def-new" className="pa-select" value={newCurrency} onChange={(e) => setNewCurrency(e.target.value)}>
          <option value="" disabled>
            Välj valuta
          </option>
          {CURRENCIES.filter((c) => !currencies.includes(c)).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <Btn
          disabled={!newCurrency}
          onClick={() => {
            act.setSetting('inv-default', JSON.stringify({ ...defaults, [newCurrency]: '' }))
            setNewCurrency('')
          }}
        >
          Lägg till
        </Btn>
      </SRow>
    </SGroup>
  )
}

// ---------------------------------------------------------------- Utskrift & PDF

const LAYOUTS: [string, string, string][] = [
  ['standard', 'Standard', 'Logotypen till vänster och rubriken till höger.'],
  ['letter', 'Brev', 'Kunden uppe till höger som i ett brev, tabell med linjer.'],
  ['centered', 'Centrerad', 'Logotypen i mitten, randig tabell utan linjer.'],
]
const QR: [string, string, string][] = [
  ['auto', 'Automatiskt', 'Swish till privatpersoner, annars bankapp. Annars, och alltid till kunder utomlands, betallänken om fakturan har en.'],
  ['bank', 'Bankapp', 'Belopp, bankgiro eller plusgiro, referens och förfallodag fylls i. Kräver bankgiro eller plusgiro och fakturor i kronor. Med bara ett bankkonto blir det ingen QR-kod, kontonumret står på fakturan.'],
  ['swish', 'Swish', 'Belopp och fakturanummer fylls i. Kräver att Swish visas och fakturor i kronor.'],
  ['link', 'Betallänk', 'Öppnar fakturans betallänk. Bara fakturor med en länk får koden.'],
  ['none', 'Ingen QR-kod', 'Betalningsrutan visar bara betalningsuppgifterna.'],
]
const PRINT_SWITCHES: [string, string, boolean, string][] = [
  ['pdf-round', 'Öresavrundning', true, 'Avrunda fakturatotal till hel krona'],
  ['pdf-ocr', 'Visa OCR-referens', true, 'Visa OCR-nummer på fakturautskrift'],
  ['pdf-ocr-len', 'OCR med längdsiffra', false, 'För bankgiron där banken kontrollerar OCR-numrets längd. OCR-numret får en längdsiffra före kontrollsiffran.'],
  ['pdf-bg', 'Visa bankgiro', true, 'Visa bankgironummer på fakturautskrift'],
  ['pdf-pg', 'Visa plusgiro', true, 'Visa plusgironummer på fakturautskrift'],
  ['pdf-swish', 'Visa Swish', false, 'Visa Swish-numret på fakturan. QR-koden kan bara bli en Swish-kod när numret visas.'],
  ['pdf-logo', 'Visa logga', true, 'Visa uppladdad logga i fakturahuvudet och på lönebeskeden'],
  ['pdf-artno', 'Visa artikelnummer', false, 'Visa artikelnumret i en egen kolumn på fakturan och skicka det med e-fakturan. Rader utan artikel lämnas tomma.'],
]

function Radios({ name, def, options, label }: { name: string; def: string; options: [string, string, string][]; label: string }) {
  const [v, set] = useSetting(name, def)
  return (
    <div className="pa-sradios" role="radiogroup" aria-label={label}>
      {options.map(([value, title, text]) => (
        <button key={value} type="button" role="radio" aria-checked={v === value} className="pa-sradio" onClick={() => set(value)}>
          <span className="pa-sradio-dot" />
          <span>
            <span className="pa-sradio-title">{title}</span>
            <span className="pa-sradio-text">{text}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

function ColorRow({ name, def, label, help }: { name: string; def: string; label: string; help: string }) {
  const [v, set] = useSetting(name, def)
  const value = String(v)
  const valid = /^#[0-9a-fA-F]{6}$/.test(value)
  const light = valid && (() => {
    const n = parseInt(value.slice(1), 16)
    const l = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255
    return l > 0.7
  })()
  return (
    <SRow label={label} htmlFor={`${name}-hex`} help={help}>
      <input type="color" className="pa-swatch" value={valid ? value : def} aria-label={`${label}, färgväljare`} onChange={(e) => set(e.target.value)} />
      <span className="pa-short">
        <input id={`${name}-hex`} className="pa-input pa-mono" value={value} onChange={(e) => set(e.target.value)} />
      </span>
      {value.toLowerCase() !== def && (
        <button type="button" className="pa-textlink pa-xs" onClick={() => set(def)}>
          Återställ
        </button>
      )}
      {!valid && <SNote>Ange färgen som en hexkod, till exempel #1a1a1a.</SNote>}
      {light && <SNote>Färgen är ljus mot den vita fakturan och kan bli svår att läsa.</SNote>}
    </SRow>
  )
}

function BlurText({ name, label, help, placeholder }: { name: string; label: string; help?: string; placeholder: string }) {
  const { books: b, act } = useStore()
  const saved = String(b.settings[name] ?? '')
  const [v, setV] = useState(saved)
  return (
    <SRow label={label} htmlFor={name} help={help} align="baseline">
      <textarea id={name} className="pa-textarea" value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={() => v !== saved && act.setSetting(name, v)} />
    </SRow>
  )
}

function PrintSettings() {
  const toast = useToast()
  const font = useRef<HTMLInputElement>(null)
  return (
    <SGroup label="Utskrift & PDF">
      <SRow label="Layout" help="Hur fakturans sidhuvud och radtabell är ordnade. Alla varianter har samma uppgifter och samma betalningsruta. Förhandsgranska för att se skillnaden." align="baseline">
        <Radios name="pdf-layout" def="standard" options={LAYOUTS} label="Layout" />
      </SRow>
      <SRow
        label="Typsnitt på fakturan"
        htmlFor="pdf-font"
        help={
          <>
            <p>Välj ett medföljande typsnitt eller ladda upp företagets eget.</p>
            <p>TTF eller WOFF, max 5 MB. Om filen inte kan läsas används Helvetica automatiskt.</p>
          </>
        }
      >
        <FontSelect />
        <button type="button" className="pa-textlink pa-xs" onClick={() => font.current?.click()}>
          Ladda upp eget typsnitt
        </button>
        <input
          ref={font}
          type="file"
          accept=".ttf,.woff,.woff2,font/ttf,font/woff,font/woff2"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            if (f.size > 5 * 1024 * 1024) return toast('Filen är större än 5 MB')
            toast('Typsnittet är uppladdat', `${f.name} används på nästa faktura. Demon visar förhandsvisningen med Helvetica.`)
          }}
        />
      </SRow>
      <ColorRow name="pdf-color" def="#1a1a1a" label="Huvudfärg" help="Fakturans rubrik. Samma färg används för rubriker och betalknappen i fakturamejlet och i påminnelser." />
      <ColorRow name="pdf-accent" def="#666666" label="Accentfärg" help="Etiketter, fakturanumret och sidfoten på fakturan." />
      <SRow label="Text under rubriken" htmlFor="pdf-tagline" help="En rad under fakturans rubrik. Text som inte får plats på raden kortas.">
        <SInput name="pdf-tagline" placeholder="Till exempel en slogan" />
      </SRow>
      <SRow label="Text i sidfoten" htmlFor="pdf-footer" help="En rad i sidfoten på varje sida, ovanför företagsuppgifterna. Text som inte får plats på raden kortas.">
        <SInput name="pdf-footer" placeholder="Till exempel webbadress eller certifiering" />
      </SRow>
      <div className="pa-sw2">
        {PRINT_SWITCHES.map(([name, label, def, help]) => (
          <SmallSwitch key={name} name={name} label={label} help={help} def={def} />
        ))}
      </div>
      <SRow label="QR-kod på fakturan" help="Varje faktura får högst en QR-kod. Den står i betalningsrutan och gäller beloppet som återstår att betala." align="baseline">
        <Radios name="pdf-qr" def="auto" options={QR} label="QR-kod på fakturan" />
      </SRow>
      <BlurText name="pdf-late" label="Dröjsmålsränta" placeholder="T.ex. Vid betalning efter förfallodagen debiteras ränta enligt räntelagen." />
      <BlurText name="pdf-late-en" label="Dröjsmålsränta på engelska" help="Skrivs ut på fakturor till kunder med engelska som språk. Lämnas fältet tomt skrivs den svenska texten ut." placeholder="Tomt: den svenska texten skrivs ut" />
      <BlurText name="pdf-terms" label="Betalningsvillkor (fotnot)" placeholder="T.ex. Betalning sker till angivet bankgiro." />
      <BlurText name="pdf-terms-en" label="Betalningsvillkor på engelska (fotnot)" help="Skrivs ut på fakturor till kunder med engelska som språk. Lämnas fältet tomt skrivs den svenska texten ut." placeholder="Tomt: den svenska texten skrivs ut" />
    </SGroup>
  )
}

function FontSelect() {
  const [v, set] = useSetting('pdf-font', 'Helvetica')
  return (
    <select id="pdf-font" className="pa-select" value={String(v)} onChange={(e) => set(e.target.value)}>
      {FONTS.map(([f]) => (
        <option key={f}>{f}</option>
      ))}
    </select>
  )
}

// ---------------------------------------------------------------- the preview

function InvoicePreview({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { books: b } = useStore()
  if (!open) return null
  const s = b.settings
  const terms = defaultTerms(b)
  const next = nextInvoiceNo(b)
  // A sample invoice with what is chosen here: the next number, today and the terms, as the app's preview.
  const doc: SheetDoc = {
    kind: 'Faktura',
    no: invNo({ no: next.no, pre: next.pre || undefined }),
    date: TODAY,
    due: addDays(TODAY, terms),
    ourRef: String(s['inv-ref'] ?? '').trim() || undefined,
    to: { name: 'Exempelkund AB', lines: ['Kundvägen 2', '111 22 Stockholm'] },
    lines: [{ text: 'Exempelrad', qty: 1, unit: 'st', price: 1000, vat: 25, art: '101' }],
    net: 1000,
    vat: 250,
    total: 1250,
    note: String(s['inv-text'] ?? '').trim() || undefined,
  }
  return (
    <Dialog open onClose={onClose} title="Förhandsvisning" doc>
      <div className="pa-doc-page" style={{ margin: '0 auto' }}>
        <InvoiceSheet b={b} doc={doc} />
      </div>
    </Dialog>
  )
}


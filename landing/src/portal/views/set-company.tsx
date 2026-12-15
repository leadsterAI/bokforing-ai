// Inställningar › Företagsuppgifter, Anpassa, Användare, Utskick and Påminnelser och inkasso, laid out
// as the app's sections (components/settings/sections/*SettingsContent.tsx) with the app's own words.
// What the app does through a service the demo has not got (Bolagsverket, Stripe, mail) is done in
// the browser and said honestly; nothing here leads nowhere.
import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'wouter'
import { Icon } from '../icons'
import { BOARD, COMPANY, OPEN_YEAR, TODAY } from '../model'
import { movement, useStore } from '../store'
import { Badge, Btn, Dialog, Field, Switch, copyText, useQuery, useToast } from '../ui'
import { cx, dateText } from '../format'
import { BRAND, LEAD_URL } from '../../brand'
import { NAME as BRAND_NAME } from '../../brand-core'
import { SDanger, SForm, SGroup, SInput, SNote, SRow, useSetting } from './setkit'
import { MAIL_TEXTS } from './invkit'

// ---------------------------------------------------------------- Kontakta support

/**
 * The app's support dialog (Kontakta support). The message goes where the site's forms go: posted to
 * the form address when the build has one, else into the visitor's mail program, addressed to us.
 */
export function SupportDialog({ open, onClose, subject }: { open: boolean; onClose: () => void; subject: string }) {
  const { books: b } = useStore()
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'mailed' | 'failed'>('idle')
  useEffect(() => {
    if (open) setState('idle')
  }, [open])
  const send = async () => {
    const message = `${subject}\n\n${text.trim()}\n\n${b.user.name} <${b.user.email}>, ${b.name}`
    if (!LEAD_URL) {
      window.location.href = `mailto:${BRAND.emailHref}?subject=${encodeURIComponent(`Support: ${subject}`)}&body=${encodeURIComponent(message)}`
      setState('mailed')
      return
    }
    setState('sending')
    try {
      const res = await fetch(LEAD_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: b.user.email, message, source: 'app-support', page: location.pathname, _subject: `Support: ${subject}` }),
      })
      setState(res.ok ? 'sent' : 'failed')
    } catch {
      setState('failed')
    }
  }
  const done = state === 'sent' || state === 'mailed'
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Kontakta support"
      foot={
        done ? (
          <Btn onClick={onClose}>Stäng</Btn>
        ) : (
          <>
            <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
            <Btn kind="primary" disabled={!text.trim() || state === 'sending'} onClick={send}>
              {state === 'sending' ? 'Skickar...' : 'Skicka'}
            </Btn>
          </>
        )
      }
    >
      {state === 'sent' ? (
        <div className="pa-stack-sm" role="status">
          <p>Tack! Ditt meddelande skickades som mejl till supporten.</p>
          <p className="pa-muted">Svaret kommer till {b.user.email}.</p>
        </div>
      ) : state === 'mailed' ? (
        <div className="pa-stack-sm" role="status">
          <p>Mejlet till {BRAND.email} har öppnats i ditt mejlprogram. Skicka det, så når det oss.</p>
          <p className="pa-muted">Svaret kommer till din e-postadress.</p>
        </div>
      ) : (
        <div className="pa-form">
          <p className="pa-muted">Beskriv ditt ärende så återkommer vi så snart vi kan.</p>
          <p className="pa-xs pa-muted">Ämne: {subject}</p>
          <textarea className="pa-textarea" rows={6} value={text} maxLength={5000} onChange={(e) => setText(e.target.value)} placeholder="Beskriv vad du behöver hjälp med..." autoFocus />
          <p className="pa-xs pa-muted" style={{ textAlign: 'right' }}>{text.length}/5000 tecken</p>
          {state === 'failed' && <p className="pa-err">Kunde inte skicka. Försök igen.</p>}
        </div>
      )}
    </Dialog>
  )
}

/** "Kontakta support om du vill använda det.": the app's inline door to the support dialog. */
export function SupportLink({ subject, children = 'Kontakta support om du vill använda det.' }: { subject: string; children?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="pa-textlink" onClick={() => setOpen(true)}>
        {children}
      </button>
      <SupportDialog open={open} onClose={() => setOpen(false)} subject={subject} />
    </>
  )
}

// ---------------------------------------------------------------- Företagsuppgifter

const kvot = (capital: string | boolean, shares: string | boolean) => {
  const c = Number(String(capital).replace(/\s/g, ''))
  const s = Number(String(shares).replace(/\s/g, ''))
  if (!(c > 0) || !(s > 0)) return null
  const v = c / s
  return `${Number.isInteger(v) ? v : v.toFixed(2).replace('.', ',')} kr`
}

/** Kvotvärde per aktie from Aktiekapital and Antal aktier as they are typed (the form's draft). */
function Kvot() {
  const { books: b } = useStore()
  const [capital] = useSetting('co-capital', b.demo ? String(COMPANY.capital) : '25000')
  const [shares] = useSetting('co-shares', b.demo ? String(COMPANY.shares) : '')
  const q = kvot(capital, shares)
  return q ? <SNote>Kvotvärde per aktie: {q}</SNote> : null
}

export function CompanySection() {
  const { books: b } = useStore()
  const [redo, setRedo] = useState(false)
  const [del, setDel] = useState<null | 'row' | 'wrong'>(null)
  const [reset, setReset] = useState(false)
  const ab = b.form === 'AB'
  const org = b.demo ? COMPANY.org : ''
  return (
    <>
      <SForm id="company">
        <SGroup>
          <SRow label="Företagsnamn" htmlFor="co-name" help="Visas på fakturor, e-post och deklarationsfiler. För enskild firma är det vanligtvis ditt eget namn (Förnamn Efternamn).">
            <SInput name="co-name" def={b.name} />
          </SRow>
          {org ? (
            <SRow
              label="Organisationsnummer"
              htmlFor="co-org"
              help={
                b.demo
                  ? 'Kan inte ändras när ett giltigt nummer är sparat'
                  : (close) => (
                      <>
                        <p>Kan inte ändras när ett giltigt nummer är sparat</p>
                        <p>
                          Fel företag?{' '}
                          <button type="button" className="pa-textlink" onClick={() => { close(); setDel('wrong') }}>
                            Radera det här företaget och lägg till rätt
                          </button>
                        </p>
                      </>
                    )
              }
            >
              <input id="co-org" className="pa-input" value={org} disabled />
            </SRow>
          ) : (
            <SRow label="Organisationsnummer" htmlFor="co-org">
              <SInput name="co-org" placeholder="NNNNNN-NNNN" />
              <SNote>Fyll i företagets organisationsnummer. När ett giltigt nummer är sparat går det inte att ändra.</SNote>
            </SRow>
          )}
          <SRow label="Adress" htmlFor="co-address">
            <SInput name="co-address" def={b.demo ? 'Exempelgatan 1' : ''} />
          </SRow>
          <SRow label="Postnummer" htmlFor="co-postal">
            <span className="pa-short">
              <SInput name="co-postal" def={b.demo ? '411 01' : ''} inputMode="numeric" />
            </span>
          </SRow>
          <SRow label="Ort" htmlFor="co-city">
            <SInput name="co-city" def={b.demo ? COMPANY.city : ''} />
          </SRow>
          <SRow label="Säte" htmlFor="co-seat" help="Kommunen där företaget har sitt registrerade säte. Skrivs ut som säte i årsredovisningen och på fakturor. Kan skilja sig från orten i postadressen.">
            <SInput name="co-seat" def={b.demo ? COMPANY.city : ''} />
          </SRow>
          <SRow label="Telefon" htmlFor="co-phone">
            <SInput name="co-phone" def={b.demo ? COMPANY.phone : ''} type="tel" />
          </SRow>
          <SRow label="E-post" htmlFor="co-email">
            <SInput name="co-email" def={b.demo ? COMPANY.email : b.user.email} type="email" />
          </SRow>
          <SRow label="Webbplats" htmlFor="co-web">
            <SInput name="co-web" def={b.demo ? `https://${COMPANY.web}` : ''} placeholder="https://" type="url" />
          </SRow>
        </SGroup>
        {ab && (
          <SGroup label="Aktiekapital">
            <SRow label="Aktiekapital (kr)" htmlFor="co-capital" help="Registrerat aktiekapital enligt Bolagsverket. Används i årsredovisningens not om aktiekapital.">
              <SInput name="co-capital" def={b.demo ? String(COMPANY.capital) : '25000'} inputMode="numeric" />
            </SRow>
            <SRow label="Antal aktier" htmlFor="co-shares" help="Totalt antal aktier enligt Bolagsverket.">
              <SInput name="co-shares" def={b.demo ? String(COMPANY.shares) : ''} inputMode="numeric" />
              <Kvot />
            </SRow>
          </SGroup>
        )}
      </SForm>
      <SGroup>
        <SRow label="Logotyp" help="Visas i sidhuvudet på dina fakturor. Max 10 MB, PNG/JPG/WebP.">
          <LogoDrop />
        </SRow>
      </SGroup>
      <CompanyProfile />
      <SDanger label="Riskzon" help="Inget händer direkt: du bekräftar i nästa steg genom att skriva företagets namn.">
        <SRow label="Gör om migrering">
          <SNote fill>Arkivera nuvarande data och börja i en tom företagskopia.</SNote>
          <button type="button" className="pa-dangerlink" onClick={() => setRedo(true)}>Starta om</button>
        </SRow>
        {b.demo ? (
          <SRow label="Återställ demoföretaget" borderless>
            <SNote fill>Allt du har gjort i demoföretaget tas bort</SNote>
            <button type="button" className="pa-dangerlink" onClick={() => setReset(true)}>Återställ</button>
          </SRow>
        ) : (
          <SRow
            label="Företaget tas bort för alla användare"
            borderless
            help={
              <>
                <p className="pa-help-bad">Bokföringen behålls i 7 år</p>
                <p>Enligt bokföringslagen (BFL 7 kap. 2§) sparas räkenskapsinformation i 7 år. När du raderar företaget döljs det i {BRAND_NAME}, men verifikationer, dokument och bokföring behålls säkert tills lagkravet löpt ut.</p>
              </>
            }
          >
            <SNote fill>Bokföringen behålls i 7 år</SNote>
            <button type="button" className="pa-dangerlink" onClick={() => setDel('row')}>Radera</button>
          </SRow>
        )}
      </SDanger>
      <RedoMoveDialog open={redo} onClose={() => setRedo(false)} />
      <DeleteCompanyDialog door={del} onClose={() => setDel(null)} />
      <ResetDialog open={reset} onClose={() => setReset(false)} />
    </>
  )
}

/** The app's LogoUpload: a drop button, or the logo itself as the drop zone with Ta bort beside it.
 *  The picture is kept small in the browser (the demo has no file storage). */
function LogoDrop() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const logo = typeof b.settings['logo-img'] === 'string' ? String(b.settings['logo-img']) : ''
  const take = async (f: File | undefined) => {
    if (!f) return
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast('Välj en PNG-, JPG- eller WebP-bild')
    if (f.size > 10 * 1024 * 1024) return toast('Bilden är större än 10 MB')
    setBusy(true)
    try {
      const img = await createImageBitmap(f)
      const scale = Math.min(1, 480 / img.width, 160 / img.height)
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.width * scale))
      c.height = Math.max(1, Math.round(img.height * scale))
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
      act.setSetting('logo-img', c.toDataURL('image/png'))
      act.setSetting('logo', f.name)
    } catch {
      toast('Bilden kunde inte läsas')
    } finally {
      setBusy(false)
    }
  }
  const zone = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault()
      setOver(true)
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      setOver(false)
      void take(e.dataTransfer.files?.[0])
    },
  }
  return (
    <>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { void take(e.target.files?.[0]); e.target.value = '' }} />
      {logo ? (
        <>
          <button type="button" className={cx('pa-logozone', over && 'is-over')} aria-label="Byt logotyp" title="Byt logotyp" onClick={() => input.current?.click()} {...zone}>
            <img src={logo} alt="" />
          </button>
          <span className="pa-srow-end">
            <Btn icon="trash" onClick={() => { act.setSetting('logo-img', ''); act.setSetting('logo', '') }}>Ta bort</Btn>
          </span>
        </>
      ) : (
        <button type="button" className={cx('pa-logodrop', over && 'is-over')} onClick={() => input.current?.click()} {...zone}>
          <Icon name="arrowUpTray" />
          {busy ? 'Laddar upp...' : 'Välj fil eller dra hit'}
        </button>
      )}
    </>
  )
}

/** Bolagsuppgifter: the company's register snapshot, as the app's CompanyProfileSection. The demo
 *  company's snapshot is its own made-up register entry; another company has none to fetch here. */
function CompanyProfile() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [nr, setNr] = useState(b.demo ? COMPANY.org : '')
  const fetched = String(b.settings['co-fetched'] ?? (b.demo ? '2026-12-01' : ''))
  const last = OPEN_YEAR - 1
  const m = movement(b, `${last}-01-01`, `${last}-12-31`)
  const sum = (lo: number, hi: number) => Object.entries(m).reduce((s, [a, v]) => (Number(a) >= lo && Number(a) <= hi ? s + v : s), 0)
  const revenue = -sum(3000, 3799)
  const operating = -sum(3000, 7999)
  const tkr = (n: number) => `${Math.round(n / 1000).toLocaleString('sv-SE').replace(/ /g, ' ')} tkr`
  const board = BOARD.filter((x) => x.role !== 'Suppleant')
  const deputies = BOARD.filter((x) => x.role === 'Suppleant')
  const row = (label: string, value: React.ReactNode) => (
    <SRow label={label} align="baseline">
      <div className="pa-sprofile">{value}</div>
    </SRow>
  )
  return (
    <SGroup label="Bolagsuppgifter">
      {b.demo ? (
        <>
          {row('Företag', <><span>{COMPANY.name}</span><span className="pa-muted">{COMPANY.org} · Aktiebolag</span></>)}
          {row('Adress', COMPANY.address)}
          {row('Registrerat för', <span className="pa-badges"><Badge tone="outline">F-skatt</Badge><Badge tone="outline">Moms</Badge><Badge tone="outline">Arbetsgivare</Badge></span>)}
          {row('SNI-koder', COMPANY.sni)}
          {row('Bankuppgifter', <><span>Bankgiro: {COMPANY.bankgiro}</span><span className="pa-muted">Enligt Bolagsverket. Fakturor och betalfiler använder bankkontona under Inställningar → Fakturor.</span></>)}
          {row('Verksamhet', 'Bolaget bygger webbtjänster och appar åt små och medelstora företag, och sköter drift och support av dem.')}
          {row('Anställda', String(b.employees.length))}
          {row('Senaste bokslut', <><span>Nettoomsättning {tkr(revenue)}</span><span>Rörelseresultat {tkr(operating)}</span></>)}
          {row('Status', <><span>Aktivt</span><span className="pa-muted">Registrerat {COMPANY.founded}</span></>)}
          {row('Räkenskapsår', `Nuvarande: ${OPEN_YEAR}-01-01 till ${OPEN_YEAR}-12-31`)}
          {row('Firmateckning', 'Styrelsen. VD i den löpande förvaltningen.')}
          {row(
            'Företrädare',
            <>
              <span className="pa-muted">{board.length} styrelseledamöter · {deputies.length} suppleant</span>
              {BOARD.map((x) => (
                <span key={x.name}>
                  {x.name} <span className="pa-muted">{x.role} · {x.since}</span>
                </span>
              ))}
            </>,
          )}
        </>
      ) : (
        <SRow label="Bolagsuppgifter">
          <SNote>Inga bolagsuppgifter hämtade ännu.</SNote>
        </SRow>
      )}
      <SRow label={b.demo ? 'Uppdatera bolagsuppgifter' : 'Hämta bolagsuppgifter'} help="Uppgifterna hämtas från Bolagsverket. För enskild firma anges personnumret." borderless>
        <input className="pa-input" value={nr} placeholder="XXXXXX-XXXX" disabled={b.demo} aria-label="Organisationsnummer" onChange={(e) => setNr(e.target.value)} />
        <Btn
          disabled={busy || !nr.trim()}
          onClick={() => {
            setBusy(true)
            setTimeout(() => {
              setBusy(false)
              if (!b.demo) return toast('Inga uppgifter hämtades', 'Demon når inte Bolagsverket. I appen hämtas företaget här med sitt organisationsnummer.')
              act.setSetting('co-fetched', TODAY)
              toast('Bolagsuppgifterna är uppdaterade')
            }, 900)
          }}
        >
          {busy ? 'Hämtar…' : 'Hämta'}
        </Btn>
        {fetched && <SNote>Uppdaterad {dateText(fetched)}</SNote>}
      </SRow>
    </SGroup>
  )
}

/**
 * Gör om migrering, as the app's CompanyMigrationResetDialog: the company is archived and an empty
 * copy takes the new move. A demo company is blocked there, as the app blocks its test companies;
 * a company made at sign-up gets the app's form and lands on Import och flytt.
 */
function RedoMoveDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { books: b } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [why, setWhy] = useState('')
  const [noFilings, setNoFilings] = useState(false)
  const [archive, setArchive] = useState(false)
  const [name, setName] = useState('')
  const ready = why.trim().length >= 20 && noFilings && archive && name.trim() === b.name
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Gör om migreringen för ${b.name}`}
      foot={
        b.demo ? (
          <Btn onClick={onClose}>Stäng</Btn>
        ) : (
          <>
            <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
            <Btn
              kind="danger"
              disabled={!ready}
              onClick={() => {
                onClose()
                navigate('/import')
                toast('Företaget är arkiverat', 'Flytten görs om i en tom kopia, under Import och flytt.')
              }}
            >
              Arkivera och börja om
            </Btn>
          </>
        )
      }
    >
      <div className="pa-stack">
        <p>Det nuvarande företaget arkiveras och en tom företagskopia skapas för den nya migreringen. Åtgärden kan inte ångras med självservice.</p>
        {b.demo ? (
          <div className="pa-note is-warn">
            <Icon name="exclamationTriangle" />
            <span>
              <span className="pa-strong" style={{ display: 'block' }}>Självservice är blockerad</span>
              Testföretag använder sin separata automatiska rensning och kan inte återställas här. Demot börjar om med Återställ demoföretaget.
            </span>
          </div>
        ) : (
          <div className="pa-form">
            <Field label="Varför behöver migreringen göras om?" hint={`${why.length}/1 000 tecken, minst 20`}>
              <textarea className="pa-textarea" value={why} onChange={(e) => setWhy(e.target.value.slice(0, 1000))} placeholder="Beskriv felet i den tidigare migreringen..." />
            </Field>
            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <input type="checkbox" checked={noFilings} onChange={(e) => setNoFilings(e.target.checked)} style={{ marginTop: 3 }} />
              <span>Jag bekräftar att inga deklarationer, kontrolluppgifter, ROT/RUT-begäranden eller årsredovisningar har lämnats in med bokföringen som underlag.</span>
            </label>
            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <input type="checkbox" checked={archive} onChange={(e) => setArchive(e.target.checked)} style={{ marginTop: 3 }} />
              <span>Jag förstår att den gamla företagskopian sparas som ett låst arkiv för spårbarhet och lagstadgad bevaring, och att den inte raderas.</span>
            </label>
            <Field label={`Skriv ${b.name} för att bekräfta`}>
              <input className="pa-input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
            </Field>
          </div>
        )}
      </div>
    </Dialog>
  )
}

/** Radera företag, as the app's delete dialog: the typed name deletes. From the org number's door it
 *  goes on to adding the right company. */
function DeleteCompanyDialog({ door, onClose }: { door: null | 'row' | 'wrong'; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [name, setName] = useState('')
  useEffect(() => {
    if (door) setName('')
  }, [door])
  const company = b.name
  return (
    <Dialog
      open={door !== null}
      onClose={onClose}
      title={`Radera ${company}`}
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="danger"
            disabled={name.trim() !== company}
            onClick={() => {
              const wrong = door === 'wrong'
              act.deleteCompany(b.id)
              onClose()
              toast('Företaget raderades', company)
              navigate(wrong ? '/kom-igang' : '/')
            }}
          >
            Radera företag
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <p>Företaget döljs från {BRAND_NAME}. Bokföringen behålls säkert i 7 år enligt BFL. Skriv företagets namn exakt för att bekräfta.</p>
        {door === 'wrong' ? (
          <p>När företaget är raderat kommer du direkt till att lägga till rätt företag. Har du anslutit en bank här? Koppla från den först under Inställningar &gt; Kopplingar &gt; Bank: efter raderingen går det inte.</p>
        ) : (
          <p>Har du kopplat en bank till företaget? Koppla från den först under Inställningar &gt; Kopplingar &gt; Bank: efter raderingen går det inte.</p>
        )}
        <p>Har företaget ett abonnemang avslutas det samtidigt, och inga fler betalningar dras.</p>
        <p>I 18 månader efter raderingen kan ägare och administratörer ladda ner företagets fullständiga arkiv under Säkerhet i inställningarna.</p>
        <Field label={`Skriv ${company} för att bekräfta`}>
          <input className="pa-input" value={name} placeholder={company} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </Field>
      </div>
    </Dialog>
  )
}

export function ResetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Återställ demo?"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="danger"
            onClick={() => {
              act.reset()
              onClose()
              navigate('/')
              toast('Demot är återställt', 'Exempelbolaget AB är som när du kom.')
            }}
          >
            Återställ
          </Btn>
        </>
      }
    >
      <p>Allt du har gjort tas bort: godkända förslag, fakturor, uppladdade filer och företag du har lagt till. Demoföretaget blir som när du kom.</p>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Anpassa

type Pkg = { key: string; name: string; text: string; open?: (b: ReturnType<typeof useStore>['books']) => string[] }
const PACKAGES: Pkg[] = [
  { key: 'bank', name: 'Bank', text: 'Bankkopplingen som läser in kontohändelserna automatiskt.' },
  {
    key: 'invoicing',
    name: 'Kundfakturor',
    text: 'Fakturor, offerter, kundorder, återkommande fakturor, e-faktura och inkasso.',
    open: (b) => {
      const n = b.invoices.filter((i) => i.state !== 'paid' && i.state !== 'draft').length
      return n ? [`${n} obetalda kundfakturor`] : []
    },
  },
  {
    key: 'purchases',
    name: 'Leverantörsfakturor och betalningar',
    text: 'Leverantörsfakturor, attest och betalningar från banken.',
    open: (b) => {
      const n = b.sinvoices.filter((s) => !s.paid).length
      return n ? [`${n} obetalda leverantörsfakturor`] : []
    },
  },
  { key: 'receipts', name: 'Kvitton och underlag', text: 'Inkorgen för kvitton och underlag, och kvittojakten i mejlen.' },
  {
    key: 'expenses',
    name: 'Utlägg',
    text: 'Utlägg och körjournal, utbetalt direkt eller med lönen. Ett utlägg registrerar du från kvittot i Inkorgen: svara Privat, som utlägg på Vem betalade? Raden Utlägg i menyn visas när det första finns.',
    open: (b) => {
      const n = b.expenses.filter((e) => e.state === 'open').length
      return n ? [`${n} utlägg som inte är utbetalda`] : []
    },
  },
  {
    key: 'salary',
    name: 'Lön',
    text: 'Lönekörningar, lönebesked, arbetsgivardeklaration och betalfil.',
    open: (b) => (b.runs.some((r) => r.state !== 'paid') ? ['En lönekörning som inte är betald'] : []),
  },
  { key: 'assets', name: 'Inventarier', text: 'Anläggningsregistret med avskrivningar och avyttringar.' },
  { key: 'pos', name: 'Kassa och webbshop', text: 'Kassasystem och webbshoppar, försäljningen bokförd per dag.' },
]

const pkgOn = (s: Record<string, string | boolean>, key: string) => s[`pkg-${key}`] !== false && s[`pkg-${key}`] !== 'winding'

export function AnpassaSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [closing, setClosing] = useState<Pkg | null>(null)
  const [checking, setChecking] = useState(false)
  const open = closing?.open?.(b) ?? []
  useEffect(() => {
    if (!closing) return
    setChecking(true)
    const t = setTimeout(() => setChecking(false), 500)
    return () => clearTimeout(t)
  }, [closing])
  return (
    <>
      <SGroup>
        <SRow label="Utgångsläge" help="Profilen företaget startade med bestämmer vilka paket som är på från början. Det du väljer här gäller framför profilen.">
          <input className="pa-input" value="Standard (allt på)" disabled aria-label="Utgångsläge" />
        </SRow>
      </SGroup>
      <SGroup label="Alltid på">
        <SRow label={<TwoLine name="Bokföring" text="Verifikat, kontoplan, banktransaktioner, moms, bokslut och rapporter." />}>
          <Switch on label="Bokföring" disabled onChange={() => {}} />
        </SRow>
      </SGroup>
      <SGroup label="Paket" help="Ett paket som stängs av medan något är öppet avvecklas: det syns kvar tills det öppna är klart, men inget nytt kan startas där.">
        {PACKAGES.map((p) => {
          const v = b.settings[`pkg-${p.key}`]
          const winding = v === 'winding'
          return (
            <SRow
              key={p.key}
              label={
                <TwoLine
                  name={
                    <>
                      {p.name}
                      {winding && <Badge tone="warn">Avvecklas</Badge>}
                    </>
                  }
                  text={winding ? `Kvar att avsluta: ${(p.open?.(b) ?? []).join(', ').toLowerCase() || 'inget'}` : p.text}
                />
              }
            >
              <Switch
                on={pkgOn(b.settings, p.key) || winding}
                label={p.name}
                onChange={(on) => {
                  if (on) {
                    act.setSetting(`pkg-${p.key}`, true)
                    toast(`${p.name} är påslaget`)
                  } else setClosing(p)
                }}
              />
            </SRow>
          )
        })}
      </SGroup>
      <Dialog
        open={!!closing}
        onClose={() => setClosing(null)}
        title={closing ? `Stäng av ${closing.name}?` : ''}
        foot={
          closing && (
            <>
              <Btn kind="ghost" onClick={() => setClosing(null)}>Avbryt</Btn>
              <Btn
                kind="danger"
                disabled={checking}
                onClick={() => {
                  const winding = open.length > 0
                  act.setSetting(`pkg-${closing.key}`, winding ? 'winding' : false)
                  if (winding) toast(`${closing.name} avvecklas`, `Det som är öppet fungerar tills det är klart, sedan försvinner ${closing.name} ur menyn.`)
                  else toast(`${closing.name} är avstängt`)
                  setClosing(null)
                }}
              >
                Stäng av {closing.name}
              </Btn>
            </>
          )
        }
      >
        {closing &&
          (checking ? (
            <p className="pa-muted">Kontrollerar vad som är öppet i {closing.name} …</p>
          ) : open.length ? (
            <div className="pa-stack-sm">
              <p>Inget nytt kan startas i {closing.name}. Det här är fortfarande öppet och fortsätter fungera tills det är klart, sedan försvinner {closing.name} ur menyn:</p>
              <ul className="pa-bullets">
                {open.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <p>Inget raderas, och du kan slå på {closing.name} igen här.</p>
            </div>
          ) : (
            <p>{closing.name} försvinner ur menyn och ur agentens verktyg. Inget raderas, och du kan slå på det igen här.</p>
          ))}
      </Dialog>
    </>
  )
}

/** A row label with a muted line under it (the app's Anpassa and Datadelning rows). */
export function TwoLine({ name, text }: { name: React.ReactNode; text: React.ReactNode }) {
  return (
    <span className="pa-srow-two">
      <span>{name}</span>
      <small>{text}</small>
    </span>
  )
}

// ---------------------------------------------------------------- Användare

const ROLES = ['Läsbehörighet', 'Fakturering', 'Medlem', 'Admin']
const roleOf = (r: string) => (r === 'Medarbetare' ? 'Medlem' : r)

/** The top bar's Bjud in: opens the drawer through the address, so a reload keeps it open. */
export function InviteAction() {
  const [, setQ] = useQuery()
  return <Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('bjud-in', '1')}>Bjud in</Btn>
}

export function MembersSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('Läsbehörighet')
  const [sent, setSent] = useState<string | null>(null)
  const open = q.get('bjud-in') === '1'
  const base = b.demo ? b.base.members : [{ name: b.user.name, email: b.user.email, role: 'Ägare', since: TODAY }]
  const members = base.filter((m) => b.settings[`member-gone:${m.email}`] !== true)
  const roleNow = (m: { email: string; role: string }) => String(b.settings[`member-role:${m.email}`] ?? roleOf(m.role))
  const expires = (at: string) => {
    const d = new Date(`${at}T12:00:00`)
    d.setDate(d.getDate() + 7)
    return d.toISOString().slice(0, 10)
  }
  const link = `${location.origin}${location.pathname.replace(/\/app\/.*$/, '/app/kom-igang')}`
  return (
    <>
      <ul className="pa-members">
        {members.map((m) => {
          const me = m.email === b.user.email
          const r = roleNow(m)
          return (
            <li key={m.email}>
              <span className="pa-avatar">{m.email[0].toUpperCase()}</span>
              <span className="pa-members-who">
                {m.email}
                {me && <span className="pa-muted"> (du)</span>}
              </span>
              {me || r === 'Ägare' ? (
                <span className="pa-members-role">Ägare</span>
              ) : (
                <span className="pa-members-acts">
                  <select
                    className="pa-select pa-select-sm"
                    value={r}
                    aria-label={`Roll för ${m.email}`}
                    onChange={(e) => {
                      act.setSetting(`member-role:${m.email}`, e.target.value)
                      toast('Rollen ändrad')
                    }}
                  >
                    {ROLES.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <Btn
                    kind="ghost"
                    size="icon"
                    icon="trash"
                    title={`Ta bort ${m.email}`}
                    onClick={() => {
                      act.setSetting(`member-gone:${m.email}`, true)
                      toast('Medlem borttagen')
                    }}
                  />
                </span>
              )}
            </li>
          )
        })}
        {b.ov.invites.map((i) => (
          <li key={i.email}>
            <span className="pa-avatar is-pending">
              <Icon name="envelope" />
            </span>
            <span className="pa-members-who pa-muted">
              {i.email} · {expires(i.at) < TODAY ? 'Inbjudan har gått ut' : `Går ut ${dateText(expires(i.at))}`}
            </span>
            <span className="pa-members-acts">
              <select className="pa-select pa-select-sm" value={roleOf(i.role)} aria-label={`Roll för ${i.email}`} onChange={(e) => act.setInviteRole(i.email, e.target.value)}>
                {ROLES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <Btn kind="ghost" size="icon" icon="arrowPath" title="Skicka inbjudan igen" onClick={() => toast('Inbjudan skickad', `E-post skickad till ${i.email}.`)} />
              <Btn
                kind="ghost"
                size="icon"
                icon="trash"
                title={`Återkalla inbjudan till ${i.email}`}
                onClick={() => {
                  act.revokeInvite(i.email)
                  toast('Inbjudan återkallad')
                }}
              />
            </span>
          </li>
        ))}
      </ul>
      <p className="pa-xs pa-muted pa-members-count">
        {members.length === 1 ? '1 medlem' : `${members.length} medlemmar`} i {b.name}
      </p>
      {sent && (
        <p className="pa-xs pa-muted">
          Inbjudan mejlades till {sent}. Länken kan även delas direkt.{' '}
          <button
            type="button"
            className="pa-textlink"
            onClick={async () => {
              const ok = await copyText(link)
              toast(ok ? 'Länken är kopierad' : 'Markera länken och kopiera den', ok ? undefined : link)
            }}
          >
            Kopiera inbjudningslänk
          </button>
        </p>
      )}
      <Dialog hold="edited"
        open={open}
        onClose={() => setQ('bjud-in', null)}
        title="Bjud in användare"
        drawer
        foot={
          <>
            <Btn kind="ghost" onClick={() => setQ('bjud-in', null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!/^\S+@\S+\.\S+$/.test(email)}
              onClick={() => {
                act.invite(email.trim(), role)
                toast('Inbjudan skickad', `E-post skickad till ${email.trim()}.`)
                setSent(email.trim())
                setEmail('')
                setRole('Läsbehörighet')
                setQ('bjud-in', null)
              }}
            >
              Bjud in
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <Field label="E-postadress">
            <input className="pa-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="namn@example.com" />
          </Field>
          <Field label="Roll">
            <select className="pa-select" value={role} onChange={(e) => setRole(e.target.value)}>
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          {role === 'Fakturering' && <p className="pa-xs pa-muted">Fakturering ser bara kunder, fakturor, offerter, order och artiklar och kan skapa och skicka fakturor. Lön, bokföring, bank och dokument syns inte.</p>}
        </div>
      </Dialog>
    </>
  )
}

// ---------------------------------------------------------------- Utskick

export function SendingSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const s = b.settings
  const [reply, setReply] = useState(String(s['send-reply'] ?? ''))
  const [cc, setCc] = useState(String(s['send-cc'] ?? ''))
  const [bcc, setBcc] = useState(String(s['send-bcc'] ?? ''))
  const changed = reply !== String(s['send-reply'] ?? '') || cc !== String(s['send-cc'] ?? '') || bcc !== String(s['send-bcc'] ?? '')
  const [lang, setLang] = useState<'sv' | 'en'>('sv')
  const [simple, setSimple] = useSetting('send-simple', false)
  return (
    <>
      <SGroup label="Svarsadress och kopior vid fakturautskick" help="Svarsadressen är dit kundens svar på ett fakturamejl går. Kopiemottagarna läggs automatiskt till på varje fakturamejl; du kan komplettera listan när en enskild faktura skickas.">
        <SRow label="Svarsadress (Reply-To)" htmlFor="send-reply" help={'Kundens svar på "Svara direkt på detta mejl" går hit. Lämnas fältet tomt används företagets e-postadress, annars adressen för den som skickar fakturan.'}>
          <input id="send-reply" className="pa-input" type="email" value={reply} placeholder="faktura@foretag.se" onChange={(e) => setReply(e.target.value)} />
        </SRow>
        <SRow label="Fast kopia (CC)" htmlFor="send-cc" align="baseline" help="En adress per rad, eller separera med komma eller semikolon. Tom lista betyder att ingen fast kopia skickas.">
          <textarea id="send-cc" className="pa-textarea" value={cc} placeholder="info@foretag.se" onChange={(e) => setCc(e.target.value)} />
        </SRow>
        <SRow label="Fast dold kopia (BCC)" htmlFor="send-bcc" align="baseline" help="BCC-mottagare visas inte för kunden eller övriga mottagare.">
          <textarea id="send-bcc" className="pa-textarea" value={bcc} placeholder="arkiv@foretag.se" onChange={(e) => setBcc(e.target.value)} />
        </SRow>
        <div className="pa-sactions">
          <Btn
            disabled={!changed}
            onClick={() => {
              act.setSetting('send-reply', reply.trim())
              act.setSetting('send-cc', cc.trim())
              act.setSetting('send-bcc', bcc.trim())
              toast('Sparat', 'Svarsadressen och de fasta kopiemottagarna används vid nästa fakturautskick.')
            }}
          >
            Spara
          </Btn>
        </div>
      </SGroup>
      <SGroup
        label="E-posttexter"
        help={
          <>
            <p>Texterna i mejlet som skickas med fakturan. Ändra fritt: bara dina ändringar sparas. Gäller inte kreditfakturor, proforma eller följesedlar.</p>
            <p>Tillgängliga platshållare (okända lämnas kvar som text):</p>
            <p className="pa-chips">
              {['{fakturanummer}', '{kundnamn}', '{förnamn}', '{företag}', '{förfallodatum}', '{belopp}'].map((c) => (
                <code key={c}>{c}</code>
              ))}
            </p>
            <p>Platshållaren förnamn använder kontaktpersonens förnamn. Saknas kontaktperson används privatpersonens förnamn, för företag hela kundnamnet.</p>
          </>
        }
      >
        <SRow label="Enkelt mejl" help="Mejlet blir bara hälsningen, brödtexten och avslutningen nedan, med fakturan som PDF. Rubriken, tabellen och betalningsuppgifterna tas bort, eftersom de redan står på fakturan. Har fakturan en betallänk finns knappen kvar. Företagets namn och uppgifter står sist. Gäller inte kreditfakturor, offerter, proforma eller följesedlar.">
          <Switch on={simple === true} label="Enkelt mejl" onChange={(v) => setSimple(v)} />
        </SRow>
        <div className="pa-sline">
          <div className="pa-seg" role="group" aria-label="Språk för e-posttexterna">
            {(['sv', 'en'] as const).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>
                {l === 'sv' ? 'Svenska' : 'Engelska'}
              </button>
            ))}
          </div>
          {lang === 'en' && <span className="pa-srow-note">Används för kunder med engelska som språk.</span>}
        </div>
        <MailText lang={lang} k="subject" label="Ämnesrad" />
        <MailText lang={lang} k="hello" label="Hälsning" />
        <MailText lang={lang} k="body" label="Brödtext" area />
        <MailText lang={lang} k="bye" label="Avslutning" />
      </SGroup>
    </>
  )
}

/** One of the invoice mail's texts: saved when the field is left; an emptied field goes back to the
 *  standard text, and a changed one offers Återställ till standard. */
function MailText({ lang, k, label, area }: { lang: 'sv' | 'en'; k: keyof typeof MAIL_TEXTS.sv; label: string; area?: boolean }) {
  const { books: b, act } = useStore()
  const key = `mail-${lang}-${k}`
  const std = MAIL_TEXTS[lang][k]
  const saved = typeof b.settings[key] === 'string' && b.settings[key] ? String(b.settings[key]) : std
  const [v, setV] = useState(saved)
  useEffect(() => setV(saved), [saved])
  const save = () => {
    const next = v.trim() ? v : std
    setV(next)
    act.setSetting(key, next === std ? '' : next)
  }
  const id = `mail-${k}`
  return (
    <SRow label={label} htmlFor={id} align={area ? 'baseline' : 'center'}>
      {area ? (
        <textarea id={id} className="pa-textarea" value={v} onChange={(e) => setV(e.target.value)} onBlur={save} />
      ) : (
        <input id={id} className="pa-input" value={v} onChange={(e) => setV(e.target.value)} onBlur={save} />
      )}
      {saved !== std && (
        <button type="button" className="pa-textlink pa-xs" onClick={() => { act.setSetting(key, ''); setV(std) }}>
          Återställ till standard
        </button>
      )}
    </SRow>
  )
}

// ---------------------------------------------------------------- Påminnelser och inkasso

export function CollectionsSection() {
  return (
    <SGroup>
      <SRow label="Status" borderless>
        <span className="pa-srow-note">
          Inkasso är inte påslaget för företaget än. <SupportLink subject="Inkasso" />
        </span>
      </SRow>
    </SGroup>
  )
}

// ---------------------------------------------------------------- small shared bits

export function TextAction({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="pa-textlink" onClick={onClick}>
      {children}
    </button>
  )
}


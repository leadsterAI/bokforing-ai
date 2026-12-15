// Inställningar › Datadelning och AI, Ditt konto, Säkerhet, and the pages under Kopplingar (Bank,
// Betalningar via banken, E-faktura via Peppol, Gmail, WhatsApp), laid out as the app's sections with
// the app's own words. Every control saves on its own, as on the app's pages. What needs a service
// the demo has not got (Google, WhatsApp, a payment provider) is played through in the browser.
import { useEffect, useState } from 'react'
import { useLocation } from 'wouter'
import { Icon } from '../icons'
import { COMPANY, OPEN_YEAR, TODAY } from '../model'
import { balanceAt, invTitle, useStore } from '../store'
import { Btn, Dialog, Field, Menu, Switch, copyText, useKeptHere, useToast } from '../ui'
import { BankConnect } from '../dialogs'
import { cx, dateText, kr } from '../format'
import { SITE_HOME, signedOut } from '../shell'
import { BRAND, LEAD_URL, sitePath } from '../../brand'
import { NAME as BRAND_NAME } from '../../brand-core'
import { GoogleMark } from './signup'
import { WhatsAppMark } from './mailboxes'
import { SDanger, SGroup, SNote, SRow } from './setkit'
import { SupportDialog, SupportLink, TwoLine } from './set-company'

const on = (v: unknown, def: boolean) => (v === undefined ? def : v === true)

// ---------------------------------------------------------------- Datadelning och AI

const CHOICES = [
  {
    key: 'ai',
    label: 'AI-funktioner',
    help: (c: string) => `Automatisk kontering, läsning av kvitton och fakturor, och assistenten. Avstängt skickas inget av innehållet i ${c} till AI-tjänsten. En egen agent som ni kopplat via API eller MCP påverkas inte.`,
    def: true,
    toast: ['AI-funktionerna är påslagna', 'AI-funktionerna är avstängda'],
  },
  {
    key: 'patterns',
    label: 'Dela anonyma mönster',
    help: (c: string) => `Anonyma mönster från ${c}, till exempel vilket konto en leverantör brukar bokföras på, gör förslagen bättre för alla. Inga belopp och inga personer delas.`,
    def: true,
    toast: ['Företaget delar anonyma mönster', 'Företaget delar inte längre anonyma mönster'],
  },
  {
    key: 'content',
    label: 'Bidra med innehåll',
    help: (c: string) => `Låt oss använda verifikat och underlag från ${c} för att utvärdera och förbättra förslagen. Personnummer tas bort först, allt stannar inom EU och inget lämnas ut.`,
    def: false,
    toast: ['Tack, företaget bidrar med innehåll', 'Företaget bidrar inte längre med innehåll'],
  },
] as const

export function DataSharingSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  return (
    <SGroup label="Företagets val">
      {CHOICES.map((c) => {
        const v = on(b.settings[`share-${c.key}`], c.def)
        return (
          <SRow key={c.key} label={<TwoLine name={c.label} text={c.help(b.name)} />}>
            <Switch
              on={v}
              label={c.label}
              onChange={(next) => {
                act.setSetting(`share-${c.key}`, next)
                toast(next ? c.toast[0] : c.toast[1])
              }}
            />
          </SRow>
        )
      })}
    </SGroup>
  )
}

// ---------------------------------------------------------------- Ditt konto

/** The app's colour palettes (globals.css data-palette): the demo's own colours follow them. */
const PALETTES: [string, string, string][] = [
  ['neutral', 'Neutral', 'hsl(38 21% 7%)'],
  ['indigo', 'Indigo', 'hsl(231 48% 34%)'],
  ['forest', 'Skog', 'hsl(151 42% 28%)'],
  ['sand', 'Sand', 'hsl(24 36% 30%)'],
]

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}
function isMacSafari() {
  return /Macintosh/.test(navigator.userAgent) && /Safari\//.test(navigator.userAgent) && !/Chrome|Chromium|Edg\//.test(navigator.userAgent)
}

export function AccountSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const s = b.settings
  const savedName = String(s['acc-name'] ?? b.user.name)
  const [name, setName] = useState(savedName)
  const [email, setEmail] = useState(b.user.email)
  const pending = typeof s['acc-email-pending'] === 'string' ? String(s['acc-email-pending']) : ''
  const theme = String(s['acc-theme'] ?? 'light')
  const palette = String(s['acc-palette'] ?? 'neutral')
  const lang = String(s['acc-lang'] ?? 'sv')
  const start = String(s['acc-start'] ?? 'todo')
  const install = isIOS()
    ? `Öppna delningsmenyn i Safari och välj "Lägg till på hemskärmen" för att installera ${BRAND_NAME} som app.`
    : isMacSafari()
      ? `Välj Arkiv och sedan "Lägg till i Dock" i Safari för att installera ${BRAND_NAME} som app.`
      : `Installera ${BRAND_NAME} som app via installationsikonen i webbläsarens adressfält (Chrome och Edge).`
  return (
    <>
      <SGroup label="Profil">
        <SRow label="Ditt namn" htmlFor="acc-name" help="Används när vi tilltalar dig och visas som kontaktperson på vissa underlag.">
          <input id="acc-name" className="pa-input" value={name} placeholder="Förnamn Efternamn" onChange={(e) => setName(e.target.value)} />
          <Btn
            disabled={!name.trim() || name.trim() === savedName}
            onClick={() => {
              act.setSetting('acc-name', name.trim())
              toast('Namnet har uppdaterats')
            }}
          >
            Spara
          </Btn>
        </SRow>
        <SRow
          label="E-postadress"
          htmlFor="acc-email"
          help={
            pending
              ? `Bekräftelse väntar för ${pending}. Klicka på länkarna i mejlen till både din gamla och din nya adress. Har länkarna gått ut kan du skicka nya med Skicka igen.`
              : 'Din inloggningsadress. Vid byte skickas bekräftelselänkar till både din nuvarande och din nya adress.'
          }
        >
          <input id="acc-email" className="pa-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Btn
            disabled={!/^\S+@\S+\.\S+$/.test(email) || (email.trim() === b.user.email && !pending)}
            onClick={() => {
              act.setSetting('acc-email-pending', email.trim())
              toast('Bekräftelsemejl skickade', 'Klicka på länkarna i mejlen till både din gamla och din nya adress för att slutföra bytet.')
            }}
          >
            {pending && email.trim() === pending ? 'Skicka igen' : 'Spara'}
          </Btn>
        </SRow>
        <SRow label="Utseende">
          <div className="pa-seg" role="group" aria-label="Utseende">
            {(
              [
                ['light', 'Ljust', 'sun'],
                ['dark', 'Mörkt', 'moon'],
                ['system', 'System', 'computerDesktop'],
              ] as const
            ).map(([v, label, icon]) => (
              <button
                key={v}
                type="button"
                aria-pressed={theme === v}
                onClick={() => {
                  act.setSetting('acc-theme', v)
                  const dark = v === 'dark' || (v === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
                  if (dark) toast('Mörkt läge finns i appen', 'Demon visas alltid ljust.')
                }}
              >
                <Icon name={icon} />
                {label}
              </button>
            ))}
          </div>
        </SRow>
        <SRow label="Färgpalett" help="Byter accentfärg och yttoner. Ljust, mörkt och system fortsätter fungera oberoende.">
          <div className="pa-palettes" role="radiogroup" aria-label="Färgpalett">
            {PALETTES.map(([v, label, color]) => (
              <button key={v} type="button" role="radio" aria-checked={palette === v} className="pa-palette" onClick={() => act.setSetting('acc-palette', v)}>
                <span className="pa-palette-swatch" style={{ background: color }} />
                <span>{label}</span>
                {palette === v && <Icon name="check" />}
              </button>
            ))}
          </div>
        </SRow>
        <SRow label="Språk" help="Välj språket för gränssnittet. Fakturor och rapporter förblir alltid på svenska.">
          <div className="pa-seg" role="group" aria-label="Språk">
            {(
              [
                ['sv', 'Svenska'],
                ['en', 'Engelska'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={lang === v}
                onClick={() => {
                  act.setSetting('acc-lang', v)
                  toast('Språket har uppdaterats', v === 'en' ? 'Appen finns på engelska. Demon visas bara på svenska.' : undefined)
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </SRow>
        <SRow label="Startsida" htmlFor="acc-start" help="Sidan du kommer till när du loggar in eller byter till företaget. En länk du öppnar går före.">
          <select
            id="acc-start"
            className="pa-select"
            value={start}
            onChange={(e) => {
              act.setSetting('acc-start', e.target.value)
              toast('Startsidan har sparats')
            }}
          >
            {/* The app's START_PAGES (lib/company/start-page.ts), Att bokföra and Nyckeltal included (#5208). */}
            {[
              ['todo', 'Att göra'],
              ['ledger', 'Bokföring'],
              ['to_book', 'Att bokföra'],
              ['sinv', 'Leverantörsfakturor'],
              ['inv', 'Kundfakturor'],
              ['reports', 'Rapporter'],
              ['kpi', 'Nyckeltal'],
            ].map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
          <SNote>Gäller {b.name}.</SNote>
        </SRow>
        <SRow label="Flytande assistentknapp" help="Visa assistentknappen nere till höger på alla sidor. Assistenten finns alltid kvar under Agenter i menyn.">
          <Switch on={on(s['acc-fab'], true)} label="Flytande assistentknapp" onChange={(v) => act.setSetting('acc-fab', v)} />
        </SRow>
        <SRow label="Installera som app" help={`Använd ${BRAND_NAME} i ett eget fönster med egen ikon i Dock eller aktivitetsfältet.`}>
          <SNote>{install}</SNote>
        </SRow>
      </SGroup>
      <CalendarFeed />
      <SGroup label="Sekretess och avtal">
        <SRow label="Produktanalys" help="Händelser, enkäter och sessionsinspelningar där allt du skriver och allt ditt innehåll är maskerat. Hjälper oss se var appen krånglar. Sidan laddas om när du ändrar valet.">
          <Switch on={on(s['acc-analytics'], true)} label="Produktanalys" onChange={(v) => act.setSetting('acc-analytics', v)} />
        </SRow>
        {(
          [
            ['Användarvillkor', '/villkor'],
            ['Integritetspolicy', '/integritetspolicy'],
            ['Personuppgiftsbiträdesavtal (DPA)', '/dpa'],
          ] as const
        ).map(([label, path], i, all) => (
          <SRow key={path} label={label} borderless={i === all.length - 1}>
            <span className="pa-srow-end">
              <a className="pa-btn is-outline" href={sitePath(path)} target="_blank" rel="noreferrer">
                <Icon name="arrowTopRightOnSquare" />
                Öppna
              </a>
            </span>
          </SRow>
        ))}
      </SGroup>
    </>
  )
}

/** Kalendersynkronisering: the company's deadlines as a calendar. The demo hands out the feed as a
 *  real .ics file with its own deadlines (Lägg till i Apple Calendar), since it has no server to
 *  subscribe to. */
function CalendarFeed() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const s = b.settings
  const token = typeof s['cal-token'] === 'string' ? String(s['cal-token']) : ''
  const [busy, setBusy] = useState(false)
  const [renew, setRenew] = useState(false)
  const url = `${BRAND.appUrl.replace(/\/$/, '')}/api/calendar/${token}.ics`
  const mint = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10)
  const download = () => {
    const taxes = on(s['cal-tax'], true)
    const invoices = on(s['cal-inv'], true)
    const stamp = (d: string) => d.replace(/-/g, '')
    const events: string[] = []
    if (taxes)
      for (const d of b.deadlines.filter((x) => !x.doneAt && x.date >= TODAY))
        events.push(['BEGIN:VEVENT', `UID:${d.id}@${BRAND.domain}`, `DTSTAMP:${stamp(TODAY)}T000000Z`, `DTSTART;VALUE=DATE:${stamp(d.date)}`, `SUMMARY:${d.title}`, 'END:VEVENT'].join('\r\n'))
    if (invoices)
      for (const i of b.invoices.filter((x) => x.state === 'sent'))
        events.push(['BEGIN:VEVENT', `UID:inv-${i.id}@${BRAND.domain}`, `DTSTAMP:${stamp(TODAY)}T000000Z`, `DTSTART;VALUE=DATE:${stamp(i.due)}`, `SUMMARY:${invTitle(i)} förfaller (${b.custName(i.cust)})`, 'END:VEVENT'].join('\r\n'))
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${BRAND_NAME}//Deadlines//SV`, `X-WR-CALNAME:${b.name}`, ...events, 'END:VCALENDAR'].join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
    a.download = `${b.name.replace(/[^\wåäöÅÄÖ -]/g, '')} deadlines.ics`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }
  if (!token)
    return (
      <SGroup label="Kalendersynkronisering" help="Synka dina deadlines med Apple Calendar, Google Calendar eller Outlook">
        <SRow label="Aktivera kalendersynk" help="Skapa en kalenderfeed för att se dina deadlines i din vanliga kalenderapp." borderless>
          <span className="pa-srow-end">
            <Btn
              disabled={busy}
              onClick={() => {
                setBusy(true)
                setTimeout(() => {
                  act.setSetting('cal-token', mint())
                  setBusy(false)
                  toast('Kalenderfeed skapad', 'Du kan nu koppla kalendern till Apple Calendar eller Google Calendar.')
                }, 600)
              }}
            >
              {busy ? 'Skapar...' : 'Aktivera kalendersynk'}
            </Btn>
          </span>
        </SRow>
      </SGroup>
    )
  return (
    <>
      <SGroup label="Kalendersynkronisering" help="Prenumerera på din kalender i Apple Calendar, Google Calendar eller Outlook">
        <SRow label="Kalenderlänk (för Google Calendar m.fl.)" help="Kopiera denna länk och lägg till som URL-prenumeration i din kalenderapp.">
          <input className="pa-input pa-mono" readOnly value={url} aria-label="Kalenderlänk" onFocus={(e) => e.currentTarget.select()} />
          <Btn
            size="icon"
            icon="clipboardDocument"
            title="Kopiera kalenderlänken"
            onClick={async () => {
              const ok = await copyText(url)
              toast(ok ? 'Länken är kopierad' : 'Markera länken och kopiera den')
            }}
          />
          <Btn onClick={download}>Lägg till i Apple Calendar</Btn>
        </SRow>
        <p className="pa-srow-note pa-sgap">Google Calendar visar inte påminnelser från prenumererade kalendrar. Sätt standardaviseringar på den prenumererade kalendern i Google Calendar för att få notiser.</p>
        <SRow label="Skapa ny länk" help="Ogiltigförklarar den gamla länken. Använd om någon obehörig fått tag i länken." borderless>
          <SNote fill>Senast hämtad: {dateText(TODAY)} · 3 gånger</SNote>
          <Btn onClick={() => setRenew(true)}>Skapa ny länk</Btn>
        </SRow>
      </SGroup>
      <SGroup label="Innehåll i kalendern" help="Välj vilka händelser som ska visas i din kalender">
        <SRow label="Skattedeadlines" help="Moms, F-skatt, deklarationer">
          <Switch on={on(s['cal-tax'], true)} label="Skattedeadlines" onChange={(v) => act.setSetting('cal-tax', v)} />
        </SRow>
        <SRow label="Fakturor" help="Förfallodatum för obetalda fakturor" borderless>
          <Switch on={on(s['cal-inv'], true)} label="Fakturor" onChange={(v) => act.setSetting('cal-inv', v)} />
        </SRow>
      </SGroup>
      <Dialog
        open={renew}
        onClose={() => setRenew(false)}
        title="Skapa ny kalender-länk"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setRenew(false)}>Avbryt</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                act.setSetting('cal-token', mint())
                setRenew(false)
                toast('Ny kalenderlänk skapad')
              }}
            >
              Skapa ny länk
            </Btn>
          </>
        }
      >
        <p>Den gamla länken slutar fungera omedelbart. Du behöver uppdatera länken i alla kalenderappar som använder den.</p>
      </Dialog>
    </>
  )
}

// ---------------------------------------------------------------- Säkerhet

export function SecuritySection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const s = b.settings
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [enroll, setEnroll] = useState(false)
  const [code, setCode] = useState('')
  const [everywhere, setEverywhere] = useState(false)
  const [support, setSupport] = useState(false)
  const mfa = s['sec-mfa'] === true
  const autoLogout = s['sec-autologout'] === true
  const strong = (p: string) => p.length >= 8 && /[a-zåäö]/.test(p) && /[A-ZÅÄÖ]/.test(p) && /\d/.test(p) && /[^\wåäöÅÄÖ]/.test(p)
  return (
    <>
      <SGroup label="Säkerhet">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (pw !== pw2) return toast('Lösenorden matchar inte', 'Kontrollera att du skrev samma lösenord i båda fälten.')
            if (!strong(pw)) return toast('Lösenordet är för svagt', 'Lösenordet måste vara minst 8 tecken och innehålla versaler, gemener, siffror och specialtecken.')
            setPw('')
            setPw2('')
            toast('Lösenord uppdaterat', 'Ditt lösenord har ändrats.')
          }}
        >
          <SRow label="Nytt lösenord" htmlFor="sec-pw" help="Uppdatera ditt lösenord. Om du loggar in med e-postlänk kan du sätta ett lösenord här.">
            <input id="sec-pw" className="pa-input" type="password" autoComplete="new-password" value={pw} placeholder="Minst 8 tecken" onChange={(e) => setPw(e.target.value)} />
          </SRow>
          <SRow label="Bekräfta nytt lösenord" htmlFor="sec-pw2">
            <input id="sec-pw2" className="pa-input" type="password" autoComplete="new-password" value={pw2} placeholder="Upprepa lösenordet" onChange={(e) => setPw2(e.target.value)} />
            <Btn kind="primary" type="submit" disabled={!pw || !pw2}>
              Uppdatera lösenord
            </Btn>
          </SRow>
        </form>
        <SRow
          label="Tvåfaktorsautentisering (2FA)"
          help={
            <>
              <p>Skydda ditt konto med en autentiseringsapp. Vid varje inloggning behöver du ange en kod utöver ditt lösenord.</p>
              {!mfa && <p>Vi rekommenderar att du aktiverar tvåfaktorsautentisering.</p>}
            </>
          }
        >
          {mfa ? (
            <>
              <SNote fill>
                <span style={{ color: 'var(--pa-fg)' }}>2FA är aktiverad</span>
                <br />
                Ditt konto skyddas med tvåfaktorsautentisering.
              </SNote>
              <Btn
                onClick={() => {
                  act.setSetting('sec-mfa', false)
                  toast('Tvåfaktorsautentisering inaktiverad', '2FA har tagits bort från ditt konto.')
                }}
              >
                Inaktivera 2FA
              </Btn>
            </>
          ) : (
            <>
              <SNote fill>2FA är inte aktiverad</SNote>
              <Btn onClick={() => { setCode(''); setEnroll(true) }}>Aktivera 2FA</Btn>
            </>
          )}
        </SRow>
        <SRow label="Automatisk utloggning" help="Loggar ut dig automatiskt efter en period av inaktivitet, och senast efter en maxtid per session. Avstängd förblir du inloggad i den här webbläsaren tills du loggar ut själv." borderless>
          <span className="pa-srow-end">
            <Switch
              on={autoLogout}
              label="Logga ut mig automatiskt vid inaktivitet"
              onChange={(v) => {
                act.setSetting('sec-autologout', v)
                toast(v ? 'Automatisk utloggning aktiverad' : 'Automatisk utloggning avstängd')
              }}
            />
            <span className="pa-switch-state" aria-hidden onClick={() => act.setSetting('sec-autologout', !autoLogout)}>
              Logga ut mig automatiskt vid inaktivitet
            </span>
          </span>
        </SRow>
      </SGroup>
      <SGroup label="Session">
        <SRow label="Logga ut" help="Logga ut i den här webbläsaren">
          <span className="pa-srow-end">
            <Btn icon="arrowRightStartOnRectangle" onClick={() => { signedOut(); navigate(SITE_HOME) }}>Logga ut</Btn>
          </span>
        </SRow>
        <SRow label="Logga ut från alla enheter" help="Avslutar inloggningen i alla webbläsare och på alla enheter, även den här." borderless>
          <span className="pa-srow-end">
            <Btn onClick={() => setEverywhere(true)}>Logga ut från alla enheter</Btn>
          </span>
        </SRow>
      </SGroup>
      <SDanger label="Radera konto">
        <SRow label="Företag du äger" help="Kontot kan raderas först när du har raderat eller överlåtit alla företag du äger.">
          <SNote fill>
            <span style={{ color: 'var(--pa-fg)' }}>{b.name}</span>
          </SNote>
          <Btn href="/settings/company">Hantera</Btn>
        </SRow>
        <SRow
          label="Radera mitt konto"
          borderless
          align="baseline"
          help={
            <>
              <p className="pa-help-bad">Kontoraderingen är permanent</p>
              <p>Ditt konto avidentifieras och du loggas ut från alla enheter. Räkenskapsinformation från företag du ägt behålls säkert i 7 år enligt BFL 7 kap. 2§. Du kan inte skapa ett nytt konto med samma e-postadress: kontakta support om du vill återaktivera kontot i framtiden. Ladda gärna ner en säkerhetsbackup innan du fortsätter.</p>
            </>
          }
        >
          <div className="pa-sprofile">
            <span className="pa-muted">Kontoraderingen är permanent</span>
            <span className="pa-muted">Inget händer direkt: du bekräftar i nästa steg genom att skriva din e-postadress.</span>
            <span className="pa-attn">Du kan radera kontot först när du har raderat eller överlåtit företaget.</span>
            <span className="pa-danger-acts">
              <Btn href="/export">Exportera bokföringsdata (SIE)</Btn>
              <button type="button" className="pa-dangerlink" disabled>
                Radera mitt konto
              </button>
            </span>
          </div>
        </SRow>
        <p className="pa-srow-note pa-sgap">
          Har du frågor?{' '}
          <button type="button" className="pa-textlink" onClick={() => setSupport(true)}>
            Kontakta support
          </button>
        </p>
      </SDanger>
      <Dialog
        open={enroll}
        onClose={() => setEnroll(false)}
        title="Aktivera 2FA"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setEnroll(false)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!/^\d{6}$/.test(code)}
              onClick={() => {
                act.setSetting('sec-mfa', true)
                setEnroll(false)
                toast('Tvåfaktorsautentisering aktiverad')
              }}
            >
              Aktivera
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <p>Skanna koden med din autentiseringsapp, till exempel Google Authenticator eller 1Password, och skriv in koden som appen visar.</p>
          <div className="pa-qr" aria-hidden />
          <p className="pa-xs pa-muted">I demon godtas vilken sexsiffrig kod som helst.</p>
          <Field label="Kod från appen">
            <input className="pa-input pa-mono" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="123456" />
          </Field>
        </div>
      </Dialog>
      <Dialog
        open={everywhere}
        onClose={() => setEverywhere(false)}
        title="Logga ut från alla enheter?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setEverywhere(false)}>Avbryt</Btn>
            <Btn kind="primary" onClick={() => { signedOut(); navigate(SITE_HOME) }}>Logga ut överallt</Btn>
          </>
        }
      >
        <p>Alla inloggningar avslutas, även den här, och du loggar in igen för att fortsätta. Kopplade AI-assistenter och API-nycklar fortsätter att fungera.</p>
      </Dialog>
      <SupportDialog open={support} onClose={() => setSupport(false)} subject="Radera konto" />
    </>
  )
}

// ---------------------------------------------------------------- E-faktura via Peppol

export function PeppolSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const receiving = b.settings['conn-peppol'] === true
  const [pending, setPending] = useState(false)
  const id = `0007:${(b.demo ? COMPANY.org : b.org || '0000000000').replace(/\D/g, '')}`
  return (
    <SGroup label="E-faktura via Peppol">
      <SRow label="Åtkomst" align="baseline">
        <SNote>{receiving ? 'Aktiverat för att skicka och ta emot e-fakturor.' : 'Aktiverat för att skicka e-fakturor. Slå på mottagning nedan om ni också vill ta emot.'}</SNote>
      </SRow>
      <SRow label="Ta emot e-fakturor via Peppol" help={`Publicerar bolagets Peppol-id (0007 + organisationsnummer) hos vår Peppol-operatör så att leverantörer kan skicka e-fakturor direkt till ${BRAND_NAME}. Mottagna fakturor hamnar i leverantörsfakturainkorgen. Att skicka e-fakturor fungerar så snart bolaget har Peppol-åtkomst.`}>
        <span className="pa-srow-end">
          <Switch
            on={receiving || pending}
            disabled={pending}
            label="Ta emot e-fakturor via Peppol"
            onChange={(v) => {
              if (!v) {
                act.setSetting('conn-peppol', false)
                toast('Avregistrerad från Peppol', 'Bolagets Peppol-id är borttaget hos operatören.')
                return
              }
              setPending(true)
              setTimeout(() => {
                setPending(false)
                act.setSetting('conn-peppol', true)
                toast('Registrerad för Peppol', 'Bolagets Peppol-id är publicerat. Det kan ta en stund innan det syns i Peppol-katalogen.')
              }, 1400)
            }}
          />
        </span>
      </SRow>
      <SRow label="Status" borderless align="baseline">
        <div className="pa-sprofile">
          <span>{pending ? 'Registrering pågår' : receiving ? 'Registrerad, tar emot e-fakturor' : 'Inte registrerad'}</span>
          {receiving && <span className="pa-muted pa-num">Peppol-id {id}</span>}
        </div>
      </SRow>
    </SGroup>
  )
}

// ---------------------------------------------------------------- Gmail

export const MAIL_INTRO = (
  <>
    <p>Kvitton till köp som saknar underlag letas upp i din mejl. {BRAND_NAME} kan bara läsa, aldrig skicka, ändra eller radera något.</p>
    <p className="pa-strong">Vad åtkomsten innebär</p>
    <dl className="pa-helpdl">
      <dt>Behörighet</dt>
      <dd>Bara läsning. Inget skickas, ändras eller raderas i din mejl.</dd>
      <dt>Det här läses</dt>
      <dd>Bara mejl som kan vara kvittot till ett visst köp som saknar underlag. De läses av AI för att hitta säljare, belopp och datum. Inkorgen kopieras aldrig.</dd>
      <dt>Det här sparas</dt>
      <dd>Kvitton som hittas sparas i Underlag, med avsändare, ämne och datum. Inget annat ur brevlådan sparas.</dd>
      <dt>När du kopplar från</dt>
      <dd>Åtkomsten återkallas hos Google direkt. Kvitton som redan hämtats ligger kvar.</dd>
    </dl>
  </>
)

export function MailSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const connected = b.settings['conn-mail'] === true
  const address = b.user.email
  const searched = typeof b.settings['mail-searched'] === 'string' ? String(b.settings['mail-searched']) : ''
  const [off, setOff] = useState(false)
  const [hunting, setHunting] = useState(false)
  const connect = () => {
    act.setSetting('conn-mail', true)
    toast('Gmail är kopplad', 'Nu kan du leta efter kvitton i mejlen, här eller i Underlag.')
  }
  return (
    <>
      <div className="pa-smark">
        <GoogleMark bare />
      </div>
      <SGroup label="Kopplade brevlådor" help="Varje brevlåda kopplas av sin egen ägare, som loggar in hos Google. Vi kan aldrig koppla en kollegas brevlåda åt dem.">
        {connected ? (
          <SRow label={address} borderless>
            <SNote fill>{searched ? `Senast genomsökt ${dateText(searched)}` : 'Inte genomsökt än'}</SNote>
            <Btn onClick={() => setOff(true)}>Koppla från</Btn>
          </SRow>
        ) : (
          <SRow label="Ingen brevlåda kopplad" borderless>
            <span className="pa-srow-end">
              <Btn onClick={connect}>
                <GoogleMark bare />
                Koppla Gmail
              </Btn>
            </span>
          </SRow>
        )}
      </SGroup>
      {connected && (
        <SGroup label="Leta efter kvitton" help="Vi söker i de kopplade brevlådorna efter kvitton och fakturor till köp som saknar underlag. Det som hittas läggs i Underlag, och kopplingen till köpet väntar på ditt godkännande i Att godkänna. Inget bokförs.">
          <SRow label="Leta i mejlen" borderless>
            <SNote fill>{hunting ? 'Letar i mejlen. En omgång kan ta ett par minuter.' : ''}</SNote>
            <Btn
              disabled={hunting}
              onClick={() => {
                setHunting(true)
                setTimeout(() => {
                  setHunting(false)
                  act.setSetting('mail-searched', TODAY)
                  toast('Inga nya underlag i mejlen.')
                }, 1800)
              }}
            >
              {hunting ? 'Letar…' : 'Leta nu'}
            </Btn>
          </SRow>
        </SGroup>
      )}
      <Dialog
        open={off}
        onClose={() => setOff(false)}
        title={`Koppla från ${address}?`}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setOff(false)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                act.setSetting('conn-mail', false)
                setOff(false)
                toast(`${address} är frånkopplad`)
              }}
            >
              Koppla från
            </Btn>
          </>
        }
      >
        <p>Åtkomsten återkallas hos Google direkt och inga fler kvitton hämtas därifrån. Kvitton som redan hämtats ligger kvar.</p>
      </Dialog>
    </>
  )
}

// ---------------------------------------------------------------- WhatsApp

export function WhatsAppSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const linked = b.settings['conn-wa'] === true
  const [code, setCode] = useKeptHere<{ code: string; until: number } | null>('wa-kod', null)
  const [now, setNow] = useState(Date.now())
  const [sending, setSending] = useState(false)
  const [revoke, setRevoke] = useState(false)
  useEffect(() => {
    if (!code) return
    const t = setInterval(() => setNow(Date.now()), 15000)
    return () => clearInterval(t)
  }, [code])
  const left = code ? Math.ceil((code.until - now) / 60000) : 0
  const mint = () => {
    const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
    let c = ''
    for (let i = 0; i < 6; i++) c += abc[Math.floor(Math.random() * abc.length)]
    setCode({ code: `AC-${c}`, until: Date.now() + 10 * 60000 })
    setNow(Date.now())
  }
  return (
    <>
      <div className="pa-smark is-wa">
        <WhatsAppMark />
      </div>
      <SGroup label="WhatsApp-dokument">
        {linked ? (
          <>
            <SRow label="Kopplat nummer">
              <span className="pa-num">+46 70 000 00 00</span>
            </SRow>
            <SRow label="Koppla från" borderless>
              <SNote fill>Dina underlag i {BRAND_NAME} påverkas inte.</SNote>
              <Btn onClick={() => setRevoke(true)}>Koppla från numret</Btn>
            </SRow>
          </>
        ) : (
          <div className="pa-wa">
            <p className="pa-muted">Koppla ditt mobilnummer så kan du skicka kvitton, fakturor, avtal och annan post som foto eller PDF direkt i WhatsApp. Kvitton och fakturor landar i Underlag, resten i Arkiv.</p>
            {!code || left <= 0 ? (
              <>
                {code && <p className="pa-xs pa-muted">Koden har gått ut. Skapa en ny.</p>}
                <div>
                  <Btn kind="primary" onClick={mint}>Koppla WhatsApp</Btn>
                </div>
              </>
            ) : (
              <>
                <div className="pa-wa-code">
                  <code>{code.code}</code>
                  <Btn
                    kind="primary"
                    disabled={sending}
                    onClick={() => {
                      // In the app this opens WhatsApp with the code filled in; the demo plays the
                      // message arriving, and the chat's confirmation.
                      setSending(true)
                      setTimeout(() => {
                        setSending(false)
                        setCode(null)
                        act.setSetting('conn-wa', true)
                        toast('Numret är kopplat', 'Du får en bekräftelse i chatten när numret är kopplat.')
                      }, 1600)
                    }}
                  >
                    <WhatsAppMark />
                    {sending ? 'Väntar på koden…' : 'Öppna WhatsApp'}
                  </Btn>
                </div>
                <ol className="pa-wasteps">
                  <li>Öppna WhatsApp på din telefon (knappen ovan fyller i koden åt dig).</li>
                  <li>Skicka koden till {BRAND_NAME}:s nummer från det mobilnummer du vill koppla.</li>
                  <li>Du får en bekräftelse i chatten när numret är kopplat.</li>
                </ol>
                <p className="pa-xs pa-muted">Koden gäller i {left} min till.</p>
              </>
            )}
          </div>
        )}
      </SGroup>
      <Dialog
        open={revoke}
        onClose={() => setRevoke(false)}
        title="Koppla från"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setRevoke(false)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                act.setSetting('conn-wa', false)
                setRevoke(false)
                toast('Numret är frånkopplat.')
              }}
            >
              Koppla från numret
            </Btn>
          </>
        }
      >
        <p>Vill du koppla från ditt WhatsApp-nummer? Du kan koppla det igen när som helst med en ny kod.</p>
      </Dialog>
    </>
  )
}

// ---------------------------------------------------------------- Betalningar via banken

export function BankPaymentsSection() {
  const { books: b } = useStore()
  const toast = useToast()
  const [checked, setChecked] = useState(() => new Date().toTimeString().slice(0, 5))
  const [more, setMore] = useState(false)
  if (!b.demo)
    return (
      <SGroup>
        <SRow label="Betalningar via banken" borderless>
          <span className="pa-srow-note">
            Betalningar via banken är inte påslaget för företaget än. <SupportLink subject="Betalningar via banken" />
          </span>
        </SRow>
      </SGroup>
    )
  const month = TODAY.slice(0, 7)
  const used = b.xpays.filter((x) => x.state === 'signed' && x.date.startsWith(month)).length + b.sinvoices.filter((s) => s.paid?.startsWith(month)).length
  const monthName = new Date(`${month}-01T12:00:00`).toLocaleDateString('sv-SE', { month: 'long' })
  return (
    <>
      <SGroup label="Företagsverifiering" help="Betalningsleverantören verifierar företaget en gång (kundkännedom). En behörig person på företaget fyller i formuläret och signerar med BankID; godkännandet gäller i ett till tre år.">
        <SRow label="Status" align="baseline">
          <SNote fill>
            <span style={{ color: 'var(--pa-fg)' }}>Verifierat för betalningar till {dateText(`${OPEN_YEAR + 2}-03-09`)}</span>, kontrollerad {checked}
          </SNote>
          <Btn
            onClick={() => {
              setChecked(new Date().toTimeString().slice(0, 5))
              toast('Status uppdaterad', 'Leverantörens svar hämtades nyss.')
            }}
          >
            Uppdatera
          </Btn>
        </SRow>
      </SGroup>
      <SGroup label="Användning" help="Betalningsleverantören räknar betalningar och konton per företag och kalendermånad. Bankbetalningar har ett tak per månad: när det som ingår är använt går inga fler att skicka den månaden, men ni kan begära fler. Konton utöver det som ingår debiteras separat. Betalfiler räknas inte.">
        <SRow label={`Betalningar i ${monthName}`}>
          <SNote fill>
            <span style={{ color: 'var(--pa-fg)' }}>{Math.min(used, 10)} av 10 som ingår</span>
          </SNote>
          <button type="button" className="pa-textlink pa-xs" onClick={() => setMore(true)}>
            Begär fler betalningar
          </button>
        </SRow>
        <SRow label={`Konton som betalat i ${monthName}`} borderless>
          <SNote>
            <span style={{ color: 'var(--pa-fg)' }}>{used > 0 ? 1 : 0} av 2 som ingår</span>
          </SNote>
        </SRow>
      </SGroup>
      <SGroup label="Konton att betala från" help="En betalning kan lämna ett svenskt kronkonto med IBAN hos en bank som leverantören når. Kontona hämtas från företagets bankkonton.">
        <SRow
          borderless
          label={
            <span className="pa-acctlabel">
              <span className="pa-conn-tile pa-bank-tile">
                <Icon name="buildingLibrary" />
              </span>
              <span className="pa-muted pa-num">1930</span>
              <span>Företagskonto</span>
            </span>
          }
        >
          <SNote fill>
            <span style={{ color: 'var(--pa-fg)' }}>Kan användas</span>
          </SNote>
          <span className="pa-muted pa-num pa-xs">{IBAN}</span>
        </SRow>
      </SGroup>
      <MorePayments open={more} onClose={() => setMore(false)} />
    </>
  )
}

const IBAN = 'SE00 0000 0000 0000 0000 1930'

function MorePayments({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { books: b } = useStore()
  const [count, setCount] = useState('')
  const [msg, setMsg] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'mailed' | 'failed'>('idle')
  useEffect(() => {
    if (open) setState('idle')
  }, [open])
  const send = async () => {
    const message = `Betalningar i månaden som vi behöver: ${count}\n\n${msg.trim()}\n\n${b.user.name} <${b.user.email}>, ${b.name}`
    if (!LEAD_URL) {
      window.location.href = `mailto:${BRAND.emailHref}?subject=${encodeURIComponent('Fler betalningar via banken')}&body=${encodeURIComponent(message)}`
      setState('mailed')
      return
    }
    setState('sending')
    try {
      const res = await fetch(LEAD_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ email: b.user.email, message, source: 'app-payments', page: location.pathname, _subject: 'Fler betalningar via banken' }) })
      setState(res.ok ? 'done' : 'failed')
    } catch {
      setState('failed')
    }
  }
  const finished = state === 'done' || state === 'mailed'
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Begär fler betalningar"
      foot={
        finished ? (
          <Btn onClick={onClose}>Stäng</Btn>
        ) : (
          <>
            <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
            <Btn kind="primary" disabled={!Number(count) || state === 'sending'} onClick={send}>
              {state === 'sending' ? 'Skickar...' : 'Skicka förfrågan'}
            </Btn>
          </>
        )
      }
    >
      {state === 'done' ? (
        <p role="status">Tack! Vi hör av oss så snart vi kan.</p>
      ) : state === 'mailed' ? (
        <p role="status">Mejlet till {BRAND.email} har öppnats i ditt mejlprogram. Skicka det, så når det oss.</p>
      ) : (
        <div className="pa-form">
          <p>I dag ingår 10 bankbetalningar i månaden. Berätta hur många ni behöver, så hör vi av oss.</p>
          <Field label="Betalningar i månaden som ni behöver">
            <input className="pa-input" inputMode="numeric" value={count} placeholder="t.ex. 40" onChange={(e) => setCount(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Meddelande (valfritt)">
            <textarea className="pa-textarea" value={msg} placeholder="Till exempel vad betalningarna gäller" onChange={(e) => setMsg(e.target.value)} />
          </Field>
          {state === 'failed' && <p className="pa-err">Kunde inte skicka. Försök igen.</p>}
        </div>
      )}
    </Dialog>
  )
}

// ---------------------------------------------------------------- Bank

const POPULAR = ['Swedbank', 'SEB', 'Nordea', 'Handelsbanken', 'Danske Bank']
const OTHERS = ['Avanza', 'ICA Banken', 'Ikano Bank', 'Lunar', 'Länsförsäkringar', 'Marginalen Bank', 'Northmill', 'Resurs Bank', 'Skandiabanken', 'Sparbanken Syd', 'Svea Bank', 'Ålandsbanken']

export function BankingSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [adding, setAdding] = useKeptHere('ny-bank', false)
  const [kind, setKind] = useState<'business' | 'private'>('business')
  const [q, setQ] = useState('')
  const [connect, setConnect] = useState<string | null>(null)
  const [again, setAgain] = useState<string | null>(null)
  const [unlink, setUnlink] = useState<string | null>(null)
  const [openFold, setOpenFold] = useKeptHere('konton-synkas', false)
  const banks = [...(b.demo ? [{ bank: COMPANY.bank, at: '2024-01-09', rows: 0 }] : []), ...b.ov.banks].filter((x) => b.settings[`bank-off:${x.bank}`] !== true)
  const consent = (at: string) => (at.slice(0, 10) < '2026-01-01' ? '2027-03-09' : '2027-06-11')
  const balance = b.demo ? balanceAt(b, '1930', TODAY) : 0
  const match = (n: string) => !q.trim() || n.toLowerCase().includes(q.trim().toLowerCase())
  const pick = (bank: string) => {
    if (banks.some((x) => x.bank === bank)) setAgain(bank)
    else setConnect(bank)
  }
  return (
    <>
      <SGroup label="Dina bankkopplingar">
        {banks.length === 0 ? (
          <p className="pa-srow-note pa-sgap">Ingen bank är kopplad än.</p>
        ) : (
          banks.map((x) => (
            <div key={x.bank} className="pa-bankline">
              <div className="pa-bankline-head">
                <span className="pa-bankline-who">
                  <span className="pa-strong">{x.bank}</span>
                  <span className="pa-muted">Aktiv</span>
                  <span className="pa-muted">Synkad {TODAY}</span>
                  <span className="pa-muted">Samtycke till {consent(x.at)}</span>
                </span>
                <span className="pa-bankline-acts">
                  <Btn kind="ghost" onClick={() => toast('Synkronisering klar', 'Banken skickade inga transaktioner för perioden. Syns transaktioner i banken som saknas här? Importera kontoutdraget som bankfil.')}>
                    Synka
                  </Btn>
                  <Menu
                    className="pa-btn is-ghost is-icon"
                    label={`Mer för ${x.bank}`}
                    align="end"
                    trigger={<Icon name="ellipsisHorizontal" />}
                    items={[
                      { label: 'Välj konton', onSelect: () => setOpenFold(true) },
                      { label: 'Förnya samtycke', onSelect: () => toast('Samtycket är förnyat', 'Det gäller i 180 dagar till.') },
                      'sep',
                      { heading: 'Förnya och logga in som' },
                      { label: 'Företagskonto', onSelect: () => setConnect(x.bank) },
                      { label: 'Privatkonto', onSelect: () => setConnect(x.bank) },
                      'sep',
                      { label: 'Importera bankfil', href: '/import?steg=bankfil' },
                      { label: 'Koppla från', danger: true, onSelect: () => setUnlink(x.bank) },
                    ]}
                  />
                </span>
              </div>
              <button type="button" className="pa-fold" aria-expanded={openFold} onClick={() => setOpenFold((v) => !v)}>
                <Icon name="chevronRight" className={cx('pa-i', openFold && 'is-open')} />1 av 1 konto synkas
              </button>
              {openFold && (
                <div className="pa-bankacct">
                  <span>
                    Företagskonto <span className="pa-muted pa-num">{IBAN}</span>
                  </span>
                  <span className="pa-muted">Nyss uppdaterat</span>
                  <span className="pa-num">{b.demo ? kr(balance) : '0 kr'}</span>
                </div>
              )}
            </div>
          ))
        )}
      </SGroup>
      {!adding ? (
        <div className="pa-sactions is-start">
          <Btn icon="plus" onClick={() => setAdding(true)}>
            {banks.length ? 'Anslut en bank till' : 'Anslut en bank'}
          </Btn>
        </div>
      ) : (
        <SGroup
          label="Anslut ny bank"
          help={
            <>
              <p>Välj din bank nedan för att koppla ditt konto via PSD2.</p>
              <p>Anslutningen görs för det bolag som är aktivt just nu. Byt bolag först om du vill ansluta banken åt ett annat bolag.</p>
              <p className="pa-strong">Om bankintegration (PSD2)</p>
              <p>Automatisk import av transaktioner via PSD2 open banking. Samtycket gäller i 90 dagar och behöver sedan förnyas.</p>
              <p>Vi använder säker bankintegration (PSD2). Vi kan endast läsa transaktioner, aldrig flytta pengar. Du kan också importera transaktioner manuellt via bankfiler på importsidan.</p>
            </>
          }
        >
          <SRow label="Kontotyp" help="Välj Privatkonto om du använder ditt personliga bankkonto för din verksamhet (vanligt för enskild firma).">
            <div className="pa-seg" role="group" aria-label="Kontotyp">
              {(
                [
                  ['business', 'Företagskonto'],
                  ['private', 'Privatkonto'],
                ] as const
              ).map(([v, label]) => (
                <button key={v} type="button" aria-pressed={kind === v} onClick={() => setKind(v)}>
                  {label}
                </button>
              ))}
            </div>
          </SRow>
          <p className="pa-srow-note pa-sgap">Anslutningen görs för {b.name}.</p>
          <div className="pa-search pa-banksearch">
            <Icon name="magnifyingGlass" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sök efter din bank..." aria-label="Sök efter din bank" />
          </div>
          {[
            ['Populära banker', POPULAR],
            ['Alla banker', [...POPULAR, ...OTHERS].sort((x, y) => x.localeCompare(y, 'sv'))],
          ].map(([head, list]) => {
            const shown = (list as string[]).filter(match)
            if (!shown.length) return null
            return (
              <div key={head as string} className="pa-banklist">
                <p className="pa-banklist-head">{head as string}</p>
                {shown.map((n) => (
                  <button key={n} type="button" className="pa-bankpick" onClick={() => pick(n)}>
                    <span className="pa-conn-tile pa-bank-tile">{n[0]}</span>
                    <span>{n}</span>
                    <Icon name="chevronRight" />
                  </button>
                ))}
              </div>
            )
          })}
          <div className="pa-sactions is-start">
            <Btn kind="ghost" onClick={() => setAdding(false)}>Avbryt</Btn>
          </div>
        </SGroup>
      )}
      <BankConnect open={connect !== null} bank={connect ?? undefined} onClose={() => { setConnect(null); setAdding(false) }} />
      <Dialog
        open={again !== null}
        onClose={() => setAgain(null)}
        title={`Du har redan en koppling till ${again ?? ''}`}
        foot={
          <>
            <Btn onClick={() => { const x = again; setAgain(null); if (x) setConnect(x) }}>Anslut som ny</Btn>
            <Btn kind="primary" onClick={() => { setAgain(null); setAdding(false); toast('Samtycket är förnyat', 'Det gäller i 180 dagar till.') }}>
              Förnya kopplingen
            </Btn>
          </>
        }
      >
        <p>Förnya den i stället? Då behåller kontona sin historik och du undviker dubbletter av transaktioner. Anslut som ny bara om det gäller en annan inloggning på samma bank.</p>
      </Dialog>
      <Dialog
        open={unlink !== null}
        onClose={() => setUnlink(null)}
        title="Koppla bort bank?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setUnlink(null)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                if (unlink) act.setSetting(`bank-off:${unlink}`, true)
                setUnlink(null)
                toast('Bank bortkopplad', 'Bankanslutningen och PSD2-samtycket har återkallats')
              }}
            >
              Koppla bort
            </Btn>
          </>
        }
      >
        <p>PSD2-samtycket kommer återkallas. Befintliga transaktioner påverkas inte.</p>
      </Dialog>
    </>
  )
}


// Inställningar: every section the area's sidebar lists, as rows of label, hint and control. A
// change is kept (localStorage) like everything else. Återställ demo starts the stand-in over.
import { useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { Icon } from '../icons'
import { COMPANY, OPEN_YEAR, TODAY } from '../model'
import { useStore, type Books } from '../store'
import { SETTINGS } from '../nav'
import { BankConnect } from '../dialogs'
import { Badge, Btn, Dialog, Field, Help, KV, Page, Section, Seg, Switch, Table, copyText, useKeptHere, useQuery, useToast } from '../ui'
import { inboxAddressOf } from './documents'
import { SGroup, SRow } from './setkit'
import { AnpassaSection, CollectionsSection, CompanySection, InviteAction, MembersSection, ResetDialog, SendingSection } from './set-company'
import { InvoicingSection, PreviewAction } from './set-invoicing'
import { HelpSection } from './set-help'
import { BookkeepingSection, FiscalYearsSection, SalarySection, TaxSection, TemplatesSection } from './set-books'
import { AccountSection, BankPaymentsSection, BankingSection, DataSharingSection, MAIL_INTRO, MailSection, PeppolSection, SecuritySection, WhatsAppSection } from './set-you'
import { GoogleMark } from './signup'
import { BilloAction, BilloDialog, KIVRA_PENDING, KivraAction, WhatsAppMark } from './mailboxes'
import { dateText, kr } from '../format'
import { NAME as BRAND_NAME } from '../../brand-core'

type Row =
  | { kind: 'text'; key: string; label: string; hint?: string; def: string; disabled?: boolean }
  | { kind: 'switch'; key: string; label: string; hint?: string; def: boolean }
  | { kind: 'select'; key: string; label: string; hint?: string; def: string; options: string[] }
  | { kind: 'static'; label: string; hint?: string; value: ReactNode }
  | { kind: 'action'; label: string; hint?: string; button: string; run: () => void; danger?: boolean }

/** Rows of the older sections (Attest, Skatteverket) in the app's settings language: each hint is
 *  behind the row's "?", as every explanation in the app's settings. */
function SetRows({ rows }: { rows: Row[] }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  return (
    <div>
      {rows.map((r, i) => {
        const val = 'key' in r ? b.settings[r.key] : undefined
        let ctl: ReactNode
        if (r.kind === 'text')
          ctl = (
            <input
              className="pa-input"
              defaultValue={(val as string | undefined) ?? r.def}
              disabled={r.disabled}
              aria-label={r.label}
              onBlur={(e) => {
                if (e.target.value !== ((val as string | undefined) ?? r.def)) {
                  act.setSetting(r.key, e.target.value)
                  toast(`${r.label} är sparat`)
                }
              }}
            />
          )
        else if (r.kind === 'switch')
          ctl = (
            <Switch
              on={(val as boolean | undefined) ?? r.def}
              label={r.label}
              onChange={(v) => {
                act.setSetting(r.key, v)
                toast(`${r.label}: ${v ? 'på' : 'av'}`)
              }}
            />
          )
        else if (r.kind === 'select')
          ctl = (
            <select
              className="pa-select"
              value={(val as string | undefined) ?? r.def}
              aria-label={r.label}
              onChange={(e) => {
                act.setSetting(r.key, e.target.value)
                toast(`${r.label}: ${e.target.value}`)
              }}
            >
              {r.options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          )
        else if (r.kind === 'static') ctl = <span className="pa-srow-end">{r.value}</span>
        else
          ctl = (
            <span className="pa-srow-end">
              <Btn kind={r.danger ? 'danger' : 'outline'} onClick={r.run}>{r.button}</Btn>
            </span>
          )
        return (
          <SRow key={i} label={r.label} help={r.hint} borderless={i === rows.length - 1}>
            {ctl}
          </SRow>
        )
      })}
    </div>
  )
}

function Group({ title, rows }: { title?: string; rows: Row[] }) {
  return (
    <SGroup label={title}>
      <SetRows rows={rows} />
    </SGroup>
  )
}

/** The app's Attest per leverantör (#5074): a supplier's invoices always need attest, or never,
 * whatever the amount; a supplier not listed follows the amount above. Off with attest itself. */
function SupplierAttest() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const on = (b.settings['att-on'] as boolean | undefined) ?? true
  const ruleOf = (id: string) => b.settings[`att-sup-${id}`]
  const rows = b.suppliers.filter((x) => ruleOf(x.id) === 'always' || ruleOf(x.id) === 'never')
  const addable = b.suppliers.filter((x) => !rows.includes(x))
  const ruleText = (r: string) => (r === 'never' ? 'Aldrig attest' : 'Alltid attest')
  return (
    <SGroup label="Attest per leverantör" help="Fakturor från en viss leverantör kan alltid behöva attest, oavsett belopp, eller aldrig behöva det. En leverantör som inte står här följer beloppet ovan.">
      {rows.map((x) => (
        <SRow key={x.id} label={x.name}>
          <select
            className="pa-select"
            value={String(ruleOf(x.id))}
            disabled={!on}
            style={on ? undefined : { opacity: 0.5 }}
            aria-label={`Attest för ${x.name}`}
            onChange={(e) => {
              act.setSetting(`att-sup-${x.id}`, e.target.value)
              toast(`Attest för ${x.name}: ${ruleText(e.target.value)}`)
            }}
          >
            <option value="always">Alltid attest</option>
            <option value="never">Aldrig attest</option>
          </select>
          <Btn
            kind="ghost"
            size="icon"
            icon="xMark"
            title={`Ta bort regeln för ${x.name}`}
            disabled={!on}
            onClick={() => {
              act.setSetting(`att-sup-${x.id}`, '')
              toast(`Regeln för ${x.name} är borttagen`, 'Leverantören följer beloppet ovan.')
            }}
          />
        </SRow>
      ))}
      <SRow label="Lägg till leverantör" help="Välj Alltid attest för en leverantör vars fakturor ska granskas även när beloppet är litet, och Aldrig attest för en återkommande faktura som betalas direkt." borderless>
        {b.suppliers.length === 0 ? (
          <span className="pa-srow-note">Företaget har inga leverantörer ännu.</span>
        ) : (
          <select
            className="pa-select"
            value=""
            disabled={!on || addable.length === 0}
            style={on && addable.length ? undefined : { opacity: 0.5 }}
            aria-label="Välj leverantör"
            onChange={(e) => {
              const x = b.suppliers.find((y) => y.id === e.target.value)
              if (!x) return
              act.setSetting(`att-sup-${x.id}`, 'always')
              toast(`Attest för ${x.name}: Alltid attest`, 'Välj Aldrig attest i listan om fakturorna ska betalas utan attest.')
            }}
          >
            <option value="">Välj leverantör</option>
            {addable.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        )}
      </SRow>
    </SGroup>
  )
}

/** The app's section intros (settings_intro), shown behind the "?" after the title. */
const INTRO: Record<string, ReactNode> = {
  account: 'Dina personliga uppgifter och din säkerhet. Gäller dig, inte företaget.',
  billing: 'Varje företag har sitt eget abonnemang.',
  company: 'Uppgifterna visas på fakturor, i e-post och i filer till myndigheter.',
  bookkeeping: 'Regelverk, metod och serier. Det mesta sätts en gång.',
  tax: 'Styr momsdeklarationen, arbetsgivardeklarationen och vilka datum som bevakas.',
  salary: 'Standarder för lönekörningen. Skattetabell och semester ställs in per anställd.',
  invoicing: 'Nummer, villkor och utseende på dina fakturor.',
  templates: 'Återanvändbara konteringar och mönster som lärts in från din bokföring.',
  banking: `Transaktioner hämtas automatiskt. ${BRAND_NAME} kan bara läsa, aldrig flytta pengar.`,
  whatsapp: 'Koppla ditt mobilnummer och skicka kvitton, fakturor och avtal som foto eller PDF direkt i WhatsApp.',
  security: 'Hur du loggar in och hur länge du förblir inloggad. Gäller dig, inte företaget.',
  members: 'Vilka som har tillgång till företaget och vad de får göra.',
  'fiscal-years': 'Alla räkenskapsår på ett ställe: startmånaden, det första räkenskapsåret och listan med år.',
  sending: 'Vem fakturamejlen kommer från, vart svar och kopior går och vad mejlen säger.',
  connections: 'Allt som hämtar eller skickar data åt dig: banken, Skatteverket, e-faktura, digitala brevlådor, WhatsApp, betalningar och webshoppar.',
  skatteverket: `Moms, arbetsgivardeklaration och skattekonto går direkt till och från Skatteverket när ${BRAND_NAME} är ombud för företaget.`,
  peppol: 'Ta emot leverantörsfakturor som e-faktura. De hamnar i Underlag.',
  'bank-payments': 'Företagsverifieringen hos betalningsleverantören och de konton betalningar kan lämna.',
  attest: 'Vem som attesterar leverantörsfakturor, i vilken ordning och från vilket belopp, och vem som ersätter den som är borta. En faktura som behöver attest betalas inte förrän den är attesterad.',
  mail: MAIL_INTRO,
  // No settings_intro of their own: the page's own intro is behind the "?" instead.
  anpassa: `Välj vilka delar av ${BRAND_NAME} företaget använder. Det du stänger av försvinner ur menyn och ur agentens verktyg. Inget raderas: det som redan finns ligger kvar, och det som fortfarande är öppet fungerar tills det är klart. Du kan slå på allt igen här.`,
  collections: 'Inget skickas till en kund förrän du har valt det för fakturan. Därefter sköter inkassobolaget påminnelser och inkassokrav. Du godkänner innan ett inkassokrav skickas och innan ett ärende går till Kronofogden.',
  help: 'Förklaringar av skatte- och bokföringstermer på ren svenska.',
  'data-sharing': `Företagets val om AI och om vad ${BRAND_NAME} får göra med företagets uppgifter. Varje ändring sparas med vem som gjorde den och när, och syns i behandlingshistoriken.`,
}

export function SettingsPage() {
  const params = useParams<{ slug?: string }>()
  const slug = params.slug ?? 'company'
  const sec = SETTINGS.find((s) => s.slug === slug) ?? SETTINGS[0]
  const parent = sec.parent ? { label: 'Kopplingar', href: '/settings/connections' } : undefined
  // As the app's settings top bar: the group before the title when it is another word than the title.
  const group = !parent && sec.group !== sec.label && sec.group !== 'Demo' ? sec.group : undefined
  return (
    <Page title={sec.label} parent={parent} group={group} help={INTRO[sec.slug]} actions={<SectionAction slug={sec.slug} />}>
      <div className="pa-setcol">
        <SettingsPicker current={sec.parent ?? sec.slug} />
        <div>
          <SectionBody slug={sec.slug} />
        </div>
      </div>
    </Page>
  )
}

/**
 * On a phone, where there is no sidebar, the sections are a grouped picker on top of the page, as
 * the app's SettingsRail display="select"; a page under Kopplingar shows Kopplingar.
 */
function SettingsPicker({ current }: { current: string }) {
  const [, navigate] = useLocation()
  const groups: { label: string; items: typeof SETTINGS }[] = []
  for (const s of SETTINGS) {
    if (s.parent) continue
    const g = groups.find((x) => x.label === s.group)
    if (g) g.items.push(s)
    else groups.push({ label: s.group, items: [s] })
  }
  return (
    <select className="pa-select pa-setpick" value={current} aria-label="Inställningar" onChange={(e) => navigate(`/settings/${e.target.value}`)}>
      {groups.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.items.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}

/** The section's own button in the top bar, where the app has one. */
function SectionAction({ slug }: { slug: string }) {
  if (slug === 'company') return <Btn size="tb" icon="plus" href="/kom-igang">Lägg till företag</Btn>
  if (slug === 'members') return <InviteAction />
  if (slug === 'invoicing') return <PreviewAction />
  return null
}

function SectionBody({ slug }: { slug: string }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [bank, setBank] = useState(false)
  const [invite, setInvite] = useState(false)
  const [reset, setReset] = useState(false)
  const [redo, setRedo] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('Medlem')
  const s = b.settings
  const nextInvoice = Math.max(1000, ...b.invoices.map((i) => i.no ?? 0)) + 1
  const connected = (key: string) => s[key] === true
  switch (slug) {
    case 'company':
      return <CompanySection />
    case 'anpassa':
      return <AnpassaSection />
    case 'members':
      return <MembersSection />
    case 'billing':
      return <Billing />
    case 'bookkeeping':
      return <BookkeepingSection />
    case 'fiscal-years':
      return <FiscalYearsSection />
    case 'tax':
      return <TaxSection />
    case 'salary':
      return <SalarySection />
    case 'attest':
      return (
        <>
          <Group
            rows={[
              { kind: 'switch', key: 'att-on', label: 'Attest krävs för leverantörsfakturor', def: true },
              { kind: 'select', key: 'att-limit', label: 'Från belopp', def: '5000 kr', options: ['0 kr', '5000 kr', '10,000 kr', '25,000 kr'] },
              { kind: 'select', key: 'att-who', label: 'Attestant', def: b.user.name, options: [...new Set([b.user.name, ...(b.demo ? ['Sara Lind', 'Johan Ek'] : [])])] },
            ]}
          />
          <SupplierAttest />
        </>
      )
    case 'templates':
      return <TemplatesSection />
    case 'invoicing':
      return <InvoicingSection />
    case 'sending':
      return <SendingSection />
    case 'collections':
      return <CollectionsSection />
    case 'connections':
      return <ConnectionsSection />
    case 'data-sharing':
      return <DataSharingSection />
    case 'account':
      return <AccountSection />
    case 'security':
      return <SecuritySection />
    case 'help':
      return <HelpSection />
    case 'demo':
      return (
        <div className="pa-stack">
          <p>Demoföretaget är påhittat. Allt du har gjort här (godkända förslag, fakturor, uppladdade filer, egna företag) sparas bara i den här webbläsaren.</p>
          <div>
            <Btn kind="danger" icon="arrowPath" onClick={() => setReset(true)}>Återställ demo</Btn>
          </div>
          <ResetDialog open={reset} onClose={() => setReset(false)} />
        </div>
      )
    case 'banking':
      return <BankingSection />
    case 'bank-payments':
      return <BankPaymentsSection />
    case 'skatteverket': {
      // As the app's Skatteverket settings: the ombud fetches the tax account and the VAT status
      // without a login; BankID is only for sending a declaration yourself.
      const ombud = b.demo || !!b.steps['skv-ombud']
      const bankid = b.demo || !!b.steps.skv
      const state = ombud ? <Badge tone="ok">Klart</Badge> : <Badge>Inte utsett</Badge>
      return (
        <>
          <SGroup label="Ombud för företaget" help={`Utse ${BRAND_NAME} som ombud hos Skatteverket, så hämtas skattekontot och kvittenserna utan att någon loggar in med BankID igen. Det gäller aktiebolag lika väl som enskild firma.`}>
            <SetRows
              rows={[
                { kind: 'static', label: 'Skattekonto, bara läsbehörighet', value: state },
                { kind: 'static', label: 'Momsdeklaration, ombud', value: state },
                {
                  kind: 'action',
                  label: `Utse ${BRAND_NAME} som ombud`,
                  hint: 'Öppnar Skatteverkets e-tjänst med företaget och rollerna förvalda. Firmatecknaren, i enskild firma ägaren, signerar där med BankID. Länken gäller i tre veckor.',
                  button: ombud ? 'Kontrollera igen' : 'Utse ombud',
                  run: () => {
                    if (ombud) return toast(`${BRAND_NAME} är redan ombud`, 'Skatteverket svarar Klart för båda behörigheterna.')
                    act.step('skv-ombud')
                    toast('Ombudet är utsett', 'Skattekontot hämtas varje timme från och med nu.')
                  },
                },
              ]}
            />
          </SGroup>
          <SGroup label="Signera deklarationer">
            <SetRows
              rows={[
                bankid
                  ? { kind: 'static', label: 'BankID', hint: 'Du loggar in med BankID när du skickar moms eller AGI.', value: <Badge tone="ok">Ansluten</Badge> }
                  : { kind: 'action', label: 'BankID', hint: 'Du loggar in med BankID när du skickar moms eller AGI.', button: 'Anslut med BankID', run: () => { act.step('skv'); toast('Skatteverket är anslutet', 'Godkänn alla behörigheter, så går moms och AGI att skicka härifrån.') } },
              ]}
            />
          </SGroup>
        </>
      )
    }
    case 'peppol':
      return <PeppolSection />
    case 'mail':
      return <MailSection />
    case 'whatsapp':
      return <WhatsAppSection />
    default:
      return <p className="pa-muted">Den här inställningen finns under Företagsuppgifter.</p>
  }
}

// ---------------------------------------------------------------- Kopplingar

/**
 * One connection, as the app's row: a 28 px tile with its mark, the name and the first sentence of
 * its help under it; then the state, which takes the room left of the button, and the button.
 */
function ConnRow({ mark, name, help, state, tone, children }: { mark: ReactNode; name: string; help: string; state?: string | null; tone?: 'on' | 'attn'; children: ReactNode }) {
  return (
    <div className="pa-setrow pa-connrow">
      <div className="pa-conn-label">
        <span className="pa-conn-tile">{mark}</span>
        <span className="pa-conn-text">
          <span className="pa-setrow-label">{name}</span>
          <span className="pa-setrow-hint">{help}</span>
        </span>
      </div>
      <div className="pa-setrow-ctl pa-conn-ctl">
        {state ? <span className={`pa-conn-state${tone === 'on' ? ' is-on' : tone === 'attn' ? ' is-attn' : ''}`}>{state}</span> : <span className="pa-conn-state" />}
        <span className="pa-conn-end">{children}</span>
      </div>
    </div>
  )
}

/** The button a row ends with: Hantera when connected, Koppla when not, Öppna when the state is not read here. */
const connBtn = (href: string, connected: boolean | null) => (
  <Btn href={href}>{connected === null ? 'Öppna' : connected ? 'Hantera' : 'Koppla'}</Btn>
)

/**
 * Inställningar › Kopplingar as the app's ConnectionsSettingsContent: every connection that fetches or
 * sends data for the company, in three groups, each row leading to the page that manages it. Kivra and
 * Billo, which have no page of their own, connect in the row. Kassasystem and Kortköp are left out, as
 * the app leaves them out of a demo company, and so are the web shops, which need their extensions.
 */
function ConnectionsSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const s = b.settings
  const on = (key: string) => s[key] === true
  const [billo, setBillo] = useState(false)
  const address = inboxAddressOf(b)
  const linked = [...(b.demo ? [COMPANY.bank] : []), ...b.ov.banks.map((x) => x.bank)].filter((x) => s[`bank-off:${x}`] !== true)
  const bank = b.bankConnected && linked.length ? linked[0] : null
  const skv = b.demo || !!b.steps.skv
  const kivra = s['conn-kivra']
  const agency = ((s['col-agency'] as string | undefined) ?? 'Inget valt') !== 'Inget valt'
  return (
    <div className="pa-stack">
      <section>
        <h2 className="pa-h3 pa-conn-group">Bank och myndigheter</h2>
        <ConnRow mark={<Icon name="buildingLibrary" />} name="Bank" help="Transaktionerna hämtas automatiskt via PSD2." state={bank ? `${bank} · ansluten` : 'Inte kopplad'} tone={bank ? 'on' : undefined}>
          {connBtn('/settings/banking', !!bank)}
        </ConnRow>
        <ConnRow mark={<Icon name="buildingLibrary" />} name="Skatteverket" help="Moms och arbetsgivardeklaration skickas in direkt, och skattekontot hämtas." state={skv ? 'Ansluten' : 'Inte kopplad'} tone={skv ? 'on' : undefined}>
          {connBtn('/settings/skatteverket', skv)}
        </ConnRow>
        <ConnRow mark={<Icon name="buildingLibrary" />} name="Betalningar via banken" help="Leverantörsfakturor betalas direkt från företagets konto och signeras med BankID.">
          {connBtn('/settings/bank-payments', null)}
        </ConnRow>
      </section>
      <section>
        <h2 className="pa-h3 pa-conn-group">Underlag</h2>
        <div className="pa-setrow pa-connrow">
          <div className="pa-conn-label">
            <span className="pa-conn-tile"><Icon name="envelope" /></span>
            <span className="pa-conn-text">
              <span className="pa-setrow-label">Inkorgsadress</span>
              <span className="pa-setrow-hint">Vidarebefordra kvitton och fakturor hit, för hand eller med en regel i din mejl, så hamnar de i dokumentinkorgen.</span>
            </span>
          </div>
          <div className="pa-setrow-ctl pa-conn-ctl">
            <input className="pa-input pa-conn-address" readOnly value={address} aria-label="Inkorgsadress" onFocus={(e) => e.currentTarget.select()} />
            <span className="pa-conn-end">
              <Btn
                size="icon"
                icon="clipboardDocument"
                title="Kopiera inkorgsadressen"
                onClick={async () => {
                  const ok = await copyText(address)
                  toast(ok ? 'Adressen är kopierad' : 'Markera adressen och kopiera den')
                }}
              />
              <Btn href="/inkorg">Öppna</Btn>
            </span>
          </div>
        </div>
        <ConnRow mark={<span className="pa-conn-letter">P</span>} name="E-faktura via Peppol" help="Skicka fakturor som e-faktura till kunder, och ta emot e-fakturor från leverantörer till ert organisationsnummer." state={on('conn-peppol') ? 'Mottagning på' : 'Inte kopplad'} tone={on('conn-peppol') ? 'on' : undefined}>
          {connBtn('/settings/peppol', on('conn-peppol'))}
        </ConnRow>
        <ConnRow mark={<WhatsAppMark />} name="WhatsApp" help="Skicka kvitton och fakturor som foto eller PDF direkt i WhatsApp.">
          {connBtn('/settings/whatsapp', null)}
        </ConnRow>
        <ConnRow mark={<GoogleMark bare />} name="Gmail" help="Kvitton till köp som saknar underlag letas upp i din mejl." state={on('conn-mail') ? '1 brevlåda kopplad' : 'Inte kopplad'} tone={on('conn-mail') ? 'on' : undefined}>
          {connBtn('/settings/mail', on('conn-mail'))}
        </ConnRow>
        <ConnRow mark={<Icon name="envelope" />} name="Billo" help="Fakturor och brev till Billos brevlåda för företag." state={on('conn-billo') ? 'Ansluten' : 'Inte kopplad'} tone={on('conn-billo') ? 'on' : undefined}>
          <BilloAction onCreate={() => setBillo(true)} />
        </ConnRow>
        <ConnRow
          mark={<Icon name="envelope" />}
          name="Kivra"
          help="Fakturor som företaget får i Kivra."
          state={kivra === true ? 'Ansluten' : kivra === 'pending' ? KIVRA_PENDING : 'Inte kopplad'}
          tone={kivra === true ? 'on' : kivra === 'pending' ? 'attn' : undefined}
        >
          <KivraAction />
        </ConnRow>
      </section>
      <section>
        <h2 className="pa-h3 pa-conn-group">Betalningar och webshop</h2>
        <ConnRow mark={<Icon name="banknotes" />} name="Påminnelser och inkasso" help="Påminnelser och inkassokrav via ett inkassobolag, för fakturor du väljer." state={agency ? 'Aktiverat' : 'Inte kopplad'} tone={agency ? 'on' : undefined}>
          {connBtn('/settings/collections', agency)}
        </ConnRow>
      </section>
      <BilloDialog open={billo} onClose={() => setBillo(false)} />
    </div>
  )
}

/** The list prices, as the app's (components/settings/billing-plans.ts) and the site's /priser: 249 kr a
 *  month, or 2388 kr a year (199 kr a month), exkl. moms. */
const PLAN = {
  monthly: { ex: 249, period: 'mån' },
  yearly: { ex: 2388, period: 'år' },
} as const
/** An amount with öre when it has them (311,25 kr), else as every other amount (2985 kr). */
const krOre = (n: number) => (Number.isInteger(n) ? kr(n) : `${n.toFixed(2).replace('.', ',')} kr`).replace(' ', '\u00a0')
const incVat = (ex: number) => Math.round(ex * 125) / 100

function CheckItem({ label, gloss }: { label: string; gloss?: string }) {
  return (
    <li className="pa-bill-check">
      <Icon name="check" />
      <span>
        {label}
        {gloss && <span className="pa-bill-check-gloss">{gloss}</span>}
      </span>
    </li>
  )
}

/**
 * Abonnemang as the app's page for a paying company (BillingSettingsContent): Plan, Användning and
 * Kvitton. Plan is one row with the subscription's price, what it is billed and the next charge, and
 * Hantera abonnemang; Jämför planer opens the two plan cards. The prices are the app's list prices.
 */
function Billing() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const [manage, setManage] = useState(false)
  const [comparing, setComparing] = useKeptHere('jämför', false)
  const tab = q.get('flik') ?? 'plan'
  // Billed yearly unless the visitor switched to monthly (Hantera abonnemang).
  const plan = b.settings['bill-yearly'] === false ? 'monthly' : 'yearly'
  const price = PLAN[plan]
  const note =
    plan === 'yearly'
      ? `exkl. moms · ${krOre(incVat(price.ex))} inkl. · motsvarar ${kr(Math.floor(price.ex / 12)).replace(' ', '\u00a0')}/mån`
      : `exkl. moms · ${krOre(incVat(price.ex))} inkl.`
  const nextCharge = dateText(`${OPEN_YEAR + 1}-01-01`)
  const receipts =
    plan === 'yearly'
      ? [0, 1, 2].map((i) => ({ date: `${OPEN_YEAR - i}-01-01`, what: 'Abonnemang, ett år', amount: incVat(PLAN.yearly.ex) }))
      : Array.from({ length: 6 }, (_, i) => ({ date: `${OPEN_YEAR}-${String(12 - i).padStart(2, '0')}-01`, what: 'Abonnemang, en månad', amount: incVat(PLAN.monthly.ex) }))
  return (
    <div className="pa-stack">
      <Seg
        label="Visa"
        items={[
          { id: 'plan', label: 'Plan' },
          { id: 'anvandning', label: 'Användning' },
          { id: 'kvitton', label: 'Kvitton' },
        ]}
        value={tab}
        onChange={(v) => setQ('flik', v === 'plan' ? null : v)}
      />
      {tab === 'plan' && (
        <div>
          <div className="pa-setrow pa-bill-row">
            <div className="pa-srow-label">
              <span>Abonnemang</span>
              <Help>Byt kort, byt plan eller säg upp.</Help>
            </div>
            <div className="pa-setrow-ctl pa-conn-ctl pa-bill-ctl">
              <span className="pa-bill-price">
                {kr(price.ex)} / {price.period}
              </span>
              <span className="pa-conn-end">
                <Btn onClick={() => setManage(true)}>Hantera abonnemang</Btn>
              </span>
              <span className="pa-bill-note">{note}</span>
              <span className="pa-bill-note">Nästa dragning sker {nextCharge}.</span>
            </div>
          </div>
          <button type="button" className="pa-bill-compare" aria-expanded={comparing} onClick={() => setComparing((v) => !v)}>
            Jämför planer
            <Icon name="chevronDown" className={comparing ? 'pa-i is-open' : 'pa-i'} />
          </button>
          {comparing && (
            <div className="pa-bill-cards-wrap">
              <div className="pa-bill-cards">
                <section className="pa-bill-card">
                  <div className="pa-bill-card-head">
                    <h3>Utan abonnemang</h3>
                  </div>
                  <p className="pa-bill-amount">
                    0 kr<span> / mån</span>
                  </p>
                  <p className="pa-bill-lead">Det du behöver för att föra bok själv.</p>
                  <hr />
                  <ul>
                    {['Bokföring och verifikationer', 'Kund- och leverantörsfakturor', 'Lön och lönebesked', 'Rapporter, moms och SIE-export', 'Bokslut och årsredovisning (K2)'].map((x) => (
                      <CheckItem key={x} label={x} />
                    ))}
                    <CheckItem label="Koppla din AI via MCP" gloss="Claude, ChatGPT med flera." />
                    <CheckItem label="Allt sparas i sju år" gloss="Enligt bokföringslagen, oavsett abonnemang." />
                  </ul>
                </section>
                <section className="pa-bill-card is-current">
                  <div className="pa-bill-card-head">
                    <h3>Abonnemang</h3>
                    <Badge tone="outline">Din plan</Badge>
                  </div>
                  <p className="pa-bill-amount">
                    {kr(price.ex)}
                    <span> / {price.period}</span>
                  </p>
                  <p className="pa-bill-lead">{note}</p>
                  <hr />
                  <ul>
                    <CheckItem label="Allt som ingår utan abonnemang" gloss="bokföring, fakturor, lön, årsredovisning och MCP" />
                    <CheckItem label="Bankkoppling" gloss="transaktionerna hämtas av sig själva" />
                    <CheckItem label="Betalningar via banken" gloss="leverantörsfakturor och inbetalningar till skattekontot, från företagets eget konto" />
                    <CheckItem label="Skatteverket" gloss="momsdeklaration och arbetsgivardeklaration (AGI) skickas in direkt" />
                    <CheckItem label="E-postutskick utan gräns" gloss="fakturor, påminnelser och lönebesked" />
                    <CheckItem label="Betalningar och webshop" gloss="betallänkar, Stripe, WooCommerce, Shopify och kortläsaren Zettle" />
                    <CheckItem label="Påminnelser och inkasso" gloss="påminnelser och inkassokrav via inkassobolaget" />
                  </ul>
                </section>
              </div>
              <p className="pa-xs pa-muted">Utan abonnemang pausas bara de externa kopplingarna. Allt annat finns kvar.</p>
            </div>
          )}
        </div>
      )}
      {tab === 'anvandning' && (
        <Table
          rows={[
            { s: 'Bankkoppling', u: '1 bank', i: 'Ingår' },
            { s: 'Fakturor via e-post', u: `${b.invoices.filter((x) => x.date >= `${OPEN_YEAR}-12-01`).length} i december`, i: 'Ingår, utan gräns' },
            { s: 'Agentens förslag', u: `${b.proposals.length} i december`, i: 'Ingår' },
          ]}
          rowKey={(r) => r.s}
          cols={[
            { key: 's', label: 'Tjänst', cell: (r) => <span style={{ color: 'var(--pa-strong)' }}>{r.s}</span>, phone: 'title' },
            { key: 'u', label: 'Använt', cell: (r) => r.u, phone: 'sub' },
            { key: 'i', label: 'Ingår', cell: (r) => r.i, phone: 'sub' },
          ]}
        />
      )}
      {tab === 'kvitton' && (
        <Table
          rows={receipts}
          rowKey={(r) => r.date}
          cols={[
            { key: 'd', label: 'Datum', cell: (r) => r.date, phone: 'sub' },
            { key: 't', label: 'Beskrivning', cell: (r) => <span style={{ color: 'var(--pa-strong)' }}>{r.what}</span>, phone: 'title' },
            { key: 'a', label: 'Belopp', align: 'r', cell: (r) => krOre(r.amount), phone: 'amount' },
            { key: 's', label: 'Status', cell: () => <span className="pa-muted">Betald</span>, phone: 'sub' },
          ]}
        />
      )}
      <Dialog open={manage} onClose={() => setManage(false)} title="Hantera abonnemang">
        <div style={{ display: 'grid', gap: 10 }}>
          <button
            type="button"
            className="pa-radio"
            data-on={plan === 'monthly' ? '1' : '0'}
            onClick={() => {
              act.setSetting('bill-yearly', false)
              toast('Du betalar per månad', `${kr(PLAN.monthly.ex)} i månaden, exkl. moms.`)
            }}
          >
            <span className="pa-radio-dot" />
            <span>Månad · {kr(PLAN.monthly.ex)} / mån, exkl. moms</span>
          </button>
          <button
            type="button"
            className="pa-radio"
            data-on={plan === 'yearly' ? '1' : '0'}
            onClick={() => {
              act.setSetting('bill-yearly', true)
              toast('Du betalar per år', `${kr(PLAN.yearly.ex)} om året, exkl. moms. Motsvarar ${kr(Math.floor(PLAN.yearly.ex / 12))} i månaden.`)
            }}
          >
            <span className="pa-radio-dot" />
            <span>År · 2 mån gratis · {kr(PLAN.yearly.ex)} / år, exkl. moms</span>
          </button>
        </div>
      </Dialog>
    </div>
  )
}

export type { Books }

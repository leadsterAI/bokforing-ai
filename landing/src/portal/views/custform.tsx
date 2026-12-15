// The customer form, as the app's CustomerForm (components/customers/CustomerForm.tsx): Kundtyp, the
// number that type has (personnummer or organisationsnummer, and a VAT number for a foreign company),
// Namn, Kundnummer, Kontaktperson, E-post and Telefon, extra recipients of invoices, the address with
// its country, Betalningsvillkor, Fakturareferens, Märkning, Fakturaspråk and Anteckningar. Create
// (Ny kund from the list, Lägg till kund from an editor) and Redigera kund share it.
import type { ReactNode } from 'react'
import type { Customer, CustomerType, Delivery } from '../model'
import { Field, useToast } from '../ui'
import { cx } from '../format'
import COUNTRIES from './countries.json'

export const COUNTRY_LIST = COUNTRIES as [string, string, number][]
const LIST = COUNTRY_LIST
const EU = new Set(LIST.filter(([, , eu]) => eu).map(([code]) => code))
export const countryName = (code: string | undefined) => LIST.find(([c]) => c === (code || 'SE'))?.[1] ?? code ?? ''

export const CUSTOMER_TYPES: [CustomerType, string][] = [
  ['individual', 'Privatperson (Sverige)'],
  ['swedish_business', 'Svenskt företag eller organisation'],
  ['eu_business', 'EU-företag'],
  ['non_eu_business', 'Företag utanför EU'],
]

/** What the form holds while it is edited: every field as typed. */
export type CustForm = {
  type: CustomerType
  org: string
  vat: string
  name: string
  custNo: string
  contact: string
  email: string
  phone: string
  cc: string
  bcc: string
  street: string
  street2: string
  postal: string
  city: string
  country: string
  terms: string
  ref: string
  marking: string
  lang: 'sv' | 'en'
  notes: string
}
export type CustErrors = Partial<Record<keyof CustForm, string>>

export const newForm = (terms: number, name = ''): CustForm => ({
  type: 'swedish_business',
  org: '',
  vat: '',
  name,
  custNo: '',
  contact: '',
  email: '',
  phone: '',
  cc: '',
  bcc: '',
  street: '',
  street2: '',
  postal: '',
  city: '',
  country: 'SE',
  terms: String(terms),
  ref: '',
  marking: '',
  lang: 'sv',
  notes: '',
})

/** A customer's card as the form starts from it; the seeded customers show their number as Kundnummer. */
export const formOf = (c: Customer): CustForm => ({
  type: c.type ?? 'swedish_business',
  org: c.org,
  vat: c.vat ?? '',
  name: c.name,
  custNo: c.custNo ?? String(c.no),
  contact: c.contact ?? '',
  email: c.email,
  phone: c.phone ?? '',
  cc: (c.cc ?? []).join('\n'),
  bcc: (c.bcc ?? []).join('\n'),
  street: c.street ?? '',
  street2: c.street2 ?? '',
  postal: c.postal ?? '',
  city: c.city,
  country: c.country ?? 'SE',
  terms: String(c.terms),
  ref: c.ref,
  marking: c.marking ?? '',
  lang: c.lang ?? 'sv',
  notes: c.notes ?? '',
})

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const addresses = (s: string) =>
  s
    .split(/[\n,;]+/)
    .map((x) => x.trim())
    .filter(Boolean)
/** A Swedish personnummer as the app takes it: YYYYMMDD-XXXX or YYMMDD-XXXX, the dash optional. */
const PNR = /^(\d{2})?\d{6}[-+]?\d{4}$/
/** A number whose month part is a month: a personnummer, which a foreign company cannot have. */
function looksPersonal(org: string): boolean {
  const d = org.replace(/\D/g, '')
  if (d.length !== 10 && d.length !== 12) return false
  const ten = d.slice(-10)
  const month = Number(ten.slice(2, 4))
  return month >= 1 && month <= 12
}

/** The form's errors, in the app's words (the schema in CustomerForm and lib/vat/country-codes). */
export function validateCustomer(f: CustForm): CustErrors {
  const e: CustErrors = {}
  if (!f.name.trim()) e.name = 'Namn krävs'
  if (f.email.trim() && !EMAIL.test(f.email.trim())) e.email = 'Ogiltig e-postadress'
  if (f.type === 'individual' && f.org.trim() && !PNR.test(f.org.trim())) e.org = 'Ogiltigt personnummer'
  if ((f.type === 'eu_business' || f.type === 'non_eu_business') && looksPersonal(f.org))
    e.org = 'Numret ser ut som ett personnummer, vilket ett utländskt företag inte kan ha. Välj kundtypen Svenskt företag för en enskild firma, eller Privatperson för en privatperson.'
  if (f.custNo.trim().length > 32) e.custNo = 'Kundnumret får vara högst 32 tecken'
  if (f.contact.trim().length > 200) e.contact = 'Kontaktpersonen får vara högst 200 tecken'
  for (const k of ['cc', 'bcc'] as const) {
    const bad = addresses(f[k]).find((a) => !EMAIL.test(a))
    if (bad) e[k] = `Ogiltig e-postadress: ${bad}`
  }
  if (!e.cc && !e.bcc && addresses(f.cc).length + addresses(f.bcc).length > 19) e.bcc = 'Högst 19 extra mottagare är tillåtna totalt'
  const days = Number(f.terms)
  if (f.terms.trim() === '' || !Number.isInteger(days) || days < 0 || days > 365) e.terms = 'Ange betalningsvillkor i hela dagar, 0 till 365. 0 betyder betalning direkt.'
  else if (f.type === 'individual' && days > 50) e.terms = 'En faktura till en privatperson ska förfalla inom 50 dagar (konsumentkreditlagen). Ange högst 50 dagar.'
  const country = f.country || 'SE'
  if (f.type === 'swedish_business' && country !== 'SE') e.country = 'Ett svenskt företag måste ha landet Sverige. Välj kundtypen EU-företag eller Företag utanför EU för en utländsk kund.'
  else if (f.type === 'eu_business' && country === 'SE') e.country = 'Ett EU-företag kan inte ha landet Sverige. Välj kundens land, eller kundtypen Svenskt företag om kunden är svensk.'
  else if (f.type === 'eu_business' && !EU.has(country)) e.country = 'Ett EU-företag måste ha ett land inom EU, eller ett VAT-nummer registrerat i ett annat EU-land. Välj annars kundtypen Företag utanför EU.'
  else if (f.type === 'non_eu_business' && EU.has(country)) e.country = 'Ett företag utanför EU kan inte ha ett EU-land. Välj kundtypen EU-företag, eller Svenskt företag för Sverige.'
  else if (f.type === 'eu_business' && /^[A-Z]{2}/i.test(f.vat.trim()) && vatPrefix(country) !== f.vat.trim().slice(0, 2).toUpperCase())
    e.country = 'VAT-numrets landsprefix stämmer inte med kundens land.'
  if (f.ref.trim().length > 200) e.ref = 'Fakturareferensen får vara högst 200 tecken'
  if (f.marking.trim().length > 200) e.marking = 'Märkningen får vara högst 200 tecken'
  return e
}
/** Greece's VAT numbers start EL, every other EU country's with its code. */
const vatPrefix = (country: string) => (country === 'GR' ? 'EL' : country)

/** The card the form saves: a private person's leftover org.nr that is no personnummer is dropped. */
export function customerOf(f: CustForm): Omit<Customer, 'id' | 'no'> {
  const foreign = f.type === 'eu_business' || f.type === 'non_eu_business'
  const org = f.type === 'individual' && !PNR.test(f.org.trim()) ? '' : f.org.trim()
  return {
    type: f.type,
    org,
    vat: foreign ? f.vat.trim() || undefined : undefined,
    name: f.name.trim(),
    custNo: f.custNo.trim(),
    contact: f.contact.trim() || undefined,
    email: f.email.trim(),
    phone: f.phone.trim() || undefined,
    cc: addresses(f.cc),
    bcc: addresses(f.bcc),
    street: f.street.trim() || undefined,
    street2: f.street2.trim() || undefined,
    postal: f.postal.trim() || undefined,
    city: f.city.trim(),
    country: f.country || 'SE',
    terms: Number(f.terms),
    ref: f.ref.trim(),
    marking: f.marking.trim() || undefined,
    lang: f.lang,
    notes: f.notes.trim() || undefined,
  }
}

/** A customer's address lines: street, c/o, postcode and town, then the country, which a document
 *  prints only when it is not Sweden and the card always (as the app's postal-address and card). */
export function addressLines(c: Pick<Customer, 'street' | 'street2' | 'postal' | 'city' | 'country'>, country: 'foreign' | 'always' = 'foreign'): string[] {
  const code = c.country || 'SE'
  return [c.street, c.street2, [c.postal, c.city].filter(Boolean).join(' '), country === 'always' || code !== 'SE' ? countryName(code) : ''].filter((x): x is string => !!x)
}

/** A delivery address's printed lines, as the app's deliveryAddressLines: Mottagare, the street,
 *  postcode and town, a country other than Sweden (an unset one is the customer's). */
export function deliveryLines(d: Delivery | undefined, buyerCountry?: string): string[] {
  if (!d || !(d.name || d.street || d.street2 || d.postal || d.city)) return []
  const country = d.country || buyerCountry || 'SE'
  return [d.name, d.street, d.street2, [d.postal, d.city].filter(Boolean).join(' '), country !== 'SE' ? countryName(country) : ''].filter((x): x is string => !!x.trim())
}
export const noDelivery = (): Delivery => ({ name: '', street: '', street2: '', postal: '', city: '', country: '' })

function Opt({ children }: { children: ReactNode }) {
  return <span className="pa-opt">{children}</span>
}
/** A label with the app's quiet "valfritt" after it. */
const optional = (label: string) => (
  <>
    {label}
    <Opt>valfritt</Opt>
  </>
)

/**
 * The form's fields in the app's order. VAT numbers: Verifiera asks VIES in the app; the demo company
 * asks no register, so it checks the number's form and says so.
 */
export function CustomerFields({ f, set, errors }: { f: CustForm; set: (p: Partial<CustForm>) => void; errors: CustErrors }) {
  const toast = useToast()
  const foreign = f.type === 'eu_business' || f.type === 'non_eu_business'
  const verify = () => {
    const v = f.vat.replace(/\s/g, '').toUpperCase()
    const ok = /^(EL|[A-Z]{2})[0-9A-Z]{8,12}$/.test(v) && EU.has(v.slice(0, 2) === 'EL' ? 'GR' : v.slice(0, 2))
    if (ok) toast('VAT-nummer verifierat', 'Demoföretaget frågar inte VIES: numret har rätt form för ett EU-land.')
    else toast('Verifiering misslyckades', 'VAT-numret kunde inte verifieras', { bad: true })
  }
  return (
    <div className="pa-custform">
      <Field label="Kundtyp" hint="Kundtypen påverkar hur moms hanteras på fakturor">
        <select className="pa-select" value={f.type} onChange={(e) => set({ type: e.target.value as CustomerType })}>
          {CUSTOMER_TYPES.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      {f.type === 'individual' ? (
        <Field label="Personnummer" error={errors.org}>
          <input className="pa-input" value={f.org} onChange={(e) => set({ org: e.target.value })} placeholder="YYYYMMDD-XXXX" autoComplete="off" />
        </Field>
      ) : (
        <Field label="Organisationsnummer" error={errors.org}>
          <input className="pa-input" value={f.org} onChange={(e) => set({ org: e.target.value })} placeholder="XXXXXX-XXXX" autoComplete="off" />
        </Field>
      )}
      {foreign && (
        <Field label="VAT-nummer (momsreg.nr)" hint={f.type === 'eu_business' ? 'Verifiera VAT-numret för att kunna fakturera med omvänd skattskyldighet (0% moms)' : undefined}>
          <span className="pa-custvat">
            <input className="pa-input" value={f.vat} onChange={(e) => set({ vat: e.target.value })} placeholder={f.type === 'eu_business' ? 'DE123456789' : 'SE123456789001'} autoComplete="off" />
            {f.type === 'eu_business' && (
              <button type="button" className="pa-btn is-outline" disabled={!f.vat.trim()} onClick={verify}>
                Verifiera
              </button>
            )}
          </span>
        </Field>
      )}
      <Field label="Namn" error={errors.name}>
        <input className="pa-input" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Företagsnamn eller personnamn" />
      </Field>
      <Field label={optional('Kundnummer')} hint="Visas på fakturan. Lämna tomt om du inte använder kundnummer." error={errors.custNo}>
        <input className="pa-input" value={f.custNo} onChange={(e) => set({ custNo: e.target.value })} placeholder="T.ex. 1001" />
      </Field>
      <Field label={optional('Kontaktperson')} error={errors.contact}>
        <input className="pa-input" value={f.contact} onChange={(e) => set({ contact: e.target.value })} placeholder="T.ex. Anna Andersson" />
      </Field>
      <div className="pa-custrow is-2">
        <Field label={optional('E-post')} error={errors.email}>
          <input className="pa-input" type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} placeholder="namn@foretag.se" />
        </Field>
        <Field label={optional('Telefon')}>
          <input className="pa-input" type="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+46 70 123 45 67" />
        </Field>
      </div>
      <div className="pa-custgroup">
        <h3 className="pa-custhead">Extra mottagare av fakturor</h3>
        <div className="pa-custrow is-2">
          <Field label={optional('Kopia (CC)')} error={errors.cc}>
            <textarea className="pa-textarea" rows={3} value={f.cc} onChange={(e) => set({ cc: e.target.value })} placeholder="En e-postadress per rad" />
          </Field>
          <Field label={optional('Dold kopia (BCC)')} error={errors.bcc}>
            <textarea className="pa-textarea" rows={3} value={f.bcc} onChange={(e) => set({ bcc: e.target.value })} placeholder="En e-postadress per rad" />
          </Field>
        </div>
        <p className="pa-hint">Dessa mottagare läggs automatiskt till när en faktura skickas till kunden.</p>
      </div>
      <div className="pa-custgroup">
        <h3 className="pa-custhead">Adress</h3>
        <Field label={optional('Gatuadress')}>
          <input className="pa-input" value={f.street} onChange={(e) => set({ street: e.target.value })} placeholder="Storgatan 1" autoComplete="off" />
        </Field>
        <Field label={optional('Adressrad 2')}>
          <input className="pa-input" value={f.street2} onChange={(e) => set({ street2: e.target.value })} placeholder="c/o" autoComplete="off" />
        </Field>
        <div className="pa-custrow is-3">
          <Field label={optional('Postnummer')}>
            <input className="pa-input" value={f.postal} onChange={(e) => set({ postal: e.target.value })} placeholder="123 45" autoComplete="off" />
          </Field>
          <Field label={optional('Ort')}>
            <input className="pa-input" value={f.city} onChange={(e) => set({ city: e.target.value })} placeholder="Stockholm" autoComplete="off" />
          </Field>
          <Field label="Land" error={errors.country}>
            <select className="pa-select" value={f.country} onChange={(e) => set({ country: e.target.value })}>
              {LIST.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>
      <Field label="Betalningsvillkor (dagar)" hint={errors.terms ? undefined : 'Dagar från fakturadatum till förfallodag. 0 betyder betalning direkt.'} error={errors.terms}>
        <input className={cx('pa-input', 'pa-num')} type="number" min={0} max={365} step={1} value={f.terms} onChange={(e) => set({ terms: e.target.value })} />
      </Field>
      <Field label={optional('Fakturareferens')} hint="Fylls i som Er referens på nya fakturor" error={errors.ref}>
        <input className="pa-input" value={f.ref} onChange={(e) => set({ ref: e.target.value })} placeholder="T.ex. kostnadsställe 4410" />
      </Field>
      <Field label={optional('Märkning')} hint="Fylls i som Märkning på nya fakturor" error={errors.marking}>
        <input className="pa-input" value={f.marking} onChange={(e) => set({ marking: e.target.value })} placeholder="T.ex. inköpsordernummer 4500012345" />
      </Field>
      <Field label="Fakturaspråk" hint="Fakturor och e-post till denna kund skickas på det valda språket. Påverkar inte hur fakturan bokförs.">
        <select className="pa-select" value={f.lang} onChange={(e) => set({ lang: e.target.value as 'sv' | 'en' })}>
          <option value="sv">Svenska</option>
          <option value="en">Engelska</option>
        </select>
      </Field>
      <Field label={optional('Anteckningar')}>
        <textarea className="pa-textarea" rows={3} value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Interna anteckningar om kunden..." />
      </Field>
    </div>
  )
}

/** The kundnummer a customer shows: as typed on the card, else the seeded customers' own number. */
export const custNoOf = (c: Pick<Customer, 'custNo' | 'no'>) => (c.custNo !== undefined ? c.custNo : String(c.no))


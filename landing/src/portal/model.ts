// The demo company's books, generated from a small seeded model: the same seed gives the
// same three years every time. Everything is written as events (a sale, a payment, a
// salary run), and each event posts a balanced voucher and, where money moves, a bank
// row. Reports, VAT boxes and balances are read from the vouchers, never stored.
import { addDays, isoOf, kr, lastDayOf, MON, MONTHS, nextWeekday, prevWeekday, quarterName, weekday } from './format'

/** The demo lives on this day: its books run up to it. */
export const TODAY = '2026-12-11'
export const YEARS = [2024, 2025, 2026]
export const OPEN_YEAR = 2026

/** dims: the line's dimension tags, the value's code by dimension number (1 Kostnadsställe, 6 Projekt). */
export type Line = { a: string; d: number; c: number; dims?: Record<number, string> }
export type VKind =
  | 'sale' | 'inpay' | 'purchase' | 'outpay' | 'card' | 'fee' | 'salary' | 'skv' | 'vat' | 'dep'
  | 'accrual' | 'tax' | 'manual' | 'upload' | 'staff'
export type Voucher = {
  id: string
  y: number
  no: number
  date: string
  text: string
  lines: Line[]
  by: string
  kind: VKind
  /** The record it belongs to (an invoice, a supplier invoice, a bank row). */
  ref?: string
  /** The underlag's file name. */
  att?: string
  /** Further underlag, when a verifikat was booked with more than one (the form takes several). */
  more?: string[]
  /** Marked "Inget underlag krävs", with the reason given (Verifikat's bulk bar). */
  noDoc?: string
  /** A storno or a rättelse (the app's source types storno and correction), and the verifikat it
   *  reverses (rev) or corrects (corr): the chain the verifikat page shows as Ändringshistorik. */
  src?: 'storno' | 'correction'
  rev?: string
  corr?: string
  /** Omförd: the storno that reversed it in its own open year (the app's status reversed). */
  revBy?: string
  /** The lines' places, kept through Stryk rader so a struck line shows where it stood (the app's sort_order). */
  keys?: number[]
  /** A storno's: what it took back from the original (bank rows to Att bokföra, payments owed again),
   *  so Radera on the storno gives them back. */
  took?: { bank: string[]; inv: { id: string; paid?: string }[]; sinv: { id: string; paid?: string }[]; skv: string[] }
}

export type Customer = {
  id: string; no: number; name: string; org: string; city: string; email: string; terms: number; ref: string
  /** Set by Arkivera: the day it left the customer list (its invoices keep it). */
  archived?: string
  /** Skicka aldrig påminnelser. */
  noRemind?: boolean
  notes?: string
  /** Kundtyp, as the app's customer_type; unset: svenskt företag eller organisation. org holds a private
   *  person's personnummer. */
  type?: CustomerType
  /** Kundnummer as typed on the card ('' for none); unset on the seeded customers, who show their number. */
  custNo?: string
  /** VAT-nummer of an EU or non-EU company. */
  vat?: string
  contact?: string
  phone?: string
  /** Extra mottagare av fakturor: added to every invoice mail to the customer. */
  cc?: string[]
  bcc?: string[]
  street?: string
  street2?: string
  postal?: string
  /** ISO code; unset: SE. */
  country?: string
  /** Märkning: filled in on new invoices. */
  marking?: string
  /** Fakturaspråk; unset: svenska. */
  lang?: 'sv' | 'en'
}
export type CustomerType = 'individual' | 'swedish_business' | 'eu_business' | 'non_eu_business'
/** A delivery address, as the app's invoices.delivery_address. */
export type Delivery = { name: string; street: string; street2: string; postal: string; city: string; country: string }
/** dims: Dimensioner (standard), which new supplier invoices from the supplier start from. */
export type Supplier = { id: string; name: string; org: string; pay: string; email: string; acc: string; vat: number; what: string; notes?: string; dims?: Record<number, string> }
export type Article = {
  id: string; no: string; name: string; unit: string; price: number; kind: 'Tjänst' | 'Vara'
  /** Inaktiverad: it stays on the invoices it is on, and cannot be picked for new ones. */
  inactive?: boolean
  notes?: string
}
export type InvLine = { text: string; qty: number; unit: string; price: number; vat: number }
export type Invoice = {
  id: string
  no: number | null
  cust: string
  date: string
  due: string
  lines: InvLine[]
  net: number
  vat: number
  total: number
  /** draft: not sent; sent: sent and owed; paid. Overdue is read from the due date. credit: a
   *  kreditfaktura (a draft until sentAt); credited: an invoice its issued kreditfaktura reverses. */
  state: 'draft' | 'sent' | 'paid' | 'credit' | 'credited'
  paid?: string
  v?: string
  pv?: string
  by: string
  note?: string
  sentAt?: string
  /** How it went out: mailed from here, or marked as sent (the customer got it some other way). A
   *  generated sent invoice has none and counts as mailed on its sentAt or date. */
  via?: 'email' | 'manual'
  /** The day it was last mailed from here, a copy too (Skicka in the list's bulk bar). */
  mailedAt?: string
  /** Betalningslänk (valfritt): shown as a button in the e-mail and a QR code on the PDF. */
  payLink?: string
  /** Fakturaprefix when it was sent (Inställningar › Fakturor): part of its number, F-001. */
  pre?: string
  /** Vår referens and Er referens, as typed in the editor. */
  ourRef?: string
  yourRef?: string
  /** Märkning, the buyer's marking (kostnadsställe, ordernummer); filled from the customer's card. */
  marking?: string
  /** Leveransadress: where the goods go when not to the customer's address. */
  delivery?: Delivery
  /** Made from a kundorder (Skapa faktura): the order, and how much of each of its rows this invoice takes. */
  order?: { id: string; qty: number[] }
  /**
   * A självfaktura the customer issued in our name (Registrera självfaktura): booked as a sale at
   * once, with the customer's number instead of one of ours, their agreement and the day it came in.
   */
  self?: { no: string; ref?: string; arrived: string }
  /** Konverterad från: the proforma it was made from. */
  fromPf?: string
  /** The offert it bills (Skapa faktura, a delfaktura): the net it takes of it, excl. moms. */
  fromQuote?: { id: string; net: number }
  /** A kreditfaktura: the invoice it credits whole, its KR- number, how it went out, whether it was
   *  undone (Ångra kreditering) and the refund booked on it (Registrera återbetalning). */
  credit?: { of: string; no: string; how?: 'email' | 'manual'; undone?: string; refund?: { date: string; acc: string; v: string } }
  /** On a credited invoice: the kreditfaktura that credits it; the state it had before (Ångra kreditering
   *  gives it back); and an undone kreditfaktura, after which it cannot be credited again. */
  creditedBy?: string
  before?: 'sent' | 'paid'
  creditUndone?: string
  /** A räntefaktura (Dröjsmålsränta): the invoices whose late payment it charges; its rows book on 8313. */
  lateInterest?: string[]
  /** Bilagor sent with the mail after the PDF (a tidrapport, a supplier's invoice from Arkivet). */
  files?: { name: string; size: number; arkiv?: string }[]
}
/**
 * A proformafaktura, as the app's: its own PF- series (PF-001), taken when it is made; never booked,
 * never owed. Konvertera till faktura makes the real invoice and cancels it, as Skapa order does.
 */
export type Proforma = {
  id: string
  pf: number
  cust: string
  date: string
  due: string
  lines: InvLine[]
  net: number
  vat: number
  total: number
  note?: string
  state: 'draft' | 'sent' | 'cancelled'
  sentAt?: string
  by: string
  /** The invoice Konvertera till faktura made. */
  converted?: string
}
/**
 * An offert, as the app's quote: its delivery (sent, cancelled) and the customer's answer (state) apart;
 * Utgången is worked out from valid, never stored. A generated one has its work as one row.
 */
export type Quote = {
  id: string
  no: number
  cust: string
  date: string
  valid: string
  text: string
  net: number
  state: 'open' | 'accepted' | 'declined'
  lines?: InvLine[]
  /** The day it went to the customer, by e-mail or marked as sent; unset: not sent (Ej skickad). */
  sent?: string
  /** Makulerad. */
  cancelled?: boolean
  /** Skapad, as the page's facts line writes it (yyyy-MM-ddTHH:mm). */
  created?: string
  note?: string
  ourRef?: string
  yourRef?: string
}
/** A tjänsteresa in the körjournal: km one way, doubled when tur och retur; booked once its verifikat exists. */
export type Trip = {
  id: string
  date: string
  vehicle: 'own' | 'benefit' | 'benefit_el'
  from: string
  to: string
  purpose: string
  km: number
  round?: boolean
  reg?: string
  odoStart?: string
  odoEnd?: string
  visited?: string
  note?: string
  /** The milersättning verifikat that booked it. */
  v?: string
}
/** A row on an återkommande schema: typed or picked from the articles; a text row has text only. */
export type SchedLine = { text: string; qty: number; unit: string; price: number; textRow?: boolean }
/**
 * An återkommande schema, as the app's recurring schedule: on its day each interval it makes an
 * invoice, a draft to check or, with Skapa och skicka automatiskt, sent and booked at once.
 */
export type Schedule = {
  id: string
  name: string
  cust: string
  /** Months between invoices: 1, 3, 6 or 12. */
  every: number
  day: number
  /** Nästa körning. */
  next: string
  end?: string
  /** Skicka klockan, Swedish time. */
  hour: number
  terms: number
  currency: string
  auto: boolean
  lines: SchedLine[]
  yourRef?: string
  ourRef?: string
  notes?: string
  periodStart?: string
  paused?: boolean
  /** Skapade: the invoices it has made. */
  count: number
  created: string
}
/** A kundorder's row: what was ordered, and the total delivered so far (Registrera leverans). A text row has text only. */
export type OrderLine = { text: string; qty: number; unit: string; price: number; vat: number; disc?: number; delivered?: number; textRow?: boolean }
/**
 * A kundorder, as the app's sales order: numbered OR-n when it is made, drafts too. Its status is
 * Utkast, Bekräftad or Makulerad; Slutförd is read from its invoices (every row fully invoiced).
 * Nothing on it is booked.
 */
export type Order = {
  id: string
  no: number
  cust: string
  date: string
  /** Önskat leveransdatum. */
  want?: string
  /** Senaste leverans. */
  lastDelivery?: string
  currency: string
  yourRef?: string
  ourRef?: string
  mark?: string
  notes?: string
  lines: OrderLine[]
  state: 'draft' | 'confirmed' | 'cancelled'
  /** When the orderbekräftelse was mailed. */
  confSent?: string
  /** Skapad från: the offert it was made from. */
  quote?: string
  /** Skapad från: the proformafaktura it was made from. */
  proforma?: string
}
export type SInvoice = {
  id: string
  sup: string
  ref: string
  date: string
  due: string
  acc: string
  /** The cost line's dimension tags (the supplier's defaults unless changed on the invoice). */
  dims?: Record<number, string>
  net: number
  vat: number
  total: number
  text: string
  paid?: string
  v?: string
  pv?: string
  /** Waiting for a person's attest. */
  attest?: boolean
  /** Not booked yet: an agent's proposal holds it. */
  proposed?: boolean
}
export type BankRow = { id: string; date: string; text: string; amount: number; v?: string; card?: boolean; missing?: boolean; ignored?: boolean }
/** A row on the skattekonto as Skatteverket lists it; v is the verifikat that books it. */
export type SkvRow = { id: string; date: string; text: string; amount: number; v?: string }
export type Asset = {
  id: string; name: string; acc: string; bought: string; cost: number; months: number; start: string; sup: string
  /** Kategori, as the app's register names it; read from the name when not set. */
  cat?: string
  /** Avyttrad: the day, and the verifikat that booked it. */
  disposed?: string
  dv?: string
}
/** One month of a periodisering, as the app's accrual_schedule_installments: its amount, the day it
 *  books on, and whether it is booked (with its verifikat), waits, or was struck (Ångra); err holds
 *  why a month could not be booked (the app's last_error). */
export type AccrualMonth = { month: string; amount: number; date: string; state: 'posted' | 'pending' | 'cancelled'; v?: string; err?: string }
export type Accrual = {
  id: string; name: string; from: string; to: string; total: number; acc: string; months: string[]; perMonth: number; booked: number
  /** The balance account (förutbetald kostnad 17xx, upplupen kostnad or förutbetald intäkt 29xx); 1790 when not set. */
  bal?: string
  /** Kostnad (the result account is debited month by month) or Intäkt. */
  dir?: 'expense' | 'revenue'
  /** The day each month books on, as the app's release_day: none = the 1st, 2-28, 31 = the last. */
  day?: number
  /** Where it came from: a supplier invoice line, a customer invoice line, or set up by hand (with the
   *  verifikat it starts from, or none: the opening balance). */
  src?: { kind: 'sinv' | 'inv' | 'manual'; id?: string }
  /** The months as installments; a generated periodisering's are read from the books. */
  plan?: AccrualMonth[]
  status?: 'active' | 'completed' | 'cancelled'
}
export type Employee = {
  id: string; name: string; role: string; start: string; salary: Record<number, number>; tax: number; table: number; email: string; born: number
  /** Dimensioner (standard): proposed on the employee's salary cost lines when a run is booked. */
  dims?: Record<number, string>
  /** Set by Inaktivera: the day the employee left the list and new pay runs. */
  inactive?: string
  phone?: string
  /** Folkbokföringskommun. */
  muni?: string
  clearing?: string
  acct?: string
}
export type SalaryRun = { id: string; month: string; payday: string; rows: { emp: string; gross: number; tax: number; net: number }[]; fees: number; state: 'paid' | 'draft'; v?: string }
/** A dimension in the register (the app's company_dimensions): its SIE number, whether its balances
 *  start over each räkenskapsår (Kostnadsställe) or accumulate (Projekt), and its place among the others. */
export type Dim = { no: number; name: string; resets: boolean; system?: boolean; active: boolean; sort: number; parent?: number }
export type DimVal = { id: string; dim: number; code: string; name: string; active: boolean; start?: string; end?: string }
/** Kostnadsställe (#1) and Projekt (#6), which every company has, as the app's migration seeds them. */
export const SYSTEM_DIMS: Dim[] = [
  { no: 1, name: 'Kostnadsställe', resets: true, system: true, active: true, sort: 10 },
  { no: 6, name: 'Projekt', resets: false, system: true, active: true, sort: 20 },
]
/** The demo company's values, as the app's demo company has two of each (its sandbox seed). */
export const DIM_VALUES: DimVal[] = [
  { id: 'dv-utv', dim: 1, code: 'UTV', name: 'Utveckling', active: true },
  { id: 'dv-drift', dim: 1, code: 'DRIFT', name: 'Drift och support', active: true },
  { id: 'dv-p001', dim: 6, code: 'P001', name: 'Molnbacka webbshop', active: true, start: '2026-01-01' },
  { id: 'dv-p002', dim: 6, code: 'P002', name: 'Kvarnbacken läsapp', active: true, start: '2026-01-01' },
]

/** The app's deadline types (DEADLINE_TYPE_LABELS); a generated row of the tax kinds is 'tax'. */
export type DeadlineType = 'tax' | 'delivery' | 'approval' | 'invoicing' | 'report' | 'revision' | 'other'
export type Deadline = {
  id: string
  date: string
  title: string
  kind: 'moms' | 'agi' | 'fskatt' | 'skatt' | 'kvarskatt' | 'ink' | 'ar' | 'extra' | 'other'
  done?: string
  href: string
  /** What the app's Ny deadline form adds: Tid, Typ, Prioritet, Kund and Anteckningar. */
  time?: string
  type?: DeadlineType
  prio?: 'critical' | 'important' | 'normal'
  cust?: string
  notes?: string
}
export type Expense = {
  id: string
  date: string
  text: string
  who: string
  amount: number
  acc: string
  state: 'paid' | 'open'
  v?: string
  /** The bank payment that holds the claim until the bank has paid it (the app's #5077). */
  bank?: { id: string; date: string; state: 'draft' | 'approved' | 'signed' }
}

/** What an agent's proposal does once someone says yes. */
export type Apply =
  | { k: 'sinv'; sinv: string }
  | { k: 'bank'; bank: string; acc: string; vat: number; att?: string }
  | { k: 'match'; bank: string; inv: string }
  | { k: 'accrual'; sinv: string; months: number; acc: string }
  | { k: 'rule'; rule: Rule }
export type Proposal = {
  id: string
  no: number
  kind: string
  title: string
  why: string
  amount?: number
  by: string
  at: string
  apply: Apply
  /** The lines it books, as a preview. */
  lines?: Line[]
}
export type Question = {
  id: string
  text: string
  why: string
  evidence: { date: string; label: string; amount?: number }[]
  options: { label: string; result: string; book?: { bank: string; acc: string; vat: number } | { match: string; inv: string } }[]
  at: string
}
export type DoneItem = { id: string; at: string; title: string; by: string; status: 'ok' | 'no'; v?: string }
export type InboxDoc = { id: string; name: string; source: string; at: string; amount?: number; party?: string; prop?: string; state: 'proposal' | 'booked' | 'filed'; v?: string }
export type ArchiveDoc = { id: string; folder: string; date: string; title: string; file: string; party?: string; amount?: number; v?: string }
export type Rule = { id: string; when: string; then: string; acc: string; vat: number; count: number; on: boolean; by: string }
export type Agent = { id: string; name: string; who: string; since: string; via: string }
export type Member = { name: string; email: string; role: string; since: string }

/** Absence an employee reported through their own login, waiting for the employer (the app's
 *  Frånvaro att godkänna, AbsenceRequestsPanel). */
export type AbsenceReport = { id: string; emp: string; type: 'sick' | 'vacation' | 'vab' | 'parental' | 'other_leave'; from: string; to: string; hours?: number; note?: string }
/** A tillägg an employee reported from their own login (#5153): a quantity of a pay type the employer
 *  opened to them (restid, mattillägg), on a date, at the pay type's à-pris, waiting for the employer. */
export type PayInputReport = { id: string; emp: string; date: string; code: string; text: string; unit: string; qty: number; price: number; note: string }
/** An utlägg an employee reported from their own login with its receipt (#5091): what the receipt was
 *  read as (amount, or none), what the employee says it was for and, when the reading is wrong, the
 *  amount they state. */
export type ExpenseReport = { id: string; emp: string; date: string; text?: string; amount?: number; stated?: number; receipt: string; merchant: string; acc: string; vat: number }

/** A payment through the bank of a supplier invoice (the app's payment_orders): approved and waiting
 *  for a BankID signature (Att signera), or signed and planned for its day (Planerad). A draft waits
 *  for an approval first; a cancelled one is Avbruten. */
export type PayOrder = {
  id: string
  /** The supplier invoice it pays; none for Ny betalning and a payment to Skatteverket. */
  sinv?: string
  /** Who it pays when it is no invoice's: the name, the account as shown, the message or OCR, and
   *  for Ny betalning the account it is booked against. */
  payee?: { name: string; to: string; ref: string; counter?: string; kind: 'manual' | 'skv' }
  date: string
  amount: number
  status: 'draft' | 'approved' | 'accepted' | 'cancelled'
  /** Who approved it, and when. */
  by: string
  at: string
  signedBy?: string
  signedAt?: string
  /** Be någon annan signera: the signing link sent (or made) for it. */
  link?: { email: string; note?: string; at: string }
}

export type Demo = {
  vouchers: Voucher[]
  opening: Record<string, number>
  customers: Customer[]
  suppliers: Supplier[]
  articles: Article[]
  invoices: Invoice[]
  quotes: Quote[]
  orders: Order[]
  schedules: Schedule[]
  sinvoices: SInvoice[]
  bank: BankRow[]
  bankOpening: number
  skv: SkvRow[]
  assets: Asset[]
  accruals: Accrual[]
  employees: Employee[]
  runs: SalaryRun[]
  deadlines: Deadline[]
  expenses: Expense[]
  proposals: Proposal[]
  questions: Question[]
  history: DoneItem[]
  inbox: InboxDoc[]
  payOrders: PayOrder[]
  archive: ArchiveDoc[]
  rules: Rule[]
  agents: Agent[]
  members: Member[]
  budget: Record<string, number[]>
  absence: AbsenceReport[]
  payReports: PayInputReport[]
  expenseReports: ExpenseReport[]
}

export const ACCOUNTS: Record<string, string> = {
  '1220': 'Inventarier och verktyg',
  '1229': 'Ackumulerade avskrivningar på inventarier och verktyg',
  '1510': 'Kundfordringar',
  '1630': 'Avräkning för skatter och avgifter (skattekonto)',
  '1650': 'Momsfordran',
  '1790': 'Övriga förutbetalda kostnader och upplupna intäkter',
  '1930': 'Företagskonto / affärskonto',
  '2010': 'Eget kapital',
  '2018': 'Egna insättningar',
  '2081': 'Aktiekapital',
  '2091': 'Balanserad vinst eller förlust',
  '2099': 'Årets resultat',
  '2440': 'Leverantörsskulder',
  '2512': 'Beräknad inkomstskatt',
  '2518': 'Betald F-skatt',
  '2611': 'Utgående moms på försäljning inom Sverige, 25 %',
  '2641': 'Debiterad ingående moms',
  '2650': 'Redovisningskonto för moms',
  '2710': 'Personalskatt',
  '2731': 'Avräkning lagstadgade sociala avgifter',
  '2890': 'Övriga kortfristiga skulder',
  '3001': 'Försäljning inom Sverige, 25 % moms',
  '3973': 'Vinst vid avyttring av inventarier och verktyg',
  '5010': 'Lokalhyra',
  '5060': 'Städning och renhållning',
  '5410': 'Förbrukningsinventarier',
  '5420': 'Programvaror',
  '5800': 'Resekostnader',
  '6071': 'Representation, avdragsgill',
  '6110': 'Kontorsmateriel',
  '6212': 'Mobiltelefon',
  '6230': 'Datakommunikation',
  '6310': 'Företagsförsäkringar',
  '6530': 'Redovisningstjänster',
  '6540': 'IT-tjänster',
  '6570': 'Bankkostnader',
  '6970': 'Tidningar, tidskrifter och facklitteratur',
  '7210': 'Löner till tjänstemän',
  '7510': 'Arbetsgivaravgifter 31,42 %',
  '7690': 'Övriga personalkostnader',
  '7699': 'Friskvård',
  '7832': 'Avskrivningar på inventarier och verktyg',
  '7973': 'Förlust vid avyttring av inventarier och verktyg',
  '8910': 'Skatt som belastar årets resultat',
}

/** The cost accounts a person or the agent picks from when booking a purchase. */
export const COST_ACCOUNTS = ['5010', '5060', '5410', '5420', '5800', '6071', '6110', '6212', '6230', '6310', '6530', '6540', '6570', '6970', '7690', '7699']

export const accName = (a: string) => ACCOUNTS[a] ?? `Konto ${a}`

// ---------------------------------------------------------------- seeded randomness

function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** VAT inside a gross amount, in whole kronor. */
export function vatOf(gross: number, rate: number): number {
  return rate ? Math.round((gross * rate) / (100 + rate)) : 0
}

// ---------------------------------------------------------------- the cast

const CUSTOMERS: Customer[] = [
  { id: 'c1', no: 1, name: 'Molnbacka Trädgård AB', org: '000000-0011', street: 'Trädgårdsgången 4', postal: '412 63', city: 'Göteborg', email: 'ekonomi@molnbacka.se', terms: 30, ref: 'Anna Molin' },
  { id: 'c2', no: 2, name: 'Ljungheden Fastigheter AB', org: '000000-0012', street: 'Ljunghedsvägen 12', postal: '503 30', city: 'Borås', email: 'faktura@ljungheden.se', terms: 30, ref: 'Per Ljung' },
  { id: 'c3', no: 3, name: 'Ekorrens Bokhandel AB', org: '000000-0013', street: 'Ekorrgränd 21', postal: '434 30', city: 'Kungsbacka', email: 'info@ekorrensbok.se', terms: 20, ref: 'Karin Berg' },
  { id: 'c4', no: 4, name: 'Sjöstjärnan Event AB', org: '000000-0014', street: 'Sjöstjärnegatan 8', postal: '411 14', city: 'Göteborg', email: 'ekonomi@sjostjarnanevent.se', terms: 30, ref: 'Lisa Hav' },
  { id: 'c5', no: 5, name: 'Tallviken Måleri AB', org: '000000-0015', street: 'Tallviksvägen 3', postal: '441 32', city: 'Alingsås', email: 'kontor@tallvikenmaleri.se', terms: 30, ref: 'Mats Tall' },
  { id: 'c6', no: 6, name: 'Fjällgården Konferens AB', org: '000000-0016', street: 'Fjällgårdsvägen 15', postal: '837 52', city: 'Åre', email: 'faktura@fjallgarden.se', terms: 30, ref: 'Ida Fjäll' },
  { id: 'c7', no: 7, name: 'Kvarnbacken Förlag AB', org: '000000-0017', street: 'Kvarnbacksgatan 2', postal: '222 21', city: 'Lund', email: 'ekonomi@kvarnbacken.se', terms: 30, ref: 'Olof Kvarn' },
  { id: 'c8', no: 8, name: 'Granskogen Skog och Mark AB', org: '000000-0018', street: 'Granskogsvägen 30', postal: '331 40', city: 'Värnamo', email: 'faktura@granskogen.se', terms: 20, ref: 'Eva Gran' },
]

const SUPPLIERS: Supplier[] = [
  { id: 's1', name: 'Stenhusen Fastigheter AB', org: '000000-0021', pay: 'BG 0000-1021', email: 'hyra@stenhusen.se', acc: '5010', vat: 25, what: 'Hyra' },
  { id: 's2', name: 'Molnverket Norden AB', org: '000000-0022', pay: 'BG 0000-1022', email: 'faktura@molnverket.se', acc: '6540', vat: 25, what: 'Drift och servrar', dims: { 1: 'DRIFT' } },
  { id: 's3', name: 'Telenära Sverige AB', org: '000000-0023', pay: 'BG 0000-1023', email: 'faktura@telenara.se', acc: '6212', vat: 25, what: 'Telefon och bredband' },
  { id: 's4', name: 'Kodverket Licenser AB', org: '000000-0024', pay: 'BG 0000-1024', email: 'billing@kodverket.se', acc: '5420', vat: 25, what: 'Programlicenser', dims: { 1: 'UTV' } },
  { id: 's5', name: 'Bokslutsbyrån Exakt AB', org: '000000-0025', pay: 'BG 0000-1025', email: 'ekonomi@exaktbokslut.se', acc: '6530', vat: 25, what: 'Bokslut och årsredovisning' },
  { id: 's6', name: 'Lugnvik Försäkring AB', org: '000000-0026', pay: 'BG 0000-1026', email: 'premie@lugnvik.se', acc: '6310', vat: 0, what: 'Företagsförsäkring' },
  { id: 's7', name: 'Nordvind Kontorsmaterial AB', org: '000000-0027', pay: 'PG 00 10 27-7', email: 'order@nordvindkontor.se', acc: '6110', vat: 25, what: 'Kontorsmaterial' },
  { id: 's8', name: 'Datorhuset Väst AB', org: '000000-0028', pay: 'BG 0000-1028', email: 'faktura@datorhusetvast.se', acc: '5410', vat: 25, what: 'Datorer och tillbehör' },
  { id: 's9', name: 'Städfixarna Väst AB', org: '000000-0029', pay: 'BG 0000-1029', email: 'faktura@stadfixarna.se', acc: '5060', vat: 25, what: 'Städning' },
]

const ARTICLES: Article[] = [
  { id: 'a1', no: '101', name: 'Utveckling', unit: 'tim', price: 1160, kind: 'Tjänst' },
  { id: 'a2', no: '102', name: 'Design', unit: 'tim', price: 1080, kind: 'Tjänst' },
  { id: 'a3', no: '103', name: 'Projektledning', unit: 'tim', price: 1040, kind: 'Tjänst' },
  { id: 'a4', no: '201', name: 'Drift och support', unit: 'mån', price: 4800, kind: 'Tjänst' },
  { id: 'a5', no: '202', name: 'Hosting', unit: 'mån', price: 1200, kind: 'Tjänst' },
  { id: 'a6', no: '301', name: 'Workshop, halvdag', unit: 'st', price: 9600, kind: 'Tjänst' },
]

const EMPLOYEES: Employee[] = [
  { id: 'e1', name: 'Sara Lind', role: 'VD och utvecklare', start: '2019-03-01', salary: { 2024: 46000, 2025: 48000, 2026: 50000 }, tax: 0.31, table: 33, email: 'sara@exempelbolaget.se', born: 1986 },
  { id: 'e2', name: 'Johan Ek', role: 'Utvecklare', start: '2021-08-16', salary: { 2024: 41000, 2025: 43000, 2026: 44500 }, tax: 0.3, table: 33, email: 'johan@exempelbolaget.se', born: 1991, dims: { 1: 'UTV' } },
  { id: 'e3', name: 'Elin Ström', role: 'Designer', start: '2025-03-01', salary: { 2025: 36000, 2026: 37500 }, tax: 0.29, table: 32, email: 'elin@exempelbolaget.se', born: 1995, dims: { 1: 'UTV' } },
]

/** The demo staff's own details, as their cards hold them (made-up, like every number here). */
export const STAFF: Record<string, { pnr: string; muni: string; clearing: string; acct: string; no: number; login?: string }> = {
  e1: { pnr: '19860101-****', muni: 'Göteborg', clearing: '0000', acct: '00 000 01', no: 1 },
  e2: { pnr: '19910101-****', muni: 'Mölndal', clearing: '0000', acct: '00 000 02', no: 2, login: '2025-09-01' },
  e3: { pnr: '19950101-****', muni: 'Göteborg', clearing: '0000', acct: '00 000 03', no: 3, login: '2025-03-03' },
}

export const COMPANY = {
  name: 'Exempelbolaget AB',
  org: '000000-0000',
  form: 'Aktiebolag',
  city: 'Göteborg',
  address: 'Exempelgatan 1, 411 01 Göteborg',
  founded: '2019-03-12',
  capital: 25000,
  shares: 1000,
  vatNo: 'SE000000000001',
  email: 'hej@exempelbolaget.se',
  phone: '031-00 00 00',
  web: 'exempelbolaget.se',
  bankgiro: '0000-1000',
  bank: 'Västkustbanken',
  account: '0000 00 000 00',
  // SNI 2025, as the app's Bolagsuppgifter show it since #5182 (62010 was the SNI 2007 code).
  sni: '62100 Dataprogrammering',
}

export const OWNER = { name: 'Sara Lind', email: 'sara@exempelbolaget.se' }

export const SHAREHOLDERS = [
  { name: 'Sara Lind', from: 1, to: 600, since: '2019-03-12' },
  { name: 'Johan Ek', from: 601, to: 900, since: '2022-01-10' },
  { name: 'Granskär Invest AB', from: 901, to: 1000, since: '2023-05-02' },
]
export const SHARE_EVENTS = [
  { date: '2019-03-12', text: 'Bolaget bildas. 1000 aktier, kvotvärde 25 kr, tecknade av Sara Lind.', shares: '1-1000' },
  { date: '2022-01-10', text: 'Sara Lind säljer 300 aktier till Johan Ek.', shares: '601-900' },
  { date: '2023-05-02', text: 'Sara Lind säljer 100 aktier till Granskär Invest AB.', shares: '901-1000' },
]
export const BOARD = [
  { name: 'Sara Lind', role: 'Ordförande och VD', since: '2019-03-12' },
  { name: 'Johan Ek', role: 'Ledamot', since: '2022-05-18' },
  { name: 'Maria Holm', role: 'Suppleant', since: '2022-05-18' },
]

// ---------------------------------------------------------------- generator

type RawV = Omit<Voucher, 'id' | 'no' | 'y'> & { key: string; seq: number }

export function generateDemo(): Demo {
  const r = seeded(20261211)
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1))
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)]

  const raw: RawV[] = []
  let seq = 0
  const post = (date: string, text: string, lines: Line[], kind: VKind, by: string, ref?: string, att?: string) => {
    const key = `k${++seq}`
    const clean = lines.filter((l) => l.d !== 0 || l.c !== 0)
    raw.push({ key, seq, date, text, lines: clean, kind, by, ref, att })
    return key
  }
  const bank: (BankRow & { vk?: string })[] = []
  let bankSeq = 0
  const bankRow = (date: string, text: string, amount: number, vk?: string, extra: Partial<BankRow> = {}) => {
    const id = `b${++bankSeq}`
    bank.push({ id, date, text, amount, vk, ...extra })
    return id
  }
  const skv: SkvRow[] = []

  // Who books what: before the agent was connected (March 2026) people and the bank rules did.
  const agentFrom = '2026-03-09'
  const byFor = (date: string, person = 'Sara Lind') => (date >= agentFrom ? (r() < 0.86 ? 'Claude' : person) : person)

  // ---- opening balance 1 Jan 2024 (the books from the earlier system)
  const opening: Record<string, number> = { '1220': 60000, '1229': -24000, '1930': 385000, '2081': -25000, '2091': -396000 }
  const bankOpening = 385000

  // ---- customer invoices
  const invoices: Invoice[] = []
  let invSeq = 0
  const mkInvoice = (cust: Customer, date: string, lines: InvLine[], opts: { paidDelay?: number; state?: Invoice['state']; by?: string; note?: string } = {}) => {
    const net = lines.reduce((s, l) => s + Math.round(l.qty * l.price), 0)
    const vat = lines.reduce((s, l) => s + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
    const total = net + vat
    const due = addDays(date, cust.terms)
    const id = `i${++invSeq}`
    const inv: Invoice = { id, no: null, cust: cust.id, date, due, lines, net, vat, total, state: opts.state ?? 'sent', by: opts.by ?? byFor(date), note: opts.note, sentAt: date }
    if (inv.state !== 'draft') {
      // This year's sales carry their kostnadsställe (support or development) and, for the two big
      // customers' projects, their projekt, as the app's demo company tags its sales lines.
      const support = lines.every((l) => l.text === 'Drift och support' || l.text === 'Hosting')
      const proj = support ? undefined : cust.id === 'c1' ? 'P001' : cust.id === 'c7' ? 'P002' : undefined
      let dims: Record<number, string> | undefined
      if (date >= `${OPEN_YEAR}-01-01`) {
        dims = { 1: support ? 'DRIFT' : 'UTV' }
        if (proj) dims[6] = proj
      }
      inv.v = post(date, `Kundfaktura ${cust.name}`, [{ a: '1510', d: total, c: 0 }, { a: '3001', d: 0, c: net, ...(dims ? { dims } : {}) }, { a: '2611', d: 0, c: vat }], 'sale', inv.by, id)
      const delay = opts.paidDelay ?? cust.terms + ri(-9, 5) + (cust.id === 'c5' ? ri(12, 24) : 0)
      const paid = prevWeekday(addDays(date, Math.max(6, delay)))
      if (opts.paidDelay !== -1 && paid <= TODAY) {
        inv.state = 'paid'
        inv.paid = paid
        inv.pv = post(paid, `Inbetalning kundfaktura, ${cust.name}`, [{ a: '1930', d: total, c: 0 }, { a: '1510', d: 0, c: total }], 'inpay', paid >= agentFrom ? 'Claude' : 'Bankregel', id)
        bankRow(paid, `BG inbet. ${cust.name.replace(/ AB$/, '').slice(0, 22)}`, total, inv.pv)
      }
    }
    invoices.push(inv)
    return inv
  }
  const line = (a: Article, qty: number): InvLine => ({ text: a.name, qty, unit: a.unit, price: a.price, vat: 25 })
  const A = Object.fromEntries(ARTICLES.map((a) => [a.id, a])) as Record<string, Article>
  const C = Object.fromEntries(CUSTOMERS.map((c) => [c.id, c])) as Record<string, Customer>

  // ---- supplier invoices
  const sinvoices: SInvoice[] = []
  // The insurance invoice of each year, which its periodisering comes from.
  const insurance: Record<number, string> = {}
  let sSeq = 0
  const S = Object.fromEntries(SUPPLIERS.map((s) => [s.id, s])) as Record<string, Supplier>
  const mkSInv = (sup: Supplier, date: string, net: number, text: string, opts: { due?: string; acc?: string; attest?: boolean; proposed?: boolean; vat?: number; ref?: string; payOn?: string } = {}) => {
    const rate = opts.vat ?? sup.vat
    const vat = Math.round((net * rate) / 100)
    const total = net + vat
    const due = opts.due ?? addDays(date, 30)
    const id = `si${++sSeq}`
    const ref = opts.ref ?? String(ri(10000, 99999))
    const acc = opts.acc ?? sup.acc
    const si: SInvoice = { id, sup: sup.id, ref, date, due, acc, net, vat, total, text, attest: opts.attest, proposed: opts.proposed }
    if (!opts.proposed) {
      si.v = post(date, `Leverantörsfaktura ${sup.name}, ${text.toLowerCase()}`, [{ a: acc, d: net, c: 0 }, { a: '2641', d: vat, c: 0 }, { a: '2440', d: 0, c: total }], 'purchase', byFor(date), id, `faktura-${ref}.pdf`)
      const payDay = opts.payOn ?? prevWeekday(due)
      if (!opts.attest && payDay <= TODAY) {
        si.paid = payDay
        si.pv = post(payDay, `Betalning leverantörsfaktura, ${sup.name}`, [{ a: '2440', d: total, c: 0 }, { a: '1930', d: 0, c: total }], 'outpay', payDay >= agentFrom ? 'Claude' : 'Sara Lind', id)
        bankRow(payDay, `BG ${sup.pay.replace('BG ', '').replace('PG ', '')} ${sup.name.replace(/ AB$/, '').slice(0, 20)}`, -total, si.pv)
      }
    }
    sinvoices.push(si)
    return si
  }

  // ---- card purchases straight from the bank
  const card = (date: string, merchant: string, gross: number, acc: string, rate: number, by?: string) => {
    const vat = vatOf(gross, rate)
    const vk = post(date, `Kortköp ${merchant}`, [{ a: acc, d: gross - vat, c: 0 }, { a: '2641', d: vat, c: 0 }, { a: '1930', d: 0, c: gross }], 'card', by ?? byFor(date), undefined, `kvitto-${merchant.toLowerCase().replace(/[^a-zåäö]+/g, '-')}-${date}.jpg`)
    bankRow(date, `Kortköp ${merchant}`, -gross, vk, { card: true })
  }

  // ---- monthly loop
  const months: { y: number; m: number }[] = []
  for (let y = 2024; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push({ y, m })

  const targets: Record<number, number> = { 2024: 168000, 2025: 212000, 2026: 236000 }
  const salaryByMonth: Record<string, { tax: number; fees: number }> = {}
  const runs: SalaryRun[] = []
  const fskatt: Record<number, number> = { 2024: 1800, 2025: 2200, 2026: 2600 }
  const vatQuarter: Record<string, number> = {}

  const subscribers = ['c1', 'c3', 'c7']
  const projectCustomers = ['c2', 'c4', 'c5', 'c6', 'c8', 'c1', 'c7']

  for (const { y, m } of months) {
    const first = isoOf(y, m, 1)
    if (first > TODAY) break
    const last = isoOf(y, m, lastDayOf(y, m))
    const lastWork = prevWeekday(last)
    const firstWork = nextWeekday(first)
    const inDecNow = y === 2026 && m === 12

    // Subscriptions, invoiced in advance on the first weekday.
    for (const cid of subscribers) {
      const lines = [line(A.a4, 1)]
      if (cid === 'c1') lines.push(line(A.a5, 1))
      if (firstWork <= TODAY) mkInvoice(C[cid], firstWork, lines)
    }

    // Projects: hours invoiced at month end, towards the month's target.
    if (!inDecNow) {
      const season = m === 7 ? 0.5 : m === 12 ? 0.78 : m === 8 ? 0.85 : 1
      let left = targets[y] * season * (0.9 + r() * 0.2) - 15600
      const n = ri(3, 5)
      const used = new Set<string>()
      for (let i = 0; i < n && left > 4000; i++) {
        let cid = pick(projectCustomers)
        for (let t = 0; t < 4 && used.has(cid); t++) cid = pick(projectCustomers)
        used.add(cid)
        const share = i === n - 1 ? left : left * (0.25 + r() * 0.35)
        const lines: InvLine[] = []
        const dev = Math.max(4, Math.round((share * 0.62) / 1160))
        lines.push(line(A.a1, dev))
        const design = Math.round((share * 0.26) / 1080)
        if (design >= 2) lines.push(line(A.a2, design))
        const pm = Math.round((share * 0.12) / 1040)
        if (pm >= 1) lines.push(line(A.a3, pm))
        const date = i === 0 && r() < 0.35 ? prevWeekday(isoOf(y, m, ri(12, 20))) : lastWork
        if (i === 0 && r() < 0.3) lines.push(line(A.a6, 1))
        const inv = mkInvoice(C[cid], date, lines, { by: date >= '2026-09-01' && cid === 'c2' ? 'ChatGPT' : undefined })
        left -= inv.net
      }
    }

    // Rent, invoiced on the 20th of the month before, due the last weekday before the 1st.
    const rentNet = y === 2024 ? 12500 : y === 2025 ? 12800 : 13200
    const rentDate = isoOf(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1, 20)
    if (y > 2024 || m > 1) mkSInv(S.s1, rentDate, rentNet, `Hyra ${MONTHS[m - 1]}`, { due: prevWeekday(addDays(first, -1)), ref: `H${y}${String(m).padStart(2, '0')}` })
    else mkSInv(S.s1, '2024-01-02', rentNet, 'Hyra januari', { due: '2024-01-10', ref: 'H202401' })

    if (!inDecNow) {
      mkSInv(S.s2, nextWeekday(isoOf(y, m, 5)), 2960, `Drift ${MONTHS[m - 1]}`)
      mkSInv(S.s4, nextWeekday(isoOf(y, m, 3)), 1840, `Licenser ${MONTHS[m - 1]}`)
    } else {
      mkSInv(S.s4, nextWeekday(isoOf(y, m, 3)), 1840, `Licenser ${MONTHS[m - 1]}`)
    }
    const teleNet = y === 2026 ? 1276 : 1196
    if (isoOf(y, m, 25) <= TODAY) mkSInv(S.s3, prevWeekday(isoOf(y, m, 25)), teleNet, `Telefon och bredband ${MONTHS[m - 1]}`, { due: addDays(prevWeekday(isoOf(y, m, 25)), 20) })
    if (isoOf(y, m, 28) <= TODAY) mkSInv(S.s9, prevWeekday(isoOf(y, m, 28)), 1600, `Städning ${MONTHS[m - 1]}`, { due: addDays(prevWeekday(isoOf(y, m, 28)), 20) })
    if (m % 3 === 2 && isoOf(y, m, 14) <= TODAY) mkSInv(S.s7, nextWeekday(isoOf(y, m, 14)), 4 * ri(140, 560), 'Kontorsmaterial')
    if (m === 5) mkSInv(S.s5, nextWeekday(isoOf(y, m, 8)), y === 2024 ? 18000 : y === 2025 ? 19200 : 20000, `Bokslut och årsredovisning ${y - 1}`)

    // Insurance: the year's premium in January, spread over the months (1790 to 6310).
    if (m === 1) {
      const si = mkSInv(S.s6, isoOf(y, 1, 10), 15000, `Företagsförsäkring ${y}`, { acc: '1790', vat: 0, due: isoOf(y, 1, 31), ref: `P${y}-0117` })
      si.acc = '1790'
      insurance[y] = si.id
    }
    if (last <= TODAY) post(last, `Periodisering försäkring ${MONTHS[m - 1]} ${y}`, [{ a: '6310', d: 1250, c: 0 }, { a: '1790', d: 0, c: 1250 }], 'accrual', byFor(last, 'Sara Lind'))

    // Computers and screens are assets; depreciated monthly from the month after.
    if (y === 2024 && m === 3) mkSInv(S.s8, '2024-03-14', 46800, 'Datorer, 3 st', { acc: '1220', ref: '40118' })
    if (y === 2025 && m === 9) mkSInv(S.s8, '2025-09-02', 21600, 'Skärmar och dockor', { acc: '1220', ref: '47302' })
    if (last <= TODAY) {
      let dep = 0
      dep += 1000 // furniture, 60 months from Jan 2022, the last in December 2026
      if (y > 2024 || m >= 4) dep += 1300 // computers, 36 months from Apr 2024
      if ((y === 2025 && m >= 10) || y > 2025) dep += 600 // screens, 36 months from Oct 2025
      post(last, `Avskrivningar ${MONTHS[m - 1]} ${y}`, [{ a: '7832', d: dep, c: 0 }, { a: '1229', d: 0, c: dep }], 'dep', byFor(last, 'Sara Lind'))
    }

    // Card purchases and the bank's fee.
    const feeDay = nextWeekday(first)
    if (feeDay <= TODAY) {
      const fee = y === 2024 ? 125 : 145
      const vk = post(feeDay, 'Avgift företagspaket', [{ a: '6570', d: fee, c: 0 }, { a: '1930', d: 0, c: fee }], 'fee', 'Bankregel')
      bankRow(feeDay, 'Avgift företagspaket', -fee, vk)
    }
    if (!inDecNow) {
      const trips = ri(1, 3)
      for (let i = 0; i < trips; i++) card(nextWeekday(isoOf(y, m, ri(2, 26))), pick(['Tågbolaget Nord', 'Tågbolaget Nord', 'Taxi Väst']), 53 * ri(6, 30), '5800', 6)
      if (r() < 0.6) card(nextWeekday(isoOf(y, m, ri(2, 26))), 'Kafé Linnégatan', 28 * ri(8, 26), '6071', 12)
      if (r() < 0.5) card(nextWeekday(isoOf(y, m, ri(2, 26))), 'Kontorsvaruhuset', 5 * ri(60, 520), '5410', 25)
    }

    // Salaries on the 25th (the 23rd in December), each person paid by the bank.
    const payday = m === 12 ? isoOf(y, 12, 23) : prevWeekday(isoOf(y, m, 25))
    const staff = EMPLOYEES.filter((e) => e.start <= isoOf(y, m, 1) && e.salary[y])
    const rows = staff.map((e) => {
      const gross = e.salary[y]
      const tax = Math.round(gross * e.tax)
      return { emp: e.id, gross, tax, net: gross - tax }
    })
    const gross = rows.reduce((s, x) => s + x.gross, 0)
    const tax = rows.reduce((s, x) => s + x.tax, 0)
    const fees = Math.round(gross * 0.3142)
    const runId = `run-${y}-${String(m).padStart(2, '0')}`
    if (payday <= TODAY) {
      const vk = post(payday, `Lön ${MONTHS[m - 1]} ${y}`, [
        { a: '7210', d: gross, c: 0 },
        { a: '7510', d: fees, c: 0 },
        { a: '2710', d: 0, c: tax },
        { a: '2731', d: 0, c: fees },
        { a: '1930', d: 0, c: gross - tax },
      ], 'salary', byFor(payday, 'Sara Lind'), runId)
      for (const row of rows) bankRow(payday, `Lön ${EMPLOYEES.find((e) => e.id === row.emp)!.name}`, -row.net, vk)
      salaryByMonth[`${y}-${m}`] = { tax, fees }
      runs.push({ id: runId, month: `${MONTHS[m - 1]} ${y}`, payday, rows, fees, state: 'paid', v: vk })
    } else {
      runs.push({ id: runId, month: `${MONTHS[m - 1]} ${y}`, payday, rows, fees, state: 'draft' })
    }

    // The quarter's VAT is settled on its last day (2611 and 2641 to 2650).
    if (m % 3 === 0 && last <= TODAY) {
      const q = m / 3
      vatQuarter[`${y}-${q}`] = 0 // filled after all vouchers exist
      post(last, `Momsredovisning ${quarterName(y, q)}`, [], 'vat', byFor(last, 'Sara Lind'), `vat-${y}-${q}`)
    }
  }

  // ---- December 2026, as it stands today
  // Ljungheden paid invoice (to be matched) and the open invoice K Berg paid privately.
  const lj = mkInvoice(C.c2, '2026-11-10', [line(A.a1, 18), line(A.a3, 3)], { paidDelay: -1, by: 'ChatGPT' })
  const ek = mkInvoice(C.c3, '2026-11-16', [{ text: 'Hosting, extra miljö', qty: 3, unit: 'mån', price: 1200, vat: 25 }], { paidDelay: -1, by: 'Claude' })
  // Tallviken pays late: October's invoice is still open.
  mkInvoice(C.c5, '2026-10-30', [line(A.a1, 9), line(A.a2, 4)], { paidDelay: -1, by: 'Claude' })
  // A draft waiting to be sent.
  mkInvoice(C.c6, '2026-12-10', [line(A.a6, 1), line(A.a2, 12)], { state: 'draft', by: 'Sara Lind', note: 'Workshop 8 dec och skisser för nya bokningssidan.' })

  // Supplier invoices this month: one waiting for attest, two to pay.
  mkSInv(S.s8, '2026-12-04', 5996, 'Dockningsstationer, 4 st', { attest: true, ref: '50721', due: '2027-01-04' })
  const molnDec = mkSInv(S.s2, '2026-12-09', 2960, 'Drift december', { proposed: true, ref: '88412' })
  const kodAnnual = mkSInv(S.s4, '2026-12-10', 14400, 'Årslicens 2027', { proposed: true, ref: 'KV-2027-0193', due: '2027-01-09' })
  card('2026-12-02', 'Tågbolaget Nord', 53 * 14, '5800', 6, 'Claude')

  // Bank rows the agent has not booked yet.
  const bKafe = bankRow('2026-12-03', 'Kortköp Kafé Linnégatan', -448, undefined, { card: true, missing: true })
  const bKontor = bankRow('2026-12-07', 'Kortköp Kontorsvaruhuset', -1345, undefined, { card: true, missing: true })
  const bBerg = bankRow('2026-12-08', 'BG inbet. K BERG', 4500)
  const bTag = bankRow('2026-12-09', 'Kortköp Tågbolaget Nord', -1272, undefined, { card: true })
  const bTaxi = bankRow('2026-12-09', 'Kortköp Taxi Väst', -371, undefined, { card: true, missing: true })
  const bLj = bankRow('2026-12-10', 'BG inbet. Ljungheden Fastigh', 30000)
  const bFrisk = bankRow('2026-12-11', 'Överföring Elin Ström friskvård', -1800)

  // Utlägg: bought privately, booked against 2890 and paid back from the bank.
  const expenses: Expense[] = []
  const expense = (id: string, date: string, text: string, who: string, amount: number, acc: string, rate: number, paidOn?: string) => {
    const vat = vatOf(amount, rate)
    const x: Expense = { id, date, text, who, amount, acc, state: paidOn ? 'paid' : 'open' }
    x.v = post(date, `Utlägg ${who}: ${text.toLowerCase()}`, [{ a: acc, d: amount - vat, c: 0 }, { a: '2641', d: vat, c: 0 }, { a: '2890', d: 0, c: amount }], 'staff', 'Claude', id, `kvitto-${id}.jpg`)
    if (paidOn) {
      const pk = post(paidOn, `Utbetalning utlägg ${who}`, [{ a: '2890', d: amount, c: 0 }, { a: '1930', d: 0, c: amount }], 'staff', 'Claude', id)
      bankRow(paidOn, `Utlägg ${who}`, -amount, pk)
    }
    expenses.push(x)
  }
  expense('x2', '2026-10-07', 'Böcker om tillgänglighet', 'Elin Ström', 636, '6970', 6, '2026-10-23')
  expense('x1', '2026-11-19', 'Parkering kundmöte Borås', 'Johan Ek', 180, '5800', 25, '2026-11-25')
  expense('x3', '2026-12-04', 'Lunch med kund, Kvarnbacken', 'Sara Lind', 504, '6071', 12)

  // ---- skattekonto: F-skatt, the employer's declaration and VAT, each paid in from the bank first
  // Number the vouchers once so the VAT settlements can read their quarters.
  const balanceOf = (acc: string, from: string, to: string) =>
    raw.filter((v) => v.date >= from && v.date <= to).reduce((s, v) => s + v.lines.filter((l) => l.a === acc).reduce((t, l) => t + l.d - l.c, 0), 0)
  for (const v of raw.filter((x) => x.kind === 'vat')) {
    const [, ys, qs] = (v.ref as string).split('-')
    const y = Number(ys)
    const q = Number(qs)
    const from = isoOf(y, (q - 1) * 3 + 1, 1)
    const out = -balanceOf('2611', from, v.date)
    const inn = balanceOf('2641', from, v.date)
    v.lines = [{ a: '2611', d: out, c: 0 }, { a: '2641', d: 0, c: inn }, { a: '2650', d: out - inn >= 0 ? 0 : inn - out, c: out - inn >= 0 ? out - inn : 0 }]
    vatQuarter[`${y}-${q}`] = out - inn
  }

  const agiDue = (y: number, m: number) => nextWeekday(isoOf(y, m, m === 1 || m === 8 ? 17 : 12))
  const vatDue = (y: number, q: number) => (q === 4 ? nextWeekday(isoOf(y + 1, 2, 12)) : nextWeekday(isoOf(y, q * 3 + 2, q === 2 ? 17 : 12)))
  const yearTax: Record<number, number> = {}
  for (const { y, m } of months) {
    const due = agiDue(y, m)
    if (due > '2026-12-31') break
    const items: { text: string; amount: number; lines: Line[] }[] = []
    items.push({ text: `Debiterad preliminärskatt ${MON[m - 1]} ${y}`, amount: fskatt[y], lines: [{ a: '2518', d: fskatt[y], c: 0 }] })
    const pm = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 }
    const sal = salaryByMonth[`${pm.y}-${pm.m}`]
    if (sal) {
      items.push({ text: `Avdragen skatt ${MON[pm.m - 1]} ${pm.y}`, amount: sal.tax, lines: [{ a: '2710', d: sal.tax, c: 0 }] })
      items.push({ text: `Arbetsgivaravgift ${MON[pm.m - 1]} ${pm.y}`, amount: sal.fees, lines: [{ a: '2731', d: sal.fees, c: 0 }] })
    }
    for (let q = 1; q <= 4; q++) {
      for (const vy of [y - 1, y]) {
        const vq = vatQuarter[`${vy}-${q}`]
        if (vq !== undefined && vatDue(vy, q) === due) {
          items.push({ text: `Moms ${quarterName(vy, q)}`, amount: vq, lines: vq >= 0 ? [{ a: '2650', d: vq, c: 0 }] : [{ a: '2650', d: 0, c: -vq }] })
        }
      }
    }
    // The final tax for the year before last is settled with the December charges.
    if (m === 12 && yearTax[y - 1] !== undefined) {
      const t = yearTax[y - 1]
      const paidF = fskatt[y - 1] * 12
      items.push({ text: `Slutlig skatt ${y - 1}`, amount: t - paidF, lines: [{ a: '2512', d: t, c: 0 }, { a: '2518', d: 0, c: paidF }] })
    }
    const total = items.reduce((s, i) => s + i.amount, 0)
    const payDay = prevWeekday(addDays(due, -3))
    if (payDay > TODAY) break
    const vk = post(payDay, 'Inbetalning till skattekontot', [{ a: '1630', d: total, c: 0 }, { a: '1930', d: 0, c: total }], 'skv', byFor(payDay, 'Sara Lind'))
    bankRow(payDay, 'Skatteverket', -total, vk)
    skv.push({ id: `skv${skv.length + 1}`, date: payDay, text: 'Inbetalning', amount: total, v: vk })
    if (due <= TODAY) {
      for (const it of items) {
        const skvLine = it.amount >= 0 ? { a: '1630', d: 0, c: it.amount } : { a: '1630', d: -it.amount, c: 0 }
        const vi = post(due, `Skattekonto: ${it.text.charAt(0).toLowerCase()}${it.text.slice(1)}`, [...it.lines, skvLine], 'skv', byFor(due, 'Sara Lind'))
        skv.push({ id: `skv${skv.length + 1}`, date: due, text: it.text, amount: -it.amount, v: vi })
      }
    }
    // Corporate tax for the year is booked at its end, once the year's result is known.
    if (m === 12 && y < OPEN_YEAR) {
      const from = isoOf(y, 1, 1)
      const to = isoOf(y, 12, 31)
      let result = 0
      for (const v of raw) if (v.date >= from && v.date <= to) for (const l of v.lines) if (Number(l.a[0]) >= 3) result += l.c - l.d
      const taxable = Math.max(0, Math.floor(result / 100) * 100)
      const t = Math.round(taxable * 0.206)
      yearTax[y] = t
      if (t > 0) post(to, `Skatt på årets resultat ${y}`, [{ a: '8910', d: t, c: 0 }, { a: '2512', d: 0, c: t }], 'tax', 'Sara Lind')
    }
  }

  // ---- number the vouchers: one V series per year, in date order
  raw.sort((a, b) => (a.date === b.date ? a.seq - b.seq : a.date < b.date ? -1 : 1))
  const idOf: Record<string, string> = {}
  const counters: Record<number, number> = {}
  const vouchers: Voucher[] = raw.map((v) => {
    const y = Number(v.date.slice(0, 4))
    counters[y] = (counters[y] ?? 0) + 1
    const id = `V${y}-${counters[y]}`
    idOf[v.key] = id
    return { id, y, no: counters[y], date: v.date, text: v.text, lines: v.lines, by: v.by, kind: v.kind, ref: v.ref, att: v.att }
  })
  const fix = (k?: string) => (k ? idOf[k] : undefined)
  for (const i of invoices) {
    i.v = fix(i.v)
    i.pv = fix(i.pv)
  }
  for (const s of sinvoices) {
    s.v = fix(s.v)
    s.pv = fix(s.pv)
  }
  for (const run of runs) run.v = fix(run.v)
  for (const x of expenses) x.v = fix(x.v)
  for (const x of skv) x.v = fix(x.v)
  const bankRows: BankRow[] = bank
    .map(({ vk, ...b }) => ({ ...b, v: fix(vk) }))
    .sort((a, b) => (a.date === b.date ? Number(a.id.slice(1)) - Number(b.id.slice(1)) : a.date < b.date ? -1 : 1))

  // Invoice numbers run in date order from 1001; drafts have none.
  let invNo = 1000
  for (const i of [...invoices].sort((a, b) => (a.date === b.date ? Number(a.id.slice(1)) - Number(b.id.slice(1)) : a.date < b.date ? -1 : 1))) {
    if (i.state !== 'draft') i.no = ++invNo
  }

  // ---- quotes
  const quotes: Quote[] = [
    { id: 'q1', no: 301, cust: 'c6', date: '2026-11-18', valid: '2026-12-18', text: 'Ny bokningssida, etapp 2', net: 86400, state: 'open', sent: '2026-11-18', created: '2026-11-18T10:42' },
    { id: 'q2', no: 300, cust: 'c4', date: '2026-11-02', valid: '2026-12-02', text: 'Eventapp för mässor', net: 124800, state: 'accepted', sent: '2026-11-02', created: '2026-11-02T14:05' },
    { id: 'q3', no: 299, cust: 'c8', date: '2026-10-06', valid: '2026-11-05', text: 'Karttjänst för skogsbruksplaner', net: 58000, state: 'declined', sent: '2026-10-06', created: '2026-10-06T09:18' },
    { id: 'q4', no: 298, cust: 'c2', date: '2026-09-14', valid: '2026-10-14', text: 'Hyresgästportal, förstudie', net: 32000, state: 'accepted', sent: '2026-09-14', created: '2026-09-14T11:30' },
    { id: 'q5', no: 302, cust: 'c1', date: '2026-12-08', valid: '2027-01-07', text: 'Webbshop för plantor', net: 64800, state: 'open', sent: '2026-12-08', created: '2026-12-08T15:51' },
  ]

  // ---- återkommande fakturor: the three support subscriptions billed each month above are the
  // schedules that made those invoices, sent automatically.
  const subLines = (cid: string): SchedLine[] => [
    { text: A.a4.name, qty: 1, unit: A.a4.unit, price: A.a4.price },
    ...(cid === 'c1' ? [{ text: A.a5.name, qty: 1, unit: A.a5.unit, price: A.a5.price }] : []),
  ]
  const schedules: Schedule[] = subscribers.map((cid, k) => ({
    id: `rs${k + 1}`,
    name: cid === 'c1' ? 'Drift och hosting Molnbacka' : `Drift och support ${C[cid].name.split(' ')[0]}`,
    cust: cid,
    every: 1,
    day: 1,
    next: '2027-01-01',
    hour: 8,
    terms: C[cid].terms,
    currency: 'SEK',
    auto: true,
    lines: subLines(cid),
    yourRef: C[cid].ref,
    ourRef: OWNER.name,
    count: invoices.filter((i) => i.cust === cid && i.lines[0]?.text === A.a4.name && i.lines[0]?.qty === 1 && i.date.slice(8) <= '03').length,
    created: `${YEARS[0]}-01-01`,
  })).reverse()

  // ---- kundorder (shown in the menu once Inställningar › Fakturor has them on): the accepted
  // offert for the event app as a confirmed order, its first stage delivered and not yet invoiced,
  // and a workshop order still a draft.
  const orders: Order[] = [
    {
      id: 'o1', no: 1, cust: 'c4', date: '2026-11-04', want: '2026-12-18', lastDelivery: '2026-12-01', currency: 'SEK', yourRef: 'Lisa Hav', ourRef: 'Sara Lind', mark: 'Mässappen',
      lines: [
        { text: 'Eventapp för mässor, etapp 1', qty: 1, unit: 'st', price: 62400, vat: 25, delivered: 1 },
        { text: 'Eventapp för mässor, etapp 2', qty: 1, unit: 'st', price: 62400, vat: 25 },
      ],
      state: 'confirmed', confSent: '2026-11-04', quote: 'q2',
    },
    {
      id: 'o2', no: 2, cust: 'c8', date: '2026-12-09', want: '2027-01-20', currency: 'SEK', ourRef: 'Sara Lind',
      lines: [
        { text: 'Workshop, halvdag', qty: 2, unit: 'st', price: 9600, vat: 25 },
        { text: 'Projektledning', qty: 6, unit: 'tim', price: 1040, vat: 25 },
      ],
      state: 'draft',
    },
  ]

  // ---- assets and accruals
  const assets: Asset[] = [
    { id: 'as1', name: 'Kontorsmöbler', acc: '1220', bought: '2022-01-14', cost: 60000, months: 60, start: '2022-01', sup: 'Möbelhuset (före 2024)' },
    { id: 'as2', name: 'Datorer, 3 st', acc: '1220', bought: '2024-03-14', cost: 46800, months: 36, start: '2024-04', sup: 'Datorhuset Väst AB' },
    { id: 'as3', name: 'Skärmar och dockor', acc: '1220', bought: '2025-09-02', cost: 21600, months: 36, start: '2025-10', sup: 'Datorhuset Väst AB' },
  ]
  const accruals: Accrual[] = YEARS.map((y) => {
    const ms = Array.from({ length: 12 }, (_, i) => isoOf(y, i + 1, lastDayOf(y, i + 1)))
    // Booked on the last day of each month (the app's release day 31), from the January invoice.
    return { id: `acc-${y}`, name: `Företagsförsäkring ${y}`, from: `${y}-01`, to: `${y}-12`, total: 15000, acc: '6310', months: ms, perMonth: 1250, booked: ms.filter((d) => d <= TODAY).length * 1250, day: 31, src: { kind: 'sinv', id: insurance[y] } }
  })

  // ---- deadlines
  const deadlines: Deadline[] = []
  for (const y of YEARS) {
    for (let m = 1; m <= 12; m++) {
      const due = agiDue(y, m)
      const pm = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 }
      if (pm.y < 2024) continue
      deadlines.push({ id: `agi-${pm.y}-${pm.m}`, date: due, title: `Arbetsgivardeklaration ${MONTHS[pm.m - 1]}`, kind: 'agi', done: due < TODAY ? addDays(due, -3) : undefined, href: '/salary' })
    }
    for (let q = 1; q <= 4; q++) {
      const due = vatDue(y, q)
      deadlines.push({ id: `vat-${y}-${q}`, date: due, title: `Momsdeklaration Q${q} ${y}`, kind: 'moms', done: due < TODAY ? addDays(due, -4) : undefined, href: `/reports/vat-declaration?period=${y}-${q}` })
    }
    deadlines.push({ id: `ink-${y}`, date: nextWeekday(isoOf(y + 1, 7, 1)), title: `Inkomstdeklaration 2 för ${y}`, kind: 'ink', done: y < OPEN_YEAR ? isoOf(y + 1, 6, 17) : undefined, href: '/bookkeeping/year-end' })
    deadlines.push({ id: `ar-${y}`, date: nextWeekday(isoOf(y + 1, 7, 31)), title: `Årsredovisning ${y} till Bolagsverket`, kind: 'ar', done: y < OPEN_YEAR ? isoOf(y + 1, 6, 22) : undefined, href: '/bookkeeping/year-end' })
    // F-skatt, as the app's f_skatt rows: one a month while a debit is stated (Moms och skatt says
    // 2600 a month). A month whose debit is still to come on the synced skattekonto carries
    // Skatteverket's amount in its title (#5102). Each is paid in with the month's other charges, so
    // the company marked it klar on the day it paid.
    for (let m = 1; m <= 12; m++) {
      const due = agiDue(y, m)
      const paid = prevWeekday(addDays(due, -3))
      const amount = due >= TODAY ? `: ${kr(fskatt[y])}` : ''
      deadlines.push({ id: `fskatt-${y}-${m}`, date: due, title: `Betala preliminärskatt ${MONTHS[m - 1]} ${y}${amount}`, kind: 'fskatt', done: paid <= TODAY ? paid : undefined, href: '/skattekonto' })
    }
  }
  // The app's generator keeps the recurring rows (AGI, F-skatt, moms) 183 days ahead, so next year's
  // first months are on the list already (RECURRING_HORIZON_DAYS). Skatteverket has not debited those
  // F-skatt months yet, so their titles carry no amount.
  {
    const y = OPEN_YEAR + 1
    const until = addDays(TODAY, 183)
    for (let m = 1; m <= 12; m++) {
      const due = agiDue(y, m)
      if (due > until) break
      const pm = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 }
      deadlines.push({ id: `agi-${pm.y}-${pm.m}`, date: due, title: `Arbetsgivardeklaration ${MONTHS[pm.m - 1]}`, kind: 'agi', href: '/salary' })
      deadlines.push({ id: `fskatt-${y}-${m}`, date: due, title: `Betala preliminärskatt ${MONTHS[m - 1]} ${y}`, kind: 'fskatt', href: '/skattekonto' })
    }
    for (let q = 1; q <= 4; q++) {
      const due = vatDue(y, q)
      if (due <= until) deadlines.push({ id: `vat-${y}-${q}`, date: due, title: `Momsdeklaration Q${q} ${y}`, kind: 'moms', href: `/reports/vat-declaration?period=${y}-${q}` })
    }
  }
  // Kvarskatt, as the app's kvarskatt rows: the slutlig skatt still to come on the skattekonto nets,
  // with the preliminärskatt credited against it, to what is left to pay, on its förfallodag (#5102).
  // Earlier years' were settled before the skattekonto was read, so only typed notices would show them.
  const finalDue = agiDue(OPEN_YEAR, 12)
  const finalLeft = (yearTax[OPEN_YEAR - 1] ?? 0) - fskatt[OPEN_YEAR - 1] * 12
  if (finalDue >= TODAY && finalLeft > 0) {
    const paid = prevWeekday(addDays(finalDue, -3))
    deadlines.push({ id: `kvarskatt-${OPEN_YEAR - 1}`, date: finalDue, title: `Kvarskatt enligt skattekontot: ${kr(finalLeft)}`, kind: 'kvarskatt', done: paid <= TODAY ? paid : undefined, href: '/skattekonto' })
  }
  deadlines.sort((a, b) => (a.date < b.date ? -1 : 1))
  // The November declaration is not sent yet: it waits on its deadline.
  const agiNov = deadlines.find((d) => d.id === 'agi-2026-11')
  if (agiNov) agiNov.done = undefined


  // ---- the agent's proposals, questions and what was done lately
  const proposals: Proposal[] = [
    {
      id: 'p1', no: 412, kind: 'Leverantörsfaktura', title: `Bokför faktura ${molnDec.ref} från Molnverket Norden AB, drift december`,
      why: 'Fakturan kom med e-post 9 dec. Samma konto som de senaste 33 fakturorna från Molnverket.',
      amount: molnDec.total, by: 'Claude', at: '2026-12-09T08:14', apply: { k: 'sinv', sinv: molnDec.id },
      lines: [{ a: '6540', d: molnDec.net, c: 0 }, { a: '2641', d: molnDec.vat, c: 0 }, { a: '2440', d: 0, c: molnDec.total }],
    },
    {
      id: 'p2', no: 413, kind: 'Kategorisering', title: 'Kortköp Tågbolaget Nord 9 dec: resa Göteborg-Stockholm',
      why: 'Kvittot kom med e-post samma dag. Resan står i Saras kalender som kundmöte med Kvarnbacken Förlag.',
      amount: 1272, by: 'Claude', at: '2026-12-09T16:40', apply: { k: 'bank', bank: bTag, acc: '5800', vat: 6, att: 'kvitto-tagbolaget-nord-2026-12-09.pdf' },
      lines: [{ a: '5800', d: 1200, c: 0 }, { a: '2641', d: 72, c: 0 }, { a: '1930', d: 0, c: 1272 }],
    },
    {
      id: 'p3', no: 414, kind: 'Matchning', title: `Inbetalning 10 dec mot faktura ${lj.no}, Ljungheden Fastigheter AB`,
      why: 'Belopp och OCR-nummer stämmer med fakturan, som förföll samma dag.',
      amount: lj.total, by: 'Claude', at: '2026-12-10T09:02', apply: { k: 'match', bank: bLj, inv: lj.id },
      lines: [{ a: '1930', d: lj.total, c: 0 }, { a: '1510', d: 0, c: lj.total }],
    },
    {
      id: 'p4', no: 415, kind: 'Periodisering', title: 'Årslicens 2027 från Kodverket Licenser AB, fördelad på 2027',
      why: 'Licensen gäller januari till december 2027. Kostnaden hör till nästa år: 1200 kr i månaden till 5420 Programvaror.',
      amount: kodAnnual.total, by: 'Claude', at: '2026-12-10T14:25', apply: { k: 'accrual', sinv: kodAnnual.id, months: 12, acc: '5420' },
      lines: [{ a: '1790', d: kodAnnual.net, c: 0 }, { a: '2641', d: kodAnnual.vat, c: 0 }, { a: '2440', d: 0, c: kodAnnual.total }],
    },
    {
      id: 'p5', no: 416, kind: 'Regel', title: 'Ny regel: bokför Telenära Sverige AB på 6212 Mobiltelefon utan att fråga',
      why: 'De senaste 35 fakturorna från Telenära har bokförts på samma konto med 25 % moms.',
      by: 'Claude', at: '2026-12-10T14:31', apply: { k: 'rule', rule: { id: 'r-tele', when: 'Faktura från Telenära Sverige AB', then: '6212 Mobiltelefon, moms 25 %', acc: '6212', vat: 25, count: 0, on: true, by: 'Claude' } },
    },
  ]

  const questions: Question[] = [
    {
      id: 'q-berg', text: `Inbetalningen på 4500 kr den 8 dec kommer från K Berg och saknar OCR. Gäller den faktura ${ek.no} till Ekorrens Bokhandel AB?`,
      why: 'Karin Berg är referens hos Ekorrens, och fakturan på samma belopp förföll 6 dec.',
      evidence: [{ date: '2026-12-08', label: 'BG inbet. K BERG', amount: 4500 }, { date: ek.due, label: `Faktura ${ek.no}, Ekorrens Bokhandel AB, förföll`, amount: ek.total }],
      options: [
        { label: `Ja, faktura ${ek.no}`, result: `Inbetalningen är matchad mot faktura ${ek.no}.`, book: { match: bBerg, inv: ek.id } },
        { label: 'Nej, något annat', result: 'Agenten frågar Karin Berg vad betalningen gäller.' },
      ],
      at: '2026-12-08T10:12',
    },
    {
      id: 'q-frisk', text: 'Elin Ström har fått 1800 kr för ett gymkort. Ska det bokas som skattefritt friskvårdsbidrag?',
      why: 'Kvittot visar årskort på gym, under gränsen för skattefri friskvård (5000 kr per år).',
      evidence: [{ date: '2026-12-11', label: 'Överföring Elin Ström friskvård', amount: -1800 }],
      options: [
        { label: 'Ja, friskvårdsbidrag', result: 'Bokfört på 7699 Friskvård.', book: { bank: bFrisk, acc: '7699', vat: 0 } },
        { label: 'Nej, lägg det på lönen', result: 'Beloppet läggs som förmån på decemberlönen.' },
      ],
      at: '2026-12-11T07:55',
    },
    {
      id: 'q-kafe', text: 'Fikat på Kafé Linnégatan 3 dec, 448 kr: var det med en kund?',
      why: 'Med kund är det representation (6071), annars personalvård (7690). Kvittot saknas fortfarande.',
      evidence: [{ date: '2026-12-03', label: 'Kortköp Kafé Linnégatan', amount: -448 }],
      options: [
        { label: 'Ja, med kund', result: 'Agenten bokför fikat som representation när kvittot kommer.' },
        { label: 'Nej, bara vi', result: 'Agenten bokför fikat som personalvård när kvittot kommer.' },
      ],
      at: '2026-12-04T09:30',
    },
  ]

  // What the agents did lately: read from the newest vouchers they booked.
  const verb: Partial<Record<VKind, string>> = {
    sale: 'Skapade och bokförde kundfaktura',
    inpay: 'Matchade inbetalning',
    purchase: 'Bokförde leverantörsfaktura',
    outpay: 'Bokförde betalning',
    card: 'Bokförde kortköp',
    skv: 'Bokförde skattekontot',
    salary: 'Bokförde lönekörning',
    accrual: 'Periodiserade',
    dep: 'Bokförde avskrivningar',
    vat: 'Bokförde momsredovisning',
  }
  const history: DoneItem[] = vouchers
    .filter((v) => (v.by === 'Claude' || v.by === 'ChatGPT') && v.date >= '2026-11-20' && verb[v.kind])
    .slice(-26)
    .reverse()
    .map((v, i) => ({
      id: `h${i}`,
      at: `${v.date}T${String(8 + (i % 9)).padStart(2, '0')}:${String((i * 17) % 60).padStart(2, '0')}`,
      title: `${verb[v.kind]}: ${v.text.replace(/^Kundfaktura |^Leverantörsfaktura |^Kortköp /, '')}`,
      by: v.by,
      status: 'ok' as const,
      v: v.id,
    }))

  const inbox: InboxDoc[] = [
    { id: 'd1', name: `Faktura ${molnDec.ref} Molnverket Norden AB.pdf`, source: 'E-post', at: '2026-12-09T08:11', amount: molnDec.total, party: 'Molnverket Norden AB', prop: 'p1', state: 'proposal' },
    { id: 'd2', name: 'Kodverket årslicens 2027.pdf', source: 'E-post', at: '2026-12-10T14:20', amount: kodAnnual.total, party: 'Kodverket Licenser AB', prop: 'p4', state: 'proposal' },
    { id: 'd3', name: 'Kvitto Tågbolaget Nord 9 dec.pdf', source: 'E-post', at: '2026-12-09T16:35', amount: 1272, party: 'Tågbolaget Nord', prop: 'p2', state: 'proposal' },
    { id: 'd4', name: 'Hyresavtal Stenhusen 2027.pdf', source: 'Uppladdad av Sara Lind', at: '2026-12-02T11:05', party: 'Stenhusen Fastigheter AB', state: 'filed' },
  ]

  // The archive: every booked underlag by folder, newest first, plus the company's own papers.
  const archive: ArchiveDoc[] = [
    { id: 'ar1', folder: 'Avtal', date: '2026-12-02', title: 'Hyresavtal 2027', file: 'Hyresavtal Stenhusen 2027.pdf', party: 'Stenhusen Fastigheter AB' },
    { id: 'ar2', folder: 'Avtal', date: '2025-02-20', title: 'Anställningsavtal Elin Ström', file: 'anstallningsavtal-elin-strom.pdf', party: 'Elin Ström' },
    { id: 'ar3', folder: 'Avtal', date: '2026-03-09', title: 'Ramavtal drift och support', file: 'ramavtal-kvarnbacken.pdf', party: 'Kvarnbacken Förlag AB' },
    { id: 'ar4', folder: 'Bolagshandlingar', date: '2026-06-22', title: 'Årsredovisning 2025', file: 'arsredovisning-2025.pdf' },
    { id: 'ar5', folder: 'Bolagshandlingar', date: '2025-06-18', title: 'Årsredovisning 2024', file: 'arsredovisning-2024.pdf' },
    { id: 'ar6', folder: 'Bolagshandlingar', date: '2026-05-21', title: 'Protokoll årsstämma 2026', file: 'protokoll-arsstamma-2026.pdf' },
    { id: 'ar7', folder: 'Myndigheter', date: '2026-11-30', title: 'Beslut om preliminärskatt 2027', file: 'skatteverket-prelskatt-2027.pdf', party: 'Skatteverket' },
    { id: 'ar8', folder: 'Myndigheter', date: '2026-02-03', title: 'Registreringsbevis', file: 'registreringsbevis.pdf', party: 'Bolagsverket' },
  ]
  for (const s of sinvoices.filter((x) => x.v).slice(-14).reverse()) {
    archive.push({ id: `ar-${s.id}`, folder: 'Leverantörsfakturor', date: s.date, title: `${S[s.sup].name}, ${s.text.toLowerCase()}`, file: `faktura-${s.ref}.pdf`, party: S[s.sup].name, amount: s.total, v: s.v })
  }
  for (const v of vouchers.filter((x) => x.kind === 'card').slice(-10).reverse()) {
    archive.push({ id: `ar-${v.id}`, folder: 'Kvitton', date: v.date, title: v.text, file: v.att ?? 'kvitto.jpg', amount: v.lines.find((l) => l.a === '1930')?.c, v: v.id })
  }

  // Payments through the bank: Johan prepared the next two due invoices on 10 Dec and they wait for
  // Sara's BankID (Att signera); the one after is signed and planned for its day.
  const toPay = sinvoices.filter((x) => !x.paid && !x.proposed && !x.attest && x.v && x.due >= TODAY).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
  const payOrders: PayOrder[] = toPay.slice(0, 3).map((x, i) => ({
    id: `po${i + 1}`,
    sinv: x.id,
    date: x.due,
    amount: x.total,
    status: i < 2 ? ('approved' as const) : ('accepted' as const),
    by: 'Johan Ek',
    at: i < 2 ? '2026-12-10T16:20' : '2026-12-08T10:05',
    ...(i < 2 ? {} : { signedBy: 'Sara Lind', signedAt: '2026-12-09T09:12' }),
  }))

  const rules: Rule[] = [
    { id: 'r1', when: 'Bankrad "Avgift företagspaket"', then: '6570 Bankkostnader', acc: '6570', vat: 0, count: 35, on: true, by: 'Sara Lind' },
    { id: 'r2', when: 'Faktura från Molnverket Norden AB', then: '6540 IT-tjänster, moms 25 %', acc: '6540', vat: 25, count: 33, on: true, by: 'Claude' },
    { id: 'r3', when: 'Kortköp hos Tågbolaget Nord', then: '5800 Resekostnader, moms 6 %', acc: '5800', vat: 6, count: 41, on: true, by: 'Claude' },
    { id: 'r4', when: 'Inbetalning med OCR som matchar en faktura', then: 'Matcha mot fakturan', acc: '1510', vat: 0, count: 212, on: true, by: 'Sara Lind' },
    { id: 'r5', when: 'Faktura från Städfixarna Väst AB', then: '5060 Städning och renhållning, moms 25 %', acc: '5060', vat: 25, count: 35, on: true, by: 'Claude' },
  ]

  const agents: Agent[] = [
    { id: 'claude', name: 'Claude', who: 'Sara Lind', since: '2026-03-09', via: 'MCP' },
    { id: 'chatgpt', name: 'ChatGPT', who: 'Johan Ek', since: '2026-09-01', via: 'MCP' },
  ]
  const members: Member[] = [
    { name: 'Sara Lind', email: 'sara@exempelbolaget.se', role: 'Ägare', since: '2019-03-12' },
    { name: 'Johan Ek', email: 'johan@exempelbolaget.se', role: 'Admin', since: '2021-08-16' },
    { name: 'Elin Ström', email: 'elin@exempelbolaget.se', role: 'Medarbetare', since: '2025-03-01' },
    { name: 'Karin Ahl', email: 'karin@siffrorochco.se', role: 'Medlem', since: '2024-02-01' },
  ]

  // Budget for the open year: per month, income and costs (whole kronor).
  const budget: Record<string, number[]> = {
    '3001': [218000, 218000, 225000, 225000, 225000, 214000, 110000, 186000, 225000, 232000, 232000, 170000],
    '5010': Array(12).fill(13200),
    '65xx': Array(12).fill(9000),
    '7xxx': Array(12).fill(176000),
    'other': Array(12).fill(14000),
  }

  return {
    vouchers,
    opening,
    customers: CUSTOMERS,
    suppliers: SUPPLIERS,
    articles: ARTICLES,
    invoices,
    quotes,
    orders,
    schedules,
    sinvoices,
    bank: bankRows,
    bankOpening,
    skv,
    assets,
    accruals,
    employees: EMPLOYEES,
    runs,
    deadlines,
    expenses,
    proposals,
    questions,
    history,
    inbox,
    payOrders,
    archive,
    rules,
    agents,
    members,
    budget,
    // What the staff reported themselves this month and the employer has not decided yet.
    absence: [
      { id: 'ab1', emp: 'e3', type: 'vab', from: '2026-12-10', to: '2026-12-10', note: 'Sonen hade feber' },
      { id: 'ab2', emp: 'e2', type: 'vacation', from: '2026-12-28', to: '2026-12-30', note: 'Mellandagarna' },
    ],
    // Tillägg the staff reported on the pay types opened to them (Restid, Mattillägg), not decided yet.
    payReports: [
      { id: 'pr1', emp: 'e2', date: '2026-12-09', code: '710', text: 'Restid', unit: 'tim', qty: 3, price: 180, note: 'Resa till kund i Borås' },
      { id: 'pr2', emp: 'e3', date: '2026-12-07', code: '720', text: 'Mattillägg', unit: 'st', qty: 2, price: 95, note: 'Heldag på mässan i Malmö' },
    ],
    // Utlägg the staff reported with their receipts (#5091), not decided yet: one read in full, one
    // whose amount the reading missed and the employee states.
    expenseReports: [
      { id: 'er1', emp: 'e2', date: '2026-12-09', text: 'Taxi från kundmöte i Borås', amount: 348, receipt: 'kvitto-taxi-2026-12-09.jpg', merchant: 'Taxi Väst', acc: '5800', vat: 6 },
      { id: 'er2', emp: 'e3', date: '2026-12-10', stated: 612, receipt: 'kvitto-2026-12-10.jpg', merchant: 'Café Kronhuset', acc: '6071', vat: 12 },
    ],
  }
}

// ---------------------------------------------------------------- reading the books

export type Ledger = {
  /** Balance per account at the end of `to`, from the opening balance on. */
  balances: (to: string, from?: string) => Record<string, number>
  /** Movement per account between two dates (both included). */
  movement: (from: string, to: string) => Record<string, number>
}

/** Opening balances (IB) of a year: last year's closing for 1xxx-2xxx, its result moved into 2091. */
export function openingFor(year: number, vouchers: Voucher[], opening: Record<string, number>): Record<string, number> {
  const ib: Record<string, number> = { ...opening }
  for (let y = YEARS[0]; y < year; y++) {
    let result = 0
    for (const v of vouchers) {
      if (v.y !== y) continue
      for (const l of v.lines) {
        const amt = l.d - l.c
        if (Number(l.a[0]) <= 2) ib[l.a] = (ib[l.a] ?? 0) + amt
        else result += amt
      }
    }
    ib['2091'] = (ib['2091'] ?? 0) + result
  }
  return ib
}

/** Sum of debit minus credit per account for the vouchers between two dates. */
export function movementOf(vouchers: Voucher[], from: string, to: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const v of vouchers) {
    if (v.date < from || v.date > to) continue
    for (const l of v.lines) out[l.a] = (out[l.a] ?? 0) + l.d - l.c
  }
  return out
}

export function voucherTotal(v: Voucher): number {
  return v.lines.reduce((s, l) => s + l.d, 0)
}

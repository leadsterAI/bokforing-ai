// What the visitor did, kept in the browser (localStorage) on top of the generated books, so a
// reload shows the same screen. The demo company is generated from its seed each time; only the
// visitor's own changes are stored. A company the visitor signs up with starts empty.
import { createContext, createElement, useContext, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import {
  ACCOUNTS, COMPANY, DIM_VALUES, OPEN_YEAR, OWNER, SYSTEM_DIMS, TODAY, YEARS, generateDemo, vatOf,
  type Accrual, type AccrualMonth, type Article, type Delivery, type ArchiveDoc, type Asset, type InboxDoc, type PayOrder, type BankRow, type Customer, type Deadline, type Demo, type Dim, type DimVal, type DoneItem, type Employee,
  type Expense, type Invoice, type InvLine, type Line, type Order, type Proforma, type Proposal, type Trip, type Question, type Quote, type Rule, type SalaryRun, type Schedule, type SInvoice, type Supplier, type Voucher, type VKind,
} from './model'
import { addDays, dateText, kr, lastDayOf, MONTHS, nextWeekday, num } from './format'
import { NAME as BRAND_NAME } from '../brand-core'
import { bookingMode, booksOnSend, ocrOf, saleLines } from './views/invkit'
import { PAY_INPUTS_KEY, payInputsOf } from './views/paykit'
import { bankDay, cadenceOf, isBig, monthAfter, nextBankDay, periodsOf, vatDeadline, vatDeadlineId, vatPeriod, type Cadence } from './vatperiods'

const KEY = 'bf-portal-v1'

export type Own = { id: string; name: string; form: 'AB' | 'EF'; created: string }
export type User = { name: string; email: string }
export type Upload = {
  id: string
  name: string
  size: number
  at: string
  readyAt: number
  where: 'inkorg' | 'arkiv'
  /** The bank row it is the receipt for, when the agent found one. */
  bank?: string
  party: string
  acc: string
  vat: number
  gross: number
  state: 'proposal' | 'booked' | 'rejected'
  v?: string
}
/** An inbox document picked as a new verifikat's underlag: one from the inbox (with the agent's
 *  proposal for it, if any) or one the person uploaded. */
export type InboxPick = { key: string; name: string; label: string; prop?: string; upload?: string }
export type Overlay = {
  vouchers: Voucher[]
  invoices: Invoice[]
  invPatch: Record<string, Partial<Invoice>>
  /** Changes to a booked verifikat that are not rättelser: an underlag linked later, Inget underlag krävs. */
  vPatch: Record<string, Partial<Voucher>>
  sinv: SInvoice[]
  sinvPatch: Record<string, Partial<SInvoice>>
  bank: BankRow[]
  bankPatch: Record<string, Partial<BankRow>>
  props: Record<string, { s: 'ok' | 'no' | 'later'; at: string; v?: string }>
  qs: Record<string, { a: string; at: string; result: string }>
  uploads: Upload[]
  done: DoneItem[]
  customers: Customer[]
  suppliers: Supplier[]
  articles: Article[]
  employees: Employee[]
  /** A run's marks by key: approved (the run's id), review:<id>, payslips:<id>, check:<id>:<employee>,
   *  payday:<id> (Utbetalning changed on a draft) and gone:<id> (a generated draft taken away with
   *  Radera utkast). */
  runs: Record<string, string>
  /** Lönekörningar started here (Starta lönekörning), drafts until approved. */
  newRuns: SalaryRun[]
  vat: Record<string, string>
  dl: Record<string, string>
  ye: Record<string, string>
  rules: Rule[]
  ruleOff: Record<string, boolean>
  settings: Record<string, string | boolean>
  banks: { bank: string; at: string; rows: number }[]
  steps: Record<string, string>
  invites: { email: string; role: string; at: string; konsult?: boolean }[]
  imports: { kind: string; name: string; at: string }[]
  expenses: Expense[]
  accruals: Accrual[]
  /** Changes to any periodisering (the generated ones too): its months as installments, status, day, end. */
  accPatch: Record<string, Partial<Accrual>>
  /** Budgets made here, and changes to any (null: removed). */
  budgets: Budget[]
  budgetPatch: Record<string, Partial<Budget> | null>
  quotes: Quote[]
  qPatch: Record<string, Partial<Quote>>
  reminders: Record<string, string>
  assets: Asset[]
  dls: Deadline[]
  /** Redigera deadline on any row (own or generated); null: taken away (a generated one is dismissed, as the app's). */
  dlEdit: Record<string, Partial<Deadline> | null>
  /** Dimensioner: the company's own dimensions, changes to any (null: removed), its added values and their changes. */
  dims: Dim[]
  dimPatch: Record<number, Partial<Dim> | null>
  dimVals: DimVal[]
  dimValPatch: Record<string, Partial<DimVal> | null>
  /** A posted line's tags as changed afterwards (by `${voucher}:${line}`), and the log of each change. */
  lineTags: Record<string, DimTags>
  retags: Retag[]
  /** Redigera konto: what was changed on an account (name, description, momskod, momsruta, standard moms, SRU, active). */
  accEdit: Record<string, AccEdit>
  /** Dimensionsregler per account: Krävs blocks a booking without a value; Förval and Låst fill it in. */
  dimRules: DimRule[]
  /** The employer's decision on absence an employee reported (Frånvaro att godkänna). */
  absence: Record<string, { s: 'ok' | 'no'; at: string }>
  /** The employer's decision on a tillägg an employee reported (Tillägg att godkänna, #5153). */
  payReports: Record<string, { s: 'ok' | 'no'; at: string }>
  /** The employer's decision on an utlägg an employee reported (#5091), and the note they sent with a no. */
  expenseReports: Record<string, { s: 'ok' | 'no'; at: string; note?: string }>
  /** Utlägg paid through the bank (Betala via banken): a draft until approved and signed. */
  xpay: XPay[]
  /** Betalfiler made from Leverantörsfakturor (Skapa betalfil): what each pays, for whom and when. */
  payFiles: PayFile[]
  /** Payments of supplier invoices through the bank made here, and changes to any (the seeds too). */
  payOrders: PayOrder[]
  poPatch: Record<string, Partial<PayOrder>>
  /** Verifikat saved as drafts (Spara som utkast, Öppna som utkast): no number until booked. */
  drafts: VDraft[]
  /** Rättelser inside a verifikat (Stryk rader, Ändra text eller datum): the app's rättelse log. */
  rattelser: Rattelse[]
  /** Documents taken out of Inkommande (Ta bort ur Inkorgen): a seed document's or an upload's id,
   *  when and by whom. They stay in the archive and come back with Lägg tillbaka. */
  inboxGone: Record<string, { at: string; by: string }>
  /** Skattekonto rows hidden with Ignorera: the row's id and when. */
  skvIgnored: Record<string, string>
  /** Skattekonto rows linked to a verifikat here (Matcha, Skapa verifikat manuellt): the row's id and the verifikat's. */
  skvLinked: Record<string, string>
  /** Changes to a customer or supplier card (Redigera, Arkivera, Ta bort as gone). */
  custPatch: Record<string, Partial<Customer> & { gone?: boolean }>
  supPatch: Record<string, Partial<Supplier> & { gone?: boolean }>
  empPatch: Record<string, Partial<Employee>>
  assetPatch: Record<string, Partial<Asset> & { gone?: boolean }>
  artPatch: Record<string, Partial<Article> & { gone?: boolean }>
  /** Förmåner and återkommande lönerader on an employee's card. */
  benefits: Benefit[]
  payLines: PayLine[]
  /** An employee's login for tid- och frånvarorapportering: invited or active, with the day. */
  logins: Record<string, { state: 'invited' | 'active' | 'none'; at: string }>
  /** Slå ihop: a duplicate customer's id, and the customer its invoices moved to. */
  merged: Record<string, string>
  /** Kundorder made here, and changes to any order (gone = Ta bort). */
  orders: Order[]
  orderPatch: Record<string, Partial<Order> & { gone?: boolean }>
  /** Återkommande scheman made here, and changes to any (gone = Ta bort). */
  schedules: Schedule[]
  schedPatch: Record<string, Partial<Schedule> & { gone?: boolean }>
  /** Proformafakturor made here, and their later states. */
  proformas: Proforma[]
  pfPatch: Record<string, Partial<Proforma>>
  /** The körjournal's trips. */
  trips: Trip[]
  /** Proposals made during the visit (a payment Synka bank nu brought in, to be matched). */
  proposals: Proposal[]
}

/** A förmån on an employee's card: its value per month is added to each pay run from its first day. */
export type Benefit = { id: string; emp: string; type: string; text: string; monthly: number; from: string; to?: string }
/** An återkommande lönerad: a deduction each month, or a text on each payslip. */
export type PayLine = { id: string; emp: string; type: string; text: string; amount: number; from: string; to?: string }

/** A betalfil (pain.001) made from the supplier invoice list: one line per invoice it pays. */
export type PayFile = { id: string; at: string; lines: { sinv: string; date: string; amount: number }[]; total: number; cancelled?: string }

/** One bank payment of one person's utlägg, to the account on their employee card. */
/** Utlägg paid through the bank: a draft to approve, approved and waiting for a BankID signature, then
 *  signed (planned for its day). link: Be någon annan signera. */
export type XPay = { id: string; claims: string[]; who: string; amount: number; date: string; msg: string; state: 'draft' | 'approved' | 'signed'; at: string; link?: PayOrder['link'] }
export type State = {
  v: 1
  active: string
  own: Own[]
  user: User | null
  ov: Record<string, Overlay>
  year: Record<string, number>
  side: boolean
  /** Favoriter: the menu rows the person pinned, as their hrefs in the order they were added (the
   *  app's ui_state.nav_favorites, per person, so the same in every company). Absent = none. */
  fav?: string[]
}

/** How many favourites a person can keep, as the app's NAV_FAVORITES_CAP. */
export const FAVORITES_CAP = 12

export const emptyOverlay = (): Overlay => ({
  vouchers: [], vPatch: {}, invoices: [], invPatch: {}, sinv: [], sinvPatch: {}, bank: [], bankPatch: {}, props: {}, qs: {}, uploads: [], done: [],
  customers: [], suppliers: [], articles: [], employees: [], runs: {}, newRuns: [], vat: {}, dl: {}, ye: {}, rules: [], ruleOff: {}, settings: {},
  banks: [], steps: {}, invites: [], imports: [], expenses: [], accruals: [], accPatch: {}, budgets: [], budgetPatch: {}, quotes: [], qPatch: {}, reminders: {}, assets: [], dls: [], dlEdit: {}, dims: [], dimPatch: {}, dimVals: [], dimValPatch: {}, lineTags: {}, retags: [], accEdit: {}, dimRules: [], absence: {}, payReports: {}, expenseReports: {}, xpay: [],
  custPatch: {}, supPatch: {}, merged: {}, empPatch: {}, artPatch: {}, benefits: [], payLines: [], logins: {}, assetPatch: {}, payFiles: [], skvIgnored: {}, skvLinked: {}, inboxGone: {}, payOrders: [], poPatch: {}, drafts: [], rattelser: [],
  orders: [], orderPatch: {}, schedules: [], schedPatch: {}, proformas: [], pfPatch: {}, trips: [], proposals: [],
})

const initial = (): State => ({ v: 1, active: 'demo', own: [], user: null, ov: { demo: emptyOverlay() }, year: { demo: OPEN_YEAR }, side: false })

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return initial()
    const s = JSON.parse(raw) as State
    if (s?.v !== 1 || !s.ov) return initial()
    // An overlay saved by an older build gets the fields added since.
    for (const id of Object.keys(s.ov)) s.ov[id] = { ...emptyOverlay(), ...s.ov[id] }
    if (!s.ov[s.active]) s.active = 'demo'
    return s
  } catch {
    return initial()
  }
}

function save(s: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    // Storage full or blocked: the stand-in still works for this visit.
  }
}

// ---------------------------------------------------------------- the generated base

let demoCache: Demo | null = null
export const demoBase = () => (demoCache ??= generateDemo())

const emptyBase = (): Demo => ({
  vouchers: [], opening: {}, customers: [], suppliers: [], articles: demoBase().articles, invoices: [], quotes: [], orders: [], schedules: [], sinvoices: [], bank: [], bankOpening: 0,
  skv: [], assets: [], accruals: [], employees: [], runs: [], deadlines: [], expenses: [], proposals: [], questions: [], history: [], inbox: [], payOrders: [], archive: [],
  rules: [], agents: [], members: [], budget: {}, absence: [], payReports: [], expenseReports: [],
})

// ---------------------------------------------------------------- books: the base with the visitor's changes

export type BankView = BankRow & { balance: number }
/** Inställningar › Företagsuppgifter as the documents print them: what was saved there, else the
 *  company's own (the demo company's, or the name a signed-up company gave). */
export type CompanyCard = {
  name: string
  /** Empty until a valid number is saved (then it cannot be changed, as the app's). */
  org: string
  street: string
  postal: string
  city: string
  /** Säte: printed on the årsredovisning and invoices. */
  seat: string
  phone: string
  email: string
  web: string
  /** "Exempelgatan 1, 411 01 Göteborg", or '' with no address saved. */
  address: string
}

export const ORG_RE = /^\d{6}-?\d{4}$/

function companyCard(demo: boolean, own: Own | undefined, s: Record<string, string | boolean>, user: User): CompanyCard {
  const str = (k: string, d: string) => (typeof s[k] === 'string' && String(s[k]).trim() ? String(s[k]).trim() : d)
  const savedOrg = typeof s['co-org'] === 'string' && ORG_RE.test(String(s['co-org']).trim()) ? String(s['co-org']).trim() : ''
  const street = str('co-address', demo ? 'Exempelgatan 1' : '')
  const postal = str('co-postal', demo ? '411 01' : '')
  const city = str('co-city', demo ? COMPANY.city : '')
  return {
    name: str('co-name', demo ? COMPANY.name : own?.name ?? 'Mitt bolag'),
    org: demo ? COMPANY.org : savedOrg,
    street,
    postal,
    city,
    seat: str('co-seat', demo ? COMPANY.city : city),
    phone: str('co-phone', demo ? COMPANY.phone : ''),
    email: str('co-email', demo ? COMPANY.email : user.email),
    web: str('co-web', demo ? `https://${COMPANY.web}` : '').replace(/^https?:\/\//i, ''),
    address: [street, [postal, city].filter(Boolean).join(' ')].filter(Boolean).join(', '),
  }
}

export type Books = {
  id: string
  demo: boolean
  /** The company's name: Företagsuppgifter's, else its own (co.name). */
  name: string
  form: 'AB' | 'EF'
  org: string
  /** Företagsuppgifter as saved, for documents. */
  co: CompanyCard
  user: User
  years: number[]
  year: number
  from: string
  to: string
  base: Demo
  ov: Overlay
  vouchers: Voucher[]
  voucher: (id?: string) => Voucher | undefined
  invoices: Invoice[]
  quotes: Quote[]
  /** Kundorder, newest first; Ta bort removes one (its number is never given again). */
  orders: Order[]
  /** The next order's number: one past every number given, removed ones too. */
  nextOrderNo: number
  /** Återkommande scheman, newest first. */
  schedules: Schedule[]
  /** Proformafakturor, newest first. */
  proformas: Proforma[]
  /** The next PF- number (PF-001 is 1). */
  nextPf: number
  sinvoices: SInvoice[]
  bank: BankView[]
  bankOpening: number
  bankConnected: boolean
  customers: Customer[]
  suppliers: Supplier[]
  articles: Article[]
  employees: Employee[]
  runs: (Demo['runs'][number] & { approved?: string; review?: string })[]
  deadlines: (Deadline & { doneAt?: string })[]
  proposals: (Proposal & { st?: Overlay['props'][string] })[]
  openProposals: Proposal[]
  questions: (Question & { ans?: Overlay['qs'][string] })[]
  done: DoneItem[]
  uploads: Upload[]
  /** The documents in Inkommande from the generated books, without the ones taken out. */
  inbox: InboxDoc[]
  /** Payments of supplier invoices through the bank (Betalningar). */
  payOrders: PayOrder[]
  /** Verifikat drafts, newest first. */
  drafts: VDraft[]
  archive: ArchiveDoc[]
  rules: Rule[]
  expenses: Expense[]
  /** Utlägg payments through the bank, newest first. */
  xpays: XPay[]
  /** Betalfiler made here, oldest first. */
  payFiles: PayFile[]
  accruals: AccrualView[]
  /** The budgets of every year, the generated one first. */
  budgets: Budget[]
  assets: Asset[]
  settings: Record<string, string | boolean>
  steps: Record<string, string>
  opening: Record<string, number>
  custName: (id: string) => string
  supName: (id: string) => string
  /** Dimensioner: the register in its order (sort, then number), every value, a line's tags and the re-tag log. */
  dims: Dim[]
  dimVals: DimVal[]
  lineDims: (vid: string, i: number) => DimTags
  retags: Retag[]
  accEdit: Record<string, AccEdit>
  dimRules: DimRule[]
}

/** A line's dimension tags: the value's code by dimension number. */
export type DimTags = Record<number, string>
export type AccEdit = { name?: string; desc?: string; vatTr?: string; vatBox?: string; vatRate?: string; sru?: string; active?: boolean }
export type DimRule = { id: string; acc: string; dim: number; type: 'required' | 'default' | 'fixed'; code?: string; on: boolean }
/** One Ändra dimensioner on a posted line: what it was, what it became, why, when and by whom. */
export type Retag = { vid: string; i: number; before: DimTags; after: DimTags; reason: string; at: string; by: string }

/** A line's tags as the verifikat page writes them: "Kostnadsställe: Utveckling · Projekt: Molnbacka
 *  webbshop", the value's name when it differs from its code, "Dim N" for a dimension not in the register. */
export function dimTagText(b: Books, tags: DimTags): string {
  return Object.entries(tags)
    .filter(([, code]) => !!code)
    .sort(([x], [y]) => Number(x) - Number(y))
    .map(([no, code]) => {
      const d = b.dims.find((x) => x.no === Number(no))
      const v = b.dimVals.find((x) => x.dim === Number(no) && x.code === code)
      return `${d?.name ?? `Dim ${no}`}: ${v && v.name !== v.code ? v.name : code}`
    })
    .join(' · ')
}

const byDate = <T extends { date: string }>(a: T, b: T) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)

export function buildBooks(s: State, id = s.active): Books {
  const demo = id === 'demo'
  const own = s.own.find((o) => o.id === id)
  const base = demo ? demoBase() : emptyBase()
  const ov = s.ov[id] ?? emptyOverlay()
  const years = demo ? YEARS : [OPEN_YEAR]
  const year = s.year[id] ?? OPEN_YEAR
  const from = year ? `${year}-01-01` : `${years[0]}-01-01`
  const to = year ? `${year}-12-31` : `${years[years.length - 1]}-12-31`

  const patch = <T extends { id: string }>(xs: T[], p: Record<string, Partial<T>>) => xs.map((x) => (p[x.id] ? { ...x, ...p[x.id] } : x))
  const vouchers = patch([...base.vouchers, ...ov.vouchers], ov.vPatch).sort((a, b) => (a.date === b.date ? (a.y === b.y ? a.no - b.no : a.y - b.y) : byDate(a, b)))
  const vmap = new Map(vouchers.map((v) => [v.id, v]))
  // Slå ihop moved a duplicate's invoices to the customer kept (a chain of merges ends at the last).
  const keptOf = (cid: string) => {
    let x = cid
    for (let n = 0; n < 8 && ov.merged[x]; n++) x = ov.merged[x]
    return x
  }
  const invoices = [...patch(base.invoices, ov.invPatch), ...patch(ov.invoices, ov.invPatch)].map((i) => (ov.merged[i.cust] ? { ...i, cust: keptOf(i.cust) } : i))
  // A document taken out of Inkommande takes the agent's reading of it along, as the app's: its
  // proposal, and the supplier invoice the agent proposed from it.
  const gone = new Set(base.inbox.filter((d) => ov.inboxGone[d.id] && d.prop).map((d) => d.prop as string))
  const goneSinv = new Set([...base.proposals, ...ov.proposals].flatMap((p) => (gone.has(p.id) && 'sinv' in p.apply ? [p.apply.sinv] : [])))
  const sinvoices = [...patch(base.sinvoices, ov.sinvPatch), ...patch(ov.sinv, ov.sinvPatch)].filter((x) => !(x.proposed && goneSinv.has(x.id)))
  const bankRows = [...patch(base.bank, ov.bankPatch), ...patch(ov.bank, ov.bankPatch)].sort(byDate)
  let bal = base.bankOpening
  const bank = bankRows.map((b) => ({ ...b, balance: (bal += b.amount) }))
  // Every card, archived ones too (their invoices still name them); a deleted one is gone.
  const customers = patch([...base.customers, ...ov.customers], ov.custPatch).filter((c) => !ov.custPatch[c.id]?.gone)
  const suppliers = patch([...base.suppliers, ...ov.suppliers], ov.supPatch).filter((x) => !ov.supPatch[x.id]?.gone)
  const proposals = [...base.proposals, ...ov.proposals].filter((p) => !gone.has(p.id)).map((p) => ({ ...p, st: ov.props[p.id] }))
  const quotes = patch([...base.quotes, ...ov.quotes], ov.qPatch)
  const allOrders = patch([...base.orders, ...ov.orders], ov.orderPatch)
  const orders = allOrders.filter((o) => !ov.orderPatch[o.id]?.gone).sort((x, y) => (x.date === y.date ? y.no - x.no : x.date < y.date ? 1 : -1))
  const rules = [...base.rules, ...ov.rules].map((r) => (ov.ruleOff[r.id] !== undefined ? { ...r, on: !ov.ruleOff[r.id] } : r))
  const user = s.user ?? OWNER
  // Periodiseringar with their months as installments: a generated one's read from the books (its
  // monthly verifikat), a changed or visitor-made one's as stored.
  const accrualPosts = new Map<string, string>()
  for (const v of base.vouchers) if (v.kind === 'accrual' && v.text.startsWith('Periodisering försäkring')) accrualPosts.set(v.date, v.id)
  const accruals = [...base.accruals, ...ov.accruals].map((a0) => {
    const a = { ...a0, ...ov.accPatch[a0.id] }
    const plan: AccrualMonth[] =
      a.plan ??
      a.months.map((date, i) => {
        const v = accrualPosts.get(date)
        const amount = i === a.months.length - 1 ? a.total - a.perMonth * (a.months.length - 1) : a.perMonth
        return { month: date.slice(0, 7), amount, date, state: v ? ('posted' as const) : ('pending' as const), v }
      })
    const booked = plan.filter((m) => m.state === 'posted').reduce((x, m) => x + m.amount, 0)
    const status = a.status ?? (plan.every((m) => m.state !== 'pending') ? 'completed' : 'active')
    return { ...a, plan, booked, status }
  })
  const co = companyCard(demo, own, ov.settings, user)
  const form: 'AB' | 'EF' = demo ? 'AB' : own?.form ?? 'AB'
  return {
    id,
    demo,
    name: co.name,
    form,
    org: co.org,
    co,
    user,
    years,
    year,
    from,
    to,
    base,
    ov,
    vouchers,
    voucher: (vid) => (vid ? vmap.get(vid) : undefined),
    invoices,
    quotes,
    orders,
    nextOrderNo: Math.max(0, ...allOrders.map((o) => o.no)) + 1,
    proformas: patch(ov.proformas, ov.pfPatch).sort((x, y) => y.pf - x.pf),
    nextPf: Math.max(0, ...ov.proformas.map((p) => p.pf)) + 1,
    schedules: [...patch(base.schedules, ov.schedPatch), ...patch(ov.schedules, ov.schedPatch)].filter((x) => !ov.schedPatch[x.id]?.gone).sort((x, y) => (x.created === y.created ? 0 : x.created < y.created ? 1 : -1)),
    sinvoices,
    bank,
    bankOpening: base.bankOpening,
    bankConnected: demo || ov.banks.length > 0,
    customers,
    suppliers,
    articles: patch([...base.articles, ...ov.articles], ov.artPatch).filter((a) => !ov.artPatch[a.id]?.gone),
    employees: patch([...base.employees, ...ov.employees], ov.empPatch),
    // ov.runs holds when a run was approved, and under review:<id> when it was sent for review; a
    // generated draft taken away is gone:<id>, a draft's new Utbetalning payday:<id>, Markera som
    // betald paid:<id> and the verifikat Bokför made v:<id>.
    runs: [...base.runs.filter((r) => !ov.runs[`gone:${r.id}`]), ...ov.newRuns]
      .map((r) => ({
        ...r,
        payday: ov.runs[`payday:${r.id}`] ?? r.payday,
        state: ov.runs[`paid:${r.id}`] ? ('paid' as const) : r.state,
        v: ov.runs[`v:${r.id}`] ?? r.v,
        approved: ov.runs[r.id],
        review: ov.runs[`review:${r.id}`],
      }))
      .sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)),
    deadlines: [...base.deadlines, ...ov.dls, ...settingDeadlines(ov.settings, ov.dl), ...vatDeadlines(ov.settings, ov.dl, form)]
      .filter((d) => ov.dlEdit[d.id] !== null && agiWanted(d, ov, base) && vatWanted(d, ov) && fskattWanted(d, ov, demo))
      .map((d) => onThe26th(d, ov))
      .map((d) => ({ ...d, ...ov.dlEdit[d.id], doneAt: ov.dl[d.id] === '' ? undefined : ov.dl[d.id] ?? d.done }))
      .sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : (x.time ?? '') < (y.time ?? '') ? -1 : 1)),
    proposals,
    openProposals: proposals.filter((p) => !p.st),
    questions: base.questions.map((q) => ({ ...q, ans: ov.qs[q.id] })),
    done: [...ov.done, ...base.history].sort((a, b) => (a.at < b.at ? 1 : -1)),
    uploads: ov.uploads.filter((u) => !ov.inboxGone[u.id]),
    inbox: base.inbox.filter((d) => !ov.inboxGone[d.id]),
    payOrders: patch([...base.payOrders, ...ov.payOrders], ov.poPatch),
    drafts: [...ov.drafts].sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0)),
    archive: base.archive,
    rules,
    expenses: [...base.expenses, ...ov.expenses].map((x) => {
      if (ov.settings[`expense-paid-${x.id}`]) return { ...x, state: 'paid' as const }
      const pay = ov.xpay.find((p) => p.claims.includes(x.id))
      return pay ? { ...x, bank: { id: pay.id, date: pay.date, state: pay.state } } : x
    }),
    xpays: [...ov.xpay].reverse(),
    payFiles: ov.payFiles,
    accruals,
    budgets: [...baseBudgets(base), ...ov.budgets].flatMap((x) => {
      const p = ov.budgetPatch[x.id]
      return p === null ? [] : [{ ...x, ...p }]
    }),
    assets: patch([...base.assets, ...ov.assets], ov.assetPatch).filter((x) => !ov.assetPatch[x.id]?.gone),
    settings: ov.settings,
    steps: ov.steps,
    opening: base.opening,
    custName: (cid) => customers.find((c) => c.id === cid)?.name ?? 'Okänd kund',
    supName: (sid) => suppliers.find((x) => x.id === sid)?.name ?? 'Okänd leverantör',
    dims: [...SYSTEM_DIMS, ...ov.dims]
      .filter((d) => ov.dimPatch[d.no] !== null)
      .map((d) => ({ ...d, ...ov.dimPatch[d.no] }))
      .sort((x, y) => x.sort - y.sort || x.no - y.no),
    dimVals: [...(demo ? DIM_VALUES : []), ...ov.dimVals]
      .filter((v) => ov.dimValPatch[v.id] !== null && ov.dimPatch[v.dim] !== null)
      .map((v) => ({ ...v, ...ov.dimValPatch[v.id] })),
    lineDims: (vid, i) => ov.lineTags[`${vid}:${i}`] ?? vmap.get(vid)?.lines[i]?.dims ?? {},
    retags: ov.retags,
    accEdit: ov.accEdit,
    dimRules: ov.dimRules,
  }
}

// ---------------------------------------------------------------- reading the books

/** Debit minus credit per account for the vouchers between two dates. */
export function movement(b: Books, from: string, to: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const v of b.vouchers) {
    if (v.date < from || v.date > to) continue
    for (const l of v.lines) out[l.a] = (out[l.a] ?? 0) + l.d - l.c
  }
  return out
}

/** movement() for the lines tagged with one of `codes` in dimension `dim` (a report's dimension filter). */
export function movementDim(b: Books, from: string, to: string, dim: number, codes: string[]): Record<string, number> {
  const out: Record<string, number> = {}
  const want = new Set(codes)
  for (const v of b.vouchers) {
    if (v.date < from || v.date > to) continue
    v.lines.forEach((l, i) => {
      if (want.has(b.lineDims(v.id, i)[dim])) out[l.a] = (out[l.a] ?? 0) + l.d - l.c
    })
  }
  return out
}

/** Opening balances of a year: last year's closing balance accounts, earlier results moved into 2091. */
export function openingOf(b: Books, year: number): Record<string, number> {
  const ib: Record<string, number> = { ...b.opening }
  for (const v of b.vouchers) {
    if (v.y >= year) continue
    for (const l of v.lines) {
      const amt = l.d - l.c
      if (Number(l.a[0]) <= 2) ib[l.a] = (ib[l.a] ?? 0) + amt
      else ib['2091'] = (ib['2091'] ?? 0) + amt
    }
  }
  return ib
}

/** An account's balance at the end of a day. */
/**
 * The skattekonto as the demo syncs it from Skatteverket: the saldo, and the debits still to come on
 * the next draw day (the month's F-skatt, November's AGI and what is left of 2025's slutlig skatt).
 */
export function skattekontoNow(b: Books): { saldo: number; next: string; upcoming: { id: string; text: string; amount: number }[] } {
  const saldo = b.base.skv.reduce((s, r) => s + r.amount, 0)
  const upcoming = b.demo
    ? [
        { id: `fskatt-${OPEN_YEAR}-12`, text: `Debiterad preliminärskatt dec ${OPEN_YEAR}`, amount: -2600 },
        // Skatteverket's figures, from the books as they stood (what the visitor books later, such as
        // a verifikat for one of these rows, never changes what Skatteverket draws).
        { id: `skatt-${OPEN_YEAR}-11`, text: `Avdragen skatt nov ${OPEN_YEAR}`, amount: baseBalanceAt(b, '2710', TODAY) },
        { id: `avgift-${OPEN_YEAR}-11`, text: `Arbetsgivaravgift nov ${OPEN_YEAR}`, amount: baseBalanceAt(b, '2731', TODAY) },
        { id: `slutlig-${OPEN_YEAR - 1}`, text: `Slutlig skatt ${OPEN_YEAR - 1}`, amount: baseBalanceAt(b, '2512', TODAY) + 26400 },
      ].filter((x) => x.amount !== 0)
    : []
  return { saldo, next: nextWeekday(`${OPEN_YEAR}-12-12`), upcoming }
}

/** A verifikat saved as a draft, as the app's journal entry with status draft: no number until it is
 *  booked. skv: the skattekonto row it was opened from (Öppna som utkast), which it books once booked. */
export type VDraft = { id: string; date: string; text: string; lines: Line[]; at: string; by: string; att?: string; more?: string[]; skv?: string }

/** One rättelse inside a verifikat, as the app's rättelse log: lines struck (with their places) and
 *  added, or the text and date before and after. */
export type Rattelse = {
  id: string
  vid: string
  at: string
  by: string
  kind: 'lines' | 'metadata'
  struck?: { line: Line; key: number }[]
  added?: Line[]
  from?: { text: string; date: string }
  to?: { text: string; date: string }
}

/** Where a day stands for booking, as the app's period-status: the open year (or locked through the
 *  lock date), a year closed with bokslut, or no fiscal year at all. */
export type PeriodState = 'open' | 'locked' | 'closed' | 'none'
export function periodOf(b: Pick<Books, 'settings' | 'years'>, date: string): PeriodState {
  const y = Number(date.slice(0, 4))
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || y > OPEN_YEAR || y < Math.min(...b.years)) return 'none'
  if (y < OPEN_YEAR) return 'closed'
  return lockRefusal(b, date) ? 'locked' : 'open'
}

/** The verifikat a storno reverses: its rev, or (before 15 Dec) a "Storno av V…" text with a ref. */
export const reversesOf = (v: Voucher): string | undefined => v.rev ?? (v.ref && v.text.startsWith('Storno av ') ? v.ref : undefined)
export const isStorno = (v: Voucher) => v.src === 'storno' || !!reversesOf(v)

/** The ways a booked verifikat can be corrected now, as the app's correction-paths: inside the
 *  verifikat while its year is open and unlocked (Stryk rader, Ändra text eller datum), else only
 *  Rätta rader, booked in the first open period. A storno, an omförd verifikat or one already
 *  stornoed takes none; momsavräkningen keeps its date and lines (only its text inside it). */
export type Paths = { inline: ('strike' | 'meta')[]; storno: ('lines' | 'date' | 'reverse')[]; period: PeriodState }
export function pathsOf(b: Books, v: Voucher): Paths {
  const period = periodOf(b, v.date)
  const none: Paths = { inline: [], storno: [], period }
  if (v.revBy || isStorno(v) || b.vouchers.some((x) => reversesOf(x) === v.id)) return none
  const fixed = v.kind === 'vat'
  if (period === 'open') return { inline: fixed ? ['meta'] : ['strike', 'meta'], storno: ['lines', 'date', 'reverse'], period }
  return fixed ? none : { inline: [], storno: ['lines'], period }
}

/** Every verifikat linked to this one through a storno or a rättelse, oldest first (the app's chain). */
export function chainOf(b: Books, v: Voucher): Voucher[] {
  const seen = new Set<string>([v.id])
  const todo = [v.id]
  while (todo.length) {
    const id = todo.pop() as string
    const x = b.voucher(id)
    for (const y of b.vouchers) {
      const linked = reversesOf(y) === id || y.corr === id || (x && (reversesOf(x) === y.id || x.corr === y.id))
      if (linked && !seen.has(y.id)) {
        seen.add(y.id)
        todo.push(y.id)
      }
    }
  }
  return seen.size > 1 ? b.vouchers.filter((x) => seen.has(x.id)) : []
}

/** The momsdeklaration a day falls in, when it is filed: its name (Q3 2026) and the day it went in,
 *  for the app's notes that a rättelse may change a filed declaration. */
export function filedVatAt(b: Books, date: string): { period: string; on: string } | null {
  const c = cadenceOf(b.settings)
  if (!c) return null
  const p = periodsOf(c, b.years, b.settings, b.form).find((x) => x.from <= date && date <= x.to)
  if (!p) return null
  const on = b.ov.vat[p.key] ? b.ov.vat[p.key].slice(0, 10) : b.deadlines.find((d) => d.id === vatDeadlineId(p))?.doneAt
  return on ? { period: p.label, on } : null
}

/** Radera verifikat, as the app's delete_last_voucher: a booked verifikat last in its series, in an
 *  open and unlocked period, that no storno or rättelse points at. The demo deletes only what was
 *  booked during the visit (the generated books hang together through their verifikat). */
export function canDeleteVoucher(b: Books, v: Voucher): boolean {
  if (v.revBy || !b.ov.vouchers.some((x) => x.id === v.id)) return false
  if (periodOf(b, v.date) !== 'open') return false
  if (b.vouchers.some((x) => x.y === v.y && x.no > v.no)) return false
  return !b.vouchers.some((x) => reversesOf(x) === v.id || x.corr === v.id)
}

/** The account a skattekonto row is booked against, as the app's seed rules: preliminärskatt 2518,
 *  avdragen skatt 2710, arbetsgivaravgifter 2731, slutlig skatt 2512, moms 2650, ränta 8314/8423. */
export function skvCounter(text: string, amount: number): string | undefined {
  if (/preliminärskatt/i.test(text)) return '2518'
  if (/^avdragen skatt/i.test(text)) return '2710'
  if (/^arbetsgivaravgift/i.test(text)) return '2731'
  if (/^slutlig skatt/i.test(text)) return '2512'
  if (/^moms/i.test(text)) return '2650'
  if (/ränta/i.test(text)) return amount > 0 ? '8314' : '8423'
  return undefined
}

/** A skattekonto row as the app's page lists it: in Kommande (the next draw, booked only once
 *  someone links or books it) or Genomförda, booked by its verifikat, or hidden with Ignorera. */
export type SkvView = { id: string; date: string; text: string; amount: number; v?: string; band: 'upcoming' | 'booked'; ignored?: string }

/** The skattekonto's rows in the app's bands: Kommande, the year's Genomförda newest first, and the
 *  ignored ones (out of both). A verifikat linked here books a row as the generated ones are. */
export function skvRowsOf(b: Books): { upcoming: SkvView[]; booked: SkvView[]; ignored: SkvView[] } {
  const { next, upcoming } = skattekontoNow(b)
  const { skvLinked: linked, skvIgnored: hidden } = b.ov
  const all: SkvView[] = [
    ...upcoming.map((x) => ({ ...x, date: next, v: linked[x.id], band: 'upcoming' as const })),
    ...b.base.skv
      .filter((r) => r.date >= b.from && r.date <= b.to)
      .map((r) => ({ ...r, v: r.v ?? linked[r.id], band: 'booked' as const }))
      .sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0)),
  ].map((r) => (hidden[r.id] && !r.v ? { ...r, ignored: hidden[r.id] } : r))
  return {
    upcoming: all.filter((r) => r.band === 'upcoming' && !r.ignored),
    booked: all.filter((r) => r.band === 'booked' && !r.ignored),
    ignored: all.filter((r) => r.ignored),
  }
}

/** Verifikat a skattekonto row can be matched to, as the app's candidates: a line on 1630 with the
 *  row's amount on its side, dated within 14 days of the row, not reversed (storno) and not linked
 *  to another row already. */
export function skvCandidates(b: Books, r: SkvView): Voucher[] {
  const want = Math.abs(r.amount)
  const side = r.amount > 0 ? 'd' : 'c'
  const lo = addDays(r.date, -14)
  const hi = addDays(r.date, 14)
  const taken = new Set<string>([...b.base.skv.map((x) => x.v ?? ''), ...Object.values(b.ov.skvLinked)])
  const reversed = new Set(b.vouchers.flatMap((v) => (reversesOf(v) ? [v.id, reversesOf(v) as string] : [])))
  return b.vouchers.filter(
    (v) =>
      v.date >= lo &&
      v.date <= hi &&
      !taken.has(v.id) &&
      !reversed.has(v.id) &&
      v.lines.some((l) => l.a === '1630' && Math.round(l[side]) === Math.round(want) && l[side === 'd' ? 'c' : 'd'] === 0),
  )
}

/** An account's balance on a day in the generated books alone, without the visitor's changes. */
function baseBalanceAt(b: Books, acc: string, day: string): number {
  let s = b.base.opening[acc] ?? 0
  for (const v of b.base.vouchers) {
    if (v.date > day) break
    for (const l of v.lines) if (l.a === acc) s += l.d - l.c
  }
  return s
}

export function balanceAt(b: Books, acc: string, day: string): number {
  let s = b.opening[acc] ?? 0
  for (const v of b.vouchers) {
    if (v.date > day) break
    for (const l of v.lines) if (l.a === acc) s += l.d - l.c
  }
  return s
}

/** The year's result (income minus costs) up to a day, as a positive number for a profit. */
export function resultOf(b: Books, from: string, to: string): number {
  const m = movement(b, from, to)
  return -Object.entries(m).reduce((s, [a, v]) => (Number(a[0]) >= 3 ? s + v : s), 0)
}

export const invStatus = (i: Invoice): 'draft' | 'sent' | 'overdue' | 'paid' | 'credit' | 'credited' =>
  i.state === 'draft' ? 'draft' : i.state === 'paid' ? 'paid' : i.state === 'credit' ? 'credit' : i.state === 'credited' ? 'credited' : i.due < TODAY ? 'overdue' : 'sent'

/** Made and numbered but not sent yet (a converted proforma, as the app's "Ej skickad"); a självfaktura is the customer's own. */
export const isUnsent = (i: Invoice) => i.state === 'sent' && !i.sentAt && !i.self

export const sinvStatus = (s: SInvoice): 'proposed' | 'attest' | 'topay' | 'overdue' | 'paid' =>
  s.proposed ? 'proposed' : s.paid ? 'paid' : s.attest ? 'attest' : s.due < TODAY ? 'overdue' : 'topay'

/** The receipt an upload or a bank row most likely is, by its words. */
export function guessAccount(text: string): { acc: string; vat: number; party?: string } {
  const t = text.toLowerCase()
  if (/tåg|resa|taxi|flyg|hotell|buss|parkering/.test(t)) return { acc: '5800', vat: 6 }
  if (/fika|kafé|kafe|cafe|lunch|middag|restaurang|representation/.test(t)) return { acc: '6071', vat: 12 }
  if (/hyra|lokal/.test(t)) return { acc: '5010', vat: 25 }
  if (/telefon|mobil|bredband/.test(t)) return { acc: '6212', vat: 25 }
  if (/licens|programvara|abonnemang|saas|mjukvara/.test(t)) return { acc: '5420', vat: 25 }
  if (/server|drift|hosting|moln/.test(t)) return { acc: '6540', vat: 25 }
  if (/papper|kontorsmaterial|pennor|toner/.test(t)) return { acc: '6110', vat: 25 }
  if (/bok|tidning|kurs/.test(t)) return { acc: '6970', vat: 6 }
  if (/avgift|bank/.test(t)) return { acc: '6570', vat: 0 }
  return { acc: '5410', vat: 25 }
}

// ---------------------------------------------------------------- the store

type Ctx = { state: State; books: Books; act: Actions }
const StoreCtx = createContext<Ctx | null>(null)

export function useStore(): Ctx {
  const c = useContext(StoreCtx)
  if (!c) throw new Error('useStore outside StoreProvider')
  return c
}
export const useBooks = () => useStore().books

/** The time of day now, on the demo's day. */
export function nowAt(): string {
  const d = new Date()
  return `${TODAY}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

let uid = 0
const newId = (p: string) => `${p}${Date.now().toString(36)}${(++uid).toString(36)}`

/** The next voucher number in a year, counting what this action has added. */
function nextNo(b: Books, ov: Overlay, y: number): number {
  let max = 0
  for (const v of b.base.vouchers) if (v.y === y && v.no > max) max = v.no
  for (const v of ov.vouchers) if (v.y === y && v.no > max) max = v.no
  return max + 1
}

type Draft = { date: string; text: string; lines: Line[]; kind: VKind; ref?: string; att?: string; more?: string[]; by?: string } & Pick<Voucher, 'src' | 'rev' | 'corr'>

/** Books a voucher; returns its id. Throws if it does not balance (the law, and the app, refuse). */
function book(b: Books, ov: Overlay, d: Draft): string {
  // The account's Dimensionsregler, as the app applies them when a draft is made: Förval fills an
  // empty dimension, Låst always sets its value (Krävs is checked before booking, in the form).
  const rules = ov.dimRules.filter((r) => r.on && r.type !== 'required' && r.code && b.settings['bk-dimensions'] !== false)
  const tagged = (l: Line): Line => {
    const mine = rules.filter((r) => r.acc === l.a)
    if (!mine.length) return l
    const dims: Record<number, string> = { ...(l.dims ?? {}) }
    for (const r of mine) if (r.type === 'fixed' || !dims[r.dim]) dims[r.dim] = r.code as string
    return { ...l, dims }
  }
  const lines = d.lines.filter((l) => l.d !== 0 || l.c !== 0).map(tagged)
  const debit = lines.reduce((s, l) => s + l.d, 0)
  const credit = lines.reduce((s, l) => s + l.c, 0)
  if (debit !== credit || debit <= 0) throw new Error('Verifikatet balanserar inte')
  const y = Number(d.date.slice(0, 4))
  const no = nextNo(b, ov, y)
  const id = `V${y}-${no}`
  ov.vouchers.push({
    id, y, no, date: d.date, text: d.text, lines, by: d.by ?? b.user.name, kind: d.kind, ref: d.ref, att: d.att,
    ...(d.more?.length ? { more: d.more } : {}),
    ...(d.src ? { src: d.src } : {}),
    ...(d.rev ? { rev: d.rev } : {}),
    ...(d.corr ? { corr: d.corr } : {}),
  })
  return id
}

/** What hangs on a verifikat follows a rättelse, as the app's correctEntry and reverseEntry: bank rows
 *  it booked, the invoice or supplier invoice it paid and a skattekonto row it books move to the
 *  verifikat that replaces it (to), or, with none (a storno alone, Radera), go back to Att bokföra and
 *  owed. Returns what was let go, for Radera on a storno to give back. */
function relink(ov: Overlay, b: Books, from: string, to?: string): NonNullable<Voucher['took']> {
  const took: NonNullable<Voucher['took']> = { bank: [], inv: [], sinv: [], skv: [] }
  for (const r of b.bank)
    if (r.v === from) {
      ov.bankPatch[r.id] = { ...ov.bankPatch[r.id], v: to }
      took.bank.push(r.id)
    }
  for (const i of b.invoices)
    if (i.pv === from) {
      ov.invPatch[i.id] = to ? { ...ov.invPatch[i.id], pv: to } : { ...ov.invPatch[i.id], state: 'sent', paid: undefined, pv: undefined }
      took.inv.push({ id: i.id, paid: i.paid })
    }
  for (const x of b.sinvoices)
    if (x.pv === from) {
      ov.sinvPatch[x.id] = to ? { ...ov.sinvPatch[x.id], pv: to } : { ...ov.sinvPatch[x.id], paid: undefined, pv: undefined }
      took.sinv.push({ id: x.id, paid: x.paid })
    }
  // A skattekonto row linked here (Matcha, Skapa verifikat manuellt); the generated books' own links stay.
  const skv: Record<string, string> = {}
  for (const [row, vid] of Object.entries(ov.skvLinked)) {
    if (vid !== from) skv[row] = vid
    else {
      took.skv.push(row)
      if (to) skv[row] = to
    }
  }
  ov.skvLinked = skv
  return took
}

/** Radera on a storno: what it took from the original goes back to it. */
function giveBack(ov: Overlay, orig: string, took: NonNullable<Voucher['took']>) {
  for (const id of took.bank) ov.bankPatch[id] = { ...ov.bankPatch[id], v: orig }
  for (const x of took.inv) ov.invPatch[x.id] = { ...ov.invPatch[x.id], state: 'paid', paid: x.paid, pv: orig }
  for (const x of took.sinv) ov.sinvPatch[x.id] = { ...ov.sinvPatch[x.id], paid: x.paid, pv: orig }
  for (const row of took.skv) ov.skvLinked = { ...ov.skvLinked, [row]: orig }
}

/** A verifikat's lines with debit and credit swapped (a storno), tags and all. */
function flipped(b: Books, v: Voucher): Line[] {
  return v.lines.map((l, i) => {
    const dims = b.lineDims(v.id, i)
    return { a: l.a, d: l.c, c: l.d, ...(Object.values(dims).some(Boolean) ? { dims } : {}) }
  })
}

/** The day a rättelse past a lock or a closed year books on: today inside the first open, unlocked
 *  period, else its first or last day (the app's storno-target). Undefined when no day is open. */
export function firstOpenDay(b: Pick<Books, 'settings'>): string | undefined {
  const l = lockedThrough(b)
  const first = l && l >= `${OPEN_YEAR}-01-01` ? addDays(l, 1) : `${OPEN_YEAR}-01-01`
  const last = `${OPEN_YEAR}-12-31`
  if (first > last) return undefined
  return TODAY < first ? first : TODAY > last ? last : TODAY
}

const linesForBank = (amount: number, acc: string, vat: number): Line[] => {
  const gross = Math.abs(amount)
  const tax = vatOf(gross, vat)
  return amount < 0
    ? [{ a: acc, d: gross - tax, c: 0 }, { a: '2641', d: tax, c: 0 }, { a: '1930', d: 0, c: gross }]
    : [{ a: '1930', d: gross, c: 0 }, { a: acc, d: 0, c: gross - tax }, { a: '2611', d: 0, c: tax }]
}

export type InvoiceForm = { id?: string; cust: string; date: string; due: string; lines: InvLine[]; note?: string; payLink?: string; ourRef?: string; yourRef?: string; marking?: string; delivery?: Delivery }
export type OrderForm = Omit<Order, 'id' | 'no' | 'state'> & { id?: string }
export type ProformaForm = { id?: string; cust: string; date: string; due: string; lines: InvLine[]; note?: string }
export type QuoteForm = { id?: string; cust: string; date: string; valid: string; lines: InvLine[]; note?: string; ourRef?: string; yourRef?: string }
export type SelfBilledForm = { cust: string; no: string; ref?: string; date: string; arrived: string; due: string; lines: InvLine[] }

// ---------------------------------------------------------------- deadlines the tax settings turn on

const ymd = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

/**
 * The rows Moms och skatt's Fler deadlines, periodisk sammanställning, KU and Fyllnadsinbetalning switches
 * add to Frister, as the app's deadline generator: from today, OSS, IOSS, Intrastat, Punktskatt and
 * periodisk sammanställning up to 183 days ahead, KU,
 * ROT/RUT and Fyllnadsinbetalning up to a year. OSS, IOSS and Intrastat dates never move; the others
 * move to the next banking day. ROT/RUT has a row only for a year with a paid invoice carrying a
 * deduction (the demo has none). A row marked klar stays when its switch is turned off.
 */
function settingDeadlines(settings: Record<string, string | boolean>, done: Record<string, string>): Deadline[] {
  const on = (k: string) => settings[k] === true
  const vatReg = settings['tax-vat'] !== false
  const short = addDays(TODAY, 183)
  const long = addDays(TODAY, 365)
  const out: Deadline[] = []
  const add = (id: string, date: string, title: string, until: string, wanted: boolean) => {
    if ((wanted && date >= TODAY && date <= until) || done[id]) out.push({ id, date, title, kind: 'extra', href: '/settings/tax' })
  }
  const y0 = Number(TODAY.slice(0, 4))
  // Monthly ones: the months from a year back, so every due date in the window is met.
  for (let k = -12; k <= 12; k++) {
    const p = monthAfter(y0, Number(TODAY.slice(5, 7)), k)
    const label = `${MONTHS[p.m - 1]} ${p.y}`
    const next = monthAfter(p.y, p.m, 1)
    // IOSS: the last day of the month after, not moved.
    add(`x-ioss-${p.y}-${p.m}`, ymd(next.y, next.m, lastDayOf(next.y, next.m)), `IOSS-deklaration ${label}`, short, on('tax-ioss') && vatReg)
    // Intrastat: the tenth banking day of the month after.
    let d = ymd(next.y, next.m, 1)
    for (let n = 0; ; d = addDays(d, 1)) if (bankDay(d) && ++n === 10) break
    add(`x-intrastat-${p.y}-${p.m}`, d, `Intrastat ${label}`, short, on('tax-intrastat') && vatReg)
    // Punktskatt: as the skattedeklaration, the 12th of the second month after (17th in January and
    // August), on the next banking day.
    const two = monthAfter(p.y, p.m, 2)
    add(`x-punkt-${p.y}-${p.m}`, nextBankDay(ymd(two.y, two.m, two.m === 1 || two.m === 8 ? 17 : 12)), `Punktskattedeklaration ${label}`, short, on('tax-excise'))
  }
  // OSS: the last day of the month after the quarter, not moved.
  for (let k = -4; k <= 4; k++) {
    const qi = Math.floor((Number(TODAY.slice(5, 7)) - 1) / 3) + k
    const y = y0 + Math.floor(qi / 4)
    const q = ((qi % 4) + 4) % 4 + 1
    const after = monthAfter(y, q * 3, 1)
    add(`x-oss-${y}-${q}`, ymd(after.y, after.m, lastDayOf(after.y, after.m)), `OSS-deklaration Q${q} ${y}`, short, on('tax-oss') && vatReg)
  }
  // Periodisk sammanställning: the 25th of the month after the month or the quarter (the 20th on paper),
  // on the next banking day.
  const psDay = settings['tax-ps-way'] === 'På pappersblankett' ? 20 : 25
  const psQuarter = settings['tax-ps-period'] === 'Kvartal'
  for (let k = -12; k <= 12; k++) {
    const p = monthAfter(y0, Number(TODAY.slice(5, 7)), k)
    const next = monthAfter(p.y, p.m, 1)
    const date = nextBankDay(ymd(next.y, next.m, psDay))
    const wanted = on('tax-ps') && vatReg
    if (p.m % 3 === 0) add(`x-psq-${p.y}-${p.m / 3}`, date, `Periodisk sammanställning Q${p.m / 3} ${p.y}`, short, wanted && psQuarter)
    add(`x-ps-${p.y}-${p.m}`, date, `Periodisk sammanställning ${MONTHS[p.m - 1]} ${p.y}`, short, wanted && !psQuarter)
  }
  for (const y of [y0 - 1, y0]) {
    add(`x-ku-${y}`, nextBankDay(ymd(y + 1, 1, 31)), `Kontrolluppgifter ${y}`, long, on('tax-ku'))
    add(`x-fyll1-${y}`, nextBankDay(ymd(y + 1, 2, 12)), `Fyllnadsinbetalning belopp över 30 000 kr, beskattningsår ${y}`, long, on('tax-topup'))
    add(`x-fyll2-${y}`, nextBankDay(ymd(y + 1, 5, 3)), `Fyllnadsinbetalning resterande belopp, beskattningsår ${y}`, long, on('tax-topup'))
  }
  return out
}

/** PF-001: a proforma's number in its own series. */
export const pfNo = (n: number) => `PF-${String(n).padStart(3, '0')}`
/** An offert's number as the app prints it (formatQuoteNumber): OF- and at least three digits. */
export const quoteNo = (n: number) => `OF-${String(n).padStart(3, '0')}`
/** The number the next offert gets: past the highest used, or a saved Nästa offertnummer past it. */
export function nextQuoteNo(b: Pick<Books, 'quotes' | 'settings'>): number {
  const asked = Number(String(b.settings['inv-next-quote'] ?? '').replace(/\s/g, ''))
  return Math.max(Math.max(0, ...b.quotes.map((x) => x.no)) + 1, Number.isInteger(asked) && asked > 0 ? asked : 0)
}
/** An offert's rows: its own, or for a generated one its work as one row. */
export const quoteLines = (q: Quote): InvLine[] => q.lines ?? [{ text: q.text, qty: 1, unit: 'st', price: q.net, vat: 25 }]
/** An offert's sums from its rows, each row's moms rounded, as the invoices'. */
export function quoteSums(q: Quote): { net: number; vat: number; total: number } {
  const lines = quoteLines(q)
  const net = lines.reduce((s, l) => s + Math.round(l.qty * l.price), 0)
  const vat = lines.reduce((s, l) => s + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
  return { net, vat, total: net + vat }
}
export type QuoteStatus = 'cancelled' | 'expired' | 'unsent' | 'declined' | 'accepted' | 'open'
/** An offert's status as the app labels it, first match: Makulerad, Utgången (open past Giltig till),
 *  Ej skickad, Avböjd, Accepterad, Öppen. */
export function quoteStatus(q: Quote): QuoteStatus {
  if (q.cancelled) return 'cancelled'
  if (q.state === 'open' && q.valid < TODAY) return 'expired'
  if (!q.sent && q.state === 'open') return 'unsent'
  return q.state
}
export const QUOTE_LABEL: Record<QuoteStatus, string> = { cancelled: 'Makulerad', expired: 'Utgången', unsent: 'Ej skickad', declined: 'Avböjd', accepted: 'Accepterad', open: 'Öppen' }
/** What the live fakturor made from an offert have billed of it, excl. moms. */
export const quoteBilled = (b: Pick<Books, 'invoices'>, q: Quote) => b.invoices.filter((i) => i.fromQuote?.id === q.id).reduce((s, i) => s + (i.fromQuote?.net ?? 0), 0)

/** An invoice's number as shown: ours (with the prefix it was sent under, padded to three digits as
 *  the app's series: F-001), for a självfaktura the customer's, for a kreditfaktura KR- and the number
 *  of the invoice it credits; nothing for a draft. */
export const invNo = (i: Pick<Invoice, 'no' | 'self' | 'pre'> & { credit?: Invoice['credit'] }) =>
  i.credit ? i.credit.no : i.self ? i.self.no : i.no ? (i.pre ? `${i.pre}${String(i.no).padStart(3, '0')}` : String(i.no)) : ''
/** "Faktura 1253", "Självfaktura SF-2026-014" or "Fakturautkast", as the app's invoice titles. */
export const invTitle = (i: Pick<Invoice, 'no' | 'self' | 'pre'> & { credit?: Invoice['credit'] }) =>
  i.credit ? `Kreditfaktura ${i.credit.no}` : i.self ? `Självfaktura ${i.self.no}` : i.no ? `Faktura ${invNo(i)}` : 'Fakturautkast'

/**
 * Löner › Registrerad som arbetsgivare and Säsongsregistrerad arbetsgivare, as the app's deadline
 * generator: not registered, no arbetsgivardeklaration rows; seasonal, only the December row and
 * the months a salary is paid (the salary flow adds those). A row already lämnad stays.
 */
function agiWanted(d: Deadline, ov: Overlay, base: Demo): boolean {
  if (d.kind !== 'agi' || d.done || ov.dl[d.id]) return true
  if (ov.settings['sal-employer'] === false) return false
  if (ov.settings['sal-seasonal'] !== true) return true
  const m = /^agi-(\d{4})-(\d{1,2})$/.exec(d.id)
  if (!m) return true
  return Number(m[2]) === 12 || [...base.runs, ...ov.newRuns].some((r) => r.id === `run-${m[1]}-${m[2].padStart(2, '0')}`)
}

/** A row marked klar, by hand or with the books (ov.dl '' takes a mark back). */
const isDone = (d: Deadline, ov: Overlay) => (ov.dl[d.id] === '' ? false : !!(ov.dl[d.id] ?? d.done))

/**
 * The generated books declare moms per quarter (their rows come with them). Another momsperiod, as the
 * app's generator after a change in Moms och skatt: the quarters' open rows go, the ones lämnade stay,
 * and an unregistered company has none open.
 */
function vatWanted(d: Deadline, ov: Overlay): boolean {
  if (d.kind !== 'moms' || !/^vat-\d{4}-[1-4]$/.test(d.id) || isDone(d, ov)) return true
  return cadenceOf(ov.settings) === 'quarterly'
}

/**
 * Momsdeklaration rows for a monthly or yearly momsperiod, as the app's generator: from today, months
 * up to 183 days ahead and a räkenskapsår up to a year. A row marked klar stays whatever the period.
 * Över 40 miljoner (månadsmoms only) adds Betala skatt och arbetsgivaravgifter for an employer: the
 * deklaration moves to the 26th, the payment stays on the 12th (17th in January).
 */
function vatDeadlines(s: Record<string, string | boolean>, done: Record<string, string>, form: 'AB' | 'EF'): Deadline[] {
  const c: Cadence | null = cadenceOf(s)
  const out: Deadline[] = []
  const y0 = Number(TODAY.slice(0, 4))
  const keep = (id: string) => !!done[id]
  for (let y = y0 - 1; y <= y0 + 1; y++)
    for (let m = 1; m <= 12; m++) {
      const p = vatPeriod('monthly', y, m, s, form)
      if ((c === 'monthly' && p.due >= TODAY && p.due <= addDays(TODAY, 183)) || keep(vatDeadlineId(p))) out.push(vatDeadline(p))
    }
  for (let y = y0 - 2; y <= y0; y++) {
    const p = vatPeriod('yearly', y, 1, s, form)
    if ((c === 'yearly' && p.due >= TODAY && p.due <= addDays(TODAY, 365)) || keep(vatDeadlineId(p))) out.push(vatDeadline(p))
  }
  const employer = s['sal-employer'] !== false
  for (let k = -12; k <= 12; k++) {
    const p = monthAfter(y0, Number(TODAY.slice(5, 7)), k)
    const next = monthAfter(p.y, p.m, 1)
    const date = nextBankDay(ymd(next.y, next.m, next.m === 1 ? 17 : 12))
    const id = `skatt-${p.y}-${p.m}`
    if ((isBig(s) && employer && date >= TODAY && date <= addDays(TODAY, 183)) || keep(id))
      out.push({ id, date, title: `Betala skatt och arbetsgivaravgifter ${MONTHS[p.m - 1]} ${p.y}`, kind: 'skatt', href: '/skattekonto' })
  }
  return out
}

/**
 * Moms och skatt › Månatlig preliminärskatt, as the app's generator: F-skatt rows only while an amount
 * is stated, or for a month Skatteverket has debited on the synced skattekonto (its amount is in the
 * title), and from Första förfallodag on when one is given. A row marked klar stays.
 */
function fskattWanted(d: Deadline, ov: Overlay, demo: boolean): boolean {
  if (d.kind !== 'fskatt' || isDone(d, ov)) return true
  const debited = /: [\d,]+ kr$/.test(d.title)
  const amount = Number(String(ov.settings['tax-prelim'] ?? (demo ? '2600' : '')).replace(/\s/g, '')) || 0
  if (amount <= 0 && !debited) return false
  const from = String(ov.settings['tax-prelim-from'] ?? '')
  return debited || !/^\d{4}-\d{2}-\d{2}$/.test(from) || d.date.slice(0, 7) >= from.slice(0, 7)
}

/** Över 40 miljoner: an arbetsgivardeklaration not yet lämnad is due the 26th of its month. */
function onThe26th(d: Deadline, ov: Overlay): Deadline {
  if (d.kind !== 'agi' || !isBig(ov.settings) || isDone(d, ov)) return d
  return { ...d, date: nextBankDay(`${d.date.slice(0, 8)}26`) }
}

/** The newest month end E with E + days <= today: how far Automatisk låsning efter has locked. */
export function autoLockFloor(today: string, days: number): string {
  const [y, m] = addDays(today, 1 - days).split('-').map(Number)
  const pm = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 }
  return `${pm.y}-${String(pm.m).padStart(2, '0')}-${String(lastDayOf(pm.y, pm.m)).padStart(2, '0')}`
}

/** Bokföring låst t.o.m. (Inställningar › Bokföring › Periodlåsning), or '' with none saved. */
export function lockedThrough(b: Pick<Books, 'settings'>): string {
  const v = String(b.settings['bk-locked'] ?? '').trim()
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''
}
/** Why a booking on this day is refused: "Verifikationer med datum till och med detta datum kan inte
 *  skapas eller ändras", as the app's lock. Null when the day is open. */
export function lockRefusal(b: Pick<Books, 'settings'>, date: string): string | null {
  const l = lockedThrough(b)
  return l && date <= l ? `Bokföringen är låst t.o.m. ${l}. Flytta låsdatumet under Inställningar, Bokföring, eller välj ett datum i en öppen period.` : null
}
/** The day a proposal books on: its bank row's, or its supplier invoice's. */
export function proposalDate(b: Pick<Books, 'bank' | 'sinvoices'>, p: Proposal): string | undefined {
  const a = p.apply
  if (a.k === 'bank' || a.k === 'match') return b.bank.find((r) => r.id === a.bank)?.date
  if (a.k === 'sinv' || a.k === 'accrual') return b.sinvoices.find((x) => x.id === a.sinv)?.date
  return undefined
}

/** Betalningsvillkor (dagar) from Inställningar › Fakturor: a new customer's terms, and an invoice's
 *  when its customer has none, as the app's invoice_default_days. */
export const defaultTerms = (b: Pick<Books, 'settings'>) => {
  const v = String(b.settings['inv-terms'] ?? '').trim()
  const n = Number(v)
  return v !== '' && Number.isInteger(n) && n >= 0 ? n : 30
}

/**
 * The number the next invoice gets, as the app's series: Fakturaprefix and Nästa fakturanummer from
 * Inställningar › Fakturor. Without a prefix the series goes on from the highest number given; a
 * saved Nästa fakturanummer counts when it lies past it. A new prefix starts its own series.
 */
export function nextInvoiceNo(b: Pick<Books, 'invoices' | 'settings'>): { pre: string; no: number } {
  const pre = String(b.settings['inv-prefix'] ?? '').trim()
  const used = b.invoices.filter((i) => !i.self && i.no != null && (i.pre ?? '') === pre).map((i) => i.no as number)
  const asked = Number(String(b.settings['inv-next'] ?? '').replace(/\s/g, ''))
  const after = used.length ? Math.max(...used) + 1 : pre ? 1 : 1001
  return { pre, no: Math.max(after, Number.isInteger(asked) && asked > 0 ? asked : 0) }
}
export type ScheduleForm = Omit<Schedule, 'id' | 'count' | 'created'> & { id?: string }
export type SInvoiceForm = { sup: string; ref: string; date: string; due: string; acc: string; gross: number; vat: number; text: string; dims?: DimTags }

function clone(ov: Overlay): Overlay {
  return {
    ...ov,
    vouchers: [...ov.vouchers],
    invoices: [...ov.invoices],
    invPatch: { ...ov.invPatch },
    sinv: [...ov.sinv],
    sinvPatch: { ...ov.sinvPatch },
    bank: [...ov.bank],
    bankPatch: { ...ov.bankPatch },
    props: { ...ov.props },
    qs: { ...ov.qs },
    uploads: [...ov.uploads],
    done: [...ov.done],
    customers: [...ov.customers],
    suppliers: [...ov.suppliers],
    articles: [...ov.articles],
    employees: [...ov.employees],
    runs: { ...ov.runs },
    vat: { ...ov.vat },
    dl: { ...ov.dl },
    ye: { ...ov.ye },
    rules: [...ov.rules],
    ruleOff: { ...ov.ruleOff },
    settings: { ...ov.settings },
    banks: [...ov.banks],
    steps: { ...ov.steps },
    invites: [...ov.invites],
    imports: [...ov.imports],
    expenses: [...ov.expenses],
    accruals: [...ov.accruals],
    accPatch: { ...ov.accPatch },
    budgets: [...ov.budgets],
    budgetPatch: { ...ov.budgetPatch },
    newRuns: [...ov.newRuns],
    quotes: [...ov.quotes],
    qPatch: { ...ov.qPatch },
    reminders: { ...ov.reminders },
    assets: [...ov.assets],
    dls: [...ov.dls],
    dlEdit: { ...ov.dlEdit },
    dims: [...ov.dims],
    dimPatch: { ...ov.dimPatch },
    dimVals: [...ov.dimVals],
    dimValPatch: { ...ov.dimValPatch },
    lineTags: { ...ov.lineTags },
    retags: [...ov.retags],
    accEdit: { ...ov.accEdit },
    dimRules: [...ov.dimRules],
    custPatch: { ...ov.custPatch },
    supPatch: { ...ov.supPatch },
    merged: { ...ov.merged },
    empPatch: { ...ov.empPatch },
    assetPatch: { ...ov.assetPatch },
    artPatch: { ...ov.artPatch },
    benefits: [...ov.benefits],
    payLines: [...ov.payLines],
    logins: { ...ov.logins },
    orders: [...ov.orders],
    orderPatch: { ...ov.orderPatch },
    schedules: [...ov.schedules],
    schedPatch: { ...ov.schedPatch },
    proformas: [...ov.proformas],
    pfPatch: { ...ov.pfPatch },
    trips: [...ov.trips],
    proposals: [...ov.proposals],
    vPatch: { ...ov.vPatch },
    drafts: [...ov.drafts],
    rattelser: [...ov.rattelser],
  }
}

/** "2026-12": a run's month as the app's Löner table, run title and start button write it. */
export const runKey = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`

/** A new run's payment date, as the app's defaultRunPaymentDate: the company's Utbetalningsdag
 *  (Inställningar › Löner, 1-28; 25 when not set) in the run's own month, never moved off a weekend. */
export function runPayday(b: Pick<Books, 'settings'>, y: number, m: number): string {
  const n = Number(String(b.settings['sal-payday'] ?? '25').trim())
  const day = Number.isInteger(n) && n >= 1 && n <= 28 ? n : 25
  return `${runKey(y, m)}-${String(day).padStart(2, '0')}`
}

/** The months Starta lönekörning offers, as the app's runPeriodChoices (next-run-period.ts): the one
 *  click is the month after the latest run (with none, this month); the menu adds the months before
 *  the later of that and this month, four in all, newest first. A month with a run stays listed. */
export function runChoices(runs: readonly { id: string }[], today: string): { y: number; m: number; isDefault: boolean; hasRun: boolean }[] {
  const index = (id: string) => {
    const m = /^run-(\d{4})-(\d{2})$/.exec(id)
    return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null
  }
  const taken = new Set(runs.map((r) => index(r.id)).filter((i): i is number => i !== null))
  const now = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1
  const latest = taken.size ? Math.max(...taken) : null
  const def = latest === null ? now : latest + 1
  const end = Math.max(def, now)
  const all = new Set([def, end, end - 1, end - 2, end - 3])
  return [...all]
    .sort((a, b) => b - a)
    .map((i) => ({ y: Math.floor(i / 12), m: (i % 12) + 1, isDefault: i === def, hasRun: taken.has(i) }))
}

/** A month's salary for an employee: the year's, else the latest year's before it (a new year's run is
 *  made before the year's raise is entered), else the first known. */
const salaryIn = (e: Employee, y: number): number => {
  const years = Object.keys(e.salary).map(Number).sort((a, b) => a - b)
  const upTo = years.filter((x) => x <= y)
  return e.salary[upTo.length ? upTo[upTo.length - 1] : years[0]] ?? 0
}

/** The run Starta lönekörning makes, as the app's POST /api/salary/runs: a calculated draft with every
 *  employee still on the register who has started by the month's end, at the month's salary, with the
 *  demo's tax rate per person and 31,42 % employer fees, paid on runPayday. */
export function newRunOf(b: Pick<Books, 'employees' | 'settings'>, y: number, m: number): SalaryRun {
  const last = `${runKey(y, m)}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`
  const rows = b.employees
    .filter((e) => !e.inactive && e.start <= last)
    .map((e) => {
      const gross = salaryIn(e, y)
      const tax = Math.round(gross * e.tax)
      return { emp: e.id, gross, tax, net: gross - tax }
    })
  const gross = rows.reduce((s, x) => s + x.gross, 0)
  return { id: `run-${runKey(y, m)}`, month: `${MONTHS[m - 1]} ${y}`, payday: runPayday(b, y, m), rows, fees: Math.round(gross * 0.3142), state: 'draft' }
}

/** A budget, as the app's budgets: named, for one räkenskapsår, one of them the year's standard. Its
 *  amounts per account and month are in the resultatrapport's sign (income positive, costs negative),
 *  per view: 'u' for the lines with no dimension, '<dim>:<code>' for one dimension value. */
export type Budget = { id: string; name: string; year: number; def: boolean; lines: Record<string, Record<string, number[]>> }

/** The demo company's budget for the open year, from the generated plan (income, rent, the external
 *  costs, salaries and depreciation), one line per account. */
function baseBudgets(base: Demo): Budget[] {
  const g = base.budget
  if (!g['3001']) return []
  const each = (v: number) => Array(12).fill(v) as number[]
  const u: Record<string, number[]> = {
    '3001': [...g['3001']],
    '5010': (g['5010'] ?? each(0)).map((v) => -v),
    '5060': each(-1500), '5410': each(-1000), '5420': each(-2300), '5800': each(-1000), '6071': each(-700), '6110': each(-500), '6230': each(-500), '6310': each(-1250), '6970': each(-250), '7690': each(-1000),
    '6212': each(-1600), '6530': each(-2750), '6540': each(-3800), '6570': each(-150),
    '7210': each(-125000), '7510': each(-39300),
    '7832': each(-2900),
  }
  return [{ id: `bud-${OPEN_YEAR}`, name: `Budget ${OPEN_YEAR}`, year: OPEN_YEAR, def: true, lines: { u } }]
}

/** A year's months of an account in the resultatrapport's sign, read from the books (copy and spread). */
export function actualsOf(b: Books, year: number): Record<string, number[]> {
  const out: Record<string, number[]> = {}
  for (let i = 0; i < 12; i++) {
    const m = movement(b, `${year}-${String(i + 1).padStart(2, '0')}-01`, `${year}-${String(i + 1).padStart(2, '0')}-${String(new Date(Date.UTC(year, i + 1, 0)).getUTCDate()).padStart(2, '0')}`)
    for (const [a, v] of Object.entries(m)) {
      if (!/^[3-8]\d{3}$/.test(a) || !v) continue
      ;(out[a] ??= Array(12).fill(0))[i] += -v
    }
  }
  return out
}

/** A periodisering as the pages read it: its months as installments and where it stands. */
export type AccrualView = Accrual & { plan: AccrualMonth[]; status: 'active' | 'completed' | 'cancelled' }

/** An upplupen post (the app's isAccruedBalanceAccount): a cost on 29xx or an income on 17xx. It books on
 *  the last day of each month and draws no amount from the account. */
export const isAccruedAccrual = (dir: Accrual['dir'], bal: string) => ((dir ?? 'expense') === 'expense' ? /^29\d\d$/.test(bal) : /^17\d\d$/.test(bal))

/** The balance account the app suggests (suggestBalanceAccount): an income 2970; a cost by its account. */
export function suggestBalance(dir: Accrual['dir'], target: string): string {
  if (dir === 'revenue') return '2970'
  if (target.startsWith('50')) return '1710'
  if (target.startsWith('52') || target === '5615') return '1720'
  if (target.startsWith('63')) return '1730'
  if (target.startsWith('84')) return '1740'
  return '1790'
}

/** The day a month books on, as the app's installmentEntryDate: the release day in the month (the 1st
 *  when none, 31 the last day); an upplupen post always on the last day. */
export function accrualDate(month: string, day: number | undefined, accrued = false): string {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const d = accrued ? last : !day ? 1 : Math.min(day, last)
  return `${month}-${String(d).padStart(2, '0')}`
}

/** The months from one to another, "2027-01" to "2027-12" inclusive. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = []
  let [y, m] = from.split('-').map(Number)
  const [ty, tm] = to.split('-').map(Number)
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    m += 1
    if (m > 12) {
      m = 1
      y += 1
    }
  }
  return out
}

/** An amount over months as the app's computeInstallments: even kronor, the rest on the last month. */
export function spread(total: number, months: string[], day: number | undefined, accrued: boolean): AccrualMonth[] {
  const per = Math.floor(total / months.length)
  return months.map((month, i) => ({
    month,
    amount: i === months.length - 1 ? total - per * (months.length - 1) : per,
    date: accrualDate(month, day, accrued),
    state: 'pending' as const,
  }))
}

/** What remains to spread on a balance account, as the app's room (accruals/available): the account's
 *  balance today less what other periodiseringar on it still hold. A cost on 17xx is a debit balance,
 *  an income on 29xx a credit one. */
export function accrualRoom(b: Books, bal: string, dir: Accrual['dir']): number {
  const raw = balanceAt(b, bal, TODAY)
  const balance = (dir ?? 'expense') === 'expense' ? raw : -raw
  const planned = b.accruals
    .filter((a) => (a.bal ?? '1790') === bal && a.status === 'active')
    .reduce((x, a) => x + a.plan.filter((m) => m.state === 'pending').reduce((y, m) => y + m.amount, 0), 0)
  return Math.max(0, Math.round(balance - planned))
}

/** Why a periodisering's month cannot be booked on its day, as the app's period checks; null when it can. */
export function accrualRefusal(b: Pick<Books, 'settings' | 'years'>, date: string): string | null {
  const p = periodOf(b, date)
  if (p === 'none') return 'Det finns ingen räkenskapsperiod som täcker det valda datumet. Skapa eller öppna räkenskapsåret först.'
  if (p === 'closed') return `Räkenskapsåret ${date.slice(0, 4)} är stängt.`
  return lockRefusal(b, date)
}

/** The waiting months after Ändra periodisering (the app's re-plan dry run): what remains, spread evenly
 *  from the first month not booked to the new end, on the chosen day; null when the end is before it. */
export function replanOf(a: AccrualView, end: string, day: number | undefined): AccrualMonth[] | null {
  const pending = a.plan.filter((m) => m.state === 'pending')
  if (pending.length === 0) return null
  const remaining = pending.reduce((x, m) => x + m.amount, 0)
  const months = monthsBetween(pending[0].month, end.slice(0, 7))
  if (months.length === 0) return null
  return spread(remaining, months, day, isAccruedAccrual(a.dir, a.bal ?? '1790'))
}

/** A periodisering's verifikat lines, as the app's dissolutionLines: a cost debits its result account
 *  and credits the balance account; an income the other way. */
const accrualLines = (a: Accrual, amount: number): Line[] =>
  (a.dir ?? 'expense') === 'expense'
    ? [{ a: a.acc, d: amount, c: 0 }, { a: a.bal ?? '1790', d: 0, c: amount }]
    : [{ a: a.bal ?? '1790', d: amount, c: 0 }, { a: a.acc, d: 0, c: amount }]

/** The same day `every` months on; 29-31 fall on the last day of a shorter month (the app's rule). */
export function nextRun(iso: string, every: number, day: number): string {
  const y = Number(iso.slice(0, 4))
  const m = Number(iso.slice(5, 7)) - 1 + every
  const ny = y + Math.floor(m / 12)
  const nm = (m % 12) + 1
  const d = Math.min(day, lastDayOf(ny, nm))
  return `${ny}-${String(nm).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}
const addMonths = (iso: string, n: number) => nextRun(iso, n, Number(iso.slice(8, 10)))

/** The variables a schedule's texts may carry, filled in for an invoice dated `on`. */
export function fillVars(on: string, x: Pick<Schedule, 'every' | 'periodStart'>) {
  const y = Number(on.slice(0, 4))
  const m = Number(on.slice(5, 7)) - 1
  const ps = x.periodStart
  const nextPs = ps ? addMonths(ps, x.every) : ''
  const map: Record<string, string> = {
    'månad': MONTHS[m],
    'nästa månad': MONTHS[(m + 1) % 12],
    'föregående månad': MONTHS[(m + 11) % 12],
    'år': String(y),
    periodstart: ps ?? '',
    periodslut: ps ? addDays(nextPs, -1) : '',
    'nästa periodstart': nextPs,
  }
  return (t: string) => t.replace(/\{(månad|nästa månad|föregående månad|år|periodstart|periodslut|nästa periodstart)\}/g, (_, k: string) => map[k] ?? '')
}

export type Actions = ReturnType<typeof makeActions>

function makeActions(update: (fn: (s: State) => State) => void) {
  /** Change the active company's overlay; the callback may return a value (a new id). */
  function change<T>(fn: (ov: Overlay, b: Books) => T): T {
    let out: T = undefined as T
    update((s) => {
      const b = buildBooks(s)
      const ov = clone(s.ov[s.active] ?? emptyOverlay())
      out = fn(ov, b)
      return { ...s, ov: { ...s.ov, [s.active]: ov } }
    })
    return out
  }
  /** A run's marks in ov.runs (approved, review, payday, payslips, checks), all but gone:<id>. */
  const clearRunMarks = (ov: Overlay, id: string) => {
    for (const k of Object.keys(ov.runs)) if (k !== `gone:${id}` && (k === id || k.endsWith(`:${id}`) || k.startsWith(`check:${id}:`))) delete ov.runs[k]
  }
  const doneItem = (ov: Overlay, b: Books, title: string, v?: string, by = b.user.name, status: DoneItem['status'] = 'ok') =>
    ov.done.unshift({ id: newId('d'), at: nowAt(), title, by, status, v })

  const bookBankRow = (ov: Overlay, b: Books, bankId: string, acc: string, vat: number, by?: string, att?: string) => {
    const row = b.bank.find((x) => x.id === bankId)
    if (!row || row.v || ov.bankPatch[bankId]?.v) return undefined
    const text = row.amount < 0 ? row.text : `${row.text} (${ACCOUNTS[acc] ?? acc})`
    const v = book(b, ov, { date: row.date, text, lines: linesForBank(row.amount, acc, vat), kind: row.card ? 'card' : 'manual', ref: row.id, att, by })
    ov.bankPatch[bankId] = { ...ov.bankPatch[bankId], v, missing: att ? false : row.missing }
    return v
  }
  /** Betala ut: one verifikat for one person's picked utlägg (2890 against 1930), as the app's payout. */
  const payExpenses = (ids: string[], date: string) =>
    change((ov, b) => {
      const xs = b.expenses.filter((e) => ids.includes(e.id) && e.state === 'open' && !e.bank)
      if (xs.length === 0 || new Set(xs.map((x) => x.who)).size > 1) return undefined
      const who = xs[0].who
      const sum = xs.reduce((t, x) => t + x.amount, 0)
      const v = book(b, ov, { date, text: `Utbetalning utlägg ${who}`, lines: [{ a: '2890', d: sum, c: 0 }, { a: '1930', d: 0, c: sum }], kind: 'staff', ref: xs[0].id })
      ov.bank.push({ id: newId('b'), date, text: `Utlägg ${who}`, amount: -sum, v })
      for (const x of xs) {
        if (ov.expenses.some((e) => e.id === x.id)) ov.expenses = ov.expenses.map((e) => (e.id === x.id ? { ...e, state: 'paid' } : e))
        ov.settings[`expense-paid-${x.id}`] = true
      }
      doneItem(ov, b, xs.length === 1 ? `Betalade ut utlägg till ${who}` : `Betalade ut ${xs.length} utlägg till ${who}`, v)
      return v
    })

  const matchPayment = (ov: Overlay, b: Books, bankId: string, invId: string, by?: string) => {
    const row = b.bank.find((x) => x.id === bankId)
    const inv = b.invoices.find((i) => i.id === invId)
    if (!row || !inv || row.v) return undefined
    // Under kontantmetoden an invoice books its sale on the payment: the bank against the sale and its
    // moms, with no kundfordran between. Under faktureringsmetoden one not booked yet (made without
    // sending, or sent under Registrera först) books its sale first, as the app's sale-first.
    const saleFirst = !inv.v && bookingMode(b) !== 'cash'
    const sv = saleFirst ? book(b, ov, { date: inv.date > TODAY ? TODAY : inv.date, text: `Kundfaktura ${b.custName(inv.cust)}`, lines: saleLines(inv), kind: 'sale', ref: inv.id }) : undefined
    if (sv) ov.invPatch[invId] = { ...ov.invPatch[invId], v: sv }
    const lines = inv.v || sv
      ? [{ a: '1930', d: row.amount, c: 0 }, { a: '1510', d: 0, c: row.amount }]
      : [{ a: '1930', d: row.amount, c: 0 }, ...saleLines(inv).filter((l) => l.a !== '1510')]
    const v = book(b, ov, { date: row.date, text: `Inbetalning faktura ${invNo(inv)}, ${b.custName(inv.cust)}`, lines, kind: 'inpay', ref: inv.id, by })
    ov.bankPatch[bankId] = { ...ov.bankPatch[bankId], v }
    ov.invPatch[invId] = { ...ov.invPatch[invId], state: 'paid', paid: row.date, pv: v }
    return v
  }
  const bookSinv = (ov: Overlay, b: Books, sinvId: string, acc?: string, by?: string) => {
    const si = b.sinvoices.find((x) => x.id === sinvId)
    if (!si || si.v) return undefined
    const account = acc ?? si.acc
    const v = book(b, ov, {
      date: si.date,
      text: `Leverantörsfaktura ${b.supName(si.sup)}, ${si.text.toLowerCase()}`,
      lines: [{ a: account, d: si.net, c: 0, ...(si.dims ? { dims: si.dims } : {}) }, { a: '2641', d: si.vat, c: 0 }, { a: '2440', d: 0, c: si.total }],
      kind: 'purchase',
      ref: si.id,
      att: `faktura-${si.ref}.pdf`,
      by,
    })
    ov.sinvPatch[sinvId] = { ...ov.sinvPatch[sinvId], v, proposed: false, acc: account }
    return v
  }

  const patchOrder = (ov: Overlay, id: string, p: Partial<Order>) => {
    if (ov.orders.some((o) => o.id === id)) ov.orders = ov.orders.map((o) => (o.id === id ? { ...o, ...p } : o))
    else ov.orderPatch[id] = { ...ov.orderPatch[id], ...p }
  }
  const patchInv = (ov: Overlay, id: string, p: Partial<Invoice>) => {
    if (ov.invoices.some((x) => x.id === id)) ov.invoices = ov.invoices.map((x) => (x.id === id ? { ...x, ...p } : x))
    else ov.invPatch[id] = { ...ov.invPatch[id], ...p }
  }
  const patchQuote = (ov: Overlay, id: string, p: Partial<Quote>) => {
    if (ov.quotes.some((x) => x.id === id)) ov.quotes = ov.quotes.map((x) => (x.id === id ? { ...x, ...p } : x))
    else ov.qPatch[id] = { ...ov.qPatch[id], ...p }
  }
  const patchPf = (ov: Overlay, id: string, p: Partial<Proforma>) => {
    if (ov.proformas.some((x) => x.id === id)) ov.proformas = ov.proformas.map((x) => (x.id === id ? { ...x, ...p } : x))
    else ov.pfPatch[id] = { ...ov.pfPatch[id], ...p }
  }
  const patchSchedule = (ov: Overlay, id: string, p: Partial<Schedule>) => {
    if (ov.schedules.some((x) => x.id === id)) ov.schedules = ov.schedules.map((x) => (x.id === id ? { ...x, ...p } : x))
    else ov.schedPatch[id] = { ...ov.schedPatch[id], ...p }
  }

  const acts = {
    // ---- session
    signUp(form: { name: string; email: string; company: string; form: 'AB' | 'EF' }) {
      const id = newId('own-')
      update((s) => ({
        ...s,
        active: id,
        user: { name: form.name, email: form.email },
        own: [...s.own, { id, name: form.company, form: form.form, created: TODAY }],
        ov: { ...s.ov, [id]: emptyOverlay() },
        year: { ...s.year, [id]: OPEN_YEAR },
      }))
      return id
    },
    switchTo(id: string) {
      update((s) => ({ ...s, active: id, ov: s.ov[id] ? s.ov : { ...s.ov, [id]: emptyOverlay() } }))
    },
    /** Radera företag: a company the visitor made goes, and the demo company is open again. */
    deleteCompany(id: string) {
      update((s) => {
        if (!s.own.some((o) => o.id === id)) return s
        const ov = { ...s.ov }
        delete ov[id]
        return { ...s, own: s.own.filter((o) => o.id !== id), ov, active: s.active === id ? 'demo' : s.active }
      })
    },
    setYear(y: number) {
      update((s) => ({ ...s, year: { ...s.year, [s.active]: y } }))
    },
    toggleSide() {
      update((s) => ({ ...s, side: !s.side }))
    },
    /**
     * A row's star, as the app's toggleFavorite: a favourite leaves the list, another row joins it
     * last. A full list takes nothing and the answer says so. Every other entry is kept, also one
     * the open company's menu does not show.
     */
    toggleFavorite(href: string): 'added' | 'removed' | 'full' {
      const kept = [...new Set(getState().fav ?? [])]
      if (kept.includes(href)) {
        update((s) => ({ ...s, fav: kept.filter((h) => h !== href) }))
        return 'removed'
      }
      if (kept.length >= FAVORITES_CAP) return 'full'
      update((s) => ({ ...s, fav: [...kept, href] }))
      return 'added'
    },
    reset() {
      try {
        localStorage.removeItem(KEY)
      } catch {
        // nothing kept
      }
      update(() => initial())
    },

    /**
     * Synka bank nu: the bank's new rows since the morning. In the demo the first syncs each bring one
     * customer's payment of an open invoice, its OCR number in the reference. With Bokför
     * kundbetalningar automatiskt on (bk-autopay) it is booked against the invoice as it comes, as
     * the app's customer-payment-auto-book: the verifikat says the system booked it. Off, it becomes
     * a Matchning proposal to confirm, as today.
     */
    syncBank(): { kind: 'none' } | { kind: 'booked' | 'proposed'; amount: number; cust: string; no: string; v?: string } {
      return change((ov, b) => {
        const synced = ov.bank.filter((r) => r.id.startsWith('bs')).length
        // Invoices something already waits on (a proposal, a question) or a payment already came for.
        const taken = new Set<string>()
        for (const p of b.proposals) if (p.apply.k === 'match') taken.add(p.apply.inv)
        for (const q of b.questions) for (const o of q.options) if (o.book && 'inv' in o.book) taken.add(o.book.inv)
        const open = b.invoices
          .filter((i) => i.state === 'sent' && !i.self && !i.lateInterest && i.no != null && !taken.has(i.id) && i.date <= TODAY)
          .sort((x, y) => (x.due < y.due ? -1 : x.due > y.due ? 1 : 0))
        const inv = open[0]
        if (!inv || synced >= 3) return { kind: 'none' as const }
        const cust = b.custName(inv.cust)
        const no = invNo(inv)
        const ocr = ocrOf(no, b.settings['pdf-ocr-len'] === true)
        const id = newId('bs')
        const row: BankRow = { id, date: TODAY, text: `BG inbet. ${cust.replace(/ AB$/, '').slice(0, 22)}`, amount: inv.total }
        ov.bank.push(row)
        if (b.settings['bk-autopay'] === true) {
          const v = matchPayment(ov, { ...b, bank: [...b.bank, { ...row, balance: 0 }] }, id, inv.id, BRAND_NAME)
          doneItem(ov, b, `Bokförde inbetalning ${kr(inv.total)} mot faktura ${no}, ${cust} (OCR ${ocr})`, v, BRAND_NAME)
          return { kind: 'booked' as const, amount: inv.total, cust, no, v }
        }
        const nos = [...b.proposals.map((p) => p.no)]
        ov.proposals.push({
          id: newId('p'),
          no: Math.max(0, ...nos) + 1,
          kind: 'Matchning',
          title: `Inbetalning ${dateText(TODAY, true)} mot faktura ${no}, ${cust}`,
          why: `OCR-numret ${ocr} i betalningens referens anger fakturan, och beloppet stämmer.`,
          amount: inv.total,
          by: 'Claude',
          at: nowAt(),
          apply: { k: 'match', bank: id, inv: inv.id },
          lines: [{ a: '1930', d: inv.total, c: 0 }, { a: '1510', d: 0, c: inv.total }],
        })
        return { kind: 'proposed' as const, amount: inv.total, cust, no }
      })
    },

    // ---- proposals and questions
    approve(pid: string, edit?: { acc?: string; vat?: number; inv?: string }) {
      return change((ov, b) => {
        const p = b.proposals.find((x) => x.id === pid)
        if (!p || ov.props[pid]) return undefined
        let v: string | undefined
        const a = p.apply
        if (a.k === 'sinv') v = bookSinv(ov, b, a.sinv, edit?.acc, b.user.name)
        else if (a.k === 'bank') v = bookBankRow(ov, b, a.bank, edit?.acc ?? a.acc, edit?.vat ?? a.vat, b.user.name, a.att)
        else if (a.k === 'match') v = matchPayment(ov, b, a.bank, edit?.inv ?? a.inv, b.user.name)
        else if (a.k === 'accrual') {
          v = bookSinv(ov, b, a.sinv, '1790', b.user.name)
          const si = b.sinvoices.find((x) => x.id === a.sinv)
          if (si) {
            // The invoice line spread over 2027 from the 1st of each month (the app's default day).
            const plan = spread(si.net, monthsBetween('2027-01', `2027-${String(a.months).padStart(2, '0')}`), undefined, false)
            ov.accruals.push({ id: newId('acc'), name: `${si.text}, ${b.supName(si.sup)}`, from: plan[0].month, to: plan[plan.length - 1].month, total: si.net, acc: a.acc, months: plan.map((m) => m.date), perMonth: plan[0].amount, booked: 0, bal: '1790', dir: 'expense', src: { kind: 'sinv', id: si.id }, plan, status: 'active' })
          }
        } else if (a.k === 'rule') ov.rules.push({ ...a.rule, id: newId('r'), ...(edit?.acc ? { acc: edit.acc, then: `${edit.acc} ${ACCOUNTS[edit.acc] ?? ''}, moms ${edit.vat ?? a.rule.vat} %` } : {}) })
        ov.props[pid] = { s: 'ok', at: nowAt(), v }
        doneItem(ov, b, p.title, v)
        // The inbox document the proposal came from is booked with it.
        return v ?? 'ok'
      })
    },
    reject(pid: string, why: 'no' | 'later') {
      change((ov, b) => {
        const p = b.proposals.find((x) => x.id === pid)
        if (!p) return
        ov.props[pid] = { s: why, at: nowAt() }
        doneItem(ov, b, p.title, undefined, b.user.name, 'no')
      })
    },
    answer(qid: string, index: number, own?: string) {
      return change((ov, b) => {
        const q = b.questions.find((x) => x.id === qid)
        if (!q || ov.qs[qid]) return undefined
        const opt = own !== undefined ? { label: own, result: 'Svaret är sparat på bolaget. Agenten tar det härifrån.' } : q.options[index]
        let v: string | undefined
        const bk = 'book' in opt ? opt.book : undefined
        if (bk && 'match' in bk) v = matchPayment(ov, b, bk.match, bk.inv)
        else if (bk && 'bank' in bk) v = bookBankRow(ov, b, bk.bank, bk.acc, bk.vat)
        ov.qs[qid] = { a: opt.label, at: nowAt(), result: opt.result }
        doneItem(ov, b, `Svarade: ${opt.label.toLowerCase()} (${q.text.split(/[.?]/)[0].toLowerCase()})`, v)
        return opt.result
      })
    },

    // ---- bank
    bookRow(bankId: string, acc: string, vat: number) {
      return change((ov, b) => {
        const v = bookBankRow(ov, b, bankId, acc, vat)
        const row = b.bank.find((x) => x.id === bankId)
        if (v && row) doneItem(ov, b, `Bokförde ${row.text.toLowerCase()} på ${acc} ${ACCOUNTS[acc] ?? ''}`.trim(), v)
        return v
      })
    },
    /** Ignorera: the rows leave Att bokföra without a verifikat; Alla keeps them, to be restored. */
    ignoreRows(ids: string[], on = true) {
      return change((ov, b) => {
        const rows = b.bank.filter((r) => ids.includes(r.id) && !r.v)
        for (const r of rows) ov.bankPatch[r.id] = { ...ov.bankPatch[r.id], ignored: on || undefined }
        if (rows.length) doneItem(ov, b, on ? (rows.length === 1 ? `Ignorerade ${rows[0].text.toLowerCase()}` : `Ignorerade ${rows.length} bankrader`) : `Återställde ${rows.length === 1 ? rows[0].text.toLowerCase() : `${rows.length} bankrader`}`)
        return rows.length
      })
    },
    /** Ta bort: only rows made here (Ny transaktion); a row the bank sent can only be ignored. */
    deleteRows(ids: string[]) {
      return change((ov, b) => {
        const mine = new Set(ov.bank.filter((r) => ids.includes(r.id) && !r.v && !ov.bankPatch[r.id]?.v).map((r) => r.id))
        ov.bank = ov.bank.filter((r) => !mine.has(r.id))
        if (mine.size) doneItem(ov, b, mine.size === 1 ? 'Tog bort en transaktion' : `Tog bort ${mine.size} transaktioner`)
        return mine.size
      })
    },
    /** Ångra alla: the verifikat the batch just made are taken back and the rows are unbooked again. */
    unbookRows(ids: string[]) {
      return change((ov, b) => {
        let n = 0
        for (const id of ids) {
          const v = ov.bankPatch[id]?.v ?? ov.bank.find((r) => r.id === id)?.v
          if (!v || !ov.vouchers.some((x) => x.id === v)) continue
          ov.vouchers = ov.vouchers.filter((x) => x.id !== v)
          if (ov.bankPatch[id]) ov.bankPatch[id] = { ...ov.bankPatch[id], v: undefined }
          ov.bank = ov.bank.map((r) => (r.id === id ? { ...r, v: undefined } : r))
          n++
        }
        if (n) doneItem(ov, b, n === 1 ? 'Ångrade en bokföring' : `Ångrade ${n} bokföringar`)
        return n
      })
    },
    /** Bokför i klump: one samlingsverifikation for rows of one day and one direction (BFL 5 kap 6 §). */
    bookTogether(ids: string[], d: { date: string; text: string; lines: Line[] }) {
      return change((ov, b) => {
        const rows = b.bank.filter((r) => ids.includes(r.id) && !r.v)
        if (rows.length !== ids.length) return undefined
        const v = book(b, ov, { date: d.date, text: d.text, lines: d.lines, kind: 'manual', ref: rows[0].id })
        for (const r of rows) ov.bankPatch[r.id] = { ...ov.bankPatch[r.id], v }
        doneItem(ov, b, `Bokförde ${rows.length} bankrader i en samlingsverifikation`, v)
        return v
      })
    },
    addTransaction(t: { date: string; text: string; amount: number }) {
      return change((ov) => {
        const id = newId('b')
        ov.bank.push({ id, date: t.date, text: t.text, amount: t.amount })
        return id
      })
    },
    connectBank(bank: string) {
      change((ov, b) => {
        let rows = 0
        if (!b.demo && ov.banks.length === 0) {
          // A new company's first bank: the last month's rows arrive, waiting to be booked.
          const sample: [number, string, number][] = b.form === 'AB'
            ? [[-26, 'Insättning aktiekapital', 25000], [-18, 'Kortköp Kontorsvaruhuset', -1245], [-12, 'Avgift företagspaket', -145], [-6, 'Kortköp Tågbolaget Nord', -636], [-2, 'Kortköp Kafé Linnégatan', -224]]
            : [[-26, 'Insättning från privatkonto', 10000], [-18, 'Kortköp Kontorsvaruhuset', -1245], [-12, 'Avgift företagskonto', -95], [-6, 'Kortköp Tågbolaget Nord', -636]]
          for (const [d, text, amount] of sample) ov.bank.push({ id: newId('b'), date: addDays(TODAY, d), text, amount, card: text.startsWith('Kortköp') })
          rows = sample.length
          ov.steps.bank = nowAt()
        }
        ov.banks.push({ bank, at: nowAt(), rows })
        doneItem(ov, b, `Kopplade ${bank}`)
      })
    },

    // ---- uploads
    upload(files: { name: string; size: number }[], where: 'inkorg' | 'arkiv') {
      change((ov, b) => {
        const taken = new Set(ov.uploads.filter((u) => u.state !== 'rejected' && u.bank).map((u) => u.bank))
        let k = 0
        for (const f of files) {
          const guess = guessAccount(f.name)
          // The agent looks for the card purchase the receipt belongs to: one with the same kind of cost first.
          const pool = b.bank.filter((r) => r.missing && !r.v && !r.ignored && !taken.has(r.id))
          const kind = (r: BankRow) => guessAccount(r.text)
          const row = pool.find((r) => kind(r).acc === guess.acc) ?? pool[0]
          const id = newId('u')
          if (row) {
            taken.add(row.id)
            const g = kind(row)
            ov.uploads.unshift({ id, name: f.name, size: f.size, at: nowAt(), readyAt: Date.now() + 2100 + k * 500, where, bank: row.id, party: row.text.replace(/^Kortköp /, ''), acc: g.acc, vat: g.vat, gross: -row.amount, state: 'proposal' })
          } else {
            // No card purchase waits for it: it is booked as an utlägg to pay back.
            let h = 7
            for (const ch of f.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
            const gross = 5 * (24 + ((h + f.size) % 420))
            ov.uploads.unshift({ id, name: f.name, size: f.size, at: nowAt(), readyAt: Date.now() + 2100 + k * 500, where, party: 'Kvitto', acc: guess.acc, vat: guess.vat, gross, state: 'proposal' })
          }
          k++
        }
      })
    },
    approveUpload(id: string, edit?: { acc: string; vat: number }) {
      return change((ov, b) => {
        const u = ov.uploads.find((x) => x.id === id)
        if (!u || u.state !== 'proposal') return undefined
        const acc = edit?.acc ?? u.acc
        const vat = edit?.vat ?? u.vat
        let v: string | undefined
        if (u.bank) v = bookBankRow(ov, b, u.bank, acc, vat, b.user.name, u.name)
        else {
          const tax = vatOf(u.gross, vat)
          v = book(b, ov, { date: TODAY, text: `Utlägg ${b.user.name}: ${u.name.replace(/\.[a-z0-9]+$/i, '')}`, lines: [{ a: acc, d: u.gross - tax, c: 0 }, { a: '2641', d: tax, c: 0 }, { a: '2890', d: 0, c: u.gross }], kind: 'staff', att: u.name })
          ov.expenses.push({ id: newId('x'), date: TODAY, text: u.name.replace(/\.[a-z0-9]+$/i, ''), who: b.user.name, amount: u.gross, acc, state: 'open', v })
        }
        ov.uploads = ov.uploads.map((x) => (x.id === id ? { ...x, state: 'booked', v, acc, vat } : x))
        doneItem(ov, b, `Bokförde underlaget ${u.name}`, v)
        return v
      })
    },
    rejectUpload(id: string) {
      change((ov) => {
        ov.uploads = ov.uploads.map((x) => (x.id === id ? { ...x, state: 'rejected' } : x))
      })
    },

    // ---- invoices
    saveInvoice(f: InvoiceForm) {
      return change((ov, b) => {
        const net = f.lines.reduce((s, l) => s + Math.round(l.qty * l.price), 0)
        const vat = f.lines.reduce((s, l) => s + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
        const data = { cust: f.cust, date: f.date, due: f.due, lines: f.lines, net, vat, total: net + vat, note: f.note, payLink: f.payLink, ourRef: f.ourRef, yourRef: f.yourRef, marking: f.marking, delivery: f.delivery }
        if (f.id && b.invoices.some((i) => i.id === f.id)) {
          if (ov.invoices.some((i) => i.id === f.id)) ov.invoices = ov.invoices.map((i) => (i.id === f.id ? { ...i, ...data } : i))
          else ov.invPatch[f.id] = { ...ov.invPatch[f.id], ...data }
          return f.id
        }
        const id = newId('inv')
        ov.invoices.push({ id, no: null, state: 'draft', by: b.user.name, ...data })
        return id
      })
    },
    /**
     * A draft becomes faktura F-007: numbered from the series, and sent (by e-mail, or marked as sent by
     * hand) unless `create` makes it without sending ("Ej skickad"). Under faktureringsmetoden a send
     * books the sale; under kontantmetoden, and when it is only made, it books when the payment comes.
     */
    sendInvoice(id: string, how: 'email' | 'manual' | 'create' = 'email', files?: Invoice['files']) {
      return change((ov, b) => {
        const inv = b.invoices.find((i) => i.id === id)
        if (!inv || inv.state !== 'draft') return undefined
        const { pre, no } = nextInvoiceNo(b)
        const shown = invNo({ no, pre: pre || undefined })
        // A saved Nästa fakturanummer moves on with the series, as the app's counter.
        if (ov.settings['inv-next'] !== undefined) ov.settings = { ...ov.settings, 'inv-next': String(no + 1) }
        const date = inv.date > TODAY ? TODAY : inv.date
        // A räntefaktura's interest is no sale: it books on 8313, without moms (the app's late interest).
        const v = how !== 'create' && booksOnSend(b) ? book(b, ov, { date, text: `Kundfaktura ${b.custName(inv.cust)}`, lines: saleLines(inv), kind: 'sale', ref: id }) : undefined
        const p = { no, ...(pre ? { pre } : {}), state: 'sent' as const, ...(v ? { v } : {}), ...(how !== 'create' ? { sentAt: TODAY, via: how } : {}), ...(how === 'email' ? { mailedAt: TODAY } : {}), date, ...(files?.length ? { files } : {}) }
        if (ov.invoices.some((i) => i.id === id)) ov.invoices = ov.invoices.map((i) => (i.id === id ? { ...i, ...p } : i))
        else ov.invPatch[id] = { ...ov.invPatch[id], ...p }
        doneItem(ov, b, how === 'create' ? `Skapade faktura ${shown} till ${b.custName(inv.cust)}` : how === 'manual' ? `Markerade faktura ${shown} till ${b.custName(inv.cust)} som skickad` : `Skickade faktura ${shown} till ${b.custName(inv.cust)}`, v)
        return shown
      })
    },
    /**
     * Kontantfaktura (redan betald), as the app's: the draft is numbered and booked as a payment on its
     * date to the account it was paid to, with no kundfordran: one verifikat, and the invoice is paid.
     */
    issuePaid(id: string, account: string) {
      return change((ov, b) => {
        const inv = b.invoices.find((i) => i.id === id)
        if (!inv || inv.state !== 'draft') return undefined
        const { pre, no } = nextInvoiceNo(b)
        const shown = invNo({ no, pre: pre || undefined })
        if (ov.settings['inv-next'] !== undefined) ov.settings = { ...ov.settings, 'inv-next': String(no + 1) }
        const date = inv.date > TODAY ? TODAY : inv.date
        const v = book(b, ov, { date, text: `Kontantfaktura ${shown}, ${b.custName(inv.cust)}`, lines: [{ a: account, d: inv.total, c: 0 }, ...saleLines(inv).filter((l) => l.a !== '1510')], kind: 'sale', ref: id })
        const p = { no, ...(pre ? { pre } : {}), state: 'paid' as const, v, pv: v, paid: date, sentAt: TODAY, date }
        if (ov.invoices.some((i) => i.id === id)) ov.invoices = ov.invoices.map((i) => (i.id === id ? { ...i, ...p } : i))
        else ov.invPatch[id] = { ...ov.invPatch[id], ...p }
        doneItem(ov, b, `Utfärdade kontantfaktura ${shown} till ${b.custName(inv.cust)}`, v)
        return { no: shown, v }
      })
    },
    deleteDraft(id: string) {
      change((ov) => {
        ov.invoices = ov.invoices.filter((i) => i.id !== id)
        if (!ov.invoices.some((i) => i.id === id)) ov.invPatch[id] = { ...ov.invPatch[id], state: 'draft', lines: [], net: 0, vat: 0, total: 0, note: 'deleted' }
      })
    },
    markPaid(id: string) {
      return change((ov, b) => {
        const inv = b.invoices.find((i) => i.id === id)
        if (!inv || inv.state !== 'sent') return undefined
        const bankId = newId('b')
        ov.bank.push({ id: bankId, date: TODAY, text: `BG inbet. ${b.custName(inv.cust).replace(/ AB$/, '')}`, amount: inv.total })
        return matchPayment(ov, { ...b, bank: [...b.bank, { id: bankId, date: TODAY, text: '', amount: inv.total, balance: 0 }] }, bankId, id)
      })
    },
    /** Skicka a faktura that was made but not sent (Konvertera till faktura, Skapa utan att skicka): it
     *  keeps its number; one made without its verifikat books it now under faktureringsmetoden. */
    sendIssued(id: string, how: 'email' | 'manual' = 'email', files?: Invoice['files']) {
      change((ov, b) => {
        const inv = b.invoices.find((i) => i.id === id)
        if (!inv || !isUnsent(inv)) return
        const v = inv.v ?? (booksOnSend(b) ? book(b, ov, { date: inv.date > TODAY ? TODAY : inv.date, text: `Kundfaktura ${b.custName(inv.cust)}`, lines: saleLines(inv), kind: 'sale', ref: id }) : undefined)
        const p = { sentAt: TODAY, ...(v ? { v } : {}), ...(files?.length ? { files } : {}) }
        if (ov.invoices.some((i) => i.id === id)) ov.invoices = ov.invoices.map((i) => (i.id === id ? { ...i, ...p } : i))
        else ov.invPatch[id] = { ...ov.invPatch[id], ...p }
        doneItem(ov, b, how === 'manual' ? `Markerade faktura ${invNo(inv)} till ${b.custName(inv.cust)} som skickad` : `Skickade faktura ${invNo(inv)} till ${b.custName(inv.cust)}`, v)
      })
    },
    /** Skapa kreditfaktura, as the app's: the whole invoice, its rows negated, a draft numbered KR- and the
     *  number of the invoice it credits. Nothing is booked and the original is untouched until it is issued. */
    createCredit(origId: string, reason: string) {
      return change((ov, b) => {
        const o = b.invoices.find((i) => i.id === origId)
        if (!o || o.credit || o.creditedBy || o.creditUndone || o.self || !(o.state === 'sent' || o.state === 'paid') || isUnsent(o)) return undefined
        if (b.invoices.some((i) => i.credit?.of === o.id && !i.credit.undone)) return undefined
        const id = newId('inv')
        const no = `KR-${invNo(o)}`
        ov.invoices.push({
          id, no: null, state: 'credit', by: b.user.name, cust: o.cust, date: TODAY, due: TODAY,
          lines: o.lines.map((l) => ({ ...l, qty: -l.qty })), net: -o.net, vat: -o.vat, total: -o.total,
          note: reason.trim() || undefined, credit: { of: o.id, no }, ourRef: o.ourRef, yourRef: o.yourRef,
        })
        doneItem(ov, b, `Skapade kreditfaktura ${no} till ${b.custName(o.cust)}`)
        return { id, no }
      })
    },
    /**
     * Utfärda a kreditfaktura (by e-mail, or marked as sent): it books the original's sale reversed on its
     * own date (3001 and 2611 against 1510), and the original is Krediterad. An original not booked yet
     * under faktureringsmetoden is booked first, on its date; under kontantmetoden an unpaid one was never
     * booked, so nothing is reversed.
     */
    issueCredit(id: string, how: 'email' | 'manual') {
      return change((ov, b) => {
        const c = b.invoices.find((i) => i.id === id)
        const o = c?.credit ? b.invoices.find((i) => i.id === c.credit!.of) : undefined
        if (!c || !c.credit || !o || c.sentAt || c.credit.undone) return undefined
        const cash = bookingMode(b) === 'cash'
        let ov2 = o.v
        if (!ov2 && !cash) {
          ov2 = book(b, ov, { date: o.date > TODAY ? TODAY : o.date, text: `Kundfaktura ${b.custName(o.cust)}`, lines: saleLines(o), kind: 'sale', ref: o.id })
          patchInv(ov, o.id, { v: ov2 })
        }
        const orig = ov2 ? b.voucher(ov2) ?? ov.vouchers.find((x) => x.id === ov2) : undefined
        const booked = !!ov2 || (cash && o.state === 'paid')
        const v = booked
          ? book(b, ov, {
              date: c.date > TODAY ? TODAY : c.date,
              text: `Kreditfaktura ${c.credit.no}, ${b.custName(c.cust)}${orig ? ` (avser verifikation V${orig.no})` : ''}`,
              lines: saleLines(o).map((l) => ({ a: l.a, d: l.c, c: l.d })),
              kind: 'sale',
              ref: id,
            })
          : undefined
        patchInv(ov, id, { sentAt: TODAY, credit: { ...c.credit, how }, ...(v ? { v } : {}) })
        patchInv(ov, o.id, { state: 'credited', creditedBy: id, before: o.state === 'paid' ? 'paid' : 'sent' })
        doneItem(ov, b, how === 'manual' ? `Markerade kreditfaktura ${c.credit.no} till ${b.custName(c.cust)} som skickad` : `Skickade kreditfaktura ${c.credit.no} till ${b.custName(c.cust)}`, v)
        return { v }
      })
    },
    /** Ta bort kreditutkast: the draft goes; the invoice can be credited again, under the same KR- number. */
    removeCreditDraft(id: string) {
      change((ov) => {
        ov.invoices = ov.invoices.filter((i) => i.id !== id)
      })
    },
    /**
     * Ångra kreditering, as the app's: the kreditfaktura's verifikat is makulerad with a storno on its own
     * date, the kreditfaktura stays as Ångrad, and the invoice gets its earlier state back; it cannot be
     * credited again.
     */
    uncredit(origId: string) {
      return change((ov, b) => {
        const o = b.invoices.find((i) => i.id === origId)
        const c = o?.creditedBy ? b.invoices.find((i) => i.id === o.creditedBy) : undefined
        if (!o || !c || !c.credit) return undefined
        const cv = b.voucher(c.v)
        const sv = cv ? book(b, ov, { date: cv.date, text: `Makulering: ${cv.text}`, lines: cv.lines.map((l) => ({ a: l.a, d: l.c, c: l.d })), kind: 'sale', ref: c.id }) : undefined
        patchInv(ov, c.id, { credit: { ...c.credit, undone: TODAY } })
        patchInv(ov, o.id, { state: o.before ?? 'sent', creditedBy: undefined, creditUndone: c.id })
        doneItem(ov, b, `Ångrade krediteringen av ${invTitle(o).toLowerCase()} (${c.credit.no})`, sv)
        return { sv: sv ?? null }
      })
    },
    /** Registrera återbetalning on a kreditfaktura whose original was paid: 1510 against the bank account. */
    refundCredit(id: string, date: string, acc: string) {
      return change((ov, b) => {
        const c = b.invoices.find((i) => i.id === id)
        if (!c || !c.credit || c.credit.refund || !c.v) return undefined
        const amount = -c.total
        const v = book(b, ov, { date, text: `Återbetalning kreditfaktura ${c.credit.no}, ${b.custName(c.cust)}`, lines: [{ a: '1510', d: amount, c: 0 }, { a: acc, d: 0, c: amount }], kind: 'outpay', ref: id })
        if (acc === '1930') ov.bank.push({ id: newId('b'), date, text: `Återbetalning ${c.credit.no}`, amount: -amount, v })
        patchInv(ov, id, { credit: { ...c.credit, refund: { date, acc, v } } })
        doneItem(ov, b, `Registrerade återbetalning på kreditfaktura ${c.credit.no} till ${b.custName(c.cust)}`, v)
        return v
      })
    },
    /** Bokför on a faktura sent without its verifikat (Registrera först, or made without sending). */
    bookInvoice(id: string) {
      return change((ov, b) => {
        const inv = b.invoices.find((i) => i.id === id)
        if (!inv || inv.v || inv.state === 'draft') return undefined
        const v = book(b, ov, { date: inv.date > TODAY ? TODAY : inv.date, text: `Kundfaktura ${b.custName(inv.cust)}`, lines: saleLines(inv), kind: 'sale', ref: id })
        if (ov.invoices.some((i) => i.id === id)) ov.invoices = ov.invoices.map((i) => (i.id === id ? { ...i, v } : i))
        else ov.invPatch[id] = { ...ov.invPatch[id], v }
        doneItem(ov, b, `Bokförde faktura ${invNo(inv)} till ${b.custName(inv.cust)}`, v)
        return v
      })
    },
    /**
     * Skicka from the list's bulk bar for an invoice already out: its PDF mailed to the customer as it
     * is, a copy marked so; the invoice, its verifikat and its reminders stay as they were.
     */
    mailInvoice(id: string) {
      return change((ov, b) => {
        const inv = b.invoices.find((i) => i.id === id)
        if (!inv || inv.state === 'draft') return undefined
        const p = { via: 'email' as const, mailedAt: TODAY }
        if (ov.invoices.some((i) => i.id === id)) ov.invoices = ov.invoices.map((i) => (i.id === id ? { ...i, ...p } : i))
        else ov.invPatch[id] = { ...ov.invPatch[id], ...p }
        doneItem(ov, b, `Mejlade faktura ${invNo(inv)} till ${b.custName(inv.cust)}`)
        return invNo(inv)
      })
    },
    remind(id: string) {
      change((ov, b) => {
        const inv = b.invoices.find((i) => i.id === id)
        ov.reminders[id] = nowAt()
        if (inv) doneItem(ov, b, `Skickade påminnelse om faktura ${invNo(inv)} till ${b.custName(inv.cust)}`)
      })
    },
    addCustomer(c: Omit<Customer, 'id' | 'no'>) {
      return change((ov, b) => {
        const id = newId('c')
        // The next number after every card ever made, deleted ones too.
        ov.customers.push({ ...c, id, no: Math.max(0, ...[...b.base.customers, ...ov.customers].map((x) => x.no)) + 1 })
        return id
      })
    },
    /** Redigera, Arkivera (archived = the day) and Skicka aldrig påminnelser, on a customer's card. */
    updateCustomer(id: string, p: Partial<Customer>) {
      change((ov) => {
        ov.custPatch[id] = { ...ov.custPatch[id], ...p }
      })
    },
    /**
     * Ta bort, as the app's delete guard (crm#263): a customer on any invoice that left draft is
     * kept, one with drafts only waits for the drafts to go, any other is deleted.
     */
    removeCustomer(id: string): 'issued' | 'drafts' | 'ok' {
      return change((ov, b) => {
        const mine = b.invoices.filter((i) => i.cust === id && i.note !== 'deleted')
        if (mine.some((i) => i.state !== 'draft' || i.no)) return 'issued'
        if (mine.length) return 'drafts'
        ov.custPatch[id] = { ...ov.custPatch[id], gone: true }
        return 'ok'
      })
    },
    /** Slå ihop: the duplicate's invoices move to the customer kept, and the duplicate is archived. */
    mergeCustomers(keep: string, dup: string): number {
      return change((ov, b) => {
        const moved = b.invoices.filter((i) => i.cust === dup && i.note !== 'deleted').length
        ov.merged[dup] = keep
        ov.custPatch[dup] = { ...ov.custPatch[dup], archived: TODAY }
        doneItem(ov, b, `Slog ihop ${b.custName(dup)} med ${b.custName(keep)}`)
        return moved
      })
    },
    /** Ångra in the merge's toast: both cards as they were. */
    unmergeCustomers(dup: string) {
      change((ov) => {
        delete ov.merged[dup]
        ov.custPatch[dup] = { ...ov.custPatch[dup], archived: undefined }
      })
    },
    addArticle(a: Omit<Article, 'id'>) {
      change((ov) => {
        ov.articles.push({ ...a, id: newId('a') })
      })
    },
    setQuote(id: string, state: Quote['state']) {
      change((ov, b) => {
        ov.qPatch[id] = { ...ov.qPatch[id], state }
        const q = b.quotes.find((x) => x.id === id)
        if (q) doneItem(ov, b, `Offert ${quoteNo(q.no)} till ${b.custName(q.cust)}: ${state === 'accepted' ? 'accepterad' : 'avböjd'}`)
      })
    },
    /** Ny offert: made with its OF- number when first saved, as the app's; a draft keeps it. */
    saveQuote(f: QuoteForm) {
      return change((ov, b) => {
        const lines = f.lines.map((l) => ({ ...l }))
        const net = lines.reduce((s, l) => s + Math.round(l.qty * l.price), 0)
        const data = { cust: f.cust, date: f.date, valid: f.valid, lines, net, text: lines[0]?.text ?? '', note: f.note, ourRef: f.ourRef, yourRef: f.yourRef }
        const old = f.id ? b.quotes.find((x) => x.id === f.id) : undefined
        if (old) {
          if (ov.quotes.some((x) => x.id === old.id)) ov.quotes = ov.quotes.map((x) => (x.id === old.id ? { ...x, ...data } : x))
          else ov.qPatch[old.id] = { ...ov.qPatch[old.id], ...data }
          return { id: old.id, no: old.no }
        }
        const no = nextQuoteNo(b)
        // A saved Nästa offertnummer moves on with the series, as the app's counter.
        if (ov.settings['inv-next-quote'] !== undefined) ov.settings = { ...ov.settings, 'inv-next-quote': String(no + 1) }
        const id = newId('q')
        ov.quotes.push({ ...data, id, no, state: 'open', created: nowAt() })
        return { id, no }
      })
    },
    /** Skicka offert (by e-mail) or Markera som skickad (by hand): the day it went out. */
    sendQuote(id: string, how: 'email' | 'manual' | 'create') {
      change((ov, b) => {
        const q = b.quotes.find((x) => x.id === id)
        if (!q) return
        if (how !== 'create') patchQuote(ov, id, { sent: TODAY })
        doneItem(ov, b, how === 'create' ? `Skapade offert ${quoteNo(q.no)} till ${b.custName(q.cust)}` : how === 'manual' ? `Markerade offert ${quoteNo(q.no)} till ${b.custName(q.cust)} som skickad` : `Skickade offert ${quoteNo(q.no)} till ${b.custName(q.cust)}`)
      })
    },
    /** Makulera: the offert stays, greyed, under Makulerade. */
    cancelQuote(id: string) {
      change((ov, b) => {
        const q = b.quotes.find((x) => x.id === id)
        if (!q) return
        patchQuote(ov, id, { cancelled: true })
        doneItem(ov, b, `Makulerade offert ${quoteNo(q.no)} till ${b.custName(q.cust)}`)
      })
    },
    /**
     * Skapa faktura from an offert, as the app's convert: a faktura with its F- number, made and not
     * sent, due after the customer's terms; the offert is accepted. A part (a delfaktura) bills each row
     * its share of the amount, as one unit, and says in its note which part of which offert it is; the
     * rest is what earlier fakturor left.
     */
    quoteToInvoice(qid: string, part?: number) {
      const made = change((ov, b) => {
        const q = b.quotes.find((x) => x.id === qid)
        if (!q || q.cancelled) return undefined
        const sums = quoteSums(q)
        const before = quoteBilled(b, q)
        const left = sums.net - before
        const amount = part === undefined ? left : Math.min(part, left)
        if (amount <= 0) return undefined
        const src = quoteLines(q)
        const whole = before === 0 && amount === sums.net
        let lines: InvLine[]
        if (whole) lines = src.map((l) => ({ ...l }))
        else {
          // Each row its share by weight; the last row takes what rounding left.
          const weights = src.map((l) => Math.round(l.qty * l.price))
          const sum = weights.reduce((s, w) => s + w, 0) || 1
          let given = 0
          lines = src.map((l, i) => {
            const share = i === src.length - 1 ? amount - given : Math.round((amount * weights[i]) / sum)
            given += share
            return { text: l.text, qty: 1, unit: 'st', price: share, vat: l.vat }
          }).filter((l) => l.price !== 0)
        }
        const net = lines.reduce((s, l) => s + Math.round(l.qty * l.price), 0)
        const vat = lines.reduce((s, l) => s + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
        const pct = sums.net > 0 ? `${String(Math.round((amount / sums.net) * 10000) / 100).replace('.', ',')} %` : ''
        const note = whole ? q.note : `Delfakturering av offert ${quoteNo(q.no)}: ${num(amount)} av ${kr(sums.net)} exkl. moms${pct ? ` (${pct})` : ''}.${before > 0 ? ` Tidigare fakturerat: ${kr(before)}.` : ''}`
        const c = b.customers.find((x) => x.id === q.cust)
        const iid = newId('inv')
        ov.invoices.push({ id: iid, no: null, state: 'draft', by: b.user.name, cust: q.cust, date: TODAY, due: addDays(TODAY, c?.terms ?? defaultTerms(b)), lines, net, vat, total: net + vat, note, ourRef: q.ourRef, yourRef: q.yourRef, fromQuote: { id: q.id, net } })
        if (q.state !== 'accepted') patchQuote(ov, q.id, { state: 'accepted' })
        return iid
      })
      if (!made) return undefined
      const no = acts.sendInvoice(made)
      // Made, not sent: the faktura waits to be sent from its own page.
      change((ov) => {
        if (ov.invoices.some((i) => i.id === made)) ov.invoices = ov.invoices.map((i) => (i.id === made ? { ...i, sentAt: undefined } : i))
      })
      return { id: made, no }
    },

    // ---- proformafakturor (the app's: a PF- number when made, never booked)
    saveProforma(f: ProformaForm) {
      return change((ov, b) => {
        const net = f.lines.reduce((s2, l) => s2 + Math.round(l.qty * l.price), 0)
        const vat = f.lines.reduce((s2, l) => s2 + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
        const data = { cust: f.cust, date: f.date, due: f.due, lines: f.lines, net, vat, total: net + vat, note: f.note }
        const old = f.id ? b.proformas.find((p) => p.id === f.id) : undefined
        if (old) {
          patchPf(ov, old.id, data)
          return { id: old.id, pf: old.pf }
        }
        const id = newId('pf')
        const pf = b.nextPf
        ov.proformas.push({ id, pf, state: 'draft', by: b.user.name, ...data })
        doneItem(ov, b, `Skapade proformafaktura ${pfNo(pf)} till ${b.custName(f.cust)}`)
        return { id, pf }
      })
    },
    sendProforma(id: string) {
      change((ov, b) => {
        const p = b.proformas.find((x) => x.id === id)
        if (!p || p.state !== 'draft') return
        patchPf(ov, id, { state: 'sent', sentAt: TODAY })
        doneItem(ov, b, `Skickade proformafaktura ${pfNo(p.pf)} till ${b.custName(p.cust)}`)
      })
    },
    cancelProforma(id: string) {
      change((ov) => patchPf(ov, id, { state: 'cancelled' }))
    },
    /**
     * Konvertera till faktura: a new faktura dated today with the proforma's rows, note and due date,
     * numbered in the F-series and booked; the proforma is cancelled and the invoice says where it came from.
     */
    convertProforma(id: string) {
      const made = change((ov, b) => {
        const p = b.proformas.find((x) => x.id === id)
        if (!p || p.state === 'cancelled') return undefined
        const iid = newId('inv')
        ov.invoices.push({ id: iid, no: null, state: 'draft', by: b.user.name, cust: p.cust, date: TODAY, due: p.due < TODAY ? TODAY : p.due, lines: p.lines, net: p.net, vat: p.vat, total: p.total, note: p.note, fromPf: p.id })
        patchPf(ov, id, { state: 'cancelled', converted: iid })
        return iid
      })
      if (!made) return undefined
      const no = acts.sendInvoice(made)
      // Made, not sent: the faktura waits to be sent from its own page.
      change((ov) => {
        if (ov.invoices.some((i) => i.id === made)) ov.invoices = ov.invoices.map((i) => (i.id === made ? { ...i, sentAt: undefined } : i))
      })
      return { id: made, no }
    },
    /** Skapa order from a proforma: a draft kundorder with its rows; the proforma is cancelled. */
    proformaToOrder(id: string) {
      return change((ov, b) => {
        const p = b.proformas.find((x) => x.id === id)
        if (!p) return undefined
        const oid = newId('o')
        const no = b.nextOrderNo
        const c = b.customers.find((x) => x.id === p.cust)
        ov.orders.push({ id: oid, no, cust: p.cust, date: TODAY, currency: 'SEK', yourRef: c?.ref || undefined, ourRef: b.user.name, lines: p.lines.map((l) => ({ ...l })), state: 'draft', proforma: p.id })
        patchPf(ov, id, { state: 'cancelled' })
        doneItem(ov, b, `Skapade kundorder OR-${no} från proformafaktura ${pfNo(p.pf)}`)
        return { id: oid, no }
      })
    },

    // ---- körjournal
    saveTrip(t: Omit<Trip, 'id' | 'v'> & { id?: string }) {
      return change((ov) => {
        const km = Math.round(t.km * 10) / 10
        if (t.id && ov.trips.some((x) => x.id === t.id)) {
          ov.trips = ov.trips.map((x) => (x.id === t.id ? { ...x, ...t, km, id: x.id } : x))
          return t.id
        }
        const id = newId('tr')
        ov.trips.push({ ...t, km, id })
        return id
      })
    },
    removeTrip(id: string) {
      change((ov) => {
        ov.trips = ov.trips.filter((x) => x.id !== id || !!x.v)
      })
    },
    /**
     * Bokför milersättning: every unbooked trip in the period in one verifikat, 7331 per vehicle type at
     * the 2026 schablon (25, 12 and 9,50 kr a mil), against the chosen account.
     */
    bookTrips(from: string, to: string, date: string, acc: string) {
      return change((ov, b) => {
        const trips = ov.trips.filter((x) => !x.v && x.date >= from && x.date <= to)
        if (trips.length === 0) return null
        const RATE: Record<Trip['vehicle'], number> = { own: 25, benefit: 12, benefit_el: 9.5 }
        const WORD: Record<Trip['vehicle'], string> = { own: 'egen bil', benefit: 'förmånsbil (bensin/diesel)', benefit_el: 'förmånsbil (el)' }
        const lines: Line[] = []
        const more: string[] = []
        let total = 0
        let mil = 0
        for (const kind of ['own', 'benefit', 'benefit_el'] as const) {
          const km = trips.filter((x) => x.vehicle === kind).reduce((s2, x) => s2 + x.km, 0)
          if (!km) continue
          const m = Math.round((km / 10) * 100) / 100
          const amount = Math.round(m * RATE[kind] * 100) / 100
          mil += m
          total += amount
          lines.push({ a: '7331', d: amount, c: 0 })
          more.push(`Milersättning ${WORD[kind]}: ${m} mil × ${RATE[kind]} kr`)
        }
        total = Math.round(total * 100) / 100
        lines.push({ a: acc, d: 0, c: total })
        const v = book(b, ov, { date, text: `Milersättning ${from} till ${to} (${trips.length} resor, ${Math.round(mil * 100) / 100} mil)`, lines, kind: 'manual', more })
        ov.trips = ov.trips.map((x) => (trips.some((t) => t.id === x.id) ? { ...x, v } : x))
        doneItem(ov, b, `Bokförde milersättning för ${trips.length} resor`, v)
        return { v, count: trips.length, total }
      })
    },

    // ---- dröjsmålsränta
    /** Skapa räntefakturor: one unnumbered draft per customer, a row per invoice paid late, no moms. */
    createInterestInvoices(groups: { cust: string; items: { id: string; no: string; due: string; paidLate: number; last: string; interest: number }[] }[]) {
      return change((ov, b) =>
        groups.map((g) => {
          const terms = b.customers.find((c) => c.id === g.cust)?.terms ?? defaultTerms(b)
          const lines: InvLine[] = g.items.map((x) => ({
            text: `Dröjsmålsränta faktura ${x.no} (förfallodag ${x.due}): ${x.paidLate.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} SEK betalt för sent, sista betalning ${x.last}`,
            qty: 1,
            unit: 'st',
            price: x.interest,
            vat: 0,
          }))
          const net = Math.round(g.items.reduce((s2, x) => s2 + x.interest, 0) * 100) / 100
          const id = newId('inv')
          ov.invoices.push({
            id, no: null, state: 'draft', by: b.user.name, cust: g.cust, date: TODAY, due: addDays(TODAY, terms), lines, net, vat: 0, total: net,
            note: 'Dröjsmålsränta enligt räntelagen: Riksbankens referensränta plus åtta procentenheter per år, från förfallodagen till betalningsdagen för varje belopp som betalats för sent.',
            lateInterest: g.items.map((x) => x.id),
          })
          doneItem(ov, b, `Skapade räntefaktura till ${b.custName(g.cust)}`)
          return id
        }),
      )
    },

    // ---- självfakturor från kunder (the app's received självfaktura: a sale, booked at once)
    registerSelfBilled(f: SelfBilledForm): { id: string } | 'duplicate' {
      return change((ov, b) => {
        const no = f.no.trim()
        if (b.invoices.some((i) => i.self && i.cust === f.cust && i.self.no.toLowerCase() === no.toLowerCase() && i.note !== 'deleted')) return 'duplicate' as const
        const net = f.lines.reduce((s2, l) => s2 + Math.round(l.qty * l.price), 0)
        const vat = f.lines.reduce((s2, l) => s2 + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
        const id = newId('inv')
        const v = book(b, ov, { date: f.date, text: `Självfaktura ${no}, ${b.custName(f.cust)}`, lines: [{ a: '1510', d: net + vat, c: 0 }, { a: '3001', d: 0, c: net }, { a: '2611', d: 0, c: vat }], kind: 'sale', ref: id })
        ov.invoices.push({ id, no: null, state: 'sent', by: b.user.name, cust: f.cust, date: f.date, due: f.due, lines: f.lines, net, vat, total: net + vat, v, self: { no, ref: f.ref?.trim() || undefined, arrived: f.arrived } })
        doneItem(ov, b, `Registrerade självfaktura ${no} från ${b.custName(f.cust)}`, v)
        return { id }
      })
    },

    // ---- kundorder (the app's sales orders: nothing on them is booked)
    saveOrder(f: OrderForm) {
      return change((ov, b) => {
        const { id: fid, ...data } = f
        const old = fid ? b.orders.find((o) => o.id === fid) : undefined
        if (old) {
          patchOrder(ov, old.id, data)
          return { id: old.id, no: old.no }
        }
        const id = newId('o')
        const no = b.nextOrderNo
        ov.orders.push({ ...data, id, no, state: 'draft' })
        doneItem(ov, b, `Skapade kundorder OR-${no} till ${b.custName(f.cust)}`)
        return { id, no }
      })
    },
    setOrderState(id: string, state: Order['state']) {
      change((ov, b) => {
        const o = b.orders.find((x) => x.id === id)
        if (!o) return
        // Återöppna takes the order back to Utkast and clears when its confirmation was sent.
        patchOrder(ov, id, state === 'draft' ? { state, confSent: undefined } : { state })
        doneItem(ov, b, `Kundorder OR-${o.no}: ${state === 'confirmed' ? 'bekräftad' : state === 'cancelled' ? 'makulerad' : 'återöppnad'}`)
      })
    },
    removeOrder(id: string) {
      change((ov) => {
        ov.orderPatch[id] = { ...ov.orderPatch[id], gone: true }
      })
    },
    /** Registrera leverans: the total delivered per row (not a part delivery), and the day. */
    deliverOrder(id: string, delivered: number[], date: string) {
      change((ov, b) => {
        const o = b.orders.find((x) => x.id === id)
        if (!o) return
        const grew = o.lines.some((l, i) => (delivered[i] ?? 0) > (l.delivered ?? 0))
        patchOrder(ov, id, { lines: o.lines.map((l, i) => (l.textRow ? l : { ...l, delivered: delivered[i] ?? 0 })), ...(grew ? { lastDelivery: date } : {}) })
        doneItem(ov, b, `Registrerade leverans på kundorder OR-${o.no}`)
      })
    },
    /** Skapa faktura från ordern: an unnumbered draft with the quantities picked; text rows ride in its note. */
    invoiceOrder(id: string, qty: number[], date?: string, due?: string) {
      return change((ov, b) => {
        const o = b.orders.find((x) => x.id === id)
        if (!o) return undefined
        const d = date || TODAY
        const terms = b.customers.find((c) => c.id === o.cust)?.terms ?? defaultTerms(b)
        const lines: InvLine[] = o.lines.flatMap((l, i) =>
          l.textRow || !(qty[i] > 0) ? [] : [{ text: l.text, qty: qty[i], unit: l.unit, price: Math.round(l.price * (1 - (l.disc ?? 0) / 100)), vat: l.vat }],
        )
        const net = lines.reduce((s2, l) => s2 + Math.round(l.qty * l.price), 0)
        const vat = lines.reduce((s2, l) => s2 + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
        const texts = o.lines.filter((l) => l.textRow && l.text.trim()).map((l) => l.text.trim())
        const iid = newId('inv')
        ov.invoices.push({
          id: iid, no: null, state: 'draft', by: b.user.name, cust: o.cust, date: d, due: due || addDays(d, terms), lines, net, vat, total: net + vat,
          note: [`Kundorder OR-${o.no}`, ...texts].join('\n'), order: { id: o.id, qty: o.lines.map((l, i) => (l.textRow ? 0 : qty[i] ?? 0)) },
        })
        doneItem(ov, b, `Skapade fakturautkast från kundorder OR-${o.no}`)
        return iid
      })
    },
    sendOrderConfirmation(id: string) {
      change((ov, b) => {
        const o = b.orders.find((x) => x.id === id)
        if (!o) return
        patchOrder(ov, id, { confSent: TODAY })
        doneItem(ov, b, `Skickade orderbekräftelse OR-${o.no} till ${b.custName(o.cust)}`)
      })
    },
    /** Skapa order from an offert: a draft order with the offert's work as its row, opened next. */
    orderFromQuote(qid: string) {
      return change((ov, b) => {
        const q = b.quotes.find((x) => x.id === qid)
        if (!q) return undefined
        const id = newId('o')
        const no = b.nextOrderNo
        const c = b.customers.find((x) => x.id === q.cust)
        ov.orders.push({ id, no, cust: q.cust, date: TODAY, currency: 'SEK', yourRef: q.yourRef ?? (c?.ref || undefined), ourRef: q.ourRef ?? b.user.name, lines: quoteLines(q).map((l) => ({ ...l })), state: 'draft', quote: q.id })
        // As the app's: the offert is marked accepted.
        if (q.state !== 'accepted') patchQuote(ov, q.id, { state: 'accepted' })
        doneItem(ov, b, `Skapade kundorder OR-${no} från offert ${quoteNo(q.no)}`)
        return { id, no }
      })
    },

    // ---- återkommande fakturor
    saveSchedule(f: ScheduleForm) {
      return change((ov, b) => {
        const { id: fid, ...data } = f
        if (fid && b.schedules.some((x) => x.id === fid)) {
          patchSchedule(ov, fid, data)
          return fid
        }
        const id = newId('rs')
        ov.schedules.push({ ...data, id, count: 0, created: `${TODAY}T${new Date().toTimeString().slice(0, 8)}` })
        doneItem(ov, b, `Skapade återkommande schema ${f.name}`)
        return id
      })
    },
    /** Pausa, or Aktivera: a run day already passed moves to the first one after today. */
    pauseSchedule(id: string, paused: boolean) {
      change((ov, b) => {
        const x = b.schedules.find((y) => y.id === id)
        if (!x) return
        let next = x.next
        if (!paused) while (next <= TODAY) next = nextRun(next, x.every, x.day)
        patchSchedule(ov, id, { paused, next })
      })
    },
    removeSchedule(id: string) {
      change((ov) => {
        ov.schedPatch[id] = { ...ov.schedPatch[id], gone: true }
      })
    },
    /**
     * Skapa faktura nu: the run the schedule makes on its day. Dated today, due after its terms, its
     * variables filled in; sent and booked when it sends automatically, else a draft. Nästa körning
     * moves on only when it was today or already passed; the run that reaches Slutdatum pauses it.
     */
    runSchedule(id: string) {
      const made = change((ov, b) => {
        const x = b.schedules.find((y) => y.id === id)
        if (!x) return undefined
        const fill = fillVars(TODAY, x)
        const lines: InvLine[] = x.lines.filter((l) => !l.textRow).map((l) => ({ text: fill(l.text), qty: l.qty, unit: l.unit, price: l.price, vat: 25 }))
        const net = lines.reduce((s2, l) => s2 + Math.round(l.qty * l.price), 0)
        const vat = lines.reduce((s2, l) => s2 + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
        const texts = x.lines.filter((l) => l.textRow && l.text.trim()).map((l) => fill(l.text.trim()))
        const note = [...(x.notes?.trim() ? [fill(x.notes.trim())] : []), ...texts].join('\n')
        const iid = newId('inv')
        ov.invoices.push({ id: iid, no: null, state: 'draft', by: b.user.name, cust: x.cust, date: TODAY, due: addDays(TODAY, x.terms), lines, net, vat, total: net + vat, note: note || undefined })
        const moved = x.next <= TODAY ? nextRun(x.next, x.every, x.day) : x.next
        const ended = !!x.end && moved > x.end
        patchSchedule(ov, id, {
          count: x.count + 1,
          next: moved,
          ...(x.periodStart ? { periodStart: addMonths(x.periodStart, x.every) } : {}),
          ...(ended ? { paused: true } : {}),
        })
        return { inv: iid, auto: x.auto }
      })
      if (made?.auto) acts.sendInvoice(made.inv)
      return made
    },

    // ---- purchases
    registerSinv(f: SInvoiceForm) {
      return change((ov, b) => {
        const vat = vatOf(f.gross, f.vat)
        const id = newId('si')
        ov.sinv.push({ id, sup: f.sup, ref: f.ref, date: f.date, due: f.due, acc: f.acc, net: f.gross - vat, vat, total: f.gross, text: f.text, ...(f.dims ? { dims: f.dims } : {}) })
        // Registrera först: the invoice is registered, and its verifikat waits for Bokför on it.
        const v = bookingMode(b) === 'defer' ? undefined : bookSinv(ov, { ...b, sinvoices: [...b.sinvoices, ...ov.sinv] }, id)
        doneItem(ov, b, `Registrerade faktura ${f.ref} från ${b.supName(f.sup)}`, v)
        return id
      })
    },
    /** Bokför on a supplier invoice registered without its verifikat (Registrera först). */
    bookSinvNow(id: string) {
      return change((ov, b) => {
        const si = b.sinvoices.find((x) => x.id === id)
        if (!si || si.v) return undefined
        const v = bookSinv(ov, b, id)
        if (v) doneItem(ov, b, `Bokförde faktura ${si.ref} från ${b.supName(si.sup)}`, v)
        return v
      })
    },
    attest(id: string) {
      change((ov, b) => {
        const si = b.sinvoices.find((x) => x.id === id)
        ov.sinvPatch[id] = { ...ov.sinvPatch[id], attest: false }
        if (si) doneItem(ov, b, `Attesterade faktura ${si.ref} från ${b.supName(si.sup)}`)
      })
    },
    /** Skapa betalfil: the file is kept, so a later one can say which invoices are in a file already. */
    createPayFile(lines: PayFile['lines']) {
      return change((ov, b) => {
        const f: PayFile = { id: newId('pf'), at: nowAt(), lines, total: lines.reduce((x, l) => x + l.amount, 0) }
        ov.payFiles = [...ov.payFiles, f]
        doneItem(ov, b, lines.length === 1 ? 'Skapade en betalfil med en betalning' : `Skapade en betalfil med ${lines.length} betalningar`)
        return f.id
      })
    },
    /** Makulera: the file cannot be fetched again, and its invoices are no longer in a file. */
    cancelPayFile(id: string) {
      change((ov, b) => {
        ov.payFiles = ov.payFiles.map((f) => (f.id === id ? { ...f, cancelled: nowAt() } : f))
        doneItem(ov, b, 'Makulerade en betalfil')
      })
    },
    pay(id: string) {
      return change((ov, b) => {
        const si = b.sinvoices.find((x) => x.id === id)
        if (!si || si.paid) return undefined
        // One registered and not booked yet (Registrera först) books its registration first.
        if (!si.v && !si.proposed && !bookSinv(ov, b, id)) return undefined
        if (!si.v && si.proposed) return undefined
        const bankId = newId('b')
        const v = book(b, ov, { date: TODAY, text: `Betalning leverantörsfaktura, ${b.supName(si.sup)}`, lines: [{ a: '2440', d: si.total, c: 0 }, { a: '1930', d: 0, c: si.total }], kind: 'outpay', ref: si.id })
        ov.bank.push({ id: bankId, date: TODAY, text: `BG ${b.supName(si.sup).replace(/ AB$/, '').slice(0, 24)}`, amount: -si.total, v })
        ov.sinvPatch[id] = { ...ov.sinvPatch[id], paid: TODAY, pv: v, attest: false }
        doneItem(ov, b, `Betalade faktura ${si.ref} till ${b.supName(si.sup)}`, v)
        return v
      })
    },
    addSupplier(x: Omit<Supplier, 'id'>) {
      return change((ov) => {
        const id = newId('s')
        ov.suppliers.push({ ...x, id })
        return id
      })
    },
    updateSupplier(id: string, p: Partial<Supplier>) {
      change((ov) => {
        ov.supPatch[id] = { ...ov.supPatch[id], ...p }
      })
    },
    /** Ta bort: never while a supplier invoice names it (the app's ON DELETE RESTRICT). */
    removeSupplier(id: string): 'invoices' | 'ok' {
      return change((ov, b) => {
        if (b.sinvoices.some((x) => x.sup === id)) return 'invoices'
        ov.supPatch[id] = { ...ov.supPatch[id], gone: true }
        return 'ok'
      })
    },
    /** Redigera and Inaktivera (inactive = the day) on an employee's card. */
    updateEmployee(id: string, p: Partial<Employee>) {
      change((ov) => {
        ov.empPatch[id] = { ...ov.empPatch[id], ...p }
      })
    },
    updateArticle(id: string, p: Partial<Article>) {
      change((ov) => {
        ov.artPatch[id] = { ...ov.artPatch[id], ...p }
      })
    },
    /** Ta bort: only an article no invoice has used (the app's ARTICLE_IN_USE). */
    removeArticle(id: string): 'used' | 'ok' {
      return change((ov, b) => {
        const a = b.articles.find((x) => x.id === id)
        if (a && b.invoices.some((i) => i.lines.some((l) => l.text === a.name))) return 'used'
        ov.artPatch[id] = { ...ov.artPatch[id], gone: true }
        return 'ok'
      })
    },
    addBenefit(x: Omit<Benefit, 'id'>) {
      change((ov) => {
        ov.benefits.push({ ...x, id: newId('fm') })
      })
    },
    removeBenefit(id: string) {
      change((ov) => {
        ov.benefits = ov.benefits.filter((x) => x.id !== id)
      })
    },
    addPayLine(x: Omit<PayLine, 'id'>) {
      change((ov) => {
        ov.payLines.push({ ...x, id: newId('rr') })
      })
    },
    removePayLine(id: string) {
      change((ov) => {
        ov.payLines = ov.payLines.filter((x) => x.id !== id)
      })
    },
    /** Tid- och frånvarorapportering: invite (a link valid 7 days), withdraw or remove the login. */
    setLogin(emp: string, state: 'invited' | 'none') {
      change((ov) => {
        ov.logins[emp] = { state, at: TODAY }
      })
    },
    addExpense(x: { date: string; text: string; who: string; amount: number; acc: string; vat: number }) {
      return change((ov, b) => {
        const tax = vatOf(x.amount, x.vat)
        const v = book(b, ov, { date: x.date, text: `Utlägg ${x.who}: ${x.text.toLowerCase()}`, lines: [{ a: x.acc, d: x.amount - tax, c: 0 }, { a: '2641', d: tax, c: 0 }, { a: '2890', d: 0, c: x.amount }], kind: 'staff' })
        ov.expenses.push({ id: newId('x'), date: x.date, text: x.text, who: x.who, amount: x.amount, acc: x.acc, state: 'open', v })
        doneItem(ov, b, `Registrerade utlägg för ${x.who}: ${x.text.toLowerCase()}`, v)
        return v
      })
    },
    payExpense(id: string) {
      return payExpenses([id], TODAY)
    },
    payExpenses: (ids: string[], date: string) => payExpenses(ids, date),
    /**
     * Betala via banken (the app's #5077): a draft bank payment of one person's picked utlägg. It waits
     * under Betalningar › Att godkänna and holds its claims, so they cannot be paid out another way.
     */
    payExpensesViaBank(ids: string[], date: string, msg: string) {
      return change((ov, b) => {
        const xs = b.expenses.filter((e) => ids.includes(e.id) && e.state === 'open' && !e.bank)
        if (xs.length === 0 || new Set(xs.map((x) => x.who)).size > 1) return undefined
        const pay: XPay = { id: newId('xp'), claims: xs.map((x) => x.id), who: xs[0].who, amount: xs.reduce((t, x) => t + x.amount, 0), date, msg, state: 'draft', at: nowAt() }
        ov.xpay.push(pay)
        doneItem(ov, b, `Skapade en betalning via banken av ${xs.length === 1 ? 'ett utlägg' : `${xs.length} utlägg`} till ${pay.who}`)
        return pay
      })
    },
    /** Godkänn on Betalningar: approved, waiting for a BankID signature under Att signera. */
    approveExpensePayment(id: string) {
      return change((ov, b) => {
        const pay = ov.xpay.find((p) => p.id === id)
        if (!pay || pay.state !== 'draft') return undefined
        pay.state = 'approved'
        doneItem(ov, b, `Godkände betalningen av utlägg till ${pay.who}`)
        return pay
      })
    },
    /** Godkänn on Betalningar, for any drafts: supplier invoice payments and utlägg alike. */
    approvePayments(ids: string[]) {
      change((ov, b) => {
        for (const id of ids) {
          const x = ov.xpay.find((p) => p.id === id)
          if (x && x.state === 'draft') x.state = 'approved'
          const o = b.payOrders.find((p) => p.id === id)
          if (o && o.status === 'draft') ov.poPatch[id] = { ...ov.poPatch[id], status: 'approved', by: b.user.name, at: nowAt() }
        }
        doneItem(ov, b, ids.length === 1 ? 'Godkände en betalning' : `Godkände ${ids.length} betalningar`)
      })
    },
    /** Signera with BankID (the demo signs at once): each payment is planned for its day. */
    signPayments(ids: string[]) {
      change((ov, b) => {
        for (const id of ids) {
          const x = ov.xpay.find((p) => p.id === id)
          if (x && x.state === 'approved') ov.xpay = ov.xpay.map((p) => (p.id === id ? { ...p, state: 'signed', link: undefined } : p))
          const o = b.payOrders.find((p) => p.id === id)
          if (o && o.status === 'approved') ov.poPatch[id] = { ...ov.poPatch[id], status: 'accepted', signedBy: b.user.name, signedAt: nowAt(), link: undefined }
        }
        doneItem(ov, b, ids.length === 1 ? 'Signerade en betalning med BankID' : `Signerade ${ids.length} betalningar med BankID`)
      })
    },
    /** Ångra godkännande: back to Att godkänna (a signing link for it ends). */
    unapprovePayment(id: string) {
      change((ov, b) => {
        ov.xpay = ov.xpay.map((p) => (p.id === id && p.state === 'approved' ? { ...p, state: 'draft', link: undefined } : p))
        const o = b.payOrders.find((p) => p.id === id)
        if (o && o.status === 'approved') ov.poPatch[id] = { ...ov.poPatch[id], status: 'draft', link: undefined }
      })
    },
    /** Avbryt: a supplier invoice's payment is Avbruten (the invoice can be paid again); an utlägg
     *  payment is taken back, so its utlägg can be paid again. */
    cancelPayment(id: string) {
      change((ov, b) => {
        const x = ov.xpay.find((p) => p.id === id)
        if (x) {
          ov.xpay = ov.xpay.filter((p) => p.id !== id)
          doneItem(ov, b, `Avbröt betalningen av utlägg till ${x.who}`)
        }
        const o = b.payOrders.find((p) => p.id === id)
        if (o) {
          ov.poPatch[id] = { ...ov.poPatch[id], status: 'cancelled', link: undefined }
          doneItem(ov, b, `Avbröt betalningen till ${o.payee ? o.payee.name : b.supName(b.sinvoices.find((s) => s.id === o.sinv)?.sup ?? '')}`)
        }
      })
    },
    /** Betala via banken from Leverantörsfakturor: payments of supplier invoices, signed (planned for
     *  their day) or approved for someone else to sign. Returns the new payments' ids. */
    createPayOrders(list: { sinv: string; date: string; amount: number }[], status: 'approved' | 'accepted') {
      return change((ov, b) => {
        const ids: string[] = []
        for (const x of list) {
          const id = newId('po')
          const who = b.user.name
          ov.payOrders.push({ id, sinv: x.sinv, date: x.date, amount: x.amount, status, by: who, at: nowAt(), ...(status === 'accepted' ? { signedBy: who, signedAt: nowAt() } : {}) })
          ids.push(id)
        }
        const n = list.length
        doneItem(ov, b, status === 'accepted' ? (n === 1 ? 'Signerade en betalning via banken' : `Signerade ${n} betalningar via banken`) : n === 1 ? 'Förberedde en betalning via banken att signera' : `Förberedde ${n} betalningar via banken att signera`)
        return ids
      })
    },
    /** Ny betalning (a draft under Att godkänna) or a payment to Skatteverket (approved, then signed at once). */
    createPayment(x: { payee: NonNullable<PayOrder['payee']>; date: string; amount: number }, status: 'draft' | 'approved') {
      return change((ov, b) => {
        const id = newId('po')
        ov.payOrders.push({ id, payee: x.payee, date: x.date, amount: x.amount, status, by: b.user.name, at: nowAt() })
        doneItem(ov, b, x.payee.kind === 'skv' ? `Förberedde en inbetalning till Skatteverket på ${kr(x.amount)}` : `Skapade en betalning till ${x.payee.name} på ${kr(x.amount)}`)
        return id
      })
    },
    /** Be någon annan signera: the payments wait for the one the link went to. null ends the link. */
    linkPayments(ids: string[], link: PayOrder['link'] | null) {
      change((ov, b) => {
        for (const id of ids) {
          if (ov.xpay.some((p) => p.id === id)) ov.xpay = ov.xpay.map((p) => (p.id === id ? { ...p, link: link ?? undefined } : p))
          if (b.payOrders.some((p) => p.id === id)) ov.poPatch[id] = { ...ov.poPatch[id], link: link ?? undefined }
        }
      })
    },

    // ---- bookkeeping
    // Underlag as the app's verifikat form takes it (#5073): files uploaded in the dialog and documents
    // picked from the inbox. A pick leaves the active inbox with the verifikat, so the agent's proposal
    // for it counts as handled by this verifikat.
    /** Koppla underlag from Verifikat's bulk bar: the first verifikat gets the document, the rest an exact copy. */
    linkUnderlag(ids: string[], p: InboxPick) {
      return change((ov, b) => {
        const vs = b.vouchers.filter((v) => ids.includes(v.id) && !v.att)
        for (const v of vs) ov.vPatch[v.id] = { ...ov.vPatch[v.id], att: p.name, noDoc: undefined }
        if (p.prop) ov.props[p.prop] = { s: 'ok', at: nowAt(), v: vs[0]?.id }
        if (p.upload) ov.uploads = ov.uploads.map((x) => (x.id === p.upload ? { ...x, state: 'booked', v: vs[0]?.id } : x))
        if (vs.length) doneItem(ov, b, vs.length === 1 ? `Kopplade underlag till V${vs[0].no}` : `Kopplade underlag till ${vs.length} verifikat`, vs[0].id)
        return vs.length
      })
    },
    /** Underlag added to one booked verifikat afterwards (its row in Verifikat): the first is its
     *  underlag, more come after it; an inbox document leaves the inbox for it. */
    attachUnderlag(vid: string, p: InboxPick) {
      return change((ov, b) => {
        const v = b.voucher(vid)
        if (!v) return false
        ov.vPatch[v.id] = v.att ? { ...ov.vPatch[v.id], more: [...(v.more ?? []), p.name] } : { ...ov.vPatch[v.id], att: p.name, noDoc: undefined }
        if (p.prop) ov.props[p.prop] = { s: 'ok', at: nowAt(), v: v.id }
        if (p.upload) ov.uploads = ov.uploads.map((x) => (x.id === p.upload ? { ...x, state: 'booked', v: v.id } : x))
        doneItem(ov, b, `Kopplade underlag till V${v.no}`, v.id)
        return true
      })
    },
    /** Markera som inget underlag krävs (the reason kept), or undo it with null. */
    markNoDoc(ids: string[], reason: string | null) {
      return change((ov, b) => {
        const vs = b.vouchers.filter((v) => ids.includes(v.id) && !v.att)
        for (const v of vs) ov.vPatch[v.id] = { ...ov.vPatch[v.id], noDoc: reason ?? undefined }
        if (vs.length) doneItem(ov, b, reason === null ? `Ångrade inget underlag krävs på V${vs[0].no}` : vs.length === 1 ? `Markerade V${vs[0].no}: inget underlag krävs` : `Markerade ${vs.length} verifikat: inget underlag krävs`)
        return vs.length
      })
    },
    manualVoucher(d: { date: string; text: string; lines: Line[]; files?: string[]; picks?: InboxPick[]; kind?: VKind; ref?: string }) {
      return change((ov, b) => {
        const [att, ...more] = [...(d.files ?? []), ...(d.picks ?? []).map((p) => p.name)]
        const v = book(b, ov, { date: d.date, text: d.text, lines: d.lines, att, more, kind: d.kind ?? 'manual', ref: d.ref })
        for (const p of d.picks ?? []) {
          if (p.prop) ov.props[p.prop] = { s: 'ok', at: nowAt(), v }
          if (p.upload) ov.uploads = ov.uploads.map((x) => (x.id === p.upload ? { ...x, state: 'booked', v } : x))
        }
        doneItem(ov, b, `Bokförde verifikat: ${d.text}`, v)
        return v
      })
    },
    /** Spara som utkast: the verifikat is kept without a number, to be booked later. */
    saveVDraft(d: { date: string; text: string; lines: Line[]; files?: string[] }) {
      return change((ov, b) => {
        const id = newId('ut')
        const [att, ...more] = d.files ?? []
        ov.drafts.push({ id, date: d.date, text: d.text, lines: d.lines.filter((l) => l.d !== 0 || l.c !== 0), at: nowAt(), by: b.user.name, att, more: more.length ? more : undefined })
        return id
      })
    },
    /** Redigera utkast › Spara ändringar. */
    updateVDraft(id: string, d: { date: string; text: string; lines: Line[] }) {
      change((ov) => {
        ov.drafts = ov.drafts.map((x) => (x.id === id ? { ...x, date: d.date, text: d.text, lines: d.lines.filter((l) => l.d !== 0 || l.c !== 0) } : x))
      })
    },
    /** Bokför a draft: it gets the next number; a skattekonto row it was opened from is booked by it. */
    bookVDraft(id: string) {
      return change((ov, b) => {
        const x = ov.drafts.find((d) => d.id === id)
        if (!x) return undefined
        const v = book(b, ov, { date: x.date, text: x.text, lines: x.lines, kind: 'manual', att: x.att, more: x.more })
        ov.drafts = ov.drafts.filter((d) => d.id !== id)
        if (x.skv) ov.skvLinked[x.skv] = v
        doneItem(ov, b, `Bokförde verifikat: ${x.text}`, v)
        return v
      })
    },
    /** Radera utkast: gone for good, the series untouched; a skattekonto row it was opened from is unbooked again. */
    deleteVDraft(id: string) {
      change((ov) => {
        const x = ov.drafts.find((d) => d.id === id)
        ov.drafts = ov.drafts.filter((d) => d.id !== id)
        if (x?.skv && ov.skvLinked[x.skv] === id) delete ov.skvLinked[x.skv]
      })
    },
    /** Öppna som utkast on a skattekonto row: a draft of 1630 against the row's rule account, linked to the row. */
    skvDraft(rowId: string) {
      return change((ov, b) => {
        const r = [...skvRowsOf(b).upcoming, ...skvRowsOf(b).booked].find((x) => x.id === rowId && !x.v)
        const acc = r ? skvCounter(r.text, r.amount) : undefined
        if (!r || !acc) return undefined
        const amt = Math.abs(r.amount)
        const into = r.amount > 0
        const id = newId('ut')
        ov.drafts.push({
          id,
          date: r.date,
          text: `Skattekonto: ${r.text.charAt(0).toLowerCase()}${r.text.slice(1)}`,
          lines: into ? [{ a: '1630', d: amt, c: 0 }, { a: acc, d: 0, c: amt }] : [{ a: acc, d: amt, c: 0 }, { a: '1630', d: 0, c: amt }],
          at: nowAt(),
          by: b.user.name,
          skv: rowId,
        })
        ov.skvLinked[rowId] = id
        return id
      })
    },
    /** Ta bort ur Inkorgen: the documents leave Inkommande (and their proposals Att godkänna); the
     *  files stay in the archive. */
    removeFromInbox(ids: string[]) {
      change((ov, b) => {
        for (const id of ids) ov.inboxGone[id] = { at: nowAt(), by: b.user.name }
      })
    },
    /** Lägg tillbaka (or Ångra): the documents are back in Inkommande as they were, with their reading. */
    restoreToInbox(ids: string[]) {
      change((ov) => {
        for (const id of ids) delete ov.inboxGone[id]
      })
    },
    /** Ignorera on the skattekonto: the rows leave their band without a verifikat, until Återställ. */
    ignoreSkv(ids: string[]) {
      change((ov) => {
        for (const id of ids) ov.skvIgnored[id] = nowAt()
      })
    },
    unignoreSkv(ids: string[]) {
      change((ov) => {
        for (const id of ids) delete ov.skvIgnored[id]
      })
    },
    /** Matcha, or a verifikat made for the row: the row is booked by it from now on. */
    linkSkv(id: string, vid: string) {
      change((ov) => {
        ov.skvLinked[id] = vid
        delete ov.skvIgnored[id]
      })
    },
    /** Återför (storno), as the app's reverseEntry: a storno of every line on the verifikat's own day,
     *  "Makulering: {text}", and the original is Omförd. Offered in an open period only. */
    reverse(vid: string) {
      return change((ov, b) => {
        const v = b.voucher(vid)
        if (!v || !pathsOf(b, v).storno.includes('reverse')) return undefined
        const nv = book(b, ov, { date: v.date, text: `Makulering: ${v.text}`, lines: flipped(b, v), kind: v.kind, ref: v.ref, src: 'storno', rev: v.id })
        ov.vPatch[v.id] = { ...ov.vPatch[v.id], revBy: nv }
        const took = relink(ov, b, v.id)
        ov.vouchers = ov.vouchers.map((x) => (x.id === nv ? { ...x, took } : x))
        doneItem(ov, b, `Återförde V${v.no} (storno)`, nv)
        return nv
      })
    },
    /** Stryk rader i verifikatet: the struck lines leave the verifikat (kept in its rättelse log with their
     *  places) and the new ones are added after the rest; same number, text and date. */
    strikeLines(vid: string, struck: number[], added: Line[]) {
      return change((ov, b) => {
        const v = b.voucher(vid)
        if (!v || !pathsOf(b, v).inline.includes('strike')) return false
        const keys = v.keys ?? v.lines.map((_, i) => i)
        const tagged = v.lines.map((l, i) => ({ ...l, dims: b.lineDims(v.id, i) }))
        const keep = v.lines.map((_, i) => i).filter((i) => !struck.includes(i))
        const top = Math.max(-1, ...keys)
        const lines = [...keep.map((i) => tagged[i]), ...added]
        const debit = lines.reduce((x, l) => x + l.d, 0)
        if (lines.length < 2 || debit <= 0 || Math.abs(debit - lines.reduce((x, l) => x + l.c, 0)) > 0.005) return false
        // A line's tags changed afterwards follow it to its new place.
        const tags: Record<string, DimTags> = {}
        for (const [k, t] of Object.entries(ov.lineTags)) if (!k.startsWith(`${v.id}:`)) tags[k] = t
        keep.forEach((i, j) => {
          const t = ov.lineTags[`${v.id}:${i}`]
          if (t) tags[`${v.id}:${j}`] = t
        })
        ov.lineTags = tags
        ov.vPatch[v.id] = { ...ov.vPatch[v.id], lines, keys: [...keep.map((i) => keys[i]), ...added.map((_, j) => top + 1 + j)] }
        ov.rattelser.push({ id: newId('rt'), vid: v.id, at: nowAt(), by: b.user.email || b.user.name, kind: 'lines', struck: struck.map((i) => ({ line: tagged[i], key: keys[i] })), added })
        doneItem(ov, b, `Rättade V${v.no}: strök rader`, v.id)
        return true
      })
    },
    /** Ändra text eller datum: the verifikat changes in place, the old values go to its rättelse log. */
    correctMeta(vid: string, text: string, date: string) {
      return change((ov, b) => {
        const v = b.voucher(vid)
        if (!v || !pathsOf(b, v).inline.includes('meta')) return false
        const to = { text: text.trim() || v.text, date: v.kind === 'vat' ? v.date : date || v.date }
        if (to.text === v.text && to.date === v.date) return false
        ov.vPatch[v.id] = { ...ov.vPatch[v.id], text: to.text, date: to.date }
        ov.rattelser.push({ id: newId('rt'), vid: v.id, at: nowAt(), by: b.user.email || b.user.name, kind: 'metadata', from: { text: v.text, date: v.date }, to })
        doneItem(ov, b, `Rättade V${v.no}: text eller datum`, v.id)
        return true
      })
    },
    /** Rätta rader (ändringsverifikat), as the app's correctEntry: a storno that zeroes the original and a
     *  rättelse with the right lines. In an open period the storno takes the original's day, the rättelse
     *  the day asked for (the original's by default), the original is Omförd and its underlag follow the
     *  rättelse. Past a lock or a closed year both are booked in the first open period with a reference to
     *  the original, which stays as it was. */
    correctLines(vid: string, d: { text?: string; date?: string; lines: Line[] }) {
      return change((ov, b) => {
        const v = b.voucher(vid)
        if (!v || !pathsOf(b, v).storno.includes('lines')) return undefined
        const open = periodOf(b, v.date) === 'open'
        const ref = `verifikat V${v.no} (${v.date})`
        const day = open ? v.date : firstOpenDay(b)
        if (!day) return undefined
        const own = d.text?.trim()
        const sv = book(b, ov, { date: day, text: open ? `Storno: ${v.text}` : `Storno av ${ref}: ${v.text}`, lines: flipped(b, v), kind: v.kind, ref: v.ref, src: 'storno', rev: v.id })
        const cv = book(b, ov, {
          date: d.date || day,
          text: open ? own || `Rättelse: ${v.text}` : own ? `${own} (rättelse av ${ref})` : `Rättelse av ${ref}: ${v.text}`,
          lines: d.lines,
          kind: v.kind,
          ref: v.ref,
          src: 'correction',
          corr: v.id,
          ...(open && v.att ? { att: v.att, more: v.more } : {}),
        })
        if (open) {
          ov.vPatch[v.id] = { ...ov.vPatch[v.id], revBy: sv, ...(v.att ? { att: undefined, more: undefined } : {}) }
          relink(ov, b, v.id, cv)
        }
        doneItem(ov, b, `Rättade V${v.no} med ändringsverifikat`, cv)
        return { storno: sv, corrected: cv }
      })
    },
    /** Rätta datum, as the app's recordateEntry: a storno on the original's day and the same lines again on
     *  the new day; the original is Omförd and its underlag follow the new verifikat. */
    recordate(vid: string, date: string) {
      return change((ov, b) => {
        const v = b.voucher(vid)
        if (!v || !pathsOf(b, v).storno.includes('date') || periodOf(b, date) !== 'open' || date === v.date) return undefined
        const sv = book(b, ov, { date: v.date, text: `Storno: ${v.text}`, lines: flipped(b, v), kind: v.kind, ref: v.ref, src: 'storno', rev: v.id })
        const cv = book(b, ov, {
          date,
          text: `Rättelse: ${v.text}`,
          lines: v.lines.map((l, i) => ({ ...l, dims: b.lineDims(v.id, i) })),
          kind: v.kind,
          ref: v.ref,
          src: 'correction',
          corr: v.id,
          ...(v.att ? { att: v.att, more: v.more } : {}),
        })
        ov.vPatch[v.id] = { ...ov.vPatch[v.id], revBy: sv, ...(v.att ? { att: undefined, more: undefined } : {}) }
        relink(ov, b, v.id, cv)
        doneItem(ov, b, `Flyttade V${v.no} till ${date}`, cv)
        return { storno: sv, corrected: cv }
      })
    },
    /** Radera verifikat (the last in its series): gone, the number free again; a storno deleted gives its
     *  original back its Bokförd. */
    deleteVoucher(vid: string) {
      return change((ov, b) => {
        const v = b.voucher(vid)
        if (!v || !canDeleteVoucher(b, v)) return false
        ov.vouchers = ov.vouchers.filter((x) => x.id !== vid)
        // What hung on it is no longer booked; a storno gives its original back what it took.
        relink(ov, b, vid)
        const orig = reversesOf(v)
        if (orig && ov.vPatch[orig]?.revBy === vid) {
          const { revBy: _gone, ...rest } = ov.vPatch[orig]
          ov.vPatch[orig] = rest
          if (v.took) giveBack(ov, orig, v.took)
        }
        ov.rattelser = ov.rattelser.filter((r) => r.vid !== vid)
        doneItem(ov, b, `Raderade V${v.no}`)
        return true
      })
    },
    addAsset(x: Omit<Asset, 'id'>) {
      change((ov, b) => {
        ov.assets.push({ ...x, id: newId('as') })
        doneItem(ov, b, `Lade till tillgången ${x.name}`)
      })
    },
    /** Ändra anläggningstillgång: what can change (the basis is locked once a depreciation is booked). */
    updateAsset(id: string, p: Partial<Asset>) {
      change((ov) => {
        ov.assetPatch[id] = { ...ov.assetPatch[id], ...p }
      })
    },
    /** Ta bort: only a row that never reached the books (no depreciation booked, not disposed). */
    removeAsset(id: string) {
      change((ov) => {
        ov.assetPatch[id] = { ...ov.assetPatch[id], gone: true }
      })
    },
    /**
     * Avyttra: the sale (or scrapping) booked in one verifikat, as the app's: the price into the bank,
     * its output VAT, the accumulated depreciation and the cost out of the register, and the gain or
     * loss against the book value.
     */
    disposeAsset(id: string, d: { date: string; kind: 'sale' | 'scrap'; gross: number; vat: number; accumulated: number }) {
      return change((ov, b) => {
        const a = b.assets.find((x) => x.id === id)
        if (!a) return ''
        const gross = d.kind === 'sale' ? d.gross : 0
        const tax = gross ? vatOf(gross, d.vat) : 0
        const net = gross - tax
        const result = net - (a.cost - d.accumulated)
        const v = book(b, ov, {
          date: d.date,
          text: `${d.kind === 'sale' ? 'Försäljning' : 'Utrangering'} av ${a.name}`,
          kind: 'manual',
          ref: a.id,
          lines: [
            { a: '1930', d: gross, c: 0 },
            { a: '2611', d: 0, c: tax },
            { a: '1229', d: d.accumulated, c: 0 },
            { a: a.acc, d: 0, c: a.cost },
            result > 0 ? { a: '3973', d: 0, c: result } : { a: '7973', d: -result, c: 0 },
          ],
        })
        if (gross) ov.bank.push({ id: newId('b'), date: d.date, text: `Försäljning ${a.name}`, amount: gross, v })
        ov.assetPatch[id] = { ...ov.assetPatch[id], disposed: d.date, dv: v }
        doneItem(ov, b, `Avyttrade ${a.name}`, v)
        return v
      })
    },
    // ---- budget
    /** Ny budget: a named budget for the year; the year's first is its standard. Returns its id. */
    createBudget(year: number, name: string): string {
      return change((ov, b) => {
        const id = newId('bud')
        ov.budgets.push({ id, name, year, def: !b.budgets.some((x) => x.year === year), lines: { u: {} } })
        doneItem(ov, b, `Skapade budgeten ${name}`)
        return id
      })
    },
    /** Spara: the changed cells of one view; an empty cell or 0 takes the amount away. */
    saveBudgetCells(id: string, view: string, cells: { acc: string; i: number; amount: number }[]) {
      change((ov, b) => {
        const x = b.budgets.find((y) => y.id === id)
        if (!x) return
        const lines = structuredClone(x.lines)
        const v = (lines[view] ??= {})
        for (const c of cells) (v[c.acc] ??= Array(12).fill(0))[c.i] = Math.round(c.amount)
        for (const [acc, ms] of Object.entries(v)) if (ms.every((n) => n === 0) && !cells.some((c) => c.acc === acc && c.amount !== 0)) delete v[acc]
        ov.budgetPatch[id] = { ...ov.budgetPatch[id], lines }
      })
    },
    /** Fördela årsbelopp: a year's amount over the months of one account in one view, evenly or as last
     *  year's months were; with no actuals last year it goes evenly. Returns whether it fell back. */
    spreadBudget(id: string, view: string, acc: string, amount: number, method: 'even' | 'last_year'): boolean {
      return change((ov, b) => {
        const x = b.budgets.find((y) => y.id === id)
        if (!x) return false
        const last = method === 'last_year' ? actualsOf(b, x.year - 1)[acc] : undefined
        const lastSum = last ? last.reduce((s2, n) => s2 + n, 0) : 0
        const fellBack = method === 'last_year' && (!last || lastSum === 0)
        let months: number[]
        if (!fellBack && last) {
          months = last.map((n) => Math.round((n / lastSum) * amount))
        } else {
          const per = Math.trunc(amount / 12)
          months = Array(12).fill(per)
        }
        months[11] += Math.round(amount) - months.reduce((s2, n) => s2 + n, 0)
        const lines = structuredClone(x.lines)
        ;(lines[view] ??= {})[acc] = months
        ov.budgetPatch[id] = { ...ov.budgetPatch[id], lines }
        return fellBack
      })
    },
    /** Kopiera förra årets utfall: last year's months, account by account, changed by a percent, in place
     *  of those accounts' amounts in one view. */
    copyBudgetActuals(id: string, view: string, percent: number) {
      change((ov, b) => {
        const x = b.budgets.find((y) => y.id === id)
        if (!x) return
        const lines = structuredClone(x.lines)
        const v = (lines[view] ??= {})
        for (const [acc, ms] of Object.entries(actualsOf(b, x.year - 1))) if (ms.some((n) => n !== 0)) v[acc] = ms.map((n) => Math.round(n * (1 + percent / 100)))
        ov.budgetPatch[id] = { ...ov.budgetPatch[id], lines }
      })
    },
    /** Importera budget: the file's amounts into one view, in place of what is there or beside it. */
    importBudget(id: string, view: string, cells: { acc: string; i: number; amount: number }[], replace: boolean) {
      change((ov, b) => {
        const x = b.budgets.find((y) => y.id === id)
        if (!x) return
        const lines = structuredClone(x.lines)
        const v: Record<string, number[]> = replace ? {} : { ...(lines[view] ?? {}) }
        for (const c of cells) {
          const row = (v[c.acc] = [...(v[c.acc] ?? Array(12).fill(0))])
          row[c.i] = Math.round(c.amount)
        }
        lines[view] = v
        ov.budgetPatch[id] = { ...ov.budgetPatch[id], lines }
      })
    },
    /** Gör till standard: the year's budget the reports suggest. */
    setBudgetDefault(id: string) {
      change((ov, b) => {
        const x = b.budgets.find((y) => y.id === id)
        if (!x) return
        for (const y of b.budgets) if (y.year === x.year) ov.budgetPatch[y.id] = { ...ov.budgetPatch[y.id], def: y.id === id }
      })
    },
    /** Ta bort budget: it and all its amounts go. */
    deleteBudget(id: string) {
      change((ov, b) => {
        const x = b.budgets.find((y) => y.id === id)
        if (!x) return
        ov.budgets = ov.budgets.filter((y) => y.id !== id)
        ov.budgetPatch[id] = null
        // The year keeps a standard: the first of the ones left takes it.
        const left = b.budgets.filter((y) => y.year === x.year && y.id !== id)
        if (x.def && left.length && !left.some((y) => y.def)) ov.budgetPatch[left[0].id] = { ...ov.budgetPatch[left[0].id], def: true }
        doneItem(ov, b, `Tog bort budgeten ${x.name}`)
      })
    },
    /** Ny periodisering, as the app's manual accrual: the amount over calendar months from the first not
     *  yet released; months that have begun are booked at once, the rest as their day comes. A deferral
     *  (a cost on 17xx, an income on 29xx) may take only what remains on the account (accrualRoom).
     *  Returns the refusal, or null. */
    addAccrual(x: { dir: 'expense' | 'revenue'; bal: string; acc: string; total: number; start: string; months: number; name: string }): string | null {
      return change((ov, b) => {
        const accrued = isAccruedAccrual(x.dir, x.bal)
        if (!accrued) {
          const room = accrualRoom(b, x.bal, x.dir)
          if (x.total > room)
            return `Det finns ${num(room)} kr kvar att periodisera på ${x.bal}. Ange det belopp som återstår och den första månad som inte redan är upplöst: en månad som redan bokförts, här eller i ett tidigare system, får inte bokföras igen.`
        }
        const first = x.start.slice(0, 7)
        const [y, m] = first.split('-').map(Number)
        const lastIdx = y * 12 + m - 1 + x.months - 1
        const last = `${Math.floor(lastIdx / 12)}-${String((lastIdx % 12) + 1).padStart(2, '0')}`
        const months = monthsBetween(first, last)
        const plan = spread(x.total, months, undefined, accrued)
        const id = newId('acc')
        const acc: Accrual = {
          id, name: x.name, from: first, to: last, total: x.total, acc: x.acc, months: plan.map((p) => p.date), perMonth: plan[0].amount, booked: 0,
          bal: x.bal, dir: x.dir, src: { kind: 'manual' }, plan, status: 'active',
        }
        // Months that have begun are booked at once, as the app's catch-up posting.
        for (const p of plan) {
          if (p.date > TODAY) continue
          const why = accrualRefusal(b, p.date)
          if (why) {
            p.err = why
            continue
          }
          p.v = book(b, ov, { date: p.date, text: `Periodisering ${p.month}${x.name ? `: ${x.name}` : ''}`, kind: 'accrual', ref: id, lines: accrualLines(acc, p.amount) })
          p.state = 'posted'
        }
        ov.accruals.push(acc)
        doneItem(ov, b, `Skapade periodiseringen ${x.name || `${x.bal} → ${x.acc}`}`)
        return null
      })
    },
    /** Bokför förfallna, as the app's post-due: every waiting month whose day has come gets its verifikat;
     *  a month in a locked or closed period keeps the reason (the app's last_error). */
    postDueAccruals(): { posted: number; failed: number } {
      return change((ov, b) => {
        let posted = 0
        let failed = 0
        for (const a of b.accruals) {
          if (a.status !== 'active') continue
          const plan = a.plan.map((m) => ({ ...m }))
          let touched = false
          for (const m of plan) {
            if (m.state !== 'pending' || m.date > TODAY) continue
            touched = true
            const why = accrualRefusal(b, m.date)
            if (why) {
              m.err = why
              failed += 1
              continue
            }
            m.v = book(b, ov, { date: m.date, text: `Periodisering ${m.month}${a.name ? `: ${a.name}` : ''}`, kind: 'accrual', ref: a.id, lines: accrualLines(a, m.amount) })
            m.state = 'posted'
            delete m.err
            posted += 1
          }
          if (touched) ov.accPatch[a.id] = { ...ov.accPatch[a.id], plan, ...(plan.every((m) => m.state !== 'pending') ? { status: 'completed' as const } : {}) }
        }
        if (posted) doneItem(ov, b, posted === 1 ? 'Bokförde en periodiserad månad' : `Bokförde ${posted} periodiserade månader`)
        return { posted, failed }
      })
    },
    /** Lös upp nu, as the app's dissolve: what remains is booked in one verifikat dated today and the
     *  periodisering ends; the waiting months are taken by that verifikat. Returns the amount, or the refusal. */
    dissolveAccrual(id: string): { amount: number } | { error: string } {
      return change((ov, b) => {
        const a = b.accruals.find((x) => x.id === id)
        if (!a || a.status !== 'active') return { error: 'Periodiseringen är inte aktiv.' }
        const pending = a.plan.filter((m) => m.state === 'pending')
        const amount = pending.reduce((x, m) => x + m.amount, 0)
        if (amount <= 0) return { error: 'Inget återstår att lösa upp.' }
        const why = accrualRefusal(b, TODAY)
        if (why) return { error: why }
        const v = book(b, ov, { date: TODAY, text: a.name ? `Periodisering, slutupplösning: ${a.name}` : 'Periodisering, slutupplösning', kind: 'accrual', ref: a.id, lines: accrualLines(a, amount) })
        const plan = a.plan.map((m) => (m.state === 'pending' ? { ...m, state: 'posted' as const, v, err: undefined } : m))
        ov.accPatch[a.id] = { ...ov.accPatch[a.id], plan, status: 'completed' }
        doneItem(ov, b, `Löste upp periodiseringen ${a.name}`, v)
        return { amount }
      })
    },
    /** Ångra on a periodisering set up by hand, as the app's cancel: the waiting months are struck, the
     *  booked ones reversed by storno, and the amount stays on the balance account. */
    cancelAccrual(id: string): boolean {
      return change((ov, b) => {
        const a = b.accruals.find((x) => x.id === id)
        if (!a || a.src?.kind !== 'manual' || a.status === 'cancelled') return false
        const plan = a.plan.map((m) => {
          if (m.state === 'pending') return { ...m, state: 'cancelled' as const, err: undefined }
          if (m.state === 'posted' && m.v) {
            const v = b.voucher(m.v)
            if (v && !v.revBy) {
              const date = accrualRefusal(b, v.date) ? TODAY : v.date
              const nv = book(b, ov, { date, text: `Makulering: ${v.text}`, lines: flipped(b, v), kind: v.kind, ref: v.ref, src: 'storno', rev: v.id })
              ov.vPatch[v.id] = { ...ov.vPatch[v.id], revBy: nv }
            }
            return { ...m, state: 'cancelled' as const }
          }
          return m
        })
        ov.accPatch[a.id] = { ...ov.accPatch[a.id], plan, status: 'cancelled' }
        doneItem(ov, b, `Ångrade periodiseringen ${a.name}`)
        return true
      })
    },
    /** Ändra periodisering, as the app's re-plan: the booked months stay; what remains is spread evenly
     *  over the months to the new end, on the chosen day; a day that has passed is booked at once.
     *  Returns how many months were planned and how many booked now. */
    replanAccrual(id: string, end: string, day: number | undefined): { months: number; posted: number } | null {
      return change((ov, b) => {
        const a = b.accruals.find((x) => x.id === id)
        if (!a || a.status !== 'active') return null
        const next = replanOf(a, end, day)
        if (!next) return null
        let posted = 0
        const plan = [...a.plan.filter((m) => m.state !== 'pending'), ...next.map((m) => ({ ...m }))]
        for (const m of plan) {
          if (m.state !== 'pending' || m.date > TODAY || accrualRefusal(b, m.date)) continue
          m.v = book(b, ov, { date: m.date, text: `Periodisering ${m.month}${a.name ? `: ${a.name}` : ''}`, kind: 'accrual', ref: a.id, lines: accrualLines(a, m.amount) })
          m.state = 'posted'
          posted += 1
        }
        ov.accPatch[a.id] = { ...ov.accPatch[a.id], plan, day, to: end.slice(0, 7), ...(plan.every((m) => m.state !== 'pending') ? { status: 'completed' as const } : {}) }
        doneItem(ov, b, `Ändrade periodiseringen ${a.name}`)
        return { months: next.length, posted }
      })
    },
    yearEndVoucher(step: string, title: string, lines: Line[]) {
      return change((ov, b) => {
        const v = book(b, ov, { date: `${OPEN_YEAR}-12-31`, text: title, lines, kind: 'manual' })
        ov.ye[step] = nowAt()
        doneItem(ov, b, title, v)
        return v
      })
    },
    yearEnd(step: string, title: string) {
      change((ov, b) => {
        ov.ye[step] = nowAt()
        doneItem(ov, b, title)
      })
    },
    /** A register file's new rows (the CSV import's review left out the ones already there), added
     *  in one go and named once in the history. Returns how many were added. */
    importRegister(register: 'customers' | 'suppliers' | 'articles' | 'employees', file: string, recs: Record<string, string>[]) {
      return change((ov, b) => {
        const money = (s?: string) => Math.round(Number((s ?? '').replace(/[\s ]|kr/gi, '').replace(',', '.')) || 0)
        let made = 0
        for (const r of recs) {
          const name = (r.name ?? '').trim()
          if (!name) continue
          if (register === 'customers')
            ov.customers.push({ id: newId('c'), no: b.customers.length + made + 1, name, org: r.org ?? '', city: r.city ?? '', email: r.email ?? '', terms: Number(r.terms) || 30, ref: '' })
          else if (register === 'suppliers')
            ov.suppliers.push({ id: newId('s'), name, org: r.org ?? '', pay: r.pay ? `BG ${r.pay.replace(/^BG\s*/i, '')}` : 'Bankgiro saknas', email: r.email ?? '', acc: '5410', vat: 25, what: ACCOUNTS['5410'] ?? '' })
          else if (register === 'articles')
            ov.articles.push({ id: newId('a'), no: r.no ?? String(b.articles.length + made + 1), name, unit: r.unit ?? 'st', price: money(r.price), kind: /vara/i.test(r.kind ?? '') ? 'Vara' : 'Tjänst' })
          else {
            const salary = money(r.salary)
            const start = /^\d{4}-\d{2}-\d{2}$/.test(r.start ?? '') ? r.start : TODAY
            ov.employees.push({ id: newId('e'), name, role: r.role ?? '', start, salary: { 2026: salary, 2027: salary }, tax: 0.3, table: Number(r.table) || 33, email: r.email ?? '', born: 1990 })
          }
          made++
        }
        ov.imports.unshift({ kind: 'CSV', name: file, at: nowAt() })
        const what = { customers: ['kund', 'kunder'], suppliers: ['leverantör', 'leverantörer'], articles: ['artikel', 'artiklar'], employees: ['anställd', 'anställda'] }[register]
        doneItem(ov, b, `Importerade ${made} ${made === 1 ? what[0] : what[1]} från ${file}`)
        return made
      })
    },
    /** The employer's yes or no to absence a member of staff reported: a yes registers the days in the
     *  payroll calendar, a no keeps the report with the decision (the app's AbsenceRequestsPanel). */
    decideAbsence(id: string, ok: boolean) {
      change((ov, b) => {
        const r = b.base.absence.find((x) => x.id === id)
        ov.absence = { ...ov.absence, [id]: { s: ok ? 'ok' : 'no', at: nowAt() } }
        const who = b.employees.find((e) => e.id === r?.emp)?.name
        if (r && who) doneItem(ov, b, `${ok ? 'Godkände' : 'Avslog'} frånvaro för ${who}, ${r.from === r.to ? r.from : `${r.from} till ${r.to}`}`, undefined, b.user.name, ok ? 'ok' : 'no')
      })
    },
    /**
     * The employer's yes or no to a tillägg a member of staff reported, as the app's: a yes writes a row
     * of the pay-input register (Löneunderlag, source anstalld) that the month's run pays at the pay
     * type's à-pris; a no writes nothing and keeps the report with the decision.
     */
    /**
     * Utlägg från anställda att godkänna (#5091): Godkänn registers the utlägg as the employee reported
     * it, with what the approver set in the form (it books the cost against 2890, the receipt as its
     * underlag); Avslå keeps the report with the decision and the note the employee sees.
     */
    decideExpenseReport(id: string, ok: boolean, form?: { date: string; text: string; amount: number; acc: string; vat: number }, note?: string) {
      return change((ov, b) => {
        const r = b.base.expenseReports.find((x) => x.id === id)
        if (!r || ov.expenseReports[id]) return undefined
        const who = b.employees.find((e) => e.id === r.emp)?.name ?? 'Anställd'
        ov.expenseReports = { ...ov.expenseReports, [id]: { s: ok ? 'ok' : 'no', at: nowAt(), ...(note?.trim() ? { note: note.trim() } : {}) } }
        if (!ok || !form) {
          doneItem(ov, b, `Avslog utlägg från ${who}${r.text ? `: ${r.text.toLowerCase()}` : ''}`, undefined, b.user.name, 'no')
          return undefined
        }
        const tax = vatOf(form.amount, form.vat)
        const v = book(b, ov, { date: form.date, text: `Utlägg ${who}: ${form.text.toLowerCase()}`, lines: [{ a: form.acc, d: form.amount - tax, c: 0 }, { a: '2641', d: tax, c: 0 }, { a: '2890', d: 0, c: form.amount }], kind: 'staff', att: r.receipt })
        ov.expenses.push({ id: newId('x'), date: form.date, text: form.text, who, amount: form.amount, acc: form.acc, state: 'open', v })
        doneItem(ov, b, `Godkände utlägg från ${who}: ${form.text.toLowerCase()}`, v)
        return v
      })
    },
    decidePayReport(id: string, ok: boolean) {
      change((ov, b) => {
        const r = b.base.payReports.find((x) => x.id === id)
        if (!r || ov.payReports[id]) return
        ov.payReports = { ...ov.payReports, [id]: { s: ok ? 'ok' : 'no', at: nowAt() } }
        if (ok) {
          const row = { id: `pi-${r.id}`, emp: r.emp, date: r.date, code: r.code, text: r.text, qty: r.qty, price: r.price, source: 'anstalld' }
          ov.settings = { ...ov.settings, [PAY_INPUTS_KEY]: JSON.stringify([...payInputsOf(b).filter((x) => x.id !== row.id), row]) }
        }
        const who = b.employees.find((e) => e.id === r.emp)?.name
        if (who) doneItem(ov, b, `${ok ? 'Godkände' : 'Avslog'} tillägg för ${who}: ${r.text.toLowerCase()} ${String(r.qty).replace('.', ',')} ${r.unit}, ${r.date}`, undefined, b.user.name, ok ? 'ok' : 'no')
      })
    },
    importFile(kind: string, name: string) {
      change((ov, b) => {
        ov.imports.unshift({ kind, name, at: nowAt() })
        if (kind === 'SIE') ov.steps.sie = nowAt()
        doneItem(ov, b, `Importerade ${kind.toLowerCase() === 'sie' ? 'SIE-filen' : kind.toLowerCase()} ${name}`)
      })
    },

    // ---- tax
    fileVat(key: string, title: string) {
      change((ov, b) => {
        ov.vat[key] = nowAt()
        doneItem(ov, b, `Lämnade ${title.charAt(0).toLowerCase()}${title.slice(1)} till Skatteverket`)
      })
    },
    addDeadline(f: Pick<Deadline, 'title' | 'date' | 'time' | 'type' | 'prio' | 'cust' | 'notes'>) {
      change((ov, b) => {
        ov.dls.push({ ...f, id: newId('dl'), kind: 'other', href: '/deadlines' })
        doneItem(ov, b, `Lade till deadline: ${f.title}, ${f.date}`)
      })
    },
    /** Redigera deadline: the form's fields over the row, generated or own. */
    editDeadline(id: string, f: Pick<Deadline, 'title' | 'date' | 'time' | 'type' | 'prio' | 'cust' | 'notes'>) {
      change((ov, b) => {
        ov.dlEdit[id] = { ...ov.dlEdit[id], ...f }
        doneItem(ov, b, `Ändrade deadline: ${f.title}`)
      })
    },
    /** Ta bort: an own deadline goes; a generated one is dismissed and stays away, as the app's. */
    removeDeadline(id: string, title: string) {
      change((ov, b) => {
        ov.dls = ov.dls.filter((d) => d.id !== id)
        ov.dlEdit[id] = null
        doneItem(ov, b, `Tog bort deadline: ${title}`)
      })
    },

    // ---- Kontoplan › Redigera konto
    /** Inaktivera from Kontoplan's bulk bar: the accounts leave the pickers; their history stays. */
    inactivateAccounts(accs: string[]) {
      change((ov, b) => {
        for (const a of accs) ov.accEdit[a] = { ...ov.accEdit[a], active: false }
        if (accs.length) doneItem(ov, b, accs.length === 1 ? `Inaktiverade konto ${accs[0]}` : `Inaktiverade ${accs.length} konton`)
      })
    },
    editAccount(acc: string, p: AccEdit) {
      change((ov, b) => {
        ov.accEdit[acc] = { ...ov.accEdit[acc], ...p }
        doneItem(ov, b, `Ändrade konto ${acc}`)
      })
    },
    /** Lägg till regel: one rule per dimension and account, as the app's (unique per account and dimension). */
    addDimRule(r: Omit<DimRule, 'id' | 'on'>): string | undefined {
      return change((ov, b) => {
        if (ov.dimRules.some((x) => x.acc === r.acc && x.dim === r.dim)) return 'Kontot har redan en regel för dimensionen.'
        ov.dimRules.push({ ...r, id: newId('dr'), on: true })
        doneItem(ov, b, `Dimensionsregel skapad: konto ${r.acc}`)
        return undefined
      })
    },
    setDimRule(id: string, on: boolean) {
      change((ov) => {
        ov.dimRules = ov.dimRules.map((x) => (x.id === id ? { ...x, on } : x))
      })
    },
    removeDimRule(id: string) {
      change((ov, b) => {
        const r = ov.dimRules.find((x) => x.id === id)
        ov.dimRules = ov.dimRules.filter((x) => x.id !== id)
        if (r) doneItem(ov, b, `Dimensionsregel borttagen: konto ${r.acc}`)
      })
    },

    // ---- dimensioner, as the app's register (lib/dimensions/registry-service.ts) and re-tagging.
    // Each returns the app's refusal as a sentence, or nothing when it went through.
    addDim(f: { name: string; no?: number; resets: boolean; parent?: number }): number | string {
      return change((ov, b) => {
        const taken = new Set([1, 6, ...b.dims.map((d) => d.no), ...Object.keys(ov.dimPatch).map(Number)])
        if (f.no !== undefined && taken.has(f.no)) return `Dimension ${f.no} finns redan i registret.`
        if (f.parent !== undefined && !b.dims.some((d) => d.no === f.parent)) return `Överordnad dimension ${f.parent} finns inte i registret.`
        let no = f.no ?? 20
        while (f.no === undefined && taken.has(no)) no++
        ov.dims.push({ no, name: f.name, resets: f.resets, active: true, sort: 100, ...(f.parent ? { parent: f.parent } : {}) })
        doneItem(ov, b, `Dimension skapad: ${f.name}`)
        return no
      })
    },
    /** Redigera dimension: its name (never a system one's), Aktiv, and its place ('first' or after another), the list renumbered 1 to n. */
    editDim(no: number, f: { name?: string; active: boolean }, after: number | 'first'): string | undefined {
      return change((ov, b) => {
        const d = b.dims.find((x) => x.no === no)
        if (!d) return 'Dimensionen finns inte.'
        if (d.system && f.name !== undefined && f.name !== d.name) return 'Systemdimensioner kan inte döpas om.'
        const rest = b.dims.filter((x) => x.no !== no)
        const at = after === 'first' ? 0 : rest.findIndex((x) => x.no === after) + 1
        const order = [...rest.slice(0, at), d, ...rest.slice(at)]
        order.forEach((x, k) => {
          if (x.sort !== k + 1) ov.dimPatch[x.no] = { ...ov.dimPatch[x.no], sort: k + 1 }
        })
        ov.dimPatch[no] = { ...ov.dimPatch[no], active: f.active, ...(f.name !== undefined ? { name: f.name } : {}) }
        doneItem(ov, b, `Dimension ändrad: ${f.name ?? d.name}`)
        return undefined
      })
    },
    removeDim(no: number): string | undefined {
      return change((ov, b) => {
        const d = b.dims.find((x) => x.no === no)
        if (!d) return undefined
        if (d.system) return 'Systemdimensioner (kostnadsställe och projekt) kan inte tas bort: avaktivera dem istället.'
        const used = b.vouchers.some((v) => v.lines.some((_, i) => !!b.lineDims(v.id, i)[no]))
        if (used) return `Dimensionen ${no} (${d.name}) används på bokförda verifikat och kan inte tas bort: avaktivera den istället.`
        ov.dimPatch[no] = null
        doneItem(ov, b, `Dimension borttagen: ${d.name}`)
        return undefined
      })
    },
    addDimVal(f: Omit<DimVal, 'id'>): string | undefined {
      return change((ov, b) => {
        const dim = b.dims.find((d) => d.no === f.dim)
        if (!dim) return 'Dimensionen finns inte.'
        if (b.dimVals.some((v) => v.dim === f.dim && v.code.toLowerCase() === f.code.toLowerCase())) return 'Ett värde med samma kod finns redan i dimensionen.'
        if ((f.start || f.end) && dim.resets) return 'Datum kan bara sättas på ackumulerande dimensioner (t.ex. projekt).'
        ov.dimVals.push({ ...f, id: newId('dv') })
        doneItem(ov, b, `Dimensionsvärde skapat: ${f.code} ${f.name}`)
        return undefined
      })
    },
    editDimVal(id: string, f: Pick<DimVal, 'name' | 'active' | 'start' | 'end'>): string | undefined {
      return change((ov, b) => {
        const v = b.dimVals.find((x) => x.id === id)
        if (!v) return 'Värdet finns inte.'
        ov.dimValPatch[id] = { ...ov.dimValPatch[id], ...f }
        doneItem(ov, b, `Dimensionsvärde ändrat: ${v.code} ${f.name}`)
        return undefined
      })
    },
    removeDimVal(id: string): string | undefined {
      return change((ov, b) => {
        const v = b.dimVals.find((x) => x.id === id)
        if (!v) return undefined
        const used = b.vouchers.some((x) => x.lines.some((_, i) => b.lineDims(x.id, i)[v.dim] === v.code))
        if (used) return `Värdet "${v.code}" används på bokförda verifikat och kan inte tas bort: arkivera det istället.`
        ov.dimValPatch[id] = null
        doneItem(ov, b, `Dimensionsvärde borttaget: ${v.code} ${v.name}`)
        return undefined
      })
    },
    /** Ändra dimensioner on one posted line: refused in a closed year, logged with before, after and the reason. */
    retag(vid: string, i: number, tags: DimTags, reason: string): string | 'same' | undefined {
      return change((ov, b) => {
        const v = b.voucher(vid)
        if (!v) return 'Verifikatet finns inte.'
        if (v.y < OPEN_YEAR) return 'Perioden är stängd: använd rättelseverifikat (storno) för att ändra dimensioner.'
        const clean = (t: DimTags) => Object.fromEntries(Object.entries(t).filter(([, c]) => !!c)) as DimTags
        const before = clean(b.lineDims(vid, i))
        const after = clean(tags)
        for (const [no, code] of Object.entries(after))
          if (!b.dimVals.some((x) => x.dim === Number(no) && x.code === code && x.active)) return `Värdet "${code}" finns inte som aktivt värde för dimension ${no}: registrera eller återaktivera det först.`
        if (JSON.stringify(before) === JSON.stringify(after)) return 'same'
        ov.lineTags[`${vid}:${i}`] = after
        ov.retags.push({ vid, i, before, after, reason, at: nowAt(), by: b.user.name })
        return undefined
      })
    },
    /** Tagga historik: the picked values over each line's tags, or exactly them with Ersätt tagg; a closed year's lines fail. */
    bulkTag(lines: { vid: string; i: number }[], picked: DimTags, replace: boolean, reason: string) {
      return change((ov, b) => {
        const out = { changed: 0, same: 0, failed: [] as { vid: string; i: number; error: string }[] }
        const pick = Object.fromEntries(Object.entries(picked).filter(([, c]) => !!c)) as DimTags
        for (const r of lines) {
          const v = b.voucher(r.vid)
          if (!v) continue
          if (v.y < OPEN_YEAR) {
            out.failed.push({ ...r, error: 'Perioden är stängd: använd rättelseverifikat (storno) för att ändra dimensioner.' })
            continue
          }
          const before = ov.lineTags[`${r.vid}:${r.i}`] ?? b.lineDims(r.vid, r.i)
          const after = replace ? pick : { ...before, ...pick }
          if (JSON.stringify(before) === JSON.stringify(after)) {
            out.same++
            continue
          }
          ov.lineTags[`${r.vid}:${r.i}`] = after
          ov.retags.push({ vid: r.vid, i: r.i, before, after, reason, at: nowAt(), by: b.user.name })
          out.changed++
        }
        return out
      })
    },
    deadlineDone(id: string, title: string, undo = false) {
      change((ov, b) => {
        if (undo) {
          delete ov.dl[id]
          ov.dl[id] = ''
        }
        else {
          ov.dl[id] = TODAY
          doneItem(ov, b, `Klar: ${title}`)
        }
      })
    },

    // ---- payroll
    reviewRun(id: string) {
      change((ov, b) => {
        ov.runs[`review:${id}`] = nowAt()
        const r = b.runs.find((x) => x.id === id)
        if (r) doneItem(ov, b, `Skickade lönekörning ${r.month} till granskning`)
      })
    },
    /** The Kontroll mark on one payslip of a run before approval (the app's salary_payslip_checks, #5092):
     *  a person's tick that the row is looked at; it lives under check:<run>:<employee> in ov.runs. */
    /** Skicka lönebesked: before the pay, as the app's since #5132 (e-mail links, or Kivra/Billo first). */
    sendPayslips(runId: string, how: 'email' | 'kivra' | 'billo') {
      change((ov, b) => {
        ov.runs[`payslips:${runId}`] = nowAt()
        // The payslips keep the sections they went out with (the app's issued sections): what
        // Inställningar › Löner › Lönespecifikation till anställda says now.
        const cost = b.settings['sal-show-cost'] !== false
        ov.runs[`payslip-sections:${runId}`] = [cost && 'cost', cost && b.settings['sal-show-calc'] !== false && 'calc'].filter(Boolean).join('+')
        const r = b.runs.find((x) => x.id === runId)
        if (r) doneItem(ov, b, `Skickade lönebesked för ${r.month}${how === 'email' ? ' via e-post' : how === 'kivra' ? ' via Kivra' : ' via Billo'}`)
      })
    },
    checkPayslip(runId: string, emp: string, on: boolean) {
      change((ov) => {
        const key = `check:${runId}:${emp}`
        if (on) ov.runs[key] = nowAt()
        else delete ov.runs[key]
      })
    },
    approveRun(id: string) {
      change((ov, b) => {
        ov.runs[id] = nowAt()
        const r = b.runs.find((x) => x.id === id)
        if (r) doneItem(ov, b, `Godkände lönekörning ${r.month}`)
      })
    },
    /** Starta lönekörning, as the app's POST /api/salary/runs: the month's run as a calculated draft
     *  (newRunOf). A month that holds a run gets no second one; the caller opens that one instead (the
     *  app's 409 with existingId). */
    startRun(y: number, m: number): { id: string; existed: boolean } {
      return change((ov, b) => {
        const id = `run-${runKey(y, m)}`
        if (b.runs.some((r) => r.id === id)) return { id, existed: true }
        // Marks left by an earlier run of the month (a generated draft taken away) do not carry over.
        clearRunMarks(ov, id)
        const run = newRunOf(b, y, m)
        ov.newRuns.push(run)
        doneItem(ov, b, `Startade lönekörning ${run.month}`)
        return { id, existed: false }
      })
    },
    /** Radera utkast, as the app's run page: only a draft that has not gone to review. One started here
     *  leaves the list; a generated one is marked gone. */
    deleteRun(id: string) {
      change((ov, b) => {
        const r = b.runs.find((x) => x.id === id)
        if (!r || r.state !== 'draft' || r.approved || r.review) return
        if (ov.newRuns.some((x) => x.id === id)) ov.newRuns = ov.newRuns.filter((x) => x.id !== id)
        else ov.runs[`gone:${id}`] = nowAt()
        clearRunMarks(ov, id)
        doneItem(ov, b, `Raderade utkastet till lönekörning ${r.month}`)
      })
    },
    /** Tillbaka till utkast: a run under review goes back to draft. */
    revertRun(id: string) {
      change((ov) => {
        delete ov.runs[`review:${id}`]
      })
    },
    /** Ångra godkännande: an approved run goes back to review, as the app's (approved → review). */
    unapproveRun(id: string) {
      change((ov, b) => {
        delete ov.runs[id]
        ov.runs[`review:${id}`] ??= nowAt()
        const r = b.runs.find((x) => x.id === id)
        if (r) doneItem(ov, b, `Ångrade godkännandet av lönekörning ${r.month}`)
      })
    },
    /** Markera som betald: the net pay has left the bank. Nothing is posted; Bokför books it. */
    markRunPaid(id: string) {
      change((ov, b) => {
        const r = b.runs.find((x) => x.id === id)
        if (!r || !r.approved || r.state === 'paid') return
        ov.runs[`paid:${id}`] = nowAt()
        doneItem(ov, b, `Markerade lönekörning ${r.month} som betald`)
      })
    },
    /** Bokför a paid run, as the app's: one verifikat on the payment date (lön, skatt, avgifter and the
     *  net pay out of the bank), as the books' own salary verifikat. Returns its id. */
    bookRun(id: string): string | undefined {
      return change((ov, b) => {
        const r = b.runs.find((x) => x.id === id)
        if (!r || r.state !== 'paid' || r.v) return undefined
        const gross = r.rows.reduce((s, x) => s + x.gross, 0)
        const tax = r.rows.reduce((s, x) => s + x.tax, 0)
        const [y, m] = id.replace(/^run-/, '').split('-').map(Number)
        const v = book(b, ov, {
          date: r.payday,
          text: `Lön ${MONTHS[m - 1]} ${y}`,
          kind: 'salary',
          ref: id,
          lines: [
            { a: '7210', d: gross, c: 0 },
            { a: '7510', d: r.fees, c: 0 },
            { a: '2710', d: 0, c: tax },
            { a: '2731', d: 0, c: r.fees },
            { a: '1930', d: 0, c: gross - tax },
          ],
        })
        ov.runs[`v:${id}`] = v
        doneItem(ov, b, `Bokförde lönekörning ${r.month}`, v)
        return v
      })
    },
    /** Utbetalning on a draft's header: the run is paid, booked and declared by the new day. */
    setRunPayday(id: string, day: string) {
      change((ov) => {
        ov.runs[`payday:${id}`] = day
      })
    },
    addEmployee(e: { name: string; role: string; start: string; salary: number; email: string; table: number; dims?: DimTags }) {
      change((ov, b) => {
        ov.employees.push({ id: newId('e'), name: e.name, role: e.role, start: e.start, salary: { 2026: e.salary, 2027: e.salary }, tax: 0.3, table: e.table, email: e.email, born: 1990, ...(e.dims ? { dims: e.dims } : {}) })
        doneItem(ov, b, `Lade till ${e.name} som anställd`)
      })
    },

    // ---- settings, agents, team
    setSetting(key: string, value: string | boolean) {
      change((ov) => {
        ov.settings[key] = value
        // Automatisk låsning efter, as the app's nightly job (lib/company/auto-lock.ts): each month is
        // locked that many days after it ends, by moving Bokföring låst t.o.m. up to the newest such
        // month end; a later lock date is left alone. In the demo the night has passed when it is saved.
        if (key === 'bk-autolock') {
          const days = Number(value)
          if (Number.isInteger(days) && days > 0) {
            const floor = autoLockFloor(TODAY, days)
            const cur = String(ov.settings['bk-locked'] ?? '')
            if (!/^\d{4}-\d{2}-\d{2}$/.test(cur) || cur < floor) ov.settings['bk-locked'] = floor
          }
        }
      })
    },
    toggleRule(id: string, on: boolean) {
      change((ov) => {
        ov.ruleOff[id] = !on
      })
    },
    addRule(r: Omit<Rule, 'id' | 'count' | 'on' | 'by'>) {
      change((ov, b) => {
        ov.rules.push({ ...r, id: newId('r'), count: 0, on: true, by: b.user.name })
      })
    },
    /** konsult: the invite from Hem's "Bjud in redovisningskonsulten" step, which it marks done. */
    invite(email: string, role: string, konsult = false) {
      change((ov, b) => {
        ov.invites.push({ email, role, at: TODAY, ...(konsult ? { konsult: true } : {}) })
        if (konsult) ov.steps.konsult = nowAt()
        doneItem(ov, b, `Bjöd in ${email} som ${role.toLowerCase()}`)
      })
    },
    /** Användare: an invite taken back, or its role changed before it is accepted. */
    revokeInvite(email: string) {
      change((ov) => {
        ov.invites = ov.invites.filter((i) => i.email !== email)
      })
    },
    setInviteRole(email: string, role: string) {
      change((ov) => {
        ov.invites = ov.invites.map((i) => (i.email === email ? { ...i, role } : i))
      })
    },
    step(key: string) {
      change((ov, b) => {
        ov.steps[key] = nowAt()
        if (key === 'ai') doneItem(ov, b, 'Kopplade en AI-agent via MCP')
      })
    },
  }
  return acts
}

// The state lives outside React, so an action changes it at once and can hand back what it made
// (a new invoice's id); React reads it through useSyncExternalStore.
let current: State | null = null
const listeners = new Set<() => void>()
const getState = () => (current ??= load())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
function update(fn: (s: State) => State) {
  current = fn(getState())
  save(current)
  for (const l of listeners) l()
}
const actions = makeActions(update)

export function StoreProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, getState, getState)
  const books = useMemo(() => buildBooks(state), [state])
  const value = useMemo(() => ({ state, books, act: actions }), [state, books])
  return createElement(StoreCtx.Provider, { value }, children)
}

export const MONTH_NAMES = MONTHS

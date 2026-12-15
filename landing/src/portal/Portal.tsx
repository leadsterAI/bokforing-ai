import { Suspense, lazy, useEffect, useLayoutEffect, useState, type ComponentType } from 'react'
import { Redirect, Route, Router, Switch, useParams } from 'wouter'
import './portal.css'
import { StoreProvider, useStore } from './store'
import { Shell } from './shell'
import { Page, Toasts } from './ui'
import { SETTINGS } from './nav'
import { AttBokforaPage, HemPage, PendingPage, QuestionsPage } from './views/home'
import { loadSendKit } from './views/sendhelp'

// Every page beside Hem is in one file of its own (views/pages.ts): Logga in waits only for Hem and the
// frame. It is fetched while the demo is idle, or before the first paint when the address is one of
// its pages (loadAt, which App.tsx's loadPageAt asks), and a move to one of them waits for it
// (pageReadyAt), so a page is drawn whole, never its bar alone.
type Pages = typeof import('./views/pages')
let PagesReady: Pages | null = null
let pagesPending: Promise<Pages> | null = null
const loadPages = () =>
  (pagesPending ??= import('./views/pages').then(
    (m) => (PagesReady = m),
    (err) => {
      pagesPending = null // try again on the next move
      throw err
    },
  ))
type PageName = { [K in keyof Pages]: Pages[K] extends ComponentType ? K : never }[keyof Pages]
/** A page from the pages file; while it comes (only past the 2.5 s a move waits), the page's own bar. */
const fromPages = (name: PageName, title: string, parent?: { label: string; href: string }) => {
  const Lazy = lazy(() => loadPages().then((m) => ({ default: m[name] as ComponentType })))
  return function PagesRoute() {
    const [Ready] = useState(() => (PagesReady?.[name] as ComponentType | undefined) ?? null)
    if (Ready) return <Ready />
    return (
      <Suspense fallback={<Page title={title} parent={parent}>{null}</Page>}>
        <Lazy />
      </Suspense>
    )
  }
}
// Offerter and Kreditering are files of their own (views/quotes.tsx, views/credit.tsx), which
// views/sales.tsx opens and keeps; fetched through it here too, while the demo is idle and before the
// first paint on their pages.
let quotesIn = false
let creditIn = false
let rattelseIn = false
const loadRattelse = () => loadPages().then((m) => m.loadRattelse().then(() => (rattelseIn = true)))
const loadQuotes = () => loadPages().then((m) => m.loadQuotes().then(() => (quotesIn = true)))
const loadCredit = () => loadPages().then((m) => m.loadCredit().then(() => (creditIn = true)))
const INVOICES = { label: 'Fakturor', href: '/invoices' }
const TransactionsPage = fromPages('TransactionsPage', 'Bankrader')
const AccountsPage = fromPages('AccountsPage', 'Konton och saldo')
const InvoicesPage = fromPages('InvoicesPage', 'Fakturor')
const InvoiceEditor = fromPages('InvoiceEditor', 'Ny faktura', INVOICES)
const CreditRoute = fromPages('CreditRoute', 'Kreditera', INVOICES)
const InvoicePage = fromPages('InvoicePage', 'Faktura', INVOICES)
const QuotesPage = fromPages('QuotesPage', 'Offerter')
const CustomersPage = fromPages('CustomersPage', 'Kunder')
const ArticlesPage = fromPages('ArticlesPage', 'Artiklar')
const PurchasesPage = fromPages('PurchasesPage', 'Alla inköp')
const SupplierInvoicesPage = fromPages('SupplierInvoicesPage', 'Leverantörsfakturor')
const NewSupplierInvoice = fromPages('NewSupplierInvoice', 'Registrera faktura', { label: 'Leverantörsfakturor', href: '/supplier-invoices' })
const SupplierInvoicePage = fromPages('SupplierInvoicePage', 'Leverantörsfaktura', { label: 'Leverantörsfakturor', href: '/supplier-invoices' })
const PaymentFilesPage = fromPages('PaymentFilesPage', 'Betalfiler', { label: 'Leverantörsfakturor', href: '/supplier-invoices' })
const PaymentsPage = fromPages('PaymentsPage', 'Betalningar')
const SuppliersPage = fromPages('SuppliersPage', 'Leverantörer')
const ExpensesPage = fromPages('ExpensesPage', 'Utlägg')
const InkorgPage = fromPages('InkorgPage', 'Inkommande')
const ArkivPage = fromPages('ArkivPage', 'Arkiv')
const VouchersPage = fromPages('VouchersPage', 'Verifikat')
const AccrualsPage = fromPages('AccrualsPage', 'Periodiseringar')
const YearEndPage = fromPages('YearEndPage', 'Bokslut')
const VoucherPage = fromPages('VoucherPage', 'Verifikat', { label: 'Verifikat', href: '/bookkeeping' })
const ChartPage = fromPages('ChartPage', 'Kontoplan')
const AssetsPage = fromPages('AssetsPage', 'Tillgångar')
const ImportPage = fromPages('ImportPage', 'Import och flytt')
const ExportPage = fromPages('ExportPage', 'Exportera')
const VatPage = fromPages('VatPage', 'Moms')
const SkattekontoPage = fromPages('SkattekontoPage', 'Skattekonto')
const DeadlinesPage = fromPages('DeadlinesPage', 'Frister')
const SalaryRunsPage = fromPages('SalaryRunsPage', 'Lönekörningar')
const EmployeesPage = fromPages('EmployeesPage', 'Anställda')
const PayInputsPage = fromPages('PayInputsPage', 'Löneunderlag')
const SalaryRunPage = fromPages('SalaryRunPage', 'Lönekörning', { label: 'Lönekörningar', href: '/salary' })
const CompanyOverviewPage = fromPages('CompanyOverviewPage', 'Översikt')
const PartiesPage = fromPages('PartiesPage', 'Motparter')
const ShareRegisterPage = fromPages('ShareRegisterPage', 'Aktiebok')
const BoardPage = fromPages('BoardPage', 'Styrelse')
const ContextPage = fromPages('ContextPage', 'Kontext')
const RulesPage = fromPages('RulesPage', 'Bokföringsregler')
const RulePage = fromPages('RulePage', 'Bokföringsregel', { label: 'Bokföringsregler', href: '/rules' })
const ConnectAgentPage = fromPages('ConnectAgentPage', 'Koppla en agent')
// Inställningar is its own file (its pages carry the app's settings texts, the standard templates and
// the glossary): fetched at once when the address is a settings page, else when the demo is idle, so
// it is in before anyone opens it.
let SettingsReady: ComponentType | null = null
const loadSettings = () =>
  import('./views/settings').then((m) => {
    SettingsReady = m.SettingsPage
    return m
  })
if (typeof window !== 'undefined' && /\/app\/settings(\/|$)/.test(window.location.pathname)) void loadSettings()
const SettingsPage = lazy(() => loadSettings().then((m) => ({ default: m.SettingsPage })))

/** While the settings file comes: the page's own top bar and its column, as the page draws them. */
function SettingsFrame() {
  const params = useParams<{ slug?: string }>()
  const sec = SETTINGS.find((s) => s.slug === (params.slug ?? 'company')) ?? SETTINGS[0]
  return (
    <Page title={sec.label} parent={sec.parent ? { label: 'Kopplingar', href: '/settings/connections' } : undefined}>
      <div className="pa-setcol" />
    </Page>
  )
}
// A customer's, supplier's, employee's or article's own page is a file of its own too, fetched with the
// settings while the demo is idle (at once when the address is one of them), so the demo's first file,
// which Logga in waits for, does not carry them.
type Records = typeof import('./views/registers')
type RecordKind = 'CustomerPage' | 'SupplierPage' | 'EmployeePage' | 'ArticlePage' | 'AssetDisposePage'
let RecordsReady: Records | null = null
const loadRecords = () =>
  import('./views/registers').then((m) => {
    RecordsReady = m
    return m
  })
const RECORD_PATH = /\/app\/((customers|suppliers|articles|salary\/employees)\/[^/]+|assets\/[^/]+\/dispose)$/
if (typeof window !== 'undefined' && RECORD_PATH.test(window.location.pathname)) void loadRecords()
const RecordPages = {
  CustomerPage: lazy(() => loadRecords().then((m) => ({ default: m.CustomerPage }))),
  SupplierPage: lazy(() => loadRecords().then((m) => ({ default: m.SupplierPage }))),
  EmployeePage: lazy(() => loadRecords().then((m) => ({ default: m.EmployeePage }))),
  ArticlePage: lazy(() => loadRecords().then((m) => ({ default: m.ArticlePage }))),
  AssetDisposePage: lazy(() => loadRecords().then((m) => ({ default: m.AssetDisposePage }))),
}
const RECORD_LIST: Record<RecordKind, { label: string; href: string }> = {
  CustomerPage: { label: 'Kunder', href: '/customers' },
  SupplierPage: { label: 'Leverantörer', href: '/suppliers' },
  EmployeePage: { label: 'Anställda', href: '/salary/employees' },
  ArticlePage: { label: 'Artiklar', href: '/articles' },
  AssetDisposePage: { label: 'Tillgångar', href: '/assets' },
}
/** While the file comes: the record's own bar, its list before its name, as the page draws it. */
function RecordFrame({ kind }: { kind: RecordKind }) {
  const { id } = useParams<{ id: string }>()
  const { books: b } = useStore()
  const list = RECORD_LIST[kind]
  const name =
    kind === 'CustomerPage' ? b.customers.find((x) => x.id === id)?.name
    : kind === 'SupplierPage' ? b.suppliers.find((x) => x.id === id)?.name
    : kind === 'EmployeePage' ? b.employees.find((x) => x.id === id)?.name
    : kind === 'AssetDisposePage' ? 'Avyttra tillgång'
    : b.articles.find((x) => x.id === id)?.name
  return <Page title={name ?? list.label} parent={list}>{null}</Page>
}
const recordRoute = (kind: RecordKind) =>
  function RecordRoute() {
    const [Ready] = useState(() => RecordsReady?.[kind] ?? null)
    if (Ready) return <Ready />
    const Lazy = RecordPages[kind]
    return (
      <Suspense fallback={<RecordFrame kind={kind} />}>
        <Lazy />
      </Suspense>
    )
  }
const CustomerPage = recordRoute('CustomerPage')
const SupplierPage = recordRoute('SupplierPage')
const EmployeePage = recordRoute('EmployeePage')
const ArticlePage = recordRoute('ArticlePage')
const AssetDisposePage = recordRoute('AssetDisposePage')

// An offert's pages fetch their file at once when the address is one of them.
if (typeof window !== 'undefined' && (/\/app\/(quotes|invoices\/q)/.test(window.location.pathname) || /[?&]type=quote\b/.test(window.location.search))) void loadQuotes()

// Återkommande fakturor and Kundorder are a file of their own too (views/salesmore.tsx), fetched with
// the settings while the demo is idle, or at once when the address is one of their pages.
type SalesMore = typeof import('./views/salesmore')
type SalesKind = 'RecurringPage' | 'OrdersPage' | 'OrderPage' | 'OrderEditor' | 'LateInterestPage' | 'MileagePage'
let SalesReady: SalesMore | null = null
const loadSalesMore = () =>
  import('./views/salesmore').then((m) => {
    SalesReady = m
    return m
  })
const SALES_PATH = /\/app\/(invoices\/recurring|invoices\/late-payment-interest|sales-orders|mileage)(\/|$)/
if (typeof window !== 'undefined' && SALES_PATH.test(window.location.pathname)) void loadSalesMore()
const SalesPages = {
  RecurringPage: lazy(() => loadSalesMore().then((m) => ({ default: m.RecurringPage }))),
  OrdersPage: lazy(() => loadSalesMore().then((m) => ({ default: m.OrdersPage }))),
  OrderPage: lazy(() => loadSalesMore().then((m) => ({ default: m.OrderPage }))),
  OrderEditor: lazy(() => loadSalesMore().then((m) => ({ default: m.OrderEditor }))),
  LateInterestPage: lazy(() => loadSalesMore().then((m) => ({ default: m.LateInterestPage }))),
  MileagePage: lazy(() => loadSalesMore().then((m) => ({ default: m.MileagePage }))),
}
/** While the file comes: the page's own bar, as the page draws it. */
function SalesFrame({ kind }: { kind: SalesKind }) {
  const { id } = useParams<{ id?: string }>()
  const { books: b } = useStore()
  if (kind === 'RecurringPage') return <Page title="Återkommande fakturor" parent={{ label: 'Fakturor', href: '/invoices' }}>{null}</Page>
  if (kind === 'MileagePage') return <Page title="Körjournal">{null}</Page>
  if (kind === 'LateInterestPage') return <Page title="Dröjsmålsränta" parent={{ label: 'Fakturor', href: '/invoices' }}>{null}</Page>
  if (kind === 'OrdersPage') return <Page title="Kundorder">{null}</Page>
  const o = id ? b.orders.find((x) => x.id === id) : undefined
  const title = kind === 'OrderEditor' ? (o ? `Redigera order ${o.no}` : 'Ny order') : o ? `Order ${o.no}` : 'Order'
  return <Page title={title} parent={{ label: 'Kundorder', href: '/sales-orders' }}>{null}</Page>
}
const salesRoute = (kind: SalesKind) =>
  function SalesRoute() {
    const [Ready] = useState(() => SalesReady?.[kind] ?? null)
    if (Ready) return <Ready />
    const Lazy = SalesPages[kind]
    return (
      <Suspense fallback={<SalesFrame kind={kind} />}>
        <Lazy />
      </Suspense>
    )
  }
const RecurringPage = salesRoute('RecurringPage')
const OrdersPage = salesRoute('OrdersPage')
const OrderPage = salesRoute('OrderPage')
const OrderEditor = salesRoute('OrderEditor')
const LateInterestPage = salesRoute('LateInterestPage')
const MileagePage = salesRoute('MileagePage')

// Dimensioner and Tagga historik are a file of their own too (views/dimensions.tsx), fetched with the
// others while the demo is idle, or at once when the address is one of their pages.
type DimsFile = typeof import('./views/dimensions')
type DimsKind = 'DimensionsPage' | 'TaggingPage' | 'DimPnlPage' | 'DimCrossPage'
let DimsReady: DimsFile | null = null
const loadDims = () =>
  import('./views/dimensions').then((m) => {
    DimsReady = m
    return m
  })
if (typeof window !== 'undefined' && /\/app\/(dimensions|reports\/resultat-per-)/.test(window.location.pathname)) void loadDims()
const DimsPages = {
  DimensionsPage: lazy(() => loadDims().then((m) => ({ default: m.DimensionsPage }))),
  TaggingPage: lazy(() => loadDims().then((m) => ({ default: m.TaggingPage }))),
  DimPnlPage: lazy(() => loadDims().then((m) => ({ default: m.DimPnlPage }))),
  DimCrossPage: lazy(() => loadDims().then((m) => ({ default: m.DimCrossPage }))),
}
const DIMS_TITLE: Record<DimsKind, string> = { DimensionsPage: 'Dimensioner', TaggingPage: 'Tagga historik', DimPnlPage: 'Resultat per dimension', DimCrossPage: 'Resultat per två dimensioner' }
const DIMS_PARENT: Partial<Record<DimsKind, { label: string; href: string }>> = {
  TaggingPage: { label: 'Verifikat', href: '/bookkeeping' },
  DimPnlPage: { label: 'Fler rapporter', href: '/reports' },
  DimCrossPage: { label: 'Fler rapporter', href: '/reports' },
}
const dimsRoute = (kind: DimsKind) =>
  function DimsRoute() {
    const [Ready] = useState(() => DimsReady?.[kind] ?? null)
    if (Ready) return <Ready />
    const Lazy = DimsPages[kind]
    return (
      <Suspense fallback={<Page title={DIMS_TITLE[kind]} parent={DIMS_PARENT[kind]}>{null}</Page>}>
        <Lazy />
      </Suspense>
    )
  }
const DimensionsPage = dimsRoute('DimensionsPage')
const TaggingPage = dimsRoute('TaggingPage')
const DimPnlPage = dimsRoute('DimPnlPage')
const DimCrossPage = dimsRoute('DimCrossPage')

// The reports, and the årsredovisning and INK2, are files of their own too (views/reports.tsx,
// views/annualreport.tsx): fetched with the others while the demo is idle, or at once when the address
// is one of their pages, so Logga in waits for less.
type ReportsKind = 'ResultPage' | 'BalancePage' | 'LedgerPage' | 'KpiPage' | 'BudgetPage' | 'MoreReportsPage' | 'SubReportPage'
type YearKind = 'ArsredovisningPage' | 'Ink2Page'
let ReportsReady: typeof import('./views/reports') | null = null
let YearReady: typeof import('./views/annualreport') | null = null
const loadReports = () =>
  import('./views/reports').then((m) => {
    ReportsReady = m
    return m
  })
const loadYear = () =>
  import('./views/annualreport').then((m) => {
    YearReady = m
    return m
  })
if (typeof window !== 'undefined' && /\/app\/(reports|kpi|budget)(\/|$)/.test(window.location.pathname)) void loadReports()
if (typeof window !== 'undefined' && /\/app\/(reports\/ink2-declaration|bookkeeping\/year-end\/arsredovisning)(\/|$)/.test(window.location.pathname)) void loadYear()
const ReportsPages: Record<ReportsKind, ComponentType> = {
  ResultPage: lazy(() => loadReports().then((m) => ({ default: m.ResultPage }))),
  BalancePage: lazy(() => loadReports().then((m) => ({ default: m.BalancePage }))),
  LedgerPage: lazy(() => loadReports().then((m) => ({ default: m.LedgerPage }))),
  KpiPage: lazy(() => loadReports().then((m) => ({ default: m.KpiPage }))),
  BudgetPage: lazy(() => loadReports().then((m) => ({ default: m.BudgetPage }))),
  MoreReportsPage: lazy(() => loadReports().then((m) => ({ default: m.MoreReportsPage }))),
  SubReportPage: lazy(() => loadReports().then((m) => ({ default: m.SubReportPage }))),
}
const YearPages: Record<YearKind, ComponentType> = {
  ArsredovisningPage: lazy(() => loadYear().then((m) => ({ default: m.ArsredovisningPage }))),
  Ink2Page: lazy(() => loadYear().then((m) => ({ default: m.Ink2Page }))),
}
const SUB_TITLES: Record<string, string> = {
  saldobalans: 'Saldobalans',
  kundreskontra: 'Kundreskontra',
  leverantorsreskontra: 'Leverantörsreskontra',
  likviditetsprognos: 'Likviditetsprognos',
  'income-statement': 'Resultaträkning',
  'balance-sheet': 'Balansräkning',
  kassaflodesanalys: 'Kassaflödesanalys',
  'periodisk-sammanstallning': 'Periodisk sammanställning',
  'oss-underlag': 'OSS-underlag',
  'bank-reconciliation': 'Bankavstämning',
  semesterskuld: 'Semesterskuld',
  lonejournal: 'Lönejournal',
  bokslutsbilagor: 'Bokslutsbilagor',
  systemdokumentation: 'Systemdokumentation',
}
/** While the file comes: the page's own bar, as the page draws it. */
function ReportFrame({ kind }: { kind: ReportsKind | YearKind }) {
  const { slug } = useParams<{ slug?: string }>()
  const more = { label: 'Fler rapporter', href: '/reports' }
  const title =
    kind === 'ResultPage' ? 'Resultat'
    : kind === 'BalancePage' ? 'Balans'
    : kind === 'LedgerPage' ? 'Huvudbok'
    : kind === 'KpiPage' ? 'Nyckeltal'
    : kind === 'BudgetPage' ? 'Budget'
    : kind === 'MoreReportsPage' ? 'Fler rapporter'
    : kind === 'Ink2Page' ? 'INK2'
    : kind === 'ArsredovisningPage' ? 'Årsredovisning'
    : SUB_TITLES[slug ?? ''] ?? 'Fler rapporter'
  const parent = kind === 'SubReportPage' || kind === 'Ink2Page' ? more : undefined
  return <Page title={title} parent={parent}>{null}</Page>
}
const reportRoute = (kind: ReportsKind | YearKind) =>
  function ReportRoute() {
    const [Ready] = useState(() => (kind === 'ArsredovisningPage' || kind === 'Ink2Page' ? YearReady?.[kind] : ReportsReady?.[kind as ReportsKind]) ?? null)
    if (Ready) return <Ready />
    const Lazy = kind === 'ArsredovisningPage' || kind === 'Ink2Page' ? YearPages[kind] : ReportsPages[kind as ReportsKind]
    return (
      <Suspense fallback={<ReportFrame kind={kind} />}>
        <Lazy />
      </Suspense>
    )
  }
const ResultPage = reportRoute('ResultPage')
const BalancePage = reportRoute('BalancePage')
const LedgerPage = reportRoute('LedgerPage')
const KpiPage = reportRoute('KpiPage')
const BudgetPage = reportRoute('BudgetPage')
const MoreReportsPage = reportRoute('MoreReportsPage')
const SubReportPage = reportRoute('SubReportPage')
const ArsredovisningPage = reportRoute('ArsredovisningPage')
const Ink2Page = reportRoute('Ink2Page')

// A document's own tab (an invoice's PDF, a payslip) is a file of its own too, fetched when one is
// opened; until it is in, the grey ground and an empty A4 sheet stand where the document comes.
type Docs = typeof import('./views/docs')
let DocsReady: Docs | null = null
const loadDocs = () =>
  import('./views/docs').then((m) => {
    DocsReady = m
    return m
  })
const DOC_PATH = /\/app\/(invoices\/[^/]+\/pdf|salary\/[^/]+\/lonespec\/[^/]+)$/
if (typeof window !== 'undefined' && DOC_PATH.test(window.location.pathname)) void loadDocs()
const DocPages = {
  InvoicePdfPage: lazy(() => loadDocs().then((m) => ({ default: m.InvoicePdfPage }))),
  PayslipPage: lazy(() => loadDocs().then((m) => ({ default: m.PayslipPage }))),
}
const docRoute = (kind: keyof typeof DocPages) =>
  function DocRoute() {
    const [Ready] = useState(() => DocsReady?.[kind] ?? null)
    if (Ready) return <Ready />
    const Lazy = DocPages[kind]
    return (
      <Suspense
        fallback={
          <main className="pa-docview">
            <div className="pa-doc-page">
              <div className="pa-doc-sheet" />
            </div>
          </main>
        }
      >
        <Lazy />
      </Suspense>
    )
  }
const InvoicePdfPage = docRoute('InvoicePdfPage')
const PayslipPage = docRoute('PayslipPage')

function SettingsRoute() {
  // Once the file is in (it is fetched while the demo is idle), the page is drawn straight away. The
  // way is chosen once per visit, so a later render never swaps the page for a fresh copy.
  const [Ready] = useState(() => SettingsReady)
  if (Ready) return <Ready />
  return (
    <Suspense fallback={<SettingsFrame />}>
      <SettingsPage />
    </Suspense>
  )
}
import { SignupPage } from './views/signup'

// A stand-in for the app while the hosted app is not reachable: Logga in lands here, signed in to
// a demo company where every click works. Loaded as its own file only when opened; nothing outside
// src/portal imports from here, so the site's own pages never carry it.

/** The stand-in is never indexed: a robots noindex meta while it is open, put back as it was on leaving. */
function useNoIndex() {
  useEffect(() => {
    let el = document.head.querySelector('meta[name="robots"]') as HTMLMetaElement | null
    const created = !el
    const before = el?.getAttribute('content') ?? null
    if (!el) {
      el = document.createElement('meta')
      el.setAttribute('name', 'robots')
      document.head.appendChild(el)
    }
    el.setAttribute('content', 'noindex, nofollow')
    return () => {
      if (created) el?.remove()
      else if (before !== null) el?.setAttribute('content', before)
    }
  }, [])
}

/** Hem and its siblings in Att göra, and the sign-up page, are in the demo's first file. */
const FIRST_FILE = /^\/(att-bokfora|pending|questions|kom-igang)?$/
/** The files the page at a demo address needs beyond the first one: how to fetch each, and whether it is in. */
function filesAt(sub: string, search: string): [() => Promise<unknown>, () => boolean][] {
  const full = '/app' + (sub === '/' ? '' : sub)
  if (DOC_PATH.test(full)) return [[loadDocs, () => DocsReady !== null]]
  const files: [() => Promise<unknown>, () => boolean][] = []
  if (!FIRST_FILE.test(sub)) files.push([loadPages, () => PagesReady !== null])
  if (/^\/settings(\/|$)/.test(sub) && sub !== '/settings/api') files.push([loadSettings, () => SettingsReady !== null])
  if (RECORD_PATH.test(full)) files.push([loadRecords, () => RecordsReady !== null])
  if (SALES_PATH.test(full)) files.push([loadSalesMore, () => SalesReady !== null])
  if (/^\/(quotes$|invoices\/q)/.test(sub) || (sub === '/invoices/new' && /[?&]type=quote\b/.test(search))) files.push([loadQuotes, () => quotesIn])
  if (/^\/invoices\/[^/]+\/credit$/.test(sub)) files.push([loadCredit, () => creditIn])
  // A verifikat (or Verifikat) with a rättelse dialog open: its file, so a reload draws the dialog at once.
  if (/^\/bookkeeping(\/[^/]+)?$/.test(sub) && /[?&]ratta=/.test(search)) files.push([loadRattelse, () => rattelseIn])
  if (/^\/(dimensions|reports\/resultat-per-)/.test(sub)) files.push([loadDims, () => DimsReady !== null])
  else if (/^\/(reports\/ink2-declaration|bookkeeping\/year-end\/arsredovisning)$/.test(sub)) files.push([loadYear, () => YearReady !== null])
  else if (/^\/(reports|kpi|budget)(\/|$)/.test(sub)) files.push([loadReports, () => ReportsReady !== null])
  return files
}
/** The page at a demo address (/invoices, under /app) can be drawn whole now: every file it needs is in. */
export const readyAt = (sub: string, search = '') => filesAt(sub, search).every(([, ready]) => ready())
/** Fetches the files the page at a demo address needs; App.tsx waits for them before it draws the page. */
export const loadAt = (sub: string, search = '') => Promise.all(filesAt(sub, search).map(([load]) => load()))

const ROUTES: [string, ComponentType][] = [
  ['/', HemPage],
  ['/att-bokfora', AttBokforaPage],
  ['/pending', PendingPage],
  ['/questions', QuestionsPage],
  ['/transactions', TransactionsPage],
  ['/accounts', AccountsPage],
  ['/reconciliation', AccountsPage],
  ['/invoices', InvoicesPage],
  ['/invoices/new', InvoiceEditor],
  ['/invoices/recurring', RecurringPage],
  ['/invoices/late-payment-interest', LateInterestPage],
  ['/invoices/:id/credit', CreditRoute],
  ['/invoices/:id', InvoicePage],
  ['/quotes', QuotesPage],
  ['/sales-orders', OrdersPage],
  ['/sales-orders/new', OrderEditor],
  ['/sales-orders/:id/edit', OrderEditor],
  ['/sales-orders/:id', OrderPage],
  ['/customers', CustomersPage],
  ['/customers/:id', CustomerPage],
  ['/articles', ArticlesPage],
  ['/articles/:id', ArticlePage],
  ['/purchases', PurchasesPage],
  ['/supplier-invoices', SupplierInvoicesPage],
  ['/supplier-invoices/new', NewSupplierInvoice],
  ['/supplier-invoices/payment-files', PaymentFilesPage],
  ['/supplier-invoices/:id', SupplierInvoicePage],
  ['/payments', PaymentsPage],
  ['/suppliers', SuppliersPage],
  ['/suppliers/:id', SupplierPage],
  ['/expenses', ExpensesPage],
  ['/mileage', MileagePage],
  ['/inkorg', InkorgPage],
  ['/arkiv', ArkivPage],
  ['/bookkeeping', VouchersPage],
  ['/bookkeeping/periodiseringar', AccrualsPage],
  ['/bookkeeping/year-end', YearEndPage],
  ['/bookkeeping/year-end/arsredovisning', ArsredovisningPage],
  ['/bookkeeping/:id', VoucherPage],
  ['/chart-of-accounts', ChartPage],
  ['/dimensions', DimensionsPage],
  ['/dimensions/tagging', TaggingPage],
  ['/assets', AssetsPage],
  ['/assets/:id/dispose', AssetDisposePage],
  ['/import', ImportPage],
  ['/export', ExportPage],
  ['/reports/vat-declaration', VatPage],
  ['/skattekonto', SkattekontoPage],
  ['/deadlines', DeadlinesPage],
  ['/reports/resultatrapport', ResultPage],
  ['/reports/balansrapport', BalancePage],
  ['/reports/huvudbok', LedgerPage],
  ['/reports', MoreReportsPage],
  ['/reports/ink2-declaration', Ink2Page],
  ['/reports/resultat-per-dimension', DimPnlPage],
  ['/reports/resultat-per-tva-dimensioner', DimCrossPage],
  ['/reports/:slug', SubReportPage],
  ['/kpi', KpiPage],
  ['/budget', BudgetPage],
  ['/salary', SalaryRunsPage],
  ['/salary/employees', EmployeesPage],
  ['/salary/employees/:id', EmployeePage],
  ['/salary/pay-inputs', PayInputsPage],
  ['/salary/:id', SalaryRunPage],
  ['/bolaget', CompanyOverviewPage],
  ['/parties', PartiesPage],
  ['/bolaget/aktiebok', ShareRegisterPage],
  ['/bolaget/styrelse', BoardPage],
  ['/wiki', ContextPage],
  ['/rules', RulesPage],
  ['/rules/:id', RulePage],
  ['/settings/api', ConnectAgentPage],
  ['/settings/:slug', SettingsRoute],
  ['/settings', SettingsRoute],
]

/** The settings file is fetched once the demo is drawn and the browser is idle. */
function SettingsPreload() {
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number; cancelIdleCallback?: (id: number) => void }
    // The pages first, which a click in the menu needs; then the rest.
    const go = () =>
      void loadPages()
        .catch(() => {})
        .then(() => {
          void loadSettings()
          void loadRecords()
          void loadSalesMore()
          void loadSendKit()
          void loadDims()
          void loadReports()
          void loadYear()
          void loadQuotes()
          void loadCredit()
        })
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(go)
      return () => w.cancelIdleCallback?.(id)
    }
    const t = window.setTimeout(go, 1200)
    return () => window.clearTimeout(t)
  }, [])
  return null
}

/** Ditt konto › Färgpalett: the demo's colours follow the chosen palette, before the first paint. */
function PaletteFollower() {
  const { books } = useStore()
  const palette = String(books.settings['acc-palette'] ?? 'neutral')
  useLayoutEffect(() => {
    const root = document.getElementById('pa-root')
    if (!root) return
    if (palette === 'neutral') delete root.dataset.palette
    else root.dataset.palette = palette
  }, [palette])
  return null
}

/**
 * A number field never changes under the mouse wheel, as the app's (#5131): the browser steps a
 * focused <input type="number"> when the wheel turns over it, so scrolling the page with the pointer
 * on a field changed its value unseen. Dropping focus lets the wheel scroll the page instead.
 */
function NumberWheelGuard() {
  useEffect(() => {
    const wheel = (e: WheelEvent) => {
      const t = e.target
      if (t instanceof HTMLInputElement && t.type === 'number' && document.activeElement === t) t.blur()
    }
    document.addEventListener('wheel', wheel, { passive: true, capture: true })
    return () => document.removeEventListener('wheel', wheel, { capture: true })
  }, [])
  return null
}

export default function Portal() {
  useNoIndex()
  return (
    <div className="pa" id="pa-root">
      <StoreProvider>
        <PaletteFollower />
        <SettingsPreload />
        <NumberWheelGuard />
        {/* Every path in here is under /app; the site's own pages are reached with ~ (Logga ut). */}
        <Router base="/app">
          <Switch>
            <Route path="/kom-igang">
              <Toasts>
                <SignupPage />
              </Toasts>
            </Route>
            {/* A PDF's own tab, as the app opens one: the sheet alone, without the menu. */}
            <Route path="/invoices/:id/pdf" component={InvoicePdfPage} />
            <Route path="/salary/:id/lonespec/:emp" component={PayslipPage} />
            <Route>
              <Shell>
                <Switch>
                  {ROUTES.map(([path, C]) => (
                    <Route key={path} path={path} component={C} />
                  ))}
                  {/* Never a 404 inside the app: an unknown address opens Hem. */}
                  <Route>
                    <Redirect to="/" replace />
                  </Route>
                </Switch>
              </Shell>
            </Route>
          </Switch>
        </Router>
      </StoreProvider>
    </div>
  )
}

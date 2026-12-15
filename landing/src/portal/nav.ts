// The app's navigation (its nav-v3 tree): an icon rail of areas, and for each area a sidebar
// with its create button, its rows and quiet links to its settings pages. Labels are the app's
// own Swedish ones. Rows behind rare switches (kassa, webbshop, autogiro, kortköp, signeringar)
// are left out. The paths are the app's, under /app.
import type { IconName } from './icons'

export type NavItem = { href: string; label: string; icon: IconName; match?: string[] }
export type NavGroup = { label?: string; items: NavItem[] }
export type Create = { label: string; href?: string; upload?: 'inkorg' | 'arkiv' }
export type AreaId = 'todo' | 'money' | 'sales' | 'purchases' | 'documents' | 'ledger' | 'tax' | 'reports' | 'payroll' | 'company' | 'agents' | 'settings'
export type Area = {
  id: AreaId
  label: string
  icon: IconName
  rail: 0 | 1 | 2 | 3 | 'foot'
  create?: Create
  groups: NavGroup[]
  settings?: { href: string; label: string }[]
  owns?: string[]
}

export const AREAS: Area[] = [
  {
    id: 'todo',
    label: 'Att göra',
    icon: 'checkCircle',
    rail: 0,
    create: { label: 'Ladda upp underlag', upload: 'inkorg' },
    groups: [
      {
        items: [
          { href: '/', label: 'Hem', icon: 'home' },
          { href: '/att-bokfora', label: 'Att bokföra', icon: 'inboxStack' },
          { href: '/pending', label: 'Att godkänna', icon: 'arrowPath' },
          { href: '/questions', label: 'Frågor', icon: 'questionMarkCircle' },
          { href: '/?vy=gjort', label: 'Gjort', icon: 'check' },
        ],
      },
    ],
  },
  {
    id: 'money',
    label: 'Pengar',
    icon: 'arrowsRightLeft',
    rail: 1,
    create: { label: 'Ny transaktion', href: '/transactions?new=1' },
    groups: [
      {
        items: [
          { href: '/transactions', label: 'Bankrader', icon: 'listBullet' },
          { href: '/accounts', label: 'Konton och saldo', icon: 'buildingLibrary' },
        ],
      },
    ],
    settings: [
      { href: '/settings/banking', label: 'Bank' },
      { href: '/settings/bank-payments', label: 'Betalningar via banken' },
    ],
  },
  {
    id: 'sales',
    label: 'Försäljning',
    icon: 'documentText',
    rail: 1,
    create: { label: 'Ny faktura', href: '/invoices/new' },
    groups: [
      {
        items: [
          { href: '/invoices', label: 'Fakturor', icon: 'documentText' },
          { href: '/quotes', label: 'Offerter', icon: 'document' },
          { href: '/sales-orders', label: 'Kundorder', icon: 'clipboardDocumentList' },
          { href: '/customers', label: 'Kunder', icon: 'users' },
          { href: '/articles', label: 'Artiklar', icon: 'cube' },
        ],
      },
    ],
    settings: [
      { href: '/settings/invoicing', label: 'Fakturor' },
      { href: '/settings/sending', label: 'Utskick' },
      { href: '/settings/collections', label: 'Påminnelser och inkasso' },
      { href: '/settings/peppol', label: 'E-faktura via Peppol' },
    ],
  },
  {
    id: 'purchases',
    label: 'Inköp',
    icon: 'shoppingCart',
    rail: 1,
    create: { label: 'Registrera faktura', href: '/supplier-invoices/new' },
    groups: [
      {
        items: [
          { href: '/purchases', label: 'Alla inköp', icon: 'shoppingBag' },
          { href: '/supplier-invoices', label: 'Leverantörsfakturor', icon: 'wallet' },
          { href: '/payments', label: 'Betalningar', icon: 'creditCard' },
          { href: '/suppliers', label: 'Leverantörer', icon: 'truck' },
          { href: '/expenses', label: 'Utlägg', icon: 'receiptRefund' },
          { href: '/mileage', label: 'Körjournal', icon: 'map' },
        ],
      },
    ],
    settings: [{ href: '/settings/attest', label: 'Attest' }],
  },
  {
    id: 'documents',
    label: 'Dokument',
    icon: 'archiveBox',
    rail: 1,
    create: { label: 'Ladda upp', upload: 'inkorg' },
    groups: [
      {
        items: [
          { href: '/inkorg', label: 'Inkommande', icon: 'inbox' },
          { href: '/arkiv', label: 'Arkiv', icon: 'archiveBox' },
        ],
      },
    ],
    settings: [
      { href: '/settings/mail', label: 'Gmail' },
      { href: '/settings/whatsapp', label: 'WhatsApp' },
    ],
  },
  {
    id: 'ledger',
    label: 'Bokföring',
    icon: 'bookOpen',
    rail: 2,
    create: { label: 'Ny verifikation', href: '/bookkeeping?new=1' },
    groups: [
      {
        items: [
          { href: '/bookkeeping', label: 'Verifikat', icon: 'bookOpen', match: ['/dimensions/tagging'] },
          { href: '/chart-of-accounts', label: 'Kontoplan', icon: 'queueList' },
          { href: '/dimensions', label: 'Dimensioner', icon: 'hashtag' },
          { href: '/bookkeeping/periodiseringar', label: 'Periodiseringar', icon: 'calendarDateRange' },
          { href: '/assets', label: 'Tillgångar', icon: 'cube' },
          { href: '/bookkeeping/year-end', label: 'Bokslut', icon: 'documentCheck' },
          { href: '/import', label: 'Import och flytt', icon: 'arrowUpTray' },
          { href: '/export', label: 'Exportera', icon: 'arrowDownTray' },
        ],
      },
    ],
    settings: [
      { href: '/settings/bookkeeping', label: 'Bokföring' },
      { href: '/settings/fiscal-years', label: 'Räkenskapsår' },
      { href: '/settings/templates', label: 'Bokföringsmallar' },
    ],
  },
  {
    id: 'tax',
    label: 'Skatt',
    icon: 'percentBadge',
    rail: 2,
    groups: [
      {
        items: [
          { href: '/reports/vat-declaration', label: 'Moms', icon: 'percentBadge' },
          { href: '/skattekonto', label: 'Skattekonto', icon: 'wallet' },
          { href: '/deadlines', label: 'Frister', icon: 'bell' },
        ],
      },
    ],
    settings: [
      { href: '/settings/tax', label: 'Moms och skatt' },
      { href: '/settings/skatteverket', label: 'Skatteverket' },
    ],
  },
  {
    id: 'reports',
    label: 'Rapporter',
    icon: 'chartBar',
    rail: 2,
    groups: [
      {
        items: [
          { href: '/reports/resultatrapport', label: 'Resultat', icon: 'chartBar' },
          { href: '/reports/balansrapport', label: 'Balans', icon: 'tableCells' },
          { href: '/reports/huvudbok', label: 'Huvudbok', icon: 'bookOpen' },
          { href: '/kpi', label: 'Nyckeltal', icon: 'arrowTrendingUp' },
          { href: '/budget', label: 'Budget', icon: 'calculator' },
          { href: '/reports', label: 'Fler rapporter', icon: 'documentChartBar' },
        ],
      },
    ],
  },
  {
    id: 'payroll',
    label: 'Löner',
    icon: 'users',
    rail: 2,
    create: { label: 'Ny anställd', href: '/salary/employees?new=1' },
    groups: [
      {
        items: [
          { href: '/salary', label: 'Lönekörningar', icon: 'banknotes' },
          { href: '/salary/employees', label: 'Anställda', icon: 'users' },
          { href: '/salary/pay-inputs', label: 'Löneunderlag', icon: 'queueList' },
        ],
      },
    ],
    settings: [{ href: '/settings/salary', label: 'Löner' }],
  },
  {
    id: 'company',
    label: 'Företaget',
    icon: 'buildingOffice',
    rail: 3,
    groups: [
      {
        items: [
          { href: '/bolaget', label: 'Översikt', icon: 'buildingOffice' },
          { href: '/parties', label: 'Motparter', icon: 'users' },
        ],
      },
      {
        label: 'Register',
        items: [
          { href: '/bolaget/aktiebok', label: 'Aktiebok', icon: 'bookOpen' },
          { href: '/bolaget/styrelse', label: 'Styrelse', icon: 'user' },
        ],
      },
    ],
    settings: [{ href: '/settings/company', label: 'Företagsuppgifter' }],
  },
  {
    id: 'agents',
    label: 'Agenter',
    icon: 'sparkles',
    rail: 'foot',
    create: { label: 'Koppla en agent', href: '/settings/api' },
    owns: ['/settings/api'],
    groups: [
      {
        items: [
          { href: '/wiki', label: 'Kontext', icon: 'rectangleGroup' },
          { href: '/rules', label: 'Bokföringsregler', icon: 'adjustmentsHorizontal' },
        ],
      },
    ],
  },
  {
    id: 'settings',
    label: 'Inställningar',
    icon: 'cog6Tooth',
    rail: 'foot',
    owns: ['/settings', '/help'],
    groups: [],
  },
]

/** The settings sections, as the Inställningar sidebar lists them (the app's SettingsRail). */
export type SettingsSection = { slug: string; label: string; group: string; parent?: string }
export const SETTINGS: SettingsSection[] = [
  { slug: 'company', label: 'Företagsuppgifter', group: 'Företaget' },
  { slug: 'anpassa', label: 'Anpassa', group: 'Företaget' },
  { slug: 'members', label: 'Användare', group: 'Företaget' },
  { slug: 'billing', label: 'Abonnemang', group: 'Företaget' },
  { slug: 'bookkeeping', label: 'Bokföring', group: 'Bokföring' },
  { slug: 'fiscal-years', label: 'Räkenskapsår', group: 'Bokföring' },
  { slug: 'tax', label: 'Moms och skatt', group: 'Bokföring' },
  { slug: 'salary', label: 'Löner', group: 'Bokföring' },
  { slug: 'attest', label: 'Attest', group: 'Bokföring' },
  { slug: 'templates', label: 'Bokföringsmallar', group: 'Bokföring' },
  { slug: 'invoicing', label: 'Fakturor', group: 'Försäljning' },
  { slug: 'sending', label: 'Utskick', group: 'Försäljning' },
  { slug: 'collections', label: 'Påminnelser och inkasso', group: 'Försäljning' },
  { slug: 'connections', label: 'Kopplingar', group: 'Kopplingar' },
  { slug: 'data-sharing', label: 'Datadelning och AI', group: 'Kopplingar' },
  { slug: 'account', label: 'Ditt konto', group: 'Du' },
  { slug: 'security', label: 'Säkerhet', group: 'Du' },
  { slug: 'help', label: 'Hjälp och ordlista', group: 'Du' },
  { slug: 'demo', label: 'Återställ demo', group: 'Demo' },
  // Under Kopplingar: reached from there and from the areas' settings links.
  { slug: 'banking', label: 'Bank', group: 'Kopplingar', parent: 'connections' },
  { slug: 'bank-payments', label: 'Betalningar via banken', group: 'Kopplingar', parent: 'connections' },
  { slug: 'skatteverket', label: 'Skatteverket', group: 'Kopplingar', parent: 'connections' },
  { slug: 'peppol', label: 'E-faktura via Peppol', group: 'Kopplingar', parent: 'connections' },
  { slug: 'mail', label: 'Gmail', group: 'Kopplingar', parent: 'connections' },
  { slug: 'whatsapp', label: 'WhatsApp', group: 'Kopplingar', parent: 'connections' },
]

/** The app's settings search words per section (settings_nav keywords_*): a search finds the section by
 *  the names of the rows inside it. Importera and Exportera are search-only links out of settings. */
export const SETTINGS_KEYWORDS: Record<string, string> = {
  'company': 'Företagsnamn, Organisationsnummer, Adress, Telefon, Webbplats, Aktiekapital, Logotyp, Bolagsverket, Lägg till företag, Riskzon, Gör om migrering, Radera företag',
  'anpassa': 'Paket, Slå på, Stäng av, Lön, Kundfakturor, Kassa, Webbshop, Inventarier, Utlägg, Avveckla',
  'members': 'Bjud in, Roller, Inbjudan, Behörighet',
  'billing': 'Plan, Pris, Provperiod, Kvitton, Betalkort, Säg upp, Stripe',
  'bookkeeping': 'Regelverk, K2, K3, Bokföringsmetod, Faktureringsmetoden, Kontantmetoden, Bokföring av fakturor, Standardserie, Verifikationsserier, Periodlåsning, Periodiseringar, Dimensioner, Kostnadsställen, Projekt, Körjournal, Kontoplan, Primärt bankkonto',
  'fiscal-years': 'Brutet räkenskapsår, Startmånad, Första räkenskapsår, Stäng året',
  'tax': 'Moms, Momsperiod, Momsnummer, Momsregistrerad, EU-handel, Periodisk sammanställning, F-skatt, Preliminärskatt, Fyllnadsinbetalning, Kontrolluppgifter, ROT, RUT, Grön teknik, Skattebesked, Kontaktperson, OSS, Intrastat, Punktskatt',
  'salary': 'Betalar löner, Arbetsgivare, Löneutbetalningsdag, Betalfil, Konto för löneutbetalningar, Avvikelser, Nettolön, Skattetabell, Semester',
  'attest': 'Attestera, Attestant, Attestflöde, Attestregler, Beloppsgräns, Fyra ögon, Godkänn leverantörsfaktura, Leverantörsfakturor',
  'templates': 'Bokföringsmallar, Inlärda mönster, Motparter',
  'invoicing': 'Fakturanummer, Prefix, Betalningsvillkor, Vår referens, Fakturatyper, Offert, Proforma, Återkommande, Självfaktura, Kundorder, Bankkonton, Bankgiro, Swish, IBAN, Betallänk, PDF, Utskrift, Swedbank, SignerID, Betalfil',
  'sending': 'Avsändare, Egen domän, Svarsadress, Kopia, E-posttexter',
  'collections': 'Påminnelser, Inkasso, Inkassobolag',
  'connections': 'Bank, PSD2, Skatteverket, Ombud, Peppol, E-faktura, WhatsApp, Gmail, Kvitton i mejlen, Inkorgsadress, Vidarebefordra, Kivra, Billo, Digital brevlåda, Stripe, Shopify, WooCommerce, Zettle, Påminnelser, Inkasso',
  'data-sharing': 'AI, Stäng av AI, Dela, Anonym statistik, Mönster, Bidra med innehåll, Samtycke, Integritet, GDPR',
  'account': 'Namn, E-post, Tema, Utseende, Färgpalett, Språk, Assistentknapp, Installera appen, Kalendersynkronisering, Integritetspolicy, Personuppgiftsbiträdesavtal',
  'security': 'Lösenord, Tvåstegsverifiering, 2FA, BankID, Automatisk utloggning, Logga ut, Radera konto',
  'help': 'Ordlista, Begrepp, Hjälp, Support',
}
export const SETTINGS_SEARCH_LINKS: { label: string; href: string; keywords: string }[] = [
  { label: 'Importera', href: '/import', keywords: 'Importera kunder, Importera leverantörer, Importera artiklar, Ingående balanser, SIE-fil, Bankfil, Skattekontoutdrag, Excel, CSV, Byta system, Fortnox, Bokio, Visma, Briox, Björn Lundén' },
  { label: 'Exportera', href: '/export', keywords: 'SIE-export, Ladda ner bokföringen, Komplett arkiv, Säkerhetskopia, Backup' },
]

export const allItems = (a: Area) => a.groups.flatMap((g) => g.items)

/**
 * The areas as Inställningar › Anpassa leaves them: a package turned off leaves the menu, as in the
 * app ("Det du stänger av försvinner ur menyn"). One that winds down (something still open) stays.
 */
const PACKAGE_AREAS: Record<string, AreaId> = { salary: 'payroll', invoicing: 'sales' }
const PACKAGE_ROWS: Record<string, string[]> = {
  purchases: ['/supplier-invoices', '/payments'],
  receipts: ['/inkorg'],
  expenses: ['/expenses'],
  assets: ['/assets'],
}
export function areasFor(settings: Record<string, string | boolean>, form: 'AB' | 'EF' = 'AB'): Area[] {
  const off = (k: string) => settings[`pkg-${k}`] === false
  const hiddenAreas = new Set(Object.entries(PACKAGE_AREAS).filter(([k]) => off(k)).map(([, a]) => a))
  // Löner is on for every legal person; an enskild firma turns it on with Löner › Betalar löner (the
  // app's capabilities: pays_salaries, default off).
  if (form === 'EF' && settings['sal-pays'] !== true) hiddenAreas.add('payroll')
  const hiddenRows = new Set(Object.entries(PACKAGE_ROWS).filter(([k]) => off(k)).flatMap(([, rows]) => rows))
  // Fakturor › Fakturatyper › Offert off: Offerter leaves the menu (the page still opens by its link),
  // as the app's quotes_enabled gate.
  if (settings['inv-type-quote'] === false) hiddenRows.add('/quotes')
  // Kundorder is off until Fakturor › Kundorder turns it on (the app's sales_orders_enabled, default
  // false); the pages still open by their links.
  if (settings['inv-orders'] !== true) hiddenRows.add('/sales-orders')
  // Körjournal joins Inköp once Bokföring › Körjournal is on (the app's mileage_enabled, default off).
  if (settings['bk-mileage'] !== true) hiddenRows.add('/mileage')
  // Dimensioner is Bokföring's third row while Bokföring › Dimensioner is on (the app's
  // dimensions_enabled, on for its demo company as its sandbox seed sets it).
  if (settings['bk-dimensions'] === false) hiddenRows.add('/dimensions')
  if (!hiddenAreas.size && !hiddenRows.size) return AREAS
  return AREAS.filter((a) => !hiddenAreas.has(a.id)).map((a) => ({
    ...a,
    groups: a.groups.map((g) => ({ ...g, items: g.items.filter((it) => !hiddenRows.has(it.href)) })).filter((g) => g.items.length > 0),
    settings: off('purchases') && a.id === 'purchases' ? [] : a.settings,
  }))
}

/** Where an area's rail button lands: its first row. */
export const areaHref = (a: Area) => (a.id === 'settings' ? '/settings/company' : allItems(a)[0]?.href ?? '/')

/**
 * The area and row an address belongs to: the longest matching row, as the app resolves it
 * (a row with a query, /?vy=gjort, matches only with that query and then wins over its path).
 */
export function placeOf(path: string, search: string): { area: AreaId; href: string | null } {
  const q = new URLSearchParams(search)
  let best: { area: AreaId; href: string | null; score: number } | null = null
  const score = (pattern: string) => (pattern === '/' ? (path === '/' ? 1 : -1) : path === pattern || path.startsWith(`${pattern}/`) ? pattern.length : -1)
  for (const a of AREAS) {
    for (const it of allItems(a)) {
      const [p, query] = it.href.split('?')
      let s = score(p)
      if (s >= 0 && query) {
        if (path !== p) s = -1
        else for (const [k, v] of new URLSearchParams(query)) if (q.get(k) !== v) s = -1
        if (s >= 0) s += 0.5
      }
      if (s >= 0 && (!best || s > best.score)) best = { area: a.id, href: it.href, score: s }
      for (const m of it.match ?? []) {
        const ms = score(m)
        if (ms >= 0 && (!best || ms > best.score)) best = { area: a.id, href: it.href, score: ms }
      }
    }
    for (const o of a.owns ?? []) {
      const os = score(o)
      if (os >= 0 && (!best || os > best.score)) best = { area: a.id, href: null, score: os }
    }
  }
  return best ? { area: best.area, href: best.href } : { area: 'todo', href: null }
}

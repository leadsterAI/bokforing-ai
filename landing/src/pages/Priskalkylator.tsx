import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, BRAND, Container, num, copyText } from '../ui'
import { Chevron } from './contact'
import { useKept } from '../keepState'

// ---------------------------------------------------------------------------
// Prices. Ours follow /priser (Auto, yearly billing). The others are list
// prices from each vendor's own price page, with the date we read them.
// ---------------------------------------------------------------------------

const OUR_MONTHLY = 199
// Peppol needs an access point that is not set up here yet: the calculator then says so and counts
// nothing for it. Set true when e-invoices run, and the add-on is priced as on /priser.
const PEPPOL_HERE = false
const PEPPOL_ADDON = 49
const PEPPOL_INCLUDED = 10
const PEPPOL_EACH = 2

type Inputs = {
  users: number
  payrollSeats: number
  employees: number
  vouchers: number
  receipts: number
  inbound: number
  outbound: number
  invoicing: boolean
  payroll: boolean
  yearEnd: boolean
  skatteverket: boolean
  stripe: boolean
  shop: boolean
  api: boolean
  tx: number
}

// notHere: what the line names, in a sentence, when it is a service that is not here yet (lib/launch in the app).
type Line = { label: string; detail: string; amount: number; yearly?: boolean; notHere?: string }
type CapState = 'ingar' | 'tillagg' | 'partner' | 'ejpub' | 'intehar'
type CapKey = 'users' | 'arsredovisning' | 'inlamning' | 'skatteverket' | 'api'

const CAP_NAMES: Record<CapKey, string> = {
  users: 'fler användare',
  arsredovisning: 'årsredovisningen',
  inlamning: 'digital inlämning till Bolagsverket',
  skatteverket: 'kopplingen till Skatteverket',
  api: 'API och kopplingar',
}

type System = {
  id: string
  name: string
  us?: boolean
  model: string
  users: string
  flat: boolean
  source: string
  sourceLabel: string
  read: string
  vat: string
  notCounted: string[]
  caps: Record<CapKey, CapState>
  lines: (i: Inputs) => Line[]
}

const STRIPE_APPS = [
  { name: 'Autoboka', price: 199, note: 'vid årsbetalning, 299 kr om man betalar per månad', url: 'https://autoboka.se/stripe-fortnox', works: ['fortnox', 'spiris', 'bokio'] },
  { name: 'Integrati', price: 199, note: 'gratis de första 30 dagarna', url: 'https://integrati.se/i/fortnox-stripe-bokforing', works: ['fortnox', 'bokio'] },
  { name: 'Standout', price: 399, note: '', url: 'https://standout.se/produkt/stripe-fortnox-integration', works: ['fortnox', 'spiris', 'lundify'] },
]

function stripeApp(id: string): Line | null {
  const app = STRIPE_APPS.filter((a) => a.works.includes(id)).sort((a, b) => a.price - b.price)[0]
  return app ? { label: `Stripe via ${app.name}`, detail: app.note || 'fristående koppling', amount: app.price } : null
}

// Every price below was checked against the vendor's own price page on this date.
const READ = '2026-12-10'

const SYSTEMS: System[] = [
  {
    id: 'us',
    name: BRAND.name,
    us: true,
    model: 'Samma pris för hela bolaget. E-faktura via Peppol finns inte här än.',
    users: 'Hur många användare som helst, utan extra kostnad.',
    flat: true,
    source: '/priser',
    sourceLabel: '/priser',
    read: '2026-12-10',
    vat: 'Priserna är utan moms.',
    notCounted: [],
    // The filing to Bolagsverket and the Skatteverket connection need outside services that are not set up here yet.
    caps: { users: 'ingar', arsredovisning: 'ingar', inlamning: 'intehar', skatteverket: 'intehar', api: 'ingar' },
    lines: (i) => {
      const out: Line[] = [{ label: 'Auto', detail: 'per bolag vid årsbetalning, alla användare ingår', amount: OUR_MONTHLY }]
      if (i.yearEnd) out.push({ label: 'Årsredovisning', detail: 'K2 och K3, ingår', amount: 0, yearly: true })
      if (i.skatteverket) out.push({ label: 'Skatteverket', detail: 'kopplingen finns inte här än', amount: 0, notHere: CAP_NAMES.skatteverket })
      if (i.stripe) out.push({ label: 'Stripe', detail: 'kopplingen finns inte här än', amount: 0, notHere: 'Stripe' })
      if (i.api) out.push({ label: 'API och webhooks', detail: 'och MCP-servern, ingår', amount: 0 })
      if ((i.inbound > 0 || i.outbound > 0) && !PEPPOL_HERE) {
        out.push({ label: 'E-faktura via Peppol', detail: 'finns inte här än', amount: 0, notHere: 'e-faktura via Peppol' })
      } else if (i.inbound > 0 || i.outbound > 0) {
        out.push({ label: 'E-faktura via Peppol', detail: `tillägg, ${PEPPOL_INCLUDED} skickade i månaden ingår`, amount: PEPPOL_ADDON })
        const extra = Math.max(0, i.outbound - PEPPOL_INCLUDED)
        if (extra > 0) out.push({ label: 'Skickade e-fakturor', detail: `${PEPPOL_EACH} kr × ${extra}`, amount: extra * PEPPOL_EACH })
      }
      return out
    },
  },
  {
    id: 'fortnox',
    name: 'Fortnox',
    model: 'En licens per modul, och en per person som ska använda modulen.',
    users: 'Varje användare behöver en licens i varje program.',
    flat: false,
    source: 'https://www.fortnox.se/produkt/prislista',
    sourceLabel: 'fortnox.se/produkt/prislista',
    read: READ,
    vat: 'Utan moms, med 12 månaders avtal. Med 3 månaders avtal blir det 20 procent dyrare.',
    notCounted: [
      'Bokslut & Skatt, 399 kr per användare och månad, som krävs i stället för Årsredovisning Enkel om bolaget har revisor, ingår i en koncern, följer K3 eller inte ägs helt av en privatperson',
      'Fortnox Lön när bolaget har en anställd, och Enkel lön (39 kr per anställd) när de är fler, eftersom Enkel lön inte hanterar frånvaro',
      'Fakturering Enkel och Standard, som kostar per faktura',
      'Rabatter för nya kunder, till exempel Access för 29 kr första perioden, halva priset på Integration i ett år och rabatten för nystartade bolag',
      'Äldre paket som såldes till och med 30 november 2026 och som de som har dem får behålla',
      'Fakturatolkning, arkivplats, autogiro och andra tillval',
      'Att alla användare inte behöver alla moduler, vilket gör det billigare',
    ],
    caps: { users: 'tillagg', arsredovisning: 'tillagg', inlamning: 'ingar', skatteverket: 'ingar', api: 'tillagg' },
    lines: (i) => {
      const seats = Math.max(1, Math.min(i.payrollSeats, i.users))
      const simplePay = i.payroll && i.employees <= 1
      const mods: { name: string; price: number; n: number }[] = [{ name: 'Bokföring', price: 199, n: i.users }]
      if (i.invoicing) mods.push({ name: 'Fakturering Plus', price: 169, n: i.users })
      if (i.payroll && !simplePay) mods.push({ name: 'Lön', price: 229, n: seats })
      if (i.api) mods.push({ name: 'Integration', price: 209, n: 1 })
      const out: Line[] = mods.map((m) => ({ label: m.name, detail: `${m.price} kr × ${m.n} ${m.n === 1 ? 'licens' : 'licenser'}`, amount: m.price * m.n }))
      const perYear = i.vouchers * 12
      out.push({ label: 'Fortnox Access', detail: `${fmt(perYear)} verifikat om året`, amount: perYear < 40 ? 9 : perYear < 100 ? 29 : perYear < 1000 ? 99 : 199 })
      if (i.payroll && i.employees > 0) {
        out.push(
          simplePay
            ? { label: 'Enkel lön', detail: `39 kr × ${i.employees} anställd`, amount: 39 * i.employees }
            : { label: 'Utbetalda löner', detail: `25 kr × ${i.employees} anställda, 29 kr från 1 januari 2027`, amount: 25 * i.employees },
        )
      }
      const rec = i.receipts
      const inb = i.inbound
      if (rec > 0) out.push({ label: 'Kvitto & Utlägg', detail: `4,90 kr × ${rec}`, amount: 4.9 * rec })
      if (inb > 0) out.push({ label: 'Mottagna e-fakturor', detail: `4,90 kr × ${inb}`, amount: 4.9 * inb })
      if (i.outbound > 0) out.push({ label: 'Skickade e-fakturor', detail: `3 kr × ${i.outbound}`, amount: 3 * i.outbound })
      if (i.stripe || i.shop) {
        const t = i.tx
        const step = t <= 10 ? 0 : t <= 100 ? 295 : t <= 1000 ? 495 : t <= 5000 ? 895 : 1095
        if (step <= 199 + (i.api ? 0 : 209)) {
          if (step > 0) {
            const what = [i.stripe && 'Stripe', i.shop && 'butik'].filter(Boolean).join(' och ')
            out.push({ label: 'Fortnox Kopplingar', detail: `${what}, ${fmt(t)} transaktioner`, amount: step })
          }
        } else {
          out.push({ label: 'Stripe via Autoboka', detail: 'fristående koppling, billigare vid den här mängden', amount: 199 })
          if (!i.api) out.push({ label: 'Fortnox Integration', detail: 'behövs för appen, en licens', amount: 209 })
        }
      }
      if (i.yearEnd) out.push({ label: 'Årsredovisning Enkel', detail: 'gäller K2 med en privatperson som ägare och utan revisor', amount: 1799, yearly: true })
      return out
    },
  },
  {
    id: 'spiris',
    name: 'Spiris',
    model: 'Abonnemang i steg. En extra administratör kostar lika mycket som det billigaste abonnemanget.',
    users: 'Extra administratör eller användare 199 kr i månaden.',
    flat: false,
    source: 'https://www.spiris.se/priser',
    sourceLabel: 'spiris.se/priser',
    read: READ,
    vat: 'Prissidan säger inget om moms.',
    notCounted: [
      'De dyrare nivåerna Skala, Växa och Lyfta, som har obegränsat antal användare. Vi räknar på de billigare stegen',
      'Integration för 119 kr i månaden och andra tillval',
    ],
    caps: { users: 'tillagg', arsredovisning: 'tillagg', inlamning: 'ingar', skatteverket: 'ingar', api: 'tillagg' },
    lines: (i) => {
      const plan = i.invoicing ? { n: 'Driva', p: 349 } : { n: 'Starta', p: 199 }
      const out: Line[] = [{ label: `Abonnemang ${plan.n}`, detail: 'två administratörer ingår', amount: plan.p }]
      const extra = Math.max(0, i.users - 2)
      if (extra > 0) out.push({ label: 'Extra administratör', detail: `199 kr × ${extra}`, amount: 199 * extra })
      if (i.payroll) out.push({ label: 'Lön till anställda', detail: 'fast pris per månad', amount: 299 })
      if (i.yearEnd) out.push({ label: 'Deklaration & Årsredovisning', detail: 'för aktiebolag', amount: 1896, yearly: true })
      if (i.outbound > 0) out.push({ label: 'E-fakturor', detail: `3,90 kr × ${i.outbound}`, amount: 3.9 * i.outbound })
      if (i.stripe) {
        const s = stripeApp('spiris')
        if (s) out.push(s)
      }
      if (i.api) out.push({ label: 'Integration', detail: 'licens för kopplingar', amount: 119 })
      return out
    },
  },
  {
    id: 'bokio',
    name: 'Bokio',
    model: 'Ett par användare ingår i planen, sedan betalar man per person.',
    users: '49 kr i månaden för varje extra användare.',
    flat: false,
    source: 'https://www.bokio.se/priser/',
    sourceLabel: 'bokio.se/priser',
    read: READ,
    vat: 'Prissidan säger inget om moms.',
    notCounted: ['Swish Företag, 49 kr i månaden plus 2 kr per transaktion', 'Att planerna bara går att betala per kvartal eller år, och att kvartalsbetalning kostar mer'],
    caps: { users: 'tillagg', arsredovisning: 'partner', inlamning: 'partner', skatteverket: 'ingar', api: 'tillagg' },
    lines: (i) => {
      // Basic has no salary, Premium pays one person, Business pays employees.
      const plans = [
        { n: 'Basic', p: 269, inc: 1, ok: !i.payroll, invoicingAddon: true },
        { n: 'Premium', p: 359, inc: 1, ok: !i.payroll || i.employees <= 1, invoicingAddon: false },
        { n: 'Business', p: 459, inc: 2, ok: true, invoicingAddon: false },
      ]
      const cost = (pl: (typeof plans)[number]) =>
        pl.p + 49 * Math.max(0, i.users - pl.inc) + (pl.invoicingAddon && i.invoicing ? 89 : 0) + (pl.n === 'Business' && i.payroll ? 29 * i.employees : 0)
      const plan = plans.filter((pl) => pl.ok).sort((x, y) => cost(x) - cost(y))[0]
      const out: Line[] = [{ label: `Plan ${plan.n}`, detail: `${plan.inc} användare ingår, vid årsbetalning`, amount: plan.p }]
      const extra = Math.max(0, i.users - plan.inc)
      if (extra > 0) out.push({ label: 'Extra användare', detail: `49 kr × ${extra}`, amount: 49 * extra })
      if (plan.invoicingAddon && i.invoicing) out.push({ label: 'Fakturering', detail: 'tillägg till Basic', amount: 89 })
      if (plan.n === 'Business' && i.payroll && i.employees > 0) out.push({ label: 'Lön', detail: `29 kr × ${i.employees} anställda`, amount: 29 * i.employees })
      if (i.outbound > 0) out.push({ label: 'E-fakturor', detail: `3 kr × ${i.outbound}`, amount: 3 * i.outbound })
      if (i.api) out.push({ label: 'Integrationer (API)', detail: 'gratis medan det är i beta, sedan 89 kr', amount: 0 })
      if (i.stripe) {
        const s = stripeApp('bokio')
        if (s) out.push(s)
      }
      if (i.yearEnd) out.push({ label: 'Årsredovisning Online', detail: 'faktureras av ett annat företag', amount: 1795, yearly: true })
      return out
    },
  },
  {
    id: 'speedledger',
    name: 'SpeedLedger',
    model: 'Paket för bokföring och fakturering, fritt antal användare.',
    users: 'Så många användare som helst kan bokföra.',
    flat: true,
    source: 'https://www.speedledger.se/pris-bestall/',
    sourceLabel: 'speedledger.se/pris-bestall',
    read: READ,
    vat: 'Utan moms, årsvis. Kvartalsvis kostar mer.',
    notCounted: [
      'Bokslut som tjänst, från 3900 kr per bokslut',
      'Att paketen har från-priser. Vi räknar med det lägsta',
      'Kopplingar, eftersom de inte har någon publicerad prislista för dem',
      'Stripe, eftersom vi inte hittat någon fristående koppling som stödjer systemet',
    ],
    caps: { users: 'ingar', arsredovisning: 'partner', inlamning: 'partner', skatteverket: 'ingar', api: 'ejpub' },
    lines: (i) => {
      const plan = i.invoicing ? { n: 'Bokföring + Fakturering', p: 338 } : { n: 'Bokföring', p: 239 }
      const out: Line[] = [{ label: plan.n, detail: 'från-pris vid årsbetalning, så många användare man vill', amount: plan.p }]
      if (i.payroll) {
        out.push({ label: 'Lön', detail: 'fast pris per månad', amount: 69 })
        if (i.employees > 0) out.push({ label: 'Lönespecifikationer', detail: `49 kr × ${i.employees}`, amount: 49 * i.employees })
      }
      if (i.yearEnd) out.push({ label: 'Årsredovisning', detail: 'genom Årsredovisning Online', amount: 1795, yearly: true })
      return out
    },
  },
  {
    id: 'lundify',
    name: 'Lundify',
    model: 'Två nivåer och moduler ovanpå. Björn Lundéns program för företag.',
    users: 'Läslicens 39 kr i månaden. Vad fler användare som bokför kostar står inte.',
    flat: false,
    source: 'https://www.bjornlunden.se/program/prislista-program',
    sourceLabel: 'bjornlunden.se/program/prislista-program',
    read: READ,
    vat: 'Alla priser är utan moms.',
    notCounted: [
      'Fler användare som bokför, eftersom priset inte publiceras. Vi räknar bara läslicensen för 39 kr',
      'Bokslut och skatteprogram, som säljs som egna moduler',
    ],
    caps: { users: 'tillagg', arsredovisning: 'tillagg', inlamning: 'ingar', skatteverket: 'ejpub', api: 'tillagg' },
    lines: (i) => {
      const plan = i.invoicing ? { n: 'Total', p: 349 } : { n: 'Easy', p: 199 }
      const out: Line[] = [{ label: `Lundify ${plan.n}`, detail: 'grundlicens', amount: plan.p }]
      const extra = Math.max(0, i.users - 1)
      if (extra > 0) out.push({ label: 'Läslicens', detail: `39 kr × ${extra}`, amount: 39 * extra })
      if (i.payroll && i.employees > 0) out.push({ label: 'Lönebesked', detail: `39 kr × ${i.employees}`, amount: 39 * i.employees })
      if (i.stripe) {
        const s = stripeApp('lundify')
        if (s) out.push(s)
      }
      if (i.outbound > 0) out.push({ label: 'E-faktura', detail: `3,50 kr × ${i.outbound}`, amount: 3.5 * i.outbound })
      if (i.api) out.push({ label: 'Integrationer', detail: 'fast pris per månad', amount: 149 })
      if (i.yearEnd) out.push({ label: 'Årsredovisning', detail: 'per årsredovisning', amount: 990, yearly: true })
      return out
    },
  },
]

const OTHERS = SYSTEMS.filter((s) => !s.us)

const monthlyOf = (s: System, i: Inputs) => s.lines(i).reduce((a, l) => a + (l.yearly ? 0 : l.amount), 0)
const yearlyOf = (s: System, i: Inputs) => s.lines(i).reduce((a, l) => a + (l.yearly ? l.amount : 0), 0)

function fmt(n: number) {
  return num(n)
}
// A Swedish list: "a, b och c".
const svList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} och ${xs[xs.length - 1]}`)

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

function Slider({ label, value, set, min, max, step = 1, unit }: { label: string; value: number; set: (n: number) => void; min: number; max: number; step?: number; unit: string }) {
  return (
    <div className="border-b border-line py-5">
      <div className="flex items-baseline justify-between gap-4">
        <label className="text-[16px]">{label}</label>
        <span className="text-[17px] font-medium tabular-nums">
          {num(value)}
          <span className="ml-1.5 text-[12px] text-muted">{unit}</span>
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        onChange={(e) => set(Number(e.target.value))}
        className="mt-3 w-full cursor-pointer accent-[#2563eb] pointer-coarse:mt-0 pointer-coarse:h-10"
      />
    </div>
  )
}

function Choice({ label, hint, on, toggle, radio = false }: { label: string; hint?: string; on: boolean; toggle: () => void; radio?: boolean }) {
  return (
    <button
      type="button"
      role={radio ? 'radio' : 'checkbox'}
      aria-checked={on}
      onClick={toggle}
      className={`w-full rounded-[14px] border p-5 text-left transition-colors ${on ? 'border-ink bg-white' : 'border-line bg-[#fbfaf8] hover:border-ink/30'}`}
    >
      <span className="flex items-start gap-3">
        <span
          aria-hidden
          className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center border ${radio ? 'rounded-full' : 'rounded-[5px]'} ${on ? 'border-ink bg-ink' : 'border-ink/30 bg-white'}`}
        >
          {on && <span className="text-[10px] leading-none text-white">✓</span>}
        </span>
        <span>
          <span className="block text-[16px] leading-[1.3]">{label}</span>
          {hint && <span className="mt-1 block text-[13.5px] leading-[1.45] text-muted">{hint}</span>}
        </span>
      </span>
    </button>
  )
}

function DarkButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="press ring-ui inline-flex h-11 items-center gap-2 rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)]">
      {children}
    </button>
  )
}

function LightButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press ring-ui inline-flex h-11 items-center rounded-md bg-white px-[18px] text-[14px] font-medium text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]"
    >
      {children}
    </button>
  )
}

/** Counts up to a value once, the first time the result is shown. */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(value)
  const done = useRef(false)
  useEffect(() => {
    if (done.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(value)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 900)
      setShown(value * (1 - Math.pow(1 - p, 3)))
      if (p < 1) raf = requestAnimationFrame(tick)
      else done.current = true
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <>{fmt(shown)}</>
}

// ---------------------------------------------------------------------------
// Chart: monthly cost against number of users, log scale, drag to change.
// ---------------------------------------------------------------------------

function CostChart({ inputs, shown, users, setUsers }: { inputs: Inputs; shown: Set<string>; users: number; setUsers: (n: number) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const [drawn, setDrawn] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setDrawn(true), 60)
    return () => clearTimeout(t)
  }, [])

  const series = useMemo(
    () =>
      SYSTEMS.filter((s) => s.us || shown.has(s.id))
        .map((s) => ({ s, pts: Array.from({ length: 15 }, (_, k) => monthlyOf(s, { ...inputs, users: k + 1 })) }))
        .sort((a, b) => b.pts[14] - a.pts[14]),
    [inputs, shown],
  )
  const all = series.flatMap((x) => x.pts)
  const top = Math.max(...all, 1)
  const lo = Math.log(Math.max(80, 0.75 * Math.min(...all, top)))
  const hi = Math.log(1.12 * top)
  const X = (u: number) => 70 + ((u - 1) / 14) * 690
  const Y = (v: number) => 334 - ((Math.log(Math.max(v, 1)) - lo) / (hi - lo)) * 308
  const path = (pts: number[]) => pts.map((v, k) => `${k === 0 ? 'M' : 'L'}${X(k + 1)},${Y(v)}`).join(' ')
  const ours = series.find((x) => x.s.us)!
  const rest = series.filter((x) => !x.s.us)
  let band = ''
  if (rest.length) {
    const mins = Array.from({ length: 15 }, (_, k) => Math.min(...rest.map((x) => x.pts[k])))
    const maxs = Array.from({ length: 15 }, (_, k) => Math.max(...rest.map((x) => x.pts[k])))
    band =
      maxs.map((v, k) => `${k === 0 ? 'M' : 'L'}${X(k + 1)},${Y(v)}`).join(' ') +
      ' ' +
      mins
        .map((v, k) => ({ v, k }))
        .reverse()
        .map(({ v, k }) => `L${X(k + 1)},${Y(v)}`)
        .join(' ') +
      ' Z'
  }
  // Labels on the right, nudged apart so they never overlap.
  const labels = series.map((x) => ({ x, y: Y(x.pts[14]) })).sort((a, b) => a.y - b.y)
  for (let k = 1; k < labels.length; k++) if (labels[k].y - labels[k - 1].y < 17) labels[k].y = labels[k - 1].y + 17
  const ticks = [200, 500, 1000, 2000, 5000, 10000, 20000].filter((v) => v >= Math.exp(lo) && v <= Math.exp(hi))

  const pick = (clientX: number) => {
    const el = svg.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const u = Math.round((((clientX - r.left) / r.width) * 900 - 70) / 690 * 14 + 1)
    setUsers(Math.min(15, Math.max(1, u)))
  }

  return (
    <figure className="m-0">
      <svg
        ref={svg}
        viewBox="0 0 900 380"
        role="img"
        aria-label={`Kostnad per månad mot antal användare. Med ${users} användare kostar ${BRAND.name} ${fmt(ours.pts[users - 1])} kronor i månaden.`}
        className="h-auto w-full cursor-ew-resize touch-pan-y select-none"
        onPointerDown={(e) => {
          ;(e.target as Element).setPointerCapture?.(e.pointerId)
          pick(e.clientX)
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) pick(e.clientX)
        }}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={70} x2={760} y1={Y(v)} y2={Y(v)} stroke="rgb(26 20 16 / 0.1)" />
            <text x={58} y={Y(v) + 4} textAnchor="end" fontSize={11.5} fill="#8a8278">{fmt(v)}</text>
          </g>
        ))}
        {band && <path d={band} fill="#1a1410" style={{ opacity: drawn ? 0.06 : 0, transition: 'opacity 700ms ease 900ms' }} />}
        {rest.map((x, k) => (
          <path
            key={x.s.id}
            d={path(x.pts)}
            fill="none"
            stroke="#1a1410"
            strokeOpacity={0.4}
            strokeWidth={1.25}
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={drawn ? 0 : 1}
            style={{ transition: `stroke-dashoffset 900ms cubic-bezier(.22,.61,.36,1) ${k * 90}ms` }}
          />
        ))}
        <path
          d={path(ours.pts)}
          fill="none"
          stroke="#2563eb"
          strokeWidth={2.5}
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={drawn ? 0 : 1}
          style={{ transition: `stroke-dashoffset 1100ms cubic-bezier(.22,.61,.36,1) ${rest.length * 90 + 80}ms` }}
        />
        <g style={{ opacity: drawn ? 1 : 0, transition: 'opacity 400ms ease 1200ms' }}>
          <line x1={X(users)} x2={X(users)} y1={18} y2={334} stroke="#1a1410" strokeDasharray="3 3" opacity={0.45} />
          {series.map((x) => (
            <circle
              key={x.s.id}
              cx={X(users)}
              cy={Y(x.pts[users - 1])}
              r={x.s.us ? 4.5 : 3}
              fill={x.s.us ? '#2563eb' : '#f6f5f3'}
              stroke={x.s.us ? '#2563eb' : '#1a1410'}
              strokeWidth={1.25}
            />
          ))}
        </g>
        <g style={{ opacity: drawn ? 1 : 0, transition: 'opacity 500ms ease 1300ms' }}>
          {labels.map(({ x, y }) => (
            <text key={x.s.id} x={774} y={y + 4} fontSize={12.5} fill={x.s.us ? '#2f57b8' : '#6e6254'} fontWeight={x.s.us ? 600 : 400}>
              {x.s.name}
              <tspan fontSize={11.5} fill="#8a8278">{'  '}{fmt(x.pts[users - 1])}</tspan>
            </text>
          ))}
        </g>
        <line x1={70} x2={760} y1={334} y2={334} stroke="rgb(26 20 16 / 0.25)" />
        {[1, 5, 10, 15].map((u) => (
          <text key={u} x={X(u)} y={354} textAnchor="middle" fontSize={11.5} fill="#8a8278">{u}</text>
        ))}
        <text x={70} y={372} fontSize={11.5} fill="#6e6254">Användare →</text>
      </svg>
      <figcaption className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <p className="max-w-[52ch] text-[14px] text-muted">Dra i grafen för att byta antal användare. Det grå fältet visar spannet mellan billigast och dyrast av de system du valt.</p>
        <p className="text-[13px] font-medium text-muted">Kronor i månaden, logaritmisk skala</p>
      </figcaption>
    </figure>
  )
}

// ---------------------------------------------------------------------------
// The calculator
// ---------------------------------------------------------------------------

const STEPS = ['Företaget', 'Volymen', 'Funktioner', 'Årsredovisning', 'Kopplingar', 'Jämförelse']
const QUESTIONS = [
  'Hur många är ni?',
  'Hur mycket händer i bokföringen?',
  'Vad ska systemet sköta?',
  'Gör ni årsredovisningen själva?',
  'Vad ska systemet kopplas till?',
  'Vilka system vill ni jämföra med?',
]
const WHY = [
  'De flesta tar betalt per person och program. Därför spelar det roll hur många som faktiskt kör lön och bokslut.',
  'Flera leverantörer tar betalt per kvitto och per e-faktura, och har prissteg som slår till vid vissa mängder.',
  'Mycket säljs som moduler, och ofta betalar man för varje person i varje modul.',
  'Årsredovisningen ingår nästan aldrig i månadspriset. Den betalas en gång om året.',
  'Kopplingar har ofta ett eget pris, ibland två: en licens och en avgift efter mängd.',
  'Vi är alltid med i jämförelsen, och det billigaste systemet hamnar överst.',
]

function readParams() {
  const q = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)
  const num = (k: string, d: number) => {
    const v = q.get(k)
    const n = Number(v)
    return v !== null && Number.isFinite(n) ? n : d
  }
  const bool = (k: string, d: boolean) => {
    const v = q.get(k)
    return v === null ? d : v === '1'
  }
  return { q, num, bool }
}

/** A kept answer that is a number of something. */
const isCount = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0

function Calculator() {
  const init = useMemo(() => readParams(), [])
  // Each answer and the step are kept (keepState.ts), so a reload in the middle of the questions
  // stays where it was; the answers also go in the address once the result shows.
  const [step, setStep] = useKept('steg', () => (init.q.get('v') !== null ? STEPS.length : 0), { ok: (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= STEPS.length })
  const [users, setUsers] = useKept('u', () => init.num('u', 4), { ok: isCount })
  const [payrollSeats, setPayrollSeats] = useKept('a', () => init.num('a', 1), { ok: isCount })
  const [employees, setEmployees] = useKept('e', () => init.num('e', 3), { ok: isCount })
  const [vouchers, setVouchers] = useKept('v', () => init.num('v', 240), { ok: isCount })
  const [receipts, setReceipts] = useKept('k', () => init.num('k', 40), { ok: isCount })
  const [inbound, setInbound] = useKept('i', () => init.num('i', 30), { ok: isCount })
  const [outbound, setOutbound] = useKept('o', () => init.num('o', 25), { ok: isCount })
  const [invoicing, setInvoicing] = useKept('f', () => init.bool('f', true))
  const [payroll, setPayroll] = useKept('l', () => init.bool('l', true))
  const [yearEnd, setYearEnd] = useKept('r', () => init.bool('r', true))
  const [api, setApi] = useKept('g', () => init.bool('g', true))
  const [skatteverket, setSkatteverket] = useKept('s', () => init.bool('s', true))
  const [stripe, setStripe] = useKept('p', () => init.bool('p', true))
  const [shop, setShop] = useKept('w', () => init.bool('w', false))
  const [tx, setTx] = useKept('t', () => init.num('t', 300), { ok: isCount })
  const [shown, setShown] = useKept<Set<string>>('visas', () => new Set(OTHERS.map((s) => s.id)))
  const [open, setOpen] = useKept<string | null>('öppen', null, { ok: (v) => v === null || (typeof v === 'string' && SYSTEMS.some((x) => x.id === v)) })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (payrollSeats > users) setPayrollSeats(users)
  }, [users, payrollSeats])

  const inputs: Inputs = useMemo(
    () => ({ users, payrollSeats, employees, vouchers, receipts, inbound, outbound, invoicing, payroll, yearEnd, skatteverket, stripe, shop, api, tx }),
    [users, payrollSeats, employees, vouchers, receipts, inbound, outbound, invoicing, payroll, yearEnd, skatteverket, stripe, shop, api, tx],
  )

  const rows = useMemo(
    () =>
      SYSTEMS.filter((s) => s.us || shown.has(s.id))
        .map((s) => {
          const monthly = monthlyOf(s, inputs)
          const annual = yearlyOf(s, inputs)
          return { s, monthly, annual, year: monthly * 12 + annual, lines: s.lines(inputs) }
        })
        .sort((a, b) => a.year - b.year),
    [inputs, shown],
  )
  const maxYear = Math.max(...rows.map((r) => r.year), 1)
  const done = step >= STEPS.length

  const query = useMemo(() => {
    const q = new URLSearchParams()
    const all: Record<string, number | boolean> = { u: users, a: payrollSeats, e: employees, v: vouchers, k: receipts, i: inbound, o: outbound, t: tx, f: invoicing, l: payroll, r: yearEnd, g: api, s: skatteverket, p: stripe, w: shop }
    for (const [k, v] of Object.entries(all)) q.set(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v))
    return q.toString()
  }, [users, payrollSeats, employees, vouchers, receipts, inbound, outbound, tx, invoicing, payroll, yearEnd, api, skatteverket, stripe, shop])

  useEffect(() => {
    if (!done) return
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?${query}`)
  }, [done, query])

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2200)
    return () => clearTimeout(t)
  }, [copied])

  const next = useCallback(() => setStep((s) => Math.min(STEPS.length, s + 1)), [])
  const back = useCallback(() => setStep((s) => Math.max(0, s - 1)), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(el.tagName)) return
      // Claimed first (capture), so Enter steps on here instead of starting sign up (StartButton).
      if (e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault()
        next()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        back()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [next, back])

  const copy = () => {
    const url = `${window.location.origin}${window.location.pathname}?${query}`
    copyText(url).then((ok) => ok && setCopied(true))
  }

  const ours = rows.find((r) => r.s.us)!
  const cheapestOther = rows.filter((r) => !r.s.us).sort((a, b) => a.monthly - b.monthly)[0]

  return (
    <div>
      {/* The steps wrap on a phone: 20 px between their rows there, so each one's 40 px area (.tap) stays its own. */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line pb-4 pointer-coarse:gap-y-5">
        {STEPS.map((name, k) => {
          const state = done || k < step ? 'past' : k === step ? 'now' : 'next'
          return (
            <button
              key={name}
              type="button"
              disabled={state === 'next'}
              onClick={() => setStep(k)}
              className={`tap text-[13px] font-medium transition-colors ${state === 'now' ? 'text-ink' : state === 'past' ? 'text-muted hover:text-ink' : 'cursor-default text-muted/50'}`}
            >
              <span className="tabular-nums">{k + 1}</span> {name}
            </button>
          )
        })}
        {done && <span className="ml-auto text-[13px] font-medium">Resultat</span>}
      </div>
      <div className="-mt-px h-px w-full" aria-hidden>
        <div className="h-px bg-ink transition-[width] duration-500 ease-out" style={{ width: `${(Math.min(step, STEPS.length) / STEPS.length) * 100}%` }} />
      </div>

      {!done && (
        <div key={step} className="rise mt-10 grid grid-cols-1 gap-x-12 gap-y-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-[13px] font-medium tabular-nums text-muted">Fråga {step + 1} av {STEPS.length}</p>
            <h2 className="serif mt-4 max-w-[16ch] h-display-lg">{QUESTIONS[step]}</h2>
            <p className="mt-5 max-w-[40ch] text-[15.5px] leading-[1.6] text-muted">{WHY[step]}</p>
          </div>
          <div className="lg:col-span-7">
            {step === 0 && (
              <div className="border-t border-line">
                <Slider label="Användare som ska in i systemet" value={users} set={setUsers} min={1} max={15} unit="st" />
                <Slider label="Av dem sköter lön och bokslut" value={payrollSeats} set={setPayrollSeats} min={1} max={Math.max(1, users)} unit="st" />
                <Slider label="Anställda som får lön" value={employees} set={setEmployees} min={0} max={30} unit="st" />
              </div>
            )}
            {step === 1 && (
              <div className="border-t border-line">
                <Slider label="Verifikat i månaden" value={vouchers} set={setVouchers} min={0} max={1200} step={20} unit="st" />
                <Slider label="Kvitton i månaden" value={receipts} set={setReceipts} min={0} max={300} step={5} unit="st" />
                <Slider label="E-fakturor ni tar emot" value={inbound} set={setInbound} min={0} max={300} step={5} unit="st/mån" />
                <Slider label="E-fakturor ni skickar" value={outbound} set={setOutbound} min={0} max={300} step={5} unit="st/mån" />
              </div>
            )}
            {step === 2 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Choice label="Fakturering" hint="Fakturor till kunder, och påminnelser." on={invoicing} toggle={() => setInvoicing((v) => !v)} />
                <Choice label="Lön" hint="Lönekörningar och lönebesked." on={payroll} toggle={() => setPayroll((v) => !v)} />
              </div>
            )}
            {step === 3 && (
              <div role="radiogroup" aria-label="Gör ni årsredovisningen i systemet?" className="grid grid-cols-1 gap-3">
                <Choice
                  radio
                  label="Ja, årsredovisningen görs i systemet"
                  hint="Med noter och fastställelseintyg, som ni skriver under på papper. Räknas som en årskostnad, inte som en del av månadspriset."
                  on={yearEnd}
                  toggle={() => setYearEnd(true)}
                />
                <Choice radio label="Nej, byrån eller revisorn gör den" hint="Då räknar vi bara på den löpande bokföringen." on={!yearEnd} toggle={() => setYearEnd(false)} />
              </div>
            )}
            {step === 4 && (
              <div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Choice label="Skatteverket" hint="Moms, AGI och skattekontot." on={skatteverket} toggle={() => setSkatteverket((v) => !v)} />
                  <Choice label="Stripe" hint="Kortbetalning på fakturan." on={stripe} toggle={() => setStripe((v) => !v)} />
                  <Choice label="Webbutik" hint="Shopify, WooCommerce och liknande." on={shop} toggle={() => setShop((v) => !v)} />
                  <Choice label="Egna system via API" hint="Något ni byggt själva, eller n8n och Make." on={api} toggle={() => setApi((v) => !v)} />
                </div>
                {(stripe || shop) && (
                  <div className="mt-6 border-t border-line">
                    <Slider label="Transaktioner genom kopplingen" value={tx} set={setTx} min={0} max={6000} step={50} unit="st/mån" />
                    <p className="max-w-[52ch] pt-3 text-[13.5px] leading-[1.55] text-muted">
                      Hos Fortnox kostar Stripe- och butikskopplingarna olika mycket beroende på antal transaktioner. Upp till tio är gratis, sedan 295, 495, 895 och 1095 kr i månaden.
                    </p>
                  </div>
                )}
              </div>
            )}
            {step === 5 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {OTHERS.map((s) => (
                  <Choice
                    key={s.id}
                    label={s.name}
                    hint={s.users}
                    on={shown.has(s.id)}
                    toggle={() =>
                      setShown((prev) => {
                        const n = new Set(prev)
                        if (n.has(s.id)) n.delete(s.id)
                        else n.add(s.id)
                        return n
                      })
                    }
                  />
                ))}
              </div>
            )}

            <div className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-4">
              {step > 0 && <LightButton onClick={back}>Tillbaka</LightButton>}
              <DarkButton onClick={next}>
                {step === STEPS.length - 1 ? 'Visa resultatet' : 'Nästa'}
                <Chevron />
              </DarkButton>
              <p className="ml-auto text-right">
                <span className="block text-[13px] font-medium text-muted">Så här långt</span>
                <span className="mt-0.5 block text-[15px] font-medium tabular-nums">
                  {fmt(ours.monthly)} kr<span className="text-[11px] text-muted"> mot </span>
                  {fmt(cheapestOther?.monthly ?? 0)} kr
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      {done && (
        <div className="rise mt-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between">
            <div>
              <p className="text-[13px] font-medium text-muted">Kostnad, billigast först</p>
              <p className="mt-3 max-w-[58ch] text-[15px] text-ink-2">
                {users} användare, {employees} anställda, {num(vouchers)} verifikat i månaden
                {yearEnd ? ', årsredovisningen i systemet' : ', årsredovisningen hos byrån'}
                {stripe || shop ? `, ${num(tx)} transaktioner genom kopplingen` : ''}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <LightButton onClick={() => setStep(0)}>Ändra svaren</LightButton>
              <LightButton onClick={copy}>{copied ? 'Länken är kopierad' : 'Kopiera länk'}</LightButton>
            </div>
          </div>

          <Recommendation rows={rows} />

          <div className="-mx-2 mt-10 sm:mx-0">
            <CostChart inputs={inputs} shown={shown} users={users} setUsers={setUsers} />
          </div>

          <ul className="mt-14 border-t border-line">
            {rows.map(({ s, monthly, annual, year, lines }, k) => {
              const isOpen = open === s.id
              return (
                <li key={s.id} className="border-b border-line">
                  <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.id)} className="group w-full py-5 text-left">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                      <span className={`text-[16px] ${s.us ? 'font-medium' : ''}`}>
                        {s.name}
                        {s.flat && (
                          <span className="ml-2.5 hidden rounded-full border border-line bg-white px-2 py-0.5 text-[11.5px] font-medium text-muted sm:inline">Fast pris per bolag</span>
                        )}
                      </span>
                      <span className="text-left sm:text-right">
                        <span className="block text-[17px] font-medium tabular-nums">
                          <CountUp value={monthly} />
                          <span className="ml-1.5 text-[11px] text-muted">kr/mån</span>
                        </span>
                        <span className="mt-0.5 block text-[12.5px] leading-[1.45] tabular-nums text-muted">
                          {annual > 0 && (
                            <span className="whitespace-nowrap">
                              + {fmt(annual)} kr/år<span className="mx-1.5 opacity-40">·</span>
                            </span>
                          )}
                          <span className="whitespace-nowrap">{fmt(year)} kr första året</span>
                        </span>
                      </span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-black/5">
                      <div
                        className={`h-2 rounded-full transition-[width] duration-700 ease-out ${s.us ? 'bg-accent' : 'bg-ink/35 group-hover:bg-ink/55'}`}
                        style={{ width: `${Math.max(2, (year / maxYear) * 100)}%`, transitionDelay: `${k * 70}ms` }}
                      />
                    </div>
                    <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                      <span className="text-[13px] leading-[1.45] text-muted">{s.users}</span>
                      <span className="shrink-0 text-[12.5px] font-medium text-muted group-hover:text-ink">{isOpen ? 'Dölj raderna' : 'Visa raderna'}</span>
                    </div>
                  </button>
                  {isOpen && (
                    <div className="-mt-1 pb-6">
                      <ul className="border-t border-line">
                        {lines.map((l, n) => (
                          <li key={`${l.label}-${n}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 border-b border-line/60 py-2.5">
                            <span className="text-[14px]">
                              {l.label}
                              <span className="ml-2 text-[12.5px] text-muted">{l.detail}</span>
                            </span>
                            <span className="shrink-0 text-[13.5px] font-medium tabular-nums">
                              {fmt(l.amount)}
                              <span className="ml-1 text-[11px] text-muted">{l.yearly ? '/år' : '/mån'}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 space-y-1.5 text-[13px] leading-[1.55] text-muted">
                        <p>
                          <span className="text-ink-2">Summa:</span> {fmt(monthly)} kr i månaden
                          {annual > 0 && <> plus {fmt(annual)} kr en gång om året</>}, totalt {fmt(year)} kr på ett år.
                        </p>
                        <p>
                          <span className="text-ink-2">Moms:</span> {s.vat}{' '}
                          {s.source.startsWith('/') ? (
                            <Link href={s.source} className="underline underline-offset-4 hover:text-ink">Prislista</Link>
                          ) : (
                            <a href={s.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-ink">Prislista</a>
                          )}{' '}
                          från {s.read}.
                        </p>
                        <p>
                          <span className="text-ink-2">Ingår:</span>{' '}
                          {(Object.keys(CAP_NAMES) as CapKey[])
                            .filter((c) => s.caps[c] === 'ingar')
                            .map((c) => CAP_NAMES[c])
                            .join(', ') || 'inget av det vi jämför'}
                          .
                        </p>
                        {(Object.keys(CAP_NAMES) as CapKey[]).some((c) => s.caps[c] === 'intehar') && (
                          <p>
                            <span className="text-ink-2">Finns inte här än:</span>{' '}
                            {svList((Object.keys(CAP_NAMES) as CapKey[]).filter((c) => s.caps[c] === 'intehar').map((c) => CAP_NAMES[c]))}.
                          </p>
                        )}
                        {s.notCounted.length > 0 && (
                          <p>
                            <span className="text-ink-2">Inte med i summan:</span> {s.notCounted.join('. ')}.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

type Row = { s: System; monthly: number; annual: number; year: number; lines: Line[] }

function Recommendation({ rows }: { rows: Row[] }) {
  const best = rows[0]
  const ours = rows.find((r) => r.s.us)!
  const runnerUp = rows.find((r) => r !== best)
  const keys = Object.keys(CAP_NAMES) as CapKey[]
  const weHaveMore = keys.filter((c) => ours.s.caps[c] === 'ingar' && best.s.caps[c] !== 'ingar')
  const theyHaveMore = keys.filter(
    (c) => ours.s.caps[c] !== 'ingar' && rows.some((r) => !r.s.us && r.s.caps[c] !== 'ejpub' && r.s.caps[c] !== 'tillagg'),
  )
  // What the person chose that is not here yet, beyond the parts compared above (Stripe, Peppol): said
  // once, so "billigast" is never read as having them.
  const named = new Set(theyHaveMore.map((c) => CAP_NAMES[c]))
  const chosenNotHere = ours.lines.flatMap((l) => (l.notHere && !named.has(l.notHere) ? [l.notHere] : []))
  const diff = Math.round(ours.year - best.year)
  return (
    <div className="mt-10 rounded-2xl border border-line bg-[#fbfaf8] p-6 sm:p-8">
      <p className="text-[13px] font-medium text-muted">Vårt förslag</p>
      <h3 className="serif mt-4 max-w-[24ch] text-[clamp(26px,3vw,32px)] leading-[1.1] tracking-[-0.012em]">
        {best.s.us ? 'Med era svar är vi billigast.' : `Med era svar är ${best.s.name} billigast.`}
      </h3>
      <p className="mt-5 max-w-[62ch] text-[17px] leading-[1.55] text-ink-2">
        {fmt(best.monthly)} kr i månaden{best.annual > 0 ? ` plus ${fmt(best.annual)} kr om året` : ''}, alltså {fmt(best.year)} kr på ett helt år.
        {best.s.us && runnerUp ? ` Näst billigast är ${runnerUp.s.name}, med ${fmt(runnerUp.year)} kr om året.` : ''}
        {!best.s.us ? ` Vi kostar ${fmt(ours.year)} kr om året, ${fmt(Math.abs(diff))} kr ${diff > 0 ? 'mer' : 'mindre'}.` : ''}
      </p>
      {!best.s.us && weHaveMore.length > 0 && (
        <p className="mt-3 max-w-[62ch] text-[15.5px] leading-[1.6] text-ink-2">
          Skillnaden sitter i vad som ingår. Hos oss ingår {weHaveMore.map((c) => CAP_NAMES[c]).join(', ')}. Hos {best.s.name} kostar det extra eller köps av ett annat
          företag. Räkna med det innan ni byter.
        </p>
      )}
      {theyHaveMore.length > 0 && (
        <p className="mt-3 max-w-[62ch] text-[15.5px] leading-[1.6] text-ink-2">
          Åt andra hållet har de valda systemen {svList(theyHaveMore.map((c) => CAP_NAMES[c]))}, och det{' '}
          {theyHaveMore.every((c) => ours.s.caps[c] === 'intehar') ? 'finns inte här än' : 'har inte vi'}.
        </p>
      )}
      {chosenNotHere.length > 0 && (
        <p className="mt-3 max-w-[62ch] text-[15.5px] leading-[1.6] text-ink-2">
          {(([h, ...t]) => h.toUpperCase() + t.join(''))(svList(chosenNotHere))}, som ni valde, finns inte här än och är inte med i vår summa.
        </p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

/** Section head: serif heading on the left, one sentence on the right, as our
 *  SectionHead (its sentence may carry links): side by side from 900 px, as theirs, stacked below. */
function Head({ title, side }: { title: string; side?: ReactNode }) {
  return (
    <div className={side ? 'min-[900px]:grid min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] min-[900px]:items-end min-[900px]:gap-16' : ''}>
      <div>
        <h2 className="serif max-w-[20ch] h-headline text-balance">{title}</h2>
      </div>
      {side && <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.5] text-muted min-[900px]:mt-0">{side}</p>}
    </div>
  )
}

const HIDDEN_COSTS = [
  {
    t: 'Ofta betalar man per person',
    d: 'Fortnox vill ha en licens per användare och program. Spiris tar 199 kr per extra administratör, lika mycket som deras billigaste abonnemang. Bokio tar 49 kr. Hos SpeedLedger och oss kostar det inget.',
  },
  {
    t: 'Avgifter utöver månadspriset',
    d: 'Fortnox lägger Access ovanpå allt, 9 till 199 kr efter antal verifikat. Sedan per styck: 4,90 kr per kvitto, 4,90 kr per e-faktura in, 3 kr per e-faktura ut, 25 kr per lön (29 kr från 1 januari 2027). Stripe kostar för sig: 0 till 1095 kr hos Fortnox, 199 till 399 kr via en fristående koppling hos de andra.',
  },
  {
    t: 'Årsredovisningen kostar extra',
    d: 'Bokio och SpeedLedger skickar dig till Årsredovisning Online, 1795 kr. Spiris tar 1896 kr om året, Lundify 990 kr. Fortnox tar 1799 kr för Årsredovisning Enkel, eller 399 kr per person och månad för Bokslut & Skatt. Hos oss ingår den. Inlämningen till Bolagsverket finns inte här än, så den skickas in på papper.',
  },
]

export default function Priskalkylator() {
  return (
    <main>
      <section className="pb-10 pt-16 md:pb-12 md:pt-20 lg:pt-24">
        <Container className="text-center">
          <h1 className="serif mx-auto max-w-[20ch] h-display-xxl text-balance">Vilket ekonomisystem blir billigast för er?</h1>
          <p className="mx-auto mt-6 max-w-[46ch] text-[18px] leading-[1.55] text-muted">
            Svara på sex frågor. Sedan räknar vi på sex system, med priser från deras egna prislistor.
          </p>
        </Container>
      </section>

      <section className="pb-16 md:pb-20">
        <Container>
          <div className="min-h-[520px] rounded-[18px] border border-line bg-white p-6 shadow-[0_1px_2px_rgb(26_20_16/0.04),0_18px_40px_-28px_rgb(26_20_16/0.22)] sm:p-8 lg:p-10">
            <Calculator />
          </div>
        </Container>
      </section>

      <section className="pt-[72px] lg:pt-20">
        <Container>
          <Head title="Inget av det här står på prislappen." />
          <ul className="mt-10 grid grid-cols-1 gap-3 lg:grid-cols-3">
            {HIDDEN_COSTS.map((c) => (
              <li key={c.t} className="rounded-[18px] border border-line bg-[#fbfaf8] p-6 sm:p-7">
                <h3 className="serif text-balance text-[20px] leading-[1.05] tracking-[-0.01em]">{c.t}</h3>
                <p className="mt-3 text-[15px] leading-[1.6] text-muted">{c.d}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="pb-[72px] pt-36 lg:pb-24 lg:pt-44">
        <Container>
          <Head title="Räkna gärna själv." side="Varje pris är taget ur leverantörens egen prislista, med datum på varje rad." />
          <ul className="mt-10 rounded-[18px] border border-line bg-white px-6 sm:px-8">
            {SYSTEMS.map((s) => (
              <li key={s.id} className="grid grid-cols-1 gap-x-6 gap-y-1.5 border-b border-line py-4 last:border-b-0 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <span className="text-[15px] font-medium">{s.name}</span>
                </div>
                <div className="sm:col-span-9">
                  <p className="text-[14px] leading-[1.55] text-ink-2">{s.model}</p>
                  <p className="mt-1 text-[13px] text-muted">
                    {s.vat} {!s.us && <>Läst {s.read}. </>}
                    {s.source.startsWith('/') ? (
                      <Link href={s.source} className="underline underline-offset-4 hover:text-ink">{s.sourceLabel}</Link>
                    ) : (
                      <a href={s.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-ink">{s.sourceLabel}</a>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-8 max-w-[72ch] space-y-3 text-[15px] leading-[1.6] text-ink-2">
            <p>
              Leverantörerna paketerar på olika sätt, så en jämförelse blir aldrig helt exakt. Vi räknar varje prismodell så som den ser ut, och för varje
              leverantör står det i kalkylatorn vad som inte är med. När ett pris inte publiceras, som vad en extra användare kostar hos Lundify, väljer vi det
              billigaste rimliga alternativet till deras fördel.
            </p>
            <p>
              Stripe får en egen rad. Det är bara Fortnox som säljer en egen koppling, så för de andra räknar vi med den billigaste fristående tjänsten som
              fungerar med systemet. Priserna kommer från{' '}
              {STRIPE_APPS.map((a, k) => (
                <span key={a.name}>
                  <a href={a.url} target="_blank" rel="noopener noreferrer" className="link text-ink">{a.name}</a>
                  {k === STRIPE_APPS.length - 2 ? ' och ' : k < STRIPE_APPS.length - 2 ? ', ' : ''}
                </span>
              ))}
              . Finns ingen sådan tjänst för ett system lägger vi inte till något.
            </p>
            <p>SpeedLedger tar inte heller betalt per användare.</p>
            <p>
              Räkna på era egna siffror och be om offert innan ni byter. Har vi räknat fel,{' '}
              <Link href="/faq" className="link text-ink">hör av er</Link>, så rättar vi det.
            </p>
          </div>
        </Container>
      </section>

      <section data-section-theme="dark" className="bg-ink py-32 text-paper md:py-40 lg:py-48" aria-labelledby="kalkyl-slut">
        <div className="site-container">
          <div className="mx-auto max-w-[64ch] text-center">
            <h2 id="kalkyl-slut" className="h-headline">Räkna på bokföringen i ert bolag.</h2>
            <p className="mx-auto mt-8 max-w-[52ch] text-[18px] leading-[1.65] text-panel-muted">En kvart med delad skärm.</p>
            <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
              <Link href="/boka?fran=priskalkylator" className="btn-on-warm">
                Boka ett samtal
                <Chevron />
              </Link>
              <Link href="/priser" className="btn-ghost-dark">Se våra priser</Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

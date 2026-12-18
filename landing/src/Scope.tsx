import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import './styles/scope.css'
import { Link, PauseButton, Pil, num } from './ui'
import { useKept, indexBelow } from './keepState'

// "Allt i ekonomin på ett ställe", as theirs since 17 Dec: every part of the system as a tab, each
// with a picture of its own on a coloured ground. The tabs move on by themselves (a line under the
// chosen one fills in 4.2 s) while the section is on screen, stop under the pointer, and stop for
// good once a person picks one or presses the pause button. Only what runs here is shown: files to
// hand in where the original files with BankID, and no signing service.

type Mod = { name: string; text: string; ground: 0 | 1 | 2 | 3; picture: () => ReactNode }

const at = (i: number) => ({ '--i': i }) as CSSProperties

function Tick({ className = 'sc-tick' }: { className?: string }) {
  return (
    <span className={className} aria-hidden>
      <svg viewBox="0 0 16 16"><path d="M3.8 8.4l2.7 2.7 5.7-6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  )
}

/** A white card in a picture. */
function Sheet({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <div className={`sc-sheet ${className}`} style={style}>{children}</div>
}

/** A line with a name and an amount, as in a statement. */
function Line({ name, amount, i, strong = false, tone }: { name: ReactNode; amount: ReactNode; i: number; strong?: boolean; tone?: 'green' | 'muted' }) {
  return (
    <p className="sc-line sc-in" data-strong={strong ? '1' : undefined} data-tone={tone} style={at(i)}>
      <span>{name}</span>
      <span className="sc-num">{amount}</span>
    </p>
  )
}

/** The note that comes up once the work is done. */
function Done({ children, i = 6 }: { children: ReactNode; i?: number }) {
  return (
    <p className="sc-done" style={at(i)}>
      <Tick className="sc-done-tick" />
      {children}
    </p>
  )
}

const kr = (n: number) => `${n < 0 ? '−' : ''}${num(Math.abs(n))} kr`

const CLAUDE = (
  <span className="sc-claude" aria-hidden>
    <svg viewBox="0 0 16 16"><path d="M8 1.9v12.2M1.9 8h12.2M3.7 3.7l8.6 8.6M12.3 3.7l-8.6 8.6" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" /></svg>
  </span>
)

function Bokforing() {
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,362px)]">
        <p className="sc-kicker sc-in" style={at(0)}>{CLAUDE}Förslag från Claude</p>
        <p className="sc-title sc-in" style={at(1)}><span>Programvaror, december</span><span className="sc-num">1262,50</span></p>
        <p className="sc-head sc-in" style={at(2)}><span>Konto</span><span>Debet</span><span>Kredit</span></p>
        {[
          ['5420 Programvaror', '1010,00', ''],
          ['2641 Ingående moms', '252,50', ''],
          ['1930 Företagskonto', '', '1262,50'],
        ].map(([a, d, k], i) => (
          <p key={a} className="sc-row3 sc-in" style={at(3 + i)}><span>{a}</span><span className="sc-num">{d}</span><span className="sc-num">{k}</span></p>
        ))}
        <p className="sc-buttons sc-in" style={at(6)}>
          <span className="sc-btn">Avvisa</span>
          <span className="sc-btn sc-btn-ink sc-press">Godkänn</span>
        </p>
      </Sheet>
      <p className="sc-badge"><Tick className="sc-done-tick" />Verifikat A74</p>
    </div>
  )
}

function Kvitton() {
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,330px)]">
        <p className="sc-kicker sc-in" style={at(0)}><span className="sc-mark">b</span>Kvitto från mobilen<span className="ml-auto">12:41</span></p>
        <div className="sc-receipt sc-in" style={at(1)} aria-hidden>
          <p className="sc-receipt-shop">Kafé Linnea</p>
          <span /><span /><span className="w-1/2" />
          <p className="sc-receipt-sum"><span>Totalt</span><span>486,00</span></p>
        </div>
        <p className="sc-match sc-in" style={at(3)}>
          <span className="sc-match-text"><span className="sc-small">Köpet på kontoutdraget</span>Kortköp 17 dec</span>
          <span className="sc-num">−486,00 kr</span>
        </p>
        <Done i={5}>Kopplat till köpet</Done>
      </Sheet>
    </div>
  )
}

function Avstamning() {
  const rows: [string, string, boolean][] = [
    ['Vinterljus AB', '+18,750', true],
    ['Serverhallen Norr AB', '−12,400', true],
    ['Kafé Linnea', '−486', true],
    ['Lokalhyra december', '−9200', true],
    ['Okänd insättning', '+1240', false],
  ]
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,380px)]">
        <p className="sc-head sc-head-2 sc-in" style={at(0)}><span>Banken</span><span>Bokföringen</span></p>
        {rows.map(([name, amount, ok], i) => (
          <p key={name} className="sc-recon sc-in" data-ok={ok ? '1' : undefined} style={at(1 + i)}>
            <span className="sc-recon-name">{name}</span>
            <span className="sc-num">{amount}</span>
            <span className="sc-recon-mark" aria-hidden>{ok ? <Tick className="sc-mini-tick" /> : <span className="sc-mini-warn">!</span>}</span>
            <span className="sc-num">{ok ? amount : '–'}</span>
          </p>
        ))}
        <p className="sc-chips sc-in" style={at(7)}>
          <span className="sc-chip" data-tone="green">4 stämmer</span>
          <span className="sc-chip" data-tone="amber">1 att titta på</span>
        </p>
      </Sheet>
    </div>
  )
}

function Faktura() {
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,340px)]">
        <p className="sc-title sc-in" style={at(0)}><span>Faktura 2046</span><span className="sc-small">Ditt Bolag AB</span></p>
        <p className="sc-small sc-in" style={at(1)}>Till Vinterljus AB</p>
        <div className="sc-rule" />
        <Line i={2} name="Utveckling, 12 tim" amount={kr(15000)} />
        <Line i={3} name="Moms 25 %" amount={kr(3750)} />
        <Line i={4} name="Att betala" amount={kr(18750)} strong />
        <p className="sc-small sc-in" style={at(5)}>Förfaller 17 dec 2026</p>
        <p className="sc-match sc-in" style={at(7)}>
          <span className="sc-match-text"><span className="sc-small">Banken, 15 dec</span>Vinterljus AB</span>
          <span className="sc-num" data-tone="green">+{kr(18750)}</span>
        </p>
        <Done i={8}>Betald, och bokförd</Done>
      </Sheet>
    </div>
  )
}

function Attest() {
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,340px)]">
        <p className="sc-kicker sc-in" style={at(0)}>Leverantörsfaktura</p>
        <p className="sc-title sc-in" style={at(1)}><span>Serverhallen Norr AB</span><span className="sc-num">{kr(12400)}</span></p>
        <Line i={2} name="Konto 5420 Programvaror" amount={kr(9920)} tone="muted" />
        <Line i={3} name="Ingående moms 25 %" amount={kr(2480)} tone="muted" />
        <div className="sc-rule" />
        <p className="sc-person sc-in" style={at(4)}>
          <span className="sc-avatar">AL</span>
          <span className="sc-person-text"><span>Alva Lind</span><span className="sc-small">Attesterar inköp över {kr(10000)}</span></span>
        </p>
        <Done i={6}>Attesterad, redo att betalas</Done>
      </Sheet>
    </div>
  )
}

function Betalningar() {
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,340px)]">
        <p className="sc-title sc-in" style={at(0)}><span>3 betalningar</span><span className="sc-num">{kr(12867)}</span></p>
        <Line i={1} name="Serverhallen Norr AB" amount={kr(12400)} tone="muted" />
        <Line i={2} name="Kontorsgrossisten" amount={kr(299)} tone="muted" />
        <Line i={3} name="Kafé Linnea" amount={kr(168)} tone="muted" />
        <p className="sc-file sc-in" style={at(5)}>
          <span className="sc-file-icon" aria-hidden>
            <svg viewBox="0 0 16 16"><path d="M4 1.8h5.2L12 4.6v9.6H4zM9 1.8v3h3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>
          </span>
          <span className="sc-person-text"><span>Betalfil till banken</span><span className="sc-small">Laddas upp och signeras i internetbanken</span></span>
        </p>
        <Done i={7}>Betalfilen klar</Done>
      </Sheet>
    </div>
  )
}

function Lon() {
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,330px)]">
        <p className="sc-kicker sc-in" style={at(0)}>Lönebesked, november</p>
        <p className="sc-title sc-in" style={at(1)}><span>Noor Ek</span></p>
        <Line i={2} name="Bruttolön" amount={kr(42000)} />
        <Line i={3} name="Preliminär skatt" amount={kr(-9870)} />
        <div className="sc-rule" />
        <Line i={4} name="Utbetalt 25 nov" amount={kr(32130)} strong />
        <Done i={6}>AGI-filen klar att lämna in</Done>
      </Sheet>
    </div>
  )
}

function Moms() {
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,330px)]">
        <p className="sc-kicker sc-in" style={at(0)}>Momsdeklaration, okt–dec</p>
        <Line i={1} name="Utgående moms" amount={kr(60450)} />
        <Line i={2} name="Ingående moms" amount={kr(-12240)} />
        <div className="sc-rule" />
        <Line i={3} name="Moms att betala" amount={kr(48210)} strong />
        <p className="sc-small sc-in" style={at(4)}>Ruta 49, ur bokföringen</p>
        <Done i={6}>Klar att lämna in hos Skatteverket</Done>
      </Sheet>
    </div>
  )
}

function Arsredovisning() {
  return (
    <div className="sc-stage">
      <div className="sc-doc sc-in" style={at(0)}>
        <span className="sc-doc-back" aria-hidden />
        <Sheet className="sc-doc-front">
          <p className="sc-doc-kicker">Ditt Bolag AB</p>
          <p className="sc-doc-title">Årsredovisning</p>
          <p className="sc-doc-year">2026</p>
          <span className="sc-doc-lines" aria-hidden><span /><span /><span /><span className="w-2/3" /></span>
        </Sheet>
      </div>
      <Done i={4}>Klar att skriva under</Done>
    </div>
  )
}

const BARS = [38, 52, 44, 61, 57, 70, 48, 66, 74, 69, 81, 77]

function Rapporter() {
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,380px)]">
        <p className="sc-kicker sc-in" style={at(0)}>Resultat per månad, 2026</p>
        <div className="sc-bars sc-in" style={at(1)} aria-hidden>
          {BARS.map((h, i) => (
            <span key={i} style={{ height: `${h}%`, '--i': i } as CSSProperties} />
          ))}
        </div>
        <div className="sc-kpis sc-in" style={at(3)}>
          <p><span className="sc-small">Intäkter</span>{kr(645000)}</p>
          <p><span className="sc-small">Resultat</span>96 tkr</p>
          <p><span className="sc-small">Kassa</span>{kr(412600)}</p>
        </div>
      </Sheet>
    </div>
  )
}

function Aktiebok() {
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,340px)]">
        <p className="sc-kicker sc-in" style={at(0)}>Aktiebok, 1000 aktier</p>
        <div className="sc-owners sc-in" style={at(1)}>
          <svg viewBox="0 0 36 36" className="sc-donut" aria-hidden>
            <circle cx="18" cy="18" r="14" fill="none" stroke="#e0cd9f" strokeWidth="6" />
            <circle cx="18" cy="18" r="14" fill="none" stroke="#1a1410" strokeWidth="6" strokeDasharray="52.8 88" transform="rotate(-90 18 18)" />
          </svg>
          <ul>
            <li><span className="sc-dot" style={{ background: '#1a1410' }} />Alva Lind<span className="sc-num ml-auto">60 %</span></li>
            <li><span className="sc-dot" style={{ background: '#e0cd9f' }} />Noor Ek<span className="sc-num ml-auto">40 %</span></li>
          </ul>
        </div>
        <p className="sc-file sc-in" style={at(3)}>
          <span className="sc-file-icon" aria-hidden>
            <svg viewBox="0 0 16 16"><path d="M4 1.8h5.2L12 4.6v9.6H4zM9 1.8v3h3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>
          </span>
          <span className="sc-person-text"><span>Protokoll, årsstämma 2026</span><span className="sc-small">Pdf att skriva under</span></span>
        </p>
      </Sheet>
    </div>
  )
}

function Koncern() {
  return (
    <div className="sc-stage">
      <div className="sc-tree">
        <Sheet className="sc-node sc-in" style={at(0)}><span className="sc-mark">H</span>Ditt Holding AB</Sheet>
        <span className="sc-tree-lines sc-in" style={at(1)} aria-hidden />
        <div className="sc-tree-row">
          <Sheet className="sc-node sc-in" style={at(2)}><span className="sc-mark" data-tone="navy">DB</span><span>Ditt Bolag AB<span className="sc-small">100 %</span></span></Sheet>
          <Sheet className="sc-node sc-in" style={at(3)}><span className="sc-mark" data-tone="green">F</span><span>Fjärdingen AB<span className="sc-small">60 %</span></span></Sheet>
        </div>
      </div>
    </div>
  )
}

function K10() {
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,330px)]">
        <p className="sc-kicker sc-in" style={at(0)}>Underlag till K10, Alva Lind</p>
        <Line i={1} name="Gränsbelopp 2026" amount={kr(322400)} />
        <Line i={2} name="Utdelning" amount={kr(200000)} />
        <div className="sc-rule" />
        <Line i={3} name="Sparat till nästa år" amount={kr(122400)} strong />
        <p className="sc-file sc-in" style={at(5)}>
          <span className="sc-file-icon" aria-hidden>SRU</span>
          <span className="sc-person-text"><span>Fil till deklarationen</span><span className="sc-small">Lämnas in hos Skatteverket</span></span>
        </p>
      </Sheet>
    </div>
  )
}

function Arkiv() {
  const files: [string, string][] = [
    ['SIE-fil', 'Hela årets verifikat'],
    ['Rapporter', 'Resultat- och balansräkning'],
    ['Underlag', 'Kvitton och fakturor som pdf'],
    ['Behandlingshistorik', 'Vem som gjorde vad, och när'],
  ]
  return (
    <div className="sc-stage">
      <Sheet className="w-[min(100%,340px)]">
        <p className="sc-title sc-in" style={at(0)}><span>Bokföring 2026.zip</span><span className="sc-small">Ditt Bolag AB</span></p>
        {files.map(([a, b], i) => (
          <p key={a} className="sc-file sc-in" style={at(1 + i)}>
            <span className="sc-file-icon" aria-hidden>
              <svg viewBox="0 0 16 16"><path d="M4 1.8h5.2L12 4.6v9.6H4zM9 1.8v3h3" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>
            </span>
            <span className="sc-person-text"><span>{a}</span><span className="sc-small">{b}</span></span>
          </p>
        ))}
        <Done i={6}>Hämtat, utan kostnad</Done>
      </Sheet>
    </div>
  )
}

export const SCOPE: Mod[] = [
  { name: 'Bokföring', text: 'Agenterna lägger fram förslag och ni säger ja. Varje verifikat numreras och sparas med underlag och historik.', ground: 0, picture: Bokforing },
  { name: 'Kvitton och underlag', text: 'Fota kvittot eller ladda upp pdf:en. Det paras ihop med rätt köp på kontoutdraget.', ground: 0, picture: Kvitton },
  { name: 'Bankavstämning', text: 'Bankens rader ställs mot bokföringen, och det som skiljer syns direkt.', ground: 0, picture: Avstamning },
  { name: 'Fakturor och offerter', text: 'Gör offerten till en faktura och få betalningen matchad när den syns på kontot.', ground: 2, picture: Faktura },
  { name: 'Leverantörsfakturor och attest', text: 'Fakturan registreras och rätt person attesterar innan den betalas.', ground: 2, picture: Attest },
  { name: 'Betalningar', text: 'Fakturorna som ska betalas samlas i en betalfil som ni signerar i banken.', ground: 2, picture: Betalningar },
  { name: 'Lön och AGI', text: 'Lönen räknas ut, lönebeskeden blir pdf och AGI-filen är klar att lämna in.', ground: 1, picture: Lon },
  { name: 'Moms', text: 'Rutorna räknas fram ur bokföringen, klara att lämna in hos Skatteverket.', ground: 1, picture: Moms },
  { name: 'Bokslut och årsredovisning', text: 'Årsredovisningen byggs ur bokföringen, klar att skriva under och skicka in.', ground: 1, picture: Arsredovisning },
  { name: 'Rapporter', text: 'Resultat, balans, kassaflöde och nyckeltal, aktuella med varje verifikat.', ground: 1, picture: Rapporter },
  { name: 'Aktiebok, styrelse och stämmor', text: 'Ägare, styrelse och stämmoprotokoll på ett ställe, med protokollen som pdf.', ground: 3, picture: Aktiebok },
  { name: 'Koncern', text: 'Alla bolag i gruppen och vem som äger vad, ritat som en karta.', ground: 3, picture: Koncern },
  { name: 'K10 och 3:12', text: 'Gränsbelopp och utdelning för varje delägare, med en fil till deklarationen.', ground: 3, picture: K10 },
  { name: 'Export och arkiv', text: 'Hela årets bokföring och underlag i ett paket, när ni vill och utan kostnad.', ground: 3, picture: Arkiv },
]

const SPEED = 4200

export default function Scope() {
  const box = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLDivElement>(null)
  const [chosen, setChosen] = useKept('del', 0, { ok: indexBelow(SCOPE.length) })
  // Moves on by itself until a person picks a tab or presses pause (kept over a reload, as a tab).
  const [auto, setAuto] = useKept('del-sjalv', true, { ok: (v) => typeof v === 'boolean' })
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const pick = (i: number) => {
    setAuto(false)
    setChosen(i)
  }
  // Under 1100 px the picture sits above the tabs: a tab picked low down brings it into sight.
  const showPicture = () => {
    const el = view.current
    if (!el || matchMedia('(min-width: 1100px)').matches) return
    const { top } = el.getBoundingClientRect()
    if (top >= 64) return
    scrollBy({ top: top - 76, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const mod = SCOPE[chosen]
  const Picture = mod.picture
  return (
    <div ref={box} className="sc" data-playing={auto && seen ? '1' : undefined} style={{ '--tid': `${SPEED}ms` } as CSSProperties}>
      <div className="sc-left">
        <div className="sc-list" role="tablist" aria-label="Allt som ingår">
          {SCOPE.map((m, i) => (
            <button
              key={m.name}
              type="button"
              role="tab"
              id={`del-${i}`}
              aria-selected={i === chosen}
              aria-controls="del-vy"
              tabIndex={i === chosen ? 0 : -1}
              className="sc-tab"
              onClick={() => {
                pick(i)
                showPicture()
              }}
              onKeyDown={(e) => {
                const step = ({ ArrowDown: 2, ArrowUp: -2, ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[e.key]
                if (!step) return
                const next = i + step
                if (next < 0 || next >= SCOPE.length) return
                e.preventDefault()
                pick(next)
                box.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus()
              }}
            >
              {m.name}
              <svg className="sc-tab-arrow" viewBox="0 0 16 16" aria-hidden>
                <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {i === chosen && <span className="sc-tab-line" data-auto={auto ? '1' : undefined} onAnimationEnd={() => auto && setChosen((c) => (c + 1) % SCOPE.length)} />}
            </button>
          ))}
        </div>
        <Link href="/priser" className="sc-all tap">
          Alla funktioner <Pil />
        </Link>
      </div>
      <div ref={view} id="del-vy" role="tabpanel" aria-labelledby={`del-${chosen}`} className="sc-right" data-ground={mod.ground}>
        <div key={chosen} className="sc-view">
          <p className="sc-view-name">{mod.name}</p>
          <p className="sc-view-text">{mod.text}</p>
          <div className="sc-picture" aria-hidden>
            <Picture />
          </div>
        </div>
        <PauseButton paused={!auto} onToggle={() => setAuto((a) => !a)} className="sc-pause" />
      </div>
    </div>
  )
}

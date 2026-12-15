// Inställningar › Bokföring, Räkenskapsår, Moms och skatt, Löner and Bokföringsmallar, laid out as
// the app's sections (components/settings/sections/*SettingsContent.tsx) with the app's own words.
// The demo company keeps one voucher series, V, so its series rows say V where a new company in the
// app would have the standard set; Använd standarduppsättningen fills that set in.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../icons'
import { ACCOUNTS, COMPANY, OPEN_YEAR, TODAY, accName } from '../model'
import { useStore } from '../store'
import { Badge, Btn, Dialog, Field, Help, Menu, Switch, useKeptHere, useToast } from '../ui'
import { cx, dateText } from '../format'
import { NAME as BRAND_NAME } from '../../brand-core'
import STD from './stdTemplates.json'
import BAS from './basNames.json'
import { SForm, SGroup, SInput, SLink, SNote, SReveal, SRow, SSelect, SSwitch, STextarea, useSetting } from './setkit'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
const SERIES_NAME: Record<string, string> = {
  A: 'Redovisning', B: 'Kundfakturor', C: 'Inbetalningar från kunder', D: 'Leverantörsfakturor', E: 'Utbetalningar till leverantörer', F: 'Kassa', G: 'Avskrivning', H: 'Periodisering', I: 'Bokslut', J: 'Revisor', K: 'Lön', L: 'Kontantfaktura', M: 'Momsrapport',
}
const seriesOptions = LETTERS.map((l) => [l, SERIES_NAME[l] ? `${l}  ${SERIES_NAME[l]}` : l] as [string, string])
const FRAMEWORK = { k2: 'K2 (BFNAR 2016:10): mindre företag', k3: 'K3 (BFNAR 2012:1): större företag' }
const PER_TYPE: [key: string, label: string, std: string, cash?: boolean][] = [
  ['manual', 'Manuella verifikat', 'A'],
  ['receipt', 'Kvitton', ''],
  ['inv', 'Kundfakturor (skapande)', 'B'],
  ['inv-pay', 'Kundfakturor (betalning, fakturametod)', 'C'],
  ['inv-pay-cash', 'Kundfakturor (betalning, kontantmetod)', 'C', true],
  ['sinv', 'Leverantörsfakturor (registrering)', 'D'],
  ['sinv-pay', 'Leverantörsfakturor (betalning, fakturametod)', 'E'],
  ['sinv-pay-cash', 'Leverantörsfakturor (betalning, kontantmetod)', 'E', true],
  ['sinv-private', 'Leverantörsfakturor (privat utlägg)', 'D'],
  ['salary', 'Lön', 'K'],
  ['bank', 'Banktransaktioner', 'A'],
  ['fees', 'Påminnelseavgifter', 'B'],
  ['shop', 'Webshopordrar', 'L'],
  ['pos', 'Dagskassor (kassasystem)', 'F'],
  ['spend', 'Kortköp och utlägg (utgiftsplattform)', 'A'],
  ['vat', 'Momsredovisning', 'M'],
  ['skv', 'Skattekonto', 'A'],
  ['ib', 'Ingående balanser', 'A'],
  ['closing', 'Bokslut', 'I'],
]
const BANK_ACCOUNT = 'Företagskonto (SEK) (1930)'

// ---------------------------------------------------------------- Bokföring

export function BookkeepingSection() {
  const { books: b } = useStore()
  return (
    <>
      <SForm id="bookkeeping">
        <SGroup label="Grunder">
          <FrameworkRows />
          <MethodRows />
          <SRow label="Serie" htmlFor="bk-series" help="Vilken serie som förväljs vid manuell bokföring. Kan ändras per verifikation.">
            <SSelect name="bk-series" def={b.demo ? 'V' : 'A'} options={seriesOptions} mono />
          </SRow>
        </SGroup>
        <SGroup label="Periodlåsning">
          <SRow label="Bokföring låst t.o.m." htmlFor="bk-locked" help="Verifikationer med datum till och med detta datum kan inte skapas eller ändras." align="baseline">
            <span className="pa-date-field">
              <SInput name="bk-locked" type="date" />
            </span>
          </SRow>
          <SRow label="Automatisk låsning efter" htmlFor="bk-autolock" help="Varje kalendermånad låses automatiskt efter valt antal dagar. Flyttar du tillbaka låsdatumet medan automatisk låsning är på, låses månaden igen nästa natt.">
            <SSelect
              name="bk-autolock"
              def="none"
              options={[
                ['none', 'Ingen automatisk låsning'],
                ['30', '30 dagar efter månadens slut'],
                ['60', '60 dagar efter månadens slut'],
                ['90', '90 dagar efter månadens slut'],
              ]}
            />
          </SRow>
        </SGroup>
      </SForm>
      <SeriesPerType />
      <SeriesPerBank />
      <SeriesNames />
      <SGroup label="Automatik">
        <SRow label="Bokföring med ett klick" help="När ett förslag på en bankrad eller i Inkorgen räknas som avgjort (en egen regel, en motpart bokförd likadant minst tre gånger, assistentens säkra läsning av ett kvitto) bokförs det med ett klick och kan ångras direkt efteråt. Av: varje förslag öppnar granskningen först, så att du ser konteringen innan den bokförs. En enskild regel kan också granskas alltid, under Bokföringsregler.">
          <SSwitch name="bk-direct" def={true} label="Bokföring med ett klick" state={['Avgjorda förslag bokförs med ett klick', 'Varje förslag granskas först']} />
        </SRow>
        <SRow label="Bokför kundbetalningar automatiskt" help={`En inbetalning som anger en obetald kundfaktura med OCR-nummer eller fakturanummer i referensen bokförs mot fakturan när den kommer in, utan att någon bekräftar. En bankgiroinsättning bokförs på samma sätt när varje betalning i den anger sin faktura så. Betalar kunden mindre än det som återstår blir fakturan delvis betald. Allt annat blir ett förslag som du bekräftar, som i dag: mer än det som återstår, en annan valuta, flera fakturor med samma referens, eller en bokning som ändrar en momsdeklaration som redan är inlämnad. Verifikatet visar att ${BRAND_NAME} bokförde det, och återför du det blir fakturan obetald igen.`}>
          <SSwitch name="bk-autopay" def={false} label="Bokför kundbetalningar automatiskt" state={['Inbetalningar med OCR bokförs automatiskt', 'Varje inbetalning bekräftas av en person']} />
        </SRow>
        <SRow label="Periodisering" help="I bokslut-wizarden skannas fakturor efter datumintervall som sträcker sig in i nästa räkenskapsår och periodiseringar föreslås. Inget bokförs utan din granskning.">
          <SLink href="/bookkeeping/periodiseringar">Öppna periodiserings-wizarden</SLink>
        </SRow>
        <SRow label="Dimensioner" help="Visar registret i menyn och gör det möjligt att tagga verifikatrader med dimensioner, t.ex. kostnadsställen, projekt och egna dimensioner.">
          <SSwitch name="bk-dimensions" def label="Dimensioner" state={['Aktivera dimensioner', 'Aktivera dimensioner']} open={{ href: '/dimensions', label: 'Öppna dimensioner' }} />
        </SRow>
        <SRow label="Körjournal" help="Visar körjournalen i menyn. Där loggar du tjänsteresor och bokför milersättning skattefritt enligt schablon." borderless>
          <SSwitch name="bk-mileage" def={false} label="Körjournal" state={['Aktivera körjournal', 'Aktivera körjournal']} open={{ href: '/mileage', label: 'Öppna körjournalen' }} />
        </SRow>
      </SGroup>
      <SGroup>
        <SRow label="Relaterat" borderless>
          <SLink href="/chart-of-accounts">Kontoplan (BAS)</SLink>
        </SRow>
      </SGroup>
    </>
  )
}

/** Räkenskapsår picks the year; Regelverk saves on its own, through a dialog, for that year and the
 *  open years after it. A closed year keeps its framework. */
function FrameworkRows() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const years = [...b.years].sort((x, y) => y - x)
  const [year, setYear] = useState(years[0] ?? OPEN_YEAR)
  const [asking, setAsking] = useState(false)
  if (b.form !== 'AB') return null
  const closed = year < OPEN_YEAR
  const fw = (y: number) => (b.settings[`fw-${y}`] === 'k3' ? 'k3' : 'k2')
  const save = (to: 'k2' | 'k3') => {
    const following = years.filter((y) => y > year && fw(y) === fw(year))
    for (const y of [year, ...following]) act.setSetting(`fw-${y}`, to)
    const tail = following.length === 1 ? ' Ett följande år följer med.' : following.length > 1 ? ` ${following.length} följande år följer med.` : ''
    toast('Sparat', `Räkenskapsår ${year} redovisas nu enligt ${to === 'k3' ? 'K3 (BFNAR 2012:1)' : 'K2 (BFNAR 2016:10)'}.${tail}`)
  }
  return (
    <>
      <SRow label="Räkenskapsår" htmlFor="bk-fw-year" help="Regelverket gäller per räkenskapsår (BFNAR 2012:4). Ett byte gäller det valda året och de följande år som bara har följt det. Ett stängt eller låst år, eller ett år vars årsredovisning är låst för underskrift, behåller sitt regelverk.">
        <select id="bk-fw-year" className="pa-select" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => (
            <option key={y} value={y}>
              Räkenskapsår {y}: {fw(y).toUpperCase()}
            </option>
          ))}
        </select>
      </SRow>
      <SRow
        label="Regelverk"
        htmlFor="bk-fw"
        help={`K2 är standard för mindre bolag och innebär förenklade regler. Större företag ska tillämpa K3 och upprätta kassaflödesanalys: dit räknas bland annat bolag som överskrider mer än ett av tre tröskelvärden (nettoomsättning > 80 MSEK, tillgångar > 40 MSEK, fler än 50 anställda) under vart och ett av de två senaste räkenskapsåren, och bolag med noterade värdepapper. För räkenskapsår som börjar efter 2025-12-31 är K2 dessutom stängt för bolag med utländsk filial, kryptotillgångar eller aktierelaterade ersättningar, och för bolag där byggnader ger minst 75 % av nettoomsättningen. Med K3 valt bygger ${BRAND_NAME} årsredovisningen enligt K3-mallen: kassaflödesanalys, förändring av eget kapital som egen räkning och utökade noter. Anläggningsregistret tar emot komponentuppdelning först med K3, som kräver komponentavskrivning när komponenterna har väsentligt olika nyttjandeperioder. Obeskattade reserver redovisas brutto i juridisk person enligt K3 punkt 29.37.`}
      >
        <select
          id="bk-fw"
          className="pa-select"
          value={fw(year)}
          disabled={closed}
          onInput={(e) => e.stopPropagation()}
          onChange={(e) => {
            e.stopPropagation()
            if (e.target.value === 'k3') setAsking(true)
            else save('k2')
          }}
        >
          <option value="k2">{FRAMEWORK.k2}</option>
          <option value="k3">{FRAMEWORK.k3}</option>
        </select>
        {closed && <SNote>Året är stängt eller låst och behåller sitt regelverk.</SNote>}
      </SRow>
      <Dialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Byta till K3?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAsking(false)}>Avbryt</Btn>
            <Btn kind="primary" onClick={() => { setAsking(false); save('k3') }}>Byt till K3</Btn>
          </>
        }
      >
        <div className="pa-stack-sm">
          <p>Bytet gäller Räkenskapsår {year} och följande år som har följt det.</p>
          <p>Årsredovisningen byggs då enligt K3-mallen: kassaflödesanalys, förändring av eget kapital som egen räkning och utökade noter. Kassaflödesanalys är i sig ett krav för större företag, inte en följd av regelverksvalet.</p>
          <p>Komponentavskrivning blir obligatorisk för tillgångar vars komponenter har väsentligt olika nyttjandeperioder (K3 punkt 17.4). Anläggningsregistret tar emot komponentuppdelning först när K3 är valt.</p>
        </div>
      </Dialog>
    </>
  )
}

/** Metod, its reason when changed, and Bokföring av fakturor under faktureringsmetoden. The stored
 *  values are the method's names, as the invoice editor reads them. */
function MethodRows() {
  const { books: b } = useStore()
  const [method] = useSetting('bk-method', 'Faktureringsmetoden')
  const saved = (b.settings['bk-method'] as string | undefined) ?? 'Faktureringsmetoden'
  return (
    <>
      <SRow label="Metod" htmlFor="bk-method" help="Kontantmetoden får användas om årlig nettoomsättning normalt är högst 3 MSEK (BFL 5 kap. 2 §). Obetalda fordringar och skulder ska bokföras vid räkenskapsårets utgång.">
        <SSelect name="bk-method" def="Faktureringsmetoden" options={['Faktureringsmetoden', 'Kontantmetoden']} />
      </SRow>
      <SReveal open={method !== saved}>
        <SRow label="Skäl till bytet" htmlFor="bk-method-why" align="baseline" help="Krävs om räkenskapsåret redan har bokförda verifikationer. Då sparas bytet som en rättelse av en felaktig inställning, med skälet i behandlingshistoriken, och befintliga verifikationer ändras inte. Ett verkligt byte från faktureringsmetoden till bokslutsmetoden kräver att bolaget först ansöker hos Skatteverket (ML 7 kap. 17 §).">
          <STextarea name="bk-method-why" placeholder="T.ex. fel metod valdes vid inflyttningen, bolaget är registrerat för bokslutsmetoden" />
        </SRow>
      </SReveal>
      <SReveal open={method === 'Faktureringsmetoden'}>
        <SRow label="Bokföring av fakturor" htmlFor="bk-defer" help="Gäller faktureringsmetoden. Med separat bokföring kan en person registrera leverantörsfakturor och skicka kundfakturor utan att de bokförs; ekonomi bokför dem i efterhand med knappen Bokför på fakturan.">
          <SSelect name="bk-defer" def="false" options={[['false', 'Bokför direkt (standard)'], ['true', 'Registrera först, bokför i ett separat steg']]} />
        </SRow>
      </SReveal>
    </>
  )
}

function SeriesPerType() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const cash = ((b.settings['bk-method'] as string | undefined) ?? 'Faktureringsmetoden') === 'Kontantmetoden'
  const savedOf = (key: string, std: string) => String(b.settings[`ser-${key}`] ?? (key === 'receipt' ? '' : b.demo ? 'V' : std))
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [all, setAll] = useKeptHere('serier-alla', false)
  const value = (key: string, std: string) => draft[key] ?? savedOf(key, std)
  const isStd = PER_TYPE.every(([k, , std]) => value(k, std) === std)
  const changed = PER_TYPE.some(([k, , std]) => value(k, std) !== savedOf(k, std))
  const rows = all ? PER_TYPE : PER_TYPE.slice(0, 4)
  return (
    <SGroup label="Verifikationsserier per typ" help="Tilldela en standardserie per typ av verifikat. Namnen i listan följer Fortnox-konventionen: kundfakturor på serie B, leverantörsfakturor på serie D, löner på serie K, övrigt på serie A. Andra program använder andra bokstäver; bokstaven är ett fritt val. Kan alltid ändras per verifikat när du bokför.">
      {rows.map(([key, label, std, onlyCash]) => {
        const dim = onlyCash && !cash
        return (
          <SRow
            key={key}
            label={<span className={cx(dim && 'pa-dim')}>{label}</span>}
            help={
              dim
                ? 'Gäller kontantmetoden, som företaget inte använder. Valet sparas och gäller om metoden byts.'
                : key === 'receipt'
                  ? 'Verifikat som bokförs från ett kvitto, oavsett väg. Tomt betyder att verifikatet följer sin typ. Bankkontots egen serie och det du väljer när du bokför går före.'
                  : undefined
            }
          >
            <select className={cx('pa-select', dim && 'pa-dim')} aria-label={label} value={value(key, std)} style={value(key, std) ? { fontFamily: 'var(--font-mono)' } : undefined} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}>
              {key === 'receipt' && <option value="">Följer typen</option>}
              {seriesOptions.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </SRow>
        )
      })}
      <button type="button" className="pa-fold pa-sfold" aria-expanded={all} onClick={() => setAll((v) => !v)}>
        <Icon name="chevronRight" className={cx('pa-i', all && 'is-open')} />
        {all ? 'Visa färre' : `Visa alla (${PER_TYPE.length - 4})`}
      </button>
      <div className="pa-sactions">
        <span className="pa-help-row">
          <Btn kind="ghost" disabled={isStd} onClick={() => setDraft(Object.fromEntries(PER_TYPE.map(([k, , std]) => [k, std])))}>
            Använd standarduppsättningen
          </Btn>
          <HelpInline text="Fyller i uppsättningen som nya företag får: kundfakturor B, inbetalningar C, leverantörsfakturor D, utbetalningar E, periodiseringar H, bokslut I, lön K, kontantfakturor L, momsredovisning M, övrigt A. Granska raderna och spara. Byt helst vid ett räkenskapsårs början: redan bokförda verifikationer ligger kvar i sina serier, nya hamnar i de nya serierna från och med att du sparar, och bytet syns i behandlingshistoriken." />
        </span>
        <Btn
          disabled={!changed}
          onClick={() => {
            for (const [k, v] of Object.entries(draft)) act.setSetting(`ser-${k}`, v)
            setDraft({})
            toast('Verifikationsserier sparade', 'Nya verifikat använder de uppdaterade serierna.')
          }}
        >
          Spara serier
        </Btn>
      </div>
    </SGroup>
  )
}

function HelpInline({ text }: { text: string }) {
  return <Help>{text}</Help>
}

function SeriesPerBank() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [removing, setRemoving] = useState(false)
  const v = String(b.settings['ser-bank-1930'] ?? '')
  return (
    <SGroup label="Verifikationsserier per bankkonto" help="Låt ett bankkonto bokföra i en egen serie, till exempel huvudbanken på A och företagskortet på M. Standard följer serien för banktransaktioner ovan. Gäller bokföring av banktransaktioner; fakturamatchningar behåller sin betalningsserie. Det primära bankkontot kan inte stängas av: gör ett annat konto primärt först. Ett konto som kopplats in av misstag och aldrig bokförts kan tas bort med Ta bort.">
      {b.bankConnected ? (
        <SRow label={BANK_ACCOUNT} borderless>
          <select
            className="pa-select pa-select-mid"
            aria-label={`Serie för ${BANK_ACCOUNT}`}
            value={v}
            style={{ fontFamily: 'var(--font-mono)' }}
            onChange={(e) => {
              act.setSetting('ser-bank-1930', e.target.value)
              toast('Verifikationsserie sparad', e.target.value ? `Nya verifikat från ${BANK_ACCOUNT} hamnar i serie ${e.target.value}.` : `${BANK_ACCOUNT} följer nu standardserien för banktransaktioner.`)
            }}
          >
            <option value="">Standard</option>
            {LETTERS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <span className="pa-srow-end">
            <SNote>Primärt</SNote>
            <Btn kind="ghost" onClick={() => setRemoving(true)}>Ta bort</Btn>
          </span>
        </SRow>
      ) : (
        <p className="pa-srow-note pa-sgap">Inga aktiva bankkonton ännu. Konton skapas när du kopplar en bank eller importerar transaktioner.</p>
      )}
      <Dialog open={removing} onClose={() => setRemoving(false)} title={`${BANK_ACCOUNT} kan inte tas bort`} foot={<Btn onClick={() => setRemoving(false)}>Stäng</Btn>}>
        <p>Det primära bankkontot kan inte stängas av: gör ett annat konto primärt först.</p>
      </Dialog>
    </SGroup>
  )
}

function SeriesNames() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const used = b.demo ? ['V'] : ['A', 'B', 'C', 'D', 'E', 'F', 'H', 'I', 'K', 'L', 'M']
  const last = (l: string) => (l === 'V' ? Math.max(0, ...b.vouchers.filter((v) => v.y === OPEN_YEAR).map((v) => v.no)) : 0)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const savedName = (l: string) => String(b.settings[`ser-name-${l}`] ?? '')
  const changed = Object.entries(draft).some(([l, n]) => n !== savedName(l))
  const std = b.demo ? 'V' : 'A'
  return (
    <SGroup label="Verifikationsserier" help="Namnet visas bredvid bokstaven överallt där du väljer serie, till exempel i verifikatfönstret. Tomt fält visar standardbeskrivningen. Nya serier skapas automatiskt första gången de används vid bokföring.">
      {used.map((l) => (
        <SRow key={l} label={<>Serie {l}{l === std && <span className="pa-muted"> standard</span>}</>}>
          <input className="pa-input" maxLength={40} aria-label={`Namn på serie ${l}`} value={draft[l] ?? savedName(l)} placeholder={SERIES_NAME[l] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [l]: e.target.value }))} />
          <SNote>{last(l) ? `Senaste nr: ${last(l)}` : 'Inga verifikat ännu'}</SNote>
        </SRow>
      ))}
      <div className="pa-sactions">
        <Btn
          disabled={!changed}
          onClick={() => {
            for (const [l, n] of Object.entries(draft)) act.setSetting(`ser-name-${l}`, n.trim())
            setDraft({})
            toast('Serienamn sparade', 'Namnen visas nu i serieväljarna.')
          }}
        >
          Spara namn
        </Btn>
      </div>
    </SGroup>
  )
}

// ---------------------------------------------------------------- Räkenskapsår

const MONTHS = ['Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni', 'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December']

type FyDialog = null | { kind: 'lock' | 'edit' | 'reset' | 'reopen' | 'create'; year: number }

export function FiscalYearsSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const extra = String(b.settings['fy-extra'] ?? '')
    .split(',')
    .filter(Boolean)
    .map(Number)
  const years = [...new Set([...b.years, ...extra])].sort((x, y) => y - x)
  const first = Math.min(...years)
  const [dlg, setDlg] = useState<FyDialog>(null)
  const nameOf = (y: number) => String(b.settings[`fy-name-${y}`] ?? `Räkenskapsår ${y}`)
  const locked = (y: number) => b.settings[`fy-locked-${y}`] === true
  const closed = (y: number) => b.demo && y < OPEN_YEAR
  return (
    <>
      <SForm id="fiscal-years">
        <SGroup>
          <SRow label="Räkenskapsårets startmånad" htmlFor="fy-start" help="Gäller tills ett räkenskapsår finns. Sedan följer varje nytt år det föregående.">
            <SSelect name="fy-start" def="1" options={MONTHS.map((m, i) => [String(i + 1), m] as [string, string])} />
          </SRow>
        </SGroup>
      </SForm>
      {b.demo && (
        <SGroup
          label="Första räkenskapsår"
          help={
            <>
              <p>Om räkenskapsåret fick fel datum vid uppstart kan du justera det här. Det går även när verifikationer är bokförda, så länge alla ligger kvar inom de nya datumen.</p>
              <p>Ändra med omsorg. Ändringen påverkar öppningsbalanser och rapporter.</p>
              <p>{b.vouchers.filter((v) => v.y === first).length} bokförda verifikationer finns i räkenskapsåret.</p>
            </>
          }
        >
          <SRow
            label="Första räkenskapsåret"
            borderless
            help={
              <>
                <p>Räkenskapsåret kan inte längre ändras. Räkenskapsåret är låst.</p>
                <p>Om detta är en nyligen misslyckad migrering kan företagets ägare använda Gör om migrering under Riskzon. Den tidigare bokföringskopian arkiveras och behålls enligt BFL.</p>
              </>
            }
          >
            <span className="pa-fyfirst">
              <Icon name="lockClosed" />1 januari {first} till 31 december {first} <span className="pa-muted">(kalenderår)</span>
            </span>
          </SRow>
        </SGroup>
      )}
      <SGroup label="Räkenskapsår" help={`Räkenskapsår skapas automatiskt när du bokför eller importerar data utanför befintliga år, men du kan även lägga upp ett nytt år i förväg här. Ett nytt år måste ansluta direkt till ett befintligt år, och föregående år kan behöva låsas först. Ett år som stängts med bokslut i ${BRAND_NAME} kan företagets ägare öppna igen här så länge årsredovisningen inte är undertecknad, fastställd eller inskickad; annars bokförs rättelser som nya verifikat i det öppna året.`}>
        {years.map((y) => (
          <div key={y} className="pa-fyrow">
            <span className="pa-fyrow-name">{String(y)}</span>
            <span className="pa-muted pa-num">
              {y}-01-01 - {y}-12-31
            </span>
            <span className="pa-fyrow-acts">
              {closed(y) ? (
                <>
                  <Badge tone="outline">Stängt</Badge>
                  <Btn onClick={() => setDlg({ kind: 'reopen', year: y })}>Öppna igen</Btn>
                </>
              ) : locked(y) ? (
                <>
                  <Badge tone="outline">Låst</Badge>
                  <Btn
                    onClick={() => {
                      act.setSetting(`fy-locked-${y}`, false)
                      toast('Räkenskapsåret är upplåst')
                    }}
                  >
                    Lås upp
                  </Btn>
                </>
              ) : (
                <>
                  <span className="pa-muted">Öppet</span>
                  <Btn onClick={() => setDlg({ kind: 'edit', year: y })}>Ändra</Btn>
                  <Btn onClick={() => setDlg({ kind: 'lock', year: y })}>Lås</Btn>
                  <button type="button" className="pa-dangerlink" onClick={() => setDlg({ kind: 'reset', year: y })}>
                    Nollställ
                  </button>
                </>
              )}
            </span>
          </div>
        ))}
        <div className="pa-sactions is-start">
          <Btn onClick={() => setDlg({ kind: 'create', year: Math.max(...years) + 1 })}>Skapa nytt räkenskapsår</Btn>
        </div>
      </SGroup>
      <FyDialogs dlg={dlg} close={() => setDlg(null)} nameOf={nameOf} />
    </>
  )
}

function FyDialogs({ dlg, close, nameOf }: { dlg: FyDialog; close: () => void; nameOf: (y: number) => string }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [name, setName] = useState('')
  const [typed, setTyped] = useState('')
  const [checking, setChecking] = useState(false)
  useEffect(() => {
    if (!dlg) return
    setName(dlg.kind === 'create' ? `Räkenskapsår ${dlg.year}` : nameOf(dlg.year))
    setTyped('')
    if (dlg.kind === 'reset' || dlg.kind === 'reopen') {
      setChecking(true)
      const t = setTimeout(() => setChecking(false), 600)
      return () => clearTimeout(t)
    }
  }, [dlg, nameOf])
  if (!dlg) return null
  const y = dlg.year
  const n = nameOf(y)
  if (dlg.kind === 'lock')
    return (
      <Dialog
        open
        onClose={close}
        title="Lås räkenskapsår?"
        foot={
          <>
            <Btn kind="ghost" onClick={close}>Avbryt</Btn>
            <Btn kind="primary" onClick={() => { act.setSetting(`fy-locked-${y}`, true); close(); toast('Räkenskapsåret är låst') }}>Lås</Btn>
          </>
        }
      >
        <p>{n} låses. Inga nya verifikationer kan bokföras i perioden förrän du låser upp den igen.</p>
      </Dialog>
    )
  if (dlg.kind === 'edit' || dlg.kind === 'create')
    return (
      <Dialog
        open
        onClose={close}
        title={dlg.kind === 'edit' ? 'Ändra räkenskapsår' : 'Skapa räkenskapsår'}
        foot={
          <>
            <Btn kind="ghost" onClick={close}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!name.trim()}
              onClick={() => {
                act.setSetting(`fy-name-${y}`, name.trim())
                if (dlg.kind === 'create') {
                  const extra = String(b.settings['fy-extra'] ?? '').split(',').filter(Boolean)
                  act.setSetting('fy-extra', [...extra, String(y)].join(','))
                  toast('Räkenskapsår skapat', `${name.trim()} har skapats.`)
                } else toast('Räkenskapsåret är uppdaterat')
                close()
              }}
            >
              {dlg.kind === 'edit' ? 'Spara' : 'Skapa'}
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <p>{dlg.kind === 'edit' ? 'Namnet på ett öppet räkenskapsår kan alltid ändras. Datumen kan ändras så länge allt som är bokfört ligger kvar inom de nya datumen.' : `Det finns inget räkenskapsår som täcker datumet ${y}-01-01. Skapa ett nytt nedan.`}</p>
          <Field label="Namn">
            <input className="pa-input" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Startdatum">
            <input className="pa-input" type="date" value={`${y}-01-01`} disabled />
          </Field>
          <Field label="Slutdatum">
            <input className="pa-input" type="date" value={`${y}-12-31`} disabled />
          </Field>
        </div>
      </Dialog>
    )
  // Nollställ and Öppna igen check first, as the app does; the demo's years have what blocks them.
  const reset = dlg.kind === 'reset'
  const blockers = reset
    ? b.demo
      ? ['En momsdeklaration är bokförd eller inlämnad för en period i räkenskapsåret.', 'En arbetsgivardeklaration är inlämnad för en månad i räkenskapsåret.']
      : []
    : y < OPEN_YEAR - 1
      ? ['Ett senare räkenskapsår är stängt och bygger på det här årets utgående balanser. Öppna det senare året först.', 'Årsredovisningen för året är inskickad till Bolagsverket. Rätta i stället med ett nytt verifikat i det öppna året.']
      : ['Årsredovisningen för året är inskickad till Bolagsverket. Rätta i stället med ett nytt verifikat i det öppna året.']
  const count = b.vouchers.filter((v) => v.y === y).length
  return (
    <Dialog
      open
      onClose={close}
      title={reset ? `Nollställ räkenskapsåret ${n}?` : `Öppna ${n} igen?`}
      foot={
        checking || blockers.length ? (
          <Btn onClick={close}>Stäng</Btn>
        ) : (
          <>
            <Btn kind="ghost" onClick={close}>Avbryt</Btn>
            <Btn
              kind="danger"
              disabled={typed.trim() !== n}
              onClick={() => {
                close()
                toast('Räkenskapsåret är nollställt', `${count} verifikat raderades.`)
              }}
            >
              Nollställ räkenskapsåret
            </Btn>
          </>
        )
      }
    >
      <div className="pa-stack-sm">
        <p>
          {reset
            ? 'Alla verifikat i räkenskapsåret raderas permanent, oavsett hur de skapades. Underlag och dokument raderas aldrig, de kopplas bara loss. Fakturor, betalningar och banktransaktioner som var kopplade till verifikaten blir obokförda och behöver bokföras om. Åtgärden kan inte ångras och loggas i behandlingshistoriken.'
            : 'Bokslutet återförs med storno, inget raderas, och året öppnas så att du kan bokföra det som saknas eller rätta fel. När du är klar kör du bokslutet igen och skapar en ny årsredovisning.'}
        </p>
        {checking ? (
          <p className="pa-muted">{reset ? 'Kontrollerar om räkenskapsåret kan nollställas...' : 'Kontrollerar om året kan öppnas igen...'}</p>
        ) : blockers.length ? (
          <div className="pa-note is-warn">
            <Icon name="exclamationTriangle" />
            <span>
              <span className="pa-strong" style={{ display: 'block' }}>{reset ? 'Räkenskapsåret kan inte nollställas' : 'Året kan inte öppnas igen'}</span>
              {blockers.map((x) => (
                <span key={x} style={{ display: 'block' }}>
                  {x}
                </span>
              ))}
            </span>
          </div>
        ) : (
          <>
            <dl className="pa-kvsum">
              <dt>Räkenskapsår</dt>
              <dd>{n}</dd>
              <dt>Verifikat som raderas</dt>
              <dd>{count}</dd>
            </dl>
            <Field label={`Skriv ${n} för att bekräfta`}>
              <input className="pa-input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </Field>
          </>
        )}
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Moms och skatt

export function TaxSection() {
  const { books: b } = useStore()
  return (
    <>
      <SGroup label="Skatteverket">
        <SRow label="Koppling till Skatteverket" help={`Moms, arbetsgivardeklaration och skattekonto går direkt till och från Skatteverket när ${BRAND_NAME} är ombud för företaget.`}>
          <span className="pa-srow-end">
            <Btn href="/settings/skatteverket">Hantera i Kopplingar</Btn>
          </span>
        </SRow>
      </SGroup>
      <SForm id="tax">
        {(get) => {
          // The draft's values, so the rows below open and close as they are edited.
          const vatReg = get('tax-vat', true)
          const period = get('tax-period', 'Kvartal')
          const big = get('tax-big', false)
          const eu = get('tax-eu', false)
          const ps = get('tax-ps', false)
          return (
            <>
              <SGroup label="Skatt & moms">
                <SRow label="Företagsform" help="Företagsform kan inte ändras. Kontakta support vid behov.">
                  <input className="pa-input" value={b.form === 'AB' ? 'Aktiebolag' : 'Enskild firma'} disabled aria-label="Företagsform" />
                </SRow>
                <RegistryBacked name="tax-f" label="F-skattsedel" help="Godkänd för F-skatt (självständig näringsverksamhet)." />
                <RegistryBacked name="tax-vat" label="Momsregistrerad" help="Obligatoriskt om omsättningen överstiger 120 000 kr per år." />
                <SReveal open={vatReg === false}>
                  <SRow label="Momsbefriad" help="Om företaget inte är momsregistrerat för att omsättningen i Sverige är högst 120 000 kr per år. Fakturor till kunder i Sverige hänvisar då till undantaget i 18 kap. 4 § mervärdesskattelagen.">
                    <SSwitch name="tax-exempt" def={false} label="Momsbefriad" />
                  </SRow>
                </SReveal>
                <SReveal open={vatReg !== false}>
                  <SRow label="Momsregistreringsnummer" htmlFor="tax-vatno" help="Format: SE + organisationsnummer + 01">
                    <SInput name="tax-vatno" def={b.demo ? COMPANY.vatNo : ''} placeholder="SE123456789001" />
                  </SRow>
                  <SRow label="Momsredovisningsperiod" htmlFor="tax-period" help="Enligt beslut från Skatteverket.">
                    <SSelect name="tax-period" def="Kvartal" options={big ? ['Månad'] : ['Månad', 'Kvartal', 'År']} />
                  </SRow>
                  <SRow label="Beskattningsunderlag för moms över 40 miljoner kronor per år" help="Kräver månadsmoms och flyttar deklarationsdagen för både moms och arbetsgivardeklaration till den 26:e. Avdragen skatt och arbetsgivaravgifter ska ändå vara betalda den 12:e. Markera även rutan om Skatteverket har beslutat att företaget ska deklarera enligt dessa tidpunkter trots lägre underlag.">
                    <SSwitch name="tax-big" def={false} label="Beskattningsunderlag för moms över 40 miljoner kronor per år" />
                  </SRow>
                  <SRow label="Handel med andra EU-länder" help="Köp eller försäljning inom EU påverkar datumet för årsmoms.">
                    <SSwitch name="tax-eu" def={false} label="Handel med andra EU-länder" />
                  </SRow>
                  <SReveal open={period === 'År' && eu !== true}>
                    <SRow label="Hur lämnas momsdeklarationen?" htmlFor="tax-paper" help="För aktiebolag med årsmoms utan EU-handel beror datumet på inlämningssättet.">
                      <SSelect name="tax-paper" def="Digitalt" options={['Digitalt', 'På pappersblankett']} />
                    </SRow>
                  </SReveal>
                  <SReveal open={eu === true}>
                    <SRow label="Lämnar periodisk sammanställning" help="Gäller vid momsfri försäljning av varor eller vissa tjänster till momsregistrerade företag i andra EU-länder.">
                      <SSwitch name="tax-ps" def={false} label="Lämnar periodisk sammanställning" />
                    </SRow>
                    <SReveal open={ps === true}>
                      <SRow label="Period för periodisk sammanställning" htmlFor="tax-ps-period" help="Varuförsäljning till EU rapporteras normalt månadsvis (35 kap. 3 § SFL). Enbart tjänsteförsäljning rapporteras kvartalsvis som standard; kvartalsrapportering av varuförsäljning kräver beslut från Skatteverket.">
                        <SSelect name="tax-ps-period" def="Månad" options={['Månad', 'Kvartal']} />
                      </SRow>
                      <SRow label="Inlämningssätt" htmlFor="tax-ps-way" help="Digital inlämning har normalt den 25:e som sista dag, pappersblankett den 20:e.">
                        <SSelect name="tax-ps-way" def="Digitalt" options={['Digitalt', 'På pappersblankett']} />
                      </SRow>
                    </SReveal>
                  </SReveal>
                </SReveal>
              </SGroup>
              <SGroup label="Kontaktperson för skatteärenden" help="Används som avsändare på filer till Skatteverket (periodisk sammanställning m.m.).">
                <SRow label="Namn" htmlFor="tax-contact">
                  <SInput name="tax-contact" placeholder="Anna Andersson" />
                </SRow>
                <SRow label="Telefon" htmlFor="tax-contact-phone">
                  <SInput name="tax-contact-phone" placeholder="08-1234567" type="tel" />
                </SRow>
                <SRow label="E-post" htmlFor="tax-contact-email">
                  <SInput name="tax-contact-email" placeholder="anna@foretaget.se" type="email" />
                </SRow>
              </SGroup>
              <SGroup label="Kontrolluppgifter">
                <SRow
                  label="Påminn om kontrolluppgifter (KU)"
                  help={
                    <>
                      <p>Skapar en årlig deadline den 31 januari för kontrolluppgifter. Gäller bland annat utdelning till ägare och ränta på ägarlån, som aldrig täcks av arbetsgivardeklarationen. {BRAND_NAME} skapar KU31 och KU20 för aktiebolag under Bolaget; lön och arvoden redovisas i arbetsgivardeklarationen.</p>
                      <p>Kontrolluppgifter som {BRAND_NAME} inte skapar och som ett företag med er företagsform kan behöva lämna i Skatteverkets e-tjänst Lämna kontrolluppgifter: KU70 (royalty och näringsbidrag), KU28 (investeraravdrag), KU25 (ränta som företaget har fått av en fysisk person) och KU32 (inlösen av aktier eller andelar).</p>
                    </>
                  }
                >
                  <SSwitch name="tax-ku" def={false} label="Påminn om kontrolluppgifter (KU)" />
                </SRow>
              </SGroup>
              <SGroup label="ROT, RUT och grön teknik">
                <SRow label="Påminn om begäran om utbetalning (ROT/RUT och grön teknik)" help="Skapar en deadline den 31 januari för begäran om utbetalning av ROT/RUT-avdrag och skattereduktion för grön teknik. Påminnelsen skapas bara för år som har betalda fakturor med skattereduktion. Missas datumet förloras utbetalningen från Skatteverket.">
                  <SSwitch name="tax-rot" def={false} label="Påminn om begäran om utbetalning (ROT/RUT och grön teknik)" />
                </SRow>
              </SGroup>
              <SGroup label="Preliminärskatt">
                <SRow label="Månatlig preliminärskatt (F-skatt)" htmlFor="tax-prelim" help="Månadsbelopp enligt Skatteverkets beslut om debiterad preliminärskatt. Betalningspåminnelser skapas bara när ett belopp är angivet. Lämna tomt om ingen preliminärskatt är debiterad.">
                  <SInput name="tax-prelim" def={b.demo ? '2600' : ''} inputMode="numeric" />
                </SRow>
                <SRow label="Första förfallodag för debiterad preliminärskatt" htmlFor="tax-prelim-from" help="Står i Skatteverkets beslut om debiterad preliminärskatt. Betalningspåminnelser skapas från och med den månaden, inte för månader före. Lämna tomt om skatten debiteras redan." align="baseline">
                  <span className="pa-date-field">
                    <SInput name="tax-prelim-from" type="date" />
                  </span>
                </SRow>
              </SGroup>
              <SGroup label="Fler deadlines" help="Deadlines som bara gäller vissa företag. Aktivera de som gäller dig så bevakas datumen automatiskt.">
                {vatReg !== false && (
                  <>
                    <SRow label="OSS-deklaration (kvartalsvis)" help="För EU-försäljning till konsumenter över tröskeln 10 000 euro. Lämnas senast sista dagen i månaden efter kvartalet; datumet flyttas inte fram vid helg. Momsen ska vara betald i euro samma dag.">
                      <SSwitch name="tax-oss" def={false} label="OSS-deklaration (kvartalsvis)" />
                    </SRow>
                    <SRow label="IOSS-deklaration (månadsvis)" help="För distansförsäljning av importerade varor (importordningen). Lämnas senast sista dagen i månaden efter; datumet flyttas inte fram vid helg.">
                      <SSwitch name="tax-ioss" def={false} label="IOSS-deklaration (månadsvis)" />
                    </SRow>
                    <SRow label="Intrastat (månadsvis)" help="SCB:s rapport för varuhandel inom EU, för företag över tröskelvärdena. Lämnas omkring tionde arbetsdagen i månaden efter. Kontrollera exakta datum i SCB:s kalender.">
                      <SSwitch name="tax-intrastat" def={false} label="Intrastat (månadsvis)" />
                    </SRow>
                  </>
                )}
                <SRow label="Punktskattedeklaration (månadsvis)" help="För punktskattepliktiga företag (t.ex. alkohol, tobak, energi). Följer samma datum som skattedeklarationen.">
                  <SSwitch name="tax-excise" def={false} label="Punktskattedeklaration (månadsvis)" />
                </SRow>
                <SRow label="Fyllnadsinbetalning" help="Extra inbetalning av preliminärskatt för att undvika kostnadsränta på kvarskatt. Belopp över 30 000 kr senast den 12:e i andra månaden efter beskattningsåret, resten senast den 3:e i femte månaden. För bolag och föreningar vars räkenskapsår slutar en annan månad än april, juni, augusti eller december räknas månaderna från närmast följande 30 april, 30 juni, 31 augusti eller 31 december (SFL 3 kap. 5 §): slutar räkenskapsåret i september gäller 12 februari och 3 maj.">
                  <SSwitch name="tax-topup" def={false} label="Fyllnadsinbetalning" />
                </SRow>
              </SGroup>
            </>
          )
        }}
      </SForm>
      <FinalTax />
    </>
  )
}

/** F-skattsedel and Momsregistrerad: where the register snapshot says yes, the row says so, with a
 *  quiet Ändra that brings the switch back. */
function RegistryBacked({ name, label, help }: { name: string; label: string; help: string }) {
  const { books: b } = useStore()
  const [edit, setEdit] = useState(false)
  if (b.demo && !edit)
    return (
      <SRow label={label} help={help}>
        <SNote fill>
          <span style={{ color: 'var(--pa-fg)' }}>Ja</span> · Enligt bolagsuppgifterna från {dateText(String(b.settings['co-fetched'] ?? '2026-12-01'))}
        </SNote>
        <button type="button" className="pa-textlink pa-xs" onClick={() => setEdit(true)}>
          Ändra
        </button>
      </SRow>
    )
  return (
    <SRow label={label} help={help}>
      <SSwitch name={name} def={true} label={label} />
      {b.demo && <RegistrySays name={name} />}
    </SRow>
  )
}

/** Under the switch, when it says no and the register says yes (the app's registrationMissingFromSetting,
 *  #5184): invoices act on the switch, so the disagreement is said, with the snapshot's date. */
function RegistrySays({ name }: { name: string }) {
  const { books: b } = useStore()
  const [on] = useSetting(name, true)
  if (on !== false) return null
  const d = String(b.settings['co-fetched'] ?? '2026-12-01')
  const date = `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1].toLowerCase()} ${d.slice(0, 4)}`
  return (
    <span className="pa-srow-note is-line pa-attn">
      {name === 'tax-vat' ? `Enligt bolagsuppgifterna från ${date} är företaget momsregistrerat.` : `Enligt bolagsuppgifterna från ${date} har företaget F-skatt.`}
    </span>
  )
}

/** Slutskattebesked och kvarskatt: the date on the notice becomes a deadline under Frister. */
function FinalTax() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const years = [...b.years].sort((x, y) => y - x)
  const [year, setYear] = useState(years[0] ?? OPEN_YEAR)
  const [kind, setKind] = useState('Slutskattebesked')
  const [decided, setDecided] = useState(TODAY)
  const [pay, setPay] = useState('')
  const notices = b.deadlines.filter((d) => /^(Slutskattebesked|Omprövningsbeslut): /.test(d.title))
  return (
    <SGroup label="Slutskattebesked och kvarskatt" help="Lägg in det exakta betalningsdatum som står på slutskattebeskedet eller omprövningsbeslutet. Datumet kopieras till dina deadlines utan att beräknas eller flyttas. Är skattekontot kopplat till Skatteverket läggs kvarskatten dit av sig själv, med Skatteverkets datum och belopp.">
      <SRow label="Räkenskapsår" htmlFor="fin-year">
        <select id="fin-year" className="pa-select" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => (
            <option key={y} value={y}>
              Räkenskapsår {y} ({y}-01-01 till {y}-12-31){y < OPEN_YEAR && b.demo ? ': låst' : ''}
            </option>
          ))}
        </select>
        {year < OPEN_YEAR && b.demo && <Badge tone="outline">Låst</Badge>}
      </SRow>
      <SRow label="Typ av beslut" htmlFor="fin-kind">
        <select id="fin-kind" className="pa-select" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option>Slutskattebesked</option>
          <option>Omprövningsbeslut</option>
        </select>
      </SRow>
      <SRow label="Beslutsdatum" htmlFor="fin-decided">
        <span className="pa-date-field">
          <input id="fin-decided" className="pa-input" type="date" value={decided} onChange={(e) => setDecided(e.target.value)} />
        </span>
      </SRow>
      <SRow label="Betalningsdatum för kvarskatt" htmlFor="fin-pay" help="Kopiera datumet exakt från beskedet. Det kan inte räknas fram säkert från beslutsdatumet.">
        <span className="pa-date-field">
          <input id="fin-pay" className="pa-input" type="date" value={pay} onChange={(e) => setPay(e.target.value)} />
        </span>
      </SRow>
      <div className="pa-sactions">
        <Btn
          disabled={!pay}
          onClick={() => {
            act.addDeadline({ title: `${kind}: Räkenskapsår ${year}`, date: pay, type: 'tax' })
            setPay('')
            toast('Kvarskattedatum tillagt')
          }}
        >
          Lägg till deadline
        </Btn>
      </div>
      {notices.map((d) => (
        <SRow key={d.id} label={d.title}>
          <SNote fill>Betalas senast {dateText(d.date)}</SNote>
          <Btn href="/deadlines">Redigera</Btn>
        </SRow>
      ))}
    </SGroup>
  )
}

// ---------------------------------------------------------------- Löner

const CALC: [key: string, label: string, help: string, options: string[]][] = [
  ['sal-part', 'Lön för del av månad', 'Grundlön när en anställning börjar eller slutar mitt i månaden.', ['Per arbetsdag (månadslön × arbetsdagar i anställning / arbetsdagar i månaden)', 'Per kalenderdag (månadslön × 12 / 365 × kalenderdagar i anställning)']],
  ['sal-sick', 'Sjuklön dag 1-14', 'Hur sjukavdrag och sjuklön (80 %) prissätts. Karensavdraget är 20 % av en veckas sjuklön i båda fallen.', ['Per arbetsdag (månadslön / dagdivisor, vägt med timmar)', 'Per timme (månadslön × 12 / (52 × veckoarbetstid))']],
  ['sal-vab', 'VAB och kortare ledighet', 'Hur avdraget för VAB, tjänstledighet utan lön och föräldraledighet räknas. Vid kalenderdagsavdrag gäller valet bara ledighet på högst fem arbetsdagar.', ['Per arbetsdag (månadslön / dagdivisor, vägt med timmar)', 'Per timme (månadslön × 12 / (52 × veckoarbetstid))']],
  ['sal-long', 'Längre frånvaro', 'Avdrag för föräldraledighet, tjänstledighet utan lön och sjukfrånvaro från dag 15. Kalenderdagsavdrag kräver femdagarsvecka.', ['Per arbetsdag för varje frånvarodag', 'Per kalenderdag när frånvaron är längre än fem arbetsdagar (hel månad = hela månadslönen)']],
  ['sal-length', 'Underlag för frånvarons längd', 'Vilka registrerade dagar som avgör om frånvaron är längre än fem arbetsdagar. Har bara betydelse vid kalenderdagsavdrag.', ['Alla registrerade dagar, även efter avvikelseperiodens slut', 'Bara dagar till och med avvikelseperiodens slut']],
  ['sal-round-dir', 'Riktning för öresavrundning', 'Gäller när öresavrundning av nettolönen är påslagen. Vid närmaste krona kan differensen bli negativ och bokförs då som kredit på 3740.', ['Alltid uppåt', 'Till närmaste hela krona']],
  ['sal-onetime', 'Avrundning av engångsskatt', 'Engångsskatt på lönerader med angiven procentsats (bonus, provision, semesterersättning vid slutlön). Öretal bortfaller enligt skatteförfarandelagen; närmaste krona finns för att återskapa historik från annat lönesystem.', ['Öretal bortfaller', 'Till närmaste hela krona']],
  ['sal-dayvalue', 'Dagvärde vid sammalöneregeln', 'Vad en betald semesterdag är värd när semesterlöneskulden räknas fram för anställda med sammalöneregeln. Semestertillägget läggs på i båda fallen. Påverkar bara skulden, aldrig vad lönen betalar ut.', ['Månadslönen delat med 21', '4,6 % av månadslönen']],
]

export function SalarySection() {
  const { books: b } = useStore()
  const paysDef = b.form === 'AB'
  const [savedPays] = useSetting('sal-pays', paysDef)
  return (
    <>
      <SForm id="salary">
        {(get) => {
          // The draft's values, so the rows below open and close as they are edited.
          const pays = get('sal-pays', paysDef)
          const employer = get('sal-employer', true)
          const format = get('sal-format', 'pain')
          const cost = get('sal-show-cost', true)
          return (
            <>
              <SGroup>
                <SRow label="Betalar löner" help="Styr lönemodulen i menyn. Att betala ut lön kräver arbetsgivarregistrering hos Skatteverket.">
                  <SSwitch name="sal-pays" def={paysDef} label="Betalar löner" />
                </SRow>
                <SRow label="Registrerad som arbetsgivare" help="Registrerade arbetsgivare ska lämna arbetsgivardeklaration varje månad, även månader utan löneutbetalning (nolldeklaration). Styr AGI-deadlines.">
                  <SSwitch name="sal-employer" def={true} label="Registrerad som arbetsgivare" />
                </SRow>
                <SReveal open={employer !== false}>
                  <SRow label="Säsongsregistrerad arbetsgivare" help="Lämnar arbetsgivardeklaration bara för månader med löneutbetalning, samt för december om ingen lön betalats under året.">
                    <SSwitch name="sal-seasonal" def={false} label="Säsongsregistrerad arbetsgivare" />
                  </SRow>
                </SReveal>
              </SGroup>
              {pays !== false && (
                <>
                  <SGroup label="Utbetalning" help="Lönemodulen hanterar löner till dina anställda: skatteavdrag, arbetsgivaravgifter, semesterlöneskuld och arbetsgivardeklaration (AGI). Driver du enskild firma tar du som ägare ut pengar via eget uttag (konto 2013), inte lön.">
                    <SRow label="Utbetalningsdag" htmlFor="sal-payday" help="Dag i månaden då lönen betalas ut (1–28). Används som standard vid nya lönekörningar och för påminnelser.">
                      <span className="pa-short">
                        <SInput name="sal-payday" def="25" inputMode="numeric" />
                      </span>
                    </SRow>
                    <SRow label="Skapa lönekörningen automatiskt" htmlFor="sal-auto" help="Månadens lönekörning skapas som utkast så många dagar före utbetalningsdagen, om det inte redan finns en. Den räknas, godkänns och bokförs inte av sig själv. Den skapas i ditt namn; den som ändrar inställningen blir den den skapas för.">
                      <SSelect name="sal-auto" def="Av" options={['Av', ...[3, 5, 7, 10, 14].map((n) => `${n} dagar före utbetalningsdagen`)]} />
                    </SRow>
                    <SRow label="Betalfilsformat" htmlFor="sal-format" help="Formatet på betalfilen du laddar upp i din internetbank. pain.001 är den nya standarden som alla banker går över till.">
                      <SSelect name="sal-format" def="pain" options={[['pain', 'ISO 20022 pain.001 (XML)'], ['lb', 'Bankgirot LB-fil']]} />
                      {format === 'lb' && <span className="pa-srow-note is-line pa-attn">Bankerna avvecklar Bankgirot Lön under 2026 — Swedbank slutar ta emot LB-lönefiler 1 augusti 2026, övriga banker under hösten. Byt till ISO 20022 pain.001 i god tid före din nästa löneutbetalning.</span>}
                    </SRow>
                    <SRow label="Konto för löneutbetalningar" help="Lönerna betalas från bankkontot som nettolönen bokförs på: företagets primära bankkonto. Betalfilerna för leverantörer och skatt betalar från samma konto. Det primära kontot byter du under Inställningar → Bokföring → Verifikationsserier per bankkonto (Gör primärt), kontots IBAN fyller du i under Inställningar → Fakturor, Bankkonton för kundfakturor. Uppladdningsinstruktionerna vid lönekörningen följer kontots bank.">
                      <input className="pa-input" value={`${BANK_ACCOUNT} · …1930`} disabled aria-label="Konto för löneutbetalningar" />
                      <SLink href="/settings/bookkeeping">Byt primärt konto</SLink>
                    </SRow>
                    <SRow label="Avvikelseperiod" htmlFor="sal-deviation" help="Vilken månads frånvaro, sjuklön, VAB och tidrapporter som tas med i lönekörningen. Föregående månad är det vanliga: kalendern för innevarande månad är inte klar på utbetalningsdagen. Ändra bara inför en ny månad; två körningar får aldrig läsa samma dagar.">
                      <SSelect name="sal-deviation" def="same" options={[['same', 'Samma månad som lönen'], ['prev', 'Föregående månad']]} />
                    </SRow>
                    <SRow label="Öresavrundning" help="Nettolönen avrundas uppåt till hel krona och öresdifferensen bokförs på konto 3740. Välj detta om din bank inte tar emot betalfiler med ören.">
                      <SSwitch name="sal-round" def={false} label="Öresavrundning" />
                    </SRow>
                  </SGroup>
                  <SGroup label="Beräkningsprinciper" help={`Hur månadslönen räknas om till dag, timme och del av månad. Lagen styr vad som ska betalas (sjuklön 80 %, ett karensavdrag per sjukperiod); hur beloppen mäts följer anställningsavtalet och kollektivavtalet. Förvalen ger ${BRAND_NAME}:s hittillsvarande beräkning; övriga val motsvarar Fortnox. Ändringar gäller lönekörningar som beräknas efter ändringen, aldrig redan beräknade.`}>
                    {CALC.map(([key, label, help, options]) => (
                      <SRow key={key} label={label} htmlFor={key} help={help}>
                        <SSelect name={key} def="0" options={options.map((o, i) => [String(i), o] as [string, string])} />
                      </SRow>
                    ))}
                  </SGroup>
                  <SGroup label="Arbetsgivaravgifter">
                    <SRow label="Regionalt stöd" help="Slå bara på om företaget har ett fast driftställe i ett stödområde och verksamheten inte är undantagen (stål, kol, transport, finans och försäkring). Markera sedan Arbetar i stödområdet på varje anställd som bara arbetar där: avdraget räknas bara på dem. Arbetsgivardeklarationen får då ett avdrag på 10 procent av deras avgiftsunderlag, högst 7 100 kr per månad (ruta 471 och 476), och avdraget bokförs på konto 7510. Anställda som fyllt 67 vid årets ingång ingår inte. Gäller lönekörningar som beräknas efter ändringen. Ruta 463 fylls inte i automatiskt: har företaget gjort avdraget tidigare månader i år eller fått annat driftstöd ska summan redovisas där. Ingår företaget i en koncern, kontrollera avdraget hos Skatteverket.">
                      <SSwitch name="sal-regional" def={false} label="Regionalt stöd" />
                    </SRow>
                  </SGroup>
                  <SGroup label="Arbetsgivardeklaration" help={`Företagets tjänsteställe gäller för anställda som inte har ett eget svar på sin sida: arbetsgivardeklarationen anger då den här adressen som arbetsplatsens adress (ruta 245 och 246). En anställds eget svar, ett annat tjänsteställe eller flera, gäller alltid före. Arbetsgivardeklarationen ska ange arbetsplatsens adress om den anställda bara haft ett tjänsteställe under redovisningsperioden (26 kap. 19 a § skatteförfarandelagen). Lämna tomt om ni inte vill ange något: då antar ${BRAND_NAME} ingen adress.`}>
                    <SRow label="Tjänsteställets gatuadress" htmlFor="sal-site-street">
                      <SInput name="sal-site-street" />
                    </SRow>
                    <SRow label="Tjänsteställets ort" htmlFor="sal-site-city">
                      <SInput name="sal-site-city" />
                    </SRow>
                  </SGroup>
                  <SGroup label="Lönespecifikation till anställda" help="Styr vad som står på lönespecifikationen den anställda får: länken i mejlet, Ladda ner alla lönebesked och lönespecifikationen du öppnar från lönekörningen. Arbetsgivarkostnaden och varje beräkningssteg ser du alltid i lönekörningen. Ändringar gäller lönekörningar som ännu inte har skickats eller laddats ner till anställda; lönespecifikationer som redan har lämnats ut behåller sitt innehåll.">
                    <SRow label="Visa arbetsgivarkostnad" help="Arbetsgivaravgifter, semesteravsättning och total arbetsgivarkostnad. Döljs den, döljs också beräkningsunderlaget. Påverkar inte lönen eller bokföringen.">
                      <SSwitch name="sal-show-cost" def={true} label="Visa arbetsgivarkostnad" />
                    </SRow>
                    <SRow label="Visa beräkningsunderlag" help={cost === false ? 'Beräkningsunderlaget innehåller arbetsgivaravgifter och total arbetsgivarkostnad, så det döljs när arbetsgivarkostnaden döljs.' : 'Varje beräkningssteg bakom lönen, skatten och avgifterna. Påverkar inte lönen eller bokföringen.'}>
                      {cost === false ? <Switch on={false} disabled label="Visa beräkningsunderlag" onChange={() => {}} /> : <SSwitch name="sal-show-calc" def={true} label="Visa beräkningsunderlag" />}
                    </SRow>
                  </SGroup>
                  <SGroup label="Bokföring">
                    <SRow label="Standard verifikationsserie för löner" help="Kan ändras per lönekörning. Varje serie har obrutna verifikationsnummer per räkenskapsår.">
                      <input className="pa-input pa-mono" value={b.demo ? 'V' : 'K  Lön'} disabled aria-label="Standard verifikationsserie för löner" />
                      <SLink href="/settings/bookkeeping">Byt serie under Bokföring</SLink>
                    </SRow>
                  </SGroup>
                </>
              )}
            </>
          )
        }}
      </SForm>
      {savedPays !== false && <SalaryBelow />}
    </>
  )
}

function SalaryBelow() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [checking, setChecking] = useState(false)
  const [liability, setLiability] = useState<string | null>(null)
  const [newRule, setNewRule] = useState<null | 'ob' | 'code'>(null)
  const rules = parse<{ id: string; name: string; type: string; amount: string; on: boolean }[]>(b.settings['sal-ob'], [])
  // The demo company's own lönearter: the two its staff report themselves (#5153), Restid and
  // Mattillägg, on radtyp Övrigt with an à-pris. A new company starts with none.
  const codes = parse<PayCode[]>(b.settings['sal-codes'], b.demo ? DEMO_CODES : [])
  const liab = String(b.settings['sal-liability'] ?? 'year-end')
  const runsBooked = b.runs.some((r) => r.state === 'paid')
  return (
    <>
      <SGroup label="Skattetabeller" help={<p><strong>Aktuellt år:</strong> {OPEN_YEAR} (Arbetsgivaravgifter 31,42 %, prisbasbelopp 59 200 SEK)</p>}>
        <SRow label="Status" help="Skattetabeller och kommunala skattesatser hämtas automatiskt från Skatteverkets öppna data vid varje lönekörning. Ingen manuell uppdatering krävs. Om Skatteverkets API är otillgängligt används en inbäddad reservkopia tills tjänsten är uppe igen." borderless>
          <SNote fill>
            {checking ? (
              'Kontrollerar skattetabeller…'
            ) : (
              <span className="pa-okline">
                <Icon name="checkCircle" />
                Skattetabeller för {OPEN_YEAR} hämtas live från Skatteverket
              </span>
            )}
          </SNote>
          <Btn size="icon" icon="arrowPath" title="Kontrollera igen" disabled={checking} onClick={() => { setChecking(true); setTimeout(() => setChecking(false), 900) }} />
        </SRow>
      </SGroup>
      <SGroup label="Semester">
        <SRow label="Semesterår" htmlFor="sal-vacyear" help="Gäller alla anställda. Välj kalenderår eller semesterlagens huvudregel, 1 april till 31 mars. Semesteråret går bara att byta så länge inga semestersaldon är öppna, det vill säga innan den första lönekörningen bokförs." align="baseline">
          <select id="sal-vacyear" className="pa-select" value="calendar" disabled={runsBooked} onChange={() => {}}>
            <option value="calendar">Kalenderår, 1 januari till 31 december</option>
            <option value="april">1 april till 31 mars (semesterlagens huvudregel)</option>
          </select>
          <span className="pa-srow-note is-line">Nuvarande: {OPEN_YEAR}-01-01 till {OPEN_YEAR}-12-31</span>
          <span className="pa-srow-note is-line">Utan kollektivavtal gäller semesterlagens semesterår, 1 april till 31 mars (3 §).</span>
          {runsBooked && <span className="pa-srow-note is-line">Låst: det finns öppna semestersaldon för semesteråret, och de skulle hamna fel om semesteråret byttes. Kontakta supporten om ni behöver byta.</span>}
        </SRow>
        <SRow label="Standard semesterregel" help="Semesterregeln (procentregeln 12 % som standard) och antal semesterdagar ställs in per anställd." borderless>
          <SLink href="/salary/employees">Hantera anställda</SLink>
        </SRow>
      </SGroup>
      <SGroup>
        <SRow label="Semesterlöneskuld" htmlFor="sal-liab" help="Hur skulden för intjänad men inte uttagen semester bokförs på 2920 och 2940. Vid varje lönekörning bokförs skillnaden mellan den beräknade skulden och det som redan är bokfört, så att balansräkningen alltid visar skulden som den är. Vid semesterårsavslutet bokförs i stället en semesteravsättning per lönekörning, och skulden stäms av när semesteråret stängs. Bytet gäller lönekörningar som beräknas efter bytet." borderless>
          <select id="sal-liab" className="pa-select" value={liab} onChange={(e) => setLiability(e.target.value)}>
            <option value="year-end">Justera vid semesterårsavslutet</option>
            <option value="each-run">Bokför hela skulden vid varje lönekörning</option>
          </select>
        </SRow>
      </SGroup>
      <SGroup label="OB och övertid" help="Reglerna räknar fram OB-tillägg och övertidsersättning ur de arbetade passen vid varje löneberäkning. Varje arbetad minut betalas av en enda regel: den som går före, annars den som ger mest per timme. Ett pass utan start- och sluttid räknas som 08:00 till 17:00.">
        {rules.length === 0 ? (
          <p className="pa-srow-note pa-sgap">Inga regler för OB eller övertid ännu.</p>
        ) : (
          rules.map((r) => (
            <div key={r.id} className="pa-ruleline">
              <span className={cx(!r.on && 'pa-muted')}>
                {r.name}: {r.type.toLowerCase()}, {r.amount} kr i timmen{!r.on && ' · avstängd'}
              </span>
              <Menu className="pa-btn is-ghost is-icon" label={`Mer för ${r.name}`} align="end" trigger={<Icon name="ellipsisHorizontal" />} items={[
                { label: r.on ? 'Stäng av' : 'Slå på', onSelect: () => act.setSetting('sal-ob', JSON.stringify(rules.map((x) => (x.id === r.id ? { ...x, on: !x.on } : x)))) },
                { label: 'Ta bort', danger: true, onSelect: () => act.setSetting('sal-ob', JSON.stringify(rules.filter((x) => x.id !== r.id))) },
              ]} />
            </div>
          ))
        )}
        <div className="pa-sactions is-start">
          <Btn icon="plus" onClick={() => setNewRule('ob')}>Ny regel</Btn>
        </div>
      </SGroup>
      <SGroup label="Lönearter" help="Företagets egna lönearter: en kod och ett namn för en typ av lönerad, med konto och à-pris om du vill. Koden är den som ett tidssystem eller HR-system skickar och ändras aldrig. Vad raden gör med skatt, arbetsgivaravgifter, arbetsgivardeklarationen och semesterlönen följer radtypen. En löneart stängs av, den tas aldrig bort.">
        {codes.length === 0 ? (
          <p className="pa-srow-note pa-sgap">Inga lönearter ännu</p>
        ) : (
          codes.map((c) => (
            <div key={c.id} className="pa-ruleline">
              <span className={cx(!c.on && 'pa-muted')}>
                {[c.code, c.name, c.type, c.acc && `konto ${c.acc}`, c.price && `${c.price} kr`, c.reportable && 'anställda rapporterar'].filter(Boolean).join(' · ')}
                {!c.on && ' · avstängd'}
              </span>
              <Menu className="pa-btn is-ghost is-icon" label={`Mer för ${c.code}`} align="end" trigger={<Icon name="ellipsisHorizontal" />} items={[
                { label: c.on ? 'Stäng av' : 'Slå på', onSelect: () => act.setSetting('sal-codes', JSON.stringify(codes.map((x) => (x.id === c.id ? { ...x, on: !x.on } : x)))) },
              ]} />
            </div>
          ))
        )}
        <div className="pa-sactions is-start">
          <Btn icon="plus" onClick={() => setNewRule('code')}>Ny löneart</Btn>
        </div>
      </SGroup>
      <Dialog
        open={liability !== null && liability !== liab}
        onClose={() => setLiability(null)}
        title={liability === 'each-run' ? 'Bokför hela semesterlöneskulden vid varje lönekörning' : 'Justera semesterlöneskulden vid semesterårsavslutet'}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setLiability(null)}>Avbryt</Btn>
            <Btn kind="primary" onClick={() => { if (liability) act.setSetting('sal-liability', liability); setLiability(null); toast('Sparat') }}>Byt</Btn>
          </>
        }
      >
        <p>Bokförd skuld stämmer redan med den beräknade, så inget bokförs nu. Från nästa lönekörning bokförs skillnaden mot den beräknade skulden.</p>
      </Dialog>
      <NewPayRule kind={newRule} close={() => setNewRule(null)} rules={rules} codes={codes} />
    </>
  )
}

function parse<T>(v: unknown, fallback: T): T {
  try {
    return typeof v === 'string' && v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

type PayCode = { id: string; code: string; name: string; type: string; acc: string; price: string; on: boolean; reportable?: boolean }
const DEMO_CODES: PayCode[] = [
  { id: 'pc710', code: '710', name: 'Restid', type: 'Övrigt', acc: '', price: '180', on: true, reportable: true },
  { id: 'pc720', code: '720', name: 'Mattillägg', type: 'Övrigt', acc: '', price: '95', on: true, reportable: true },
]

function NewPayRule({ kind, close, rules, codes }: { kind: null | 'ob' | 'code'; close: () => void; rules: unknown[]; codes: unknown[] }) {
  const { act } = useStore()
  const toast = useToast()
  const [a, setA] = useState('')
  const [t, setT] = useState('')
  const [c, setC] = useState('')
  const [d, setD] = useState('')
  // À-pris, and Anställda kan rapportera (#5153): open on radtyp Övrigt with an à-pris over zero.
  const [price, setPrice] = useState('')
  const [reportable, setReportable] = useState(false)
  useEffect(() => {
    setA('')
    setT(kind === 'ob' ? 'OB kväll' : 'Timlön')
    setC('')
    setD('')
    setPrice('')
    setReportable(false)
  }, [kind])
  if (!kind) return null
  const ob = kind === 'ob'
  const priceBad = !ob && t === 'Övrigt' && reportable && !(Number(price.replace(',', '.')) > 0)
  const ok = ob ? a.trim() && Number(c) > 0 : /^[\w.-]{1,20}$/.test(a.trim()) && t && c.trim() && !priceBad
  return (
    <Dialog
      open
      onClose={close}
      title={ob ? 'Ny regel' : 'Ny löneart'}
      foot={
        <>
          <Btn kind="ghost" onClick={close}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!ok}
            onClick={() => {
              const id = Math.random().toString(36).slice(2, 9)
              if (ob) act.setSetting('sal-ob', JSON.stringify([...rules, { id, name: a.trim(), type: t, amount: c, on: true }]))
              else act.setSetting('sal-codes', JSON.stringify([...codes, { id, code: a.trim(), name: c.trim(), type: t, acc: d, price: price.trim(), on: true, ...(t === 'Övrigt' && reportable ? { reportable: true } : {}) }]))
              toast('Sparat')
              close()
            }}
          >
            Spara
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        {ob ? (
          <>
            <Field label="Namn">
              <input className="pa-input" value={a} onChange={(e) => setA(e.target.value)} placeholder="Till exempel OB kväll" autoFocus />
            </Field>
            <Field label="Typ">
              <select className="pa-select" value={t} onChange={(e) => setT(e.target.value)}>
                {['OB kväll', 'OB natt', 'OB helg', 'OB helgdag', 'Övertid, enkel', 'Övertid, kvalificerad'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Belopp">
              <input className="pa-input" inputMode="decimal" value={c} onChange={(e) => setC(e.target.value.replace(/[^\d,]/g, ''))} placeholder="kr i timmen" />
            </Field>
          </>
        ) : (
          <>
            <Field label="Kod" hint="Koden är 1 till 20 tecken: bokstäver, siffror, punkt, understreck eller bindestreck. Den kan inte ändras senare.">
              <input className="pa-input pa-mono" value={a} onChange={(e) => setA(e.target.value)} autoFocus />
            </Field>
            <Field label="Namn på lönebeskedet">
              <input className="pa-input" value={c} onChange={(e) => setC(e.target.value)} />
            </Field>
            <Field label="Radtyp">
              <select className="pa-select" value={t} onChange={(e) => setT(e.target.value)}>
                {['Timlön', 'Tillägg', 'Avdrag', 'Förmån', 'Traktamente', 'Milersättning', 'Övrigt'].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Konto">
              <input className="pa-input" inputMode="numeric" value={d} onChange={(e) => setD(e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Radtypens konto" />
            </Field>
            <Field
              label="À-pris"
              // Said quietly until a price is typed; a typed price of zero is an error, as the app's check.
              hint={priceBad && !price ? 'Ange ett à-pris över noll när anställda kan rapportera lönearten.' : undefined}
              error={priceBad && price ? 'Ange ett à-pris över noll när anställda kan rapportera lönearten.' : undefined}
            >
              <input className="pa-input" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d,]/g, ''))} placeholder={t === 'Övrigt' && reportable ? 'kr per enhet' : 'kr per enhet (valfritt)'} />
            </Field>
            {t === 'Övrigt' && (
              <div className="pa-sline">
                <Switch on={reportable} label="Anställda kan rapportera" onChange={setReportable} />
                <span>Anställda kan rapportera</span>
                <Help label="Om att anställda rapporterar">
                  <p>De anställda rapporterar ett antal i sin egen inloggning, till exempel timmar restid, och du godkänner det i lönekalendern. Antalet räknas gånger à-priset.</p>
                </Help>
              </div>
            )}
          </>
        )}
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Bokföringsmallar

type Std = [id: string, name: string, group: string, debit: string, credit: string, vat: number, dir: string, text: string, abOnly: number, common: number, treatment: string]
const TEMPLATES = STD as unknown as Std[]
/** A standard template's VAT as the percent the rows and the own-template form use (the data has 0.25). */
const pct = (t: Std) => Math.round(t[5] * 100)

export function TemplatesSection() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const hidden = String(b.settings['tpl-hidden'] ?? '').split(',').filter(Boolean)
  const own = parse<{ id: string; name: string; text: string; debit: string; credit: string; vat: number }[]>(b.settings['tpl-own'], [])
  const [open, setOpen] = useKeptHere<string | null>('mall-öppen', null)
  const [showHidden, setShowHidden] = useState(false)
  const [form, setForm] = useState<null | { name: string; text: string; debit: string; credit: string; vat: number }>(null)
  const file = useRef<HTMLInputElement>(null)
  const shown = TEMPLATES.filter((t) => !hidden.includes(t[0]))
  const gone = TEMPLATES.filter((t) => hidden.includes(t[0]))
  const learned = useMemo(() => learnedOf(b), [b])
  const hide = (id: string, h: boolean) => {
    act.setSetting('tpl-hidden', (h ? [...hidden, id] : hidden.filter((x) => x !== id)).join(','))
    toast(h ? 'Mallen döljs för det här företaget' : 'Mallen visas igen')
  }
  const row = (t: Std, acts: React.ReactNode) => (
    <div key={t[0]} className="pa-tplrow">
      <button type="button" className="pa-tplrow-head" aria-expanded={open === t[0]} onClick={() => setOpen(open === t[0] ? null : t[0])}>
        <Icon name="chevronRight" className={cx('pa-i', open === t[0] && 'is-open')} />
        <span>{t[1]}</span>
        <span className="pa-muted">
          {t[2]}
          {t[8] ? ' · Aktiebolag' : ''}
        </span>
      </button>
      <span className="pa-tplrow-acts">{acts}</span>
      {open === t[0] && <TemplateLines text={t[7]} debit={t[3]} credit={t[4]} vat={pct(t)} income={t[6] === 'income'} />}
    </div>
  )
  return (
    <>
      <div className="pa-tplhead">
        <span className="pa-srow-label">
          <span className="pa-muted">Bokföringsmallar</span>
          <Help>Återanvändbara mallar för vanliga bokföringstransaktioner. Standardmallar visas för alla, egna mallar kan skapas och delas.</Help>
        </span>
        <span className="pa-tplhead-acts">
          <Btn
            onClick={() => {
              const blob = new Blob([JSON.stringify({ templates: own }, null, 2)], { type: 'application/json' })
              const a = document.createElement('a')
              a.href = URL.createObjectURL(blob)
              a.download = 'bokforingsmallar.json'
              a.click()
              setTimeout(() => URL.revokeObjectURL(a.href), 4000)
            }}
          >
            Exportera
          </Btn>
          <Btn onClick={() => file.current?.click()}>Importera</Btn>
          <Btn kind="primary" onClick={() => setForm({ name: '', text: '', debit: '', credit: '1930', vat: 25 })}>Ny mall</Btn>
          <input
            ref={file}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                const got = JSON.parse(await f.text()) as { templates?: typeof own }
                const list = (got.templates ?? []).filter((x) => x && x.name && x.debit && x.credit)
                act.setSetting('tpl-own', JSON.stringify([...own, ...list.map((x) => ({ ...x, id: Math.random().toString(36).slice(2, 9) }))]))
                toast('Import klar', `${list.length} mall(ar) importerade.`)
              } catch {
                toast('Importfel', 'Filen kunde inte läsas som bokföringsmallar.')
              }
            }}
          />
        </span>
      </div>
      <div className="pa-tplsec">
        <p className="pa-tplsec-head">
          Standardmallar <span className="pa-countpill">{shown.length}</span>
        </p>
        {shown.map((t) =>
          row(
            t,
            <>
              <Btn kind="ghost" size="icon" icon="pencilSquare" title="Anpassa" onClick={() => setForm({ name: `${t[1]} (anpassad)`, text: t[7], debit: t[3], credit: t[4], vat: pct(t) })} />
              <Btn kind="ghost" size="icon" icon="eye" title="Dölj" onClick={() => hide(t[0], true)} />
            </>,
          ),
        )}
      </div>
      {gone.length > 0 && (
        <div className="pa-tplsec">
          <button type="button" className="pa-fold" aria-expanded={showHidden} onClick={() => setShowHidden((v) => !v)}>
            <Icon name="chevronRight" className={cx('pa-i', showHidden && 'is-open')} />
            Dolda standardmallar <span className="pa-countpill">{gone.length}</span>
          </button>
          {showHidden && gone.map((t) => row(t, <Btn kind="ghost" size="icon" icon="eye" title="Visa igen" onClick={() => hide(t[0], false)} />))}
        </div>
      )}
      {own.length > 0 && (
        <div className="pa-tplsec">
          <p className="pa-tplsec-head">
            Företagsmallar <span className="pa-countpill">{own.length}</span>
          </p>
          {own.map((o) =>
            row(
              [o.id, o.name, 'Egen', o.debit, o.credit, o.vat / 100, 'expense', o.text, 0, 0, ''],
              <Btn
                kind="ghost"
                size="icon"
                icon="trash"
                title="Ta bort"
                onClick={() => {
                  act.setSetting('tpl-own', JSON.stringify(own.filter((x) => x.id !== o.id)))
                  toast('Mall borttagen')
                }}
              />,
            ),
          )}
        </div>
      )}
      <SGroup label="Bokföringsmallar" help="Inlärda mönster som automatiskt föreslår kontering baserat på motpart. Mallar skapas från SIE-import och när du godkänner kategoriseringar.">
        {learned.length === 0 ? (
          <p className="pa-srow-note pa-sgap">Inga mallar ännu. Mallar skapas automatiskt när du kategoriserar transaktioner eller importerar en SIE-fil.</p>
        ) : (
          learned.map((l) => (
            <div key={l.name} className="pa-learned">
              <span className="pa-learned-name">{l.name}</span>
              <span className="pa-muted pa-num">
                {l.debit} → {l.credit} · {l.vat} · {l.count} ggr · <span className={l.conf >= 80 ? 'pa-ok' : 'pa-attn'}>{l.conf}%</span> · {l.source}
              </span>
            </div>
          ))
        )}
      </SGroup>
      <Dialog
        open={form !== null}
        onClose={() => setForm(null)}
        title="Skapa bokföringsmall"
        foot={
          <Btn
            kind="primary"
            wide
            disabled={!form?.name.trim() || !/^\d{4}$/.test(form?.debit ?? '') || !/^\d{4}$/.test(form?.credit ?? '')}
            onClick={() => {
              if (!form) return
              act.setSetting('tpl-own', JSON.stringify([...own, { ...form, name: form.name.trim(), id: Math.random().toString(36).slice(2, 9) }]))
              setForm(null)
              toast('Mall skapad')
            }}
          >
            Skapa mall
          </Btn>
        }
      >
        {form && (
          <div className="pa-form">
            <Field label="Namn">
              <input className="pa-input" value={form.name} placeholder="T.ex. Inköp EU-varor" onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
            </Field>
            <Field label="Beskrivning (valfritt)">
              <textarea className="pa-textarea" value={form.text} placeholder="När ska denna mall användas?" onChange={(e) => setForm({ ...form, text: e.target.value })} />
            </Field>
            <Field label="Debet, konto (Kostnad/Intäkt)">
              <input className="pa-input pa-mono" inputMode="numeric" value={form.debit} onChange={(e) => setForm({ ...form, debit: e.target.value.replace(/\D/g, '').slice(0, 4) })} />
            </Field>
            <Field label="Kredit, konto (Betalning)">
              <input className="pa-input pa-mono" inputMode="numeric" value={form.credit} onChange={(e) => setForm({ ...form, credit: e.target.value.replace(/\D/g, '').slice(0, 4) })} />
            </Field>
            <Field label="Moms">
              <select className="pa-select" value={form.vat} onChange={(e) => setForm({ ...form, vat: Number(e.target.value) })}>
                <option value={25}>25 %</option>
                <option value={12}>12 %</option>
                <option value={6}>6 %</option>
                <option value={0}>0 % (export/omvänd/momsfri)</option>
              </select>
            </Field>
          </div>
        )}
      </Dialog>
    </>
  )
}

/** An open template: its description and lines, as Konto | Beskrivning | Typ | Debet | Kredit. */
function TemplateLines({ text, debit, credit, vat, income }: { text: string; debit: string; credit: string; vat: number; income: boolean }) {
  // The company's own name for an account it has, else the BAS name the app shows.
  const name = (a: string) => ACCOUNTS[a] ?? (BAS as Record<string, string>)[a] ?? accName(a)
  const vatAcc = income ? (vat === 12 ? '2621' : vat === 6 ? '2631' : '2611') : '2641'
  // An income template books the payment in on its debit account and the sale on its credit one.
  const lines: [string, string, 'D' | 'K'][] = [[debit, income ? 'Betalning' : 'Kostnad', 'D']]
  if (vat) lines.push([vatAcc, `Moms ${vat}%`, income ? 'K' : 'D'])
  lines.push([credit, income ? 'Intäkt' : 'Betalning', 'K'])
  return (
    <div className="pa-tpllines">
      {text && <p className="pa-muted">{text}</p>}
      <table className="pa-table">
        <thead>
          <tr>
            <th>Konto</th>
            <th>Beskrivning</th>
            <th>Typ</th>
            <th className="is-r">Debet</th>
            <th className="is-r">Kredit</th>
          </tr>
        </thead>
        <tbody>
          {lines.map(([acc, type, side]) => (
            <tr key={acc + type}>
              <td className="pa-num">{acc}</td>
              <td>{name(acc)}</td>
              <td>{type}</td>
              <td className="is-r">{side === 'D' ? 'D' : ''}</td>
              <td className="is-r">{side === 'K' ? 'K' : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Learned patterns: each supplier the books have booked alike three times or more. */
function learnedOf(b: ReturnType<typeof useStore>['books']) {
  const by: Record<string, { name: string; debit: string; count: number; vat: boolean }> = {}
  for (const s of b.sinvoices) {
    const name = b.supName(s.sup)
    const k = `${name}|${s.acc}`
    by[k] = by[k] ?? { name, debit: s.acc, count: 0, vat: s.vat > 0 }
    by[k].count++
  }
  return Object.values(by)
    .filter((x) => x.count >= 3)
    .sort((x, y) => y.count - x.count)
    .slice(0, 12)
    .map((x) => ({ name: x.name, debit: x.debit, credit: '2440', vat: x.vat ? '25%' : 'Momsfri', count: x.count, conf: Math.min(98, 60 + x.count * 4), source: x.count >= 6 ? 'Godkänd' : 'Automatisk' }))
}

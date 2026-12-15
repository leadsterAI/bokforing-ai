// Skatt: Moms (the declaration per period, its boxes read from the books), Skattekonto and Frister.
import { Fragment, useMemo, useState } from 'react'
import { Link, useLocation } from 'wouter'
import { Icon, type IconName } from '../icons'
import { OPEN_YEAR, TODAY, type Deadline, type DeadlineType, type Line } from '../model'
import { balanceAt, invStatus, isStorno, skattekontoNow, skvCandidates, skvRowsOf, useStore, type Books, type SkvView } from '../store'
import { AttnLine, Badge, BulkBar, Btn, Dialog, Empty, Field, Menu, Page, RowTick, Seg, Stat, copyText, useBulkSelection, useQuery, useToast, useKeptHere } from '../ui'
import { addDays, cx, dateText, daysBetween, kr, MON, MONTHS, nextWeekday, num } from '../format'
import { cadenceOf, periodFromKey, periodsOf, vatBoxes, vatDeadlineId, type Cadence, type VatPeriod } from '../vatperiods'
import { download, NewVoucher, type VatProposal } from './ledger'

// ---------------------------------------------------------------- Moms

const CADENCES: [Cadence, string][] = [
  ['monthly', 'Månadsvis'],
  ['quarterly', 'Kvartalsvis'],
  ['yearly', 'Årsvis'],
]

/** The period the page opens on, as the app's: the latest that has ended, or the one after it when
 *  that one is lämnad already. Months and quarters keep to the year picked in the sidebar. */
function firstPeriod(periods: VatPeriod[], year: number, filed: (p: VatPeriod) => boolean): VatPeriod | undefined {
  const inYear = periods.filter((p) => !year || p.y === year)
  const list = inYear.length ? inYear : periods
  const i = list.findIndex((p) => p.to < TODAY)
  if (i < 0) return list[0]
  return filed(list[i]) && i > 0 ? list[i - 1] : list[i]
}

/** The note under a period in the picker: a quarter's months, and whether it is lämnad or still running;
 *  a räkenskapsår as the year picker marks it. */
function pickNote(p: VatPeriod, filed: boolean): string | undefined {
  const state = p.to >= TODAY ? 'pågår' : filed ? 'inlämnad' : p.cadence === 'yearly' ? (p.y === OPEN_YEAR - 1 ? 'stängd' : 'låst') : ''
  return [p.span, state].filter(Boolean).join(' · ') || undefined
}

export function VatPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const [all, setAll] = useKeptHere('alla', false)
  // As the app's VatDeclarationView: the four steps are tabs over the page; Granska is open first.
  const [active, setActive] = useState<number | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const [mark, setMark] = useState(false)
  const [markDate, setMarkDate] = useState(TODAY)
  const [booking, setBooking] = useState(false)
  // As the app's VatDeclarationView: the saved momsperiod decides the periods listed; the
  // Periodicitet chip views another cadence (a period from before a change) without saving it.
  const saved = cadenceOf(b.settings)
  const asked = periodFromKey(q.get('period'), b.settings, b.form)
  const cadence: Cadence = asked?.cadence ?? saved ?? 'quarterly'
  const periods = periodsOf(cadence, b.years, b.settings, b.form)
  const filedOn = (p: VatPeriod) => (b.ov.vat[p.key] ? b.ov.vat[p.key].slice(0, 10) : b.deadlines.find((d) => d.id === vatDeadlineId(p))?.doneAt)
  const sel = periods.find((p) => p.key === asked?.key) ?? firstPeriod(periods, cadence === 'yearly' ? 0 : b.year, (p) => !!filedOn(p))
  const box = useMemo(() => (sel ? vatBoxes(b, sel) : null), [b, sel])
  if (saved === null && !asked)
    return (
      <Page title="Moms">
        <Empty icon="percentBadge" title="Företaget är inte momsregistrerat" text="Momsdeklarationen bygger på företagets skatteinställningar. Om företaget är momsregistrerat anger du momsregistrering och redovisningsperiod i inställningarna, så visas deklarationen här.">
          <Btn kind="primary" href="/settings/tax">Öppna skatteinställningar</Btn>
        </Empty>
      </Page>
    )
  if (!sel || !box)
    return (
      <Page title="Moms">
        <Empty icon="percentBadge" title="Välj redovisningsperiod för moms" />
      </Page>
    )
  const ongoing = sel.to >= TODAY
  const filed = filedOn(sel)
  // The period's momsredovisning: a booked one counts until it is reversed (Omförd), as the app's.
  const settle = b.vouchers.find((v) => v.kind === 'vat' && v.ref === `vat-${sel.key}` && !v.revBy && !isStorno(v))
  const proposal = settle ? null : vatProposalOf(b, sel)
  const title = `Momsdeklaration ${sel.name}`
  const pickCadence = (c: Cadence) => {
    const first = firstPeriod(periodsOf(c, b.years, b.settings, b.form), c === 'yearly' ? 0 : b.year, (p) => !!filedOn(p))
    if (first) setQ('period', first.key)
  }
  const shown = active ?? 2
  const connected = b.demo || !!b.steps.skv
  const step = (n: number, label: string, sub: string, on: boolean) => (
    <button type="button" className={`pa-vatstep${shown === n ? ' is-on' : ''}`} aria-pressed={shown === n} onClick={() => setActive(n)}>
      <span className="pa-step-n" style={on ? { background: 'var(--pa-success)', boxShadow: 'none', color: '#fff' } : undefined}>{on ? <Icon name="check" className="pa-i" /> : n}</span>
      <span>
        <span className="pa-strong" style={{ display: 'block', fontWeight: 500 }}>{label}</span>
        <span className="pa-xs pa-muted">{sub}</span>
      </span>
    </button>
  )
  // The period's last month, as the eSKD file names it (202612).
  const end = sel.eskd
  // The eSKD file Skatteverket takes under Deklarera via fil: rutor 05, 10, 48 and 49.
  const eskd = () =>
    [
      '<?xml version="1.0" encoding="ISO-8859-1"?>',
      '<!DOCTYPE eSKDUpload PUBLIC "-//Skatteverket, Sweden//DTD Skatteverket eSKDUpload-DTD Version 6.0//SV" "https://www1.skatteverket.se/demoeskd/eSKDUpload_6p0.dtd">',
      '<eSKDUpload Version="6.0">',
      `  <OrgNr>${b.org}</OrgNr>`,
      '  <Moms>',
      `    <Period>${end}</Period>`,
      `    <ForsMomsEjAnnan>${box.b05}</ForsMomsEjAnnan>`,
      `    <MomsUtgHog>${box.b10}</MomsUtgHog>`,
      `    <MomsIngAvdr>${box.b48}</MomsIngAvdr>`,
      `    <MomsBetala>${box.b49}</MomsBetala>`,
      '  </Moms>',
      '</eSKDUpload>',
      '',
    ].join('\r\n')
  const printVat = () => {
    const w = window.open('', '_blank', 'width=820,height=1000')
    if (!w) return
    const rows = [['05', 'Momspliktig försäljning', box.b05], ['10', 'Utgående moms 25 %', box.b10], ['48', 'Ingående moms att dra av', box.b48], ['49', box.b49 >= 0 ? 'Moms att betala' : 'Moms att få tillbaka', box.b49]]
      .map(([n, l, v]) => `<tr><td>${n}</td><td>${l}</td><td style="text-align:right">${num(Number(v))} kr</td></tr>`)
      .join('')
    w.document.write(`<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>${title}</title><style>body{font:14px/1.5 system-ui,sans-serif;color:#1a1410;margin:48px}table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:8px 0;border-bottom:1px solid #e6e2dc}h1{font-size:24px;margin:0}.m{color:#6e6254}</style></head><body><h1>${title}</h1><p class="m">${b.name}${b.org ? ` · ${b.org}` : ''} · i hela kronor</p><table>${rows}</table><script>window.print()</script></body></html>`)
    w.document.close()
  }
  const boxRow = (no: string, label: string, value: number, sub?: string) => (
    <div key={no} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 40, padding: '8px 0', borderBottom: '0.5px solid var(--pa-line)' }}>
      <span className="pa-mono" style={{ width: 30, flex: 'none', textAlign: 'center', padding: '2px 0', borderRadius: 5, background: 'var(--pa-wash)', color: 'var(--pa-strong)' }}>{no}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        {label}
        {sub && <span className="pa-xs pa-muted" style={{ display: 'block' }}>{sub}</span>}
      </span>
      <span className="pa-num" style={{ color: value ? 'var(--pa-strong)' : 'var(--pa-muted)' }}>{num(value)} kr</span>
    </div>
  )
  const zero = (no: string, label: string) => (all ? boxRow(no, label, 0) : null)
  return (
    <Page
      title="Moms"
      actions={
        <>
          <Btn
            size="tb"
            className="pa-hide-phone"
            onClick={() => {
              download(`moms-${sel.key}.txt`, [`${title}`, `Ruta 05 ${box.b05}`, `Ruta 10 ${box.b10}`, `Ruta 48 ${box.b48}`, `Ruta 49 ${box.b49}`].join('\r\n'))
              toast('Momsunderlaget är nedladdat')
            }}
          >
            Exportera
          </Btn>
          <Menu
            label={`Periodicitet: ${CADENCES.find(([c]) => c === cadence)?.[1]}`}
            className="pa-btn is-outline is-tb"
            align="end"
            width={240}
            trigger={
              <>
                {CADENCES.find(([c]) => c === cadence)?.[1]} <Icon name="chevronDown" className="pa-chev" />
              </>
            }
            items={[
              ...CADENCES.map(([c, label]) => ({ label, sub: c === saved ? 'din momsperiod' : undefined, on: c === cadence, onSelect: () => c !== cadence && pickCadence(c) })),
              'sep' as const,
              { label: 'Ändra momsperiod i inställningarna', href: '/settings/tax' },
            ]}
          />
          <Menu
            label={`Redovisningsperiod: ${sel.pick}`}
            className="pa-btn is-outline is-tb"
            align="end"
            width={240}
            trigger={
              <>
                {sel.pick} <Icon name="chevronDown" className="pa-chev" />
              </>
            }
            items={periods.map((p) => ({
              label: p.pick,
              sub: pickNote(p, !!filedOn(p)),
              on: p.key === sel.key,
              onSelect: () => setQ('period', p.key),
            }))}
          />
        </>
      }
    >
      <div className="pa-stack">
        <div className="pa-card pa-card-pad" style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          {step(1, 'Kontrollera', ongoing ? 'pågår' : 'klart', !ongoing)}
          {step(2, 'Granska', box.b49 >= 0 ? `${kr(box.b49)} att betala` : `${kr(-box.b49)} att återfå`, !ongoing)}
          {step(3, 'Bokför', settle ? `bokförd V${settle.no}` : 'mot 2650', !!settle)}
          {step(4, 'Lämna in', filed ? `inlämnad ${filed}` : `senast ${dateText(sel.due)}`, !!filed)}
        </div>
        {shown === 1 && (
          <section>
            <h2 className="pa-h">Kontrollera</h2>
            <p className="pa-muted" style={{ marginTop: 4 }}>
              {ongoing ? `Inga fel hittills. Perioden pågår till ${dateText(sel.to)}, och kontrollen körs igen när bokföringen ändras.` : 'Inga fel och inga varningar i perioden.'}
            </p>
          </section>
        )}
        {shown === 3 && (
          // As the app's VatBookingCard: the proposal is a verifikat to review in the form, booked once.
          <section>
            <h2 className="pa-h">Bokför</h2>
            <div className="pa-vatbook">
              <p className="pa-muted">Skapa ett verifikat som nollställer periodens momskonton och bokför momsen att betala eller få tillbaka på redovisningskontot. Du granskar förslaget och kan ändra raderna innan verifikatet bokförs.</p>
              {settle && (
                <AttnLine>
                  Momsen för perioden är redan bokförd: verifikat <Link href={`/bookkeeping/${settle.id}`} className="pa-link">V{settle.no}</Link>. Återför det verifikatet först om perioden behöver bokföras om.
                </AttnLine>
              )}
              {proposal && proposal.lines.length > 0 && ongoing && (
                <p className="pa-xs pa-attn">Perioden är inte slut förrän {sel.to}. Moms som bokförs i perioden efter verifikatet kommer inte med i det och får bokföras i ett eget verifikat.</p>
              )}
              {proposal && proposal.lines.length === 0 ? (
                <p className="pa-muted">Ingen moms att bokföra för perioden.</p>
              ) : (
                <div>
                  <Btn kind="primary" disabled={!!settle} onClick={() => setBooking(true)}>Skapa verifikat</Btn>
                </div>
              )}
            </div>
            {booking && proposal && (
              <NewVoucher open onClose={() => setBooking(false)} next={Math.max(0, ...b.vouchers.filter((v) => v.y === OPEN_YEAR).map((v) => v.no)) + 1} vat={proposal} />
            )}
          </section>
        )}
        {shown === 4 && (
          <section>
            <h2 className="pa-h">Lämna in</h2>
            {filed ? (
              <p className="pa-muted" style={{ marginTop: 4 }}>Inlämnad {filed}.</p>
            ) : (
              <>
                <p className="pa-muted" style={{ marginTop: 4 }}>Senast {dateText(sel.due)}. Inget lämnas in förrän deklarationen är signerad med BankID.</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                  {!connected ? (
                    <Btn kind="primary" onClick={() => { act.step('skv'); toast('Skatteverket är anslutet', 'Nu går deklarationen att skicka härifrån.') }}>Anslut med BankID</Btn>
                  ) : sent === sel.key ? (
                    <Btn kind="primary" onClick={() => { act.fileVat(sel.key, title); setSent(null); toast(`${title} är inlämnad`, `${kr(box.b49)} dras från skattekontot ${dateText(sel.due)}.`) }}>Signera med BankID hos Skatteverket</Btn>
                  ) : (
                    <Btn
                      kind="primary"
                      onClick={() => {
                        if (ongoing) return toast(`Perioden pågår till ${dateText(sel.to)}`, 'Deklarationen kan skickas när perioden är slut.')
                        setSent(sel.key)
                        toast('Utkastet ligger hos Skatteverket', 'Det är låst för signering. Signera med BankID, så är det inlämnat.')
                      }}
                    >
                      Skicka till Skatteverket
                    </Btn>
                  )}
                  <Menu
                    label="Ladda ner"
                    className="pa-btn is-outline"
                    trigger={<>Ladda ner <Icon name="chevronDown" className="pa-chev" /></>}
                    items={[
                      { label: 'Fil för uppladdning (XML)', onSelect: () => { download(`momsdeklaration-${sel.key}.xml`, eskd(), 'application/xml'); toast('XML-filen är nedladdad', 'Ladda upp den under Deklarera via fil på skatteverket.se.') } },
                      { label: 'Momsdeklaration (PDF)', onSelect: printVat },
                    ]}
                  />
                  <Btn onClick={() => setMark(true)}>Markera som inlämnad</Btn>
                </div>
              </>
            )}
            <Dialog
              open={mark}
              onClose={() => setMark(false)}
              title={`Markera ${sel.name} som inlämnad`}
              foot={
                <>
                  <Btn kind="ghost" onClick={() => setMark(false)}>Avbryt</Btn>
                  <Btn kind="primary" onClick={() => { act.fileVat(sel.key, title); setMark(false); toast(`${title} är markerad som inlämnad`, `Inlämnad ${markDate}.`) }}>Markera som inlämnad</Btn>
                </>
              }
            >
              <div className="pa-form">
                <p className="pa-muted">Registrerar bara att deklarationen är inlämnad. Ingenting skickas till Skatteverket.</p>
                <Field label="Inlämningsdatum">
                  <input className="pa-input" type="date" value={markDate} onChange={(e) => setMarkDate(e.target.value)} />
                </Field>
                <Field label="Skatteverkets referens (valfritt)">
                  <input className="pa-input" placeholder="t.ex. kvittensnummer" />
                </Field>
              </div>
            </Dialog>
          </section>
        )}
        {shown === 2 && (
        <>
        <section>
          <div className="pa-sechead">
            <h2 className="pa-h">{title}</h2>
            {!ongoing && !filed && (
              <Btn kind="primary" onClick={() => setActive(4)}>
                Lämna in
              </Btn>
            )}
          </div>
          <p className="pa-muted" style={{ marginTop: 4 }}>
            {ongoing
              ? `Perioden pågår till ${dateText(sel.to)}. Siffrorna växer med bokföringen; deklarationen lämnas senast ${dateText(sel.due)}.`
              : `${box.nInv} verifikat från kundfakturor · ${box.nBank} från bank, kort och leverantörsfakturor.`}
          </p>
        </section>
        <section>
          <h3 className="pa-h3" style={{ marginBottom: 4 }}>Utgående moms (försäljning)</h3>
          {boxRow('05', 'Momspliktig försäljning', box.b05)}
          {zero('06', 'Momspliktiga uttag')}
          {zero('07', 'Vinstmarginalbeskattning')}
          {zero('08', 'Hyresinkomster (frivillig skattskyldighet)')}
          {boxRow('10', 'Utgående moms 25 %', box.b10)}
          {zero('11', 'Utgående moms 12 %')}
          {zero('12', 'Utgående moms 6 %')}
          <p style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '0.5px solid var(--pa-line-strong)' }} className="pa-strong">
            <span>Summa utgående moms</span>
            <span className="pa-num">{kr(box.b10)}</span>
          </p>
        </section>
        <section>
          <h3 className="pa-h3" style={{ marginBottom: 4 }}>Ingående moms (avdragsgill)</h3>
          {boxRow('48', 'Ingående moms att dra av', box.b48, `från leverantörsfakturor ${num(box.inInv)} · från kvitton och kort ${num(box.inCard)}`)}
        </section>
        <section style={{ borderTop: '1.5px solid var(--pa-line-strong)', paddingTop: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="pa-mono" style={{ width: 30, textAlign: 'center', padding: '2px 0', borderRadius: 5, background: 'rgb(28 24 18 / .88)', color: '#fff' }}>49</span>
          <span className="pa-strong" style={{ flex: 1 }}>{box.b49 >= 0 ? 'Moms att betala' : 'Moms att återfå'}</span>
          <span className="pa-display" style={{ fontSize: 24 }}>{kr(Math.abs(box.b49))}</span>
        </section>
        <button type="button" className="pa-xs pa-link" style={{ justifySelf: 'start' }} onClick={() => setAll((v) => !v)}>
          {all ? 'Dölj tomma rutor' : 'Visa alla rutor'}
        </button>
        </>
        )}
      </div>
    </Page>
  )
}

// ---------------------------------------------------------------- Skattekonto

export function SkattekontoPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [connect, setConnect] = useState(false)
  // The ignored rows' band, shown with Visa under the table (kept across a reload).
  const [showIgnored, setShowIgnored] = useKeptHere('ignorerade', false)
  // Ignorera's question: one row from its hover link, or the ticked rows from the bulk bar.
  const [ask, setAsk] = useState<{ rows: SkvView[]; bulk: boolean } | null>(null)
  const [bookRow, setBookRow] = useState<SkvView | null>(null)
  const [matchRow, setMatchRow] = useState<SkvView | null>(null)
  const help = 'Saldot och händelserna hämtas från Skatteverket och synkas automatiskt varje natt. Genomförda händelser bokförs mot skattekontot (1630, eller 2012 för en enskild firma som valt det), oftast automatiskt; det som inte kan matchas flaggas i listan. Betala in via bankgiro 5050-1055 med ditt OCR-nummer.'
  const rows = skvRowsOf(b)
  // Rows that can be ticked, in the order shown (Kommande, then Genomförda): every unbooked one.
  const tickable = [...rows.upcoming, ...rows.booked].filter((r) => !r.v)
  const sel = useBulkSelection('skattekonto', tickable.map((r) => r.id))
  if (!b.demo && !b.steps.skv)
    return (
      <Page title="Skattekonto" help={help}>
        <Empty icon="wallet" title="Skattekontot stämmer av sig självt." text="Anslut med BankID så hämtas saldo och händelser löpande, färdiga att bokföra.">
          <Btn kind="primary" onClick={() => setConnect(true)}>Anslut Skatteverket</Btn>
          <Btn href="/import">Importera kontoutdrag</Btn>
        </Empty>
        <Dialog
          open={connect}
          onClose={() => setConnect(false)}
          title="Anslut Skatteverket"
          foot={<Btn kind="primary" onClick={() => { act.step('skv'); setConnect(false); toast('Skatteverket är anslutet', 'Saldot hämtas varje morgon.') }}>Signera med BankID</Btn>}
        >
          <p>Du ger bokföring.ai läsrätt till bolagets skattekonto. Inget kan betalas eller ändras härifrån.</p>
        </Dialog>
      </Page>
    )
  const { saldo, next: nextDate, upcoming } = skattekontoNow(b)
  // The next draw counts the ignored upcoming rows too: Skatteverket draws them all the same.
  const charge = -upcoming.reduce((s, x) => s + x.amount, 0)
  const ignore = (list: SkvView[], bulk: boolean) => {
    const ids = list.map((r) => r.id)
    act.ignoreSkv(ids)
    sel.deselect(ids)
    setAsk(null)
    const undo = { label: 'Ångra', run: () => act.unignoreSkv(ids) }
    if (bulk) toast(ids.length === 1 ? '1 händelse ignorerad' : `${ids.length} händelser ignorerade`, undefined, undo)
    else toast('Händelsen ignorerad', undefined, undo)
  }
  const bands: { key: string; label: string; rows: SkvView[] }[] = [
    { key: 'upcoming', label: 'Kommande', rows: rows.upcoming },
    { key: 'booked', label: 'Genomförda', rows: rows.booked },
    ...(showIgnored ? [{ key: 'ignored', label: 'Ignorerade', rows: rows.ignored }] : []),
  ].filter((x) => x.rows.length > 0)
  const n = sel.ids.size
  const one = ask && !ask.bulk ? ask.rows[0] : null
  return (
    <Page title="Skattekonto" help={help} actions={<Btn kind="ghost" size="tb" icon="arrowPath" onClick={() => toast('Skattekontot är synkat', 'Inga nya händelser sedan i morse.')}>Synkronisera nu</Btn>}>
      <div className="pa-stack">
        <div className="pa-grid is-2">
          <Stat label="Saldo hos Skatteverket" value={kr(saldo)} sub={<OcrLine />} />
          <Stat
            label="Nästa dragning"
            value={upcoming.length ? kr(charge) : '0 kr'}
            sub={upcoming.length ? `${dateLong(nextDate)}${upcoming.length > 1 ? ` · ${upcoming.length} händelser` : ''}` : 'Inga kommande dragningar.'}
          />
        </div>
        <div className="pa-stack-sm">
          {bands.length === 0 ? (
            <p className="pa-muted" style={{ padding: '12px 0' }}>Inga transaktioner ännu. Synkronisera för att hämta skattekontot.</p>
          ) : (
            <div className="pa-tablewrap pa-skvwrap" role="region" aria-label="Skattekontohändelser">
              <table className="pa-table pa-skvtable">
                <thead>
                  <tr>
                    <th className="is-tick" aria-hidden="true" />
                    <th className="pa-skv-date">Datum</th>
                    <th>Händelse</th>
                    <th className="is-r">Belopp</th>
                    <th className="pa-skv-acts" />
                  </tr>
                </thead>
                <tbody>
                  {bands.map((band) => (
                    <Fragment key={band.key}>
                      <tr className="pa-skvband">
                        <td colSpan={5}>{band.label}</td>
                      </tr>
                      {band.rows.map((r) => {
                        const ticked = sel.ids.has(r.id)
                        return (
                          <tr key={r.id} className={cx(r.ignored && 'is-ignored', ticked && 'is-picked')}>
                            <td className="is-tick">
                              {!r.v && !r.ignored && <RowTick on={ticked} label={`Markera ${r.text}`} onToggle={(x) => sel.toggle(r.id, x)} />}
                            </td>
                            <td className="is-date pa-muted pa-num">{r.date}</td>
                            <td>{r.text}</td>
                            <td className={cx('is-r is-nowrap pa-num', r.amount > 0 && 'pa-pos')}>
                              {r.amount > 0 ? '+' : ''}
                              {num(r.amount)}
                            </td>
                            <td className="is-r is-nowrap">
                              {r.ignored ? (
                                <span className="pa-rowacts">
                                  <button type="button" className="pa-qlink" onClick={() => act.unignoreSkv([r.id])}>
                                    Återställ
                                  </button>
                                </span>
                              ) : r.v ? (
                                <span className="pa-rowacts pa-skv-show">
                                  <Link href={`/bookkeeping/${r.v}`} className="pa-qlink">
                                    Visa verifikat
                                  </Link>
                                  <a href={`${PAGE_BASE}/app/bookkeeping/${r.v}`} target="_blank" rel="noopener noreferrer" className="pa-newtab" aria-label="Öppna i ny flik" title="Öppna i ny flik">
                                    <Icon name="arrowTopRightOnSquare" />
                                  </a>
                                </span>
                              ) : (
                                <span className="pa-rowacts">
                                  <button type="button" className="pa-qlink" onClick={() => setAsk({ rows: [r], bulk: false })}>
                                    Ignorera
                                  </button>
                                  <button type="button" className="pa-qlink" title="Koppla till befintligt verifikat" onClick={() => setMatchRow(r)}>
                                    Matcha
                                  </button>
                                  <button type="button" className="pa-qlink" onClick={() => setBookRow(r)}>
                                    Bokför
                                  </button>
                                </span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {/* Ignored rows never vanish silently: a standing line keeps them one click away. */}
          {rows.ignored.length > 0 && (
            <p className="pa-xs pa-muted" style={{ padding: '0 4px' }}>
              {rows.ignored.length === 1 ? '1 ignorerad händelse' : `${rows.ignored.length} ignorerade händelser`}.{' '}
              <button type="button" className="pa-qlink" onClick={() => setShowIgnored((v) => !v)}>
                {showIgnored ? 'Dölj' : 'Visa'}
              </button>
            </p>
          )}
        </div>
      </div>
      <BulkBar sel={sel} label={(k) => (k === 1 ? 'vald' : 'valda')} selectAll={`Markera alla (${tickable.length})`} clear="Avmarkera">
        <Btn kind="primary" onClick={() => setAsk({ rows: tickable.filter((r) => sel.ids.has(r.id)), bulk: true })}>
          Ignorera {n}
        </Btn>
      </BulkBar>
      <Dialog
        open={!!ask}
        onClose={() => setAsk(null)}
        narrow
        title={one ? 'Ignorera skattekontohändelsen?' : `Ignorera ${ask?.rows.length ?? 0} skattekontohändelser?`}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAsk(null)}>Avbryt</Btn>
            <Btn kind="primary" onClick={() => ask && ignore(ask.rows, ask.bulk)}>
              {one ? 'Ignorera' : `Ignorera ${ask?.rows.length ?? 0}`}
            </Btn>
          </>
        }
      >
        <p>
          {one
            ? `${one.text}, ${kr(one.amount)} (${one.date}) döljs från listan utan att bokföras. Använd för händelser som inte är firmans affärshändelser, till exempel rader från tiden före första räkenskapsåret. Du kan återställa den när som helst.`
            : `${ask?.rows.length ?? 0} händelser döljs från listan utan att bokföras. Använd för händelser som inte är firmans affärshändelser, till exempel privat skatt på en enskild firmas skattekonto. Du kan återställa dem när som helst under Ignorerade.`}
        </p>
      </Dialog>
      {bookRow && (
        <SkvBookDialog
          row={bookRow}
          onClose={() => setBookRow(null)}
          onMatch={() => {
            setMatchRow(bookRow)
            setBookRow(null)
          }}
        />
      )}
      {matchRow && <SkvMatchDialog row={matchRow} onClose={() => setMatchRow(null)} />}
    </Page>
  )
}

/** The site's page base ("" at the root), for a demo address opened in a new tab. */
const PAGE_BASE = ((import.meta.env.VITE_PAGE_BASE as string | undefined) ?? '/').replace(/\/$/, '')

/** "14 december 2026", as the app's formatDateLong. */
const dateLong = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`

/**
 * Bokför on a skattekonto row, as the app's SkattekontoBookDialog. A kommande row (the only unbooked
 * kind in the demo) opens in plain draft mode: Öppna som utkast makes a draft of 1630 against the
 * row's rule account, linked to the row, and opens it. A genomförd row with no rule would offer
 * Matcha mot verifikat or Skapa verifikat manuellt (the Ny verifikation form, linked once saved).
 */
function SkvBookDialog({ row, onClose, onMatch }: { row: SkvView; onClose: () => void; onMatch: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const draftMode = row.band === 'upcoming'
  const openDraft = () => {
    const id = act.skvDraft(row.id)
    if (!id) return toast('Kunde inte bokföra', 'Ingen bokföringsregel matchade händelsen.', { bad: true })
    toast('Utkast skapat', 'Granska och bokför verifikatet i Bokföring.')
    navigate(`/bookkeeping/${id}`)
  }
  return (
    <Dialog
      open
      onClose={onClose}
      title="Bokför skattekontohändelse"
      foot={
        draftMode ? (
          <>
            <Btn kind="ghost" onClick={onClose}>Tillbaka</Btn>
            <Btn kind="primary" onClick={openDraft}>Öppna som utkast</Btn>
          </>
        ) : (
          <>
            <Btn kind="ghost" onClick={onClose}>Tillbaka</Btn>
            <Btn kind="ghost" onClick={() => navigate(`/bookkeeping?skv=${encodeURIComponent(row.id)}`)}>Skapa verifikat manuellt</Btn>
            <Btn kind="primary" onClick={onMatch}>Matcha mot verifikat</Btn>
          </>
        )
      }
    >
      <p className="pa-muted" style={{ marginTop: -4, marginBottom: 4 }}>Granska uppgifterna innan du bekräftar</p>
      <dl className="pa-skvbook">
        <div>
          <dt>Händelse</dt>
          <dd>{row.text}</dd>
        </div>
        <div>
          <dt>Datum</dt>
          <dd className="pa-num">{row.date}</dd>
        </div>
        <div>
          <dt>Belopp</dt>
          <dd className={cx('pa-num', row.amount > 0 && 'pa-pos')}>
            {row.amount > 0 ? '+' : ''}
            {kr(row.amount)}
          </dd>
        </div>
      </dl>
      {!draftMode && (
        <p className="pa-xs pa-muted" style={{ marginTop: 4 }}>
          Ingen bokföringsregel matchade händelsen. Matcha den mot ett befintligt verifikat, eller skapa verifikatet manuellt i Bokföring.
        </p>
      )}
    </Dialog>
  )
}

/** Matcha mot befintligt verifikat, as the app's SkattekontoMatchDialog: verifikat with the row's amount
 *  on 1630 within 14 days, each with Koppla. */
function SkvMatchDialog({ row, onClose }: { row: SkvView; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [list] = useState(() => skvCandidates(b, row))
  return (
    <Dialog open onClose={onClose} wide title="Matcha mot befintligt verifikat" foot={<Btn kind="ghost" onClick={onClose}>Avbryt</Btn>}>
      <p className="pa-muted pa-num" style={{ marginTop: -4 }}>
        {row.date} • {row.text} • {kr(row.amount)}
      </p>
      {list.length === 0 ? (
        <p style={{ padding: '16px 0' }}>Hittade inga verifikat med en matchande rad på konto 1630.</p>
      ) : (
        <div className="pa-tablewrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
          <table className="pa-table">
            <thead>
              <tr>
                <th>Datum</th>
                <th>Verifikat</th>
                <th>Beskrivning</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((v) => (
                <tr key={v.id}>
                  <td className="is-date pa-num">{v.date}</td>
                  <td className="pa-num is-nowrap">V{v.no}</td>
                  <td className="is-cut">{v.text}</td>
                  <td className="pa-muted">Bokförd</td>
                  <td className="is-r">
                    <Btn
                      kind="primary"
                      onClick={() => {
                        act.linkSkv(row.id, v.id)
                        toast('Transaktion kopplad till verifikat')
                        onClose()
                      }}
                    >
                      Koppla
                    </Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Dialog>
  )
}

function OcrLine() {
  const toast = useToast()
  return (
    <span>
      OCR 1600000000000{' '}
      <button
        type="button"
        className="pa-link"
        onClick={async () => {
          await copyText('1600000000000')
          toast('OCR-numret är kopierat')
        }}
      >
        kopiera
      </button>{' '}
      · synkad i dag 06:14
    </span>
  )
}

// ---------------------------------------------------------------- Frister

/** The app's DEADLINE_TYPE_LABELS, in its order: what the form's Typ offers. */
const DL_TYPES: [DeadlineType, string][] = [
  ['delivery', 'Leverans'],
  ['approval', 'Godkännande'],
  ['invoicing', 'Fakturering'],
  ['report', 'Rapport'],
  ['revision', 'Revision'],
  ['other', 'Övrigt'],
]
const PRIOS: [NonNullable<Deadline['prio']>, string][] = [
  ['critical', 'Kritisk'],
  ['important', 'Viktig'],
  ['normal', 'Normal'],
]
/** A generated row is the app's 'tax' type; an own one has the type its form gave it. */
const typeOf = (d: Deadline): DeadlineType => d.type ?? (d.kind === 'other' ? 'other' : 'tax')
type DlSeg = 'skatt' | 'fakturering' | 'egna' | 'alla'
const SEG_TYPES: Record<Exclude<DlSeg, 'alla'>, DeadlineType[]> = { skatt: ['tax'], fakturering: ['invoicing'], egna: ['delivery', 'report', 'other'] }
/** The obligations that legally share the skattekonto's day (moms, AGI, F-skatt): two or more on one date are one row. */
const onSkattekonto = (d: Deadline & { doneAt?: string }) => !d.doneAt && d.kind !== 'other' && !d.type && (d.kind === 'moms' || d.kind === 'agi' || d.kind === 'fskatt' || d.kind === 'skatt')
/** "12 aug", as the app's deadlineDateLabel. */
const dayLabel = (iso: string) => `${Number(iso.slice(8, 10))} ${MON[Number(iso.slice(5, 7)) - 1]}`
const relOf = (iso: string) => {
  const n = daysBetween(TODAY, iso)
  return n === 0 ? 'Idag' : n === 1 ? 'Imorgon' : n < 0 ? (n === -1 ? '1 dag sedan' : `${-n} dagar sedan`) : n <= 14 ? `Om ${n} dagar` : null
}
type Dl = Deadline & { doneAt?: string }

/** The 28 px round mark: a check when done, a building for Bolagsverket's dates, else the type's icon. */
function DlMark({ d }: { d: Dl }) {
  const t = typeOf(d)
  const icon: IconName = d.doneAt ? 'check' : d.kind === 'ar' ? 'buildingOffice' : t === 'tax' ? 'buildingLibrary' : t === 'delivery' ? 'truck' : t === 'invoicing' || t === 'report' ? 'documentText' : 'calendarDays'
  return (
    <span className={cx('pa-dl-mark', d.kind === 'ar' && !d.doneAt && 'is-authority')} aria-hidden>
      <Icon name={icon} />
    </span>
  )
}

/** One deadline as the app's DeadlineRow: "12 aug · Title · Om 3 dagar" on one line, quiet actions on hover. */
function DlRow({ d, custName, onEdit, onToggle }: { d: Dl; custName: (id: string) => string; onEdit: (d: Dl) => void; onToggle: (d: Dl) => void }) {
  const done = !!d.doneAt
  const late = !done && d.date < TODAY
  const sub = [done ? null : relOf(d.date), d.time ? `kl ${d.time.slice(0, 5)}` : null, d.cust ? custName(d.cust) : null].filter((x): x is string => !!x)
  return (
    <div className={cx('pa-dl-row', done && 'is-done')} onClick={() => onEdit(d)}>
      <DlMark d={d} />
      <p className="pa-dl-line">
        <span className="pa-dl-date">{dayLabel(d.date)}</span>
        <span className="pa-dl-dot"> · </span>
        <span>{d.title}</span>
        {sub.length > 0 && (
          <span className={cx('pa-dl-sub', late && 'is-late')}>
            <span className="pa-dl-dot"> · </span>
            {sub.join(' · ')}
          </span>
        )}
      </p>
      <span className="pa-dl-acts">
        <button
          type="button"
          className="pa-quiet pa-reveal"
          onClick={(e) => {
            e.stopPropagation()
            onToggle(d)
          }}
        >
          {done ? 'Ångra klar' : 'Markera klar'}
        </button>
        <Btn
          kind="ghost"
          size="icon"
          icon="pencil"
          title={`Redigera ${d.title}`}
          className="pa-reveal pa-dl-pen"
          onClick={(e) => {
            e.stopPropagation()
            onEdit(d)
          }}
        />
      </span>
    </div>
  )
}

/** The skattekonto's obligations on one day as one row (the app's DeadlineGroupCard): the date once, each with its own Markera klar. */
function DlGroup({ items, onEdit, onToggle }: { items: Dl[]; onEdit: (d: Dl) => void; onToggle: (d: Dl) => void }) {
  return (
    <div className="pa-dl-row is-group">
      <DlMark d={items[0]} />
      <div className="pa-dl-main">
        <p className="pa-dl-line">
          <span className="pa-dl-date">{dayLabel(items[0].date)}</span>
          <span className="pa-dl-dot"> · </span>
          <span>Skattekonto</span>
        </p>
        <div className="pa-dl-subrows">
          {items.map((d) => (
            <div key={d.id} className="pa-dl-subrow" onClick={() => onEdit(d)}>
              <p className="pa-dl-subtitle">{d.title}</p>
              <button
                type="button"
                className="pa-quiet pa-reveal"
                onClick={(e) => {
                  e.stopPropagation()
                  onToggle(d)
                }}
              >
                Markera klar
              </button>
              <Btn
                kind="ghost"
                size="icon"
                icon="pencil"
                title={`Redigera ${d.title}`}
                className="pa-reveal pa-dl-pen"
                onClick={(e) => {
                  e.stopPropagation()
                  onEdit(d)
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

type DlDraft = { for: string; title: string; date: string; time: string; type: DeadlineType; prio: NonNullable<Deadline['prio']>; cust: string; notes: string }

export function DeadlinesPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const [showDone, setShowDone] = useKeptHere('visa-gjorda', false)
  const seg = (['skatt', 'fakturering', 'egna'].includes(q.get('typ') ?? '') ? q.get('typ') : 'alla') as DlSeg
  const list = seg === 'alla' ? b.deadlines : b.deadlines.filter((d) => SEG_TYPES[seg].includes(typeOf(d)))
  const open = list.filter((d) => !d.doneAt)
  const sections = [
    { key: 'overdue', label: 'Förfallna', items: open.filter((d) => d.date < TODAY) },
    { key: 'today', label: 'Idag', items: open.filter((d) => d.date === TODAY) },
    { key: 'upcoming', label: 'Kommande', items: open.filter((d) => d.date > TODAY) },
  ].filter((x) => x.items.length > 0)
  const done = list.filter((d) => d.doneAt)
  // Förfallna fakturor: the page's one attention line, as the app's.
  const overdueInv = b.invoices.filter((i) => invStatus(i) === 'overdue')
  const overdueSum = overdueInv.reduce((sum, i) => sum + i.total, 0)

  // Ny deadline (?new=1) and Redigera deadline (?frist=<id>); the half-typed form is kept across a reload.
  const editId = q.get('frist')
  const editing = editId ? b.deadlines.find((d) => d.id === editId) ?? null : null
  const formKey = q.get('new') === '1' ? 'new' : editing ? editing.id : null
  const fresh = (key: string): DlDraft =>
    editing && key === editing.id
      ? { for: key, title: editing.title, date: editing.date, time: editing.time ?? '', type: typeOf(editing), prio: editing.prio ?? 'normal', cust: editing.cust ?? '', notes: editing.notes ?? '' }
      : { for: key, title: '', date: TODAY, time: '', type: 'other', prio: 'normal', cust: '', notes: '' }
  const [draft, setDraft] = useKeptHere<DlDraft | null>('frist-utkast', null)
  const f = formKey ? (draft && draft.for === formKey ? draft : fresh(formKey)) : null
  const setF = (patch: Partial<DlDraft>) => f && setDraft({ ...f, ...patch })
  const [askDelete, setAskDelete] = useState(false)
  const closeForm = () => {
    setDraft(null)
    setAskDelete(false)
    setQ('new', null)
    setQ('frist', null)
  }
  const [confirm, setConfirm] = useState<Dl | null>(null)

  const edit = (d: Dl) => setQ('frist', d.id)
  const toggle = (d: Dl) => {
    // Ångra klar is a harmless revert: no question, as the app's.
    if (d.doneAt) {
      act.deadlineDone(d.id, d.title, true)
      toast(`"${d.title}" markerad som ej klar`)
      return
    }
    setConfirm(d)
  }
  const entries = (items: Dl[]) => {
    const byDate = new Map<string, Dl[]>()
    for (const d of items) if (onSkattekonto(d)) byDate.set(d.date, [...(byDate.get(d.date) ?? []), d])
    const seen = new Set<string>()
    const out: ({ kind: 'one'; d: Dl } | { kind: 'group'; date: string; items: Dl[] })[] = []
    for (const d of items) {
      const group = byDate.get(d.date)
      if (onSkattekonto(d) && group && group.length >= 2) {
        if (!seen.has(d.date)) {
          seen.add(d.date)
          out.push({ kind: 'group', date: d.date, items: group })
        }
        continue
      }
      out.push({ kind: 'one', d })
    }
    return out
  }
  const section = ({ key, label, items }: { key: string; label: string; items: Dl[] }) => (
    <section key={key}>
      <div className="pa-dl-head">
        <h2>{label}</h2>
        <span>{items.length}</span>
        <i aria-hidden />
      </div>
      <div>
        {entries(items).map((e) =>
          e.kind === 'group' ? (
            <DlGroup key={`skattekonto-${e.date}`} items={e.items} onEdit={edit} onToggle={toggle} />
          ) : (
            <DlRow key={e.d.id} d={e.d} custName={b.custName} onEdit={edit} onToggle={toggle} />
          ),
        )}
      </div>
    </section>
  )
  const save = () => {
    if (!f || !f.title.trim()) return
    const fields = { title: f.title.trim(), date: f.date || TODAY, time: f.time || undefined, type: f.type, prio: f.prio, cust: f.cust || undefined, notes: f.notes.trim() || undefined }
    if (editing && formKey === editing.id) {
      act.editDeadline(editing.id, { ...fields, type: editing.kind !== 'other' && f.type === 'tax' && !editing.type ? undefined : fields.type })
      toast('Deadline uppdaterad', 'Dina ändringar har sparats')
    } else {
      act.addDeadline(fields)
      toast('Deadline skapad', 'Din deadline har sparats')
    }
    closeForm()
  }
  return (
    <Page
      title="Frister"
      help={
        <>
          <p>Deadlines för moms, arbetsgivardeklaration och F-skatt skapas automatiskt från företagets skatteinställningar. Egna deadlines lägger du till med Ny deadline; klicka på en rad för att ändra den.</p>
          <p>
            <Link href="/settings/tax" className="pa-link">
              Öppna skatteinställningar
            </Link>
          </p>
        </>
      }
      actions={
        <>
          <Menu label="Fler val" className="pa-btn is-ghost is-icon is-tb" align="end" trigger={<Icon name="ellipsisHorizontal" />} items={[{ label: 'Prenumerera i din kalender', icon: 'calendarDays', href: '/settings/account' }]} />
          <Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Ny deadline</Btn>
        </>
      }
    >
      <div className="pa-dl-page">
        {overdueInv.length > 0 && (
          <AttnLine action={{ label: 'Visa fakturorna', href: '/invoices?f=overdue' }}>
            {overdueInv.length === 1 ? '1 förfallen faktura' : `${overdueInv.length} förfallna fakturor`} · {kr(overdueSum)}.
          </AttnLine>
        )}
        {b.deadlines.length === 0 ? (
          <Empty icon="calendarDays" title="Inga deadlines ännu." />
        ) : (
          <div className="pa-dl-list">
            <Seg
              label="Visa"
              items={[
                { id: 'skatt', label: 'Skatt' },
                { id: 'fakturering', label: 'Fakturering' },
                { id: 'egna', label: 'Egna' },
                { id: 'alla', label: 'Alla' },
              ]}
              value={seg}
              onChange={(v) => setQ('typ', v === 'alla' ? null : v)}
            />
            {list.length === 0 ? (
              <p className="pa-dl-none">
                Inga deadlines matchar filtret.{' '}
                <button type="button" className="pa-quiet" onClick={() => setQ('typ', null)}>
                  Visa alla
                </button>
              </p>
            ) : (
              <div className="pa-dl-thread">
                {sections.map(section)}
                {done.length > 0 && (
                  <button type="button" className="pa-dl-fold" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
                    {showDone ? 'Dölj klara' : `Visa klara (${done.length})`}
                  </button>
                )}
                {showDone && done.length > 0 && section({ key: 'completed', label: 'Klara', items: done })}
              </div>
            )}
          </div>
        )}
      </div>
      <Dialog
        open={!!confirm}
        narrow
        onClose={() => setConfirm(null)}
        title="Markera som klar?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setConfirm(null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                const d = confirm
                setConfirm(null)
                if (!d) return
                act.deadlineDone(d.id, d.title)
                toast(`"${d.title}" markerad som klar`, undefined, {
                  label: 'Ångra',
                  run: () => {
                    act.deadlineDone(d.id, d.title, true)
                    toast(`"${d.title}" markerad som ej klar`)
                  },
                })
              }}
            >
              Bekräfta
            </Btn>
          </>
        }
      >
        {confirm && <p className="pa-muted">{dayLabel(confirm.date)} · {confirm.title}</p>}
      </Dialog>
      <Dialog
        open={!!f}
        narrow
        onClose={closeForm}
        title={formKey && formKey !== 'new' ? 'Redigera deadline' : 'Ny deadline'}
        foot={
          f && (
            <>
              {editing && formKey === editing.id && (
                <span className="pa-dl-del">
                  {askDelete ? (
                    <>
                      <span className="pa-muted">Ta bort?</span>
                      <Btn kind="ghost" onClick={() => setAskDelete(false)}>Avbryt</Btn>
                      <Btn
                        kind="danger"
                        onClick={() => {
                          act.removeDeadline(editing.id, editing.title)
                          toast('Deadline borttagen')
                          closeForm()
                        }}
                      >
                        Ta bort
                      </Btn>
                    </>
                  ) : (
                    <Btn kind="ghost" onClick={() => setAskDelete(true)}>Ta bort</Btn>
                  )}
                </span>
              )}
              <Btn onClick={closeForm}>Avbryt</Btn>
              <Btn kind="primary" disabled={!f.title.trim()} onClick={save}>
                {formKey === 'new' ? 'Skapa' : 'Spara'}
              </Btn>
            </>
          )
        }
      >
        {f && (
          <form
            className="pa-form"
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <Field label="Titel *">
              <input className="pa-input" value={f.title} onChange={(e) => setF({ title: e.target.value })} placeholder="t.ex. Leverera video till Företag AB" required autoFocus={formKey === 'new'} />
            </Field>
            <div className="pa-row2">
              <Field label="Datum *">
                <input className="pa-input" type="date" value={f.date} onChange={(e) => setF({ date: e.target.value })} required />
              </Field>
              <Field label="Tid (valfritt)">
                <input className="pa-input" type="time" value={f.time} onChange={(e) => setF({ time: e.target.value })} />
              </Field>
            </div>
            <div className="pa-row2">
              <Field label="Typ *">
                <select className="pa-select" value={f.type} onChange={(e) => setF({ type: e.target.value as DeadlineType })}>
                  {f.type === 'tax' && <option value="tax">Skatt</option>}
                  {DL_TYPES.map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Prioritet">
                <select className="pa-select" value={f.prio} onChange={(e) => setF({ prio: e.target.value as DlDraft['prio'] })}>
                  {PRIOS.map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {b.customers.length > 0 && (
              <Field label="Kund (valfritt)">
                <select className="pa-select" value={f.cust} onChange={(e) => setF({ cust: e.target.value })}>
                  <option value="">Ingen kund</option>
                  {b.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="Anteckningar (valfritt)">
              <textarea className="pa-textarea" rows={3} value={f.notes} onChange={(e) => setF({ notes: e.target.value })} placeholder="Lägg till anteckningar..." />
            </Field>
          </form>
        )}
      </Dialog>
    </Page>
  )
}

export { Badge }


/** The momsredovisning the VAT page proposes for a period, as the app's vat-settlement: each momskonto
 *  (2610-2649) cleared by its balance in the period (momsredovisningar left out), and the net to 2650
 *  when there is VAT to pay or to 1650 when there is VAT to get back. On the period's last day. */
function vatProposalOf(b: Books, p: VatPeriod): VatProposal {
  const sums = new Map<string, number>()
  for (const v of b.vouchers) {
    if (v.date < p.from || v.date > p.to || v.kind === 'vat') continue
    for (const l of v.lines) if (/^26[1-4]\d$/.test(l.a)) sums.set(l.a, (sums.get(l.a) ?? 0) + l.d - l.c)
  }
  const lines: Line[] = [...sums.entries()]
    .filter(([, x]) => x !== 0)
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([a, x]) => ({ a, d: x < 0 ? -x : 0, c: x > 0 ? x : 0 }))
  const net = lines.reduce((s, l) => s + l.d - l.c, 0)
  if (lines.length > 0 && net !== 0) lines.push(net > 0 ? { a: '2650', d: 0, c: net } : { a: '1650', d: -net, c: 0 })
  // The app's period label: Kvartal 4 2026, December 2026, Helår 2026.
  const label = p.cadence === 'yearly' ? `Helår ${p.y}` : p.pick
  return { label, date: p.to, text: `Momsredovisning ${label}`, lines, ref: `vat-${p.key}` }
}

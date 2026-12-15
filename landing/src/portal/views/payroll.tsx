// Löner: Lönekörningar (list and one run, with its employer's declaration) and Anställda.
import { useState } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { ACCOUNTS, TODAY, type AbsenceReport, type PayInputReport } from '../model'
import { Icon } from '../icons'
import { lockRefusal, periodOf as periodStateOf, runChoices, runKey, runPayday, useStore, type Books, type DimTags } from '../store'
import { DimFieldsSlot, tagCodes } from './ledger'
import { AttnLine, Badge, Btn, Dialog, Empty, Field, KV, Menu, Page, Section, SplitButton, Switch, Table, useKeptHere, useQuery, useToast, type MenuItem, type SplitOption } from '../ui'
import { RegisterMenu } from '../dialogs'
import { dateText, isoOf, kr, MONTHS, nextWeekday, num } from '../format'
import { RunPayInputs } from './payinputs'
import { openPayslip } from './invkit'

const periodOf = (id: string) => id.replace(/^run-/, '')
/** The runs the list shows before Visa alla: a year of months, as the app's RUNS_SHOWN. */
const RUNS_SHOWN = 12

type RunView = Books['runs'][number]
/** A run's status as the app's (salary_runs.status): draft, review, approved, paid, booked. */
export const runStatusOf = (r: RunView): 'draft' | 'review' | 'approved' | 'paid' | 'booked' =>
  r.v ? 'booked' : r.state === 'paid' ? 'paid' : r.approved ? 'approved' : r.review ? 'review' : 'draft'
const RUN_STATUS = { draft: 'Utkast', review: 'Granskning', approved: 'Godkänd', paid: 'Betald', booked: 'Bokförd' } as const

/** The status as the app's list and run header show it: a chip while the run is under way (with its
 *  payout day in the list), muted text once paid or booked. */
function RunStatus({ r, note = false }: { r: RunView; note?: boolean }) {
  const st = runStatusOf(r)
  if (st === 'paid' || st === 'booked') return <span className="pa-muted">{RUN_STATUS[st]}</span>
  return (
    <span className="pa-runstatus">
      <Badge>{RUN_STATUS[st]}</Badge>
      {note && <span className="pa-muted pa-xs pa-num">utbetalning {r.payday}</span>}
    </span>
  )
}

export function SalaryRunsPage() {
  const { books: b, act } = useStore()
  const [, navigate] = useLocation()
  const toast = useToast()
  // Every run, newest first, as the app's list (no year filter): a year of months, then Visa alla.
  const runs = [...b.runs].reverse()
  const [all, setAll] = useKeptHere('alla', false)
  const firstTime = runs.length === 0 && b.employees.length === 0
  // Starta lönekörning names the month it makes, as the app's: the month after the latest run in one
  // click, the months before it behind the caret, each with its payment day and AGI month.
  const choices = runChoices(b.runs, TODAY)
  const start = (y: number, m: number) => {
    const { id, existed } = act.startRun(y, m)
    if (existed) toast(`Det finns redan en lönekörning för ${runKey(y, m)}.`, 'Öppnar den befintliga lönekörningen.')
    navigate(`/salary/${id}`)
  }
  const options: SplitOption[] = choices.map((c) => {
    const pay = runPayday(b, c.y, c.m)
    return {
      key: runKey(c.y, c.m),
      label: 'Starta lönekörning',
      suffix: runKey(c.y, c.m),
      icon: 'plus',
      description: c.hasRun ? 'Lönekörningen finns redan' : `Utbetalning ${pay} · AGI för ${pay.slice(0, 7)}`,
      disabled: c.hasRun,
      onSelect: () => start(c.y, c.m),
    }
  })
  const def = choices.find((c) => c.isDefault)
  return (
    <Page
      title="Lönekörningar"
      actions={!firstTime && def ? <SplitButton options={options} mode={runKey(def.y, def.m)} /> : undefined}
    >
      {firstTime ? (
        <Empty icon="users" title="Den 25:e sköter sig själv." text="Lägg till din första anställda: skatt, avgifter och AGI räknas fram och bokförs.">
          <Btn kind="primary" href="/salary/employees?new=1">Lägg till anställd</Btn>
        </Empty>
      ) : (
        <>
        <PayrollCycle />
        {runs.length === 0 && def ? (
          <Empty icon="banknotes" title="Den 25:e sköter sig själv." text={`${b.employees.length === 1 ? 'En anställd är på plats' : `${b.employees.length} anställda är på plats`}: skatt, avgifter och AGI räknas fram och bokförs.`}>
            <Btn kind="primary" onClick={() => start(def.y, def.m)}>Starta lönekörning</Btn>
          </Empty>
        ) : (
          <>
            <Table
              rows={all ? runs : runs.slice(0, RUNS_SHOWN)}
              rowKey={(r) => r.id}
              limit={1000}
              onRow={(r) => navigate(`/salary/${r.id}`)}
              cols={[
                { key: 'p', label: 'Period', cell: (r) => <span className="pa-num" style={{ color: 'var(--pa-strong)' }}>{periodOf(r.id)}</span>, phone: 'title' },
                { key: 's', label: 'Status', cell: (r) => <RunStatus r={r} note />, phone: 'sub' },
                { key: 'a', label: 'Anställda', align: 'r', cell: (r) => r.rows.length, phone: false },
                { key: 'b', label: 'Brutto', align: 'r', cell: (r) => num(r.rows.reduce((s, x) => s + x.gross, 0)), phone: false },
                { key: 'n', label: 'Netto', align: 'r', cell: (r) => num(r.rows.reduce((s, x) => s + x.net, 0)), phone: 'amount' },
              ]}
            />
            {!all && runs.length > RUNS_SHOWN && (
              <button type="button" className="pa-showall" onClick={() => setAll(true)}>
                Visa alla ({runs.length})
              </button>
            )}
          </>
        )}
        </>
      )}
      <AbsenceToDecide />
      <PayReportsToDecide />
    </Page>
  )
}

/** Utbetalning on a draft's header, as the app's: a date field, saved on leaving it or on Enter; an
 *  empty or unchanged value goes back to the run's day. */
function PaydayField({ r }: { r: RunView }) {
  const { act } = useStore()
  const toast = useToast()
  const [day, setDay] = useState(r.payday)
  const commit = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day === r.payday) {
      setDay(r.payday)
      return
    }
    act.setRunPayday(r.id, day)
    toast('Utbetalningsdag uppdaterad')
  }
  return (
    <input
      type="date"
      className="pa-input pa-rundate"
      value={day}
      onChange={(e) => setDay(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      aria-label="Ändra utbetalningsdag"
    />
  )
}

const ABSENCE_TYPE: Record<AbsenceReport['type'], string> = { sick: 'Sjukfrånvaro', vacation: 'Semester', vab: 'VAB', parental: 'Föräldraledighet', other_leave: 'Övrig ledighet' }

/** Frånvaro att godkänna, under the runs as on the app's payroll page: absence the staff reported
 *  through their own login. Shown only while something waits. Godkänn registers the days in the
 *  payroll calendar; Avslå asks first, then keeps the report with the decision. */
function AbsenceToDecide() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [rejecting, setRejecting] = useState<AbsenceReport | null>(null)
  const waiting = b.base.absence.filter((r) => !b.ov.absence[r.id])
  if (waiting.length === 0) return null
  const who = (r: AbsenceReport) => b.employees.find((e) => e.id === r.emp)?.name ?? 'Anställd'
  const dates = (r: AbsenceReport) => (r.from === r.to ? r.from : `${r.from} till ${r.to}`)
  return (
    <div id="rapporterat" style={{ marginTop: 32, scrollMarginTop: 64 }}>
      <Section title={`Frånvaro att godkänna (${waiting.length})`}>
        <p className="pa-muted pa-xs" style={{ marginBottom: 8 }}>
          Frånvaro som anställda rapporterat själva. Godkänd frånvaro registreras i lönekalendern och kommer med i lönekörningen som läser datumen.
        </p>
        <div className="pa-list">
          {waiting.map((r) => (
            <div key={r.id} className="pa-li">
              <span className="pa-li-icon"><Icon name="calendarDays" /></span>
              <div className="pa-li-main">
                <p className="pa-li-title">{who(r)} · {ABSENCE_TYPE[r.type]}{r.hours ? `, ${r.hours} h per dag` : ''}</p>
                <p className="pa-li-sub">
                  <span className="pa-num">{dates(r)}</span>
                  {r.note && ` · ${r.note}`}
                </p>
              </div>
              <span className="pa-li-acts">
                <Btn kind="ghost" onClick={() => setRejecting(r)}>Avslå</Btn>
                <Btn
                  onClick={() => {
                    act.decideAbsence(r.id, true)
                    toast('Frånvaron är godkänd', `${who(r)}: ${r.type === 'vab' ? 'VAB' : ABSENCE_TYPE[r.type].toLowerCase()} ${dates(r)} står i lönekalendern.`)
                  }}
                >
                  Godkänn
                </Btn>
              </span>
            </div>
          ))}
        </div>
        <p className="pa-xs pa-muted" style={{ marginTop: 8 }}>Godkänn skriver över timmar och anteckning på dagar av samma typ som redan finns i kalendern.</p>
      </Section>
      <Dialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Avslå frånvaroanmälan?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setRejecting(null)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                if (rejecting) {
                  act.decideAbsence(rejecting.id, false)
                  toast('Frånvaroanmälan är avslagen', `${who(rejecting)} ser beslutet.`)
                }
                setRejecting(null)
              }}
            >
              Avslå
            </Btn>
          </>
        }
      >
        <p>Ingen frånvaro registreras. Anmälan sparas som avslagen och den anställda ser beslutet.</p>
      </Dialog>
    </div>
  )
}

/** Tillägg att godkänna (#5153), under Frånvaro att godkänna as on the app's payroll page: restid or
 *  mattillägg the staff reported on the pay types opened to them. Godkänn writes the row into
 *  Löneunderlag (source anstalld), which the month's run pays at the pay type's à-pris; Avslå asks
 *  first, then keeps the report with the decision. Shown only while something waits. */
function PayReportsToDecide() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [rejecting, setRejecting] = useState<PayInputReport | null>(null)
  const waiting = b.base.payReports.filter((r) => !b.ov.payReports[r.id])
  if (waiting.length === 0) return null
  const who = (r: PayInputReport) => b.employees.find((e) => e.id === r.emp)?.name ?? 'Anställd'
  const qty = (r: PayInputReport) => `${String(r.qty).replace('.', ',')} ${r.unit}`
  return (
    <div id="tillagg" style={{ marginTop: 32, scrollMarginTop: 64 }}>
      <Section title={`Tillägg att godkänna (${waiting.length})`}>
        <p className="pa-muted pa-xs" style={{ marginBottom: 8 }}>
          Tillägg som anställda rapporterat själva, som restid eller mattillägg, på de lönearter du öppnat för dem. Godkänt tillägg betalas i lönekörningen som läser datumet, till löneartens à-pris.
        </p>
        <div className="pa-list">
          {waiting.map((r) => (
            <div key={r.id} className="pa-li">
              <span className="pa-li-icon"><Icon name="clock" /></span>
              <div className="pa-li-main">
                <p className="pa-li-title">{who(r)} · {r.text}, {qty(r)}</p>
                <p className="pa-li-sub">
                  <span className="pa-num">{r.date}</span> · à {kr(r.price)}
                  {r.note && ` · ${r.note}`}
                </p>
              </div>
              <span className="pa-li-acts">
                <Btn kind="ghost" onClick={() => setRejecting(r)}>Avslå</Btn>
                <Btn
                  onClick={() => {
                    act.decidePayReport(r.id, true)
                    toast('Tillägget är godkänt', `${who(r)}: ${r.text.toLowerCase()} ${qty(r)} den ${r.date} ligger i löneunderlaget.`)
                  }}
                >
                  Godkänn
                </Btn>
              </span>
            </div>
          ))}
        </div>
        <p className="pa-xs pa-muted" style={{ marginTop: 8 }}>Godkänt tillägg läggs i löneunderlaget och kommer med när lönekörningen beräknas.</p>
      </Section>
      <Dialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Avslå tillägget?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setRejecting(null)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                if (rejecting) {
                  act.decidePayReport(rejecting.id, false)
                  toast('Tillägget är avslaget', `${who(rejecting)} ser beslutet.`)
                }
                setRejecting(null)
              }}
            >
              Avslå
            </Btn>
          </>
        }
      >
        <p>Inget läggs i löneunderlaget. Rapporten sparas som avslagen och den anställda ser beslutet.</p>
      </Dialog>
    </div>
  )
}

export function SalaryRunPage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const dimsOn = b.settings['bk-dimensions'] !== false
  const toast = useToast()
  const [askChannel, setAskChannel] = useState(false)
  const [channel, setChannel] = useState<'email' | 'kivra' | 'billo'>('email')
  const [, navigate] = useLocation()
  // The confirm a menu item or the step bar asks first (the app's confirmAction).
  const [ask, setAsk] = useState<null | 'delete' | 'unapprove' | 'paid' | 'book'>(null)
  // Beräkning och verifikat, folded as the app's RunFoldSection; kept through a reload.
  const [underlag, setUnderlag] = useKeptHere('underlag', false)
  const r = b.runs.find((x) => x.id === id)
  if (!r)
    return (
      <Page title="Lönekörningen finns inte" parent={{ label: 'Lönekörningar', href: '/salary' }}>
        <Empty icon="banknotes" title="Lönekörningen finns inte">
          <Btn href="/salary">Till lönekörningarna</Btn>
        </Empty>
    </Page>
    )
  const gross = r.rows.reduce((s, x) => s + x.gross, 0)
  const tax = r.rows.reduce((s, x) => s + x.tax, 0)
  const net = gross - tax
  const [y, m] = periodOf(r.id).split('-').map(Number)
  const agiId = `agi-${y}-${m}`
  const agi = b.deadlines.find((d) => d.id === agiId)
  const v = b.voucher(r.v)
  // The app's RunProgressBar: a track of six segments with each step's name under it; done
  // segments are full, the step at hand half. On a phone, the track, the step at hand and a count.
  // A run the books paid before the visit went out with its payslips; one paid here has them once sent.
  const sent = (r.state === 'paid' && !b.ov.runs[`paid:${r.id}`]) || !!b.ov.runs[`payslips:${r.id}`]
  const st = runStatusOf(r)
  const period = periodOf(r.id)
  // The pay day has not come yet: Markera som betald and Bokför say so first, as the app's.
  const ahead = r.payday > TODAY
  const steps: [string, boolean][] = [
    ['Beräkna', true],
    ['Godkänn', !!r.approved || r.state === 'paid'],
    ['Lönebesked', sent],
    ['Betala', r.state === 'paid'],
    ['Bokför', !!v],
    ['AGI & skatt', !!agi?.doneAt],
  ]
  // Skicka lönebesked: with Kivra or Billo connected, the app asks how; else by e-mail at once.
  const mailboxes = (['kivra', 'billo'] as const).filter((p) => b.settings[`conn-${p}`] === true)
  const send = (how: 'email' | 'kivra' | 'billo') => {
    const withMail = r.rows.filter((x) => !!b.employees.find((e2) => e2.id === x.emp)?.email).length
    act.sendPayslips(r.id, how)
    toast('Lönebesked skickade', `${how === 'email' ? withMail : r.rows.length} skickade, ${how === 'email' ? r.rows.length - withMail : 0} hoppade över (saknar e-post).`)
  }
  const doneCount = steps.filter((s) => s[1]).length
  const active = steps.findIndex((s) => !s[1])
  // Kontroll (the app's run-review, #5092): while a run can still be approved, each payslip can be ticked
  // as looked at, and a row says what to look at first: here, absence its employee reported that waits.
  const reviewable = r.state === 'draft' && !r.approved
  const checkedCount = r.rows.filter((x) => b.ov.runs[`check:${r.id}:${x.emp}`]).length
  const warningsOf = (emp: string): string[] => {
    const n = b.base.absence.filter((a) => a.emp === emp && !b.ov.absence[a.id]).length + b.base.payReports.filter((a) => a.emp === emp && !b.ov.payReports[a.id]).length
    return n > 0 ? [`${n} ${n === 1 ? 'rapport väntar' : 'rapporter väntar'} på beslut`] : []
  }
  const statusDone = () => toast('Status uppdaterad')
  const startSend = () => (mailboxes.length ? setAskChannel(true) : send('email'))
  const markPaid = () => {
    if (ahead) setAsk('paid')
    else {
      act.markRunPaid(r.id)
      statusDone()
    }
  }
  // The one next step, in the bar at the page's foot as the app's (V7 long processes): Till granskning,
  // Godkänn, Skicka lönebesked (with the pay beside it until the payslips are out), Markera som betald,
  // Bokför, Lämna in AGI.
  const primary: { label: string; run: () => void } | null =
    st === 'draft'
      ? { label: 'Till granskning', run: () => { act.reviewRun(r.id); statusDone() } }
      : st === 'review'
        ? { label: 'Godkänn', run: () => { act.approveRun(r.id); statusDone() } }
        : st === 'approved'
          ? sent
            ? { label: 'Markera som betald', run: markPaid }
            : { label: 'Skicka lönebesked', run: startSend }
          : st === 'paid'
            ? { label: 'Bokför', run: () => setAsk('book') }
            : st === 'booked' && agi && !agi.doneAt
              ? { label: 'Lämna in AGI', run: () => document.getElementById('agi')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }) }
              : null
  const secondary = st === 'approved' && !sent ? { label: 'Markera som betald', run: markPaid } : null
  // Everything else behind "...", as the app's RunHeader.
  const rank = { draft: 0, review: 1, approved: 2, paid: 3, booked: 4 }[st]
  const menu: MenuItem[] = [
    ...(st === 'draft' || st === 'review'
      ? [{ label: 'Förhandsgranska', icon: 'eye' as const, onSelect: () => { setUnderlag(true); requestAnimationFrame(() => document.getElementById('underlag')?.scrollIntoView({ block: 'start' })) } }]
      : []),
    ...(rank >= 2 ? [{ label: b.ov.runs[`payslips:${r.id}`] ? 'Skicka lönebesked igen' : 'Skicka lönebesked', icon: 'paperAirplane' as const, onSelect: startSend }] : []),
    ...(st === 'review' || st === 'approved'
      ? [
          'sep' as const,
          st === 'review'
            ? { label: 'Tillbaka till utkast', icon: 'arrowLeftCircle' as const, onSelect: () => { act.revertRun(r.id); statusDone() } }
            : { label: 'Ångra godkännande', icon: 'arrowLeftCircle' as const, onSelect: () => setAsk('unapprove') },
        ]
      : []),
    ...(st === 'draft' ? ['sep' as const, { label: 'Radera utkast', icon: 'trash' as const, danger: true, onSelect: () => setAsk('delete') }] : []),
  ]
  const agiMonth = r.payday.slice(0, 7)
  // The verifikat Bokför makes (or made), as the app's preview under Beräkning och verifikat.
  const lines = v?.lines ?? [
    { a: '7210', d: gross, c: 0 },
    { a: '7510', d: r.fees, c: 0 },
    { a: '2710', d: 0, c: tax },
    { a: '2731', d: 0, c: r.fees },
    { a: '1930', d: 0, c: net },
  ]
  return (
    <Page
      title={`Lönekörning ${period}`}
      parent={{ label: 'Lönekörningar', href: '/salary' }}
      meta={
        <span className="pa-runhead">
          <RunStatus r={r} />
          <span className="pa-runfacts">
            Utbetalning {st === 'draft' ? <PaydayField key={r.payday} r={r} /> : <span className="pa-num">{r.payday}</span>}
            <span className="pa-runcount">
              {' · '}
              {r.rows.length === 1 ? '1 anställd' : `${r.rows.length} anställda`}
            </span>
            {agiMonth !== period && <> · AGI redovisas för {agiMonth} (utbetalningsmånaden)</>}
          </span>
        </span>
      }
      actions={
        menu.length > 0 && (
          <Menu label="Fler åtgärder" className="pa-btn is-ghost is-icon is-tb" align="end" width={240} trigger={<Icon name="ellipsisHorizontal" />} items={menu} />
        )
      }
    >
      <div className="pa-runrail" aria-label={`Lönekörningens steg, ${doneCount} av ${steps.length} klara`}>
        <ol>
          {steps.map(([label, done], i) => (
            <li key={label} className={done ? 'is-done' : i === active ? 'is-active' : undefined} aria-current={i === active ? 'step' : undefined}>
              <span aria-hidden />
              <p title={label}>{label}</p>
            </li>
          ))}
        </ol>
        <p className="pa-runrail-phone">
          <span className="pa-strong">{active >= 0 ? steps[active][0] : 'Allt klart för perioden'}</span>
          <span className="pa-xs pa-muted">{doneCount} av {steps.length} klara</span>
        </p>
      </div>
      <div className="pa-two">
        <div className="pa-stack">
          <Section title={reviewable ? `Anställda (${r.rows.length}) · ${checkedCount} av ${r.rows.length} kontrollerade` : `Anställda (${r.rows.length})`}>
            <div className="pa-tablewrap">
              <table className="pa-table">
                <thead>
                  <tr>
                    <th>Namn</th>
                    <th className="is-r">Brutto</th>
                    <th className="is-r pa-hide-phone">Skatt</th>
                    <th className="is-r">Netto</th>
                    <th className="pa-slipcol"><span className="pa-sr">Lönespec</span></th>
                  </tr>
                </thead>
                <tbody>
                  {r.rows.map((x) => {
                    const e = b.employees.find((e2) => e2.id === x.emp)
                    return (
                      <tr key={x.emp}>
                        <td className="is-strong">
                          {reviewable && (
                            // The run's Kontroll before the name, as the app's (#5092): the tick and what to look at.
                            <span className="pa-kontroll">
                              <input
                                type="checkbox"
                                className="pa-check"
                                checked={!!b.ov.runs[`check:${r.id}:${x.emp}`]}
                                onChange={(ev) => act.checkPayslip(r.id, x.emp, ev.target.checked)}
                                aria-label={`Kontrollerad: ${e?.name ?? 'anställd'}`}
                              />
                              {warningsOf(x.emp).length > 0 && (
                                <span className="pa-tipwrap" tabIndex={0} role="img" aria-label={warningsOf(x.emp).join(' · ')}>
                                  <CycleGlyph state="attention" />
                                  <span className="pa-tip" aria-hidden>{warningsOf(x.emp).join(' · ')}</span>
                                </span>
                              )}
                            </span>
                          )}
                          {e?.name}<span className="pa-muted pa-xs" style={{ fontWeight: 400 }}> · {e?.role}</span>
                          {/* The employee's default dimensions, read-only, as the app's run table. */}
                          {dimsOn && tagCodes(e?.dims) && <span className="pa-muted pa-xs pa-mono" style={{ fontWeight: 400 }}> {tagCodes(e?.dims)}</span>}
                        </td>
                        <td className="is-r">{num(x.gross)}</td>
                        <td className="is-r pa-hide-phone">{num(x.tax)}</td>
                        <td className="is-r">{num(x.net)}</td>
                        <td className="pa-slipcol">
                          {/* The employee's copy, as the app's PDF link: it follows the payslip settings. */}
                          <button type="button" className="pa-btn is-ghost is-icon" title="Visa lönespecifikationen som den anställda får den" aria-label={`Visa lönespecifikationen som ${e?.name ?? 'den anställda'} får den`} onClick={() => openPayslip(r.id, x.emp)}>
                            <Icon name="documentArrowDown" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                  <tr className="is-sum">
                    <td>Summa</td>
                    <td className="is-r">{num(gross)}</td>
                    <td className="is-r pa-hide-phone">{num(tax)}</td>
                    <td className="is-r">{num(net)}</td>
                    <td className="pa-slipcol" />
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>
          <RunPayInputs period={periodOf(r.id)} label={r.month} draft={r.state === 'draft' && !r.approved} />
          {agi && (
            <Section id="agi" title="Arbetsgivardeklaration">
              <div className="pa-note">
                <span style={{ flex: 1 }}>
                  {agi.doneAt ? (
                    <>Arbetsgivardeklarationen för {MONTHS[m - 1]} är lämnad ({agi.doneAt.slice(0, 10)}). {kr(tax + r.fees)} dras från skattekontot {dateText(agi.date)}.</>
                  ) : (
                    <>Arbetsgivardeklarationen för {MONTHS[m - 1]} lämnas senast {dateText(agi.date)}: avdragen skatt {kr(tax)} och arbetsgivaravgifter {kr(r.fees)}.</>
                  )}
                </span>
                {!agi.doneAt && r.state === 'paid' && (
                  <Btn kind="primary" onClick={() => { act.deadlineDone(agiId, agi.title); toast(`${agi.title} är lämnad`, 'Kvittensen från Skatteverket ligger i Arkiv.') }}>
                    Lämna till Skatteverket
                  </Btn>
                )}
              </div>
            </Section>
          )}
        </div>
        <Section title="Sammanställning">
          <KV
            rows={[
              ['Utbetalningsdag', r.payday],
              ['Bruttolön', num(gross)],
              ['Skatteavdrag', num(-tax)],
              ['Nettolön att betala', num(net)],
              ['Arbetsgivaravgifter 31,42 %', num(r.fees)],
              [<b key="t">Total lönekostnad</b>, <b key="v">{kr(gross + r.fees)}</b>],
            ]}
          />
        </Section>
      </div>
      {/* Beräkning och verifikat, folded as the app's: the verifikat Bokför makes, or made. */}
      <section id="underlag" className="pa-runfold">
        <button type="button" className="pa-runfold-btn" aria-expanded={underlag} onClick={() => setUnderlag((o) => !o)}>
          <Icon name="chevronRight" className={underlag ? 'is-open' : undefined} />
          Beräkning och ett verifikat
        </button>
        {underlag && (
          <div className="pa-runfold-body">
            <div className="pa-runfold-head">
              <h3>{v ? 'Bokförda verifikationer' : 'Verifikationer att bokföra'}</h3>
            </div>
            <div className="pa-runfold-entry">
              <div className="pa-runfold-title">
                <h4>Lön {r.month}</h4>
                {v && (
                  <Link href={`/bookkeeping/${v.id}`} className="pa-runfold-v" aria-label={`Öppna verifikat V${v.no}`}>
                    V{v.no}
                  </Link>
                )}
              </div>
              <div className="pa-tablewrap">
                <table className="pa-table">
                  <thead>
                    <tr>
                      <th>Konto</th>
                      <th className="is-r">Debet</th>
                      <th className="is-r">Kredit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l, i) => (
                      <tr key={i}>
                        <td>
                          <span className="pa-mono">{l.a}</span> <span className="pa-muted">{ACCOUNTS[l.a] ?? ''}</span>
                        </td>
                        <td className="is-r pa-num">{l.d ? num(l.d) : ''}</td>
                        <td className="is-r pa-num">{l.c ? num(l.c) : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </section>
      {primary && (
        <div className="pa-stepbar">
          {secondary && <Btn onClick={secondary.run}>{secondary.label}</Btn>}
          <Btn kind="primary" onClick={primary.run}>{primary.label}</Btn>
        </div>
      )}
      <Dialog
        open={ask === 'delete'}
        narrow
        onClose={() => setAsk(null)}
        title="Radera utkast?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAsk(null)}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                setAsk(null)
                act.deleteRun(r.id)
                toast('Utkast raderat')
                navigate('/salary', { replace: true })
              }}
            >
              Radera utkast
            </Btn>
          </>
        }
      >
        <p>Radera utkastet för {period}? Alla anställda och beräkningar i körningen tas bort. Detta kan inte ångras.</p>
      </Dialog>
      <Dialog
        open={ask === 'unapprove'}
        narrow
        onClose={() => setAsk(null)}
        title="Ångra godkännande?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAsk(null)}>Avbryt</Btn>
            <Btn kind="primary" onClick={() => { setAsk(null); act.unapproveRun(r.id); statusDone() }}>Ångra godkännande</Btn>
          </>
        }
      >
        <p>Godkännandet återkallas och körningen går tillbaka till granskning.</p>
        {b.ov.runs[`payslips:${r.id}`] && <p style={{ marginTop: 10 }}>Lönebesked har redan skickats och behöver skickas om efter ny beräkning.</p>}
      </Dialog>
      <Dialog
        open={ask === 'paid'}
        narrow
        onClose={() => setAsk(null)}
        title="Har lönen redan betalats ut?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAsk(null)}>Avbryt</Btn>
            <Btn kind="primary" onClick={() => { setAsk(null); act.markRunPaid(r.id); statusDone() }}>Markera som betald</Btn>
          </>
        }
      >
        <p>
          Utbetalningsdagen är {r.payday} och har inte kommit än. När körningen sedan bokförs, bokförs nettolönen som utbetald från bankkontot den dagen. Markera den som betald bara om lönen redan har gått ut eller ligger klar för utbetalning i banken.
        </p>
      </Dialog>
      <Dialog
        open={ask === 'book'}
        narrow
        onClose={() => setAsk(null)}
        title="Bokför lönekörningen?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAsk(null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                setAsk(null)
                // As the app's bookingPeriodRefusal: the payday must fall in an open, unlocked period.
                const p = periodStateOf(b, r.payday)
                const why =
                  p === 'none'
                    ? 'Det finns ingen räkenskapsperiod som täcker det valda datumet. Skapa eller öppna räkenskapsåret först.'
                    : p === 'closed'
                      ? `Räkenskapsåret ${r.payday.slice(0, 4)} är stängt.`
                      : lockRefusal(b, r.payday)
                if (why) toast('Kunde inte uppdatera status', why, { bad: true })
                else {
                  act.bookRun(r.id)
                  statusDone()
                }
              }}
            >
              Bokför
            </Btn>
          </>
        }
      >
        <div className="pa-dlgparas">
          <p>Lönekörningen för {period} bokförs nu som verifikationer med datum {r.payday}, lönens utbetalningsdag.</p>
          <p>Nettolönen bokförs som utbetald från bankkontot samma dag.</p>
          {ahead && <p>Utbetalningsdagen {r.payday} har inte kommit än, så lönen bokförs innan den är utbetald.</p>}
          <p>Efteråt ändras körningen bara genom en korrigering, som vänder verifikationerna (storno).</p>
        </div>
      </Dialog>
      <Dialog
        open={askChannel}
        narrow
        onClose={() => setAskChannel(false)}
        title="Hur ska lönebeskeden skickas?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAskChannel(false)}>Avbryt</Btn>
            <Btn
              kind="primary"
              onClick={() => {
                setAskChannel(false)
                send(channel)
              }}
            >
              Skicka lönebesked
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <p className="pa-muted" style={{ margin: 0 }}>Lönebesked för {r.month} till alla anställda i körningen.</p>
          {([['email', 'E-post (länk)', 'En säker länk till var och en som har en e-postadress.'], ...(mailboxes.includes('kivra') ? [['kivra', 'Kivra först, e-post till övriga', 'Till dem som har Kivra. Övriga får länken med e-post.']] : []), ...(mailboxes.includes('billo') ? [['billo', 'Billo först, e-post till övriga', 'Billo når alla med personnummer. Den som saknar Billo får en länk via sms eller e-post och loggar in med BankID.']] : [])] as [typeof channel, string, string][]).map(([k, label, hint]) => (
            <label key={k} className="pa-radiorow">
              <input type="radio" name="kanal" checked={channel === k} onChange={() => setChannel(k)} />
              <span>
                <span className="pa-strong" style={{ display: 'block' }}>{label}</span>
                <span className="pa-xs pa-muted">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </Dialog>
    </Page>
  )
}

export function EmployeesPage() {
  const { books: b, act } = useStore()
  const dimsOn = b.settings['bk-dimensions'] !== false
  const toast = useToast()
  const [q, setQ] = useQuery()
  const [f, setF] = useState({ first: '', last: '', email: '', role: '', start: TODAY, salary: '', table: 33, dims: {} as DimTags })
  const year = Number(TODAY.slice(0, 4))
  const ok = f.first.trim() && f.last.trim() && Number(f.salary) > 0
  const [, navigate] = useLocation()
  // Inactive staff leave the list; the switch shows them, as the app's (only when there are any).
  const inactive = b.employees.filter((e) => e.inactive).length
  const [showOff, setShowOff] = useKeptHere<boolean | null>('visa-inaktiva', null)
  const showInactive = showOff ?? (inactive > 0 && inactive === b.employees.length)
  const rows = showInactive ? b.employees : b.employees.filter((e) => !e.inactive)
  return (
    <Page title="Anställda" actions={<><RegisterMenu register="employees" /><Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Ny anställd</Btn></>}>
      {inactive > 0 && (
        <div className="pa-toolbar">
          <label className="pa-showoff">
            <Switch small on={showInactive} onChange={setShowOff} label="Visa inaktiva" />
            <span className="pa-muted">Visa inaktiva</span>
          </label>
        </div>
      )}
      <Table
        rows={rows}
        rowKey={(e) => e.id}
        onRow={(e) => navigate(`/salary/employees/${e.id}`)}
        empty={<Empty icon="users" title="Inga anställda" text="Lägg till anställda för att kunna skapa lönekörningar och arbetsgivardeklarationer."><Btn kind="primary" onClick={() => setQ('new', '1')}>Lägg till anställd</Btn></Empty>}
        cols={[
          { key: 'n', label: 'Namn', cell: (e) => <span style={{ color: 'var(--pa-strong)' }}>{e.name}{e.inactive && <> <Badge>Inaktiv</Badge></>}</span>, phone: 'title' },
          { key: 'r', label: 'Befattning', cell: (e) => e.role, phone: 'sub' },
          { key: 't', label: 'Typ', cell: (e) => (/VD/.test(e.role) ? 'Företagsledare' : 'Anställd'), phone: false },
          { key: 'l', label: 'Lön', align: 'r', cell: (e) => num(e.salary[year] ?? Object.values(e.salary).slice(-1)[0] ?? 0), phone: 'amount' },
          { key: 's', label: 'Anställd sedan', cell: (e) => e.start, cls: 'is-date', phone: 'sub' },
          { key: 'k', label: 'Skattetabell', cell: (e) => `Tabell ${e.table}, kol 1`, phone: false },
        ]}
      />
      <p className="pa-xs pa-muted" style={{ marginTop: 10 }}>{rows.length} registrerade</p>
      <Dialog hold="form"
        open={q.get('new') === '1'}
        onClose={() => setQ('new', null)}
        title="Ny anställd"
        drawer
        foot={
          <>
            <Btn kind="ghost" onClick={() => setQ('new', null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!ok}
              onClick={() => {
                const name = `${f.first.trim()} ${f.last.trim()}`
                const dims = Object.fromEntries(Object.entries(f.dims).filter(([, c]) => !!c)) as DimTags
                act.addEmployee({ name, role: f.role.trim() || 'Anställd', start: f.start, salary: Math.round(Number(f.salary)), email: f.email, table: f.table, dims: Object.keys(dims).length ? dims : undefined })
                toast(`${name} är tillagd`, 'Följer med i nästa lönekörning.')
                setF({ first: '', last: '', email: '', role: '', start: TODAY, salary: '', table: 33, dims: {} })
                setQ('new', null)
              }}
            >
              Skapa anställd
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <div className="pa-row2">
            <Field label="Förnamn">
              <input className="pa-input" value={f.first} onChange={(e) => setF({ ...f, first: e.target.value })} autoFocus />
            </Field>
            <Field label="Efternamn">
              <input className="pa-input" value={f.last} onChange={(e) => setF({ ...f, last: e.target.value })} />
            </Field>
          </div>
          <Field label="E-post" hint="Krävs för lönebesked">
            <input className="pa-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
          <Field label="Befattning">
            <input className="pa-input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} placeholder="T.ex. Utvecklare" />
          </Field>
          <div className="pa-row2">
            <Field label="Anställningsdatum">
              <input className="pa-input" type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
            </Field>
            <Field label="Månadslön (brutto)">
              <input className="pa-input is-num" inputMode="numeric" value={f.salary} onChange={(e) => setF({ ...f, salary: e.target.value })} />
            </Field>
          </div>
          <Field label="Skattetabell">
            <select className="pa-select" value={f.table} onChange={(e) => setF({ ...f, table: Number(e.target.value) })}>
              {[29, 30, 31, 32, 33, 34, 35].map((t) => (
                <option key={t} value={t}>Tabell {t}, kolumn 1</option>
              ))}
            </select>
          </Field>
          {dimsOn && (
            <div className="pa-field">
              <span className="pa-label">Dimensioner (standard)</span>
              <DimFieldsSlot value={f.dims} onChange={(t) => setF({ ...f, dims: t })} />
              <span className="pa-hint">Föreslås på lönekostnadsrader vid bokföring av lönekörningar.</span>
            </div>
          )}
        </div>
      </Dialog>
    </Page>
  )
}

export { Link }

// ---------------------------------------------------------------- the month's payroll as a checklist

type CycleKey = 'inputs' | 'calculate' | 'approve' | 'pay' | 'payslips' | 'agi' | 'book'
type CycleState = 'done' | 'current' | 'attention' | 'upcoming'
// The payslips go out before the pay, so an employee can point out a missed day while the run can
// still be calculated again, as the app's payroll cycle since #5132.
const CYCLE_STEPS: [CycleKey, string][] = [
  ['inputs', 'Underlag'],
  ['calculate', 'Räkna'],
  ['approve', 'Godkänn'],
  ['payslips', 'Lönebesked'],
  ['pay', 'Betala ut'],
  ['agi', 'Arbetsgivardeklaration'],
  ['book', 'Bokför'],
]

/** The banking day before a date (weekends skipped), when an approval must be in for the pay to arrive. */
function bankDayBefore(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`)
  do d.setUTCDate(d.getUTCDate() - 1)
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6)
  return d.toISOString().slice(0, 10)
}

/** The app's status glyph: a filled circle with the mark cut out; an empty ring for a later step. */
function CycleGlyph({ state }: { state: CycleState }) {
  if (state === 'upcoming') return <span className="pa-cycle-ring" aria-hidden />
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden className={`pa-cycle-glyph is-${state}`}>
      <circle cx="8" cy="8" r="6.5" />
      {state === 'done' ? (
        <path d="m5.3 8.2 1.8 1.8 3.6-3.8" fill="none" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      ) : state === 'current' ? (
        <>
          <path d="M8 7.2v3.6" fill="none" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="8" cy="5.1" r="0.8" className="is-dot" />
        </>
      ) : (
        <>
          <path d="M8 4.8v3.6" fill="none" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="8" cy="10.9" r="0.8" className="is-dot" />
        </>
      )}
    </svg>
  )
}

/** Lönen för <månad>, at the top of Lönekörningar as the app's PayrollCycleSection (#5087): the month in
 *  progress as seven steps, each done or not, who takes it and by when, and a link for the step to take
 *  now. The month is the oldest run not yet booked with its declaration filed. */
function PayrollCycle() {
  const { books: b } = useStore()
  const open = [...b.runs].sort((x, y) => (x.id < y.id ? -1 : 1)).find((r) => {
    const [y, m] = periodOf(r.id).split('-').map(Number)
    return !(b.voucher(r.v) && b.deadlines.find((d) => d.id === `agi-${y}-${m}`)?.doneAt)
  })
  if (!open) return null
  const [y, m] = periodOf(open.id).split('-').map(Number)
  const agi = b.deadlines.find((d) => d.id === `agi-${y}-${m}`)
  // The declaration for the payout month is due the 12th of the month after (the 17th in January
  // and August), the next weekday when that is a weekend; the demo's deadline list ends with 2026.
  const [ny, nm] = m === 12 ? [y + 1, 1] : [y, m + 1]
  const agiDue = agi?.date ?? nextWeekday(isoOf(ny, nm, nm === 1 || nm === 8 ? 17 : 12))
  // What the staff reported and waits for a decision: absence (Frånvaro att godkänna) and tillägg.
  const reports = b.base.absence.filter((r) => !b.ov.absence[r.id]).length + b.base.payReports.filter((r) => !b.ov.payReports[r.id]).length
  const paid = open.state === 'paid'
  const approved = paid || !!open.approved
  const done: Record<CycleKey, boolean> = {
    inputs: reports === 0 || approved,
    calculate: open.rows.length > 0,
    approve: approved,
    pay: paid,
    payslips: paid || !!b.ov.runs[`payslips:${open.id}`],
    agi: !!agi?.doneAt,
    book: !!b.voucher(open.v),
  }
  const approveBy = bankDayBefore(open.payday)
  const due: Record<CycleKey, string | null> = { inputs: approveBy, calculate: approveBy, approve: approveBy, pay: open.payday, payslips: open.payday, agi: agiDue, book: null }
  const next = CYCLE_STEPS.find(([k]) => !done[k])?.[0] ?? null
  const stateOf = (k: CycleKey): CycleState =>
    done[k] ? 'done' : k === 'inputs' && reports > 0 ? 'attention' : due[k] !== null && due[k]! < TODAY ? 'attention' : k === next ? 'current' : 'upcoming'
  const reporters = new Set([...b.base.absence, ...b.base.payReports].map((r) => r.emp)).size
  const sentence = (k: CycleKey): string => {
    switch (k) {
      case 'inputs':
        if (reports > 0) return `${reports} ${reports === 1 ? 'rapport' : 'rapporter'} från anställda väntar på ditt beslut`
        return done.inputs && reporters > 0 ? `${reporters} ${reporters === 1 ? 'anställd rapporterar själv' : 'anställda rapporterar själva'}, inget väntar` : 'Inget väntar'
      case 'calculate':
        return done.calculate ? 'Räknad' : 'Lönekörningen är inte räknad'
      case 'approve':
        return done.approve ? 'Godkänd' : `senast ${approveBy}, så att lönen når fram på lönedagen`
      case 'pay':
        return done.pay ? 'Utbetald' : `lönedag ${open.payday}`
      case 'payslips':
        return done.payslips ? 'Skickade' : 'inte skickade'
      case 'agi':
        return done.agi ? 'Lämnad' : `lämnas och betalas senast ${agiDue}`
      case 'book':
        return done.book ? 'Bokförd' : 'när lönen är utbetald'
    }
  }
  const actor = (k: CycleKey) => (k === 'inputs' && reports === 0 && reporters > 0 ? 'Anställda' : 'Du')
  const action = (k: CycleKey) =>
    k === 'inputs' && reports > 0 ? (
      <a href="#rapporterat" className="pa-cycle-link" onClick={(e) => { e.preventDefault(); document.getElementById('rapporterat')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>
        Visa rapporterna
      </a>
    ) : (
      <Link href={`/salary/${open.id}`} className="pa-cycle-link">Öppna lönekörningen</Link>
    )
  const month = `${MONTHS[m - 1]} ${y}`
  const doneCount = CYCLE_STEPS.filter(([k]) => done[k]).length
  return (
    <section className="pa-cycle" aria-label={`Lönen för ${month}`}>
      <div className="pa-cycle-head">
        <Icon name="clipboardDocumentCheck" />
        <h3>Lönen för {month}</h3>
        <span className="pa-num">{doneCount} av {CYCLE_STEPS.length} klara · utbetalning {open.payday}</span>
        <span className="pa-cycle-rule" aria-hidden />
      </div>
      <ul>
        {CYCLE_STEPS.map(([k, label]) => {
          const st = stateOf(k)
          const now = k === next || st === 'attention'
          return (
            <li key={k} className={`is-${st}`}>
              <CycleGlyph state={st} />
              <span className="pa-cycle-text">
                <span className="pa-cycle-step">{label}</span>
                <span className="pa-muted"> · </span>
                <span className="pa-num">{sentence(k)}</span>
              </span>
              <span className="pa-cycle-actor">{st !== 'done' ? actor(k) : ''}</span>
              <span className="pa-cycle-act">{now && st !== 'done' ? action(k) : null}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

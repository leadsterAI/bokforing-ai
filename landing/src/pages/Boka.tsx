import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Container, appLink, useLead, LEAD_FAILED, Pil } from '../ui'
import { BOOKING_URL, LEAD_URL, BRAND } from '../brand'

/*
 * Book a call: a short question flow, then a time picker and a name + e-mail
 * form. Without a booking page (VITE_BOOKING_URL) the chosen time is a request that
 * goes to us the way every form here does (useLead): posted to the form address
 * (VITE_LEAD_URL), or else written into a mail to us in the visitor's mail program.
 * The last screen says which, and that we confirm the time; it never says the time
 * is booked, since no calendar holds it. With a booking page, the last step asks for
 * name and e-mail and opens the real calendar with them and the answers filled in,
 * as theirs hands over to Cal.com.
 */

/** The booking page with name, e-mail and the answers filled in (Calendly reads the notes as a1, Cal.com as notes). */
function bookingLink(slot: Slot, notes: string[]) {
  const url = new URL(BOOKING_URL)
  url.searchParams.set('name', slot.name.trim())
  url.searchParams.set('email', slot.email.trim())
  if (notes.length) url.searchParams.set(url.hostname.endsWith('calendly.com') ? 'a1' : 'notes', notes.join('\n'))
  return url.toString()
}

type Segment = 'byra' | 'foretag' | 'utvecklare' | 'kund'
type Step = 'segment' | 'storlek' | 'system' | 'bygge' | 'ai' | 'mal' | 'konto' | 'tid'

type Answers = {
  segment?: Segment
  storlek?: string
  system?: string
  bygge?: string
  ai?: string
  mal?: string
  konto?: 'ja' | 'nej'
}

type Slot = { day?: string; time?: string; name: string; email: string }

const SEGMENTS: { id: Segment; name: string }[] = [
  { id: 'byra', name: 'En redovisningsbyrå' },
  { id: 'foretag', name: 'Ett bolag' },
  { id: 'utvecklare', name: 'En utvecklare eller ett plattformsbolag' },
  { id: 'kund', name: 'Jag har redan ett konto' },
]

const SIZES: Record<'byra' | 'foretag', string[]> = {
  byra: ['1–10 klienter', '11–50 klienter', '51–200 klienter', 'Över 200 klienter'],
  foretag: ['Bara jag', '2–10 personer', '11–50 personer', 'Över 50 personer'],
}

const SYSTEMS: { id: string; name: string }[] = [
  { id: 'fortnox', name: 'Fortnox' },
  { id: 'bokio', name: 'Bokio' },
  { id: 'visma', name: 'Visma' },
  { id: 'annat', name: 'Något annat system' },
  { id: 'inget', name: 'Inget ännu' },
]

const BUILDS = ['En koppling till vårt eget bolag', 'Bokföring inne i vår egen produkt', 'En AI-agent som bokför', 'Vet inte ännu']

const AI_LEVELS: { id: string; name: string }[] = [
  { id: 'ingen', name: 'Har inte testat ännu' },
  { id: 'provat', name: 'Har testat ChatGPT eller Claude' },
  { id: 'vecka', name: 'Använder AI varje vecka' },
  { id: 'bygger', name: 'Bygger egna agenter eller flöden' },
]

const GOALS: Record<Segment, string[]> = {
  byra: ['Flytta klienter från vårt nuvarande system', 'Vad det kostar för en byrå', 'Hur en månad ser ut för en klient'],
  foretag: ['Byta system och få med historiken', 'Hur en vanlig månad ser ut', 'Vad det kostar för oss'],
  utvecklare: ['Bygga mot API:et', 'Koppla en egen agent via MCP', 'Bygga in bokföring i vår produkt'],
  kund: ['Hjälp med flytten från mitt gamla system', 'Hjälp att komma igång', 'Jag har fastnat och vill visa var'],
}

// Pages that link here with ?fran=… and what they answer for the visitor.
const FROM: Record<string, Partial<Answers>> = {
  inhouse: { segment: 'foretag' },
  konsulter: { segment: 'foretag' },
  startups: { segment: 'foretag' },
  priser: { segment: 'foretag' },
  byraer: { segment: 'byra' },
  utvecklare: { segment: 'utvecklare' },
}

const STORE = 'boka:v1'

function stepsFor(a: Answers): Step[] {
  const s: Step[] = ['segment']
  if (a.segment === 'byra' || a.segment === 'foretag') s.push('storlek', 'system')
  if (a.segment === 'utvecklare') s.push('bygge')
  if (a.segment !== 'kund') s.push('ai')
  s.push('mal')
  if (a.segment === 'kund') s.push('ai')
  if (a.segment !== 'kund') s.push('konto')
  s.push('tid')
  return s
}

function isDone(step: Step, a: Answers): boolean {
  switch (step) {
    case 'segment':
      return !!a.segment
    case 'storlek':
      return !!a.storlek
    case 'system':
      return !!a.system
    case 'bygge':
      return !!a.bygge
    case 'ai':
      return !!a.ai
    case 'mal':
      return (a.mal ?? '').trim().length >= 10
    case 'konto':
      return !!a.konto
    case 'tid':
      return false
  }
}

const firstOpen = (a: Answers): Step => stepsFor(a).find((s) => !isDone(s, a)) ?? 'tid'
const systemName = (id?: string) => SYSTEMS.find((s) => s.id === id)?.name ?? id ?? ''
const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())

type Saved = { answers: Answers; step: Step; booked: boolean; slot: Slot; fran?: string }

function initial(): Saved & { preset: Step[] } {
  const params = new URLSearchParams(window.location.search)
  const fran = params.get('fran') ?? undefined
  const preset: Answers = { ...(fran && FROM[fran] ? FROM[fran] : {}) }
  const sys = params.get('system')
  if (sys && SYSTEMS.some((s) => s.id === sys)) preset.system = sys
  const presetSteps = (['segment', 'system'] as Step[]).filter((s) => isDone(s, preset))

  let saved: Saved | null = null
  try {
    const raw = window.sessionStorage.getItem(STORE)
    saved = raw ? (JSON.parse(raw) as Saved) : null
  } catch {
    saved = null
  }
  if (saved && typeof saved.answers === 'object' && (!fran || saved.fran === fran)) {
    const answers = { ...preset, ...saved.answers }
    const steps = stepsFor(answers)
    const open = firstOpen(answers)
    const step = steps.includes(saved.step) && steps.indexOf(saved.step) <= steps.indexOf(open) ? saved.step : open
    return {
      answers,
      step: saved.booked ? 'tid' : step,
      booked: !!saved.booked,
      slot: saved.slot ?? { name: '', email: '' },
      fran: saved.fran ?? fran,
      preset: presetSteps,
    }
  }
  return { answers: preset, step: firstOpen(preset), booked: false, slot: { name: '', email: '' }, fran, preset: presetSteps }
}

/* ------------------------------------------------------------------ */
/* Small UI pieces                                                      */
/* ------------------------------------------------------------------ */

function Arrow({ out = false }: { out?: boolean }) {
  return <Pil ut={out} />
}

function CheckMark() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
      <path d="M5.5 12.5 10 17l8.5-9.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const primaryBtn =
  'inline-flex h-11 items-center gap-1.5 rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)] disabled:cursor-not-allowed disabled:opacity-40'
const ghostBtn =
  'inline-flex h-11 items-center gap-1.5 rounded-md bg-white px-[18px] text-[14px] font-medium text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]'

function Choices({ options, value, onPick }: { options: { id: string; name: string }[]; value?: string; onPick: (id: string) => void }) {
  return (
    <div role="group" aria-labelledby="boka-fraga" className="mt-6 overflow-hidden rounded-[14px] border border-line bg-white shadow-[0_1px_2px_rgb(26_20_16/0.04)]">
      {options.map((o, i) => {
        const sel = value === o.id
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={sel}
            onClick={() => onPick(o.id)}
            className={`group relative flex min-h-[58px] w-full cursor-pointer items-center gap-3.5 px-[18px] py-3 text-left text-ink transition-colors duration-200 [@media(hover:hover)]:hover:bg-[rgb(26_20_16/0.03)] active:bg-[rgb(26_20_16/0.09)] active:duration-0 ${
              sel ? 'font-medium' : ''
            } ${i ? "before:absolute before:left-[18px] before:right-0 before:top-0 before:h-px before:bg-line before:content-['']" : ''}`}
          >
            <span className="min-w-0 flex-1 text-[16px] leading-[1.3]">{o.name}</span>
            <span className={`grid flex-none place-items-center transition-colors duration-150 ${sel ? 'text-ink' : 'text-muted-2 group-hover:text-ink'}`}>
              {sel ? (
                <CheckMark />
              ) : (
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m6 3.5 4.5 4.5L6 12.5" /></svg>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Title({ children, refEl, balance = false }: { children: React.ReactNode; refEl: React.RefObject<HTMLHeadingElement | null>; balance?: boolean }) {
  return (
    <h2 ref={refEl} tabIndex={-1} id="boka-fraga" className={`mt-2 font-sans text-[24px] font-semibold leading-[1.2] tracking-[-0.012em] text-ink outline-none md:text-[28px] ${balance ? 'text-balance' : ''}`}>
      {children}
    </h2>
  )
}

/* ------------------------------------------------------------------ */
/* Time picker and contact form                                         */
/* ------------------------------------------------------------------ */

const TIMES = ['09:00', '09:30', '10:00', '10:30', '11:00', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00']

// Fixed Swedish days off (the moving ones are left out on purpose).
const HOLIDAYS = ['01-01', '01-06', '05-01', '06-06', '12-24', '12-25', '12-26', '12-31']

function nextWeekdays(n: number): Date[] {
  const out: Date[] = []
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  while (out.length < n) {
    d.setDate(d.getDate() + 1)
    const wd = d.getDay()
    const md = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    if (wd !== 0 && wd !== 6 && !HOLIDAYS.includes(md)) out.push(new Date(d))
  }
  return out
}

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dayLabel = (key: string) =>
  new Date(`${key}T12:00:00`).toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' })

function TimePicker({ slot, setSlot, notes, onBooked }: { slot: Slot; setSlot: (s: Slot) => void; notes: string[]; onBooked: () => void }) {
  const days = useMemo(() => nextWeekdays(10), [])
  const [tried, setTried] = useState(false)
  const nameOk = slot.name.trim().length >= 2
  const mailOk = emailOk(slot.email)
  // The request goes to us like every form here: posted to the form address, the thank-you once it is
  // in; or written into a mail in the visitor's mail program, the thank-you at once. A request kept from
  // an earlier time (Byt tid) starts over, so the new time can go.
  const lead = useLead('boka')
  const sentHere = useRef(false)
  useEffect(() => {
    if (lead.state === 'sent' || lead.state === 'mailed') lead.reset()
    // Only when the picker opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (sentHere.current && (lead.state === 'sent' || lead.state === 'mailed')) onBooked()
  }, [lead.state, onBooked])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setTried(true)
    if (BOOKING_URL) {
      if (!nameOk || !mailOk) return
      window.open(bookingLink(slot, notes), '_blank', 'noopener')
      onBooked()
      return
    }
    if (!slot.day || !slot.time || !nameOk || !mailOk) return
    const when = `${dayLabel(slot.day)} kl. ${slot.time}`
    sentHere.current = true
    lead.send({
      email: slot.email,
      subject: `Samtal ${when}: ${slot.name.trim()}`,
      message: [`Namn: ${slot.name.trim()}`, `E-post: ${slot.email.trim()}`, `Tid: ${when}`, '', ...notes].join('\n'),
    })
  }

  return (
    <form noValidate onSubmit={submit} className="mt-6">
      {!BOOKING_URL && <div className="rounded-[16px] border border-line bg-white p-4 md:p-5">
        <p className="text-[13px] font-medium text-muted">Dag</p>
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {days.map((d) => {
            const key = dayKey(d)
            const sel = slot.day === key
            return (
              <button
                key={key}
                type="button"
                aria-pressed={sel}
                onClick={() => setSlot({ ...slot, day: key, time: undefined })}
                className={`flex flex-col items-center rounded-[10px] border py-2 transition ${
                  sel ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink/30'
                }`}
              >
                <span className={`text-[11px] uppercase tracking-wide ${sel ? 'text-white/70' : 'text-muted'}`}>
                  {d.toLocaleDateString('sv-SE', { weekday: 'short' }).replace('.', '')}
                </span>
                <span className="text-[17px] font-medium tabular-nums">{d.getDate()}</span>
                <span className={`text-[11px] ${sel ? 'text-white/70' : 'text-muted'}`}>
                  {d.toLocaleDateString('sv-SE', { month: 'short' }).replace('.', '')}
                </span>
              </button>
            )
          })}
        </div>

        <p className="mt-5 text-[13px] font-medium text-muted">Tid</p>
        {slot.day ? (
          <div className="rise mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {TIMES.map((t) => {
              const sel = slot.time === t
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => setSlot({ ...slot, time: t })}
                  className={`press h-10 rounded-[10px] border font-mono text-[13px] transition ${
                    sel ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink/30'
                  }`}
                >
                  {t}
                </button>
              )
            })}
          </div>
        ) : (
          <p className="mt-2 text-[14px] text-muted">Välj en dag först.</p>
        )}
        {tried && (!slot.day || !slot.time) && <p className="mt-3 font-mono text-[11.5px] text-[#a3483a]">Välj dag och tid.</p>}
      </div>}

      <div className={`${BOOKING_URL ? '' : 'mt-4 '}grid gap-3 sm:grid-cols-2`}>
        <label className="block">
          <span className="text-[13px] font-medium text-muted">Namn</span>
          <input
            value={slot.name}
            onChange={(e) => setSlot({ ...slot, name: e.target.value })}
            autoComplete="name"
            aria-invalid={tried && !nameOk}
            className="mt-1.5 h-11 w-full rounded-[10px] border border-line bg-white px-3.5 text-[15px] outline-none transition focus:border-ink"
          />
          {tried && !nameOk && <span className="mt-1 block font-mono text-[11.5px] text-[#a3483a]">Skriv ditt namn.</span>}
        </label>
        <label className="block">
          <span className="text-[13px] font-medium text-muted">E-post</span>
          <input
            type="email"
            value={slot.email}
            onChange={(e) => setSlot({ ...slot, email: e.target.value })}
            autoComplete="email"
            placeholder="namn@foretag.se"
            aria-invalid={tried && !mailOk}
            className="mt-1.5 h-11 w-full rounded-[10px] border border-line bg-white px-3.5 text-[15px] outline-none transition placeholder:text-muted/60 focus:border-ink"
          />
          {tried && !mailOk && <span className="mt-1 block font-mono text-[11.5px] text-[#a3483a]">Skriv en e-postadress som fungerar.</span>}
        </label>
      </div>

      {notes.length > 0 && (
        <div className="mt-4 rounded-[12px] bg-[#ebe8e3] px-4 py-3">
          <p className="text-[12px] font-medium text-muted">Det här läser vi innan vi ses</p>
          <ul className="mt-1.5 space-y-0.5 text-[13px] text-ink-2">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      <button type="submit" disabled={lead.locked} className={`${primaryBtn} mt-5`}>
        {BOOKING_URL ? (
          <>
            Välj tid i kalendern <Arrow out />
          </>
        ) : (
          <>
            {lead.label(slot.day && slot.time ? `Boka ${slot.time}` : 'Boka tiden')} <Arrow />
          </>
        )}
      </button>
      {lead.state === 'failed' && <p role="alert" className="mt-3 text-[13px] text-[#a3483a]">{LEAD_FAILED}</p>}
    </form>
  )
}

function Booked({ answers, slot, notes, onChange, refEl }: { answers: Answers; slot: Slot; notes: string[]; onChange: () => void; refEl: React.RefObject<HTMLHeadingElement | null> }) {
  const todo: { t: string; b: string; link?: { href: string; text: string; out?: boolean } }[] = []
  if (answers.segment === 'kund') todo.push({ t: 'Skriv ner var det tar stopp', b: 'En skärmbild hjälper också.' })
  else if (answers.konto === 'ja') todo.push({ t: 'Klicka runt en stund till', b: 'Anteckna det du fastnar på.' })
  else
    todo.push({
      t: 'Öppna ett konto och testa',
      b: 'Det är gratis. Anteckna det du fastnar på.',
      link: { href: appLink('/register'), text: 'Öppna ett konto', out: true },
    })

  if (answers.segment === 'byra') todo.push({ t: 'Välj en klient att börja med', b: 'Har du en SIE-fil för klienten kan vi läsa in den under samtalet.' })
  else if (answers.segment === 'foretag' && answers.system && answers.system !== 'inget')
    todo.push(
      answers.system === 'annat'
        ? { t: 'Ta fram en SIE-fil från ert nuvarande system', b: 'Då kan vi flytta bokföringen under samtalet.' }
        : { t: `Ha inloggningen till ${systemName(answers.system)} nära till hands`, b: 'Då kan vi flytta bokföringen under samtalet.' },
    )
  else if (answers.segment === 'utvecklare')
    todo.push({ t: 'Läs API-dokumentationen', b: 'Skriv ner vad du vill bygga först.', link: { href: '/docs/api', text: 'API-dokumentationen' } })

  if (answers.segment === 'byra' || (answers.segment === 'foretag' && answers.storlek !== 'Bara jag'))
    todo.push({ t: 'Bjud in den som sköter bokföringen', b: 'Sköter någon annan siffrorna är det bra om den personen är med.' })

  return (
    <div className="rise">
      {BOOKING_URL ? (
        <>
          <Title refEl={refEl}>Välj tiden i kalendern.</Title>
          <p className="mt-3 text-[15px] leading-[1.55] text-ink-2">
            Kalendern öppnas i en ny flik, med ditt namn och det du har berättat ifyllt. När du har valt en tid kommer bekräftelsen till {slot.email.trim()}.
          </p>
          <a href={bookingLink(slot, notes)} target="_blank" rel="noopener" className={`${ghostBtn} mt-4`}>
            Öppna kalendern <Arrow out />
          </a>
          <p className="mt-7 text-[15px] leading-[1.55] text-ink-2">Gör så här innan vi ses:</p>
        </>
      ) : LEAD_URL ? (
        <>
          <Title refEl={refEl} balance>Tack, vi har fått önskemålet.</Title>
          <p className="mt-3 text-[15px] leading-[1.55] text-ink-2">
            <span className="font-medium text-ink">
              {slot.day ? dayLabel(slot.day) : ''} kl {slot.time}
            </span>
            . Vi bekräftar tiden på mejl till {slot.email.trim()}. Gör så här innan vi ses:
          </p>
        </>
      ) : (
        <>
          <Title refEl={refEl} balance>Skicka mejlet, så bekräftar vi tiden.</Title>
          <p className="mt-3 text-[15px] leading-[1.55] text-ink-2">
            <span className="font-medium text-ink">
              {slot.day ? dayLabel(slot.day) : ''} kl {slot.time}
            </span>
            . Mejlet till {BRAND.email} har öppnats i ditt mejlprogram. Bekräftelsen kommer till {slot.email.trim()}. Gör så här innan vi ses:
          </p>
        </>
      )}
      <ol className="mt-6 grid gap-5">
        {todo.map((x, i) => (
          <li key={x.t} className="grid grid-cols-[22px_1fr] gap-x-2">
            <span className="text-[16px] leading-[1.3] text-muted tabular-nums">{i + 1}.</span>
            <div>
              <p className="text-[16px] font-medium leading-[1.3]">{x.t}</p>
              <p className="mt-1 max-w-[52ch] text-[14.5px] leading-[1.55] text-muted">{x.b}</p>
              {x.link &&
                (x.link.out ? (
                  <a href={x.link.href} target="_blank" rel="noopener" className={`${i === 0 ? primaryBtn : ghostBtn} mt-4`}>
                    {x.link.text} <Arrow out />
                  </a>
                ) : (
                  <Link href={x.link.href} className={`${i === 0 ? primaryBtn : ghostBtn} mt-4`}>
                    {x.link.text} <Arrow />
                  </Link>
                ))}
            </div>
          </li>
        ))}
      </ol>
      <button type="button" onClick={onChange} className="mt-7 text-[13.5px] text-muted underline underline-offset-4 hover:text-ink">
        {BOOKING_URL ? 'Ändra namn eller e-post' : 'Byt tid'}
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* The flow                                                             */
/* ------------------------------------------------------------------ */

function Flow() {
  const [init] = useState(initial)
  const [answers, setAnswers] = useState<Answers>(init.answers)
  const [step, setStep] = useState<Step>(init.step)
  const [booked, setBooked] = useState(init.booked)
  const [slot, setSlot] = useState<Slot>(init.slot)
  const [malError, setMalError] = useState(false)
  const wrap = useRef<HTMLDivElement | null>(null)
  const title = useRef<HTMLHeadingElement | null>(null)
  const malRef = useRef<HTMLTextAreaElement | null>(null)
  const timer = useRef<number | null>(null)
  const first = useRef(true)

  const steps = stepsFor(answers)
  const idx = Math.max(0, steps.indexOf(step))
  const last = steps.length - 1
  const atTime = step === 'tid'

  // Keep progress for this tab, so a reload lands on the same question.
  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORE, JSON.stringify({ answers, step, booked, slot, fran: init.fran }))
    } catch {
      /* storage can be off; the flow still works */
    }
  }, [answers, step, booked, slot, init.fran])

  // Move focus to the new question, and scroll up if it is above the fold.
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = wrap.current
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'smooth' })
    title.current?.focus({ preventScroll: true })
  }, [step, booked])

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current)
  }, [])

  function next(a: Answers, from: Step): Step {
    const s = stepsFor(a)
    for (let i = s.indexOf(from) + 1; i < s.length; i++) {
      const k = s[i]
      if (!(init.preset.includes(k) && isDone(k, a))) return k
    }
    return 'tid'
  }

  function go(to: Step) {
    if (timer.current) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    setStep(to)
  }

  function answer(patch: Partial<Answers>, advance = true) {
    const a: Answers = { ...answers, ...patch }
    if (patch.segment && patch.segment !== answers.segment) {
      a.storlek = undefined
      a.bygge = undefined
    }
    setAnswers(a)
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
    if (advance) timer.current = window.setTimeout(() => go(next(a, step)), 140)
  }

  function addGoal(text: string) {
    const cur = (answers.mal ?? '').trimEnd()
    let v = text
    if (cur.trim()) {
      if (cur.toLocaleLowerCase('sv').includes(text.toLocaleLowerCase('sv'))) v = cur
      else v = `${cur}${/[.!?…:;,]$/.test(cur) ? ' ' : '. '}${text}`
    }
    if (v.length > 600) return
    setAnswers({ ...answers, mal: v })
    setMalError(false)
    requestAnimationFrame(() => {
      const el = malRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    })
  }

  // With a real calendar the time is chosen there, and with a mail the visitor still sends it, so the last
  // step is done only once a request has been posted.
  const label = atTime ? (booked && !BOOKING_URL && LEAD_URL ? 'Klart' : 'Sista steget') : answers.segment ? `Fråga ${idx + 1} av ${last}` : 'Fråga 1'
  const canContinue = !atTime && step !== 'mal' && isDone(step, answers) && !(step === 'konto' && answers.konto === 'nej')

  const notes = [
    answers.segment && `Bokar: ${SEGMENTS.find((s) => s.id === answers.segment)?.name}`,
    answers.storlek && `Storlek: ${answers.storlek}`,
    answers.system && (answers.segment === 'byra' || answers.segment === 'foretag') && `System i dag: ${systemName(answers.system)}`,
    answers.bygge && answers.segment === 'utvecklare' && `Vill bygga: ${answers.bygge}`,
    answers.ai && `AI-vana: ${AI_LEVELS.find((x) => x.id === answers.ai)?.name}`,
    answers.mal?.trim() && `${answers.segment === 'kund' ? 'Behöver hjälp med' : 'Vill få ut'}: ${answers.mal.trim()}`,
    answers.konto && answers.segment !== 'kund' && `Har konto: ${answers.konto === 'ja' ? 'Ja' : 'Inte ännu'}`,
  ].filter(Boolean) as string[]

  return (
    <div ref={wrap} className="scroll-mt-24">
      <div className="flex min-h-[24px] items-center justify-between gap-4">
        <p className="text-[13px] leading-[1.4] text-muted tabular-nums" aria-live="polite">
          {label}
        </p>
        {idx > 0 && !booked && (
          <button type="button" onClick={() => go(steps[idx - 1])} className="inline-flex items-center gap-1.5 text-[13.5px] text-muted hover:text-ink">
            <span aria-hidden>←</span> Tillbaka
          </button>
        )}
      </div>

      <div key={step + String(booked)} className="rise mt-6">
        {step === 'segment' && (
          <>
            <Title refEl={title}>Vem bokar?</Title>
            <Choices options={SEGMENTS} value={answers.segment} onPick={(id) => answer({ segment: id as Segment })} />
          </>
        )}

        {step === 'storlek' && (answers.segment === 'byra' || answers.segment === 'foretag') && (
          <>
            <Title refEl={title}>{answers.segment === 'byra' ? 'Hur många klienter har byrån?' : 'Hur många är ni i bolaget?'}</Title>
            <Choices options={SIZES[answers.segment].map((s) => ({ id: s, name: s }))} value={answers.storlek} onPick={(id) => answer({ storlek: id })} />
          </>
        )}

        {step === 'system' && (
          <>
            <Title refEl={title}>Vilket system använder ni i dag?</Title>
            <Choices options={SYSTEMS} value={answers.system} onPick={(id) => answer({ system: id })} />
          </>
        )}

        {step === 'bygge' && (
          <>
            <Title refEl={title}>Vad vill ni bygga?</Title>
            <Choices options={BUILDS.map((b) => ({ id: b, name: b }))} value={answers.bygge} onPick={(id) => answer({ bygge: id })} />
          </>
        )}

        {step === 'ai' && (
          <>
            <Title refEl={title}>Hur van är du vid AI-verktyg?</Title>
            <Choices options={AI_LEVELS} value={answers.ai} onPick={(id) => answer({ ai: id })} />
          </>
        )}

        {step === 'mal' && (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              if (!isDone('mal', answers)) {
                setMalError(true)
                malRef.current?.focus()
                return
              }
              setMalError(false)
              go(next(answers, 'mal'))
            }}
          >
            <Title refEl={title}>{answers.segment === 'kund' ? 'Vad behöver du hjälp med?' : 'Vad vill du få ut av samtalet?'}</Title>
            <p className="mt-3 text-[15px] leading-[1.55] text-muted">En mening räcker. Vi läser den innan vi ses.</p>
            <textarea
              ref={malRef}
              name="mal"
              rows={3}
              maxLength={600}
              aria-labelledby="boka-fraga"
              aria-invalid={malError}
              aria-describedby={malError ? 'boka-mal-fel' : undefined}
              value={answers.mal ?? ''}
              onChange={(e) => {
                const v = e.target.value
                setAnswers({ ...answers, mal: v })
                if (malError && v.trim().length >= 10) setMalError(false)
              }}
              className="mt-5 w-full resize-none rounded-[14px] border border-line bg-white px-5 py-4 text-[17px] leading-[1.5] outline-none transition focus:border-ink"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {GOALS[answers.segment ?? 'foretag'].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => addGoal(g)}
                  className="rounded-md bg-white px-3 py-2 text-left text-[13px] leading-[1.35] text-ink-2 shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:text-ink hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]"
                >
                  + {g}
                </button>
              ))}
            </div>
            <p id="boka-mal-fel" role={malError ? 'alert' : undefined} className="mt-3 min-h-[18px] font-mono text-[11.5px] text-[#a3483a]">
              {malError ? 'Skriv minst en mening.' : ''}
            </p>
            <button type="submit" className={`${primaryBtn} mt-2`}>
              Fortsätt <Arrow />
            </button>
          </form>
        )}

        {step === 'konto' && (
          <>
            <Title refEl={title}>Har du öppnat ett konto?</Title>
            <Choices
              options={[
                { id: 'ja', name: 'Ja' },
                { id: 'nej', name: 'Inte ännu' },
              ]}
              value={answers.konto}
              onPick={(id) => answer({ konto: id as 'ja' | 'nej' }, id === 'ja')}
            />
            {answers.konto === 'nej' && (
              <div className="rise mt-6">
                <p className="max-w-[52ch] text-[16px] leading-[1.55]">Öppna gärna ett innan samtalet. Det är gratis.</p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={() => go('tid')} className={primaryBtn}>
                    Välj tid <Arrow />
                  </button>
                  <a href={appLink('/register')} target="_blank" rel="noopener" className={ghostBtn}>
                    Öppna ett konto <Arrow out />
                  </a>
                </div>
              </div>
            )}
          </>
        )}

        {atTime &&
          (booked ? (
            <Booked answers={answers} slot={slot} notes={notes} refEl={title} onChange={() => setBooked(false)} />
          ) : (
            <>
              <Title refEl={title}>Välj en tid</Title>
              <p className="mt-3 text-[15px] leading-[1.55] text-muted">
                {BOOKING_URL ? 'Samtalet tar 15 minuter. Du väljer tiden i vår kalender, och inbjudan kommer på mejl.' : 'Samtalet tar 15 minuter. Inbjudan kommer på mejl.'}
              </p>
              <TimePicker slot={slot} setSlot={setSlot} notes={notes} onBooked={() => setBooked(true)} />
            </>
          ))}

        {canContinue && (
          <button type="button" onClick={() => go(next(answers, step))} className={`${ghostBtn} mt-6`}>
            Fortsätt <Arrow />
          </button>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

function Aside() {
  return (
    <>
      <div className="max-w-[44ch]">
        <p className="text-[16px] leading-[1.55] text-ink-2">
          Öppna gärna ett konto och klicka runt innan vi ses. Det kostar inget, och samtalet blir bättre när du redan har sett systemet.
        </p>
        <a href={appLink('/register')} className="tap link mt-3 inline-flex items-center gap-1.5 text-[15px] text-ink">
          Öppna ett konto
          <svg viewBox="0 0 24 24" aria-hidden className="pil pil-ut">
            <path d="M8 16 16 8M9.5 8H16v6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </div>
      <p className="mt-6 max-w-[44ch] text-[14.5px] leading-[1.55] text-muted">
        Har du bara en kort fråga?{' '}
        <Link href="/faq" className="link text-ink">
          Kolla svaren här
        </Link>{' '}
        först.
      </p>
    </>
  )
}

export default function Boka() {
  return (
    <main>
      <Container className="pb-20 pt-10 md:pb-28 md:pt-16 lg:pt-24">
        <div className="grid grid-cols-1 items-start gap-x-12 gap-y-8 lg:grid-cols-12 lg:gap-y-10">
          <div className="lg:sticky lg:top-28 lg:col-span-5">
            <h1 className="serif max-w-[12ch] h-display-xxl text-balance">Boka ett samtal.</h1>
            <div className="mt-8 hidden lg:block">
              <Aside />
            </div>
          </div>
          <div className="lg:col-span-6 lg:col-start-7 lg:pt-3">
            <div className="min-h-[360px]">
              <Flow />
            </div>
            <div className="mt-10 lg:hidden">
              <Aside />
            </div>
          </div>
        </div>
      </Container>
    </main>
  )
}

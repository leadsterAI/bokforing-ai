import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, BRAND, Container, Thanks, useLead, LEAD_FAILED, Chevron } from '../ui'
import { useKept } from '../keepState'

/*
 * The agency directory. The list is empty until agencies that work in our app
 * sign up: add them to BYRAER below and search, filters and the contact form
 * work on them as they are.
 */

type Byra = {
  slug: string
  name: string
  /** Towns with an office. */
  places: string[]
  /** Takes clients from the whole country. */
  remote: boolean
  text: string
  helps: string[]
  contact: string
  site?: string
  email: string
  mark: string
  color: string
}

const BYRAER: Byra[] = []

const ORTER = ['Stockholm', 'Göteborg', 'Malmö', 'Uppsala', 'Linköping', 'Örebro', 'Västerås', 'Umeå']
const HJALPER = ['Aktiebolag', 'Enskild firma', 'Startups', 'Konsultbolag', 'E-handel', 'Restaurang', 'Bygg', 'Fastighet']

const field = 'mt-1.5 w-full rounded-md border border-line bg-white px-3 py-2 text-[15px] font-normal outline-none transition placeholder:text-muted/70 focus:border-ink/40 disabled:opacity-60'

function openMail(to: string, subject: string, body: string, cc?: string) {
  const q = [`subject=${encodeURIComponent(subject)}`, `body=${encodeURIComponent(body)}`]
  if (cc) q.unshift(`cc=${encodeURIComponent(cc)}`)
  window.location.href = `mailto:${to}?${q.join('&')}`
}

/* ---------- modal ---------- */

function Modal({ open, onClose, title, sub, children }: { open: boolean; onClose: () => void; title: string; sub?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className="m-auto w-[min(520px,calc(100vw-32px))] rounded-2xl border border-line bg-paper p-0 text-ink shadow-[0_2px_6px_rgb(26_20_16/0.08),0_40px_80px_-30px_rgb(26_20_16/0.45)] backdrop:bg-[rgb(26_20_16/0.45)]"
    >
      <div className="relative p-6">
        <button
          type="button"
          aria-label="Stäng"
          onClick={onClose}
          className="press ring-ui absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-md text-muted transition hover:bg-black/5 hover:text-ink"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <h2 className="serif pr-10 text-[24px] leading-[1.15]">{title}</h2>
        {sub && <p className="mt-1 text-[14px] text-muted">{sub}</p>}
        {children}
      </div>
    </dialog>
  )
}

function SendButton({ label = 'Skicka', disabled = false }: { label?: string; disabled?: boolean }) {
  return (
    <button type="submit" disabled={disabled} className="press ring-ui inline-flex h-11 items-center gap-2 rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)] disabled:cursor-not-allowed disabled:opacity-60">
      {label}
      <Chevron />
    </button>
  )
}

/** The line beside a form's button once it has posted (useLead): thanks, or try again. */
function LeadLine({ state, email }: { state: string; email: string }) {
  if (state === 'sent') return <p role="status" className="text-[13px] text-muted">Tack. Vi hör av oss till {email.trim()}.</p>
  if (state === 'failed') return <p role="alert" className="text-[13px] text-muted">{LEAD_FAILED}</p>
  return null
}

/* ---------- one agency ---------- */

function ByraCard({ b }: { b: Byra }) {
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [trap, setTrap] = useState('')
  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (trap) return
    openMail(b.email, `Förfrågan via ${BRAND.name}`, `${msg}\n\n${name}\n${email}`, BRAND.emailHref)
    setOpen(false)
  }
  return (
    <li className="flex flex-col rounded-2xl border border-line bg-[#fbfaf8] p-6">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-[14px] font-semibold text-white" style={{ background: b.color }}>{b.mark}</span>
        <span className="leading-tight">
          <span className="block text-[16px] font-semibold">{b.name}</span>
          <span className="text-[13px] text-muted">{[...b.places, ...(b.remote ? ['Hela Sverige'] : [])].join(' · ')}</span>
        </span>
      </div>
      <p className="mt-4 text-[15px] leading-[1.6] text-ink-2">{b.text}</p>
      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Hjälper">
        {b.helps.map((h) => (
          <li key={h} className="rounded-full border border-line px-2.5 py-0.5 text-[12px] text-ink-2">{h}</li>
        ))}
      </ul>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <span className="text-[13px] text-muted">{b.contact}</span>
        <span className="flex items-center gap-3">
          {b.site && (
            <a href={`https://${b.site}`} target="_blank" rel="noreferrer" className="text-[13px] hover:underline hover:underline-offset-4">
              {b.site} <span aria-hidden>↗</span>
            </a>
          )}
          <button type="button" onClick={() => setOpen(true)} className="press ring-ui inline-flex h-8 items-center pointer-coarse:min-h-10 rounded-md bg-white px-3 text-[13px] font-medium shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)]">
            Kontakta
          </button>
        </span>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={`Skriv till ${b.name}`} sub={b.contact}>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <label className="block text-[12.5px] font-medium text-ink-2">
            Meddelande
            <textarea required rows={4} value={msg} onChange={(e) => setMsg(e.target.value)} className={field} placeholder="Hej! Vi är ett aktiebolag med två anställda och letar efter någon som tar löpande bokföring och bokslut." />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[12.5px] font-medium text-ink-2">
              Namn
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={field} />
            </label>
            <label className="block text-[12.5px] font-medium text-ink-2">
              E-post
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} placeholder="namn@foretag.se" />
            </label>
          </div>
          <label className="hidden" aria-hidden>
            Webbplats
            <input type="text" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
          </label>
          <div className="pt-1"><SendButton /></div>
          <p className="text-[12px] text-muted">Byrån svarar till er e-post. {BRAND.name} får en kopia av meddelandet.</p>
        </form>
      </Modal>
    </li>
  )
}

/* ---------- list with search and filters ---------- */

function Directory({ onList }: { onList: () => void }) {
  const [q, setQ] = useKept('sök', '')
  const [ort, setOrt] = useKept('ort', '')
  const [helps, setHelps] = useKept<string[]>('hjälper-med', [], { ok: (v) => Array.isArray(v) && v.every((x) => typeof x === 'string') })

  const hits = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return BYRAER.filter((b) => {
      if (needle && !`${b.name} ${b.text} ${b.places.join(' ')} ${b.helps.join(' ')}`.toLowerCase().includes(needle)) return false
      if (ort === 'distans' && !b.remote) return false
      if (ort && ort !== 'distans' && !b.places.includes(ort)) return false
      return helps.every((h) => b.helps.includes(h))
    })
  }, [q, ort, helps])

  const filtered = Boolean(q.trim() || ort || helps.length)
  const toggle = (h: string) => setHelps((cur) => (cur.includes(h) ? cur.filter((x) => x !== h) : [...cur, h]))
  const clear = () => {
    setQ('')
    setOrt('')
    setHelps([])
  }

  return (
    <section aria-label="Byråer" className="px-5 py-8 min-[900px]:p-10">
      <div>
        {BYRAER.length > 0 && (
        <div className="rounded-2xl border border-line bg-[#fbfaf8] p-4 md:p-5">
          <div className="grid gap-3 md:grid-cols-[1fr_220px]">
            <label className="relative block">
              <span className="sr-only">Sök</span>
              <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Sök på byrå, ort eller bransch"
                className="h-11 w-full rounded-md border border-line bg-white pl-9 pr-3 text-[15px] outline-none transition placeholder:text-muted/70 focus:border-ink/40"
              />
            </label>
            <label className="block">
              <span className="sr-only">Ort</span>
              <select value={ort} onChange={(e) => setOrt(e.target.value)} className="h-11 w-full rounded-md border border-line bg-white px-3 text-[15px] outline-none focus:border-ink/40">
                <option value="">Alla orter</option>
                <option value="distans">Hela Sverige, på distans</option>
                {ORTER.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Hjälper">
            <span className="mr-1 text-[13px] text-muted">Hjälper</span>
            {HJALPER.map((h) => {
              const on = helps.includes(h)
              return (
                <button
                  key={h}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(h)}
                  className={`rounded-full border px-3 py-1 text-[13px] transition ${on ? 'border-ink bg-ink text-paper' : 'border-line bg-white text-ink-2 hover:border-ink/30'}`}
                >
                  {h}
                </button>
              )
            })}
            {filtered && (
              <button type="button" onClick={clear} className="ml-auto text-[13px] text-muted underline underline-offset-4 hover:text-ink">
                Rensa
              </button>
            )}
          </div>
        </div>
        )}

        <p className={`${BYRAER.length > 0 ? 'mt-6' : ''} text-[13px] text-muted`} aria-live="polite">
          {BYRAER.length === 0 ? 'Inga byråer listade än' : `${hits.length} av ${BYRAER.length} byråer`}
        </p>

        {hits.length > 0 ? (
          <ul className="mt-3 grid gap-4 md:grid-cols-2">
            {hits.map((b) => (
              <ByraCard key={b.slug} b={b} />
            ))}
          </ul>
        ) : (
          <div className="mt-3 grid place-items-center rounded-2xl border border-dashed border-ink/20 px-6 py-16 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#ebe8e3] text-muted">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-6h6v6" /></svg>
            </span>
            {BYRAER.length === 0 ? (
              <>
                <p className="serif mt-5 text-[24px] leading-[1.15]">Här listas byråerna.</p>
                <p className="mt-3 max-w-[46ch] text-[15px] leading-[1.6] text-ink-2">
                  Listan är ny och ingen byrå har lagts upp än. Byråer som jobbar i {BRAND.name} visas här när de har anmält sig.
                </p>
              </>
            ) : (
              <>
                <p className="serif mt-5 text-[24px] leading-[1.15]">Ingen byrå passar sökningen.</p>
                <p className="mt-3 max-w-[46ch] text-[15px] leading-[1.6] text-ink-2">Prova en annan ort eller färre val.</p>
              </>
            )}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {filtered && BYRAER.length > 0 ? (
                <button type="button" onClick={clear} className="press ring-ui inline-flex h-11 items-center rounded-md bg-white px-[18px] text-[14px] font-medium shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)]">
                  Rensa filtren
                </button>
              ) : (
                <a href="#behov" className="press ring-ui inline-flex h-11 items-center rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)]">
                  Berätta vad ni behöver
                </a>
              )}
              <button type="button" onClick={onList} className="press ring-ui inline-flex h-11 items-center rounded-md bg-white px-[18px] text-[14px] font-medium shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]">
                Är ni en byrå? Lista er
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

/* ---------- how it works ---------- */

function HowItWorks() {
  const steps = [
    ['Välj en byrå', 'Byrån svarar er direkt och bestämmer sitt eget pris.'],
    [`Lägg upp bolaget i ${BRAND.name}`, 'Gör det på egen hand, eller låt byrån göra det åt er.'],
    ['Bjud in byrån', 'Under Inställningar › Användare.'],
  ]
  return (
    // As theirs: three plain cells edge to edge in the frame, a hairline between them, a small grey number.
    <section className="border-t border-line pt-8 min-[900px]:pt-10">
      <h2 id="steg-head" className="h-headline px-5 text-ink min-[900px]:px-10">Så går det till.</h2>
      <ol className="mt-8 grid gap-px border-t border-line bg-line md:grid-cols-3">
        {steps.map(([a, b], i) => (
          <li key={a} className="bg-paper px-5 pb-[30px] pt-[26px] min-[900px]:px-10">
            <span className="block text-[13px] text-muted">{i + 1}</span>
            <span className="mt-[14px] block text-[17px] font-semibold leading-[1.5] tracking-[-0.008em] text-[#17140f]">{a}</span>
            <span className="mt-1.5 block text-[14.5px] leading-[1.55] text-ink-2">{b}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/* ---------- no match: tell us ---------- */

function NeedForm() {
  const [need, setNeed] = useKept('hitta-byra:behov', '')
  const [email, setEmail] = useKept('hitta-byra:e-post', '')
  const lead = useLead('hitta-byra')
  function submit(e: React.FormEvent) {
    e.preventDefault()
    lead.send({ email, subject: 'Vi söker en byrå', message: `${need}\n\nNi når oss på ${email}.` })
  }
  return (
    <section id="behov" className="scroll-mt-20 border-t border-line px-5 py-8 min-[900px]:p-10">
      <div>
        {/* As theirs: one column below 900 px, then 5 to 6 with the form on the right. */}
        <div className="grid gap-x-14 gap-y-8 min-[900px]:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div>
            <h2 id="sok-head" className="h-headline text-balance text-ink">Hittar ni ingen byrå som passar?</h2>
            <p className="mt-4 max-w-[44ch] text-[16px] leading-[1.6] text-ink-2">Skriv vad ni behöver, så hör vi av oss.</p>
          </div>
          {lead.state === 'mailed' ? (
            <Thanks email={email} onReset={lead.reset} />
          ) : (
          <form onSubmit={submit} className="space-y-3">
            <label className="block text-[12.5px] font-medium text-ink-2">
              Vad behöver ni hjälp med?
              <textarea required rows={4} value={need} onChange={(e) => setNeed(e.target.value)} disabled={lead.locked} className={field} placeholder="Till exempel löpande bokföring och bokslut för ett aktiebolag med två anställda i Göteborg." />
            </label>
            <label className="block text-[12.5px] font-medium text-ink-2">
              E-post
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={lead.locked} className={field} placeholder="namn@foretag.se" />
            </label>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <SendButton label={lead.label('Skicka')} disabled={lead.locked} />
              <LeadLine state={lead.state} email={email} />
            </div>
          </form>
          )}
        </div>
      </div>
    </section>
  )
}

/* ---------- for agencies ---------- */

function ListForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useKept('lista-byra:namn', '')
  const [ort, setOrt] = useKept('lista-byra:ort', '')
  const [about, setAbout] = useKept('lista-byra:om', '')
  const [site, setSite] = useKept('lista-byra:webb', '')
  const [email, setEmail] = useKept('lista-byra:e-post', '')
  const lead = useLead('lista-byra')
  function submit(e: React.FormEvent) {
    e.preventDefault()
    lead.send({
      email,
      subject: `Lista vår byrå: ${name}`,
      message: `Byrå: ${name}\nOrt: ${ort}\nWebbplats: ${site}\nE-post: ${email}\n\nVilka vi hjälper och vad vi är bäst på:\n${about}`,
    })
  }
  return (
    <Modal open={open} onClose={onClose} title="Lista vår byrå" sub="Två meningar om vilka ni hjälper räcker.">
      {lead.state === 'mailed' ? (
        <Thanks className="mt-5" email={email} onReset={lead.reset} />
      ) : (
      <form onSubmit={submit} className="mt-5 space-y-3">
        <fieldset disabled={lead.locked} className="space-y-3 disabled:opacity-60">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[12.5px] font-medium text-ink-2">
            Byråns namn
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </label>
          <label className="block text-[12.5px] font-medium text-ink-2">
            Ort
            <input type="text" value={ort} onChange={(e) => setOrt(e.target.value)} className={field} placeholder="Eller hela Sverige" />
          </label>
        </div>
        <label className="block text-[12.5px] font-medium text-ink-2">
          Vilka ni hjälper och vad ni är bäst på
          <textarea required rows={3} value={about} onChange={(e) => setAbout(e.target.value)} className={field} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-[12.5px] font-medium text-ink-2">
            Webbplats
            <input type="text" value={site} onChange={(e) => setSite(e.target.value)} className={field} placeholder="erbyra.se" />
          </label>
          <label className="block text-[12.5px] font-medium text-ink-2">
            E-post
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} placeholder="namn@erbyra.se" />
          </label>
        </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <SendButton label={lead.label('Skicka')} disabled={lead.locked} />
          <LeadLine state={lead.state} email={email} />
        </div>
      </form>
      )}
    </Modal>
  )
}

function ForAgencies({ onList }: { onList: () => void }) {
  // As theirs: a small centred note at the foot of the frame, with a small button and a quiet link.
  return (
    <section className="border-t border-line px-5 py-8 text-center min-[900px]:px-10 min-[900px]:pb-12 min-[900px]:pt-11">
      <h2 className="serif text-[19px] leading-[1.05] tracking-[-0.01em] text-[#17140f]">Har er byrå redan klienter i {BRAND.name}?</h2>
      <p className="mx-auto mt-2 max-w-[48ch] text-[15px] leading-[1.55] text-ink-2">
        Skriv två meningar om vilka ni hjälper och vad ni är bäst på, så lägger vi upp er här.
      </p>
      <div className="mt-[18px] flex flex-wrap items-center justify-center gap-x-[18px] gap-y-3">
        <button
          type="button"
          onClick={onList}
          className="press ring-ui inline-flex h-8 items-center pointer-coarse:min-h-10 rounded-md bg-white px-3 text-[13px] font-medium tracking-[-0.003em] text-[#17140f] shadow-[0_0_0_0.5px_rgb(28_24_18/0.08),0_1px_1px_-1px_rgb(28_24_18/0.1),0_1px_2px_0_rgb(28_24_18/0.05)] transition-shadow hover:shadow-[0_0_0_0.5px_rgb(28_24_18/0.12),0_1px_1px_-1px_rgb(28_24_18/0.12),0_1px_3px_0_rgb(28_24_18/0.07)]"
        >
          Lista vår byrå
        </button>
        <Link href="/byraer" className="tap text-[13.5px] text-ink underline decoration-[rgb(28_24_18/0.25)] underline-offset-[3px] transition-[text-decoration-color] hover:decoration-[rgb(28_24_18/0.6)]">
          {BRAND.name} för byråer
        </Link>
      </div>
    </section>
  )
}

export default function HittaByra() {
  const [listing, setListing] = useKept('lista-byra:öppen', false)
  return (
    <main>
      <Container className="pb-8 pt-16 text-center min-[900px]:pb-12 min-[900px]:pt-24">
        <h1 id="hitta-byra-head" className="fade-up fade-d1 h-display-xxl mx-auto max-w-[16ch] text-balance text-ink">
          Hitta en redovisningskonsult som använder {BRAND.name}.
        </h1>
      </Container>
      <div className="site-container pb-28">
        <div className="rounded-[18px] border border-line">
          <Directory onList={() => setListing(true)} />
          <HowItWorks />
          <NeedForm />
          <ForAgencies onList={() => setListing(true)} />
        </div>
      </div>
      <ListForm open={listing} onClose={() => setListing(false)} />
    </main>
  )
}

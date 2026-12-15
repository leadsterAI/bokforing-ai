// The dark contact band that closes /byraer, /byraer/flytt and /inhouse, as theirs: a faint blue
// glow in two corners, the heading and a line on the left from 1024 px, and the small form.
import { useState } from 'react'
import { Link, Thanks, useLead, LEAD_FAILED, Chevron } from '../ui'
import { useKept } from '../keepState'

/**
 * The small contact form on a dark ground: an e-mail field and a light button as wide as its label.
 * Sending posts it to us and says so in place, or opens the visitor's mail program (useLead).
 */
export function ContactForm({ subject, body, button = 'Kontakta oss', note, source = 'kontakt' }: { subject: string; body: (email: string) => string; button?: string; note?: React.ReactNode; source?: string }) {
  const [email, setEmail] = useKept(`${source}:e-post`, '')
  const lead = useLead(source)
  function submit(e: React.FormEvent) {
    e.preventDefault()
    lead.send({ email, subject, message: body(email) })
  }
  if (lead.state === 'mailed') return <Thanks dark email={email} onReset={lead.reset} />
  return (
    <form onSubmit={submit} className="rounded-2xl border border-panel-rule bg-[#221a14] p-6 text-left md:p-7">
      <label className="block">
        <span className="text-[13px] font-medium text-panel-muted">E-post</span>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={lead.locked}
          placeholder="namn@foretag.se"
          className="mt-3 h-11 w-full rounded-[7px] bg-white/[0.06] px-3.5 text-[15px] text-paper shadow-[0_0_0_0.5px_rgb(255_255_255/0.14)] outline-none transition-shadow placeholder:text-panel-muted/70 focus:shadow-[0_0_0_1px_rgb(255_255_255/0.4)] disabled:opacity-60"
        />
      </label>
      <button type="submit" disabled={lead.locked} className="btn-on-warm mt-5 disabled:cursor-not-allowed disabled:opacity-60">
        {lead.label(button)}
        <Chevron />
      </button>
      {lead.state === 'sent' ? (
        <p role="status" className="mt-4 text-[13px] text-panel-muted">Tack. Vi hör av oss till {email.trim()}.</p>
      ) : lead.state === 'failed' ? (
        <p role="alert" className="mt-4 text-[13px] text-panel-muted">{LEAD_FAILED}</p>
      ) : (
        note && <p className="mt-4 text-[13px] text-panel-muted">{note}</p>
      )}
    </form>
  )
}

export { Chevron } from '../ui'

export function ContactBand({
  id = 'demo',
  title,
  text,
  headline = false,
  subject,
  body,
  from,
  fade = false,
}: {
  id?: string
  title: string
  text?: string
  /** The smaller section heading (their /inhouse), instead of the display size. */
  headline?: boolean
  /** The heading, text and form fade up as they come into view (their /byraer and /inhouse). */
  fade?: boolean
  subject: string
  body: (email: string) => string
  /** Which page sent someone on to /boka. */
  from: string
}) {
  return (
    <section data-section-theme="dark" id={id} className="relative isolate scroll-mt-20 bg-ink text-paper">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: 'radial-gradient(60% 50% at 100% 0%, rgb(37 99 235 / 0.12), transparent 62%), radial-gradient(50% 60% at 0% 100%, rgb(37 99 235 / 0.07), transparent 62%)' }}
      />
      <div className="site-container grid grid-cols-1 gap-12 py-20 md:py-[120px] lg:grid-cols-12 lg:py-40">
        <div className="lg:col-span-7">
          <h2 className={`max-w-[18ch] text-balance ${headline ? 'h-headline' : 'h-display-xl mt-5'} ${fade ? 'fade-up fade-d1' : ''}`}>{title}</h2>
          {text && <p className={`mt-6 max-w-[52ch] text-[16.5px] leading-[1.55] text-panel-muted ${fade ? 'fade-up fade-d2' : ''}`}>{text}</p>}
        </div>
        <div className={`lg:col-span-5 ${fade ? 'fade-up fade-d1' : ''}`}>
          <ContactForm
            subject={subject}
            body={body}
            source={from}
            note={
              <>
                Vill du hellre prata?{' '}
                <Link href={`/boka?fran=${from}`} className="text-[#5b8def] hover:underline">Boka ett samtal</Link>
              </>
            }
          />
        </div>
      </div>
    </section>
  )
}

/** Their small light button (32 px tall, 40 on a touch screen, 12 px sides), for a quiet action beside a text. */
export const SMALL_BUTTON =
  'inline-flex h-8 pointer-coarse:min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-white px-3 text-[13px] font-medium tracking-[-0.003em] text-[#17140f] shadow-[0_0_0_0.5px_rgb(28_24_18/0.08),0_1px_1px_-1px_rgb(28_24_18/0.1),0_1px_2px_0_rgb(28_24_18/0.05)] transition-shadow hover:shadow-[0_0_0_0.5px_rgb(28_24_18/0.12),0_1px_1px_-1px_rgb(28_24_18/0.12),0_1px_3px_0_rgb(28_24_18/0.07)]'

const INPUT =
  'w-full rounded-lg border-0 bg-white text-[15px] leading-[1.5] text-[#17140f] shadow-[0_0_0_0.5px_rgb(28_24_18/0.08),0_1px_1px_-1px_rgb(28_24_18/0.1),0_1px_2px_0_rgb(28_24_18/0.05)] outline-none transition-shadow placeholder:text-muted-2 focus:shadow-[0_0_0_0.5px_rgb(28_24_18/0.12),0_1px_1px_-1px_rgb(28_24_18/0.12),0_1px_3px_0_rgb(28_24_18/0.07),0_0_0_3px_rgb(0_94_224/0.16)] disabled:opacity-60'

/**
 * A button that opens a short form in place, as theirs on /kopplingar and the guides: name and
 * e-mail side by side, what it is about, and a link if there is one. It goes the way every form on
 * the site goes (useLead): posted to us when the site has a form address, else the visitor's mail
 * program opens with it filled in. `secondary` stands beside the button; `rowClassName` sets the
 * row's gaps and place.
 */
export function WriteToUs({
  button,
  source,
  subject,
  textLabel,
  textPlaceholder,
  secondary,
  rowClassName = 'gap-x-4 gap-y-2.5',
}: {
  button: string
  source: string
  subject: string
  textLabel: string
  textPlaceholder?: string
  secondary?: React.ReactNode
  rowClassName?: string
}) {
  // Open or not, and what is typed, are kept: a reload shows the form as it was left. A form open
  // again after a reload does not take the focus (the name field does when the visitor opens it).
  const [open, setOpen] = useKept(`${source}:öppen`, false)
  const [focusName, setFocusName] = useState(false)
  const [name, setName] = useKept(`${source}:namn`, '')
  const [email, setEmail] = useKept(`${source}:e-post`, '')
  const [text, setText] = useKept(`${source}:text`, '')
  const [link, setLink] = useKept(`${source}:länk`, '')
  const lead = useLead(source)
  const done = lead.state === 'sent' || lead.state === 'mailed'
  function submit(e: React.FormEvent) {
    e.preventDefault()
    const message = [`Namn: ${name.trim()}`, link.trim() ? `Länk: ${link.trim()}` : null, '', text.trim()].filter((l) => l !== null).join('\n')
    lead.send({ email, subject, message })
  }
  return (
    <>
      <div className={`flex flex-wrap items-center ${rowClassName}`}>
        {!done && (
          <button
            type="button"
            className={SMALL_BUTTON}
            aria-expanded={open}
            onClick={() => {
              setFocusName(true)
              setOpen((o) => !o)
            }}
          >
            {open ? 'Stäng' : button}
          </button>
        )}
        {secondary}
      </div>
      {done ? (
        <p role="status" className="mt-[18px] text-[15px] leading-[1.55] text-ink-2">
          {lead.state === 'sent'
            ? `Tack, det har kommit fram. Vi svarar till ${email.trim()}.`
            : `Tack! Mejlet har öppnats i ditt mejlprogram. Skicka det, så svarar vi till ${email.trim()}.`}
        </p>
      ) : (
        open && (
          <form onSubmit={submit} aria-label={button} className="@container mt-[18px] flex w-full max-w-[560px] flex-col gap-3.5 text-left">
            <div className="grid grid-cols-1 gap-3.5 @min-[421px]:grid-cols-2">
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="text-[12.5px] font-medium text-ink-2">Namn</span>
                <input required autoFocus={focusName} autoComplete="name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} disabled={lead.locked} className={`${INPUT} h-10 px-3`} />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="text-[12.5px] font-medium text-ink-2">E-post</span>
                <input required type="email" autoComplete="email" maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} disabled={lead.locked} placeholder="namn@foretag.se" className={`${INPUT} h-10 px-3`} />
              </label>
            </div>
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="text-[12.5px] font-medium text-ink-2">{textLabel}</span>
              <textarea required rows={4} maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} disabled={lead.locked} placeholder={textPlaceholder} className={`${INPUT} min-h-[104px] resize-y px-3 py-2.5`} />
            </label>
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className="text-[12.5px] font-medium text-ink-2">Länk (valfritt)</span>
              <input type="text" inputMode="url" maxLength={300} value={link} onChange={(e) => setLink(e.target.value)} disabled={lead.locked} placeholder="foretag.se" className={`${INPUT} h-10 px-3`} />
            </label>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
              <button
                type="submit"
                disabled={lead.locked}
                className="press ring-ui inline-flex h-8 items-center justify-center whitespace-nowrap rounded-md bg-[rgb(28_24_18/0.88)] pointer-coarse:min-h-10 px-3 text-[13px] font-medium tracking-[-0.003em] text-[#fcfcfc] transition-colors hover:bg-[rgb(28_24_18/0.8)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {lead.state === 'sending' ? 'Skickar…' : 'Skicka'}
              </button>
              {lead.state === 'failed' && (
                <p role="alert" className="text-[14px] text-[#1d4ed8]">
                  {LEAD_FAILED}
                </p>
              )}
            </div>
          </form>
        )
      )}
    </>
  )
}

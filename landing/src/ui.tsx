// Shared building blocks for every landing page. Pages import from here so
// they all look the same: colours, type sizes, cards, buttons, window frames.
import { useEffect, type ComponentProps } from 'react'
import { Link as RouterLink } from 'wouter'
import { BRAND, appLink, LEAD_URL } from './brand'
import { useKept } from './keepState'

export { BRAND, appLink }

// The router puts the site's base in front of every path it is given. appLink, sitePath and
// siteFile already return full paths (/bokf%C3%B6ring.ai/..., /bokf%C3%B6ring.ai/llms.txt), so such a
// path is a plain link; any other path goes through the router.
const PAGE_BASE = ((import.meta.env.VITE_PAGE_BASE as string | undefined) ?? '').replace(/\/$/, '')
const FILE_BASE = import.meta.env.BASE_URL.replace(/\/$/, '')
const BASES = [...new Set([PAGE_BASE, decodeURI(PAGE_BASE), FILE_BASE])].filter((b) => b !== '')
const hasBase = (href: string) => BASES.some((b) => href === b || ['/', '?', '#'].some((c) => href.startsWith(b + c)))

/** The router's Link, except for a path that already carries the site's base. */
export function Link(props: ComponentProps<typeof RouterLink>) {
  const href = (props as { href?: string }).href
  if (typeof href === 'string' && hasBase(href)) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { href: _h, asChild, replace, state, to, ...rest } = props as unknown as Record<string, unknown>
    return <a href={href} {...(rest as ComponentProps<'a'>)} />
  }
  return <RouterLink {...props} />
}

/** The arrow at the end of a link: a small chevron that steps on when its link is hovered (index.css .pil);
 *  `ut` for a link that leaves the site. It follows the text with no space: the drawing has its own. */
export function Pil({ ut = false }: { ut?: boolean }) {
  return ut ? (
    <svg viewBox="0 0 24 24" aria-hidden className="pil pil-ut"><path d="M7.5 16.5 16.5 7.5M9.5 7.5h7v7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden className="pil pil-hoger"><path d="M9 5.5 15.5 12 9 18.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  )
}

/** The return key chip at the end of a Kom igång button. Hidden on a touch screen, where there is no key to press. */
export function Kbd({ big = false, onPanel = false }: { big?: boolean; onPanel?: boolean }) {
  return (
    <span aria-hidden className={`grid place-items-center rounded-[4px] pointer-coarse:hidden ${onPanel ? 'bg-ink/[0.08] text-ink/70' : 'bg-white/[0.16] text-white/80'} ${big ? 'ml-1 h-6 w-6' : 'ml-0.5 h-5 w-5'}`}>
      <svg viewBox="0 0 24 24" aria-hidden className={big ? 'h-3.5 w-3.5' : 'h-3 w-3'} fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 4.5v6.5a3.5 3.5 0 0 1-3.5 3.5H5.5M9.5 10.5l-4 4 4 4" />
      </svg>
    </span>
  )
}

/** A small icon before a button's label, 6 px from it. */
function ButtonIcon({ icon, big = false }: { icon?: React.ReactNode; big?: boolean }) {
  return icon ? <span className={`inline-flex ${big ? 'mr-1' : 'mr-1.5'}`}>{icon}</span> : null
}

/**
 * The mark before "Kom igång gratis". Theirs show BankID's logo there; sign up here is by e-mail
 * (no BankID yet), so ours is an envelope.
 */
export function MailIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
      <path d="m3 6.5 9 6.5 9-6.5" />
    </svg>
  )
}

// The ↵ on the start button means what it says: Enter on the page starts sign up, as theirs. It does
// nothing while focus is in a link, button, field or open dialog, or when a page used the key itself
// (the price calculator steps on with it). One listener, kept while any start button is shown.
const KEEPS_ENTER =
  'a, button, input, select, textarea, summary, iframe, [contenteditable=""], [contenteditable="true"], [role="button"], [role="link"], [role="menuitem"], [role="textbox"], [role="combobox"], [role="dialog"]'
let enterButtons = 0
function enterStartsSignUp(e: KeyboardEvent) {
  if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
  if (e.target instanceof Element && e.target.closest(KEEPS_ENTER)) return
  if (document.querySelector('dialog[open], [role="dialog"]:not([hidden]):not([aria-hidden="true"])')) return
  window.location.assign(appLink('/register'))
}

/**
 * Dark primary button. Goes to the app's sign up by default. onPanel: the light version for a dark
 * ground (the header over a dark section).
 */
export function StartButton({ label = 'Kom igång', big = false, href, icon, onPanel = false, kbd = true }: { label?: string; big?: boolean; href?: string; icon?: React.ReactNode; onPanel?: boolean; kbd?: boolean }) {
  // Only a button that shows the ↵ hint answers Enter, as theirs: the docs, whose header button has
  // no hint, take Enter as a reader's key.
  useEffect(() => {
    if (!kbd) return
    if (enterButtons++ === 0) document.addEventListener('keydown', enterStartsSignUp)
    return () => {
      if (--enterButtons === 0) document.removeEventListener('keydown', enterStartsSignUp)
    }
  }, [kbd])
  return (
    <a
      href={href ?? appLink('/register')}
      aria-keyshortcuts={kbd ? 'Enter' : undefined}
      className={`${kbd ? 'press-within tracking-[-0.005em]' : 'press ring-ui'} inline-flex items-center whitespace-nowrap rounded-md font-medium transition ${
        onPanel ? 'bg-white/[0.94] text-[#161618] hover:bg-white/[0.84]' : 'bg-[rgb(28_24_18/0.88)] text-[#fcfcfc] hover:bg-[rgb(28_24_18/0.8)]'
      } ${
        big
          ? `h-11 pl-[18px] text-[14px] ${kbd ? 'gap-2 pr-2 pointer-coarse:pr-[18px]' : 'gap-1 pr-[18px]'}`
          : `h-8 pl-3 text-[13px] pointer-coarse:min-h-10 ${kbd ? 'gap-1.5 pr-1.5 pointer-coarse:pr-3' : 'pr-3'}`
      }`}
    >
      {/* The hinted buttons space icon, label and key chip with the button's own gap, as theirs. */}
      {kbd ? icon && <span className="inline-flex">{icon}</span> : <ButtonIcon icon={icon} big={big} />}
      <span>{label}</span>
      {/* Without the key hint where theirs has none (the plan buttons on /priser). */}
      {kbd && <Kbd big={big} onPanel={onPanel} />}
    </a>
  )
}

/** White secondary button. Internal paths use the router, others are plain links. */
/** GitHub's mark (the simple-icons path, CC0), beside the links to our public source. */
export function GitHubMark({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57L9 21.07c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.08-.74.09-.73.09-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.49 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .32.21.69.82.57A12 12 0 0 0 12 .3" />
    </svg>
  )
}

/** Their small right chevron after a label; it nudges right on hover (.pil-hoger in index.css). */
export function Chevron() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="pil pil-hoger">
      <path d="M9 5.5 15.5 12 9 18.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function GhostButton({ label, href, big = false, icon, chevron = false }: { label: string; href: string; big?: boolean; icon?: React.ReactNode; chevron?: boolean }) {
  const cls = `press ring-ui inline-flex items-center rounded-md bg-white font-medium text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)] ${
    big ? 'h-11 px-[18px] text-[14px]' : 'h-8 px-3 text-[13px] pointer-coarse:min-h-10'
  } ${chevron ? (big ? 'gap-2' : 'gap-1.5') : ''}`
  const inner = (
    <>
      <ButtonIcon icon={icon} />
      {label}
      {chevron && <Chevron />}
    </>
  )
  return href.startsWith('/') ? (
    <Link href={href} className={cls}>{inner}</Link>
  ) : (
    <a href={href} className={cls}>{inner}</a>
  )
}

export function Check({ color = '#2f7a55' }: { color?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

export function Cross() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a3483a" strokeWidth="2.2" strokeLinecap="round" className="shrink-0">
      <path d="M7 7l10 10M17 7L7 17" />
    </svg>
  )
}

/** Small square + label above a section heading. */
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2.5 text-[14px] font-medium tracking-[-0.01em]">
      <span className="inline-block h-2 w-2 bg-ink" />
      {children}
    </p>
  )
}

/** Animated dashed blue lines that show data flowing between two boxes. */
export function Lines({ n = 3, h = 56 }: { n?: number; h?: number }) {
  return (
    <div className="flex justify-center gap-2" style={{ height: h }}>
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="flow-line h-full" style={{ animationDelay: `${i * 0.2}s` }} />
      ))}
    </div>
  )
}

/** Small app-window title bar: logo, brand, / page name. */
/**
 * A mock window's title bar, as theirs draw it: the name in ink at 12.5 px, then the page in grey after a
 * faint slash, on a warm white strip. `pad` is the strip's padding and line height (their developer page's
 * panel is 10 by 14 px at the body's line height).
 */
export function WindowBar({ title, pad = 'px-4 py-[11px] leading-[1.2]' }: { title: string; pad?: string }) {
  return (
    <div className={`flex items-center gap-[7px] border-b border-[rgb(26_20_16/0.06)] bg-[#fbfaf8] text-[12.5px] font-medium text-ink-2 ${pad}`}>
      <span className="grid h-4 w-4 shrink-0 place-items-center rounded-[4px] bg-ink text-[8px] font-semibold text-white">b</span>
      <span>{BRAND.displayName}</span>
      <span className="font-normal text-[rgb(26_20_16/0.25)]">/</span>
      <span className="font-normal text-muted">{title}</span>
    </div>
  )
}

/** Floating white app window (use inside a Stage). */
export function AppWindow({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`card-float ${className}`}>
      <WindowBar title={title} />
      {children}
    </div>
  )
}

/** Big rounded feature card with serif title + text, optional illustration below. */
export function Card({ title, text, children, className = '' }: { title: string; text: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[18px] border border-line bg-[#fbfaf8] ${className}`}>
      <div className="px-7 pb-6 pt-[26px] max-sm:px-5 max-sm:pt-[22px]">
        <h3 className="serif text-[21px] leading-[1.25] tracking-[-0.01em] max-sm:text-[19px]">{title}</h3>
        <p className="mt-1.5 max-w-[44ch] text-[16px] leading-[1.5] text-muted">{text}</p>
      </div>
      {children}
    </div>
  )
}

/** Grey well that holds an app window illustration inside a Card. */
export function Stage({ children }: { children: React.ReactNode }) {
  return <div className="mx-4 mb-4 rounded-xl bg-[#ebe8e3] px-4 pt-6 md:px-8">{children}</div>
}

/** Page-level container. */
export function Container({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`site-container ${className}`}>{children}</div>
}

/** Top of every sub page: eyebrow, serif H1, lead text, optional buttons. */
export function PageHero({
  eyebrow,
  title,
  lead,
  children,
  center = false,
}: {
  eyebrow?: string
  title: string
  lead?: string
  children?: React.ReactNode
  center?: boolean
}) {
  return (
    <Container className={`pt-16 md:pt-24 ${center ? 'text-center' : ''}`}>
      {eyebrow && <div className={center ? 'flex justify-center' : ''}><Eyebrow>{eyebrow}</Eyebrow></div>}
      <h1 className={`serif mt-5 max-w-[820px] h-display-xxl text-balance ${center ? 'mx-auto' : ''}`}>{title}</h1>
      {lead && <p className={`mt-6 max-w-[640px] text-[18px] leading-[1.55] text-ink-2 ${center ? 'mx-auto' : ''}`}>{lead}</p>}
      {children && <div className={`mt-8 flex flex-wrap items-center gap-3 ${center ? 'justify-center' : ''}`}>{children}</div>}
    </Container>
  )
}

/** A section with optional eyebrow + H2, spaced like the home page. */
export function Section({
  eyebrow,
  title,
  lead,
  children,
  className = '',
}: {
  eyebrow?: string
  title?: string
  lead?: string
  children?: React.ReactNode
  className?: string
}) {
  return (
    <section className={`pt-24 md:pt-32 ${className}`}>
      <Container>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        {title && <h2 className="serif mt-4 max-w-[860px] h-headline">{title}</h2>}
        {lead && <p className="mt-4 max-w-[620px] text-[17px] leading-[1.6] text-ink-2">{lead}</p>}
        {children && <div className={title || eyebrow ? 'mt-10' : ''}>{children}</div>}
      </Container>
    </section>
  )
}

/**
 * A section's head as theirs: the H2 on the left, a muted line and a link on the right
 * (side by side from 900 px, aligned at the bottom; stacked below).
 */
export function SectionHead({ title, id, side, link }: { title: string; id?: string; side?: string; link?: [string, string] }) {
  const split = Boolean(side || link)
  return (
    <div className={split ? 'min-[900px]:grid min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] min-[900px]:items-end min-[900px]:gap-16' : ''}>
      <div>
        <h2 id={id} className="serif max-w-[20ch] h-headline text-balance">{title}</h2>
      </div>
      {split && (
        <div className="mt-5 min-[900px]:mt-0">
          {side && <p className="max-w-[46ch] text-[18px] leading-[1.5] text-muted">{side}</p>}
          {link && (
            <Link href={link[1]} className="tap mt-3.5 inline-block text-[15.5px] font-medium underline decoration-ink/10 underline-offset-4 transition-[text-decoration-color] duration-150 hover:decoration-current">
              {link[0]} <Pil />
            </Link>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Copies text, and says whether it worked. Falls back to the older copy command where the
 * clipboard API is missing or not allowed (an embedded view, an old browser).
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    ta.remove()
    return ok
  }
}

/**
 * Sending a form to us. With a form address (LEAD_URL) it posts the message and the form shows
 * Skickar…, then Mottaget, in place, as theirs. Without one it opens the visitor's mail program with the
 * message filled in, and the form turns into Thanks ('mailed').
 */
export type LeadState = 'idle' | 'sending' | 'sent' | 'failed' | 'mailed'
export function useLead(source: string) {
  // Kept like the fields (keepState.ts): after a reload a sent form still says so. One that was still
  // sending starts again from its button.
  const [state, setState] = useKept<LeadState>(`${source}:skickat`, 'idle', { ok: (v) => v === 'idle' || v === 'sent' || v === 'mailed' || v === 'failed' })
  async function send({ email, subject, message }: { email: string; subject: string; message: string }) {
    if (state === 'sending' || state === 'sent') return
    if (!LEAD_URL) {
      window.location.href = `mailto:${BRAND.emailHref}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
      setState('mailed')
      return
    }
    setState('sending')
    try {
      const res = await fetch(LEAD_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: email.trim(), message, source, page: location.pathname, _subject: subject }),
      })
      setState(res.ok ? 'sent' : 'failed')
    } catch {
      setState('failed')
    }
  }
  return {
    state,
    send,
    reset: () => setState('idle'),
    /** Fields and the button wait while it sends and stay as they were once it has gone. */
    locked: state === 'sending' || state === 'sent',
    /** The button's label: its own, or Skickar… and Mottaget. */
    label: (own: string) => (state === 'sending' ? 'Skickar…' : state === 'sent' ? 'Mottaget' : own),
  }
}
/** The line under a form that posts: thanks once it went, what to do when it did not. */
export const LEAD_FAILED = 'Det gick inte att skicka. Försök igen om en stund.'

/**
 * What a contact form turns into once it is sent: a short thank-you, and a way back. The forms hand
 * the message to the visitor's mail program, so the note says where it went.
 */
export function Thanks({ email, dark = false, onReset, className = '' }: { email: string; dark?: boolean; onReset: () => void; className?: string }) {
  const muted = dark ? 'text-[#b8b4ab]' : 'text-muted'
  return (
    <div role="status" className={`rise rounded-2xl border p-5 text-left md:p-6 ${dark ? 'border-white/10 bg-white/[0.04]' : 'border-line bg-white'} ${className}`}>
      <p className={`text-[13px] font-medium ${muted}`}>Tack</p>
      <p className="mt-3 text-[18px] leading-[1.45]">Vi hör av oss till {email.trim()}.</p>
      <p className={`mt-2 max-w-[46ch] text-[14px] leading-[1.55] ${muted}`}>
        Mejlet till {BRAND.email} har öppnats i ditt mejlprogram. Skicka det, så når det oss.
      </p>
      <button
        type="button"
        onClick={onReset}
        className={`mt-5 text-[13px] underline underline-offset-4 transition-colors ${dark ? 'text-[#b8b4ab] hover:text-paper' : 'text-muted hover:text-ink'}`}
      >
        Ändra adress
      </button>
    </div>
  )
}

/** Question / answer row that opens on click. */
export function Faq({ q, children }: { q: string; children: React.ReactNode }) {
  return (
    <details className="group border-b border-line">
      <summary className="group/q flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[16px] text-ink [&::-webkit-details-marker]:hidden">
        {q}
        {/* The plus darkens under the pointer, so the row answers a hover (theirs stays still). */}
        <span aria-hidden className="grid h-6 w-6 flex-none place-items-center text-muted transition-[transform,color] duration-150 group-open:rotate-45 group-hover/q:text-ink">
          <svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 3v10M3 8h10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </span>
      </summary>
      <div className="max-w-[62ch] pb-6 text-[15px] leading-[1.6] text-muted">{children}</div>
    </details>
  )
}

/** Dark closing band used at the bottom of pages. */
export function DarkCta({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <section data-section-theme="dark" className="bg-ink text-paper">
      {/* As theirs: the heading's own width up to 64ch, so a one-line title stays on one line from a tablet. */}
      <div className="fade-up site-container py-28 text-center lg:py-36">
        <div className="mx-auto max-w-[64ch]">
          <h2 className="serif h-headline">{title}</h2>
          {text && <p className="mx-auto mt-7 max-w-[52ch] text-[18px] leading-[1.6] text-panel-muted">{text}</p>}
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            {children ?? (
              <a href={appLink('/register')} className="press ring-ui inline-flex h-11 items-center rounded-md bg-[rgb(250_250_250/0.94)] px-5 text-[14px] font-medium text-[#161618] transition hover:bg-white">
                Kom igång gratis
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * The painting (Prins Eugen, Molnet, 1895) behind a box with the class "sky", drawn as theirs is: a
 * picture in two widths, so the browser takes the 1000 px file where that is enough (a phone at 2x)
 * and the 1920 px one on a wide or sharper screen, as AVIF (a third to two thirds smaller) with the
 * WebP files for a browser without it. crop "sky" is the start page's hero, the sky above
 * the cloud; "band" is the cloud with the tree tops. At the top of a page (top) it loads at once, and
 * index.html asks for it before the page's script has run; further down it waits until the visitor
 * nears it. Until it has loaded, the box shows the painting's colour.
 */
export function Painting({ crop = 'band', top = false, position }: { crop?: 'sky' | 'band'; top?: boolean; position?: string }) {
  const file = `${import.meta.env.BASE_URL}konst/${crop === 'sky' ? 'molnet-himmel' : 'molnet'}`
  // The same sizes as the preload in index.html, so the two pick the same file.
  const sizes = top ? '(max-width: 1440px) 100vw, 1440px' : '100vw'
  return (
    // display: contents, so the picture adds no box: the image still covers the "sky" box.
    <picture style={{ display: 'contents' }}>
      <source type="image/avif" srcSet={`${file}-1000.avif 1000w, ${file}-1920.avif 1920w`} sizes={sizes} />
      <img
        alt=""
        aria-hidden
        src={`${file}-1920.webp`}
        srcSet={`${file}-1000.webp 1000w, ${file}-1920.webp 1920w`}
        sizes={sizes}
        loading={top ? undefined : 'lazy'}
        fetchPriority={top ? 'high' : undefined}
        // At the top of the page the picture is drawn together with the page when it is already in (a
        // reload), not a moment after it, so the frame does not stand empty first.
        decoding={top ? 'sync' : 'async'}
        draggable={false}
        className="painting"
        style={position ? { objectPosition: position } : undefined}
      />
    </picture>
  )
}

/** Round pause / play button that sits in the corner of a moving picture. */
export function PauseButton({ paused, onToggle, className = '' }: { paused: boolean; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={paused}
      aria-label={paused ? 'Spela upp animationen' : 'Pausa animationen'}
      className={`tap z-[3] grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-line bg-white text-ink shadow-[0_1px_2px_rgb(26_20_16/0.06)] [transition:transform_.12s_ease-out,border-color_.15s_ease,box-shadow_.15s_ease] hover:border-ink/25 hover:shadow-[0_0_0_.5px_rgb(28_24_18/.12),0_1px_1px_-1px_rgb(28_24_18/.12),0_1px_3px_0_rgb(28_24_18/.07)] focus-visible:outline-ink active:scale-[.94] motion-reduce:hidden ${className}`}
    >
      {paused ? (
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M3.2 1.8 10.2 6l-7 4.2z" fill="currentColor" /></svg>
      ) : (
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
          <rect x="2.4" y="1.6" width="2.4" height="8.8" rx="0.8" fill="currentColor" />
          <rect x="7.2" y="1.6" width="2.4" height="8.8" rx="0.8" fill="currentColor" />
        </svg>
      )}
    </button>
  )
}

/** Numbers as we write them: 2465 below ten thousand, 13,000 from there up. */
export function num(n: number) {
  const r = Math.round(n)
  return Math.abs(r) >= 10000 ? r.toLocaleString('en-US') : String(r)
}

/** The dark closing band that ends most pages: one line, one button, two links. Its text fades up
 *  once when it comes into view, as theirs does on every page. */
export function FinalCta({ from = 'start' }: { from?: string }) {
  return (
    <section data-section-theme="dark" className="relative overflow-hidden bg-ink py-32 text-paper md:py-40 lg:py-48">
      <div className="site-container">
        <div className="fade-up mx-auto text-center">
          {/* The full width for the heading, so it stays on one line from 985 px, as theirs; balanced when it wraps. */}
          <h2 className="h-headline text-balance text-paper">Det gamla sättet har spelat ut sin roll.</h2>
          <p className="mx-auto mt-8 max-w-[52ch] text-[18px] leading-[1.65] text-panel-muted">
            En AI-modell, ett öppet ekonomisystem och fria API:er. Mer behövs inte för att bygga och driva bolag i dag.
          </p>
          <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
            <a href={appLink('/register')} className="btn-on-warm">
              <MailIcon />
              Kom igång gratis
            </a>
          </div>
          <p className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-[14px] text-panel-muted">
            <Link href={`/boka?fran=${from}`} className="arrow-link">Boka ett samtal</Link>
            <Link href="/hitta-byra" className="arrow-link">Hitta en redovisningskonsult</Link>
          </p>
        </div>
      </div>
    </section>
  )
}

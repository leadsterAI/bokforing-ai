import { useEffect, useState } from 'react'
import { useRoute } from 'wouter'
import { Link, BRAND, appLink, copyText } from '../ui'
import { knowledgeBySlug } from './instruktioner/catalog'
import { Markdown } from './instruktioner/Markdown'
import '../styles/instruktioner.css'

// /instruktioner/<slug>: one knowledge skill, laid out as theirs. A head with the name, its line and
// three ways to use it (open it in the app, copy it for another AI, mail a question), then the
// skill's own text, the same file the app's agent reads. Each text is its own small file.

const BODIES = import.meta.glob<string>('./instruktioner/bodies/*.ts', { import: 'default' })
const bodyOf = (slug: string) => BODIES[`./instruktioner/bodies/${slug}.ts`]?.()

const btn = 'press ring-ui inline-flex h-11 items-center gap-2 rounded-md px-[18px] text-[14px] font-medium transition'
const white =
  'bg-white text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]'
const ghost = `${btn} ${white}`
const small = ghost

function NotFound() {
  return (
    <main className="site-container pb-32 pt-24">
      <h1 className="h-display-xl text-ink">Instruktionen finns inte.</h1>
      <p className="mt-6 text-[18px] text-muted">
        <Link href="/instruktioner#kunskap" className="text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent">
          Till alla instruktioner
        </Link>
      </p>
    </main>
  )
}

export default function InstruktionerSkill() {
  const [, params] = useRoute('/instruktioner/:slug')
  const item = params ? knowledgeBySlug(params.slug) : undefined
  const [body, setBody] = useState<string | null>(null)
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('')
  const [linkCopied, setLinkCopied] = useState(false)
  useEffect(() => {
    setBody(null)
    setCopied('')
    if (!item) return
    let live = true
    bodyOf(item.slug)?.then((t) => live && setBody(t))
    return () => {
      live = false
    }
  }, [item])
  if (!item) return <NotFound />
  const copy = async () => {
    const text = body ?? (await bodyOf(item.slug)) ?? ''
    setCopied((await copyText(text)) ? 'ok' : 'fail')
    window.setTimeout(() => setCopied(''), 2400)
  }
  return (
    <main>
      <section className="pb-10 pt-12 md:pt-16 lg:pt-20">
        <div className="site-container">
          <Link href="/instruktioner#kunskap" className="tap inline-flex items-center gap-1.5 font-mono text-[12px] uppercase tracking-[0.14em] text-muted transition-colors hover:text-ink">
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M10 3.5 5.5 8l4.5 4.5" />
            </svg>
            Instruktioner
          </Link>
          <p className="mt-8 font-mono text-[12px] uppercase tracking-[0.16em] text-muted-2">Kunskap</p>
          <h1 className="h-display-xl mt-4 text-balance text-ink">{item.title}</h1>
          <p className="mt-5 max-w-[62ch] text-[18px] leading-[1.55] text-muted">{item.description}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href={appLink(`/wiki?view=knowledge&item=horizontal.${item.slug}`)} className={`${btn} bg-[rgb(28_24_18/0.88)] text-white hover:bg-[rgb(28_24_18/0.8)]`}>
              Öppna i {BRAND.name}
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M6 3.5 10.5 8 6 12.5" />
              </svg>
            </a>
            <button type="button" onClick={copy} className={ghost} aria-live="polite">
              {copied === 'ok' ? 'Kopierad' : copied === 'fail' ? 'Kunde inte kopiera' : 'Kopiera till en annan AI'}
            </button>
            <a href={`mailto:${BRAND.emailHref}?subject=${encodeURIComponent(`Om instruktionen ${item.title}`)}`} className={ghost}>
              Föreslå en ändring
            </a>
          </div>
          <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Från {BRAND.name} · MIT-licens</p>
        </div>
      </section>
      <section className="border-t border-line bg-bg-soft">
        <div className="site-container py-14">
          <div className="skill-md max-w-[816px]">{body === null ? <div className="min-h-[60vh]" aria-busy="true" /> : <Markdown source={body} />}</div>
        </div>
      </section>
      <section className="pb-16 pt-10">
        <div className="site-container">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">Dela</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="press ring-ui inline-flex h-11 items-center rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)]"
            >
              LinkedIn
            </a>
            <a
              href={`https://x.com/intent/post?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(item.title)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={small}
            >
              X
            </a>
            <button
              type="button"
              className={small}
              onClick={async () => {
                if (await copyText(window.location.href)) {
                  setLinkCopied(true)
                  window.setTimeout(() => setLinkCopied(false), 2000)
                }
              }}
            >
              {linkCopied ? 'Länken är kopierad' : 'Kopiera länk'}
            </button>
          </div>
        </div>
      </section>
    </main>
  )
}

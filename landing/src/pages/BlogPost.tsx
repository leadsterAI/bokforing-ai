import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useRoute } from 'wouter'
import { Link, Container, appLink, copyText } from '../ui'
import { withApiHost } from '../brand'
import { Chevron } from './contact'
import { DEV_PILLAR_OF, POSTS, postBySlug, postHref, type Block } from './blogPosts'
import { FAQS, type Faq } from './blogFaqs'
import { keepsPlace } from '../keepPlace'

// Each article's text is its own file (articles/<slug>.ts), so an article page loads its own text
// and not all of them. The page's HTML asks for that file at once (vite.config.ts), and a text once
// loaded is kept for the rest of the visit.
const TEXTS = import.meta.glob<Block[]>('./articles/*.ts', { import: 'default' })
const loaded = new Map<string, Block[]>()
const loadText = (slug: string) => TEXTS[`./articles/${slug}.ts`]?.().then((b) => (loaded.set(slug, b), b))

/** The article's text, or null while it is on its way. Once it is on the page, a #part in the address is scrolled to. */
function useArticleText(slug: string | undefined) {
  const [text, setText] = useState<Block[] | null>(() => (slug && loaded.get(slug)) || null)
  const arrived = useRef(false)
  useEffect(() => {
    if (!slug) return
    const have = loaded.get(slug)
    if (have) return setText(have)
    setText(null)
    let live = true
    loadText(slug)?.then((b) => {
      if (!live) return
      arrived.current = true
      setText(b)
    })
    return () => {
      live = false
    }
  }, [slug])
  useEffect(() => {
    if (!text || !arrived.current) return
    arrived.current = false
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (id && !keepsPlace()) document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' })
  }, [text])
  return text
}

/** A heading's own address, as theirs: lower case, words joined by dashes, å, ä and ö kept. */
const headingId = (t: string) =>
  t.toLocaleLowerCase('sv').replace(/[^a-z0-9åäöéü]+/g, '-').replace(/^-+|-+$/g, '')

/** The rest of the article's series, as theirs: the same topic on /blogg, the same pillar on the dev
 *  blog, in the order the blog lists them (the pillar first), up to three. A small series shows fewer. */
function seriesOf(post: (typeof POSTS)[number], dev: boolean) {
  const pillar = DEV_PILLAR_OF[post.slug]
  return POSTS.filter((p) => p.slug !== post.slug && (dev ? pillar !== undefined && DEV_PILLAR_OF[p.slug] === pillar : p.topic === post.topic)).slice(0, 3)
}

const dateText = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: 'numeric' })

/** A prompt to paste into an AI: it wraps like text, with a button under it that copies it, as theirs. */
function Prompt({ text, label = 'Kopiera prompten' }: { text: string; label?: string }) {
  const [done, setDone] = useState<'' | 'ok' | 'fail'>('')
  useEffect(() => {
    if (!done) return
    const t = window.setTimeout(() => setDone(''), 1800)
    return () => window.clearTimeout(t)
  }, [done])
  return (
    <div className="!my-[1.6em]">
      <pre className="whitespace-pre-wrap bg-ink px-[1.25em] py-[1.1em] font-mono text-[13.5px] leading-[1.6] text-[#f6f5f3] [overflow-wrap:anywhere]">
        <code>
          {/* One block per line; a "- " line hangs, so its wrapped lines start under its text. */}
          {text.split('\n').map((ln, i) => (
            <span key={i} className={ln.startsWith('- ') ? 'block pl-[2ch] [text-indent:-2ch]' : 'block min-h-[1.6em]'}>
              {ln}
            </span>
          ))}
        </code>
      </pre>
      <button
        type="button"
        onClick={async () => setDone((await copyText(text)) ? 'ok' : 'fail')}
        className="press ring-ui mt-3 inline-flex h-8 items-center pointer-coarse:min-h-10 gap-1.5 rounded-md bg-white px-3 text-[13px] font-medium text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]"
      >
        {done === 'ok' ? (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        ) : (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>
        )}
        <span aria-live="polite">{done === 'ok' ? 'Kopierad' : done === 'fail' ? 'Markera och kopiera själv' : label}</span>
      </button>
    </div>
  )
}

/** A name in a table cell: up to 20 characters it stays whole, so that transactions:write never splits on
 *  a phone; a longer one may break after its colon (pending_operations:approve), or after its underscores
 *  when it has no colon (bokforing_list_uncategorized_transactions), on a phone only. The .brk mark is a
 *  break there and nothing elsewhere: Chrome breaks at a <wbr> even inside nowrap. */
const breakable = (name: string) =>
  name.length <= 20
    ? name
    : name.split(name.includes(':') ? /(?<=:)/ : /(?<=_)/).flatMap((part, i) => (i ? [<span key={i} className="brk" />, part] : [part]))

/** A link in running text: a page of the site through the router, `app:/path` into the app, anything else as it is. */
function TextLink({ href, children }: { href: string; children: ReactNode }) {
  if (href.startsWith('app:')) return <a href={appLink(href.slice(4))}>{children}</a>
  if (href.startsWith('/')) return <Link href={href}>{children}</Link>
  return <a href={href}>{children}</a>
}

/** Running text as theirs: `code` is a name or a value (mono on a grey tint), **words** a bold lead in ink,
 *  and [words](/path) a link with their thin underline. */
const MARKS = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g
function Txt({ t: written, cell = false }: { t: string; cell?: boolean }) {
  const t = withApiHost(written)
  if (!/[`*[]/.test(t)) return <>{t}</>
  const out: ReactNode[] = []
  let at = 0
  for (const m of t.matchAll(MARKS)) {
    if (m.index > at) out.push(t.slice(at, m.index))
    const k = out.length
    if (m[1] !== undefined) out.push(<code key={k}>{cell ? breakable(m[1]) : m[1]}</code>)
    else if (m[2] !== undefined) out.push(<strong key={k}><Txt t={m[2]} /></strong>)
    else out.push(<TextLink key={k} href={m[4]}><Txt t={m[3]} /></TextLink>)
    at = m.index + m[0].length
  }
  if (at < t.length) out.push(t.slice(at))
  return <>{out}</>
}

function BlockView({ b }: { b: Block }) {
  if ('h' in b) {
    const id = headingId(b.h)
    return (
      <h2 id={id}>
        <a href={`#${id}`} className="tap">{b.h}</a>
      </h2>
    )
  }
  if ('h3' in b) {
    const id = headingId(b.h3)
    return (
      <h3 id={id}>
        <a href={`#${id}`} className="tap">{b.h3}</a>
      </h3>
    )
  }
  if ('p' in b) return <p><Txt t={b.p} /></p>
  if ('quote' in b)
    return (
      <blockquote>
        <p><Txt t={b.quote} /></p>
      </blockquote>
    )
  if ('ul' in b)
    return (
      <ul>
        {b.ul.map((t) => <li key={t}><Txt t={t} /></li>)}
      </ul>
    )
  if ('ol' in b)
    return (
      <ol start={b.start}>
        {b.ol.map((t) => <li key={t} className="pl-1"><Txt t={t} /></li>)}
      </ol>
    )
  if ('table' in b) {
    const [head, ...rows] = b.table
    return (
      <div className="post-table" tabIndex={0} role="region" aria-label={head.join(', ')}>
        <table>
          <thead>
            <tr>{head.map((t) => <th key={t} scope="col">{t}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]}>{r.map((t, i) => <td key={i}><Txt t={t} cell /></td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  if ('prompt' in b) return <Prompt text={withApiHost(b.prompt)} />
  if ('address' in b) return <Prompt text={withApiHost(b.address)} label="Kopiera adressen" />
  if ('code' in b)
    return (
      <pre tabIndex={0} className="!my-[1.6em] overflow-x-auto bg-ink px-[1.25em] py-[1.1em] font-mono text-[13.5px] leading-[1.6] text-[#f6f5f3]">
        <code>{withApiHost(b.code)}</code>
      </pre>
    )
  if ('tldr' in b)
    return (
      <aside className="mb-[34px] border-l-[3px] border-[#2563eb] bg-bg-soft px-[22px] py-[18px] text-[17px] leading-[1.55] text-ink">
        <p>
          <strong className="font-semibold">{b.bold}</strong> <Txt t={b.tldr} />
        </p>
      </aside>
    )
  return (
    <aside className="border-l-[3px] border-accent bg-bg-soft px-[22px] py-[18px] text-[17px] leading-[1.55] text-ink">
      <span className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">Bra att veta</span>
      <Txt t={b.note} />
    </aside>
  )
}

/** Their btn-primary and btn-ghost: 44 px tall, 18 px sides, 8 px between label and chevron. */
const BOX_BUTTON = 'inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-md px-[18px] text-[14px] font-medium tracking-[-0.003em] transition'

/** "Vanliga frågor" under the article, as theirs: a rule, the heading, and each question over its answer. */
function FaqSection({ faqs }: { faqs: Faq[] }) {
  return (
    <section className="border-t border-line pt-10">
      <h2 id="faq" className="!mt-[2.4em]">Vanliga frågor</h2>
      <dl className="mt-6">
        {faqs.map(([q, a]) => (
          <div key={q} className="border-b border-line py-5">
            <dt className="text-[20px] font-medium leading-[23px] tracking-[-0.005em] text-ink">{q}</dt>
            <dd className="mt-3 text-[16px] leading-[1.65] text-muted">{a}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export default function BlogPost() {
  // One page for both blogs: /blogg/<slug> and the dev blog's /blog/<slug>.
  const [isBlogg, bloggParams] = useRoute('/blogg/:slug')
  const [, devParams] = useRoute('/blog/:slug')
  const slug = (isBlogg ? bloggParams : devParams)?.slug
  const found = slug ? postBySlug(slug) : undefined
  const post = found && (found.topic === 'utvecklare') === !isBlogg ? found : undefined
  const dev = !isBlogg
  const text = useArticleText(post?.slug)
  if (!post) {
    return (
      <main className="site-container pb-32 pt-24">
        <h1 className="h-display-xl text-ink">Artikeln finns inte.</h1>
        <p className="mt-6 text-[18px] text-muted">
          <Link href={dev ? '/blog' : '/blogg'} className="text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent">Till bloggen</Link>
        </p>
      </main>
    )
  }
  const series = seriesOf(post, dev)
  return (
    <main>
      <article>
        <section className="pb-8 pt-16 lg:pb-10 lg:pt-24">
          <Container className="text-center">
            <Link href={dev ? '/blog' : '/blogg'} className="tap inline-flex items-center gap-1 text-[15px] text-muted transition-colors hover:text-ink">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M15 5.5 8.5 12l6.5 6.5" />
              </svg>
              Alla inlägg
            </Link>
            <h1 className="h-display-xl mx-auto mt-6 max-w-[22ch] text-balance text-ink">{post.title}</h1>
            <p className="mx-auto mt-5 max-w-[46ch] text-[18px] leading-[1.6] text-ink-2">{post.lead}</p>
            <div className="mt-8 inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 text-[15px] text-muted">
              <span aria-hidden className="grid h-10 w-10 place-items-center rounded-[10px] bg-ink text-[18px] font-semibold text-white">b</span>
              <span className="font-medium text-ink">bokföring.ai</span>
              <span aria-hidden className="max-[480px]:hidden">·</span>
              <span className="whitespace-nowrap max-[480px]:basis-full">
                <time dateTime={post.date}>{dateText(post.date)}</time>
                <span aria-hidden className="mx-2.5">·</span>
                {post.minutes} min läsning
              </span>
            </div>
          </Container>
        </section>
        <section className="pb-20 pt-6 lg:pb-28">
          <Container>
            <div className="post-prose">
              {text ? text.map((b, i) => <BlockView key={i} b={b} />) : <div className="min-h-[80vh]" aria-busy="true" />}
              {FAQS[post.slug]?.length ? <FaqSection faqs={FAQS[post.slug]} /> : null}
              {/* As theirs: the label is a line of the article's own height, then the heading, the text and two 44 px buttons. */}
              <div className={`border border-line bg-bg-soft p-8 ${FAQS[post.slug]?.length ? '' : '!mt-16'}`}>
                <span className="text-[13px] font-medium tracking-[-0.005em] text-muted">Nästa steg</span>
                <p className="max-w-[28ch] text-[20px] font-medium leading-[1.15] tracking-[-0.005em] text-ink">{dev ? 'Vill du prova?' : 'Vill du byta?'}</p>
                <p className="max-w-[48ch] text-[15.5px] leading-[1.55] text-muted">
                  {dev
                    ? 'Skapa ett konto och koppla din AI, eller läs först hur API:t och MCP-servern fungerar.'
                    : 'Skapa ett konto och läs in din SIE-fil, eller boka ett samtal så gör vi flytten tillsammans.'}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a href={appLink('/register')} className={`${BOX_BUTTON} bg-[rgb(28_24_18/0.88)] text-[#fcfcfc] hover:bg-[rgb(28_24_18/0.8)]`}>
                    Kom igång
                    <Chevron />
                  </a>
                  <Link href={dev ? '/docs/api' : '/boka?fran=blogg'} className={`${BOX_BUTTON} bg-white text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]`}>
                    {dev ? 'API-dokumentationen' : 'Boka ett samtal'}
                  </Link>
                </div>
              </div>
            </div>
          </Container>
        </section>
        {series.length > 0 && (
          <section className="pb-24">
            <Container>
              <aside className="border-t border-line pt-10">
                <h2 className="text-[13px] font-medium tracking-[-0.005em] text-muted">Mer i samma ämne</h2>
                <ul className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
                  {series.map((p) => (
                    <li key={p.slug} className="border border-line p-6 transition-colors hover:border-ink">
                      <Link href={postHref(p)} className="block">
                        <span className="text-[13px] font-medium tracking-[-0.005em] text-muted">{p.type}</span>
                        <h3 className="serif mt-3 text-[20px] font-medium leading-[1.15] tracking-[-0.005em] text-ink">{p.title}</h3>
                        <p className="mt-3 text-[14.5px] leading-[1.55] text-muted">{p.lead}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </aside>
              <p className="mt-12 font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
                Senast uppdaterad: <time dateTime={post.date}>{dateText(post.date)}</time>
              </p>
            </Container>
          </section>
        )}
      </article>
    </main>
  )
}

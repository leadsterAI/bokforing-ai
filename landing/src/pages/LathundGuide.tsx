import { Fragment } from 'react'
import { useRoute } from 'wouter'
import { Link, Container } from '../ui'
import { GUIDES, guideById, guideHref, categoryById } from './lathundGuides'
import { BODIES, type Block } from './lathundBodies'
import { WriteToUs } from './contact'

// One guide from /lathund on its own page, laid out as theirs: back link, category, title and
// lead; time and what you need; the steps; "Bra att veta"; where to ask; what to read next.

/** Text with **menu names** in bold, as the app shows them. */
function Rich({ t }: { t: string }) {
  const parts = t.split('**')
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <strong key={i} className="font-semibold text-ink">
            {p}
          </strong>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  )
}

function BlockView({ b }: { b: Block }) {
  if ('h' in b) return <h2 className="serif mt-12 text-[clamp(1.35rem,2vw,1.6rem)] leading-[1.15] tracking-[-0.012em] text-ink">{b.h}</h2>
  if ('p' in b)
    return (
      <p className="mt-[27px] text-[17px] leading-[1.7] text-ink-2">
        <Rich t={b.p} />
      </p>
    )
  if ('ul' in b)
    return (
      <ul className="mt-[27px] list-disc space-y-[0.9em] pl-[1.6em] text-[17px] leading-[1.7] text-ink-2 marker:text-ink/30">
        {b.ul.map((t) => (
          <li key={t} className="pl-[0.3em]">
            <Rich t={t} />
          </li>
        ))}
      </ul>
    )
  if ('table' in b) {
    // As theirs: 15 px cells with 14 px padding and faint rules, the head in 11 px mono capitals.
    const [head, ...rows] = b.table
    return (
      <div className="mt-[27px] overflow-x-auto" tabIndex={0} role="region" aria-label={head.join(', ')}>
        <table className="w-full border-collapse text-left text-[15px] leading-[1.7] text-ink-2">
          <thead>
            <tr>
              {head.map((t) => (
                <th key={t} scope="col" className="border-b border-[rgb(26_20_16/0.18)] px-[14px] py-3 align-bottom font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]}>
                {r.map((t, i) => (
                  <td key={i} className="border-b border-[rgb(26_20_16/0.1)] p-[14px] align-top">
                    <Rich t={t} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  if ('fig' in b) {
    // As theirs: from 1024 px the picture reaches 48 px past the text on each side, its caption
    // stays in line with the text; a click opens the full size in a new tab.
    const src = `${import.meta.env.BASE_URL}lathund/${b.fig.src}`
    return (
      <figure className="mt-[30.6px] grid gap-2.5 min-[1024px]:-mx-12">
        <a href={`${src}.webp`} target="_blank" rel="noopener" aria-label={`${b.fig.alt} (större bild)`} className="block cursor-zoom-in">
          <img
            src={`${src}.webp`}
            alt={b.fig.alt}
            width={2200}
            height={b.fig.h}
            loading="lazy"
            decoding="async"
            className="block h-auto w-full rounded-[6px] border border-[rgb(26_20_16/0.18)] bg-white shadow-[0_1px_2px_rgb(26_20_16/0.04),0_8px_24px_-12px_rgb(26_20_16/0.12)]"
          />
        </a>
        <figcaption className="text-pretty text-[14px] leading-[1.5] text-muted min-[1024px]:px-12">{b.fig.caption}</figcaption>
      </figure>
    )
  }
  return (
    <ol start={b.start} className="mt-[27px] list-decimal space-y-[0.9em] pl-[1.6em] text-[17px] leading-[1.7] text-ink-2 marker:font-mono marker:text-[0.9em] marker:text-ink">
      {b.ol.map((t) => (
        <li key={t} className="pl-[0.3em]">
          <Rich t={t} />
        </li>
      ))}
    </ol>
  )
}

const Label = ({ children }: { children: string }) => (
  <span className="mb-1 block font-mono text-[10.5px] uppercase leading-[1.5] tracking-[0.16em] text-muted">{children}</span>
)

function NotFound() {
  return (
    <main className="site-container pb-32 pt-24">
      <h1 className="h-display-xl text-ink">Lathunden finns inte.</h1>
      <p className="mt-6 text-[18px] text-muted">
        <Link href="/lathund" className="text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent">
          Till alla lathundar
        </Link>
      </p>
    </main>
  )
}

export default function LathundGuide() {
  const [, params] = useRoute('/lathund/:id')
  const guide = params ? guideById(params.id) : undefined
  if (!guide) return <NotFound />
  const body = BODIES[guide.id] ?? { blocks: [], related: [] }
  // What to read next: the guide's own picks, or else the next ones in the list.
  const picked = body.related.map(guideById).filter((g) => g !== undefined)
  const next = picked.length ? picked : GUIDES.filter((g) => g.id !== guide.id && g.category === guide.category).slice(0, 3)
  return (
    <main className="pb-24">
      <article>
        <Container className="pt-12 md:pt-16 xl:pt-20">
          <div className="mx-auto max-w-[624px] xl:max-w-[592px]">
            <Link href="/lathund" className="inline-flex items-center gap-1.5 text-[15px] text-muted transition-colors hover:text-ink">
              <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M10 3.5 5.5 8l4.5 4.5" />
              </svg>
              Lathundar
            </Link>
            <p className="mt-8 text-[13px] font-medium tracking-[-0.005em] text-muted">{categoryById(guide.category).title}</p>
            <h1 className="h-display-xl mt-3 text-balance text-ink">{guide.title}</h1>
            <p className="mt-[18px] text-[18.5px] leading-[1.55] text-ink-2">
              <Rich t={guide.text} />
            </p>

            <dl className="mt-7 grid grid-cols-[auto_minmax(0,1fr)] border border-line bg-paper max-[480px]:grid-cols-1">
              <div className="border-r border-line px-[18px] pb-[15px] pt-[14px] max-[480px]:border-b max-[480px]:border-r-0">
                <dt><Label>Tid</Label></dt>
                <dd className="whitespace-nowrap text-[15.5px] leading-[1.5] text-ink">{guide.time}</dd>
              </div>
              {body.needs && body.needs.length > 0 && (
                <div className="px-[18px] pb-[15px] pt-[14px]">
                  <dt><Label>Du behöver</Label></dt>
                  <dd className="text-[15.5px] leading-[1.5] text-ink">
                    {body.needs.map((n, i) => (
                      <Fragment key={n}>
                        {i > 0 && <span className="text-muted"> · </span>}
                        <Rich t={n} />
                      </Fragment>
                    ))}
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-[13px]">
              {body.blocks.map((b, i) => (
                <BlockView key={i} b={b} />
              ))}
            </div>

            {body.tips && body.tips.length > 0 && (
              <aside className="mt-[26px] border-l-2 border-[#2563eb] bg-bg-soft px-5 py-4 text-[16px] leading-[1.6] text-ink-2">
                <span className="mb-1.5 block font-mono text-[10.5px] uppercase leading-[1.6] tracking-[0.16em] text-muted">Bra att veta</span>
                <ul className="space-y-1.5">
                  {body.tips.map((t) => (
                    <li key={t} className="relative pl-[22px] before:absolute before:left-0 before:text-[#2563eb] before:content-['–']">
                      <Rich t={t} />
                    </li>
                  ))}
                </ul>
              </aside>
            )}

            <div className="mt-14 border border-line bg-bg-soft px-7 py-[26px]">
              <p className="text-[20px] font-medium leading-[1.15] tracking-[-0.005em] text-ink">Fastnar du?</p>
              <p className="mt-3 max-w-[520px] text-[15.5px] leading-[1.55] text-muted">
                Berätta vad du försöker göra och vad som händer i stället, så hjälper vi dig. Det går också bra att boka ett samtal.
              </p>
              {/* As theirs: the small button opens a form in place, beside a way to talk instead. */}
              <WriteToUs
                button="Skriv till oss"
                source="lathund"
                subject={`Fråga om lathunden: ${guide.title}`}
                textLabel="Vad vill du göra, och vad händer i stället?"
                rowClassName="mt-[18px] gap-3"
                secondary={
                  <Link
                    href={`/boka?fran=lathund`}
                    className="press ring-ui inline-flex h-11 items-center rounded-md bg-white px-[18px] text-[14px] font-medium text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]"
                  >
                    Boka ett samtal
                  </Link>
                }
              />
            </div>

            {next.length > 0 && (
              <nav aria-labelledby="las-sen" className="mt-10">
                <p id="las-sen" className="text-[13px] font-medium tracking-[-0.005em] text-muted">
                  Läs sen
                </p>
                <ul className="mt-3 border-t border-line">
                  {next.map((g) => (
                    <li key={g.id} className="border-b border-line">
                      <Link href={guideHref(g)} className="group flex items-center justify-between gap-4 py-[14px] text-[17px] leading-[1.45] text-ink">
                        <span className="decoration-1 underline-offset-[3px] group-hover:underline">{g.title}</span>
                        <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-ink/70 transition-transform group-hover:translate-x-0.5">
                          <path d="M6 3.5 10.5 8 6 12.5" />
                        </svg>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            <p className="mt-7 max-w-[558px] text-[13.5px] leading-[1.55] text-muted">
              Menyerna och knapparna heter som i appen. Ser det inte ut så här hos dig? Skriv till oss.
            </p>
          </div>
        </Container>
      </article>
    </main>
  )
}

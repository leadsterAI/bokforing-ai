import { Link, Container } from '../ui'
import { Chevron } from './contact'
import { DEV_PILLAR_OF, POSTS, postHref } from './blogPosts'

// The developer blog, as theirs: two pillars, each headed by its pillar article (blogPosts.ts, topic
// utvecklare), with no filter chips. A pillar without articles keeps its slot with an empty list.
type Post = { title: string; type: 'Pelare' | 'Artikel'; minutes: number; href: string }
type Pillar = { id: string; title: string; text: string; cta: [string, string]; posts: Post[] }

const PILLARS: Pillar[] = [
  {
    id: 'kvittojakt',
    title: 'Låt agenten leta upp kvitton som saknas',
    text: 'Kvittojakten letar efter underlag som bokföringen saknar, bland annat i mejlen, och föreslår kopplingar. Du godkänner varje koppling.',
    cta: ['Läs pelarsidan', '/blog/kvittojakten'],
    posts: [],
  },
  {
    id: 'api',
    title: 'Bokföringen som API',
    text: 'Dubbel bokföring efter svenska regler, öppen källkod under AGPL, REST och MCP. Här börjar du som utvecklare.',
    cta: ['Läs pelarsidan', '/blog/bokforingen-som-api'],
    posts: [],
  },
]

// Each dev article sits under its pillar (DEV_PILLAR_OF); the pillar article comes first.
for (const p of PILLARS)
  p.posts = POSTS.filter((post) => post.topic === 'utvecklare' && DEV_PILLAR_OF[post.slug] === p.id)
    .sort((a, b) => (a.type === 'Pelarsida' ? -1 : 0) - (b.type === 'Pelarsida' ? -1 : 0))
    .map((post) => ({ title: post.title, type: post.type === 'Pelarsida' ? 'Pelare' : 'Artikel', minutes: post.minutes, href: postHref(post) }))
const ANY_POSTS = PILLARS.some((p) => p.posts.length > 0)

function PillarSection({ p }: { p: Pillar }) {
  return (
    <section id={p.id} className="scroll-mt-24 border-t border-line">
      <Container className="py-20 lg:py-28">
        <div className="grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <span className="text-[13px] font-medium tracking-[-0.005em] text-muted">Pelare</span>
            <h2 className="serif mt-4 max-w-[20ch] h-display-lg">{p.title}</h2>
            <p className="mt-5 max-w-[40ch] text-[16px] leading-[1.55] text-muted">{p.text}</p>
            <Link
              href={p.cta[1]}
              className="press ring-ui mt-8 inline-flex h-11 items-center gap-1.5 rounded-md bg-white px-[18px] text-[14px] font-medium tracking-[-0.003em] text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]"
            >
              {p.cta[0]}
              <Chevron />
            </Link>
          </div>
          <div className="lg:col-span-8">
            <ul className="divide-y divide-line border-t border-line">
              {p.posts.length === 0 ? (
                <li className="grid grid-cols-12 items-baseline gap-4 py-5">
                  <span className="col-span-3 font-mono text-[11.5px] uppercase tracking-[0.14em] text-muted md:col-span-2">Tomt</span>
                  <span className="col-span-9 text-[17px] text-muted md:col-span-10">Inga inlägg här än.</span>
                </li>
              ) : (
                p.posts.map((post) => (
                  <li key={post.href}>
                    <Link href={post.href} className="group grid grid-cols-12 items-baseline gap-4 py-5">
                      <span className="col-span-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-muted">{post.type}</span>
                      <span className="col-span-7 text-[20px] font-medium leading-[1.15] tracking-[-0.005em] transition-colors group-hover:text-[#2563eb]">{post.title}</span>
                      <span className="col-span-3 text-right font-mono text-[11.5px] text-muted">{post.minutes} min</span>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  )
}

export default function DevBlog() {
  return (
    <main className="pb-16">
      <Container className="pb-20 pt-[104px] text-center md:pb-[120px] md:pt-36 lg:pt-[184px]">
        <h1 className="serif mx-auto max-w-[20ch] h-display-xxl text-balance">För utvecklare som bygger på huvudboken.</h1>
        <p className="mx-auto mt-8 max-w-[760px] text-[19px] leading-[1.55] text-muted">
          Fördjupningar för dig som kopplar ihop system med bokföringen: REST, MCP, SIE4, många bolag i samma integration och egen drift. Texter för
          grundare finns på{' '}
          <Link href="/blogg" className="link">
            /blogg
          </Link>
          .
        </p>
        {!ANY_POSTS && <p className="mt-5 text-[13px] text-muted">Inga inlägg publicerade än.</p>}
      </Container>
      {PILLARS.map((p) => (
        <PillarSection key={p.id} p={p} />
      ))}
    </main>
  )
}

import { Link, Container, SectionHead } from '../ui'
import { POSTS, postHref } from './blogPosts'

// The articles live in blogPosts.ts. A topic shows once it has an article. As theirs, a topic's
// heading is its pillar article's title, with a short line and a link to that article beside it.
type Post = { title: string; type: 'Pelarsida' | 'Artikel'; minutes: number; href: string }
type Topic = { id: string; eyebrow: string; title: string; side: string; posts: Post[] }

const TOPICS: Topic[] = [
  {
    id: 'byta-system',
    eyebrow: 'Byta system',
    title: 'Byta bokföringsprogram utan att tappa något',
    side: 'Hur flytten går till, från SIE-filen till första månaden i det nya systemet.',
    posts: [],
  },
  {
    id: 'byra',
    eyebrow: 'Byrå',
    title: 'Byrån när agenterna gör jobbet',
    side: 'White-label, automatiska flöden åt klienterna och vad det gör med priset.',
    posts: [],
  },
  {
    id: 'tillvaxt',
    eyebrow: 'Tillväxt',
    title: 'Bokföringen som underlag för beslut',
    side: 'Huvudboken är bolagets mest kompletta data. Så får du nytta av den.',
    posts: [],
  },
  {
    id: 'ai',
    eyebrow: 'AI',
    title: 'Bokföring med AI',
    side: 'Vad det betyder i praktiken, och hur du bygger vidare ovanpå.',
    posts: [],
  },
]

for (const t of TOPICS) t.posts = POSTS.filter((p) => p.topic === t.id).map((p) => ({ title: p.title, type: p.type, minutes: p.minutes, href: postHref(p) }))
const LIVE = TOPICS.filter((t) => t.posts.length > 0)

function TopicSection({ t }: { t: Topic }) {
  const pillar = t.posts.find((p) => p.type === 'Pelarsida')
  return (
    <section id={t.id} aria-labelledby={`amne-${t.id}`} className="scroll-mt-24 pb-[72px] pt-[72px] lg:pb-24 lg:pt-20">
      <Container>
        <SectionHead eyebrow={t.eyebrow} title={pillar?.title ?? t.title} id={`amne-${t.id}`} side={t.side} link={pillar ? ['Läs pelarsidan', pillar.href] : undefined} />
        <ul className="mt-10 divide-y divide-line overflow-hidden rounded-[18px] border border-line bg-white">
          {t.posts.map((p) => (
            <li key={p.href}>
              <Link
                href={p.href}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 px-6 py-5 transition-colors hover:bg-bg-soft md:grid-cols-[minmax(0,1fr)_120px_64px] md:px-7"
              >
                <span className="text-[17px] font-medium leading-[1.35]">{p.title}</span>
                <span className="col-start-1 text-[13px] font-medium text-muted md:col-start-2 md:row-start-1">{p.type}</span>
                <span className="col-start-2 row-span-2 row-start-1 whitespace-nowrap text-right text-[13px] tabular-nums text-muted md:col-start-3 md:row-span-1">{p.minutes} min</span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

export default function Blogg() {
  return (
    <main>
      <section className="pb-4 pt-12 md:pt-16 lg:pt-24">
        <Container className="text-center">
          <h1 className="serif mx-auto mt-5 max-w-[18ch] h-display-xxl text-balance">Bokföring när AI gör jobbet.</h1>
          <p className="mx-auto mt-8 max-w-[56ch] text-[19px] leading-[1.55] text-muted">
            Guider och fördjupningar om bokföring med AI, om att byta system och om att bygga ovanpå huvudboken. Fylls på efter hand.
          </p>
        </Container>
      </section>
      {LIVE.map((t) => (
        <TopicSection key={t.id} t={t} />
      ))}
    </main>
  )
}

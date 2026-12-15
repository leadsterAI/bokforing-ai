import { BRAND, Container, Link } from '../ui'
import { CATEGORIES, GUIDES, guideHref, type Guide } from './lathundGuides'

// The guides themselves are in lathundGuides.ts; each opens on its own page.
function GuideRow({ g }: { g: Guide }) {
  return (
    <li className="border-b border-line">
      <Link href={guideHref(g)} className="group grid grid-cols-1 gap-x-6 gap-y-1.5 py-[18px] text-ink min-[561px]:grid-cols-[1fr_auto]">
        <span className="font-serif text-[21px] leading-[1.25] decoration-1 underline-offset-4 group-hover:underline">{g.title}</span>
        <span className="self-center whitespace-nowrap font-mono text-[11.5px] tracking-[0.08em] text-muted min-[561px]:col-start-2 min-[561px]:row-span-2 min-[561px]:row-start-1">{g.time}</span>
        <span className="max-w-[64ch] text-[15.5px] leading-[1.5] text-muted min-[561px]:col-start-1">{g.text}</span>
      </Link>
    </li>
  )
}

export default function Lathund() {
  return (
    <main>
      <section className="pb-24 pt-12 md:pt-16 lg:pt-20">
        <Container>
          <div className="mx-auto max-w-[624px]">
            <div>
              <h1 className="serif h-display-xl text-ink">Lathundar</h1>
              <p className="mt-[18px] max-w-[56ch] text-[18.5px] leading-[1.55] text-ink-2">
                Här finns korta guider för det vanligaste ni gör i {BRAND.name}. Menyerna och knapparna i guiderna har samma namn som i appen.
              </p>
            </div>

            <div className="mt-14 space-y-14">
              {CATEGORIES.map((c) => (
                <section key={c.id} aria-labelledby={`kat-${c.id}`}>
                  <div className="grid gap-1.5 border-b border-[rgb(26_20_16/0.18)] pb-3.5">
                    <h2 id={`kat-${c.id}`} className="h-display-md scroll-mt-24 text-ink">{c.title}</h2>
                    <p className="text-[15.5px] text-muted">{c.lead}</p>
                  </div>
                  <ul>
                    {GUIDES.filter((g) => g.category === c.id).map((g) => (
                      <GuideRow key={g.id} g={g} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>

          </div>
        </Container>
      </section>
    </main>
  )
}

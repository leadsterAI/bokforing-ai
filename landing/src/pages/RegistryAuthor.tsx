import { useRoute } from 'wouter'
import { Link, Pil } from '../ui'
import { AUTHORS, entriesBy, type AuthorId } from './registry/entries'
import { BackToRegistry, EntryGrid } from './registry/Card'
import '../styles/registry.css'

// A 17 px link alone in the facts line: 40 px to tap on a touch screen, nothing moves.
const TAP = 'relative pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-3'

// /community/registry/byggt-av/<id>: who built what, as theirs. The name, a line about them, where
// to find them and how many entries they have, a few paragraphs, then their entries as cards.

const BODY: Record<AuthorId, string[]> = {
  bokforing: [
    'Det här är teamets egna poster: MCP-servern som ger en agent hela bokföringen, flödena som servern lämnar till agenten för moms, lön, månadsbokslut och årsbokslut, och två recept för n8n eller ett eget schema.',
    'Allt bygger på samma öppna kod som appen. Varje skrivning en agent gör blir ett förslag som en människa godkänner, och inget av det kostar något extra att använda.',
  ],
  communityn: [
    'Posterna här är kunskapspaket: SKILL.md-filer som ger en agent en stadig grund i bokföringslagen, BFNAR, BAS-kontoplanen, K2 och K3, moms, lön, SIE4, SRU och bokslut.',
    'De är skrivna av communityn bakom den öppna koden som appen bygger på, och de är inte bundna till någon produkt. Använd dem som uppslagsverk för en utvecklare eller en agent som ska bygga, granska eller sköta svensk bokföring. De ersätter inte en revisor eller en redovisningskonsult, men en agent som läst dem gissar mindre.',
    'Licens: MIT. Varje text finns att läsa och kopiera under Instruktioner, och agenten i bokföring.ai läser dem redan.',
  ],
  alimpolat: [
    'Bankstatementsheet.com gör en sak: läser ett kontoutdrag i PDF och räknar efter mot utdragets egna siffror innan raderna går vidare.',
    'Kontrollen är själva poängen. Ett fel som ser rimligt ut är värre än ett som syns: en rad som tappas bort ger ett tal som liknar ett saldo, och det märks först i bokslutet. Därför följer beskedet om avstämningen alltid med svaret, och raderna hålls tillbaka när det inte går ihop.',
  ],
}

function NotFound() {
  return (
    <main className="site-container pb-32 pt-24">
      <h1 className="h-display-xl text-ink">Den här byggaren finns inte i registret.</h1>
      <p className="mt-6 text-[18px] text-muted">
        <Link href="/community/registry" className="text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent">
          Till registret
        </Link>
      </p>
    </main>
  )
}

export default function RegistryAuthor() {
  const [, params] = useRoute('/community/registry/byggt-av/:id')
  const a = params && params.id in AUTHORS ? AUTHORS[params.id as AuthorId] : undefined
  if (!a) return <NotFound />
  const items = entriesBy(a.id)
  const ext = a.link && /^https?:/.test(a.link.href)
  return (
    <main>
      <section className="pb-10 pt-16 lg:pb-14 lg:pt-24">
        <div className="site-container">
          <BackToRegistry />
          <p className="mt-6 text-[13px] font-medium tracking-[-0.005em] text-muted">{a.role}</p>
          <h1 className="h-display-xl mt-4 max-w-[26ch] text-balance text-ink">{a.name}</h1>
          <p className="mt-6 max-w-[60ch] text-[18px] leading-[1.55] text-muted">{a.lead}</p>
          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-muted">
            {a.place && <span>{a.place}</span>}
            {a.link &&
              (ext ? (
                <a href={a.link.href} target="_blank" rel="noopener noreferrer" className={`text-ink transition-colors hover:text-accent ${TAP}`}>
                  {a.link.label} ↗
                </a>
              ) : (
                <Link href={a.link.href} className={`text-ink transition-colors hover:text-accent ${TAP}`}>
                  {a.link.label} <Pil />
                </Link>
              ))}
            <span>
              {items.length} {items.length === 1 ? 'post' : 'poster'}
            </span>
          </div>
        </div>
      </section>
      <section className="border-t border-line pb-16 pt-12">
        <div className="site-container">
          <div className="reg-prose">
            {BODY[a.id].map((t) => (
              <p key={t.slice(0, 24)}>{t}</p>
            ))}
          </div>
        </div>
      </section>
      <section className="border-t border-line pb-24 pt-12">
        <div className="site-container">
          <h2 className="h-display-lg mt-4 max-w-[20ch] text-ink">Av {a.name}.</h2>
          <EntryGrid items={items} />
        </div>
      </section>
    </main>
  )
}

import { Container, StartButton, GhostButton, appLink } from '../ui'
import { BRAND, MCP_URL, CLAUDE_ADD } from '../brand'

// /starta-bolag: start an aktiebolag with the app's formation flow (src/app/starta-bolag,
// src/lib/formation), or through an assistant with the MCP server's formation tools.
// Laid out as theirs, measured at 985 px; the words are ours. Bolagsverket's fees are the
// app's own (BOLAGSVERKET_FEES: 2400 kr registration, 250 kr beneficial owner).

const STEPS: [string, string][] = [
  ['Svara på några frågor', 'Bolagets namn, verksamhet, ägare och styrelse.'],
  ['Få dokumenten', 'Stiftelseurkund, bolagsordning, protokoll, aktiebok och svarsblad.'],
  ['Skicka in på verksamt.se', 'Du skriver under med BankID. Svarsbladet säger vad som ska stå var.'],
  ['Klistra in organisationsnumret', 'Bolaget läggs upp med räkenskapsår, aktiebok och styrelse.'],
]

const ext = 'underline decoration-ink/30 underline-offset-4 hover:decoration-ink'

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="border-b border-line py-5">
      <span className="block text-[17px] leading-[1.4] text-ink">{title}</span>
      <span className="mt-1 block text-[15px] leading-[1.55] text-muted">{children}</span>
    </li>
  )
}

export default function StartaBolag() {
  return (
    <main>
      <section className="pb-[73px] pt-10 md:pb-[121px] md:pt-16 lg:pt-[116px]">
        <Container>
          {/* From 1280 px two columns, as theirs: the heading and buttons left, the steps right. */}
          <div className="xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-[46px]">
            <div>
              <h1 className="serif h-display-xxl text-ink">Starta aktiebolag.</h1>
              <p className="mt-6 max-w-[440px] text-[17px] leading-[1.55] text-ink">
                Allt som ska fyllas i och skrivas under. Sedan står bolaget klart i {BRAND.name}.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <StartButton big href={appLink('/starta-bolag')} kbd={false} />
                <GhostButton big label="Boka ett samtal" href="/boka?fran=starta-bolag" />
              </div>
              <p className="mt-6 text-[14.5px] leading-[1.5] text-muted">
                Vill du hellre göra det med din AI?{' '}
                <a href="#med-ai" className={`text-ink ${ext}`}>
                  Starta bolaget i Claude eller en annan assistent
                </a>
              </p>
            </div>
            <div>
              <ol className="mt-10 border-t border-line xl:mt-0">
                {STEPS.map(([title, text], i) => (
                  <li key={title} className="flex gap-5 border-b border-line py-5">
                    <span className="w-6 shrink-0 pt-0.5 text-[13px] font-medium text-muted">{i + 1}</span>
                    <span>
                      <span className="block text-[17px] leading-[1.4] text-ink">{title}</span>
                      <span className="mt-1 block text-[15px] leading-[1.55] text-muted">{text}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-6 max-w-[760px] text-[15px] leading-[1.55] text-muted">
                Frågorna, dokumenten och samtalet kostar ingenting. Bolagsverkets avgifter, 2650 kr, betalar du direkt till dem. Gäller bolag med en till
                tre ägare, svenskt BankID och aktiekapital i pengar.
              </p>
            </div>
          </div>
        </Container>
      </section>

      <section id="med-ai" className="scroll-mt-24 pb-28">
        <Container>
          <div className="border-t border-line pt-14 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-[46px]">
            <div>
              <h2 className="serif h-display-lg max-w-[384px] text-balance text-ink">Starta företaget med din AI.</h2>
              <p className="mt-6 max-w-[440px] text-[17px] leading-[1.55] text-ink">
                Din AI tar frågorna med dig i vanliga ord och varnar för det som brukar gå fel. Dokumenten tar {BRAND.name} fram.
              </p>
            </div>
            <ul className="mt-10 border-t border-line xl:mt-0">
              <Row title="Claude">
                <a href={CLAUDE_ADD} target="_blank" rel="noreferrer" className={`text-ink ${ext}`}>
                  Lägg till {BRAND.name}
                </a>{' '}
                och skriv ”Jag vill starta aktiebolag”.
              </Row>
              <Row title="ChatGPT">
                Slå på utvecklarläget, skapa en app med adressen nedan och logga in. Skriv sedan att du vill starta aktiebolag.
                <code className="mt-2 block break-all font-mono text-[12.5px] leading-[1.5] text-ink">{MCP_URL}</code>
              </Row>
              <Row title="Claude Code, Codex, Cursor">
                Lägg till MCP-servern och be agenten starta bolaget.
                <code className="mt-2 block break-all font-mono text-[12.5px] leading-[1.5] text-ink">claude mcp add --transport http bokforing "{MCP_URL}"</code>
              </Row>
              <Row title="En annan AI">
                Ge den adressen till MCP-servern, eller{' '}
                <a href={appLink('/starta-bolag')} className={`text-ink ${ext}`}>
                  ta fram dokumenten här
                </a>
                .
              </Row>
            </ul>
          </div>
        </Container>
      </section>
    </main>
  )
}

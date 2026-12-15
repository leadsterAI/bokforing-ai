import type { ReactNode } from 'react'
import { Link, BRAND, Container } from '../ui'
import { BOOKING_URL, LEAD_URL, COMPANY } from '../brand'

// The site's own privacy policy, and where the app's terms and data processing agreement stand.
// The app's binding documents are published before accounts open; until then these pages say
// what is true today and nothing more.

const linkCls = 'text-ink underline decoration-ink/30 underline-offset-4 hover:decoration-ink'
const mail = <a href={`mailto:${BRAND.emailHref}`} className={linkCls}>{BRAND.email}</a>

type Part = { h: string; body: ReactNode[] }

/** The service a build sends forms or bookings to (VITE_LEAD_URL, VITE_BOOKING_URL), by its address. */
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}
const leadHost = hostOf(LEAD_URL)
const bookingHost = hostOf(BOOKING_URL)

/** The company that runs the site, with its number and address, once COMPANY is filled in (brand-core.ts). */
const company = COMPANY ? `${COMPANY.name}, org.nr ${COMPANY.orgNr}, ${COMPANY.street}, ${COMPANY.postalCode} ${COMPANY.city}` : ''

function LegalPage({ title, lead, parts, updated }: { title: string; lead: ReactNode; parts: Part[]; updated: string }) {
  return (
    <main className="pb-24">
      <article>
        <Container className="pt-16 md:pt-20">
          <div className="mx-auto max-w-[624px]">
            <p className="text-[13px] font-medium tracking-[-0.005em] text-muted">Juridik</p>
            <h1 className="h-display-xl mt-3 text-balance text-ink hyphens-auto [overflow-wrap:break-word]">{title}</h1>
            <p className="mt-[18px] text-[18.5px] leading-[1.55] text-ink-2">{lead}</p>
            <p className="mt-5 text-[13px] text-muted">Senast ändrad {updated}</p>
            {parts.map((p, i) => (
              <section key={p.h} className="mt-12 border-t border-line pt-8">
                <h2 className="text-[21px] font-semibold leading-[1.3] tracking-[-0.01em] text-ink">
                  <span className="mr-2 text-muted tabular-nums">{i + 1}.</span>
                  {p.h}
                </h2>
                {p.body.map((b, j) => (
                  <p key={j} className="mt-4 text-[16.5px] leading-[1.65] text-ink-2">
                    {b}
                  </p>
                ))}
              </section>
            ))}
            <nav aria-label="Juridiska sidor" className="mt-16 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-6 text-[15px]">
              <Link href="/integritetspolicy" className={linkCls}>Integritetspolicy</Link>
              <Link href="/villkor" className={linkCls}>Villkor</Link>
              <Link href="/dpa" className={linkCls}>Personuppgiftsbiträdesavtal</Link>
              <Link href="/sakerhet" className={linkCls}>Säkerhet</Link>
            </nav>
          </div>
        </Container>
      </article>
    </main>
  )
}

export function Integritetspolicy() {
  return (
    <LegalPage
      title="Integritetspolicy"
      updated="13 december 2026"
      lead={<>Så hanterar vi personuppgifter när du besöker {BRAND.name}. Policyn för själva tjänsten, när du har ett konto, publiceras här innan kontona öppnar.</>}
      parts={[
        ...(company ? [{ h: 'Vem som ansvarar', body: [<>{company}, är personuppgiftsansvarig för webbplatsen. Du når oss på {mail}.</>] }] : []),
        {
          h: 'Inga kakor, ingen spårning',
          body: [
            'Webbplatsen sätter inga kakor och har inga analysverktyg eller annonsspårare. Vi vet inte vem du är när du läser den.',
            'Var du är på en sida sparas i webbläsarens sessionslagring, så att sidan öppnas på samma ställe om du laddar om den. Det skickas inte till oss och försvinner när du stänger fliken.',
          ],
        },
        {
          h: 'När du skriver till oss',
          body: [
            leadHost
              ? `Det du skriver i ett formulär skickas till oss via ${leadHost}, som tar emot det åt oss. Med det följer din e-postadress och vilken sida du skrev från.`
              : 'Formulären på sajten fyller i ett mejl i ditt eget mejlprogram. Inget sparas hos oss förrän du skickar mejlet.',
            'Det du skriver använder vi för att svara dig och för att följa upp det du frågade om.',
          ],
        },
        {
          h: 'När du bokar ett samtal',
          body: [
            'Svaren i bokningen sparas i webbläsarens sessionslagring medan fliken är öppen, så att du kan gå fram och tillbaka mellan stegen. De försvinner när du stänger fliken.',
            ...(bookingHost
              ? [`När du väljer en tid öppnas bokningen hos ${bookingHost} i en ny flik, med ditt namn, din e-postadress och dina svar ifyllda. Där gäller deras egen integritetspolicy.`]
              : leadHost
                ? [`När du bokar skickas ditt namn, din e-postadress, tiden du valde och dina svar till oss via ${leadHost}, så att vi kan skicka en inbjudan.`]
                : []),
          ],
        },
        {
          h: 'Demoföretaget',
          body: [
            'Under Logga in finns ett påhittat demoföretag. Det du gör där sparas bara i din webbläsares lokala lagring och skickas aldrig till oss. Rensa webbplatsens data i webbläsaren, så är det borta.',
            ...(leadHost
              ? [`Registrerar du ett eget företag under Kom igång skickas ditt namn, din e-postadress och företagets namn och form till oss via ${leadHost}, så att vi kan höra av oss när kontona öppnar.`]
              : []),
          ],
        },
        {
          h: 'Dina rättigheter',
          body: [<>Du har rätt att få veta vilka uppgifter vi har om dig, att få dem rättade och att få dem raderade. Skriv till {mail}.</>],
        },
      ]}
    />
  )
}

export function Villkor() {
  return (
    <LegalPage
      title="Villkor"
      updated="11 december 2026"
      lead={<>Villkoren för tjänsten publiceras här innan den öppnar för kunder. Tills dess gäller det här för webbplatsen.</>}
      parts={[
        {
          h: 'Information, inte rådgivning',
          body: ['Texterna, guiderna och kalkylatorn på sajten beskriver hur bokföring och systemet fungerar. De ersätter inte en redovisningskonsult eller revisor för ditt bolags egna frågor.'],
        },
        {
          h: 'Demoföretaget',
          body: ['Demoföretaget under Logga in är påhittat. Siffrorna och namnen där är exempel.'],
        },
        {
          h: 'Öppen källkod',
          body: ['Koden bakom systemet är öppen källkod under licensen AGPL-3.0. Du får köra den på egen server och ändra i den, så länge du följer licensen.'],
        },
        {
          h: 'Priser',
          body: [<>Priserna står på <Link href="/priser" className={linkCls}>prissidan</Link>, i kronor utan moms om inget annat sägs.</>],
        },
        {
          h: 'Frågor',
          body: [company ? <>Webbplatsen drivs av {company}. Skriv till {mail}.</> : <>Skriv till {mail}.</>],
        },
      ]}
    />
  )
}

export function Dpa() {
  return (
    <LegalPage
      title="Personuppgiftsbiträdesavtal"
      updated="11 december 2026"
      lead={<>När ni bokför hos oss behandlar vi personuppgifter för er räkning. Avtalet om det ingår för alla kunder och publiceras här innan tjänsten öppnar.</>}
      parts={[
        {
          h: 'Två roller',
          body: [
            'Ert bolag är personuppgiftsansvarigt för de uppgifter ni lägger in: kunder, leverantörer och anställda i verifikationer, fakturor och löner.',
            `${COMPANY ? `Vi, ${COMPANY.name}, är` : 'Vi är'} personuppgiftsbiträde. Vi behandlar uppgifterna bara för att leverera tjänsten och bara enligt era instruktioner.`,
          ],
        },
        {
          h: 'Vad avtalet reglerar',
          body: ['Vilka uppgifter vi behandlar och varför, vilka underbiträden vi anlitar och var datan lagras, hur den skyddas, hur ni tar ut den och vad som händer med den när avtalet upphör.'],
        },
        {
          h: 'Er data är er',
          body: ['Ni kan när som helst ta ut all bokföring som SIE4 och hela arkivet med underlag.'],
        },
        {
          h: 'Frågor om avtalet',
          body: [<>Skriv till {mail}, så svarar vi.</>],
        },
      ]}
    />
  )
}

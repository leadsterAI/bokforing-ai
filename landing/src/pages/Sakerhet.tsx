import type { ReactNode } from 'react'
import { Link, BRAND, appLink, Container, Eyebrow, GhostButton, FinalCta } from '../ui'

const linkCls = 'text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent'

// Every line below is checked against the app's code: the session timeouts,
// the read-only Gmail scope, the database triggers and the audit log.
// Each row's mark before its title, as theirs since 16 Dec (22 px line drawings, our own).
const ROW_ICONS: Record<string, ReactNode> = {
  GDPR: (
    <>
      <path d="M10 2.75 4.5 4.9v4.35c0 3.7 2.3 6.2 5.5 7.6 3.2-1.4 5.5-3.9 5.5-7.6V4.9z" />
      <circle cx="10" cy="8.5" r="1.5" />
      <path d="M7.6 12.9c.45-1.2 1.3-1.85 2.4-1.85s1.95.65 2.4 1.85" />
    </>
  ),
  Datalagring: (
    <>
      <path d="M4.5 5.5c0-1.25 2.45-2.25 5.5-2.25s5.5 1 5.5 2.25v9c0 1.25-2.45 2.25-5.5 2.25s-5.5-1-5.5-2.25z" />
      <path d="M4.5 5.5c0 1.25 2.45 2.25 5.5 2.25s5.5-1 5.5-2.25M4.5 10c0 1.25 2.45 2.25 5.5 2.25s5.5-1 5.5-2.25" />
    </>
  ),
  Kryptering: (
    <>
      <rect x="4.5" y="9" width="11" height="8" rx="2" />
      <path d="M7.25 9V6.75a2.75 2.75 0 0 1 5.5 0V9" />
    </>
  ),
  Åtkomst: (
    <>
      <circle cx="6.5" cy="10" r="3.25" />
      <path d="M9.75 10h7.5M14.5 10v2.5M17.25 10v2" />
    </>
  ),
  'Lagen inbyggd i databasen': <path d="M10 3.5v13M6.5 16.5h7M4.5 6.5h11M4.5 6.5 2.5 11h4zM15.5 6.5l-2 4.5h4z" />,
  Revisionslogg: (
    <>
      <rect x="4" y="3" width="12" height="14" rx="2" />
      <path d="M7 7h6M7 10h6M7 13h3.5" />
    </>
  ),
  'Öppen källkod': <path d="M7 6.5 3.5 10 7 13.5M13 6.5l3.5 3.5-3.5 3.5M11.25 4.75l-2.5 10.5" />,
}

const ROWS: { title: string; body: ReactNode[] }[] = [
  {
    title: 'GDPR',
    body: [
      'När vi hanterar bokföringen åt er är vi personuppgiftsbiträde, och vi följer GDPR.',
      <>
        Ett <a href={appLink('/dpa')} className={linkCls}>personuppgiftsbiträdesavtal</a> ingår för alla kunder. Ni kan när som helst ta ut all er data, som SIE4 och som ett
        komplett arkiv.
      </>,
    ],
  },
  {
    title: 'Datalagring',
    body: [
      <>
        Vilka underbiträden vi anlitar, och var datan lagras, står i <a href={appLink('/dpa')} className={linkCls}>personuppgiftsbiträdesavtalet</a>.
      </>,
      'Underlag sparas i sju år, som bokföringslagen kräver, med en kontrollsumma för varje fil. De går inte att radera innan tiden har gått ut.',
      'Vill ni ha allt i egen drift går hela systemet att köra på er egen server, också på svensk infrastruktur.',
    ],
  },
  {
    title: 'Kryptering',
    body: [
      'All trafik till tjänsten går krypterad över HTTPS.',
      'Nycklarna till era kopplingar, till exempel en webbshop, sparas krypterade med AES-256, med en egen nyckel som inte används till något annat.',
      'Lösenord sparas bara som hash, aldrig i klartext.',
    ],
  },
  {
    title: 'Åtkomst',
    body: [
      'Inloggning görs med e-post och lösenord, och ni kan slå på tvåstegsverifiering med en autentiseringsapp. Inloggning med BankID finns inte här än.',
      'Varje användare kan välja automatisk utloggning. Den loggar ut efter 30 minuter utan aktivitet, och alltid efter högst 12 timmar.',
      'Kopplingen till er Gmail har bara läsrätt, så den kan aldrig skicka, ändra eller ta bort mejl.',
    ],
  },
  {
    title: 'Lagen inbyggd i databasen',
    body: [
      'Bokföringslagen låter en bokföringspost rättas, om det syns när och av vem (5 kap. 5 §). Hos oss vaktar databasen själv det, inte appen. Ett bokfört verifikat går bara att rätta på två sätt: med en rättelsepost, eller direkt i verifikatet med en logg över vem, när och vad som stod där innan.',
      'Ett verifikat som inte balanserar kan inte bokföras, och en låst period kan inte ändras. Det gäller lika för en användare som för en AI-agent.',
    ],
  },
  {
    title: 'Revisionslogg',
    body: [
      'Loggen visar vem som ändrade vad, och när. En AI-agents ändringar hamnar i samma logg som en människas.',
      'Ingen kan ändra eller radera loggen i efterhand. Revisorn kan gå från en rapport tillbaka till verifikatet och vidare till transaktionen.',
    ],
  },
  {
    title: 'Öppen källkod',
    body: [
      'Koden är öppen under licensen AGPL-3.0. Den som vill kan läsa exakt hur momsen räknas, hur ett verifikat kontrolleras och hur en SIE4-fil byggs.',
    ],
  },
]

// The page's top, as theirs since 16 Dec: a padlock whose shackle drops shut, the title on
// two lines and four facts in a row (a list under 640 px). Every fact is one we can stand
// behind today: theirs name a storage city and BankID sign-in, which this installation has not.
const FACTS: { label: string; icon: ReactNode }[] = [
  { label: 'Öppen källkod', icon: <path d="M7 6.5 3.5 10 7 13.5M13 6.5l3.5 3.5-3.5 3.5M11.25 4.75l-2.5 10.5" /> },
  {
    label: 'Krypterad trafik',
    icon: (
      <>
        <rect x="4.5" y="9" width="11" height="8" rx="2" />
        <path d="M7.25 9V6.75a2.75 2.75 0 0 1 5.5 0V9" />
      </>
    ),
  },
  {
    label: 'Tvåstegsverifiering',
    icon: (
      <>
        <rect x="6" y="2.75" width="8" height="14.5" rx="2" />
        <path d="m8.25 10 1.25 1.25 2.25-2.5" />
      </>
    ),
  },
  {
    label: 'Alla ändringar loggas',
    icon: (
      <>
        <rect x="4" y="3" width="12" height="14" rx="2" />
        <path d="M7 7h6M7 10h6M7 13h3.5" />
      </>
    ),
  },
]

export default function Sakerhet() {
  return (
    <main>
      <section className="pb-6 pt-[72px] lg:pt-[104px]">
        <Container>
          <div className="mx-auto max-w-[860px] text-center">
            <svg viewBox="0 0 64 72" aria-hidden="true" className="mx-auto mb-9 block h-[99px] w-[88px] overflow-visible text-ink">
              <path className="lock-shackle" d="M17 38V22a15 15 0 0 1 30 0v12" fill="none" stroke="currentColor" strokeWidth="6.5" strokeLinecap="round" />
              <rect x="7" y="32" width="50" height="37" rx="10" fill="currentColor" />
              <circle cx="32" cy="47.5" r="5" fill="var(--color-paper)" />
              <rect x="29.75" y="49" width="4.5" height="10" rx="2.25" fill="var(--color-paper)" />
            </svg>
            <h1 className="serif h-display-xxl text-ink">
              Byggt för tillit.
              <br />
              Gjort för kontroll.
            </h1>
            <ul className="mx-auto mt-9 grid w-max justify-items-start gap-x-9 gap-y-3.5 text-[16px] text-ink-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-center">
              {FACTS.map((f) => (
                <li key={f.label} className="inline-flex items-center gap-[9px]">
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="h-5 w-5 flex-none text-ink" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    {f.icon}
                  </svg>
                  {f.label}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      <section className="pb-[72px] pt-[72px] lg:pb-24 lg:pt-20">
        <Container>
          {/* SectionHead's layout (its side line carries links): side by side from 900 px,
              as theirs, stacked below (768 px set them side by side). */}
          <div className="min-[900px]:grid min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] min-[900px]:items-end min-[900px]:gap-16">
            <div>
              <Eyebrow>Så skyddas bokföringen</Eyebrow>
              <h2 className="serif mt-3.5 max-w-[20ch] h-headline">Från inloggningen till verifikatet.</h2>
            </div>
            <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.5] text-muted min-[900px]:mt-0">
              Mer finns i vår <a href={appLink('/privacy')} className={linkCls}>integritetspolicy</a>, vårt{' '}
              <a href={appLink('/dpa')} className={linkCls}>personuppgiftsbiträdesavtal</a> och våra <a href={appLink('/terms')} className={linkCls}>villkor</a>.
            </p>
          </div>

          <ul className="mt-10 divide-y divide-line overflow-hidden rounded-[18px] border border-line bg-white">
            {ROWS.map((r) => (
              <li key={r.title} className="grid grid-cols-1 gap-x-10 gap-y-3 px-6 py-7 md:grid-cols-12 md:px-8 md:py-8">
                <h2 className="serif flex items-start gap-3 text-[19px] leading-[1.05] tracking-[-0.018em] text-ink md:col-span-4">
                  <svg viewBox="0 0 20 20" aria-hidden="true" className="-mt-px h-[22px] w-[22px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    {ROW_ICONS[r.title]}
                  </svg>
                  {r.title}
                </h2>
                <div className="max-w-[62ch] space-y-3 text-[15px] leading-[1.6] text-muted md:col-span-8">
                  {r.body.map((b, k) => (
                    <p key={k}>{b}</p>
                  ))}
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-[60ch] text-[15px] text-muted">Undrar du något om säkerheten? Skriv till oss, så svarar vi.</p>
            <GhostButton label="Fråga oss om säkerhet" href="/faq" big chevron />
          </div>
        </Container>
      </section>

      <FinalCta />
    </main>
  )
}

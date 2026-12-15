import type { ReactNode } from 'react'
import { Link, BRAND, appLink, Container, Eyebrow, GhostButton, FinalCta } from '../ui'

const linkCls = 'text-ink underline underline-offset-4 transition-colors duration-150 hover:text-accent'

// Every line below is checked against the app's code: the session timeouts,
// the read-only Gmail scope, the database triggers and the audit log.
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
      'Nycklarna till kopplingar som Skatteverket sparas krypterade med AES-256, med en egen nyckel som inte används till något annat.',
      'Inloggning med BankID går direkt mot BankID.',
    ],
  },
  {
    title: 'Åtkomst',
    body: [
      'Inloggning görs med BankID, som redan är tvåfaktor, eller med e-post och lösenord. Med e-post kan ni slå på tvåstegsverifiering med en autentiseringsapp.',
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

export default function Sakerhet() {
  return (
    <main>
      <section className="pb-4 pt-12 md:pt-16 lg:pt-24">
        <Container className="text-center">
          <h1 className="serif mx-auto mt-5 max-w-[20ch] h-display-xxl text-balance">Säkerhet och regelefterlevnad.</h1>
          <p className="mx-auto mt-7 max-w-[60ch] text-[18px] leading-[1.55] text-muted">Öppen källkod, en logg över allt och bokföringslagen inbyggd i databasen.</p>
        </Container>
      </section>

      <section className="pb-[72px] pt-[72px] lg:pb-24 lg:pt-20">
        <Container>
          <div className="grid gap-6 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <Eyebrow>Så skyddas bokföringen</Eyebrow>
              <h2 className="serif mt-4 h-headline">Från inloggningen till verifikatet.</h2>
            </div>
            <p className="max-w-[46ch] text-[18px] leading-[1.5] text-muted md:col-span-5">
              Mer finns i vår <a href={appLink('/privacy')} className={linkCls}>integritetspolicy</a>, vårt{' '}
              <a href={appLink('/dpa')} className={linkCls}>personuppgiftsbiträdesavtal</a> och våra <a href={appLink('/terms')} className={linkCls}>villkor</a>.
            </p>
          </div>

          <ul className="mt-10 divide-y divide-line overflow-hidden rounded-[18px] border border-line bg-white">
            {ROWS.map((r) => (
              <li key={r.title} className="grid grid-cols-1 gap-x-10 gap-y-3 px-6 py-7 md:grid-cols-12 md:px-8 md:py-8">
                <h2 className="serif text-[19px] leading-[1.05] tracking-[-0.018em] text-ink md:col-span-4">{r.title}</h2>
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

// "Innan du byter" on /byt/fortnox, /byt/bokio and /byt/visma-eekonomi. Plain data, so
// vite.config.ts can put the same questions in the page's FAQPage structured data.

export type SwitchQuestion = [question: string, answer: string]

/** The systems whose direct move runs here (Bokio, on the customer's own key). The rest move by SIE4 file. */
const DIRECT = new Set(['Bokio'])

export function switchQuestions(name: string): SwitchQuestion[] {
  return [
    ['Vad kostar flytten?', `Ingenting. Importen från ${name} är gratis, oavsett om du sedan blir betalande kund eller inte.`],
    [`Säger jag upp ${name} före bytet?`, `Nej. Ha kvar ${name} tills du ser att allt kom med, och säg upp det sen. Importen görs en gång, så det du bokför efter flytten bokför du här.`],
    [
      'Vad kommer med?',
      DIRECT.has(name)
        ? 'Kunder, leverantörer och fakturor följer med genom kopplingen. Huvudboken med alla verifikat kommer via SIE-fil, för så många år du vill.'
        : `Huvudboken med alla verifikat kommer via SIE-fil, för så många år du vill, och kunder och leverantörer som filer. Flytten direkt från ${name} finns inte här än.`,
    ],
    ['Om jag vill tillbaka?', 'Då exporterar du en SIE4-fil och tar med dig allt. Exporten är alltid öppen. Huvudboken är din.'],
  ]
}

/** The switch pages and the system each one is about. */
export const SWITCH_PAGES: Record<string, string> = {
  '/byt/fortnox': 'Fortnox',
  '/byt/bokio': 'Bokio',
  '/byt/visma-eekonomi': 'Spiris',
}

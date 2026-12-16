// The guides on /lathund: category, title, time and the short text shown in
// the list. Each guide has its own page at /lathund/<id>; the rest of its text
// is in lathundBodies.ts, so the main bundle (which reads the titles for the
// tab and search snippets) stays light. Menu and button names are the app's
// own (src/messages/sv.json and src/app in the app). vite.config.ts reads this
// file through seo.ts, so it imports nothing that needs the browser build.

export type CategoryId = 'kom-igang' | 'lopande' | 'bokslut'
export type Category = { id: CategoryId; title: string; lead: string }
export type Guide = { id: string; category: CategoryId; title: string; time: string; text: string }

export const CATEGORIES: Category[] = [
  { id: 'kom-igang', title: 'Kom igång', lead: 'Flytten hit och kopplingarna ni behöver.' },
  { id: 'lopande', title: 'Varje månad', lead: 'Underlag, fakturor, moms och lön, månad efter månad.' },
  { id: 'bokslut', title: 'Bokslut', lead: 'När räkenskapsåret är över.' },
]

export const GUIDES: Guide[] = [
  {
    id: 'flytta-fran-fortnox',
    category: 'kom-igang',
    title: 'Flytta från Fortnox',
    time: '15 minuter per år',
    text: 'Flytten direkt från Fortnox finns inte här än. Till dess tar ni ut en SIE4-fil för varje år ur Fortnox och läser in den här. Fortnox lämnas orört, så båda systemen kan gå parallellt en tid.',
  },
  {
    id: 'flytta-fran-bokio',
    category: 'kom-igang',
    title: 'Flytta från Bokio',
    time: '20 minuter',
    text: 'Varje år flyttas med en egen SIE-fil. Kopplingen till Bokio tar sedan med kunder, leverantörer, fakturor och underlag.',
  },
  {
    id: 'flytta-fran-visma-eller-sie',
    category: 'kom-igang',
    title: 'Flytta från Spiris, Visma eller ett annat system',
    time: '15 minuter per år',
    text: 'Ni laddar upp en SIE-fil för varje år, och kunder och leverantörer som filer. Flytten direkt från Spiris finns inte här än.',
  },
  {
    id: 'underlag-fran-gamla-systemet',
    category: 'kom-igang',
    title: 'Få med underlagen från det gamla systemet',
    time: '5 minuter',
    text: 'Ladda upp underlagen ur det gamla systemet som filer, så hamnar varje kvitto och faktura på sitt verifikat. Från Bokio hämtar kopplingen dem åt er.',
  },
  {
    id: 'koppla-banken',
    category: 'kom-igang',
    title: 'Läs in kontoutdrag från banken',
    time: '5 minuter',
    text: 'Bankkopplingen finns inte här än. Till dess tar ni ut kontoutdraget som fil ur internetbanken och läser in det, så hamnar raderna under Pengar › Bankrader.',
  },
  {
    id: 'koppla-skatteverket',
    category: 'kom-igang',
    title: 'Läs in skattekontot',
    time: '5 minuter',
    text: 'Kopplingen till Skatteverket finns inte här än. Till dess laddar ni ner skattekontots händelser hos Skatteverket och läser in dem här.',
  },
  {
    id: 'koppla-din-ai',
    category: 'kom-igang',
    title: 'Koppla Claude eller ChatGPT',
    time: '3 minuter',
    text: 'Låt er egen AI läsa bokföringen och lägga förslag som ni sedan godkänner. Gratis, i alla planer.',
  },
  {
    id: 'bjud-in-redovisningskonsult',
    category: 'kom-igang',
    title: 'Bjud in er redovisningskonsult eller revisor',
    time: '2 minuter',
    text: 'Konsulten, revisorn eller en kollega får ett eget konto, med bara den behörighet som behövs.',
  },
  {
    id: 'gor-om-migreringen',
    category: 'kom-igang',
    title: 'Gör om flytten',
    time: '5 minuter',
    text: 'Gick något snett i flytten? Lägg det gamla i ett låst arkiv och börja om från en tom kopia av bolaget. Inget försvinner.',
  },
  {
    id: 'kvitton-och-underlag',
    category: 'lopande',
    title: 'Få in kvitton och fakturor',
    time: '2 minuter',
    text: 'Ladda upp filer, mejla in dem eller skicka en bild på WhatsApp. Underlagen samlas under Dokument › Inkommande och paras ihop med bankraderna.',
  },
  {
    id: 'godkann-forslag',
    category: 'lopande',
    title: 'Godkänn förslag',
    time: 'Några minuter',
    text: 'AI:n bokför ingenting på egen hand. Förslagen samlas under Att göra › Att godkänna, med underlaget direkt bredvid.',
  },
  {
    id: 'skicka-faktura',
    category: 'lopande',
    title: 'Skicka en faktura',
    time: '3 minuter',
    text: 'Välj kund, lägg till rader och skicka, med e-post eller som e-faktura. En tidrapport eller annan bilaga kan följa med när ni skickar.',
  },
  {
    id: 'momsdeklaration',
    category: 'lopande',
    title: 'Lämna momsdeklarationen',
    time: '10 minuter',
    text: 'Systemet fyller i rutorna utifrån bokföringen. Ni går igenom dem och lämnar in deklarationen som fil på Skatteverkets webbplats.',
  },
  {
    id: 'kor-lonen',
    category: 'lopande',
    title: 'Kör lönen och lämna AGI',
    time: '10 minuter',
    text: 'De anställda läggs in en gång. Sedan startar ni lönen varje månad, godkänner, betalar och bokför den, och lämnar AGI-filen hos Skatteverket.',
  },
  {
    id: 'arsredovisning-till-bolagsverket',
    category: 'bokslut',
    title: 'Lämna in årsredovisningen till Bolagsverket',
    time: '15 minuter',
    text: 'Kopplingen till Bolagsverket finns inte här än. Till dess tar ni fram årsredovisningen här, skriver under den på papper och skickar den till Bolagsverket.',
  },
]

export const guideHref = (g: Guide) => `/lathund/${g.id}`
export const guideById = (id: string) => GUIDES.find((g) => g.id === id)
export const categoryById = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!

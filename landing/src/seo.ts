// Tab titles and search descriptions for every public page. App.tsx sets them
// as you move around, and the build writes them into each page's own HTML so
// search engines and link previews see them without running the app.

import { POSTS, postHref } from './pages/blogPosts'
import { GUIDES } from './pages/lathundGuides'
import { KNOWLEDGE_ITEMS } from './pages/instruktioner/catalog'
import { RESOURCES, API_GUIDES } from './pages/apiResources'
import { ENTRIES, AUTHORS, entryHref, authorHref } from './pages/registry/entries'

export { SITE_ORIGIN } from './brand-core'
const NAME = 'bokföring.ai'

export type PageMeta = { title: string; description: string }

export const PAGES: Record<string, PageMeta> = {
  '/': {
    title: `AI-bokföring med öppen källkod · ${NAME}`,
    description: `${NAME} är ett ekonomisystem för bolag som jobbar med AI. Claude, ChatGPT eller er egen agent bokför, ni godkänner. API och MCP ingår, koden är öppen.`,
  },
  '/priser': {
    title: `Priser och funktioner · ${NAME}`,
    description: 'Vad systemet gör och vad det kostar, i samma tabell. Open är gratis, Auto kopplar på bank, betalningar och AI-kontering för 199 kr i månaden vid årsbetalning.',
  },
  '/priskalkylator': {
    title: `Vilket ekonomisystem är billigast för er? · ${NAME}`,
    description: 'Svara på sex frågor, så räknar vi ut vad Fortnox, Spiris, Bokio, SpeedLedger, Lundify och vi kostar för er. Listpriser från deras egna prislistor.',
  },
  '/faq': {
    title: `Frågor och svar · ${NAME}`,
    description: 'Bank, leverantörsfakturor, kundfakturor, skattekonto, bokslut, AI, API och white label. Korta svar, och en ruta där du kan ställa din egen fråga.',
  },
  '/lathund': {
    title: `Lathundar · ${NAME}`,
    description: `Korta guider för det vanligaste i ${NAME}: flytta från Fortnox eller Bokio, koppla banken och Skatteverket, fakturera, moms, lön och årsredovisning.`,
  },
  '/sakerhet': {
    title: `Säkerhet och regelefterlevnad · ${NAME}`,
    description: 'GDPR, kryptering, inloggning med BankID och bokföringslagen inbyggd i databasen. Så skyddas bokföringen, från inloggningen till verifikatet.',
  },
  '/byraer': {
    title: `Bokföringsprogram för byråer, med white label · ${NAME}`,
    description: 'Ett ekonomisystem för hela byrån under ert eget namn. 199 kr per löpande klient och månad, årskunder utan kostnad, och flytten ingår.',
  },
  '/byraer/flytt': {
    title: `Vi flyttar hela byrån · ${NAME} för byråer`,
    description: 'Varje klient flyttar med hela sin historik: verifikat, underlag, kunder, leverantörer och fakturor. Flytten ingår i priset.',
  },
  '/hitta-byra': {
    title: `Hitta en redovisningsbyrå som använder ${NAME}`,
    description: `Byråer och konsulter med klienter i ${NAME}. Berätta vad ni behöver, så hjälper vi er att hitta rätt.`,
  },
  '/byt/fortnox': {
    title: `Byt från Fortnox till ${NAME}`,
    description: 'Ett system byggt för AI-agenter, med bokföringslagen i databasen, öppen källkod och API och MCP inkluderat. Från 199 kr i månaden. Flytten är gratis.',
  },
  '/byt/bokio': {
    title: `Byt från Bokio till ${NAME}`,
    description: 'AI som föreslår konteringen, lön och årsredovisning i samma system, öppet API och månadsbetalning om du vill. Från 199 kr i månaden. Flytten är gratis.',
  },
  '/byt/visma-eekonomi': {
    title: `Byt från Spiris (Visma eEkonomi) till ${NAME}`,
    description: 'Visma eEkonomi heter i dag Spiris. Byt till en huvudbok byggd för AI-agenter, med öppen källkod, från 199 kr i månaden. Flytten är gratis.',
  },
  '/kopplingar': {
    title: `Kopplingar och partner · ${NAME}`,
    description: 'Banker, Stripe, Shopify, WooCommerce, Zettle, Peppol, Kivra, Skatteverket och Bolagsverket, och era AI-agenter via API och MCP.',
  },
  '/inhouse': {
    title: `Inhouse: vi automatiserar det som upprepas · ${NAME}`,
    description: 'För bolag med eget ekonomiteam. Vi tar reda på var timmarna går och bygger automationer i er ekonomi. Kvar blir granskning, bedömning och analys.',
  },
  '/startups': {
    title: `Bokföring för startups och techbolag · ${NAME}`,
    description: 'Stripe, banken, Skatteverket och Bolagsverket i samma huvudbok. Öppen källkod, API och MCP ingår, och SIE4 ut när ni vill.',
  },
  '/konsulter': {
    title: `Bokföring för konsulter och konsultbolag · ${NAME}`,
    description: 'Fakturan ut, betalningen matchad och momsen färdigräknad. Räkna ut vad bokföringen kostar i din taxa, och låt systemet sköta den.',
  },
  '/starta-bolag': {
    title: `Starta aktiebolag · ${NAME}`,
    description: 'Vi tar fram bolagsordning, stiftelseurkund, styrelseprotokoll, aktiebok och svarsblad för verksamt.se. När bolaget är registrerat lägger vi upp det åt dig.',
  },
  '/integritetspolicy': {
    title: `Integritetspolicy · ${NAME}`,
    description: 'Webbplatsen sätter inga kakor och spårar inte besökare. Så hanterar vi det du skriver till oss, och dina rättigheter.',
  },
  '/villkor': {
    title: `Villkor · ${NAME}`,
    description: 'Villkoren för webbplatsen och demoföretaget. Tjänstens villkor publiceras här innan den öppnar för kunder.',
  },
  '/dpa': {
    title: `Personuppgiftsbiträdesavtal · ${NAME}`,
    description: 'När ni bokför hos oss är vi personuppgiftsbiträde. Vad avtalet reglerar, och att er data alltid går att ta ut.',
  },
  '/om': {
    title: `Om oss · ${NAME}`,
    description: `${NAME} bygger ekonomisystemet för bolag som jobbar med AI. Öppen källkod, öppet API och en godkännandekö där en människa säger ja.`,
  },
  '/boka': {
    title: `Boka ett samtal · ${NAME}`,
    description: 'Svara på några korta frågor och välj en tid, så går vi igenom systemet tillsammans, gärna med er egen bokföring.',
  },
  '/utvecklare': {
    title: `${NAME} för utvecklare · REST-API och MCP-server`,
    description: 'En svensk huvudbok med öppen källkod, REST-API, webhooks och MCP-server. Bygg ert eget affärssystem, bädda in bokföring i er tjänst eller koppla era agenter.',
  },
  '/docs/api': {
    title: `API-dokumentation · ${NAME}`,
    description: 'Svensk dubbel bokföring som ett öppet REST-API för agenter och integrationer: autentisering, guider, webhooks, idempotens, dry-run och varje endpoint.',
  },
  '/docs/api/connect-claude': {
    title: `Koppla Claude · ${NAME} API`,
    description: `Koppla ${NAME} till Claude i claude.ai, Claude Desktop, Claude Code eller Cursor via MCP. Varje skrivning väntar på ditt godkännande.`,
  },
  '/docs/api/errors': {
    title: `Felkoder · ${NAME} API`,
    description: 'Varje felkod i API:t med HTTP-status, vad den betyder och om samma anrop kan försökas igen.',
  },
  '/docs/api/versionering': {
    title: `Versioner, idempotens och dry-run · API · ${NAME}`,
    description: 'Hur API:ts versioner hålls stilla, hur en skrivning tål att skickas igen med Idempotency-Key och hur ni provar en skrivning med dry-run innan något sparas.',
  },
  '/docs/api/changelog': {
    title: `Ändringslogg · ${NAME} API`,
    description: 'Det som har ändrats i REST-API:t och MCP-servern, nyast först: nya endpoints och fält, ändrat beteende och rättningar, månad för månad.',
  },
  '/docs/api/webhooks': {
    title: `Webhooks · ${NAME} API`,
    description: 'Händelser med HMAC-signerad leverans: handskakning, signaturer, nya försök, ordning och hur en mottagare läser ikapp.',
  },
  '/ai-assistenter': {
    title: `Bokför med Claude, ChatGPT eller Gemini · ${NAME}`,
    description: `Koppla Claude, ChatGPT, Gemini, Copilot, Cursor eller din egen agent till ${NAME}. Assistenten bokför i din huvudbok och du godkänner.`,
  },
  '/community': {
    title: `Community · ${NAME}`,
    description: 'Ett öppet rum för alla som bokför i Sverige. Ställ frågor, dela det du har byggt och berätta vad du saknar.',
  },
  '/community/registry': {
    title: `Registry: byggt på ${NAME}`,
    description: `MCP-servrar, skills och flöden som fungerar med ${NAME}. Allt finns i den öppna koden eller hos den som byggt det.`,
  },
  '/blogg': {
    title: `Blogg · ${NAME}`,
    description: 'Guider och fördjupningar om bokföring med AI, om att byta system och om att bygga ovanpå huvudboken.',
  },
  '/blog': {
    title: `Dev blog · ${NAME}`,
    description: 'För utvecklare som bygger på en öppen svensk huvudbok: REST-API, MCP-server, SIE4, webhooks och att köra systemet själv.',
  },
  '/bench': {
    title: `Bench: språkmodeller på riktig bokföring · ${NAME}`,
    description: 'Hur bra är språkmodeller på riktigt bokföringsarbete? Uppgifter mot en riktig huvudbok, bedömda mot lagen.',
  },
}

for (const p of POSTS) PAGES[postHref(p)] = { title: `${p.title} · ${NAME}`, description: p.description }
PAGES['/instruktioner'] = {
  title: `Instruktioner för din AI · ${NAME}`,
  description: `Arbetsflöden, kunskap och analyser som din AI kan använda. Öppna dem i ${NAME}, eller kopiera kunskapen till en annan AI.`,
}
for (const k of KNOWLEDGE_ITEMS) PAGES[`/instruktioner/${k.slug}`] = { title: `${k.title} · Instruktioner · ${NAME}`, description: k.description }
for (const g of GUIDES) PAGES[`/lathund/${g.id}`] = { title: `${g.title} · Lathund · ${NAME}`, description: g.text }
PAGES['/docs/api/reference'] = {
  title: `API-referens · ${NAME}`,
  description: 'Alla endpoints i REST-API:t, sorterade per resurs: bolag, fakturor, leverantörer, bank, verifikat, lön, rapporter och webhooks.',
}
for (const r of RESOURCES) PAGES[`/docs/api/reference/${r.slug}`] = { title: `${r.label} · API-referens · ${NAME}`, description: r.desc }
for (const g of API_GUIDES) PAGES[`/docs/api/guider/${g.slug}`] = { title: `${g.title} · API-guide · ${NAME}`, description: g.summary }
for (const e of ENTRIES) PAGES[entryHref(e)] = { title: `${e.title} · Registry · ${NAME}`, description: e.desc }
for (const a of Object.values(AUTHORS))
  PAGES[authorHref(a.id)] = { title: `${a.name}: byggt på ${NAME} · Registry`, description: a.lead }

export const NOT_FOUND: PageMeta = {
  title: `Sidan finns inte · ${NAME}`,
  description: `Sidan du letar efter finns inte på ${NAME}.`,
}

export function metaFor(path: string): PageMeta {
  const p = path.length > 1 ? path.replace(/\/+$/, '') : path
  return PAGES[p] ?? NOT_FOUND
}

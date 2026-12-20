// The text of the article personlig-agent-som-bokforare; its title, lead and date are in ../blogPosts.ts.
// Checked 12 Dec 2026: dots reached ChatGPT's paid plans in Europe on 2 Dec 2026 (OpenAI) and Muse
// opened in the EU on 7 Dec 2026 (Meta). In the app: the consent page (src/app/api/mcp-oauth/authorize,
// "Tillåt åtkomst", Godkänn unticked), Att göra › Inkorg › Godkänn, the company memory
// (gnubok_remember_fact), Koppla en agent, and any client= marker is taken as a label.
import type { Block } from '../blogPosts'

const MCP = 'https://app.bokföring.ai/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing'

const body: Block[] = [
  { bold: 'Kort sagt:', tldr: 'koppla din personliga AI-agent till bokföringen och ge den en enda prompt. Den förbereder bokningarna, och du godkänner dem. Här nedan: så kopplar du in dots och Muse, prompterna vi använder och reglerna vi håller oss till.' },
  { p: 'Personliga AI-agenter har kommit till EU den här månaden. OpenAI öppnade dots i Europa den 2 december, och Meta släppte Muse i EU den 7 december. Båda arbetar med uppgifter åt dig, även när du inte sitter och tittar.' },
  { p: 'Den här veckan gav vi dem ett tråkigt jobb: bokföringen. Det går i båda. Så här ställer du in dem, och det här skulle vi behålla.' },
  { p: 'Vilket ekonomisystem som helst med en MCP-server går att koppla in. Vi använder bokföring.ai, som vi bygger själva, så på den punkten är vi jäviga.' },
  { h: 'Det här behöver du' },
  {
    ol: [
      'En personlig agent. dots kräver en betald ChatGPT-plan. Muse finns för vuxna i EU, i appen, på muse.ai och i WhatsApp.',
      'Adressen till ekonomisystemets MCP-server. Adresserna för bokföring.ai står här nedan.',
      'För bokföring.ai: ett svenskt bolag med bankens kontoutdrag inlästa, eftersom bankkopplingen inte finns här än. Priserna finns under Priser.',
    ],
  },
  { h: 'dots (OpenAI)' },
  {
    ol: [
      'Öppna dots i ChatGPT och ge din dot ett namn, till exempel Bokföraren.',
      'Slå på utvecklarläget: Inställningar, sedan Säkerhet och inloggning.',
      'Under Plugins väljer du +, kallar appen bokföring.ai och klistrar in den här adressen:',
    ],
  },
  { address: `${MCP}&client=chatgpt` },
  {
    start: 4,
    ol: [
      'Starta en ny chatt, välj + och sedan Utvecklarläge och bokföring.ai. Logga in när ChatGPT ber om det.',
      'bokföring.ai frågar vad ChatGPT får göra. Allt är ifyllt utom Godkänn. Låt det vara så och klicka på Tillåt åtkomst.',
    ],
  },
  { h: 'Muse (Meta)' },
  {
    ol: ['Öppna Muse: i appen, på muse.ai eller i WhatsApp.', 'Be Muse lägga till bokföring.ai som en egen koppling, med den här adressen:'],
  },
  { address: `${MCP}&client=muse&auth=required` },
  {
    start: 3,
    ol: ['Logga in när Muse ber om det.', 'bokföring.ai frågar vad Muse får göra. Låt allt utom Godkänn vara ifyllt och klicka på Tillåt åtkomst.'],
  },
  { note: 'Ber Muse om en nyckel i stället för att öppna inloggningen? Skapa då en API-nyckel i bokföring.ai, utan rätten att godkänna, och lämna den i rutan där Muse tar emot inloggningsuppgifter. Skriv den aldrig i chatten.' },
  { h: 'Prompten' },
  { p: 'Den är densamma för båda. Kör den för hand första gången och läs vad som kommer tillbaka.' },
  { prompt: 'Gå igenom min bokföring, ta reda på vad som skulle hjälpa mig mest just nu och gör det. Är du osäker på något, fråga mig i stället för att gissa.' },
  { p: 'Den börjar med det som gör mest nytta, och oftast är det banken. Den hittar transaktionerna som inte är bokförda och föreslår ett konto för var och en, kopplar de kvitton den hittar och berättar vilka kunder som inte har betalat.' },
  { p: 'Inget av det är bokfört ännu. Gå till Att göra › Inkorg › Godkänn i bokföring.ai, öppna ett förslag, läs bokningen och skälet till den, och godkänn.' },
  { h: 'Varje måndag' },
  { p: 'När den första körningen ser rätt ut lägger du den på schema.' },
  { prompt: 'Varje måndag klockan 8, svensk tid: sköt bokföringen och berätta hur det går för bolaget, med pengarna på banken, vem som är skyldig mig pengar och vad jag har att betala. Bekräfta schemat innan du börjar.' },
  { p: 'En dot lägger jobbet bland sina schemalagda uppgifter. I Muse ber du om samma sak. Agenten arbetar vidare när du har stängt appen och hör av sig när den behöver ditt ja.' },
  { h: 'Reglerna vi håller oss till' },
  {
    ol: [
      'Låt Godkänn vara av. Agenten föreslår och du godkänner. Den enda rutan avgör om något bokförs utan dig.',
      'Se en prompt arbeta innan den går på schema. Kör den för hand, läs varje förslag och schemalägg den sedan.',
      'Läs skälet, inte bara beloppet. Varje förslag säger varför. Är skälet fel, avvisa förslaget och berätta för agenten vad som gäller.',
      'Låt agenten minnas i bokföringen, inte i chatten. Säg "kom ihåg det till nästa gång", så sparas det i bolagets minne i bokföring.ai. Nästa körning följer det, oavsett vilken agent som kör.',
      'Ett bolag per chatt. Har du flera bolag börjar du prompten med "Arbeta bara i bolaget" och bolagets namn.',
      'Pengar och inlämningar stannar hos dig. Betalningar signerar du i banken, och moms och AGI lämnar du in själv hos Skatteverket.',
      'Ta bort det du inte använder. Varje kopplad agent syns i bokföring.ai under Koppla en agent, och där kopplar du bort den.',
    ],
  },
  { h: 'Använder du redan Claude?' },
  { p: 'Claude fungerar på samma sätt och kan köra på schema från början. Hur du sätter upp en hel ekonomiavdelning där står i artikeln En ekonomiavdelning i Claude.' },
  { note: 'Kontrollerat 12 december 2026. Källor: OpenAI om dots i ChatGPT:s betalda planer i Europa (2 december 2026) och Meta, "Meet Muse: Your Personal AI Agent, Now in the EU" (7 december 2026). Menyer och planer kan ändras. ChatGPT och dots görs av OpenAI och Muse av Meta, som inte har något med den här sidan att göra.' },
]

export default body

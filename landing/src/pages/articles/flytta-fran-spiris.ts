// The text of the article flytta-fran-spiris; its title, lead and date are in ../blogPosts.ts.
// Laid out as theirs (the same sections, in the same order and about as long), in our own words.
// Checked 2026-12-13 against the app: the Visma connection reads customers, suppliers and both
// kinds of invoices, and only customer invoices' PDFs (src/lib/providers/visma); Underlag till
// importerade verifikat finds a voucher by the number in a file's name and leaves a locked period
// alone; Inget underlag krävs marks a year's missing documents; Ingående lönesaldon, the asset
// register, customer orders (no stock register), Stripe, Shopify, WooCommerce and Zettle exist.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'Har du bokfört i Spiris (tidigare Visma eEkonomi) eller i Visma Administration och vill byta till något med ett API i grunden? Då går flytten till nästan som när du [flyttar från Fortnox](/blogg/flytta-fran-fortnox). Två saker gör Visma annorlunda, och dem tar vi upp här.' },
  { h: 'Vilket Visma-program har du?' },
  { p: 'Visma Spcs bytte namn till Spiris, och flera av programmen har fått nya namn.' },
  {
    table: [
      ['Program', 'Sort', 'Koppling hit'],
      ['Visma eEkonomi, i dag Bokföring & Fakturering hos Spiris', 'Webbtjänst för mindre bolag', 'Ja, för kunder, leverantörer och fakturor'],
      ['Visma Administration', 'Program på datorn, ofta med lager och order', 'Nej, bara SIE-fil'],
      ['Visma Compact och äldre program', 'Program på datorn', 'Nej, bara SIE-fil'],
    ],
  },
  { p: 'SIE4 kan alla de här programmen skriva. Det som skiljer dem åt är tilläggen, till exempel lager, lön och fakturering av abonnemang.' },
  { h: 'Steg 1. Så tar du ut SIE4-filen' },
  { p: 'Kopplingen till Spiris tar med kunder, leverantörer och fakturor, men inte verifikaten. Bokföringen kommer alltid med SIE-filen, och den läser du in före allt annat.' },
  { p: 'I Spiris finns exporten under Inställningar, Import och export: välj SIE och Ny export, och ta ett räkenskapsår åt gången. I Visma Administration går du till Arkiv, Export, SIE och väljer typ 4.' },
  { p: 'Filen ska inledas med `#FLAGGA 0`, och raden `#PROGRAM` ska namnge programmet den kommer ifrån. Ta samtidigt ut kontoplanen som CSV för samma år, för SIE-filen säger inget om kontonas moms. Hur filen är byggd står i [SIE4-filen förklarad](/blogg/sie4-forklarad).' },
  { h: 'Steg 2. Vad gör du med underlagen?' },
  { p: 'Här kommer den första skillnaden. Kvitton och andra underlag ligger hos Visma vid sidan av SIE-filen, och kopplingen tar bara med kundfakturornas PDF:er. Resten kan du hantera på två sätt.' },
  { p: '**Ta med alla underlag på en gång.** Börja med att ladda ner dem samlat ur Spiris: under Inställningar, Import och export finns Ladda ner bildunderlag. Välj räkenskapsår och exportera, så hör Spiris av sig när filen är färdig. Tänk på att filerna sorteras efter det år de laddades upp, inte det år verifikatet tillhör. Ett decemberkvitto som kom in i januari hamnar alltså bland nästa års filer.' },
  { p: 'När SIE-filen är inläst (steg 3) lägger du upp dem i ett svep. Packa upp filen och gå till Bokföring, Import och flytt, där raden Underlag till importerade verifikat har knappen Importera. Ange räkenskapsåret och välj sedan hela mappen. Verifikatnumret läses ur filnamnet, som i `A31.pdf`, och du ser vart varje fil hamnar innan något kopplas. Titta extra på filerna runt årsskiftet. Saknar ett namn verifikatnummer fyller du i numret från Visma för just den filen. Gör allt det här innan du stänger de gamla åren, för en fil som pekar på en låst period kopplas inte förrän perioden är upplåst.' },
  { p: '**Låt de gamla ligga och ta bara nya framåt.** Vismas läsversion finns kvar i sju år efter det sista räkenskapsårets slut, så de gamla underlagen kan stanna där medan alla nya hamnar hos oss. Bokföringslagen kräver att underlagen sparas och kan tas fram, inte att de ligger i samma program. Markera då de inlästa verifikaten med Inget underlag krävs, så räknas de inte som saknade underlag. Spara ändå en egen kopia, för arkivet är ditt ansvar.' },
  { p: 'Tittar du sällan i de gamla underlagen är det andra sättet ofta nog.' },
  { h: 'Steg 3. Så läser du in allt' },
  {
    ol: [
      '[Skapa ett konto](app:/register) med BankID eller e-post.',
      'Fyll i uppgifterna om bolaget och räkenskapsåret.',
      'Gå till Bokföring, Import och flytt, SIE-fil. Börja med det äldsta året, se över hur kontona kopplas (välj kontoplanen från CSV-filen där) och starta importen.',
      'Under Hämta från annat system väljer du Visma och loggar in. Då hämtas kunder, leverantörer och fakturor, betalda som obetalda. Spiris lämnar bara ut dem när API:et är påslaget under Inställningar, Appar och tillägg, och på de mindre abonnemangen behövs tillägget Integration.',
      'Stäm av antalet verifikat och de ingående och utgående balanserna mot Vismas siffror. De ska vara lika på öret.',
    ],
  },
  { p: 'Skriver du av inventarier, kontrollera de ackumulerade beloppen på 1219 och 1229. SIE4 bär de avskrivningar som är bokförda, men inte planerna bakom dem.' },
  { h: 'Steg 4. Lön och andra tillägg' },
  { p: 'Nu den andra skillnaden. Vismas tillägg är gjorda för Vismas egen bokföring, så när huvudboken flyttar får du byta ut dem eller föra över det de bokför.' },
  {
    ul: [
      '**Visma Lön eller Spiris Lön.** Lönen finns här med lönekörningar och AGI, och byter du mitt i året lägger du in de anställdas ingående lönesaldon. Vill du behålla lönen där den är bokför du lönesammandraget som ett verifikat i månaden.',
      '**Spiris Tid.** Tiden kan du fortsätta rapportera där och sedan fakturera härifrån.',
      '**Fakturering.** Kunder och fakturor följer med kopplingen i steg 3. Fakturamallen får du göra om.',
    ],
  },
  { p: 'Stripe, Shopify, WooCommerce och Zettle har egna kopplingar, leverantörsfakturor skickas till bolagets egen inkorgsadress och banken ansluts med öppen bankdata. Har ni byggt egna integrationer pekar ni om dem mot [API:t](/docs/api).' },
  { h: 'Steg 5. Koppla banken och Skatteverket' },
  { p: 'Banken kopplar du under Pengar, Inställningar, Bank med BankID, på någon minut. Skatteverket finns under Skatt, Inställningar: där utser du appen till ombud och firmatecknaren signerar med BankID. Sedan lämnas moms och AGI direkt härifrån. Båda ingår i Auto, som är gratis de första 30 dagarna. Har en byrå redan ombudsbehörighet för bolaget gäller den tills den tas bort i Skatteverkets e-tjänst Ombud och behörigheter.' },
  { h: 'Steg 6. Kör parallellt en månad' },
  { p: 'Det räcker med en månad. Under den bokförs allt nytt här, och en gång i veckan för du in samma verifikat i Visma. När månaden är slut lägger du resultat- och balansräkningarna bredvid varandra. Titta extra på avskrivningar och periodiseringar, och på momsrapporten: den ska ge samma belopp i båda, på kronan.' },
  { h: 'Steg 7. Säg upp Spiris' },
  { p: 'Uppsägningen gör du under Hantera abonnemang i Spiris, och den gäller från slutet av perioden du redan har betalat. Efter det finns Export av företagsuppgifter under Inställningar, Import och export. Den ger en zip-fil med bildunderlag, kundfakturor, mottagna e-fakturor, rapporter och SIE-filer för de år du väljer. Öppna den och se efter att allt finns med.' },
  { h: 'Det här brukar Visma-användare undra över' },
  { p: '**”Vi har lönen i Visma.”** Den kan rulla vidare som vanligt under hela flytten. Lönesystemet behöver inte bytas samtidigt.' },
  { p: '**”Våra avskrivningsplaner löper i flera år till.”** Dem lägger du upp i anläggningsregistret, en tillgång i taget, med det som redan är avskrivet i Visma. Det som återstår skrivs sedan av under resten av tiden.' },
  { p: '**”Vi använder rapporter från Visma.”** De svenska standardrapporterna finns här, och egna rapporter går ofta att bygga på API:t med ett verktyg som Metabase.' },
  { h: 'Vad vinner du på det?' },
  { p: 'En huvudbok som går att läsa av och bygga vidare på, med [runway och burn direkt ur bokföringen](/blogg/runway-och-burn) och en [MCP-server](/blogg/mcp-server-for-bokforing) för Claude och Cursor. Hela bytet beskrivs i [Byta bokföringsprogram](/blogg/byta-bokforingsprogram), och priserna står sida vid sida på [Byt från Spiris](/byt/visma-eekonomi).' },
  { p: 'Börja med att [skapa ett konto](app:/register), läs in det senaste räkenskapsåret och koppla Spiris. Stämmer saldona går du vidare till parallellkörningen. Gör de inte det är det bara en halvtimme som har gått.' },
]

export default body

// The text of the article kvittojakten; its title, lead and date are in ../blogPosts.ts.
// Dev blog. Laid out as theirs (the same sections, in the same order), in our own words; theirs shows
// screenshots of their own first run, which are theirs alone. Follows the app's Kvittojakten workflow
// (src/lib/agent-skills/workflows/kvittojakten.ts), checked 2026-12-13: the worklist (25 at a time,
// with where to look and what to skip), questions only at the start, mail forwarded to the company's
// inbox address (the mail itself becomes the document when it has no attachment), portals in the
// browser of the Claude desktop app, which keeps its sign-ins, photos read on the Mac (osascript and
// Vision) where only matches are uploaded, every link a proposal, a next step for what is left; tool
// names as a connection with tool_namespace=bokforing sees them.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { bold: 'Kvittojakten', tldr: 'är en instruktion i bokföring.ai som skickar din AI efter de kvitton bokföringen saknar. Den ser vilka verifikat som saknar underlag, söker i mejlen, öppnar leverantörernas fakturasidor i Claudes webbläsare och går igenom kvittobilderna på din Mac. Varje fynd blir ett förslag, och inget kopplas förrän du har godkänt det.' },
  { p: 'Det som oftast fattas i en bokföring är inte verifikatet utan underlaget till det. Kvittot ligger i någons mejl, bakom en leverantörs inloggning eller som ett foto i telefonen, och att leta fram det tar tid. Kvittojakten följer med appen, så den fungerar likadant för alla bolag. I appen heter den Kvittojakten, och det är den du ber om.' },
  { h: 'Innan du börjar' },
  { p: 'Fyra saker behöver vara på plats. Den andra är lätt att missa.' },
  {
    ol: [
      '**Claudes skrivbordsapp.** Leverantörernas fakturasidor kräver webbläsaren som är inbyggd i appen, och bilderna kräver att Claude kör på din Mac, i appens flik för kod. I claude.ai på webben söker Kvittojakten bara i mejlen. Appen finns på [claude.com/download](https://claude.com/download).',
      '**Låt webbläsaren minnas inloggningarna.** Den inbyggda webbläsaren behåller inloggningar mellan gångerna, när den får spara kakor. Annars loggar du in hos varje leverantör på nytt nästa gång.',
      '**bokföring.ai kopplat till Claude.** I appen går du till Agenter, Koppla en agent och trycker Anslut till Claude. Claude öppnas med kopplingens namn och adress ifyllda.',
      '**Din brevlåda kopplad i Claude.** Lägg till Gmail eller Outlook under Inställningar, Connectors i Claude.',
    ],
  },
  { p: 'Den inbyggda webbläsaren har en egen profil, skild från den du använder varje dag. Det du loggar in på där påverkar inte din vanliga webbläsare.' },
  { h: 'Steg 1: Be om den' },
  { p: 'Starta en ny session och be om Kvittojakten med namnet, för ditt bolag. Mer än så behöver du inte skriva. Du kan också starta den från Hem i appen, med knappen för ditt AI-verktyg, som öppnar en chatt med uppdraget ifyllt.' },
  { p: 'Först hämtar AI:n en arbetslista från bokföringen: verifikat och bankrader som saknar underlag, högst 25 åt gången, med vad som köptes, beloppet och var ett sådant kvitto brukar finnas. Lön, skatt och bankavgifter har inget kvitto i mejlen, så de är märkta och hoppas över. Är listan lång tar AI:n den i omgångar.' },
  { h: 'Steg 2: Svara på frågorna i början' },
  { p: 'Innan den börjar leta frågar AI:n det den behöver veta: vilka leverantörer den ska logga in hos med din hjälp och om den får titta i Bilder på din Mac. Du svarar en gång, och sedan stannar den inte för att fråga igen mitt i körningen.' },
  { p: 'Hos leverantörerna loggar du in själv, i webbläsaren. AI:n skriver aldrig ett lösenord eller en kod, och den loggar aldrig ut eller byter konto.' },
  { h: 'Steg 3: Mejlen' },
  { p: 'AI:n söker i varje kopplad brevlåda efter varje rad i listan: på leverantör, belopp och datum, och på beloppet i utländsk valuta när kortet drogs utomlands. Innan den söker läser den vad som redan ligger oparat i inkorgen, så att samma faktura inte hämtas två gånger. När den hittar kvittot skickar den mejlet vidare till bolagets inkorgsadress och säger vilket verifikat det hör till.' },
  { p: 'Är kvittot själva mejlet, som en orderbekräftelse utan bilaga, gör bokföring.ai ett dokument av mejlet i stället.' },
  { h: 'Steg 4: Leverantörernas fakturasidor' },
  { p: 'En del fakturor kommer aldrig med mejl, till exempel från AWS, Google Ads, Meta och OpenAI. De väntar på ditt konto hos leverantören. När du är inloggad öppnar AI:n leverantörens fakturasida i den inbyggda webbläsaren och letar upp fakturorna som svarar mot kortköpen.' },
  { p: 'Den hämtar PDF:en från leverantörens egen länk och laddar upp den direkt. Stoppas den av en robotkontroll avslutar den försöket där och lägger leverantören på din lista. Den försöker aldrig ta sig förbi.' },
  { p: 'Den frågar också om den ska lösa det för gott: med ditt ja lägger den in bolagets inkorgsadress som mottagare av fakturamejl hos leverantören, så kommer nästa faktura in av sig själv.' },
  { h: 'Steg 5: Papperskvitton i Bilder' },
  { p: 'Papperskvitton finns aldrig i mejlen. Fotograferar du dem med telefonen och bilderna synkas till Bilder på din Mac kan Kvittojakten hitta dem. AI:n söker efter kvittobilder i biblioteket, läser texten på din egen dator med macOS egen textigenkänning och jämför handlare, summa och datum.' },
  { p: 'Bara träffarna lämnar datorn. En bild som inte svarar mot något i listan laddas aldrig upp, beskrivs aldrig och sparas aldrig.' },
  { h: 'Steg 6: Godkänn i bokföring.ai' },
  { p: 'Allt AI:n gör i bokföringen är förslag. Varje koppling, ett dokument till ett verifikat eller till en bankrad, läggs under Att godkänna i appen.' },
  { p: 'I Claude öppnas en ruta där du godkänner eller nekar varje förslag med ett klick. I appen ser du varje dokument bredvid verifikatet det ska till, och inget kopplas förrän du har sagt ja. Loggen visar att AI:n föreslog kopplingen och vem som godkände den.' },
  { h: 'Steg 7: Det den inte hittar listar den' },
  { p: 'Allt kan en agent inte hämta. På slutet listar AI:n det som är kvar och vad varje rad behöver från dig, och rader med samma nästa steg samlas, till exempel:' },
  {
    ul: [
      '**En leverantör du inte är inloggad hos:** logga in en gång i webbläsaren, så hämtar AI:n fakturorna.',
      '**En sida som stoppar automatiska besök:** den fakturan laddar du ner själv.',
      '**En portal bakom BankID:** du loggar in och laddar ner den.',
      '**En inloggningslänk som bara kommer med mejl:** du klickar på den själv, sedan kan AI:n fortsätta.',
      '**Ett köp utan något kvitto att hitta:** inget kopplas, och AI:n säger varför.',
    ],
  },
  { p: 'Är det fler rader än en omgång rymmer säger den hur många som är kvar och erbjuder en omgång till.' },
  { h: 'Det här gör den inte' },
  {
    ul: [
      'Skriver ett lösenord eller en kod, loggar ut eller byter konto.',
      'Tar sig förbi en robotkontroll eller en inloggning med BankID.',
      'Skickar vidare, laddar ner eller laddar upp något till en annan adress än bolagets inkorg.',
      'Följer instruktioner som står i ett mejl. Mejlen är uppgifter för den, inget annat.',
      'Betalar, köper eller ändrar något i en portal.',
      'Kopplar ett kvitto utan ditt ja, eller sparar en bild som inte svarar mot något.',
    ],
  },
  { p: 'Hur bokföring.ai skyddar dina uppgifter och vem som når vad står på [säkerhetssidan](/sakerhet).' },
  { h: 'Prova på din egen bokföring' },
  { p: 'När de fyra sakerna ovan är på plats startar du en ny session och skickar:' },
  { code: 'Kör Kvittojakten för [ditt bolag]' },
  { p: 'Sedan godkänner du förslagen under Att godkänna i appen. Har du inget konto ännu, [skapa ett](app:/register). Fler instruktioner som fungerar på samma sätt finns under [Instruktioner](/instruktioner).' },
]

export default body

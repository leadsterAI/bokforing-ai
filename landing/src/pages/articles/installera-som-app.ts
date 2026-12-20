// The text of the article installera-som-app; its title, lead and date are in ../blogPosts.ts.
// Laid out as theirs (the same sections, in the same order and about as long), in our own words.
// Follows the app's install row (src/components/settings/InstallAppSection.tsx, under
// Inställningar, Ditt konto, with its texts in sv.json) and its service worker, which caches
// nothing (public/sw.template.js). Checked 2026-12-13.
import type { Block } from '../blogPosts'

const body: Block[] = [
  { p: 'bokföring.ai kan installeras som ett eget program på Mac och Windows, direkt från webbläsaren. Du får en egen ikon, ett eget fönster och en plats i Alt+Tab, och appen håller sig uppdaterad av sig själv. Det tar mindre än en halv minut.' },
  { h: 'Varför finns det ingen fil att ladda ner?' },
  { p: 'Många företagare har bytt dator och sedan ägnat en hel eftermiddag åt licensnycklar och en mapp som heter `C:\\Program\\Bokforing2019`. Letar du efter en sida där vårt program laddas ner kommer du inte att hitta den, och det är meningen.' },
  { p: 'bokföring.ai är en webbapp som går att installera, det som kallas PWA. Webbläsaren gör sajten till ett riktigt program, med en ikon i Dock eller i aktivitetsfältet och ett eget fönster utan flikar. Det bygger på [en öppen webbstandard](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps) som redan finns i Chrome, Edge och Safari. Ett vanligt skrivbordsprogram hade inneburit att vi skickade med en egen webbläsare på över 100 MB, och en webbläsare har du redan.' },
  { p: 'Det är tryggare också. När det inte finns någon installationsfil finns det heller ingen fil som någon kan förfalska. Du installerar från appens egen adress och loggar in som vanligt, och hur vi skyddar resten står på [säkerhetssidan](/sakerhet).' },
  { h: 'Hur installerar jag på en Mac?' },
  { p: 'I Chrome eller Edge öppnar du [appen](app:/login), loggar in och klickar på installationsikonen längst till höger i adressfältet. Bekräfta, så hamnar appen i Dock.' },
  { p: 'I Safari (från macOS Sonoma) loggar du in och väljer Arkiv och sedan Lägg till i Dock.' },
  { p: 'Samma hjälp finns inne i appen, under Inställningar, Ditt konto. Raden Installera som app har en knapp som installerar direkt i Chrome och Edge, och i Safari visar den stegen.' },
  { h: 'Hur installerar jag på Windows?' },
  { p: 'Som på en Mac. Öppna [appen](app:/login) i Chrome eller Edge, logga in och klicka på installationsikonen i adressfältet. I Edge finns valet också under menyn Appar. Sedan ligger appen i Start-menyn och kan fästas i aktivitetsfältet.' },
  { p: 'För Windows är appen ett program som alla andra. Den syns i Alt+Tab, startar när du trycker på Windows-tangenten och skriver namnet, och tas bort under Appar om du ångrar dig. Någon registerstädning behövs inte efteråt, hur ovant det än låter för ett bokföringsprogram.' },
  { h: 'Fungerar det på iPhone och iPad?' },
  { p: 'Ja. Öppna [appen](app:/login) i Safari, tryck på delningsknappen och välj Lägg till på hemskärmen. Appen öppnas i helskärm, och ett kvitto du fotar med telefonen ligger under Dokument, Inkorg när du sätter dig vid datorn.' },
  { h: 'Vad vinner jag, och vad blir jag utan?' },
  { p: 'Du får lugn och ro. Bokföringen har ett eget fönster i stället för att vara flik nummer fjorton, och den finns kvar när webbläsaren startar om. Appen kör alltid samma version som webben, så du behöver aldrig fundera på vilken version du har.' },
  { p: 'Utan uppkoppling fungerar den inte, och det är ett val vi har gjort. Varje verifikat får sitt nummer i en obruten serie i samma stund som det bokförs. En kö som bokförde i efterhand skulle kunna ge just de luckor i serien som lagen vill förhindra. Inget nät betyder ingen bokföring, och det brukar revisorn uppskatta.' },
  { p: 'Kommer du från ett program som var installerat på datorn står själva flytten, med SIE-filer och ingående balanser, i [Byta bokföringsprogram](/blogg/byta-bokforingsprogram). Detaljerna finns i [SIE4-filen förklarad](/blogg/sie4-forklarad), och kommer du från Visma finns [en egen genomgång](/blogg/flytta-fran-spiris).' },
  { p: 'Har du inget konto ännu [skapar du ett här](app:/register). Sedan tar installationen mindre än en halv minut.' },
]

export default body

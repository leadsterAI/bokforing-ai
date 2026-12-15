import type { EntryBody } from '../types'

export default {
  tldr: 'En SKILL.md om anläggningstillgångar: avskrivning enligt plan och överavskrivning (2150, 8850), räkenskapsenlig avskrivning (30 eller 20 %) mot restvärdeavskrivning (25 %), BAS 10xx–12xx och 78xx, anläggningsregistret, förbrukningsinventarier, komponentavskrivning, leasing enligt K2, K3 och IFRS 16 och försäljning med moms.',
  md: `## Vad skillen täcker

- Avskrivning enligt plan och överavskrivningar, som bokförs på 2150 och 8850.
- Räkenskapsenlig avskrivning: 30-regeln och 20-regeln, och att välja mellan dem varje år.
- Restvärdeavskrivning med 25 %, för när villkoren för räkenskapsenlig avskrivning inte är uppfyllda.
- Kontona: 10xx för immateriella tillgångar, 11xx för byggnader och mark, 12xx för maskiner och inventarier och 78xx för avskrivningar, där BAS 2026 skiljer 1210 maskiner (avskrivning på 7831) från 1220 inventarier (avskrivning på 7832).
- Anläggningsregistret, som enligt BFL 5 kap 4 § och kapitel 4 i BFNAR 2013:2 förs vid sidan av huvudboken, och uppgifterna för varje tillgång.
- Förbrukningsinventarier: under halva prisbasbeloppet (29,600 kr exklusive moms 2026) eller med högst tre års livslängd, kostnadsförda direkt på 54xx.
- Leasing enligt K2, K3 och IFRS 16.
- Komponentavskrivning: krav i K3 när viktiga delar håller olika länge, förbjuden i K2.
- Försäljning och utrangering: vinst eller förlust, moms och jämkning, och kontona 3973 och 7973.
- Byggnader: avskrivningssatserna i skatten enligt IL 19 kap.
- Ändringarna 2026: K2 stängs för bland annat bostadsrättsföreningar, som går över till K3 och därmed till komponentavskrivning.

Skillen ska gå före modellens egen kunskap, eftersom träningsdata om området ofta är fel eller gammal.

## Installera

Kopiera texten från [skillens sida](/instruktioner/swedish-asset-accounting) och spara den i ditt projekt som \`.claude/skills/swedish-asset-accounting/SKILL.md\`. Överst i filen vill Claude Code ha ett huvud med skillens namn och vad den är till för, till exempel:

\`\`\`
---
name: swedish-asset-accounting
description: Inventarier, avskrivningar, leasing och vad som händer när en tillgång säljs.
---
\`\`\`

Då hittar Claude Code den själv. Referensfilerna som texten nämner följer inte med. I bokföring.ai läser agenten redan skillen och dess referensfiler, och en AI som du [kopplat till bokföring.ai](/ai-assistenter) hämtar den med \`bokforing_load_skill("horizontal/swedish-asset-accounting")\`.

## Passar ihop med

Används ofta med [swedish-year-end-closing](/community/registry/swedish-year-end-closing), eftersom avskrivningarna oftast bokas i bokslutet, och [swedish-tax-planning](/community/registry/swedish-tax-planning), där överavskrivningar är ett sätt att planera skatten.

## Licens

MIT.`,
  faq: [
    {
      q: 'När används skillen?',
      a: 'När frågan gäller avskrivningar, anläggningstillgångar, överavskrivningar, inventarieregistret, förbrukningsinventarier, kontona 10xx–12xx eller 78xx, leasing i K2 eller K3, försäljning eller utrangering, komponentavskrivning och liknande. I bokföring.ai har bokslutsflödet den från start, och annars hämtar agenten den vid behov. Den ska gå före modellens egen kunskap.',
    },
    {
      q: 'Vad skiljer räkenskapsenlig avskrivning från restvärdeavskrivning?',
      a: 'Räkenskapsenlig avskrivning följer bokföringen och ger i skatten högst 30 % av det kvarvarande värdet plus årets inköp (huvudregeln), eller 20 % per år av anskaffningsvärdet (kompletteringsregeln). Restvärdeavskrivning ger högst 25 % av det skattemässiga restvärdet och är oberoende av bokföringen. Skillen visar när varje metod får användas och hur det bokförs: överavskrivningen mot 2150 och 8850, och avskrivningen enligt plan för inventarier på 7832 mot 1229.',
    },
    {
      q: 'Tar skillen upp leasing?',
      a: 'Ja. I K2 redovisas alla leasingavtal som operationella. I K3 ska finansiella avtal in i balansräkningen i koncernredovisningen, men i en juridisk person får de redovisas som operationella enligt punkt 20.29. Enligt IFRS 16 tas en nyttjanderätt och en leasingskuld upp för nästan alla avtal, utom korta avtal och tillgångar med lågt värde, och en juridisk person kan använda RFR 2 i stället. I BAS 2026 har finansiellt leasade maskiner konto 1217 och inventarier 1227, med avskrivning på 7836.',
    },
  ],
} satisfies EntryBody

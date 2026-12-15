import type { EntryBody } from '../types'

export default {
  tldr: 'En SKILL.md om bokslutet i aktiebolag och enskild firma: regelverken (BFL, ÅRL, K1, K2, K3), stängningen steg för steg med BAS-konton, bokslutstransaktionerna, skatten för båda företagsformerna (bolagsskatt, egenavgifter, räntefördelning, expansionsfond och periodiseringsfond), K1 med förenklat årsbokslut, årsredovisning och NE-bilaga, deadlines, SIE4-export och skillnaderna mellan K2 och K3.',
  md: `## Vad skillen täcker

- Regelverken: BFL och ÅRL, och BFN:s K1 (BFNAR 2006:1, förenklat årsbokslut), K2 (BFNAR 2016:10), K3 (BFNAR 2012:1) och årsbokslut (BFNAR 2017:3).
- Bokslutet i åtta faser, med BAS-konto för varje steg.
- Bokslutstransaktionerna: avskrivningar på 78xx mot 12xx, periodiseringar på 17xx (förutbetalda kostnader, upplupna intäkter) och 29xx (upplupna kostnader, förutbetalda intäkter), lagerförändring på 1460 handelsvaror mot 4960 och befarade kundförluster på 6352 mot 1519.
- Skatten i aktiebolag: bolagsskatt 20,6 %, bokförd med 8910 mot 2512.
- Skatten i enskild firma: egenavgifter, räntefördelning, expansionsfond och periodiseringsfond (högst 30 % och bara i NE-bilagan, medan ett aktiebolag bokför sin avsättning).
- K1, förenklat årsbokslut, när en enskild firma normalt omsätter högst 3 MSEK: posterna B, R och U, kontantmetoden och kopplingen till NE-bilagan.
- Resultatdispositionen: årets resultat flyttas från 2099 till 2098 vid årsskiftet och till 2091 efter stämman, och utdelning bokas på 2898.
- SIE4-export av bokslutet.
- K2 mot K3 i bokslutet: avskrivningsreglerna, komponentavskrivning (som K3 kräver), uppskjuten skatt och K2-ändringarna i BFNAR 2025:2.
- Deadlines: årsredovisningen till Bolagsverket inom sju månader, INK2 till Skatteverket vid en tidpunkt som beror på räkenskapsåret.
- Vanliga fel: periodiseringar som inte vänds nästa år, överavskrivningar på 2150 som inte stäms av och fel resultatdisposition.

## Installera

Kopiera texten från [skillens sida](/instruktioner/swedish-year-end-closing) och spara den i ditt projekt som \`.claude/skills/swedish-year-end-closing/SKILL.md\`. Överst i filen vill Claude Code ha ett huvud med skillens namn och vad den är till för, till exempel:

\`\`\`
---
name: swedish-year-end-closing
description: Periodiseringar, bokslutsdispositioner, skatten och att stänga året.
---
\`\`\`

Då hittar Claude Code den själv. Referensfilerna som texten nämner följer inte med. I bokföring.ai läser agenten redan skillen och dess referensfiler, och en AI som du [kopplat till bokföring.ai](/ai-assistenter) hämtar den med \`bokforing_load_skill("horizontal/swedish-year-end-closing")\`.

## Passar ihop med

- [periodiseringsfond](/community/registry/periodiseringsfond): bokslutsflödet i bokföring.ai, som föreslår avsättningen till periodiseringsfond och bokar den när du har godkänt.
- [swedish-financial-reporting](/community/registry/swedish-financial-reporting): årsredovisningen som bygger på bokslutet.
- [swedish-tax-planning](/community/registry/swedish-tax-planning): skatteplaneringen, vars val bokas i bokslutet.

## Licens

MIT.`,
  faq: [
    {
      q: 'Vad skiljer bokslut från årsredovisning?',
      a: 'Bokslutet är de verifikationer som stänger året på balansdagen, till exempel avskrivningar, periodiseringar, bokslutsdispositioner och bolagsskatt, och sist årets resultat på 2099. Årsredovisningen är rapporten som lämnas ut: balansräkning, resultaträkning, noter och förvaltningsberättelse. Den här skillen gäller bokslutet. Årsredovisningen finns i swedish-financial-reporting.',
    },
    {
      q: 'Hur bokförs resultatdispositionen?',
      a: 'I ett aktiebolag beslutar årsstämman hur årets vinst eller förlust ska användas. Efter bokslutet står resultatet på 2099. Vid årsskiftet flyttas det till 2098, och när stämman har beslutat till 2091, kontot för balanserad vinst eller förlust. En utdelning som stämman beslutar ligger som skuld på 2898 tills pengarna betalas ut. Skillen går igenom bokningarna i tur och ordning.',
    },
    {
      q: 'Måste jag göra bokslutet själv?',
      a: 'Nej, du kan göra det själv eller låta en byrå göra det. Skillen är till nytta i båda fallen: gör du det själv får agenten reglerna och konteringarna, och anlitar du en byrå förstår du vad den gör. Ett aktiebolag som ligger över gränserna för revisionsplikt måste ha en revisor, men själva bokslutet kan ändå göras i bolaget.',
    },
  ],
} satisfies EntryBody

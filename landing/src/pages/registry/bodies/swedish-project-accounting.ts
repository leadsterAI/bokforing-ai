import type { EntryBody } from '../types'

export default {
  tldr: 'En SKILL.md om projektredovisning: projektkoder som en egen dimension på bokföringsposterna, pågående arbeten, intäkter vid fastprisuppdrag (där K2 ger valet mellan huvudregeln och alternativregeln och K3 har successiv vinstavräkning), entreprenadavtal, kontona 1470, 1620, 2420, 2450 och 4970 och projekt i SIE4 (#DIM 6, #OBJEKT).',
  md: `## Vad skillen täcker

- Projektkoder på bokföringsposterna, som en egen dimension bredvid BAS-kontot.
- Pågående arbeten på konto 1470.
- Intäkter från uppdrag till fast pris: i K2 väljer företaget mellan huvudregeln och alternativregeln (punkt 6.15), och i K3 kapitel 23 gäller successiv vinstavräkning, där en juridisk person i vissa branscher får välja färdigställandemetoden.
- Entreprenadavtal till fast pris och på löpande räkning, och varför skatten kan avvika från redovisningen vid löpande räkning.
- Kontona för projekt: 1470 för pågående arbeten, 1620 för upparbetad men inte fakturerad intäkt, 2420 för kundförskott, 2450 för fakturerad men inte upparbetad intäkt och 4970 för förändringen av pågående arbeten.
- Moms och pågående arbeten: 1620 är en periodisering helt utan moms, och momsen bakom 2450 redovisas när fakturan går ut.
- Projekt i SIE4: dimension 6, #OBJEKT och objektlistor på raderna i #TRANS.
- Resultat per projekt: intäkter minus direkta kostnader för varje projektkod.
- Fördelningsnycklar: vilka gemensamma kostnader som får läggas på ett projekt.
- Färdigställandegraden: utifrån nedlagda kostnader mot beräknade totala (input) eller uppnådda delmål (output).
- En befarad förlust på ett projekt kostnadsförs direkt, både i K2 och i K3.
- Bruttoredovisning: saldon på olika projekt kvittas inte mot varandra.
- Skatt och bidrag: hur pågående arbeten tas upp i deklarationen, forskningsavdraget, att aktivera utvecklingsutgifter (som K2 inte tillåter) och EU-bidrag.
- För den som bygger program: datamodeller, projektets livscykel, beräkningen av pågående arbeten och vanliga fel.

## Installera

Kopiera texten från [skillens sida](/instruktioner/swedish-project-accounting) och spara den i ditt projekt som \`.claude/skills/swedish-project-accounting/SKILL.md\`. Överst i filen vill Claude Code ha ett huvud med skillens namn och vad den är till för, till exempel:

\`\`\`
---
name: swedish-project-accounting
description: Projekt och pågående arbeten, när intäkten tas upp och hur bidrag bokförs.
---
\`\`\`

Då hittar Claude Code den själv. Referensfilerna som texten nämner följer inte med. I bokföring.ai läser agenten redan skillen, och en AI som du [kopplat till bokföring.ai](/ai-assistenter) hämtar den med \`bokforing_load_skill("horizontal/swedish-project-accounting")\`.

## Passar ihop med

- [swedish-financial-reporting](/community/registry/swedish-financial-reporting): årsredovisningen, där projektens resultat syns.
- I bokföring.ai kan \`bokforing_query_journal\` filtrera på \`project\` och \`cost_center\`, men skillen fungerar lika bra i andra system.

## Licens

MIT.`,
  faq: [
    {
      q: 'Ska jag använda successiv vinstavräkning eller färdigställandemetoden?',
      a: 'Svaret hänger på regelverket och avtalet. För uppdrag till fast pris får ett företag i K2 välja (punkt 6.15) mellan huvudregeln, där intäkten tas upp i takt med att arbetet blir klart, och alternativregeln, där den tas upp först när uppdraget i allt väsentligt är fullgjort. I K3 kapitel 23 gäller successiv vinstavräkning i första hand. En juridisk person som bedriver bygg-, anläggnings-, hantverks- eller konsultverksamhet kan ändå välja färdigställandemetoden enligt punkt 23.31. På löpande räkning blir arbetet intäkt när det utförs. Skillen räknar fram färdigställandegraden och visar hur 1620 och 2450 används.',
    },
    {
      q: 'Hur märks projekt och kostnadsställen i SIE4?',
      a: 'Med #DIM deklareras en dimension, där 6 är projekt och 1 kostnadsställe, och med #OBJEKT objekten i den. På varje #TRANS-rad står radens objekt i en lista inom klammerparenteser. Skillen har exempel där samma rad har både projekt och kostnadsställe, och beskriver hur olika bokföringsprogram läser dimensionerna.',
    },
    {
      q: 'Vad skiljer ett projekt från ett kostnadsställe?',
      a: 'Vad de beskriver, inte tekniken. Ett projekt är ett uppdrag med början och slut, till exempel ett bygge eller en kundleverans, och dess saldon följer med mellan åren (dimension 6). Ett kostnadsställe är en del av organisationen som finns kvar, till exempel en avdelning (dimension 1). Båda är dimensioner i SIE4, och i bokföring.ai kan bokforing_query_journal filtrera på båda.',
    },
  ],
} satisfies EntryBody

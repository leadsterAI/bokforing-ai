import type { EntryBody } from '../types'

export default {
  tldr: 'En SKILL.md om att rapportera året: årsredovisningen enligt K2 och K3 (uppställning, noter, förvaltningsberättelse, underskrifter), inlämningen till Bolagsverket (deadlines, förseningsavgifter, iXBRL, revisionsplikt, tvångslikvidation) och INK2 med INK2R, INK2S och kopplingen till BAS.',
  md: `## Vad skillen täcker

- Hur årsredovisningen ser ut i K2 och i K3: uppställningsform, vilka noter som krävs, förvaltningsberättelse, underskrifter och kassaflödesanalys, som K3 kräver.
- Vem som får välja K2, och vilka företag som måste byta till K3 för räkenskapsår som börjar efter 2025-12-31 (BFNAR 2025:2).
- Inlämningen till Bolagsverket: sju månader efter räkenskapsårets slut, förseningsavgifterna, gränserna för revisionsplikt och tvångslikvidation vid utebliven årsredovisning.
- Att lämna digitalt: formatet iXBRL 1.1 med taxonomierna från taxonomier.se, filen som laddas upp från ett program och fastställelseintyget som signeras med BankID. Det är frivilligt, och papper går fortfarande bra.
- Blankett INK2 till Skatteverket: raderna i INK2R, justeringarna i INK2S och hur periodiseringsfond, överavskrivningar och koncernbidrag förs in.
- Blankett N9 när ränteavdragen begränsas (EBITDA-regeln och förenklingsregeln).
- Vilka BAS-konton som hör till vilka fält i INK2.

Bokföringen i själva bokslutet, alltså det som bokas på balansdagen, ingår inte. Den finns i [swedish-year-end-closing](/community/registry/swedish-year-end-closing).

## Installera

Kopiera texten från [skillens sida](/instruktioner/swedish-financial-reporting) och spara den i ditt projekt som \`.claude/skills/swedish-financial-reporting/SKILL.md\`. Överst i filen vill Claude Code ha ett huvud med skillens namn och vad den är till för, till exempel:

\`\`\`
---
name: swedish-financial-reporting
description: Årsredovisningen enligt K2 eller K3, hur den lämnas till Bolagsverket och INK2.
---
\`\`\`

Då hittar Claude Code den själv. Referensfilerna som texten nämner följer inte med. I bokföring.ai läser agenten redan skillen och dess referensfiler, och en AI som du [kopplat till bokföring.ai](/ai-assistenter) hämtar den med \`bokforing_load_skill("horizontal/swedish-financial-reporting")\`.

## Passar ihop med

- [swedish-year-end-closing](/community/registry/swedish-year-end-closing): bokslutstransaktionerna som kommer före årsredovisningen.
- [swedish-tax-planning](/community/registry/swedish-tax-planning): de skattemässiga valen som sedan syns i INK2.
- [swedish-sru-filing](/community/registry/swedish-sru-filing): filerna som INK2 lämnas in med.

## Licens

MIT.`,
  faq: [
    {
      q: 'Ska vi följa K2 eller K3?',
      a: 'K2 är det förenklade regelverket för mindre företag. Ett företag räknas som större om det två räkenskapsår i rad har passerat mer än ett av tre gränsvärden: en nettoomsättning över 80 MSEK, en balansomslutning över 40 MSEK och i medeltal fler än 50 anställda (ÅRL 1 kap 3 §). Större företag ska använda K3, som är huvudregelverket. Sedan BFNAR 2025:2 är K2 dessutom stängt för bland annat bostadsrättsföreningar, från räkenskapsår som börjar efter 2025-12-31. Skillen visar uppställning, noter, förvaltningsberättelse och underskrifter för båda regelverken.',
    },
    {
      q: 'Är digital inlämning i iXBRL ett krav?',
      a: 'Nej, inte i dag. Ett aktiebolag med K2 eller K3 får välja att lämna digitalt, och papper går fortfarande bra hos Bolagsverket. Skillen tar upp kraven för iXBRL (Inline XBRL 1.1 och taxonomierna som publiceras på taxonomier.se) och hur fastställelseintyget skrivs under med BankID.',
    },
    {
      q: 'Vilka skattemässiga justeringar görs i INK2?',
      a: 'Justeringarna är det som skiljer det bokförda resultatet från det skattepliktiga. Hit hör kostnader som inte får dras av (till exempel böter, förseningsavgifter, skattetillägg och måltider vid representation, som inte är avdragsgilla sedan 2017), intäkter som inte är skattepliktiga, schablonintäkten på periodiseringsfonder, periodiseringsfonden och koncernbidrag. INK2R är räkenskapsschemat med balans- och resultaträkning, och i INK2S görs justeringarna.',
    },
  ],
} satisfies EntryBody

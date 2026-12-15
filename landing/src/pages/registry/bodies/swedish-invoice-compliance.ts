import type { EntryBody } from '../types'

export default {
  tldr: 'En SKILL.md om vad en svensk faktura måste innehålla: ML 17 kap 24 § (2023:200), förenklad faktura, kreditfaktura, självfakturering, Peppol BIS Billing 3.0, ROT och RUT med fakturamodellen och konto 1513, och omvänd betalningsskyldighet för byggtjänster, EU-handel och viss elektronik.',
  md: `## Vad skillen täcker

- Uppgifterna som ML 17 kap 24 § kräver. Reglerna står i 17 kap sedan 1 juli 2023 (tidigare 11 kap), så äldre källor hänvisar ofta fel.
- Förenklad faktura: högst 4000 kr inklusive moms och vilka uppgifter den kan sakna, och fakturor från småföretag som är befriade från moms enligt ML 18 kap (upp till 120,000 kr i omsättning).
- Tidsfrister för fakturan, till exempel vid handel inom EU och för byggtjänster.
- Kreditfakturor (ändringsfakturor, ML 17 kap 22–23 §§): de ska peka på fakturan de ändrar, ha negativa belopp och visa momsen för varje skattesats.
- Självfakturering: när köparen utfärdar fakturan i säljarens namn, och avtalet som krävs.
- Peppol BIS Billing 3.0: e-faktura är obligatorisk mot offentliga köpare sedan 1 april 2019 enligt lag 2018:1277. Skillen har de svenska valideringsreglerna och kopplingen mellan ML 17 kap och fälten i UBL. Mellan svenska företag finns inget beslutat krav, och utredningen (dir. 2026:9) ska vara klar senast 30 november 2027.
- ROT och RUT: fakturamodellen, konto 1513, fakturans uppgifter och procentsatser och tak 2024–2026.
- Omvänd betalningsskyldighet fall för fall, med rätt text och rätt BAS-konton.
- Fakturor i annan valuta: vilken kurs som gäller (Riksbankens publicerade mittkurs eller ECB:s) och när, och att momsen alltid står i kronor.
- Betalning: OCR-nummer, Bankgirot och autogiro.
- Vad en bristfällig faktura kan leda till: nekat avdrag och skattetillägg.
- Kontona: kundfordringar på 1510, försäljning på 30xx, utgående moms på 26xx och kundförluster på 6351 och 6352, med nedskrivningar på 1519.

ML 2023:200 gäller sedan 1 juli 2023, men många modeller har tränats på den gamla lagen. Därför ska skillen gå före modellens egen kunskap.

## Installera

Kopiera texten från [skillens sida](/instruktioner/swedish-invoice-compliance) och spara den i ditt projekt som \`.claude/skills/swedish-invoice-compliance/SKILL.md\`. Överst i filen vill Claude Code ha ett huvud med skillens namn och vad den är till för, till exempel:

\`\`\`
---
name: swedish-invoice-compliance
description: Uppgifterna en faktura ska ha, kreditfakturor och avdrag för ROT och RUT.
---
\`\`\`

Då hittar Claude Code den själv. Referensfilerna som texten nämner följer inte med. I bokföring.ai läser agenten redan skillen och dess referensfiler, och en AI som du [kopplat till bokföring.ai](/ai-assistenter) hämtar den med \`bokforing_load_skill("horizontal/swedish-invoice-compliance")\`.

## Passar ihop med

- [swedish-vat](/community/registry/swedish-vat): momsen och rutorna i momsdeklarationen som fakturorna sedan redovisas i.

## Licens

MIT.`,
  faq: [
    {
      q: 'Vilka uppgifter måste finnas på en svensk faktura?',
      a: 'ML 17 kap 24 § (2023:200) räknar upp sjutton punkter. De elva första gäller alltid: datum, ett unikt löpnummer ur en eller flera serier, säljarens momsnummer, köparens momsnummer när köparen betalar momsen (omvänd betalningsskyldighet eller handel inom EU), namn och adress på båda parter, vad som levererats och i vilken mängd, datum för leverans eller förskott när det inte är samma som fakturadatum, underlag per skattesats med enhetspris utan moms, skattesats och momsbelopp. Punkt 12–17 används när de passar: självfakturering, ett undantag från skatt, omvänd betalningsskyldighet, vinstmarginalbeskattning och nya transportmedel. Upp till 4000 kr inklusive moms räcker en förenklad faktura (17 kap 26 §).',
    },
    {
      q: 'Hur bokför man en faktura med ROT eller RUT?',
      a: 'Enligt fakturamodellen redovisar företaget hela försäljningen som intäkt på 30xx och tar upp utgående moms på hela beloppet. Kunden betalar för arbetet med avdrag för sin skattereduktion, och reduktionen bokas som en fordran på 1513 tills Skatteverket har betalat. Skillen visar konteringen, fakturans uppgifter och gränserna: ROT är 30 % under 2026 (50 % för betalningar mellan 12 maj och 31 december 2025) och högst 50,000 kr för varje person och år, RUT är 50 %, och ROT och RUT får tillsammans bli högst 75,000 kr.',
    },
    {
      q: 'När är det omvänd betalningsskyldighet?',
      a: 'Vanligast är tre fall: byggtjänster till en köpare som själv säljer byggtjänster mer än tillfälligt (ML 16 kap 13 §), tjänster till företag i andra EU-länder enligt huvudregeln, och bärbara datorer, surfplattor, spelkonsoler, mobiltelefoner och integrerade kretsar när fakturans underlag är över 100,000 kr (16 kap 16 §). Då ska fakturan sakna moms och i stället ha texten Omvänd betalningsskyldighet och köparens momsregistreringsnummer. Skillen ger rätt text för varje fall.',
    },
  ],
} satisfies EntryBody

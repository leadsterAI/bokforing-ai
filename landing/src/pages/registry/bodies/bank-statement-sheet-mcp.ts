import type { EntryBody } from '../types'

export default {
  tldr: 'En MCP-server som gör kontoutdrag i PDF till transaktioner och samtidigt säger om siffrorna stämmer, kontrollerat mot utdragets eget löpande saldo eller, om det saknas, mot dess summor. Stämmer siffrorna inte lämnas inga rader ut, om inte en agent uttryckligen begär dem. Den är tänkt som steget före bankimporten: CSV-filen den ger läses in under Bankfil i bokföring.ai.',
  md: `## Vad den gör

Ge servern sökvägen till ett kontoutdrag i PDF, så får du tillbaka transaktionerna och en dom över om siffrorna stämmer. Det sker i ett enda anrop, där uppladdningen, avstämningen, raderna och eventuella filer kommer i samma svar.

Att läsa ut raderna är inte det svåra. Det som räknas är att du får veta när läsningen har gått fel, innan raderna används. Saknas en rad ser summorna fortfarande trovärdiga ut, och misstaget upptäcks långt senare.

## Avstämningen

Kontrollen görs på ett av två sätt, beroende på hur utdraget ser ut:

| Metod | När | Vad som kontrolleras |
|---|---|---|
| \`balance-continuity\` | Utdraget har ett löpande saldo | Varje par av rader som följer på varandra prövas: saldot plus beloppet ska ge föregående saldo. Minst 99 procent av paren ska gå ihop. |
| \`control-total\` | Utdraget saknar saldo per rad | Summan av raderna jämförs med utdragets egna summor: ingående saldo, insättningar, uttag och utgående saldo. |

Domen avser **hela filen**, inte en rad i taget. Varje rad i MCP-svaret har filens dom med sig, så den finns kvar även om en agent sedan delar upp raderna. Raderna bär alltså filens dom vidare; de har inte prövats var för sig.

Domen finns dock bara i svaret från MCP-servern. I en fil har raderna ingen sådan markering, och när filen läses in i bokföring.ai följer domen inte med. Titta därför på domen innan du läser in filen, för i bokföringen syns den inte i efterhand.

Stämmer siffrorna inte blir \`transactions\` null. Raderna är inte borta, men en agent får dem bara genom att uttryckligen skicka \`include_unverified_rows\`, och det står då i transkriptet. Så är det gjort med avsikt: en agent som bara för vidare det den får ska inte av misstag kunna föra vidare okontrollerade rader.

Författarens referensutdrag från Handelsbanken är 16 sidor långt, och där stämmer alla 742 kontroller av 742. Det är resultatet för ett enda utdrag och inget mått på träffsäkerhet, och Handelsbanken är den enda bank som författaren har publicerat en siffra för.

## Installera

Servern körs över stdio och behöver Node 20 eller nyare.

\`\`\`json
{
  "mcpServers": {
    "bank-statement-sheet": {
      "command": "npx",
      "args": ["-y", "bank-statement-sheet-mcp"],
      "env": {
        "BSS_API_KEY": "bss_live_..."
      }
    }
  }
}
\`\`\`

\`BSS_API_KEY\` kan utelämnas, och då används gratisnivån, som räcker för att prova allt. Nycklar skapas på bankstatementsheet.com/dashboard.

Det finns också ett inbyggt, påhittat utdrag att prova med, så att du slipper skicka in riktiga bankuppgifter: sätt \`use_demo_statement\` till true.

## Verktygen

| Verktyg | Vad det gör |
|---|---|
| \`convert_bank_statement\` | Tar en PDF och ger dom, rader och, om du vill, filer i samma anrop. |
| \`export_conversion\` | Gör en fil i ett annat format av en konvertering som redan är gjord. |
| \`check_account_status\` | Talar om vilken nivå och vilken kvot anropen faktiskt räknas mot. |

\`check_account_status\` är till för ett särskilt fel. Är nyckeln felstavad används tjänsten tyst som anonym, och allt ser ut att fungera tills kvoten plötsligt tar slut. Anropa den därför en gång i början av varje session.

## Så använder du den med bokföring.ai i dag

För hand, och det är bäst att säga det rakt ut:

1. Konvertera utdraget och be om CSV med semikolon som avgränsare och komma som decimaltecken. Enligt författaren tar svenska bankimporter emot det formatet utan varningar.
2. Läs domen. Är den \`unverified\` hoppar du över importen.
3. Läs in CSV-filen i bokföring.ai under Bokföring › Import och flytt › Bankfil.
4. Bokför sedan raderna på vanligt sätt.

I steg 3 är det alltså du som flyttar filen mellan två tjänster, och mer än så är integrationen inte i dag.

## Vad den inte gör

- **Inget skrivs till bokföring.ai.** Den använder inga av våra verktyg, har inga behörigheter hos oss och lägger inte upp några förslag. Någon kedja som bokför raderna direkt finns inte.
- **Konverteringen görs hos tjänsten.** MCP-servern på din dator är bara en tunn HTTP-klient under MIT-licens som pratar över stdio. PDF-filen skickas till ett API i EU, och själva motorn finns kvar där.
- **Inga adresser på webben.** Servern läser bara filer på din dator, och bara i en katalog som du har tillåtit. Då kan inte en agent som har lurats med promptinjektion få den att skicka iväg godtyckliga filer från disken.
- **Varken SIE eller camt.053.** Utdata finns som Excel, CSV, JSON, OFX och en CSV anpassad för Fortnox. Från PDF direkt till camt.053 hade varit en bättre väg in än CSV, inte minst för utländska banker, men det finns inte.

## En ärlig begränsning

Version 0.1.0 kom ut den 8 augusti 2026. Författaren har kontrollerat den mot tjänstens egen produktion, men den har ännu inga externa användare. Beskrivningen här bygger på författarens egen, och vi har inte läst koden. Ser du något som är fel vill författaren veta det. Det är själva skälet till att domen ligger i svaret och inte i reklamen.`,
  faq: [
    {
      q: 'Vad skiljer den från en vanlig PDF-extraktion?',
      a: 'Den kontrollerar sitt eget resultat. Har utdraget ett löpande saldo prövas varje par av rader som följer på varandra: saldot plus beloppet ska ge föregående saldo. Utan saldo jämförs summan av raderna med utdragets egna kontosummor. Domen kommer med i svaret, och klarar filen inte gränsen lämnas inga rader ut.',
    },
    {
      q: 'Kan den ändra något i bokföring.ai?',
      a: 'Nej. Den använder inga av våra verktyg och har inga behörigheter hos oss. Det enda den lämnar är en fil, och den läser du själv in under Import och flytt › Bankfil. Det finns ingen kedja som bokför raderna åt dig.',
    },
    {
      q: 'Vart tar min PDF vägen?',
      a: 'Enligt författaren skickas den krypterat (HTTPS) till Bank Statement Sheets API, som körs i EU, och behandlas där i minnet. Uppgifterna om uppladdningen tas bort inom 24 timmar, och transaktionerna lagras inte permanent. Vill du att en fil aldrig lämnar datorn får du låta bli att skicka in den.',
    },
    {
      q: 'Vad kostar den?',
      a: 'Utan API-nyckel gäller gratisnivån, med 5 konverteringar i månaden till Excel och CSV. Med en nyckel följer du planen och den dagliga sidgränsen för kontot som nyckeln hör till. Nycklar skapas på bankstatementsheet.com/dashboard.',
    },
    {
      q: 'Hur ser jag att filen kom in rätt i bokföring.ai?',
      a: 'Innan något läses in visar sista steget under Bankfil hur många transaktioner filen har, vilken period de gäller, summan av inkomster och utgifter och hur många rader som hoppades över. Känner importen inte igen formatet väljer du först avgränsare, decimaltecken och vilka kolumner som är datum, beskrivning och belopp. Jämför siffrorna med utdraget och domen innan du importerar.',
    },
  ],
} satisfies EntryBody

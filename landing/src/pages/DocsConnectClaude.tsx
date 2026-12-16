// Connect Claude (and other MCP clients) to the bookkeeping. URL, parameters,
// consent choices and the approval model come from the app's MCP server.
import { DocsLayout, H1, Lead, H2, H3, P, C, B, A, UL, OL, CodeBlock, Note, useHashTarget, API_HOST } from './DocsApi'
import { BRAND } from '../ui'
import { CLAUDE_ADD } from '../brand'

const MCP_URL = `${API_HOST}/api/extensions/ext/mcp-server/mcp?tool_namespace=bokforing`
const CONNECTOR_URL = `${MCP_URL}&client=claude-connector&auth=required`
// Claude's add-connector dialog with our server filled in, or, while the app does not answer yet,
// the stand-in's Koppla en agent page, so the button never hands Claude an address it cannot reach.
const CLAUDE_LINK = CLAUDE_ADD

const PROMPTS = [
  {
    q: 'Visa mina okonterade banktransaktioner och föreslå konton.',
    a: 'Claude hämtar raderna som saknar kontering, tar fram ett förslag per rad och går igenom dem med dig. Säger du ja till ett förslag blir det ett väntande godkännande. Inget bokförs förrän du bekräftar.',
  },
  {
    q: 'Vilka fakturor är förfallna?',
    a: 'Claude läser kundreskontran och listar obetalda kundfakturor, med hur många dagar de är försenade.',
  },
  {
    q: 'Räkna fram momsen för kvartalet och säg om jag kan stänga det.',
    a: 'Claude räknar fram rutorna i momsdeklarationen och letar sedan efter det som stoppar en stängning: okonterade rader, leverantörsfakturor som inte attesterats och kostnader som saknar kvitto. Svaret säger om perioden är redo att stängas.',
  },
]

export default function DocsConnectClaude() {
  useHashTarget()
  return (
    <DocsLayout>
      <H1>Koppla Claude</H1>
      <Lead>
        Prata med bokföringen. Koppla {BRAND.name} till Claude, i claude.ai, Claude Desktop eller Claude Code, och ställ frågor, kontera och ta fram momsen med vanliga ord. Varje skrivning väntar ändå på ditt godkännande.
      </Lead>
      <P>
        {BRAND.name} har en <B>MCP-server</B> som ger varje MCP-klient tillgång till hela bokföringen, med fler än 200 verktyg. Adressen är:
      </P>
      <CodeBlock code={MCP_URL} />
      <P>
        Det finns tre sätt att koppla in, beroende på klient. Alla tre når samma verktyg och fungerar på samma sätt. Läsverktyg svarar direkt. Skrivverktyg, som att kontera, markera betald, skapa ett verifikat eller köra bokslut, <B>lägger upp ett väntande godkännande</B>. Det godkänner du i appen under <B>Att göra › Att godkänna</B> (<B>/pending</B>), eller i chatten om du bockade i <B>Godkänn</B> när du kopplade in. Först då bokförs något.
      </P>

      <H2 id="vag-a">Väg A: claude.ai eller Claude Desktop, ett klick</H2>
      <a
        href={CLAUDE_LINK}
        className="press mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-medium text-white transition hover:bg-ink/85"
      >
        Koppla {BRAND.name} till Claude
        <span aria-hidden>→</span>
      </a>
      <P>
        Länken öppnar claude.ai med namn och adress ifyllda. Du ser över dem och bekräftar. Länken fyller bara i rutan och ger ingen åtkomst i sig. Det finns ingen API-nyckel att hålla reda på.
      </P>
      <P>
        <B>Du behöver inget konto hos oss än.</B> När kopplingen läggs till öppnas inloggningen direkt, och den som är ny skapar sitt konto där, med e-post och lösenord, och tvåstegsverifiering om du vill.
      </P>
      <Note>
        <B>Claude Team eller Enterprise?</B> Där är det bara organisationens ägare som lägger till kopplingar, och länken fungerar inte för andra medlemmar. Har en ägare redan lagt till {BRAND.name}: öppna Customize › Connectors i Claude, välj {BRAND.name} och klicka på Connect. Var och en loggar in med sitt eget konto, så flera personer i samma bolag kan vara inkopplade samtidigt.
      </Note>

      <H3 id="behorigheter">Allt utom Godkänn är förvalt</H3>
      <P>
        På sidan där du ger åtkomst är allt förvalt utom <B>Godkänn</B>. Ett klick ger alltså Claude rätt att läsa och skriva, medan det sista godkännandet stannar hos dig.
      </P>
      <UL>
        <li>
          Vill du bara låta Claude läsa fäller du ut <B>Behörigheter</B> och väljer <B>Endast läs</B>. Claude kan då lista fakturor, läsa rapporter och räkna moms. Så kan en granskare koppla in läsande medan du har en egen koppling som får skriva.
        </li>
        <li>
          Bocka i <B>Godkänn</B> bara om Claude ska få godkänna sina egna förslag i chatten.
        </li>
        <li>
          Oavsett behörigheter lägger skrivverktygen bara upp ett väntande godkännande. Det gäller att skapa en faktura, kontera, bokföra verifikat och köra bokslut.
        </li>
        <li>
          Du tar bort åtkomsten under <B>Agenter › Koppla en agent</B> (<C>/settings/api</C>).
        </li>
      </UL>

      <H3 id="efter-klicket">Det här händer efter klicket</H3>
      <P>Resten sker hos Claude, i den här ordningen:</P>
      <OL>
        <li>
          <B>Rutan för kopplingen.</B> claude.ai öppnar <B>Add custom connector</B> med namn och adress ifyllda. Kontrollera adressen och gå vidare. Rutan ser själv att servern kräver inloggning och att Claude kan registrera sig automatiskt. Behåll det och klicka på <B>Add</B>. Claude Desktop visar samma ruta under Settings › Connectors.
        </li>
        <li>
          <B>Inloggningen öppnas.</B> claude.ai ber dig koppla in och öppnar vår inloggning, med e-post och lösenord, och tvåstegsverifiering om du vill. Sedan kommer sidan där du ger åtkomst. Den visar ditt bolag med allt utom <B>Godkänn</B> förvalt. Har du flera bolag visas alla, med det du har öppet i appen först. För varje bolag väljer du <B>Läsa och skriva</B>, <B>Bara läsa</B> eller <B>Ingen åtkomst</B>. Godkänn, så står kopplingen som klar och verktygen listas.
        </li>
        <li>
          <B>Ställ din första fråga</B>, till exempel ”Vilket bolag är jag kopplad till?”. Från och med nu gäller varje fråga det bolaget, och skrivningar väntar under <B>/pending</B> tills du bekräftar.
        </li>
      </OL>
      <P>
        Inloggad, men Claude säger ändå att servern inte svarar? Fråga en gång till i samma chatt. Hjälper inte det: öppna Settings › Connectors, ta bort kopplingen och lägg till den igen från länken ovan, med inloggning påslagen.
      </P>

      <H3 id="for-hand">Lägga till den för hand</H3>
      <P>
        Öppna <B>claude.ai</B> (Settings › Connectors) eller <B>Claude Desktop</B> (Settings › Connectors), välj <B>Add custom connector</B> och klistra in:
      </P>
      <CodeBlock code={CONNECTOR_URL} />
      <P>
        Behåll båda parametrarna. <C>auth=required</C> gör att rutan ser att servern kräver inloggning. Utan den svarar servern på ett anonymt anrop, rutan föreslår att ingen inloggning behövs, och en koppling som läggs till så öppnar aldrig inloggningen. Klistrar du ändå in adressen utan parametrar väljer du själv att inloggning alltid krävs. <C>client=claude-connector</C> används bara för statistik.
      </P>

      <H2 id="vag-b">Väg B: Claude Code och Cursor</H2>
      <P>Bäst i terminalen. Ett kommando lägger till kopplingen i Claude Code:</P>
      <CodeBlock
        label="bash"
        code={`claude mcp add --transport http bokforing \\
  "${MCP_URL}&client=claude-code"`}
      />
      <P>
        Kör sedan <C>/mcp</C> i Claude Code och logga in. Det är samma sida för att ge åtkomst som i väg A.
      </P>
      <P>
        <B>Cursor</B> läser inte <C>claude mcp add</C>. Lägg i stället servern i <C>~/.cursor/mcp.json</C> för alla projekt, eller i <C>.cursor/mcp.json</C> för ett projekt:
      </P>
      <CodeBlock
        label="json"
        code={`{
  "mcpServers": {
    "bokforing": {
      "url": "${MCP_URL}&client=cursor"
    }
  }
}`}
      />

      <H2 id="vag-c">Väg C: med en API-nyckel</H2>
      <P>
        Bäst när du hellre använder en nyckel som gäller länge än loggar in, till exempel i skript, i en egen agent eller på en server. MCP-servern tar samma nyckel som REST-API:t, som bearer-token.
      </P>
      <OL>
        <li>
          Skapa en nyckel i appen under <B>Agenter › Koppla en agent</B> (<C>/settings/api</C>). En <B>testnyckel</B>, med <C>test_</C> i nyckeln, läser ditt riktiga bolag men skriver aldrig. En skrivning som går att provköra körs som dry-run, och en som inte går att provköra nekas. Det gör den säker medan du provar. Byt till en skarp nyckel när skrivningarna ska gälla.
        </li>
        <li>
          Skicka nyckeln i huvudet <C>Authorization</C>. I Claude Code:
          <CodeBlock
            label="bash"
            code={`claude mcp add --transport http bokforing \\
  "${MCP_URL}&client=claude-code" \\
  --header "Authorization: Bearer $API_KEY"`}
          />
          I Cursor:
          <CodeBlock
            label="json"
            code={`{
  "mcpServers": {
    "bokforing": {
      "url": "${MCP_URL}&client=cursor",
      "headers": { "Authorization": "Bearer \${env:API_KEY}" }
    }
  }
}`}
          />
        </li>
        <li>
          Nyckelns behörigheter styr exakt vilka verktyg som går att anropa. En nyckel utan skrivbehörighet kan läsa rapporter och huvudbok, men kan inte lägga upp en bokföring.
        </li>
      </OL>
      <P>
        claude.ai och Claude Desktop skickar inga egna huvuden till en koppling. Där använder du väg A.
      </P>

      <H2 id="flera-bolag">Flera bolag, en koppling</H2>
      <P>
        Kopplingen gäller dig, inte ett bolag. En inloggning eller en nyckel når alla bolag du är medlem i. Claude kan lista dem och ser vilket som är förvalt när en fråga inte nämner något bolag. Varje svar från ett verktyg börjar med vilket bolag det gäller, så du ser alltid vems bokföring svaret kommer från.
      </P>
      <UL>
        <li>
          <B>Alla på en gång.</B> Claude kan ta fram en rad per bolag, med okonterat, inkorg, nästa deadline och senaste verifikat, och kan köra samma läsning i varje bolag och sammanfatta. En byrå kan låta det gälla alla klienter teamet arbetar med.
        </li>
        <li>
          <B>Skrivningar i flera bolag</B> blir ett väntande godkännande per bolag, samlade i en grupp. Låg och medelhög risk kan godkännas tillsammans. Hög risk godkänns en i taget.
        </li>
        <li>
          <B>Begränsa nyckeln.</B> När du skapar en nyckel eller kopplar in kan du begränsa den till några av dina bolag. Då når den aldrig de andra, hur frågan än ställs. För varje bolag väljer du också läsa och skriva eller bara läsa. I ett bolag med bara läsa kan agenten läsa allt men ändra ingenting, vilka behörigheter nyckeln än har.
        </li>
        <li>
          <B>Lås kopplingen till ett bolag</B> genom att lägga till <C>{'?company=<bolagets id>'}</C> på adressen. Då försvinner bytet av bolag helt, varje anrop gäller det bolaget, och ett anrop som nämner ett annat bolag nekas.
        </li>
      </UL>

      <H2 id="prova">Prova de här</H2>
      <P>
        Alla tre läser bara och är säkra att köra mot ditt riktiga bolag. Med en testnyckel kan ingenting bokföras alls. De går igenom hela läsvägen utan att något bokförs.
      </P>
      <ol className="mt-5 space-y-3">
        {PROMPTS.map((p, i) => (
          <li key={p.q} className="rounded-xl border border-line bg-white px-5 py-4">
            <p className="flex items-baseline gap-3">
              <span className="font-mono text-[12px] text-muted">{i + 1}</span>
              <span className="serif text-[18px] leading-snug text-ink">”{p.q}”</span>
            </p>
            <p className="mt-2 pl-6 text-[14.5px] leading-[1.65] text-ink-2">{p.a}</p>
          </li>
        ))}
      </ol>

      <H2 id="granskning">Granska kopplingen på tio minuter</H2>
      <P>
        Ett snabbt varv från början till slut, så att du vet att kopplingen fungerar innan du litar på den med riktig data. Ta stegen i ordning. Varje steg säger vad du gör och vad du ska se.
      </P>
      <OL>
        <li>
          <B>Koppla in.</B> Använd väg A eller B med förvalda behörigheter. En koppling som bara läser, eller en testnyckel, klarar steg 2 till 5 men inte skrivningen i steg 6. → Claude listar verktygen.
        </li>
        <li>
          <B>Kontrollera bolaget.</B> Fråga <em>”Vilket bolag är jag kopplad till?”</em> → Claude nämner bolaget som nyckeln eller åtkomsten gäller.
        </li>
        <li>
          <B>Kör fråga 1</B> (<em>okonterat och förslag</em>). → En lista med okonterade rader och förslag på konton. Inget bokförs.
        </li>
        <li>
          <B>Kör fråga 2</B> (<em>förfallna fakturor</em>). → Förfallna kundfakturor med antal dagar, om bolaget har några.
        </li>
        <li>
          <B>Kör fråga 3</B> (<em>momsen och om perioden kan stängas</em>). → Rutorna i momsdeklarationen och en lista med det som stoppar en stängning, om något gör det.
        </li>
        <li>
          <B>Testa en skrivning.</B> Be Claude kontera en transaktion. → Claude lägger upp ett väntande godkännande och säger var det väntar. Inget bokförs förrän du godkänner under <B>/pending</B>, eller i chatten om kopplingen har <B>Godkänn</B>.
        </li>
      </OL>
      <P>Stämmer varje steg är kopplingen rätt gjord och godkännandet fungerar som det ska.</P>

      <H2 id="support">Support</H2>
      <P>
        Kommer du inte in, eller stoppas du av något du inte väntat dig? Använd supportformuläret i appen under <B>/help</B>. Det går direkt till oss med ditt bolag bifogat. Skriv vilken klient du använder (claude.ai, Desktop eller Code), vilken väg du tog (A, B eller C) och vad felmeddelandet sa.
      </P>
      <P>
        Mer om nycklar och behörigheter finns under <A href="/docs/api#autentisering">Autentisering</A>. Varje felkod står i <A href="/docs/api/errors">felkoderna</A>.
      </P>
    </DocsLayout>
  )
}

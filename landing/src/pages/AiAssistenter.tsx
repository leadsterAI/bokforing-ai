import { useState } from 'react'
import { Link, BRAND, appLink, StartButton, Container, Faq, FinalCta, copyText, SectionHead, Pil } from '../ui'
import { MCP_URL, CLAUDE_ADD } from '../brand'
import { Glyph, type GlyphName } from '../glyphs'

// Each assistant and way to connect has a small drawing of its own (glyphs.tsx), never a letter.
const MARKS: Record<string, GlyphName> = {
  Claude: 'claude',
  ChatGPT: 'chatgpt',
  Gemini: 'gemini',
  Grok: 'grok',
  'Copilot Studio': 'copilotStudio',
  'Claude Code': 'claudeCode',
  Codex: 'codex',
  Cursor: 'cursor',
  'Andra kodagenter': 'codeWindow',
  'Microsoft 365 Copilot': 'microsoftCopilot',
  'Le Chat': 'leChat',
  Perplexity: 'perplexity',
  'GitHub Copilot': 'githubCopilot',
  'Gemini CLI och Antigravity': 'terminal',
  'Devin Desktop': 'codeWindow',
  Zed: 'codeWindow',
  Cline: 'codeWindow',
  Goose: 'terminal',
  Amp: 'terminal',
  OpenCode: 'terminal',
  Kiro: 'codeWindow',
  'Junie och JetBrains AI': 'codeWindow',
  'Kimi Code': 'terminal',
  Warp: 'terminal',
  'Qwen Code': 'terminal',
  Zapier: 'webhook',
  Raycast: 'app',
  'Notion AI': 'app',
  Lovable: 'app',
  'Replit Agent': 'codeWindow',
  v0: 'app',
  'Claude Agent SDK': 'sdk',
  'OpenAI Agents SDK': 'sdk',
  'Vercel AI SDK': 'sdk',
  LangChain: 'sdk',
  Mastra: 'sdk',
  CrewAI: 'sdk',
  'Pydantic AI': 'sdk',
  'Google ADK': 'sdk',
  'LM Studio': 'app',
  Poke: 'poke',
  Muse: 'muse',
  dots: 'dots',
  Kommandoraden: 'terminal',
  n8n: 'n8n',
  Make: 'make',
  Webhooks: 'webhook',
  'Agent-SDK:er': 'sdk',
  'Egen kod': 'code',
  'Egen app': 'app',
  'Med MCP': 'mcp',
  'Bara mejl': 'mail',
  Manus: 'manus',
  OpenClaw: 'openclaw',
  'Hermes Agent': 'hermes',
  Letta: 'letta',
}

/** Small square mark, the same shape as the tiles in the home page hero. */
function Mark({ name, size = 28 }: { name: string; size?: number }) {
  return <Glyph name={MARKS[name] ?? 'agent'} size={size} radius={size > 26 ? 8 : 6} />
}

/** Section head as on the sub pages: eyebrow and heading to the left, one sentence to the right. */
// Section heads as theirs (SektionHuvud): the title at most 20ch, the line beside it from 900 px.
const Head = SectionHead

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-[#efece7] px-1.5 py-0.5 font-mono text-[12.5px] text-ink [overflow-wrap:anywhere]">{children}</code>
}

// The two tables on this page are plain rows on hairlines, 15 px, with no card around them.
// Under 700 px a row is a block: the first cell on top, the others under it, 6 px apart.
const TAB = {
  wrap: 'mt-10 overflow-x-auto',
  table: 'w-full border-collapse text-left text-[15px] leading-[1.5] min-[700px]:min-w-[640px]',
  head: 'max-[699px]:sr-only',
  hcell: 'border-b border-[rgb(26_20_16/0.18)] py-4 pr-5 align-top text-[13px] font-medium text-muted',
  row: 'max-[699px]:block max-[699px]:border-b max-[699px]:border-line max-[699px]:py-4',
  cell: 'border-b border-line py-4 pr-5 align-top max-[699px]:block max-[699px]:border-b-0 max-[699px]:p-0',
  next: 'max-[699px]:mt-1.5',
}

function CellCode({ children }: { children: React.ReactNode }) {
  return <code className="rounded-[5px] bg-[rgb(26_20_16/0.06)] px-[5px] py-px font-mono text-[0.88em] [overflow-wrap:anywhere]">{children}</code>
}

function CopyLine({ value }: { value: string }) {
  const [done, setDone] = useState(false)
  return (
    <div className="flex items-stretch overflow-hidden rounded-[14px] border border-line bg-white">
      {/* Where the line is too short the address wraps, so all of it shows, as theirs on a phone. */}
      <pre tabIndex={0} className="min-w-0 flex-1 overflow-x-auto px-5 py-4 text-[14px] leading-[1.6] text-ink whitespace-pre-wrap break-all">
        <code className="font-mono text-[0.88em]">{value}</code>
      </pre>
      <button
        type="button"
        onClick={() => {
          copyText(value).then((ok) => {
            if (!ok) return
            setDone(true)
            setTimeout(() => setDone(false), 1600)
          })
        }}
        className="shrink-0 border-l border-line px-4 text-[13px] font-medium text-ink transition hover:bg-[#f6f5f3]"
      >
        {done ? 'Kopierad' : 'Kopiera'}
      </button>
    </div>
  )
}

const HERO_LOGOS = ['Claude', 'ChatGPT', 'Gemini', 'Claude Code', 'Codex', 'Cursor', 'GitHub Copilot', 'Microsoft 365 Copilot', 'Le Chat', 'Perplexity', 'Grok', 'Poke', 'n8n', 'Make']

function Hero() {
  return (
    <Container className="pt-16 text-center md:pt-20 lg:pt-28">
      <h1 className="serif mx-auto max-w-[16ch] h-display-xxl text-balance">
        Assistenten bokför. Du säger ja.
      </h1>
      <p className="mx-auto mt-6 max-w-[600px] text-[18px] leading-[1.55] text-muted">
        Koppla Claude till {BRAND.name} med en länk. Den går igenom banken, frågar när den är osäker och lägger resten som förslag.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <a
          href={CLAUDE_ADD}
          className="press ring-ui inline-flex h-11 items-center gap-2 rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)]"
        >
          <span className="grid h-4 w-4 place-items-center rounded-[4px] bg-[#d97757] text-[10px] text-white">✳</span>
          Anslut Claude
        </a>
        <a
          href={appLink('/register')}
          className="press ring-ui inline-flex h-11 items-center rounded-md bg-white px-[18px] text-[14px] font-medium text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]"
        >
          Kom igång gratis
        </a>
      </div>
      <ul aria-label="Några av assistenterna" className="mx-auto mt-11 flex max-w-[640px] flex-wrap justify-center gap-2.5">
        {HERO_LOGOS.map((n) => (
          <li
            key={n}
            title={n}
            className="grid h-[52px] w-[52px] place-items-center rounded-[14px] bg-white shadow-[0_0_0_1px_rgb(26_20_16/0.07),0_8px_18px_-12px_rgb(26_20_16/0.5)] transition-transform duration-200 hover:-translate-y-0.5"
          >
            <span className="sr-only">{n}</span>
            <Mark name={n} size={34} />
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[14px] text-muted">Här är några av dem. Klarar assistenten MCP eller ett API-anrop, så fungerar den.</p>
    </Container>
  )
}

function InShort() {
  return (
    <Container className="pt-16">
      {/* As theirs: 18 px corners, 26/30/28 padding, the text in ink at 20 px (18 below 900 px). */}
      <div className="mx-auto max-w-[860px] rounded-[18px] border border-line bg-[#fbfaf8] px-[30px] pb-7 pt-[26px] text-[18px] leading-[1.55] text-ink min-[900px]:text-[20px]">
        <p>
          {BRAND.name} har en öppen MCP-server, ett REST-API och ett terminalkommando. Kan assistenten anropa verktyg, kan den läsa och arbeta i bolagets
          huvudbok. Ändringar blir förslag som du godkänner. Kopplingen ingår i alla abonnemang.
        </p>
      </div>
    </Container>
  )
}

const WAYS: [string, string, React.ReactNode][] = [
  ['MCP med inloggning', 'Claude, ChatGPT, Gemini, Grok och andra som kan lägga till en egen server', 'Lägg in adressen och logga in med ditt konto. Ingen nyckel behövs.'],
  [
    'MCP med API-nyckel',
    'Klienter utan inloggning via OAuth, eller som bara kör lokala servrar',
    <>
      Skapa en nyckel under Agenter › Koppla en agent. Skicka den som <CellCode>Authorization: Bearer</CellCode>, eller kör den lokala brygga som appen visar.
    </>,
  ],
  ['Kommandoraden', 'Kodagenter som arbetar i en terminal', 'Samma verktyg som kommandon, med samma behörigheter. Logga in en gång, sen kör agenten.'],
  ['REST-API', 'Automatiseringar och egen kod', 'Ett versionerat API med OpenAPI-beskrivning och webhooks.'],
  ['Inkorgen', 'Assistenter som bara kan skicka mejl', 'Kvitton och fakturor till bolagets inkorgsadress hamnar i Underlag och väntar på bokföring.'],
]

function Ways() {
  return (
    <section className="pt-36 lg:pt-44">
      <Container>
        <Head eyebrow="Vägarna in" title="Fem sätt att ansluta." side="Samma huvudbok och samma behörigheter, vilken väg du än tar." id="vagar" />
        <div className={TAB.wrap}>
          <table className={TAB.table}>
            <thead className={TAB.head}>
              <tr>
                <th scope="col" className={TAB.hcell}>Väg</th>
                <th scope="col" className={TAB.hcell}>Passar för</th>
                <th scope="col" className={TAB.hcell}>Så går det till</th>
              </tr>
            </thead>
            <tbody>
              {WAYS.map(([a, b, c]) => (
                <tr key={a} className={TAB.row}>
                  <th scope="row" className={`${TAB.cell} font-medium text-ink min-[700px]:whitespace-nowrap`}>{a}</th>
                  <td className={`${TAB.cell} ${TAB.next} text-ink-2`}>{b}</td>
                  <td className={`${TAB.cell} ${TAB.next} text-ink-2`}>{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mb-2.5 mt-7 text-[14px] text-muted">MCP-serverns adress</p>
        <CopyLine value={MCP_URL} />
        <p className="mt-6 text-[15px] leading-[1.6] text-ink-2">
          Stegen för varje klient står i{' '}
          <Link href="/docs/api/connect-claude" className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
            guiden för att ansluta
          </Link>{' '}
          och i{' '}
          <Link href="/docs/api" className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
            API-dokumentationen
          </Link>
          .
        </p>
      </Container>
    </section>
  )
}

type Assistant = { name: string; via: string; text: React.ReactNode }
type Group = { id: string; name: string; text: string[]; link?: [string, string]; items: Assistant[]; small?: boolean }

const GROUPS: Group[] = [
  {
    id: 'chatt',
    name: 'Chattassistenter',
    text: ['Alla här kopplas in över MCP. Du loggar in med ditt konto, ingen nyckel behövs.'],
    link: ['Guiden för att ansluta', '/docs/api/connect-claude'],
    items: [
      {
        name: 'Claude',
        via: 'MCP',
        text: 'En länk öppnar claude.ai med adressen ifylld. Granska, godkänn och ställ första frågan. Fungerar även i Claude Desktop. I Team och Enterprise lägger ägaren till kopplingen en gång, sen loggar var och en in.',
      },
      {
        name: 'ChatGPT',
        via: 'MCP',
        text: 'Slå på utvecklarläget, skapa en app under Plugins med adressen och logga in när ChatGPT frågar. OpenAI styr vilka abonnemang som får lägga till egna servrar.',
      },
      {
        name: 'Gemini',
        via: 'MCP',
        text: 'Lägg till adressen som custom app under Connected Apps och logga in. Google erbjuder det än så länge bara i USA, på engelska och för personliga konton.',
      },
      {
        name: 'Microsoft 365 Copilot',
        via: 'MCP',
        text: 'Bygg en agent i Copilot Studio och lägg till servern som verktyg, med inloggning eller API-nyckel. Agenten går sedan att använda i Microsoft 365 Copilot.',
      },
      { name: 'Le Chat', via: 'MCP', text: 'Mistrals assistent. Under Connectors lägger du till en egen MCP-koppling med adressen och loggar in.' },
      { name: 'Perplexity', via: 'MCP', text: 'Lägg till adressen som egen koppling under Connectors på perplexity.ai och logga in.' },
      {
        name: 'Grok',
        via: 'MCP',
        text: 'På grok.com väljer du Connectors och en ny custom connector. Klistra in adressen och logga in.',
      },
    ],
  },
  {
    id: 'kod',
    name: 'Kodagenter och kodredigerare',
    text: ['Lägg adressen i agentens MCP-inställningar. Inloggningen öppnas i webbläsaren, eller så skickar du en API-nyckel som Bearer-token.'],
    link: ['Guiden för att ansluta', '/docs/api/connect-claude'],
    items: [
      {
        name: 'Claude Code',
        via: 'MCP',
        text: (
          <>
            Kör <Code>claude mcp add --transport http</Code> med ett namn och adressen. Skriv sedan <Code>/mcp</Code> och godkänn inloggningen.
          </>
        ),
      },
      {
        name: 'Codex',
        via: 'MCP',
        text: (
          <>
            OpenAIs kodagent. Lägg till servern med <Code>codex mcp add</Code> och adressen, och logga in med <Code>codex mcp login</Code>.
          </>
        ),
      },
      {
        name: 'Cursor',
        via: 'MCP',
        text: (
          <>
            Lägg adressen i <Code>~/.cursor/mcp.json</Code> och spara. Cursor öppnar inloggningen själv.
          </>
        ),
      },
      {
        name: 'GitHub Copilot',
        via: 'MCP',
        text: (
          <>
            Agentläget i VS Code läser servrar från <Code>.vscode/mcp.json</Code>. Lägg in adressen, så frågar VS Code efter inloggningen.
          </>
        ),
      },
      {
        name: 'Gemini CLI och Antigravity',
        via: 'MCP',
        text: (
          <>
            Googles kodagenter. Lägg adressen i <Code>~/.gemini/settings.json</Code> eller som <Code>serverUrl</Code> i <Code>mcp_config.json</Code>, och logga in.
          </>
        ),
      },
      {
        name: 'Devin Desktop',
        via: 'MCP',
        text: (
          <>
            Det som hette Windsurf. Lägg in adressen i <Code>~/.codeium/windsurf/<wbr />mcp_config.json</Code>, så loggar du in med OAuth.
          </>
        ),
      },
      { name: 'Zed', via: 'MCP', text: 'Lägg till servern bland MCP-servrarna i agentpanelens inställningar.' },
      { name: 'Cline', via: 'MCP', text: 'Under Remote Servers i Clines MCP-panel lägger du till adressen och loggar in.' },
      {
        name: 'Goose',
        via: 'MCP',
        text: (
          <>
            Lägg till servern som fjärrtillägg, i appen eller med <Code>goose configure</Code>.
          </>
        ),
      },
      {
        name: 'Amp',
        via: 'MCP',
        text: (
          <>
            Kör <Code>amp mcp add</Code> med ett namn och adressen.
          </>
        ),
      },
      {
        name: 'OpenCode',
        via: 'MCP',
        text: (
          <>
            Lägg in servern som <Code>remote</Code> under <Code>mcp</Code> i <Code>opencode.json</Code>.
          </>
        ),
      },
      {
        name: 'Kiro',
        via: 'MCP',
        text: (
          <>
            Lägg adressen i <Code>~/.kiro/settings/mcp.json</Code>.
          </>
        ),
      },
      {
        name: 'Junie och JetBrains AI',
        via: 'MCP',
        text: (
          <>
            Junie läser adressen från <Code>~/.junie/mcp/mcp.json</Code>. I IntelliJ och de andra verktygen ligger den under AI Assistant › Model Context Protocol.
          </>
        ),
      },
      { name: 'Warp', via: 'MCP', text: 'Lägg till servern bland MCP-servrarna i Warps inställningar för AI.' },
      {
        name: 'Qwen Code',
        via: 'MCP',
        text: (
          <>
            Lägg adressen under <Code>mcpServers</Code> i <Code>~/.qwen/settings.json</Code>.
          </>
        ),
      },
      {
        name: 'Kimi Code',
        via: 'MCP',
        text: (
          <>
            Moonshots kodagent. Adressen går i <Code>~/.kimi-code/mcp.json</Code>, och inloggningen startar du med <Code>/mcp-config login</Code>.
          </>
        ),
      },
      {
        name: 'Kommandoraden',
        via: 'CLI',
        text: 'En kommandoradsklient kör samma verktyg från terminalen eller agentens skal. Samma behörigheter och samma godkännanden.',
      },
    ],
  },
  {
    id: 'automation',
    name: 'Automationer och appbyggare',
    text: ['Flöden som går av sig själva. De når bokföringen via MCP med en inloggning, eller via REST-API:t med en API-nyckel.'],
    link: ['API-dokumentationen', '/docs/api'],
    items: [
      { name: 'n8n', via: 'MCP', text: 'Ge en AI-agent i flödet verktygen genom noden MCP Client Tool, eller anropa API:t med en HTTP-nod.' },
      { name: 'Zapier', via: 'API', text: 'Webhooks by Zapier anropar API:t med nyckeln i Authorization-huvudet, och tar emot våra webhooks.' },
      { name: 'Make', via: 'API', text: 'En HTTP-modul med nyckeln i Authorization-huvudet räcker.' },
      { name: 'Raycast', via: 'MCP', text: 'Lägg till servern med kommandot Install Server i Raycast AI.' },
      { name: 'Notion AI', via: 'MCP', text: 'Notions agent tar egna MCP-servrar i Business och Enterprise, när en admin har slagit på det. Välj Add Custom MCP och logga in.' },
      { name: 'Lovable', via: 'MCP', text: 'Lägg till servern under Connectors med Add custom. Lovable läser då bokföringen i chatten, och den färdiga appen når den via REST-API:t.' },
      { name: 'Replit Agent', via: 'MCP', text: 'Under Integrations väljer du Add custom och Add personal MCP server, med adressen. Replit öppnar inloggningen åt dig.' },
      { name: 'v0', via: 'MCP', text: 'Vercels appbyggare. Välj + i chatten, sedan MCPs och Custom MCP, och lägg in adressen med OAuth.' },
      {
        name: 'Webhooks',
        via: 'API',
        text: (
          <>
            Bokföringen säger till när något händer, till exempel när en faktura blir betald.{' '}
            <Link href="/docs/api/webhooks" className="underline decoration-ink/30 underline-offset-4 transition-[text-decoration-color] duration-150 hover:decoration-ink">
              Läs mer
            </Link>
            .
          </>
        ),
      },
    ],
  },
  {
    id: 'egna',
    name: 'Era egna agenter och modeller',
    text: [
      'Bygger du agenten själv har de flesta ramverk en MCP-klient.',
      'Klarar ramverket inte inloggningen, skicka en API-nyckel som Bearer-token.',
    ],
    link: ['För utvecklare', '/utvecklare'],
    items: [
      { name: 'Claude Agent SDK', via: 'MCP', text: 'Lägg till servern under mcpServers som http, med nyckeln i headers.' },
      { name: 'OpenAI Agents SDK', via: 'MCP', text: 'Anslut över Streamable HTTP eller som HostedMCPTool, med nyckeln i ett huvud.' },
      { name: 'Vercel AI SDK', via: 'MCP', text: 'En MCP-klient över HTTP ger modellen verktygen i generateText och streamText.' },
      { name: 'LangChain', via: 'MCP', text: 'MCP-adaptrarna gör servern till vanliga verktyg för en agent i LangChain eller LangGraph.' },
      { name: 'Mastra', via: 'MCP', text: 'Peka MCPClient mot adressen över Streamable HTTP.' },
      { name: 'CrewAI', via: 'MCP', text: 'MCPServerAdapter ger varje agent i teamet verktygen, med nyckeln som huvud.' },
      { name: 'Pydantic AI', via: 'MCP', text: 'Lägg till servern som MCP-server över Streamable HTTP i agentens verktyg.' },
      { name: 'Google ADK', via: 'MCP', text: 'McpToolset med en Streamable HTTP-anslutning till adressen.' },
      { name: 'LM Studio', via: 'MCP', text: 'Kör en öppen modell på din egen dator och lägg till servern i mcp.json.' },
      { name: 'Egen kod', via: 'API', text: 'API:t har en OpenAPI-beskrivning, så du kan ta fram en klient i det språk du vill.' },
      { name: 'Egen app', via: 'OAuth', text: 'Ska andra logga in i din app? Registrera appens callback-adress under Agenter › Koppla en agent.' },
    ],
  },
  {
    id: 'personliga',
    name: 'Personliga assistenter',
    text: [
      'Assistenterna du pratar med i sms, chatt och mejl.',
      'Kan assistenten lägga till en MCP-server når den hela huvudboken. Kan den bara skicka mejl, kan den skicka kvitton och fakturor till bolagets inkorgsadress.',
    ],
    link: ['Så gör du i dots och Muse', '/blog/personlig-agent-som-bokforare'],
    items: [
      { name: 'Muse', via: 'MCP', text: 'Metas personliga agent, i appen, på webben och i WhatsApp. Be den lägga till bokföring.ai som egen koppling och logga in.' },
      { name: 'dots', via: 'MCP', text: 'OpenAI:s personliga agenter i ChatGPT. Lägg till bokföring.ai som app i utvecklarläget och välj den i chatten.' },
      { name: 'Poke', via: 'MCP', text: 'Lägg till adressen som integration, så kan du fråga om bokföringen i sms och chatt.' },
      { name: 'Manus', via: 'MCP', text: 'Den allmänna agenten tar egna MCP-servrar. Lägg till adressen som koppling och logga in.' },
      { name: 'OpenClaw', via: 'MCP', text: 'Assistenten med öppen källkod som du når i dina chattappar. Lägg till servern bland dess MCP-kopplingar.' },
      { name: 'Hermes Agent', via: 'MCP', text: 'Nous Researchs agent med öppen källkod. Lägg till adressen bland MCP-servrarna i dess inställningar.' },
      { name: 'Letta', via: 'MCP', text: 'Agenter med eget minne. Koppla servern som MCP-verktyg till agenten som ska sköta bokföringen.' },
      { name: 'Med MCP', via: 'MCP', text: 'Samma väg som för Claude: adressen, en inloggning och sedan frågor på vanlig svenska.' },
      { name: 'Bara mejl', via: 'Inkorg', text: 'Mejla underlaget till bolagets inkorgsadress. Det hamnar i Underlag och väntar där på bokföring.' },
    ],
  },
]

function Assistants() {
  return (
    <section className="pt-36 lg:pt-44">
      <Container>
        <Head eyebrow="Assistenterna" title="En assistent i taget." side="Så kopplar du in var och en." id="assistenter" />
        <ul className="mt-10 border-t border-line">
          {GROUPS.map((g) => (
            <li key={g.id} id={g.id} className="grid scroll-mt-24 gap-5 border-b border-line py-7 md:grid-cols-[300px_minmax(0,1fr)] md:gap-x-14 md:gap-y-6 md:py-9">
              <div>
                <h3 className="serif text-[22px] leading-[1.2] tracking-[-0.01em]">{g.name}</h3>
                {g.text.map((t) => (
                  <p key={t} className="mt-2.5 text-[15px] leading-[1.55] text-ink-2">
                    {t}
                  </p>
                ))}
                {g.link && (
                  <Link href={g.link[1]} className="mt-4 inline-block text-[14px] font-medium underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
                    {g.link[0]} <Pil />
                  </Link>
                )}
              </div>
              <ul aria-label={g.name} className="grid gap-x-7 gap-y-[22px] min-[1100px]:grid-cols-2">
                {g.items.map((a) => (
                  <li key={a.name} className="grid grid-cols-[44px_minmax(0,1fr)] gap-x-3.5">
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-white shadow-[0_0_0_0.5px_rgb(26_20_16/0.1),0_1px_2px_rgb(26_20_16/0.05)]">
                      <Mark name={a.name} size={30} />
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[15.5px] font-medium leading-[1.3]">
                        {a.name}
                        <span className="rounded-full border border-line bg-white px-[7px] py-px text-[11.5px] font-medium leading-[1.5] text-muted">{a.via}</span>
                      </p>
                      <p className="mt-1 text-[14px] leading-[1.5] text-ink-2">{a.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

const EXAMPLES: [string, string[], string][] = [
  ['Vilka bankrader saknar konto? Ge förslag.', ['list_uncategorized_transactions', 'suggest_categories'], 'Ett förslag på konto och moms för varje rad. Inget bokförs än.'],
  [
    'Lägg kortköpet på 1250 kr för kontorsstolen som förbrukningsinventarier.',
    ['categorize_transaction'],
    '1000 kr på 5410, 250 kr på 2641 och 1250 kr från 1930, när du har godkänt.',
  ],
  ['Vilka kunder har inte betalat?', ['list_invoices'], 'Obetalda fakturor med belopp och förfallodag. Inget ändras.'],
  ['Fakturera Bergs Bygg AB 8000 kr plus moms för november.', ['create_invoice', 'send_invoice'], 'En faktura på 10,000 kr skapas och skickas när du har godkänt.'],
  ['Är kvartalets moms klar att lämna in?', ['vat_close_check', 'get_vat_report'], 'Rutorna i momsdeklarationen och en lista över det som stoppar.'],
  ['Lås november.', ['close_period'], 'Perioden låses när du har godkänt.'],
]

function Examples() {
  return (
    <section className="pt-36 lg:pt-44">
      <Container>
        <Head eyebrow="Exempel" title="Så låter det." side="Du skriver vanlig svenska. Assistenten väljer verktygen." id="exempel" />
        <div className={TAB.wrap}>
          <table className={TAB.table}>
            <thead className={TAB.head}>
              <tr>
                <th scope="col" className={TAB.hcell}>Du skriver</th>
                <th scope="col" className={TAB.hcell}>Assistenten anropar</th>
                <th scope="col" className={TAB.hcell}>Det här händer</th>
              </tr>
            </thead>
            <tbody>
              {EXAMPLES.map(([say, tools, result]) => (
                <tr key={say} className={TAB.row}>
                  <td className={`${TAB.cell} text-ink max-[699px]:font-medium`}>”{say}”</td>
                  <td className={`${TAB.cell} ${TAB.next} text-ink-2`}>
                    {tools.map((t, i) => (
                      <span key={t}>
                        {i > 0 && ', '}
                        <CellCode>{t}</CellCode>
                      </span>
                    ))}
                  </td>
                  <td className={`${TAB.cell} ${TAB.next} text-ink-2`}>{result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Container>
    </section>
  )
}

const RULES: [string, string][] = [
  ['Varje ändring väntar på ditt ja', 'Det assistenten vill ändra väntar under Att godkänna i appen. Vill du kunna godkänna i chatten kryssar du i Godkänn när du ansluter.'],
  ['Bara läsrätt, om du vill', 'Bocka ur skrivrätten när du ansluter.'],
  ['Prova med en testnyckel', 'En testnyckel läser bolaget som vanligt, men varje ändring blir en provkörning. Inget sparas.'],
  ['Stäng av när du vill', 'Kopplingar och nycklar tar du bort under Agenter › Koppla en agent.'],
]

function Approval() {
  return (
    <section className="pt-36 lg:pt-44">
      <Container>
        <Head eyebrow="Godkännandet" title="Assistenten föreslår. Du bokför." id="godkannande" />
        {/* As theirs: two columns from 768 px, a serif heading and no mark. */}
        <ul className="mt-10 grid gap-3 md:grid-cols-2">
          {RULES.map(([t, d]) => (
            <li key={t} className="rounded-[18px] border border-line bg-[#fbfaf8] px-[26px] py-6">
              <h3 className="serif text-[19px] leading-[1.25] text-ink">{t}</h3>
              <p className="mt-1.5 text-[15px] leading-[1.6] text-ink-2">{d}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

function Questions() {
  return (
    <section className="pt-36 lg:pt-44">
      <Container>
        <Head eyebrow="Frågor och svar" title="Vanliga frågor." id="fragor" />
        <div className="mt-8 max-w-[860px] border-t border-line">
          <Faq q="Vilket bokföringsprogram fungerar med Claude och ChatGPT?">
            {BRAND.name}. Det har en öppen MCP-server, så assistenten kan kontera, fakturera, ta fram momsen och stänga månaden. Claude ansluter du med en
            länk. I ChatGPT lägger du in adressen som en egen app. Allt som ska bokföras väntar på ditt ja.
          </Faq>
          <Faq q="Vilken assistent passar bäst?">
            Den du redan använder. Alla når samma verktyg via MCP, med samma behörigheter och samma godkännanden. Claude är enklast att ansluta, där
            räcker en länk.
          </Faq>
          <Faq q="Kan en AI-assistent ta hand om bokföringen?">
            Den kan ta grovjobbet: kontera banken, para ihop kvitton, skapa fakturor och förbereda moms och lön. Det den vill bokföra blir förslag som du
            godkänner. BAS-kontoplanen och bokföringslagens regler ligger i systemet.
          </Faq>
          <Faq q="Måste jag kunna programmera?">
            Nej. I Claude klickar du på en länk och loggar in. I ChatGPT, Gemini och Grok klistrar du in en adress och loggar in. API:t och kommandoraden
            finns för den som vill bygga själv.
          </Faq>
          <Faq q="Kostar det extra att koppla in en assistent?">
            Nej. MCP-servern och API:t ingår i alla abonnemang. Själva assistenten betalar du hos den som gör den, till exempel Anthropic eller OpenAI.
          </Faq>
          <Faq q="Min assistent står inte med. Fungerar den ändå?">
            Troligen. Kan den lägga till en MCP-server når den samma verktyg som Claude. Kan den anropa webbadresser fungerar REST-API:t. Kan den bara
            skicka mejl tar bolagets inkorgsadress emot kvitton och fakturor.
          </Faq>
          <Faq q="Är det säkert att låta en AI arbeta i bokföringen?">
            Du väljer hur mycket den får göra. En koppling kan bara läsa, en testnyckel gör varje anrop till en provkörning, och inget bokförs utan ditt
            godkännande. Kopplingen kan du stänga av när som helst.
          </Faq>
        </div>
      </Container>
    </section>
  )
}

function InEnglish() {
  return (
    <Container className="pt-[88px] lg:pt-28">
      <div className="max-w-[860px] rounded-[18px] border border-line bg-[#fbfaf8] px-[30px] pb-7 pt-[26px]">
        <h2 className="h-display-md text-ink">In English</h2>
        <p className="mt-3.5 text-[16px] leading-[1.6] text-ink-2">
          {BRAND.name} is Swedish accounting software that AI agents can work in. Connect Claude, ChatGPT, Gemini, Grok, Copilot Studio, Cursor or an agent
          of your own over MCP, the REST API or the command line. It can then categorise bank lines, send invoices, prepare the VAT return, run payroll
          and close the month for a Swedish company.
        </p>
        <p className="mt-3.5 text-[16px] leading-[1.6] text-ink-2">
          Every change it wants to make becomes a proposal that a person approves. The MCP server lives at{' '}
          <code className="break-all font-mono text-[0.9em]">{MCP_URL}</code>. Step by step:{' '}
          <Link href="/docs/api/connect-claude" className="underline decoration-ink/30 underline-offset-4 transition-[text-decoration-color] duration-150 hover:decoration-ink">
            connection guide
          </Link>
          .
        </p>
      </div>
    </Container>
  )
}

export default function AiAssistenter() {
  return (
    <main>
      <Hero />
      <InShort />
      <Ways />
      <Assistants />
      <Examples />
      <Approval />
      <Questions />
      <InEnglish />
      <div className="mt-20 lg:mt-28" />
      <FinalCta from="ai-assistenter" />
    </main>
  )
}

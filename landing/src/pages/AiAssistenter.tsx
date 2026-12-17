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



function Hero() {
  return (
    <Container className="pt-16 text-center md:pt-20 lg:pt-28">
      <h1 className="serif mx-auto max-w-[16ch] h-display-xxl text-balance">Bokför med den AI ni redan har.</h1>
      <p className="mx-auto mt-6 max-w-[600px] text-[18px] leading-[1.55] text-muted">
        Claude, ChatGPT eller er egen agent kopplas till {BRAND.name} på några minuter. Det ingår i varje plan, även den som är gratis.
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
          href="#hitta"
          className="press ring-ui inline-flex h-11 items-center rounded-md bg-white px-[18px] text-[14px] font-medium text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]"
        >
          Koppla en annan
        </a>
      </div>
    </Container>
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
      'Kan assistenten lägga till en MCP-server når den hela huvudboken.',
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
    ],
  },
]

// As theirs: the best known first, then the rest A to Z.
const FIRST = ['Claude', 'ChatGPT', 'Gemini', 'Claude Code', 'Codex', 'Cursor', 'GitHub Copilot', 'Microsoft 365 Copilot', 'Le Chat', 'Perplexity', 'Grok', 'Poke', 'Manus', 'OpenClaw', 'n8n']
const rank = (name: string) => (FIRST.includes(name) ? FIRST.indexOf(name) : FIRST.length)
const ALL: Assistant[] = GROUPS.flatMap((g) => g.items).sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, 'sv'))
const slug = (name: string) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function CopyAddress() {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      onClick={() =>
        copyText(MCP_URL).then((ok) => {
          if (!ok) return
          setDone(true)
          setTimeout(() => setDone(false), 1600)
        })
      }
      className="press ring-ui inline-flex h-8 flex-none items-center rounded-md bg-[rgb(28_24_18/0.88)] px-3 text-[13px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)] pointer-coarse:h-10"
    >
      <span aria-live="polite">{done ? 'Kopierad' : 'Kopiera MCP-adressen'}</span>
    </button>
  )
}

// As theirs since 17 Dec: every assistant as a tile; one opens at a time (one details name) across the
// row, with how it connects and the address to copy. The search narrows the tiles by name.
function Find() {
  const [q, setQ] = useState('')
  const term = q.trim().toLowerCase()
  const shown = term ? ALL.filter((a) => a.name.toLowerCase().includes(term)) : ALL
  return (
    <section className="pt-[112px] lg:pt-32">
      <Container>
        <Head title="Hitta er assistent." side="Välj en, så står det hur ni gör." id="hitta" />
        <div className="mt-8">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Sök bland ${ALL.length}`}
            aria-label="Sök efter en assistent"
            className="h-[46px] w-full max-w-[320px] rounded-[11px] border border-[rgb(26_20_16/0.18)] bg-white px-3.5 text-[15px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink max-sm:max-w-none"
          />
          {shown.length === 0 && (
            <div className="mt-3.5">
              <p className="text-[15px] leading-[1.6] text-muted">Ingen träff på ”{q.trim()}”. Klarar assistenten MCP fungerar den ändå, med adressen här.</p>
              <div className="mt-3"><CopyAddress /></div>
            </div>
          )}
          <div className="as-tiles mt-5">
            {shown.map((a) => (
              <details key={a.name} id={slug(a.name)} name="assistent" className="as-tile">
                <summary>
                  <Mark name={a.name} size={32} />
                  <span>{a.name}</span>
                </summary>
                <div className="as-how">
                  <p>{a.text}</p>
                  {a.via === 'MCP' ? (
                    <CopyAddress />
                  ) : (
                    <Link href="/docs/api" className="press ring-ui inline-flex h-8 flex-none items-center rounded-md bg-white px-3 text-[13px] font-medium text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] transition hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)] pointer-coarse:h-10">
                      API-dokumentationen
                    </Link>
                  )}
                </div>
              </details>
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}

function Questions() {
  return (
    <section className="pt-36 lg:pt-44">
      <Container>
        <Head title="Vanliga frågor." id="fragor" />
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
            Troligen. Kan den lägga till en MCP-server når den samma verktyg som Claude. Kan den anropa webbadresser fungerar REST-API:t.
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

// As theirs: a short paragraph in English under the questions, for those who search in English.
function InEnglish() {
  return (
    <Container>
      <p className="mt-9 max-w-[820px] text-[14px] leading-[1.6] text-muted">
        <b className="font-medium text-ink-2">In English:</b> {BRAND.name} is Swedish accounting software that AI agents can work in. Connect Claude, ChatGPT,
        Gemini, Copilot, Cursor or an agent of your own over MCP or the REST API. Every change it wants to make becomes a proposal that a person
        approves. The MCP server lives at <code className="break-all font-mono text-[0.92em] text-ink-2">{MCP_URL}</code>. Step by step:{' '}
        <Link href="/docs/api/connect-claude" className="text-ink underline decoration-ink/35 underline-offset-[3px] transition-[text-decoration-color] duration-150 hover:decoration-ink">
          connection guide
        </Link>
        .
      </p>
    </Container>
  )
}

export default function AiAssistenter() {
  return (
    <main>
      <Hero />
      <Find />
      <Questions />
      <InEnglish />
      <div className="mt-20 lg:mt-28" />
      <FinalCta from="ai-assistenter" />
    </main>
  )
}

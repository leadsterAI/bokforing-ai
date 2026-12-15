// Agenter: Kontext (what a connected agent gets, and what each agent did), Bokföringsregler, and
// Koppla en agent (the MCP address with a working copy button, and the clients that connect).
import { useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { Icon } from '../icons'
import { ACCOUNTS, COMPANY, TODAY } from '../model'
import { balanceAt, useStore, type Books } from '../store'
import { ClaudeConnect, McpBox, accLabel, AccountSelect, VatSelect } from '../dialogs'
import { Badge, Btn, Dialog, Empty, Field, KV, Page, Search, Section, Seg, Table, useQuery, useToast, useKeptHere } from '../ui'
import { dateText, kr, num } from '../format'
import { ProposalCard } from './home'
import { GLYPH_BY_NAME, Glyph } from '../../glyphs'
import { cadenceWord } from '../vatperiods'

/** An agent's own mark (Claude, ChatGPT and the rest), 20 px with 6 px corners; a letter tile for one we have no mark for. */
function AgentMark({ name }: { name: string }) {
  const g = (GLYPH_BY_NAME as Record<string, (typeof GLYPH_BY_NAME)[keyof typeof GLYPH_BY_NAME] | undefined>)[name]
  return g ? <Glyph name={g} size={20} radius={6} /> : <span className="pa-tile">{name[0]}</span>
}


/** What each agent did: counted from the vouchers it booked, plus its latest steps. */
function useAgentWork(b: Books) {
  return useMemo(() => {
    const names = b.demo ? ['Claude', 'ChatGPT'] : []
    return names.map((name) => {
      const vs = b.vouchers.filter((v) => v.by === name && v.y === Number(TODAY.slice(0, 4)))
      const count = (k: string[]) => vs.filter((v) => k.includes(v.kind)).length
      return {
        name,
        total: vs.length,
        invoices: count(['sale']),
        matched: count(['inpay']),
        purchases: count(['purchase', 'card', 'staff']),
        other: count(['skv', 'salary', 'dep', 'accrual', 'vat', 'outpay', 'fee']),
        latest: [...vs].reverse().slice(0, 4),
        proposals: b.proposals.filter((p) => p.by === name).length,
      }
    })
  }, [b])
}

function AgentWork() {
  const { books: b, state } = useStore()
  const work = useAgentWork(b)
  const off = (id: string) => b.settings[`agent-off-${id}`] === true
  if (work.length === 0)
    return <p className="pa-muted">Ingen agent har arbetat i bolaget än. Koppla en, så syns det den gör här.</p>
  return (
    <div className="pa-grid is-2">
      {work.map((w) => {
        const agent = b.base.agents.find((a) => a.name === w.name)
        return (
          <div key={w.name} className="pa-card pa-card-pad">
            <div className="pa-sechead">
              <p className="pa-strong" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AgentMark name={w.name} />
                {w.name}
              </p>
              {off(agent?.id ?? '') ? <Badge>Frånkopplad</Badge> : <Badge tone="ok">Ansluten</Badge>}
            </div>
            <p className="pa-xs pa-muted" style={{ marginTop: 4 }}>
              Kopplad av {agent?.who} {agent && dateText(agent.since)} via MCP{state.user ? '' : ''}
            </p>
            <p style={{ marginTop: 10 }}>
              <span className="pa-display" style={{ fontSize: 24 }}>{w.total}</span> <span className="pa-muted">verifikat i år</span>
            </p>
            <p className="pa-xs pa-muted" style={{ marginTop: 2 }}>
              {w.purchases} inköp · {w.matched} matchade betalningar · {w.invoices} kundfakturor · {w.other} löner, skatter och avskrivningar · {w.proposals} förslag till dig
            </p>
            <ul className="pa-list" style={{ marginTop: 10 }}>
              {w.latest.map((v) => (
                <li key={v.id} className="pa-li is-link" style={{ minHeight: 36, padding: '6px 8px' }}>
                  <Link href={`/bookkeeping/${v.id}`} className="pa-li-main pa-stretch">
                    <span className="pa-li-title" style={{ display: 'block', fontSize: 12 }}>{v.text}</span>
                  </Link>
                  <span className="pa-xs pa-muted pa-num">{v.date.slice(5)}</span>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- Kontext

export function ContextPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const facts = [
    { id: 'f1', label: 'Hyran från januari 2027', value: '13,600 kr i månaden enligt hyresavtalet 2 dec', source: 'Arkiv' },
    { id: 'f2', label: 'Kundmöten', value: 'Hålls ofta på Kafé Linnégatan; fika med kund är representation', source: 'AI-minne' },
    { id: 'f3', label: 'Ekorrens Bokhandel', value: 'Karin Berg betalar ibland privat, utan OCR', source: 'AI-minne' },
    { id: 'f4', label: 'Resor', value: 'Tåg och taxi bokförs på 5800 med 6 % moms', source: 'Bokföringen' },
  ].filter((f) => !b.settings[`forget-${f.id}`])
  const bank = b.bank.length ? b.bank[b.bank.length - 1].balance : 0
  const open = b.invoices.filter((i) => i.state === 'sent')
  const top = useMemo(() => {
    const m: Record<string, { n: number; acc: string }> = {}
    for (const s of b.sinvoices) if (s.v) m[s.sup] = { n: (m[s.sup]?.n ?? 0) + 1, acc: s.acc }
    return Object.entries(m).sort((x, y) => y[1].n - x[1].n).slice(0, 5)
  }, [b])
  return (
    <Page
      title="Kontext"
      help="Allt din AI får om företaget när den öppnar det: vad den vet, varifrån varje uppgift kommer och vem som sparade den. Sidan läser samma svar som agenten får, så den visar alltid det agenten faktiskt ser."
    >
      <div className="pa-stack">
        <section>
          <h2 className="pa-h">Det agenten får när den öppnar företaget</h2>
          <p className="pa-muted" style={{ marginTop: 4 }}>Minnet: {b.demo ? '34' : '3'} % använt. Det här läser Claude, ChatGPT och andra kopplade agenter innan de gör något.</p>
        </section>
        <Section title="Vad agenterna har gjort">
          <AgentWork />
        </Section>
        <Section title="Företaget" action={<span className="pa-xs pa-muted">Inställningar</span>}>
          <KV left rows={[['Namn', b.name], ['Bolagsform', b.form === 'AB' ? 'Aktiebolag' : 'Enskild firma'], ['Räkenskapsår', 'Kalenderår'], ['Momsperiod', cadenceWord(b.settings)], ['Bank', b.demo ? `${COMPANY.bank}, bankgiro ${COMPANY.bankgiro}` : b.ov.banks[0]?.bank ?? 'Inte kopplad']]} />
        </Section>
        <Section title="Bokföringen nu" action={<span className="pa-xs pa-muted">Bokföringen</span>}>
          <KV left rows={[['På banken', kr(bank)], ['Obetalda kundfakturor', `${open.length} st, ${kr(open.reduce((s, i) => s + i.total, 0))}`], ['Moms att betala hittills i kvartalet', kr(Math.max(0, -balanceAt(b, '2611', TODAY) - balanceAt(b, '2641', TODAY)))], ['Förslag som väntar', String(b.openProposals.length)]]} />
        </Section>
        {top.length > 0 && (
          <Section title="Motpartsmönster" action={<span className="pa-xs pa-muted">Bokföringen</span>}>
            <KV left rows={top.map(([sup, x]) => [b.supName(sup), `${x.n} fakturor, bokförs på ${accLabel(x.acc)}`])} />
          </Section>
        )}
        <Section title="Företagets minne" action={<span className="pa-xs pa-muted">{facts.length} fakta</span>}>
          {facts.length === 0 ? (
            <p className="pa-muted">Inga sparade fakta än. Det du eller din AI sparar om företaget hamnar här.</p>
          ) : (
            <ul className="pa-list">
              {facts.map((f) => (
                <li key={f.id} className="pa-li is-fact">
                  <span className="pa-fact-label">{f.label}</span>
                  <span className="pa-li-main" style={{ whiteSpace: 'normal' }}>{f.value}</span>
                  <Badge tone="outline">{f.source}</Badge>
                  <Btn kind="ghost" onClick={() => { act.setSetting(`forget-${f.id}`, true); toast('Agenten har glömt det') }}>Glöm</Btn>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </Page>
  )
}

// ---------------------------------------------------------------- Bokföringsregler

export function RulesPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  const [f, setF] = useState({ who: '', acc: '5410', vat: 25 })
  const blocks = (() => {
    try {
      return JSON.parse(String(b.settings.blocks ?? '[]')) as { text: string; at: string }[]
    } catch {
      return []
    }
  })()
  const [blockText, setBlockText] = useState('')
  const proposed = b.openProposals.filter((p) => p.apply.k === 'rule')
  const view = q.get('vy') ?? (proposed.length ? 'foreslagna' : 'igang')
  const list = b.rules.filter((r) => (view === 'igang' ? r.on : view === 'pausade' ? !r.on : true)).filter((r) => !search || `${r.when} ${r.then}`.toLowerCase().includes(search.toLowerCase()))
  return (
    <Page
      title="Bokföringsregler"
      help="En regel är en mening: när en transaktion ser ut så här, gör så här. Reglerna kommer från dina godkännanden och rättelser, och från historik du har importerat. En regel konterar varje träff. När motparten har bokförts likadant tre gånger bokförs nästa träff med ett klick, utan granskning, och kan ångras direkt efteråt. En regel från importerad historik granskas en gång här innan den kan bokföras med ett klick. Stäng av Ett klick på en regel så granskas den alltid, eller stäng av Bokföring med ett klick för hela företaget i Inställningar under Bokföring. En rättelse räknas i kolumnen Rättad och börjar om räkningen. En pausad regel matchar inget. Att bokföra helt själv, utan klick, kommer med autopiloten. Spärrar: en bokning som en spärr träffar bokförs aldrig med ett klick, i en massbokning, av en regel för automatisk bokföring eller av en agent, utan en person bokför den från granskningen. Ägare och administratörer lägger till och arkiverar spärrar."
      actions={<Btn kind="primary" size="tb" icon="plus" onClick={() => setQ('new', '1')}>Ny regel</Btn>}
    >
      <div className="pa-toolbar">
        <Seg
          label="Visa"
          items={[
            { id: 'foreslagna', label: 'Föreslagna', count: proposed.length },
            { id: 'igang', label: 'Igång', count: b.rules.filter((r) => r.on).length },
            { id: 'pausade', label: 'Pausade', count: b.rules.filter((r) => !r.on).length },
            { id: 'alla', label: 'Alla' },
          ]}
          value={view}
          onChange={(v) => setQ('vy', v)}
        />
        <span className="pa-spacer" />
        <Search value={search} onChange={setSearch} placeholder="Sök regler" />
      </div>
      {view === 'foreslagna' ? (
        proposed.length === 0 ? (
          <Empty title="Inga föreslagna regler" text="Agenten föreslår en regel när du har godkänt samma kontering ett par gånger." />
        ) : (
          <div style={{ borderTop: '0.5px solid var(--pa-line)' }}>
            {proposed.map((p) => (
              <ProposalCard key={p.id} p={p} />
            ))}
          </div>
        )
      ) : (
        <Table
          rows={list}
          rowKey={(r) => r.id}
          onRow={(r) => navigate(`/rules/${r.id}`)}
          empty={<Empty icon="adjustmentsHorizontal" title="Inga regler här" text="De skapas när du godkänner samma kontering ett par gånger." />}
          cols={[
            { key: 'r', label: 'Regel', cell: (r) => <span><span style={{ color: 'var(--pa-strong)' }}>{r.when}</span> <span className="pa-muted">→ {r.then}</span></span>, cls: 'is-cut', phone: 'title' },
            { key: 't', label: 'Träffar', align: 'r', cell: (r) => r.count, phone: false },
            { key: 'b', label: 'Skapad av', cell: (r) => <span className="pa-muted">{r.by}</span>, phone: 'sub' },
            { key: 's', label: 'Läge', cell: (r) => (r.on ? <span className="pa-muted">Bokför själv</span> : <Badge>Pausad</Badge>), phone: 'sub' },
            {
              key: 'a',
              label: '',
              cell: (r) => (
                <Btn kind="ghost" onClick={(e) => { e.stopPropagation(); act.toggleRule(r.id, !r.on); toast(r.on ? 'Regeln är pausad' : 'Regeln är igång igen') }}>
                  {r.on ? 'Pausa' : 'Återuppta'}
                </Btn>
              ),
              cls: 'is-nowrap',
              phone: 'sub',
            },
          ]}
        />
      )}
      <Section title="Spärrar" action={<Btn onClick={() => setQ('sparr', '1')}>Lägg till spärr</Btn>}>
        <div style={{ marginTop: 4 }}>
          {blocks.length === 0 ? (
            <p className="pa-muted">Inga spärrar. Lägg till en för det du alltid vill granska själv innan det bokförs.</p>
          ) : (
            <ul className="pa-list">
              {blocks.map((x, i) => (
                <li key={i} className="pa-li">
                  <span className="pa-li-main pa-li-title">{x.text}</span>
                  <span className="pa-xs pa-muted">Tillagd {x.at}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Section>
      <Dialog
        open={q.get('new') === '1'}
        onClose={() => setQ('new', null)}
        title="Ny regel"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setQ('new', null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!f.who.trim()}
              onClick={() => {
                act.addRule({ when: `Faktura eller kortköp från ${f.who.trim()}`, then: `${f.acc} ${ACCOUNTS[f.acc] ?? ''}, moms ${f.vat} %`, acc: f.acc, vat: f.vat })
                toast('Regeln är igång', 'Agenten bokför sådant själv från och med nu.')
                setF({ who: '', acc: '5410', vat: 25 })
                setQ('new', null)
                setQ('vy', 'igang')
              }}
            >
              Skapa regel
            </Btn>
          </>
        }
      >
        <div className="pa-form">
          <Field label="När motparten är">
            <input className="pa-input" value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })} placeholder="T.ex. Kontorsvaruhuset" autoFocus />
          </Field>
          <Field label="Bokför på">
            <AccountSelect value={f.acc} onChange={(v) => setF({ ...f, acc: v })} />
          </Field>
          <Field label="Moms">
            <VatSelect value={f.vat} onChange={(v) => setF({ ...f, vat: v })} />
          </Field>
        </div>
      </Dialog>
      <Dialog
        open={q.get('sparr') === '1'}
        onClose={() => setQ('sparr', null)}
        title="Ny spärr"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setQ('sparr', null)}>Avbryt</Btn>
            <Btn
              kind="primary"
              disabled={!blockText.trim()}
              onClick={() => {
                act.setSetting('blocks', JSON.stringify([...blocks, { text: blockText.trim(), at: TODAY }]))
                toast('Spärren är tillagd', 'Agenten frågar dig först om sådant.')
                setBlockText('')
                setQ('sparr', null)
              }}
            >
              Lägg till
            </Btn>
          </>
        }
      >
        <Field label="Vad ska du alltid granska själv?" hint="T.ex. allt över 25,000 kr, eller allt på konto 6071 Representation">
          <input className="pa-input" value={blockText} onChange={(e) => setBlockText(e.target.value)} autoFocus />
        </Field>
      </Dialog>
    </Page>
  )
}

// ---------------------------------------------------------------- Koppla en agent

const CLIENTS: { id: string; name: string; sub: string; steps: string[] }[] = [
  { id: 'chatgpt', name: 'ChatGPT', sub: 'Plus, Pro eller Business', steps: ['Öppna Inställningar och Anslutningar i ChatGPT', 'Välj Lägg till anslutning och klistra in adressen', 'Logga in och godkänn behörigheterna'] },
  { id: 'grok', name: 'Grok', sub: 'grok.com', steps: ['Öppna Connectors i Grok', 'Lägg till en MCP-server med adressen', 'Logga in och godkänn'] },
  { id: 'gemini', name: 'Gemini', sub: 'gemini.google.com', steps: ['Öppna Verktyg och Lägg till MCP-server', 'Klistra in adressen', 'Logga in och godkänn'] },
  { id: 'copilot', name: 'Microsoft Copilot', sub: 'Copilot Studio', steps: ['Skapa ett verktyg av typen MCP i Copilot Studio', 'Klistra in adressen', 'Logga in och godkänn'] },
  { id: 'claude-code', name: 'Claude Code', sub: 'terminalen', steps: ['Kör claude mcp add i terminalen med adressen', 'Starta Claude Code och skriv /mcp', 'Logga in och godkänn'] },
  { id: 'cursor', name: 'Cursor', sub: 'kodeditor', steps: ['Öppna Settings och MCP i Cursor', 'Lägg till en server med adressen', 'Logga in och godkänn'] },
  { id: 'other', name: 'Annan klient', sub: 'valfri MCP-klient', steps: ['Lägg till en MCP-server (streamable HTTP)', 'Klistra in adressen', 'Logga in och godkänn'] },
]

export function ConnectAgentPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [client, setClient] = useState<(typeof CLIENTS)[number] | null>(null)
  const [paste, setPaste] = useState(false)
  const [mode, setMode] = useState<'eget' | 'team'>('eget')
  const own = [{ id: 'claude', name: 'Claude' }, ...CLIENTS].filter((c) => b.settings[`agent-on-${c.id}`])
  const connections = [
    ...(b.demo ? b.base.agents.filter((a) => !b.settings[`agent-off-${a.id}`]).map((a) => ({ id: a.id, name: a.name, who: a.who, since: a.since, last: a.name === 'Claude' ? 'i dag 09:02' : 'i går 16:40', base: true })) : []),
    ...own.map((c) => ({ id: c.id, name: c.name, who: b.user.name, since: TODAY, last: 'aldrig använd', base: false })),
    ...(b.steps.ai && !b.demo && own.length === 0 ? [{ id: 'own-ai', name: 'Din AI', who: b.user.name, since: TODAY, last: 'i dag', base: false }] : []),
  ]
  return (
    <Page title="Koppla en agent" help="Anslut Claude, Cursor och andra AI-assistenter via MCP. Här skapar du också API-nycklar för egna integrationer.">
      <div className="pa-stack">
        <section className="pa-card pa-card-pad" style={{ display: 'grid', gap: 14 }}>
          <div className="pa-sechead" style={{ flexWrap: 'wrap' }}>
            <h2 className="pa-h3" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AgentMark name="Claude" /> Koppla Claude till bokföringen
            </h2>
            <div className="pa-seg">
              <button type="button" aria-pressed={mode === 'eget'} onClick={() => setMode('eget')}>Eget konto</button>
              <button type="button" aria-pressed={mode === 'team'} onClick={() => setMode('team')}>Team eller Enterprise</button>
            </div>
          </div>
          <p>Claude kan läsa verifikat och rapporter och föreslå bokningar, med de behörigheter du godkänner vid inloggningen.</p>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 4 }}>
            <li>Öppna Claude: claude.ai öppnas med adressen ifylld{mode === 'team' ? ' (en admin lägger till kopplingen för hela teamet)' : ''}</li>
            <li>Granska och godkänn kopplingen: ingen API-nyckel behövs</li>
            <li>Ställ din första fråga: &quot;Vad behöver jag göra i bokföringen den här veckan?&quot;</li>
          </ol>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <ClaudeConnect className="pa-btn is-primary is-tb">
              Anslut till Claude <Icon name="arrowUpRight" />
            </ClaudeConnect>
            <button type="button" className="pa-btn is-ghost is-tb" onClick={() => setPaste(true)}>
              Klistra in adressen själv
            </button>
          </div>
          <div>
            <p className="pa-label" style={{ marginBottom: 6 }}>Adressen till MCP-servern</p>
            <McpBox />
          </div>
        </section>
        <Section title="Anslutningar">
          {connections.length === 0 ? (
            <p className="pa-muted">Ingen agent är ansluten än.</p>
          ) : (
            <ul className="pa-list">
              {connections.map((c) => (
                <li key={c.id} className="pa-li">
                  <AgentMark name={c.name} />
                  <div className="pa-li-main">
                    <p className="pa-li-title">
                      {c.name} <Badge tone="outline">Ansluten av {c.who}</Badge>
                    </p>
                    <p className="pa-li-sub">Alla företag · Ingen beloppsgräns · Senast använd {c.last} · sedan {dateText(c.since)}</p>
                  </div>
                  <Btn
                    kind="ghost"
                    onClick={() => {
                      act.setSetting(c.base ? `agent-off-${c.id}` : `agent-on-${c.id}`, c.base ? true : false)
                      toast(`${c.name} är frånkopplad`, 'Den kommer inte längre åt bokföringen.')
                    }}
                  >
                    Koppla från
                  </Btn>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Vad agenterna har gjort">
          <AgentWork />
        </Section>
        <Section title="Använder du något annat?">
          <div className="pa-grid is-3">
            {CLIENTS.map((c) => (
              <button key={c.id} type="button" className="pa-stat" style={{ textAlign: 'left' }} onClick={() => setClient(c)}>
                <p className="pa-strong">{c.name}</p>
                <p className="pa-stat-sub">{c.sub}</p>
              </button>
            ))}
          </div>
        </Section>
      </div>
      <Dialog
        open={!!client}
        onClose={() => setClient(null)}
        title={client ? `Anslut ${client.name}` : ''}
        foot={
          <Btn
            kind="primary"
            onClick={() => {
              if (client) {
                act.setSetting(`agent-on-${client.id}`, true)
                toast(`${client.name} är ansluten`, 'Den syns under Anslutningar.')
              }
              setClient(null)
            }}
          >
            Klar
          </Btn>
        }
      >
        {client && (
          <div style={{ display: 'grid', gap: 12 }}>
            <p className="pa-muted">Anslutningen dyker upp i listan på den här sidan när den är klar.</p>
            <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 4 }}>
              {client.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <McpBox />
          </div>
        )}
      </Dialog>
      <Dialog open={paste} onClose={() => setPaste(false)} title="Klistra in adressen själv" foot={<Btn kind="primary" onClick={() => setPaste(false)}>Klar</Btn>}>
        <div style={{ display: 'grid', gap: 12 }}>
          <p>I Claude: Inställningar, Connectors, Lägg till egen connector. Klistra in adressen och logga in.</p>
          <McpBox />
        </div>
      </Dialog>
    </Page>
  )
}

export { Empty, num }

// ---------------------------------------------------------------- Bokföringsregler › en regel

/** The counterparty a rule's "when" names ("Faktura från Molnverket Norden AB" → Molnverket Norden AB). */
const counterpartyOf = (when: string) => (when.match(/(?:från|hos) (.+)$/)?.[1] ?? when.match(/"([^"]+)"/)?.[1] ?? '').trim()

/**
 * A rule's own page, as the app's /rules/[id] (RuleDetail): the trust ladder, the rule as Om and Gör,
 * the sentence it reads as, this year's matches with their verifikat, and its origin and standing.
 */
export function RulePage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const toast = useToast()
  const r = b.rules.find((x) => x.id === id)
  if (!r)
    return (
      <Page title="Bokföringsregler" parent={{ label: 'Bokföringsregler', href: '/rules' }}>
        <Empty icon="adjustmentsHorizontal" title="Regeln finns inte." text="Den kan ha tagits bort.">
          <Btn href="/rules">Tillbaka till listan</Btn>
        </Empty>
      </Page>
    )
  const party = counterpartyOf(r.when)
  // Motparter lists customers, suppliers and card purchases: the link opens its dossier only for one of those.
  const known = !!party && (b.suppliers.some((x) => x.name === party) || b.customers.some((x) => x.name === party) || b.bank.some((x) => x.card && x.text.replace(/^Kortköp /, '') === party))
  const year = Number(TODAY.slice(0, 4))
  const isMatch = (v: Books['vouchers'][number]) =>
    r.acc === '1510' ? v.kind === 'inpay' : v.lines.some((l) => l.a === r.acc && l.d > 0) && (!party || v.text.toLowerCase().includes(party.toLowerCase().split(' ')[0]))
  const all = b.vouchers.filter(isMatch)
  const matches = all.filter((v) => v.y === year).sort((x, y) => (x.date < y.date ? 1 : -1))
  const since = all[0]?.date ?? `${year}-01-01`
  // What moved: the bank line when there is one, else what the company came to owe (an invoice on 2440, an utlägg on 2890).
  const bank = (v: Books['vouchers'][number]) => {
    const own = v.lines.filter((l) => l.a === '1930')
    if (own.length) return own.reduce((t, l) => t + l.d - l.c, 0)
    return -v.lines.filter((l) => l.a === '2440' || l.a === '2890').reduce((t, l) => t + l.c - l.d, 0)
  }
  const step = r.on ? 2 : 1
  const origin = r.by === 'Claude' ? 'upprepning' : 'ditt godkännande'
  const vat = r.acc === '1510' ? '' : r.vat ? `${r.vat} %` : 'ingen moms'
  const accText = r.acc === '1510' ? 'matchning mot fakturan' : accLabel(r.acc)
  const direction = r.acc === '1510' ? 'en inbetalning' : 'en utgående transaktion'
  const steps = [
    { title: 'Föreslagen', text: `${origin} · ${since}` },
    { title: `Föreslår, du godkänner${!r.on ? ' · pausad' : ''}`, text: r.on ? `${r.count} träffar, 0 rättade` : `pausad ${TODAY}` },
    { title: 'Bokför själv', text: r.on ? 'bokför utan fråga, syns i Aktivitet' : 'kommer med autopiloten' },
  ]
  return (
    <Page
      title={party || r.when}
      parent={{ label: 'Bokföringsregler', href: '/rules' }}
      actions={
        r.on ? (
          <Btn size="tb" onClick={() => { act.toggleRule(r.id, false); toast('Regeln är pausad') }}>Pausa</Btn>
        ) : (
          <Btn kind="primary" size="tb" onClick={() => { act.toggleRule(r.id, true); toast('Regeln är igång') }}>Återuppta</Btn>
        )
      }
    >
      <div className="pa-ladder">
        {steps.map((x, i) => (
          <div key={x.title} className={i === step ? (r.on ? 'is-now' : 'is-now is-paused') : i < step ? 'is-done' : undefined}>
            <span className="pa-ladder-title">{x.title}</span>
            <span className="pa-ladder-text">{x.text}</span>
          </div>
        ))}
      </div>
      <div className="pa-rulegrid">
        <div style={{ minWidth: 0 }}>
          <div className="pa-rulebox">
            <div>
              <span className="pa-rulebox-k">Om</span>
              {party && <span className="pa-rulepill">motpart liknar {party}</span>}
              <span className="pa-rulepill">{r.acc === '1510' ? 'pengar kommer in' : 'pengar går ut'}</span>
            </div>
            <div>
              <span className="pa-rulebox-k">Gör</span>
              <span className="pa-rulepill">kategori → {accText}</span>
              {vat && <span className="pa-rulepill">moms → {vat}</span>}
            </div>
          </div>
          <p className="pa-ruleread">
            <span className="pa-muted">Så här läser Bokföring.ai regeln:</span> När {direction} kommer från {party || 'motparten'} konterar jag den som {accText}
            {vat ? ` med ${vat}` : ''} {r.on ? 'och bokför den utan att fråga. Du ser den i Aktivitet.' : 'och lägger den i Att göra som klar att godkänna.'}
          </p>
          <h2 className="pa-ruleh">Träffar i år</h2>
          <table className="pa-ruletable">
            <thead>
              <tr>
                <th>Datum</th>
                <th className="is-text">Bankens text</th>
                <th className="is-amt">Belopp</th>
                <th>Verifikat</th>
              </tr>
            </thead>
            <tbody>
              {matches.length === 0 ? (
                <tr>
                  <td colSpan={4} className="pa-muted">Inga bokförda träffar i år.</td>
                </tr>
              ) : (
                matches.slice(0, 40).map((v) => (
                  <tr key={v.id}>
                    <td className="is-date">{v.date}</td>
                    <td className="is-text">{v.text}</td>
                    <td className={bank(v) > 0 ? 'is-amt is-in' : 'is-amt'}>{bank(v) ? num(bank(v)) : '–'}</td>
                    <td>
                      <Link href={`/bookkeeping/${v.id}`} className="pa-ruleopen">Öppna</Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <aside className="pa-ruleside">
          <section>
            <h3>Ursprung</h3>
            <KV left rows={[['Skapad från', origin], ['Sedan', since], ['Ändrad', 'aldrig']]} />
          </section>
          <section>
            <h3>Förtroende</h3>
            <KV
              left
              rows={[
                ['Läge', r.on ? <Badge tone="ok">Bokför själv</Badge> : <Badge>Pausad</Badge>],
                ['Träffar', `${matches.length} i år, 0 rättade`],
                ['Bokad som föreslagen', r.count ? `${r.count} av ${r.count} gånger` : 'inga beslut än'],
                ['Ett klick', r.on ? 'Ja' : 'Nej, pausad'],
                ['Nästa steg', r.on ? 'inget, regeln bokför själv' : 'återuppta så börjar den föreslå igen'],
              ]}
            />
          </section>
          <section>
            <h3>Kopplat</h3>
            <KV
              left
              rows={[
                ['Transaktioner', <Link href="/transactions" className="pa-ruleopen">Öppna Transaktioner</Link>],
                ['Motpart', known ? <Link href={`/parties?party=${encodeURIComponent(party)}`} className="pa-ruleopen">{party}</Link> : party || '–'],
                ['Agenter', <span className="pa-muted">samma regel via MCP</span>],
              ]}
            />
          </section>
        </aside>
      </div>
    </Page>
  )
}

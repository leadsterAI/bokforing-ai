import type { SupabaseClient } from '@supabase/supabase-js'
import { OAUTH_MCP_KEY_NAME } from '@/lib/auth/api-keys'
import { createLogger } from '@/lib/logger'
import { aiClientsBoundTo, aiConnection, firstTaskClient, NO_AI_CONNECTION, type AiClient, type AiConnection } from '@/lib/onboarding/ai-clients'

const log = createLogger('onboarding-ai-clients')

/**
 * bokföring.ai: a key of the person's own that carries the agent's scope
 * (agent:read, what an AI asks "what now" with) and has called within this
 * many days counts as their AI connected, so an owner whose AI reaches the
 * books with a key (Claude Desktop's bridge) is never asked to connect again.
 * A key without that scope stays what ai-clients.ts says: maybe a REST
 * integration, not an agent.
 */
export const API_KEY_CONNECTED_DAYS = 30

/**
 * Whether this user has an agent connected over MCP OAuth, and which of
 * Claude / ChatGPT / Grok it is when known (see AiConnection). Server-only
 * (lib/auth/api-keys reaches node:crypto); the pure readout and the client
 * list live in ai-clients.ts.
 *
 * The connection follows the person, not the company: the key's company_id
 * is whatever was active at sign-in (or null for a companyless signup), so
 * the lookup is by user. Revoked keys do not count. Throws when the read
 * fails, for the caller that must tell "none connected" from "unknown".
 */
export async function readAiConnection(supabase: SupabaseClient, userId: string): Promise<AiConnection> {
  const usedSince = new Date(Date.now() - API_KEY_CONNECTED_DAYS * 86_400_000).toISOString()
  const [oauth, used] = await Promise.all([
    supabase.from('api_keys').select('client').eq('user_id', userId).eq('name', OAUTH_MCP_KEY_NAME).is('revoked_at', null),
    // bokföring.ai: a key of the person's own (made on /settings/api, the bridge Claude Desktop uses) that has called lately.
    supabase
      .from('api_keys')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .neq('name', OAUTH_MCP_KEY_NAME)
      .is('revoked_at', null)
      .is('service_account_id', null)
      // The agent's own scope: what an AI asks with ("what now", its briefing), never a plain REST integration's need.
      .contains('scopes', ['agent:read'])
      .gte('last_used_at', usedSince),
  ])
  if (oauth.error) throw new Error(`Connected AI clients read failed: ${oauth.error.message}`)
  const connection = aiConnection((oauth.data ?? []) as { client: string | null }[])
  // Such a key is an AI at work, though not one of the three named: connected, with no client said. A failed read adds nothing.
  return !connection.connected && !used.error && (used.count ?? 0) > 0 ? { connected: true, clients: connection.clients } : connection
}

/** The verified clients only, for surfaces that hand work to a named client. Throws like readAiConnection. */
export async function readConnectedAiClients(supabase: SupabaseClient, userId: string): Promise<AiClient[]> {
  return (await readAiConnection(supabase, userId)).clients
}

/**
 * The connection where the readout only decorates a page or a button: a
 * failed read answers no connection rather than throwing, and is logged so a
 * degraded api_keys read stays visible to monitoring.
 */
export async function loadAiConnection(supabase: SupabaseClient, userId: string): Promise<AiConnection> {
  try {
    return await readAiConnection(supabase, userId)
  } catch (error) {
    log.warn('connected AI clients read failed, answering none', { userId, error })
    return NO_AI_CONNECTION
  }
}

/**
 * The verified clients whose connection starts in `companyId` when a hand-off
 * names no company (aiClientsBoundTo), for a button that opens a chat with a
 * prompt that cannot name one. Never throws: a failed read answers none, so
 * the button is not offered, and is logged.
 */
export async function loadAiClientsBoundTo(supabase: SupabaseClient, userId: string, companyId: string): Promise<AiClient[]> {
  try {
    const { data, error } = await supabase
      .from('api_keys')
      .select('client, company_id')
      .eq('user_id', userId)
      .eq('name', OAUTH_MCP_KEY_NAME)
      .is('revoked_at', null)
    if (error) throw new Error(error.message)
    return aiClientsBoundTo((data ?? []) as { client: string | null; company_id: string | null }[], companyId)
  } catch (error) {
    log.warn('connected AI clients of a company read failed, answering none', { userId, companyId, error })
    return []
  }
}

/** The verified clients from loadAiConnection, for handoff buttons. Never throws. */
export async function loadConnectedAiClients(supabase: SupabaseClient, userId: string): Promise<AiClient[]> {
  return (await loadAiConnection(supabase, userId)).clients
}

/**
 * Whether any agent of this person has had a working tool call: the fact
 * `connected` does not answer. A live key only proves the sign-in, and a
 * connector lists its tools by itself in every new chat, so last_used_at
 * moves for a person who never asked it anything. mcp.tool_called is the
 * first row that means work (kept 180 days, so someone idle longer than that
 * reads as not yet worked and gets the same harmless offer). The read walks
 * this person's tool calls through idx_event_log_user_type_created_company
 * (migration 20261130221300). A failed read
 * answers true: this only decides whether to offer a prompt, and a broken
 * read must not start asking people who already work.
 */
export async function hasAgentWorked(supabase: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('event_log')
    .select('sequence')
    .eq('user_id', userId)
    .eq('event_type', 'mcp.tool_called')
    .eq('data->>actorType', 'api_key')
    .eq('data->>success', 'true')
    .eq('data->>isError', 'false')
    .limit(1)
  if (error) {
    log.warn('agent work read failed, offering no first task', { userId, error })
    return true
  }
  return (data ?? []).length > 0
}

/** The client Hem asks for a first task (firstTaskClient); reads nothing without a client to name. */
export async function readFirstTaskClient(
  supabase: SupabaseClient,
  userId: string,
  connection: AiConnection,
): Promise<AiClient | null> {
  if (connection.clients.length === 0) return null
  return firstTaskClient(connection, await hasAgentWorked(supabase, userId))
}

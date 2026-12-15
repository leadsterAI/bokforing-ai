import type { Metadata } from 'next'
import { getBranding } from '@/lib/branding/service'
import { DocsLayout } from '@/components/docs/DocsLayout'
import { DocsMarkdown } from '@/lib/docs/markdown'
import { CONNECT_CLAUDE_MD } from '@/lib/docs/content/connect-claude'

const appName = getBranding().appName

export const metadata: Metadata = {
  title: `Connect with Claude · ${appName} API`,
  description:
    `Connect ${appName} to Claude (claude.ai, Claude Desktop, Claude Code) via the MCP server: OAuth 2.1 connector, claude mcp add in Claude Code, or the stdio bridge with an API key.`,
}

export default function DocsApiConnectClaudePage() {
  return (
    <DocsLayout currentPath="/docs/api/connect-claude">
      <DocsMarkdown source={CONNECT_CLAUDE_MD} />
    </DocsLayout>
  )
}

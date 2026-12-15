import type { Metadata } from 'next'
import { getBranding } from '@/lib/branding/service'
import { DocsLayout } from '@/components/docs/DocsLayout'
import { DocsMarkdown } from '@/lib/docs/markdown'
import { ANSLUT_CLAUDE_MD } from '@/lib/docs/content/anslut-claude'

const appName = getBranding().appName

export const metadata: Metadata = {
  title: `Anslut Claude · ${appName} API`,
  description:
    `Koppla ${appName} till Claude (claude.ai, Claude Desktop, Claude Code) via MCP-servern: OAuth 2.1-connector, claude mcp add i Claude Code eller stdio-bryggan med API-nyckel.`,
}

export default function DocsApiAnslutClaudePage() {
  return (
    <DocsLayout currentPath="/docs/api/anslut-claude">
      <DocsMarkdown source={ANSLUT_CLAUDE_MD} />
    </DocsLayout>
  )
}

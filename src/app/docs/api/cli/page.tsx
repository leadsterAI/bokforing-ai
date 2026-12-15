import type { Metadata } from 'next'
import { getBranding } from '@/lib/branding/service'
import { DocsLayout } from '@/components/docs/DocsLayout'
import { DocsMarkdown } from '@/lib/docs/markdown'
import { CLI_MD } from '@/lib/docs/content/cli'

const appName = getBranding().appName

export const metadata: Metadata = {
  title: `Command line (CLI) · ${appName} API`,
  description:
    `Run every ${appName} tool from a terminal, a script, or a shell agent (Claude Code, Codex, Cursor) with the ${appName} CLI: browser sign-in, JSON arguments, staged writes you approve.`,
}

export default function DocsApiCliPage() {
  return (
    <DocsLayout currentPath="/docs/api/cli">
      <DocsMarkdown source={CLI_MD} />
    </DocsLayout>
  )
}

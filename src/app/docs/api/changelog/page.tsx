import type { Metadata } from 'next'
import { getBranding } from '@/lib/branding/service'
import { DocsLayout } from '@/components/docs/DocsLayout'
import { DocsMarkdown } from '@/lib/docs/markdown'
import { CHANGELOG_MD } from '@/lib/docs/content/changelog'

const appName = getBranding().appName

export const metadata: Metadata = {
  title: `Changelog · ${appName} API`,
  description: `Reverse-chronological release notes for the ${appName} REST API.`,
}

export default function DocsApiChangelogPage() {
  return (
    <DocsLayout currentPath="/docs/api/changelog">
      <DocsMarkdown source={CHANGELOG_MD} />
    </DocsLayout>
  )
}

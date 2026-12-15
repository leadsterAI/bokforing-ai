import type { Metadata } from 'next'
import { getBranding } from '@/lib/branding/service'
import { DocsLayout } from '@/components/docs/DocsLayout'
import { DocsMarkdown } from '@/lib/docs/markdown'
import { VERSIONING_MD } from '@/lib/docs/content/versioning'

const appName = getBranding().appName

export const metadata: Metadata = {
  title: `Versioning · ${appName} API`,
  description: 'How API versions are pinned, upgraded, and deprecated. Plus idempotency, dry-run, and strict-mode write semantics.',
}

export default function DocsApiVersioningPage() {
  return (
    <DocsLayout currentPath="/docs/api/versioning">
      <DocsMarkdown source={VERSIONING_MD} />
    </DocsLayout>
  )
}

import type { Metadata } from 'next'
import { getBranding } from '@/lib/branding/service'
import { DocsLayout } from '@/components/docs/DocsLayout'
import { DocsMarkdown } from '@/lib/docs/markdown'
import { buildErrorReferenceMd } from '@/lib/docs/content/errors'

const appName = getBranding().appName

export const metadata: Metadata = {
  title: `Errors · ${appName} API`,
  description: `Every stable error code returned by the ${appName} REST API, with HTTP status, description, and remediation.`,
}

export default function DocsApiErrorsPage() {
  const md = buildErrorReferenceMd()
  return (
    <DocsLayout currentPath="/docs/api/errors">
      <DocsMarkdown source={md} />
    </DocsLayout>
  )
}

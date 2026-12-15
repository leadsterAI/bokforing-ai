import type { Metadata } from 'next'
import { getBranding } from '@/lib/branding/service'
import { DocsLayout } from '@/components/docs/DocsLayout'
import { DocsMarkdown } from '@/lib/docs/markdown'
import { buildReferenceOverviewMd } from '@/lib/docs/content/reference'

const appName = getBranding().appName

export const metadata: Metadata = {
  title: `API reference · ${appName} API`,
  description: `Every endpoint exposed by the ${appName} REST API, grouped by resource.`,
}

export default function DocsApiReferencePage() {
  return (
    <DocsLayout currentPath="/docs/api/reference">
      <DocsMarkdown source={buildReferenceOverviewMd()} />
    </DocsLayout>
  )
}

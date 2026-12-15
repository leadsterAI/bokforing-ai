import type { Metadata } from 'next'
import { getBranding } from '@/lib/branding/service'
import { DocsLayout } from '@/components/docs/DocsLayout'
import { DocsMarkdown } from '@/lib/docs/markdown'
import { WEBHOOKS_MD } from '@/lib/docs/content/webhooks'

const appName = getBranding().appName

export const metadata: Metadata = {
  title: `Webhooks · ${appName} API`,
  description: `Receive HMAC-signed POST notifications when state changes in ${appName}. Includes signature verification samples in Node.js and Python.`,
}

export default function DocsApiWebhooksPage() {
  return (
    <DocsLayout currentPath="/docs/api/webhooks">
      <DocsMarkdown source={WEBHOOKS_MD} />
    </DocsLayout>
  )
}

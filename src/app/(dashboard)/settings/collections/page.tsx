import { CollectionsSettingsContent } from '@/components/settings/sections/CollectionsSettingsContent'
import { readCollectionsEnv } from '@/lib/collections/flags'

/**
 * bokföring.ai: with collections switched off on the installation
 * (COLLECTIONS_ENABLED unset), every company's start is closed and the page
 * says so in one row; told here, it draws that row from the first paint
 * instead of two groups of waiting rows (settings pages are never kept).
 */
export default function CollectionsSettingsPage() {
  return <CollectionsSettingsContent startHidden={!readCollectionsEnv().enabled} />
}

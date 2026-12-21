import { pageFiles } from '@/lib/navigation/page-files'
import { PrefetchWhenIdle } from './PrefetchWhenIdle'

/**
 * The files of the page a person goes to next (`page` is its key in Next's
 * manifest, such as "/(onboarding)/onboarding/page"), fetched while they are
 * still busy on this one: the sign-up page fetches the way in's. Nothing when
 * the files are not known.
 */
export function PrefetchPageFiles({ page }: { page: string }) {
  return <PrefetchWhenIdle files={pageFiles(page)} />
}

'use client'

import { useTranslations } from 'next-intl'
import { InboxIcon } from '@/components/icons'
import { LateReveal, Skeleton } from '@/components/ui/skeleton'

// Single source of truth for the Dokumentinkorg loading silhouette, rendered
// by both the route-level loading.tsx and the workspace's own client-fetch
// state so the route fallback, the fetch shell, and the loaded UI are one
// shape with no reflow. Mirrors the live layout: full-bleed top bar +
// 3-pane grid, list pane with search + filter-dropdown trigger (PR #1524
// replaced the old filter-pill row with a single full-width dropdown).
export default function InvoiceInboxSkeleton() {
  const tNav = useTranslations('nav')
  return (
    <LateReveal className="h-[calc(100vh-1px)] md:h-full">
      <div className="h-full flex flex-col overflow-hidden">
        {/* The page's own head, in words: its name and where its buttons stand (on a phone Fota kvittot
            and Ladda upp, with a mouse Ladda upp), as the page draws them; it drew one bar for two buttons. */}
        <header className="flex items-center justify-between gap-4 border-b-hairline px-4 py-2.5 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            <InboxIcon className="h-4 w-4 text-muted-foreground shrink-0" />
            <span className="text-sm shrink-0">{tNav('v3_incoming')}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Skeleton className="hidden h-10 w-[109px] pointer-coarse:block" />
            <Skeleton className="h-7 w-[106px] pointer-coarse:h-10" />
          </div>
        </header>
        {/* Senast borttagna's line, right under the head (for whoever may remove: most). */}
        <div className="mx-4 mt-3 flex">
          <Skeleton className="my-1 ml-auto h-3 w-24" />
        </div>
        <div className="flex-1 grid grid-cols-1 xl:grid-cols-[280px_minmax(0,1fr)_340px] min-h-0">
          <aside className="border-b-hairline xl:border-b-0 xl:border-r-hairline overflow-hidden bg-muted/20 pt-3">
            {/* The search, the list's one field. */}
            <div className="px-3 pb-3 border-b-hairline">
              <Skeleton className="h-8 w-full pointer-coarse:h-10" />
            </div>
            <ul>
              {Array.from({ length: 7 }).map((_, i) => (
                <li key={i} className="border-b-hairline px-3 py-2 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-3 w-3 shrink-0" />
                    <Skeleton className="h-3.5 flex-1 max-w-[180px]" />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-3 w-12" />
                  </div>
                </li>
              ))}
            </ul>
          </aside>
          <main className="overflow-hidden bg-muted/10 hidden xl:block" />
          <aside className="border-l-hairline overflow-hidden hidden xl:block" />
        </div>
      </div>
    </LateReveal>
  )
}

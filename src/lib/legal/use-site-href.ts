'use client'

import { useEffect, useState } from 'react'
import { SITE_ORIGIN, SITE_WHILE_DOMAIN_PENDING } from './on-site'

const PENDING_HOST = new RegExp(`^${SITE_WHILE_DOMAIN_PENDING.host}$`, 'i')

/**
 * The website's address of one of its pages (`/boka`), for a link from the
 * app: SITE_ORIGIN, or while bokföring.ai has no address yet and the app runs
 * on the preview host, where the website runs today (the same rule the legal
 * pages' forwards follow in next.config.ts).
 */
export function siteHref(path: string, hostname?: string | null): string {
  const pending = hostname != null && PENDING_HOST.test(hostname)
  return `${pending ? SITE_WHILE_DOMAIN_PENDING.origin : SITE_ORIGIN}${path}`
}

/**
 * siteHref for this page's host. The server renders SITE_ORIGIN's address;
 * the browser puts the host's own after the first paint, so the server's
 * HTML and the first render agree and only the link's target changes.
 */
export function useSiteHref(path: string): string {
  const [href, setHref] = useState(() => siteHref(path))
  useEffect(() => {
    setHref(siteHref(path, window.location.hostname))
  }, [path])
  return href
}

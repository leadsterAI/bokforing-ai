/**
 * Webhook URL safety guard.
 *
 * SSRF mitigation for the dispatcher: a webhook receiver URL is supplied by
 * the caller, and the dispatcher POSTs HMAC-signed payloads to it from the
 * Vercel function's network position. Without validation, a malicious
 * caller could direct the dispatcher at internal addresses (cloud metadata
 * endpoints at 169.254.169.254, kube-internal services at 10.x, loopback,
 * etc.) and exfiltrate signed payloads or probe internal infrastructure.
 *
 * Two-layer defense:
 *   1. At create / update time the v1 routes call `assertSafeWebhookUrl`
 *      and reject the request with VALIDATION_ERROR if the URL fails.
 *   2. At dispatch time the dispatcher calls the same helper before each
 *      HTTP request: DNS records can change between creation and
 *      dispatch (rebind attacks, DNS hijack), so the create-time check
 *      alone is insufficient.
 *
 * Errors carry a stable `reason` string so the route can surface a
 * structured details object and the dispatcher can stamp it on the
 * delivery's error column.
 */

import { promises as dns } from 'node:dns'
import { networkInterfaces } from 'node:os'

export type WebhookUrlValidationReason =
  | 'invalid_url'
  | 'non_https_scheme'
  | 'dns_lookup_failed'
  | 'no_dns_records'
  | 'private_address'
  | 'loopback_address'
  | 'link_local_address'
  | 'cgnat_address'
  | 'metadata_address'

export interface WebhookUrlValidationError {
  ok: false
  reason: WebhookUrlValidationReason
  detail: string
}

export interface WebhookUrlValidationOk {
  ok: true
  hostname: string
  /** All A/AAAA records resolved at validation time. Every entry is publicly routable. */
  resolvedAddresses: string[]
}

export type WebhookUrlValidationResult = WebhookUrlValidationOk | WebhookUrlValidationError

/**
 * Validate that the URL is HTTPS and that EVERY A/AAAA record for the
 * hostname resolves to a publicly-routable address. Returns a
 * discriminated result rather than throwing so call sites can surface a
 * clean validation error envelope.
 *
 * Multi-record enumeration (vs single dns.lookup) closes a round-robin
 * DNS bypass: a hostname with two A records [public, private] returns
 * either non-deterministically per call. Single-lookup validation could
 * return the public IP at create time and the private IP at dispatch
 * time. Resolving ALL records and rejecting if ANY is unsafe forecloses
 * that path. A separate DNS-rebinding window (between dispatch-time
 * validation and the actual fetch) remains; closing that requires a
 * custom HTTPS agent that pins the resolved IP: tracked for follow-up.
 */
export async function validateWebhookUrl(
  rawUrl: string,
  opts?: { resolve4?: typeof dns.resolve4; resolve6?: typeof dns.resolve6 },
): Promise<WebhookUrlValidationResult> {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    return { ok: false, reason: 'invalid_url', detail: 'URL did not parse.' }
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      reason: 'non_https_scheme',
      detail: `webhook_url must use https:// (got ${parsed.protocol}).`,
    }
  }

  const resolve4 = opts?.resolve4 ?? dns.resolve4
  const resolve6 = opts?.resolve6 ?? dns.resolve6

  // Resolve A and AAAA in parallel. Each returns an array of address
  // strings or throws ENODATA / ENOTFOUND when there are no records of
  // that family. Treat a per-family ENODATA as "no records" rather than
  // a hard failure: the other family may still resolve.
  const [v4Result, v6Result] = await Promise.allSettled([
    resolve4(parsed.hostname),
    resolve6(parsed.hostname),
  ])

  const addresses: string[] = []
  let hardFailure: Error | null = null
  for (const r of [v4Result, v6Result]) {
    if (r.status === 'fulfilled') {
      addresses.push(...r.value)
    } else {
      const code = (r.reason as { code?: string } | null)?.code
      // ENODATA / ENOTFOUND for one family is normal (e.g. v6-only or
      // v4-only host). Other errors (server failure, timeout) propagate.
      if (code !== 'ENODATA' && code !== 'ENOTFOUND') {
        hardFailure = r.reason instanceof Error ? r.reason : new Error(String(r.reason))
      }
    }
  }

  if (addresses.length === 0) {
    return {
      ok: false,
      reason: hardFailure ? 'dns_lookup_failed' : 'no_dns_records',
      detail: hardFailure
        ? `DNS lookup failed for ${parsed.hostname}: ${hardFailure.message}`
        : `No A/AAAA records for ${parsed.hostname}.`,
    }
  }

  for (const address of addresses) {
    const classification = classifyAddress(address)
    if (classification !== 'public') {
      return {
        ok: false,
        reason: classification,
        detail: `Resolved address ${address} for ${parsed.hostname} is not publicly routable (${classification}).`,
      }
    }
  }

  return { ok: true, hostname: parsed.hostname, resolvedAddresses: addresses }
}

type AddressClass =
  | 'public'
  | 'loopback_address'
  | 'private_address'
  | 'link_local_address'
  | 'cgnat_address'
  | 'metadata_address'

/**
 * The server's own addresses: every address on one of its network interfaces
 * (a public IPv4 on eth0 is "public" by range, yet it is this box, where
 * services that only listen for the box itself may be reached), and for a
 * global IPv6 address the whole prefix routed to the box (a /64 on most
 * hosts). Read from the interfaces, cached a few minutes.
 */
interface OwnAddresses {
  v4: Set<string>
  v6Prefixes: Array<{ groups: number[]; bits: number }>
}
let ownAddresses: OwnAddresses | null = null
let ownAddressesReadAt = 0
const OWN_ADDRESSES_TTL_MS = 5 * 60_000

/** An IPv6 address as its eight 16-bit groups, or null. */
function v6Groups(address: string): number[] | null {
  const bare = address.toLowerCase().split('%')[0]
  if (!/^[0-9a-f:]+$/.test(bare)) return null
  const halves = bare.split('::')
  if (halves.length > 2) return null
  const head = halves[0] ? halves[0].split(':') : []
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  const missing = 8 - head.length - tail.length
  if (halves.length === 1 ? head.length !== 8 : missing < 1) return null
  const parts = [...head, ...Array(halves.length === 2 ? missing : 0).fill('0'), ...tail]
  const groups = parts.map((p) => Number.parseInt(p, 16))
  return groups.length === 8 && groups.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? groups : null
}

function readOwnAddresses(): OwnAddresses {
  if (ownAddresses && Date.now() - ownAddressesReadAt < OWN_ADDRESSES_TTL_MS) return ownAddresses
  const v4 = new Set<string>()
  const v6Prefixes: OwnAddresses['v6Prefixes'] = []
  try {
    for (const list of Object.values(networkInterfaces())) {
      for (const entry of list ?? []) {
        if (entry.family === 'IPv4') {
          v4.add(entry.address)
          continue
        }
        const groups = v6Groups(entry.address)
        if (!groups) continue
        const bits = Number.parseInt(entry.cidr?.split('/')[1] ?? '128', 10)
        // The prefix routed to the box, but never wider than a /48.
        v6Prefixes.push({ groups, bits: Number.isFinite(bits) ? Math.min(128, Math.max(48, bits)) : 128 })
      }
    }
  } catch {
    // No interface list (a sandboxed runtime): the ranges below still apply.
  }
  ownAddresses = { v4, v6Prefixes }
  ownAddressesReadAt = Date.now()
  return ownAddresses
}

function isOwnV6(groups: number[]): boolean {
  return readOwnAddresses().v6Prefixes.some(({ groups: own, bits }) => {
    for (let i = 0; i < 8 && bits > i * 16; i++) {
      const take = Math.min(16, bits - i * 16)
      const mask = take === 16 ? 0xffff : (0xffff << (16 - take)) & 0xffff
      if ((own[i] & mask) !== (groups[i] & mask)) return false
    }
    return true
  })
}

/**
 * Map an IPv4 or IPv6 address string to a safety class. Returns 'public'
 * only when the address falls outside every known unsafe range we care
 * about for SSRF prevention, and is not one of this server's own.
 */
function classifyAddress(address: string): AddressClass {
  // IPv4
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(address)
  if (v4) {
    const o = [v4[1], v4[2], v4[3], v4[4]].map((s) => Number.parseInt(s, 10))
    // Cloud metadata endpoint: explicit class so we surface it distinctly.
    // 169.254.169.254 is AWS/GCP/Azure/Hetzner; classify before the broader
    // 169.254.0.0/16 link-local check.
    if (o[0] === 169 && o[1] === 254 && o[2] === 169 && o[3] === 254) {
      return 'metadata_address'
    }
    if (o[0] === 169 && o[1] === 254) return 'link_local_address'
    if (o[0] === 127) return 'loopback_address'
    if (o[0] === 10) return 'private_address'
    if (o[0] === 172 && o[1] >= 16 && o[1] <= 31) return 'private_address'
    if (o[0] === 192 && o[1] === 168) return 'private_address'
    if (o[0] === 100 && o[1] >= 64 && o[1] <= 127) return 'cgnat_address'
    // 0.0.0.0/8: "this network", treat as loopback-equivalent.
    if (o[0] === 0) return 'loopback_address'
    // This server's own public address is the box itself.
    if (readOwnAddresses().v4.has(o.join('.'))) return 'loopback_address'
    return 'public'
  }

  // IPv6: minimal classification. Lower-case for case-insensitive match.
  const v6 = address.toLowerCase()
  if (v6 === '::1' || v6 === '0:0:0:0:0:0:0:1') return 'loopback_address'
  if (v6 === '::' || v6 === '0:0:0:0:0:0:0:0') return 'loopback_address'
  // ::ffff:0:0/96: IPv4-mapped IPv6. Re-classify the embedded IPv4.
  const mapped = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(v6)
  if (mapped) return classifyAddress(mapped[1])
  // fc00::/7: unique local
  if (/^f[cd]/.test(v6)) return 'private_address'
  // fe80::/10: link-local
  if (/^fe[89ab]/.test(v6)) return 'link_local_address'
  const groups = v6Groups(v6)
  if (groups) {
    // An IPv4 address carried in IPv6 in hex (the URL parser writes
    // [::ffff:127.0.0.1] as ::ffff:7f00:1, which the dotted pattern above
    // misses), mapped (::ffff:a.b.c.d) or compatible (::a.b.c.d): the
    // socket reaches that IPv4 address, so it is classified as one.
    const embedsV4 = groups.slice(0, 5).every((g) => g === 0) && (groups[5] === 0xffff || (groups[5] === 0 && groups[6] !== 0))
    if (embedsV4) {
      return classifyAddress([groups[6] >> 8, groups[6] & 0xff, groups[7] >> 8, groups[7] & 0xff].join('.'))
    }
    // An address in the prefix routed to this server is the box itself.
    if (isOwnV6(groups)) return 'loopback_address'
  }
  return 'public'
}

/** Test seam: forget the cached interface list. */
export function resetOwnAddressCacheForTests(): void {
  ownAddresses = null
  ownAddressesReadAt = 0
}

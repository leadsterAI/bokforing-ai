import { afterEach, describe, expect, it, vi } from 'vitest'

// The server's interfaces as on the preview box: two public IPv4 addresses
// and a routed IPv6 /64 on eth0, beside loopback and a docker bridge. Public
// ranges, not the documentation ones: those are refused by range already
// (upstream #5759), so they would not show the box being refused as itself.
vi.mock('node:os', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:os')>()
  return {
    ...actual,
    networkInterfaces: () => ({
      lo: [{ address: '127.0.0.1', family: 'IPv4', cidr: '127.0.0.1/8', internal: true, netmask: '255.0.0.0', mac: '' }],
      eth0: [
        { address: '185.12.64.7', family: 'IPv4', cidr: '185.12.64.7/32', internal: false, netmask: '255.255.255.255', mac: '' },
        { address: '185.12.64.9', family: 'IPv4', cidr: '185.12.64.9/32', internal: false, netmask: '255.255.255.255', mac: '' },
        { address: '2a01:4f8:c012:1ba4::1', family: 'IPv6', cidr: '2a01:4f8:c012:1ba4::1/64', internal: false, netmask: 'ffff:ffff:ffff:ffff::', mac: '', scopeid: 0 },
      ],
      docker0: [{ address: '172.17.0.1', family: 'IPv4', cidr: '172.17.0.1/16', internal: false, netmask: '255.255.0.0', mac: '' }],
    }),
  }
})

import { resetOwnAddressCacheForTests, validateWebhookUrl } from '../url-guard'

const none = async () => {
  const err = new Error('no records') as NodeJS.ErrnoException
  err.code = 'ENODATA'
  throw err
}
/** The URL's name resolves to exactly this address. */
function resolvingTo(address: string) {
  const answer = async () => [address]
  return address.includes(':')
    ? { resolve4: none as never, resolve6: answer as never }
    : { resolve4: answer as never, resolve6: none as never }
}

afterEach(() => resetOwnAddressCacheForTests())

describe('validateWebhookUrl: the server itself is never a destination', () => {
  it.each(['185.12.64.7', '185.12.64.9', '2a01:4f8:c012:1ba4::1', '2a01:4f8:c012:1ba4::beef', '64:ff9b::185.12.64.7'])(
    'refuses %s, an address of this server or its routed prefix',
    async (address) => {
      const result = await validateWebhookUrl('https://shop.example.se/', resolvingTo(address))
      expect(result).toMatchObject({ ok: false, reason: 'loopback_address' })
    },
  )

  it('lets a public address outside the box through, also next to its IPv6 prefix', async () => {
    expect(await validateWebhookUrl('https://shop.example.se/', resolvingTo('93.184.216.34'))).toMatchObject({ ok: true })
    expect(await validateWebhookUrl('https://shop.example.se/', resolvingTo('2a01:4f8:c012:1ba5::1'))).toMatchObject({ ok: true })
  })

  it('reads an IPv4 address carried in IPv6 as that IPv4 address, in the hex form the URL parser writes', async () => {
    // new URL('https://[::ffff:127.0.0.1]/').hostname is [::ffff:7f00:1]
    expect(await validateWebhookUrl('https://x.example/', resolvingTo('::ffff:7f00:1'))).toMatchObject({ ok: false, reason: 'loopback_address' })
    expect(await validateWebhookUrl('https://x.example/', resolvingTo('::ffff:a9fe:a9fe'))).toMatchObject({ ok: false, reason: 'metadata_address' })
    expect(await validateWebhookUrl('https://x.example/', resolvingTo('::ffff:b90c:4007'))).toMatchObject({ ok: false, reason: 'loopback_address' })
    expect(await validateWebhookUrl('https://x.example/', resolvingTo('::a00:1'))).toMatchObject({ ok: false, reason: 'private_address' })
  })

  it('still refuses loopback, private ranges and the metadata address by range', async () => {
    expect(await validateWebhookUrl('https://x.example/', resolvingTo('127.0.0.1'))).toMatchObject({ reason: 'loopback_address' })
    expect(await validateWebhookUrl('https://x.example/', resolvingTo('172.17.0.1'))).toMatchObject({ reason: 'private_address' })
    expect(await validateWebhookUrl('https://x.example/', resolvingTo('169.254.169.254'))).toMatchObject({ reason: 'metadata_address' })
  })
})

import { isBankIdEnabled } from '@/lib/auth/bankid-flags'

type Env = Record<string, string | undefined>

/**
 * Whether BankID runs here for a person without an account: the
 * identification a byrå's client connect link starts with (/anslut,
 * lib/auth/bankid-identification.ts). The tests made before the call goes
 * out: the BankID flag (lib/auth/bankid-flags.ts) and TIC's identity key
 * (extensions/general/tic/lib/bankid-client.ts). Without them the link's page
 * answers CLIENT_LINK_BANKID_UNAVAILABLE ("BankID svarar inte just nu") to
 * every client, so the places that send such a link ask here first. Its own
 * module, like skatteverket-here.ts.
 */
export function bankIdHere(env: Env = process.env): boolean {
  return isBankIdEnabled() && !!env.TIC_IDENTITY_API_KEY
}

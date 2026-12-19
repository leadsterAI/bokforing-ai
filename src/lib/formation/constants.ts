/**
 * Book a call with the founders ("Boka ett samtal"): the website's booking
 * page, linked with useSiteHref (lib/legal/use-site-href.ts), which knows where
 * the website answers while bokföring.ai has no address yet.
 */
export const FORMATION_BOOKING_PATH = '/boka'

/** Bolagsverket's e-service for registering an aktiebolag with cash capital. */
export const VERKSAMT_REGISTER_AB_URL = 'https://verksamt.se/starta-foretag/valj-foretagsform/aktiebolag'

/** Bolagsverket's fees for the e-service filing (2026): registration and the beneficial-owner report. */
export const BOLAGSVERKET_FEES = { registration: 2_400, beneficialOwner: 250 } as const

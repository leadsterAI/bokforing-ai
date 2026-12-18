import { getBranding } from '@/lib/branding/service'

/**
 * The brand as it stands at the head of a bank file's message id (the
 * pain.001 MsgId of a supplier payment batch and of a salary payment file):
 * A-Z and 0-9 only, at most nine of them. Free text in those files may carry
 * å, ä and ö, but an id built from our name ("Bokföring.ai" upper-cased)
 * would carry an Ö and a dot, and a bank's file check can refuse an id
 * outside plain letters and digits.
 *
 * Nine is the head the ids are sized for (the original's ACCOUNTED): a salary
 * payment's EndToEndId, <brand>-<org>-<YYYY-MM>-TX0001, is then exactly the 35
 * characters pain.001 allows. BOKFORINGAI (eleven) cut it to
 * "...-2027--TX0001", the same id every month of the year, and Danske Bank
 * and Swedbank refuse an EndToEndId they have seen within three months. So
 * "Bokföring.ai" becomes BOKFORING; "Kassabok" stays KASSABOK.
 */
export const BANK_FILE_BRAND_MAX = 9

export function bankFileBrand(appName: string = getBranding().appName): string {
  const ascii = appName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, BANK_FILE_BRAND_MAX)
  return ascii || 'PAY'
}

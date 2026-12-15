import { getBranding } from '@/lib/branding/service'

/**
 * The brand as it stands at the head of a bank file's message id (the
 * pain.001 MsgId of a supplier payment batch and of a salary payment file):
 * A-Z and 0-9 only. Free text in those files may carry å, ä and ö, but an id
 * built from our name ("Bokföring.ai" upper-cased) would carry an Ö and a
 * dot, and a bank's file check can refuse an id outside plain letters and
 * digits. "Bokföring.ai" becomes BOKFORINGAI; "Kassabok" stays KASSABOK.
 */
export function bankFileBrand(appName: string = getBranding().appName): string {
  const ascii = appName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
  return ascii || 'PAY'
}

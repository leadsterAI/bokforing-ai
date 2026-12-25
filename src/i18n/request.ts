import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { cookies } from 'next/headers'
import { getRequestConfig } from 'next-intl/server'
import { APP_TIME_ZONE, DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, type Locale } from './config'

type Messages = Record<string, unknown>

/**
 * bokföring.ai: under next dev (the preview) the server read the message file
 * once and kept it: a sync that added keys left them raw on the server while
 * the browser had them, so the page failed to hydrate until the app was
 * restarted. In development the file is read again whenever it has changed
 * (one stat per request). A production build imports it as before.
 */
const devCatalog = new Map<Locale, { mtimeMs: number; messages: Messages }>()

async function devMessages(locale: Locale): Promise<Messages> {
  const file = path.join(process.cwd(), 'src', 'messages', `${locale}.json`)
  const { mtimeMs } = await stat(file)
  const kept = devCatalog.get(locale)
  if (kept && kept.mtimeMs === mtimeMs) return kept.messages
  const messages = JSON.parse(await readFile(file, 'utf8')) as Messages
  devCatalog.set(locale, { mtimeMs, messages })
  return messages
}

export default getRequestConfig(async () => {
  const cookieStore = await cookies()
  const fromCookie = cookieStore.get(LOCALE_COOKIE)?.value
  const locale: Locale = isLocale(fromCookie) ? fromCookie : DEFAULT_LOCALE

  const messages =
    process.env.NODE_ENV === 'development'
      ? await devMessages(locale).catch(async () => (await import(`../messages/${locale}.json`)).default) // safe: the file as the build knows it
      : (await import(`../messages/${locale}.json`)).default

  return { locale, messages, timeZone: APP_TIME_ZONE }
})

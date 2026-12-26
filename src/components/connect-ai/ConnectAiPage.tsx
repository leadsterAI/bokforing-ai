'use client'

import { Fragment, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowUpRightIcon, CheckIcon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { copyToClipboard } from '@/lib/browser/copy-to-clipboard'
import { useBranding } from '@/lib/branding/brand-context'
import { AI_CLIENTS, type AiClient } from '@/lib/onboarding/ai-clients'
import { claudeConnectorLink, mcpServerUrl } from '@/lib/onboarding/checklist'
import { cn } from '@/lib/utils'
import { OTHER_AIS_ANCHOR } from '@/components/settings/agent-anchors'

/** Each AI's numbered steps (settings_api_keys steps_<set>_<n>, with a note each), as Koppla en agent's dialog has them. */
const STEPS: Record<AiClient, { set: string; count: number }> = {
  claude: { set: 'claude_signin', count: 3 },
  chatgpt: { set: 'chatgpt', count: 3 },
  grok: { set: 'grok', count: 3 },
}

/**
 * The step that asks for our address: Claude's link fills it in (step 1, the
 * address only for when it does not), ChatGPT and Grok paste it in step 2.
 */
const ADDRESS_STEP: Record<AiClient, number> = { claude: 1, chatgpt: 2, grok: 2 }

/** Claude's third note gives another first question ("en genomgång av bokföringen"): the sentence to copy stands there instead. */
const NOTE_LEFT_OUT: Partial<Record<AiClient, number>> = { claude: 3 }

/** The line under each AI's name on its tile, as on Koppla en agent. */
const TILE_SUB: Record<AiClient, string> = {
  claude: 'tile_claude_sub',
  chatgpt: 'tile_chatgpt_sub',
  grok: 'tile_grok_sub',
}

/** The address may break after a dot or a slash on a narrow screen, never inside a word. */
function breakableAddress(address: string) {
  return address.split(/(?<=[./])/).map((part, i) => (
    <Fragment key={i}>
      {part}
      <wbr />
    </Fragment>
  ))
}

/**
 * Our address, with a button that says what it does: the copy is this
 * page's one task for ChatGPT and Grok, so it is never a hover-only icon.
 */
function AddressCopy({ address }: { address: string }) {
  const t = useTranslations('connect_ai')
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  async function copy() {
    // The write is the first await, so the click's user activation still holds.
    const result = await copyToClipboard(address)
    setState(result === 'copied' ? 'copied' : 'failed')
    if (result === 'copied') window.setTimeout(() => setState('idle'), 2000)
  }
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 select-all rounded-md bg-muted px-3 py-2 font-mono text-xs">{breakableAddress(address)}</code>
        <Button type="button" variant="outline" onClick={() => void copy()}>
          {state === 'copied' ? <CheckIcon className="h-3.5 w-3.5" /> : null}
          {t(state === 'copied' ? 'copied' : 'copy')}
        </Button>
      </div>
      <p role="status" className="text-xs text-destructive">
        {state === 'failed' ? t('copy_failed') : ''}
      </p>
    </div>
  )
}

/**
 * bokföring.ai: what to say first, once the AI is connected, with its copy:
 * the one sentence that is enough (the MCP answer tells the AI the next job),
 * and then "gör nästa", again and again.
 */
function FirstWords({ name, label, menu = false }: { name: string; /** The line above the sentence, as the step it stands in says it. */ label: string; /** The AI shows our MCP prompts in its own menu (Claude's + › Bokföring.ai). */ menu?: boolean }) {
  const t = useTranslations('connect_ai')
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const sentence = t('first_prompt')
  async function copy() {
    const result = await copyToClipboard(sentence)
    setState(result === 'copied' ? 'copied' : 'failed')
    if (result === 'copied') window.setTimeout(() => setState('idle'), 2000)
  }
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-strong">{label}</p>
      <div className="flex flex-wrap items-center gap-2">
        <q className="min-w-0 rounded-md bg-muted px-3 py-2 text-sm text-strong">{sentence}</q>
        <Button type="button" variant="outline" onClick={() => void copy()}>
          {state === 'copied' ? <CheckIcon className="h-3.5 w-3.5" /> : null}
          {t(state === 'copied' ? 'first_copied' : 'first_copy')}
        </Button>
      </div>
      {/* One sentence a line: what Bokföring.ai and the AI do, then that "gör nästa" is enough. */}
      <p className="text-xs text-muted-foreground text-pretty">
        {t('first_note')
          .split(/(?<=[.!?])\s+/)
          .map((sentence, index) => (
            <span key={index} className="block">
              {sentence}
            </span>
          ))}
      </p>
      {/* Claude lists the same words in its own menu, + › Bokföring.ai (our MCP server's prompts). */}
      {menu && <p className="text-xs text-muted-foreground">{t('first_menu', { name })}</p>}
      <p role="status" className="text-xs text-destructive">
        {state === 'failed' ? t('first_copy_failed') : ''}
      </p>
    </div>
  )
}

function isAiClient(value: string | null): value is AiClient {
  return AI_CLIENTS.some((client) => client.id === value)
}

/**
 * bokföring.ai: Koppla din AI, for any AI, never straight into another site's
 * box. The
 * person picks Claude, ChatGPT or Grok, then reads that AI's few steps with
 * our address to copy and a button to that AI's own page. The pick is in the
 * address (?ai=), so a reload keeps it. What is connected was read on the
 * server, so the first picture is the page.
 */
export function ConnectAiPage({ origin, connected, otherConnected = false }: { origin: string | null; connected: AiClient[]; otherConnected?: boolean }) {
  const t = useTranslations('connect_ai')
  const tKeys = useTranslations('settings_api_keys')
  const { appName } = useBranding()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const fromAddress = params.get('ai')
  const [picked, setPicked] = useState<AiClient | null>(isAiClient(fromAddress) ? fromAddress : null)
  const base = origin ?? (typeof window === 'undefined' ? '' : window.location.origin)
  const address = base ? mcpServerUrl({ origin: base, client: picked ?? 'other' }) : ''
  const client = AI_CLIENTS.find((c) => c.id === picked) ?? null

  function pick(id: AiClient) {
    setPicked(id)
    const next = new URLSearchParams(params.toString())
    next.set('ai', id)
    router.replace(`${pathname}?${next.toString()}`, { scroll: false })
  }

  // Claude has a link that opens its Add custom connector box with the address
  // filled in; ChatGPT and Grok open their own connector pages.
  const openHref = !client || !base ? null : client.id === 'claude' ? claudeConnectorLink({ origin: base, appName }) : client.home

  /** What stands under step n of the picked AI: its button, our address, the warnings, the first sentence. */
  function stepExtras(n: number): ReactNode {
    if (!client) return null
    const last = STEPS[client.id].count
    return (
      <>
        {/* The one big button, as on Hem; the copy buttons are the quiet ways. */}
        {n === 1 && openHref && (
          <Button asChild size="lg" wrap>
            <a href={openHref} target="_blank" rel="noopener noreferrer">
              {tKeys('connect_open', { name: client.name })}
              <ArrowUpRightIcon className="h-4 w-4" />
            </a>
          </Button>
        )}
        {n === ADDRESS_STEP[client.id] && address && (
          <div className="space-y-1.5">
            {/* Claude's link fills the address in: there it is only for when it does not, said quietly. ChatGPT's and
                Grok's step already says to paste the address below, so it stands under the step with no label. */}
            {client.id === 'claude' && <p className="text-xs text-muted-foreground">{t('address_fallback')}</p>}
            <AddressCopy address={address} />
          </div>
        )}
        {n === 2 && client.id === 'claude' && <p className="text-xs text-muted-foreground">{t('claude_warnings')}</p>}
        {n === last && (
          <FirstWords
            name={client.name}
            label={NOTE_LEFT_OUT[client.id] === n ? t('first_label_new_chat') : t('first_label', { name: client.name })}
            menu={client.id === 'claude'}
          />
        )}
      </>
    )
  }

  return (
    <div className="space-y-8">
      <PageHeader title={t('title')} />

      <section className="max-w-[720px] space-y-4">
        {/* One sentence a line (our rule). */}
        {/* An AI already at work with a key: said first, so nobody connects one again by mistake. */}
        {otherConnected && (
          // A div, not a p: the icon draws a div of its own, which a p cannot hold.
          <div className="flex items-center gap-1.5 text-sm text-foreground">
            <CheckIcon className="h-4 w-4 shrink-0 text-success" aria-hidden />
            <span>{t('other_connected')}</span>
          </div>
        )}
        <div className="space-y-0.5 text-[13px] text-muted-foreground">
          <p>{t('lead_pick')}</p>
          <p>{t('lead_does')}</p>
        </div>

        <div className="@container">
          <div role="group" aria-label={t('pick_aria')} className="grid grid-cols-1 gap-2 @[30rem]:grid-cols-3">
            {AI_CLIENTS.map((c) => {
              const isPicked = picked === c.id
              const isConnected = connected.includes(c.id)
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={isPicked}
                  onClick={() => pick(c.id)}
                  className={cn(
                    'flex min-h-[60px] items-center gap-3 rounded-lg p-3 text-left transition-[background-color,box-shadow] duration-150 bg-control shadow-raised hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    isPicked && 'ring-2 ring-foreground/80',
                  )}
                >
                  <span aria-hidden className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border bg-background">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={c.logo} alt="" className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">{c.name}</span>
                    <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">
                      {isConnected ? (
                        <span className="inline-flex items-center gap-1 text-foreground">
                          <CheckIcon className="h-3 w-3" />
                          {t('connected')}
                        </span>
                      ) : (
                        tKeys(TILE_SUB[c.id])
                      )}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* Until an AI is picked nothing stands here: the lines above already say to pick one. */}
      <section className="max-w-[720px]" aria-live="polite">
        {!client ? null : (
          <div className="space-y-4 rounded-lg p-5 bg-control shadow-raised">
            <h2 className="text-[15px] font-medium text-strong">{t('steps_title', { name: client.name })}</h2>
            {/* Each step holds what it needs: the button in step 1, the address where it is pasted, the first
                sentence in the last step. Nothing is said twice. */}
            <ol className="space-y-5">
              {Array.from({ length: STEPS[client.id].count }, (_, i) => i + 1).map((n) => (
                <li key={n} className="grid grid-cols-[20px_minmax(0,1fr)] items-baseline gap-3 text-[13px]">
                  <span className="inline-grid h-5 w-5 place-items-center rounded-full border border-border text-xs tabular-nums text-muted-foreground">
                    {n}
                  </span>
                  <div className="min-w-0 space-y-3">
                    <p>
                      {tKeys(`steps_${STEPS[client.id].set}_${n}`, { appName })}
                      {NOTE_LEFT_OUT[client.id] !== n && (
                        <span className="text-muted-foreground">
                          {' · '}
                          {tKeys(`steps_${STEPS[client.id].set}_${n}_note`, { appName })}
                        </span>
                      )}
                    </p>
                    {stepExtras(n)}
                  </div>
                </li>
              ))}
            </ol>

            <p className="text-xs text-muted-foreground">{t('done_hint', { name: client.name })}</p>
          </div>
        )}
      </section>

      {/* Other clients (Gemini, Copilot, Claude Code, Cursor, any MCP client) and API keys: the developer page, one click away. */}
      <p className="max-w-[720px] text-xs text-muted-foreground">
        <Link href={`/settings/api#${OTHER_AIS_ANCHOR}`} className="underline decoration-foreground/25 underline-offset-[3px] hover:text-foreground">
          {t('other_ways')}
        </Link>
      </p>
    </div>
  )
}

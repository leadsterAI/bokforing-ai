'use client'

import { useRef, useState, type RefObject } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { ToastAction } from '@/components/ui/toast'
import { useToast } from '@/components/ui/use-toast'
import { CheckIcon, ClipboardDocumentIcon } from '@/components/icons'
import { cn } from '@/lib/utils'

/**
 * Hem's one thing to do now (lib/next-thing): what it is in plain words, who
 * does it, and one button. For the person's AI the button copies the prompt
 * to paste into Claude, ChatGPT or Grok; for the person it opens the page.
 * The words are written on the server (hem-now-section.tsx); this part only
 * copies.
 */
export interface HemNowProps {
  kicker: string
  title: string
  body: string
  action:
    | {
        kind: 'copy'
        label: string
        done: string
        failed: string
        prompt: string
        note: string
        /** The AI's name in the note, opening an empty chat there (lib/onboarding/ai-clients.ts aiChatLink: nothing in the address). */
        noteLink?: { text: string; href: string }
      }
    | {
        kind: 'link'
        label: string
        href: string
        /** An authority's own e-service (Bolagsverket's): opens in a new tab. */
        external?: boolean
      }
    | null
  /** For work the AI does: the quiet way to do it by hand. */
  byHand: { label: string; href: string } | null
  /** A deadline the person may already have done: marked done here in one press, with Ångra in the line that says so. */
  markDone?: HemMarkDone | null
}

export interface HemMarkDone {
  label: string
  /** POST /api/deadlines/[id]/complete. */
  url: string
  /** Said once it is marked: "Markerat som gjort." */
  done: string
  undo: string
  failed: string
}

/** Copies through the clipboard API, else through a selected field (older Safari, http). */
export async function copyText(text: string, field: HTMLTextAreaElement | null): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    if (!field) return false
    field.hidden = false
    field.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    field.hidden = true
    return ok
  }
}

export type HemCopyAction = Extract<HemNowProps['action'], { kind: 'copy' }>

/** The button that copies the prompt: both words in one cell, the one not shown kept invisible, so it keeps its width when it says Kopierat and nothing beside it moves. */
export function CopyButton({
  action,
  copied,
  onCopy,
  size,
  variant,
}: {
  action: HemCopyAction
  copied: boolean
  onCopy: () => void
  size?: 'lg' | 'default'
  variant?: 'default' | 'outline'
}) {
  return (
    <Button size={size} variant={variant} wrap onClick={onCopy}>
      <span className="grid">
        <span className={cn('col-start-1 row-start-1 inline-flex items-center gap-1.5', copied && 'invisible')}>
          <ClipboardDocumentIcon className="size-4 shrink-0" aria-hidden />
          {action.label}
        </span>
        <span className={cn('col-start-1 row-start-1 inline-flex items-center justify-center gap-1.5', !copied && 'invisible')}>
          <CheckIcon className="size-4 shrink-0" aria-hidden />
          {action.done}
        </span>
      </span>
    </Button>
  )
}

export function HemNow({ kicker, title, body, action, byHand, markDone }: HemNowProps) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no')
  const field = useRef<HTMLTextAreaElement>(null)

  return (
    <div className="pt-4 md:pt-6">
      <section aria-labelledby="hem-now-title" className="max-w-[38rem]">
        <p className="text-sm font-medium text-muted-foreground">{kicker}</p>
        <h2 id="hem-now-title" className="mt-1.5 text-xl font-semibold leading-snug tracking-[-0.01em] text-strong text-balance">
          {title}
        </h2>
        {/* One sentence a line. */}
        <p className="mt-2 text-base leading-relaxed text-muted-foreground text-pretty">
          {body.split(/(?<=[.!?])\s+/).map((sentence, index) => (
            <span key={index} className="block">
              {sentence}
            </span>
          ))}
        </p>

        {(action || byHand) && (
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            {action?.kind === 'copy' && (
              <CopyButton
                action={action}
                copied={copied === 'yes'}
                size="lg"
                onCopy={async () => {
                  setCopied((await copyText(action.prompt, field.current)) ? 'yes' : 'failed')
                }}
              />
            )}
            {action?.kind === 'link' && (
              <Button asChild size="lg" wrap>
                {action.external ? (
                  <a href={action.href} target="_blank" rel="noopener noreferrer">
                    {action.label}
                  </a>
                ) : (
                  <Link href={action.href}>{action.label}</Link>
                )}
              </Button>
            )}
            {byHand && (
              <Link
                href={byHand.href}
                className="inline-flex min-h-10 items-center text-sm text-foreground/80 underline decoration-foreground/25 underline-offset-[3px] hover:text-strong hover:decoration-foreground/60"
              >
                {byHand.label}
              </Link>
            )}
            {markDone && <MarkDoneButton markDone={markDone} />}
          </div>
        )}

        {action?.kind === 'copy' && <CopyNote action={action} copied={copied} field={field} />}
      </section>

    </div>
  )
}

/**
 * Marks a deadline done (the same call as Frister's Markera klar), then lets Hem
 * draw its next thing. The line that says so carries Ångra, which takes it back.
 */
function MarkDoneButton({ markDone }: { markDone: HemMarkDone }) {
  const router = useRouter()
  const { toast } = useToast()
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  const post = async (done: boolean) => {
    const response = await fetch(markDone.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_completed: done }),
    }).catch(() => null) // safe: a request that never answered is said as the failure line
    return !!response?.ok
  }
  const mark = async () => {
    setState('busy')
    if (!(await post(true))) {
      setState('failed')
      return
    }
    toast({
      title: markDone.done,
      action: (
        <ToastAction altText={markDone.undo} onClick={() => void post(false).then(() => router.refresh())}>
          {markDone.undo}
        </ToastAction>
      ),
    })
    router.refresh()
  }
  return (
    <>
      <button
        type="button"
        onClick={mark}
        disabled={state === 'busy'}
        aria-busy={state === 'busy'}
        className="inline-flex min-h-10 items-center text-sm text-foreground/80 underline decoration-foreground/25 underline-offset-[3px] hover:text-strong hover:decoration-foreground/60 disabled:opacity-60"
      >
        {markDone.label}
      </button>
      {state === 'failed' && (
        <span role="status" className="basis-full text-sm leading-relaxed text-muted-foreground">
          {markDone.failed}
        </span>
      )}
    </>
  )
}

/** Under a copy button: where to paste it (or that the copy failed), and the field the copy goes through, shown to copy by hand when no copy works. */
export function CopyNote({
  action,
  copied,
  field,
}: {
  action: HemCopyAction
  copied: 'no' | 'yes' | 'failed'
  field: RefObject<HTMLTextAreaElement | null>
}) {
  return (
    <>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground" aria-live="polite">
        {copied === 'failed' ? action.failed : <NoteWithLink note={action.note} link={action.noteLink} />}
      </p>
      <Textarea
        ref={field}
        readOnly
        hidden={copied !== 'failed'}
        value={action.prompt}
        aria-label={action.label}
        rows={4}
        className="mt-2 resize-none"
        onFocus={(event) => event.currentTarget.select()}
      />
    </>
  )
}

/** "Klistra in det i Claude.", the AI's name a link to a new chat there, so pasting is one press away. */
export function NoteWithLink({ note, link }: { note: string; link?: { text: string; href: string } }) {
  const at = link ? note.indexOf(link.text) : -1
  if (!link || at < 0) return <>{note}</>
  return (
    <>
      {note.slice(0, at)}
      <a
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-foreground/80 underline decoration-foreground/25 underline-offset-[3px] hover:text-strong hover:decoration-foreground/60"
      >
        {link.text}
      </a>
      {note.slice(at + link.text.length)}
    </>
  )
}

/** Hem's foot: everything else that waits, and what is done, one click away. */
export function HemNowLinks({ links }: { links: { label: string; href: string }[] }) {
  return (
    <p className="mt-12 flex max-w-[38rem] flex-wrap gap-x-6">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="inline-flex min-h-10 items-center text-sm text-muted-foreground underline decoration-foreground/20 underline-offset-[3px] hover:text-strong hover:decoration-foreground/50"
        >
          {link.label}
        </Link>
      ))}
    </p>
  )
}

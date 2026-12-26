'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { CopyButton, NoteWithLink, copyText, type HemNowProps } from './HemNow'

/**
 * Hem's whole list (?vy=allt): everything that waits, in the order Hem and
 * the person's AI take it (lib/next-thing listNextThings), each step in Hem's
 * own words with its own button. The first is the one Hem shows now; the
 * words are written on the server (hem-now-section.tsx HemAllSection).
 */
export interface HemAllItem extends HemNowProps {
  key: string
}

export function HemAll({ items }: { items: HemAllItem[] }) {
  return (
    <ol className="max-w-[38rem] pt-4 md:pt-6">
      {items.map((item, index) => (
        <HemAllRow key={item.key} item={item} first={index === 0} />
      ))}
    </ol>
  )
}

function HemAllRow({ item, first }: { item: HemAllItem; first: boolean }) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no')
  const field = useRef<HTMLTextAreaElement>(null)
  const { action, byHand } = item
  // The first is the thing to do now, as Hem shows it; the rest follow quieter.
  const variant = first ? 'default' : 'outline'

  return (
    <li className="border-b-hairline py-5 first:pt-0 last:border-b-0">
      {first && <p className="text-sm font-medium text-muted-foreground">{item.kicker}</p>}
      <h2 className={first ? 'mt-1 text-base font-semibold leading-snug text-strong text-balance' : 'text-base font-semibold leading-snug text-strong text-balance'}>
        {item.title}
      </h2>
      {/* One sentence a line. */}
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground text-pretty">
        {item.body.split(/(?<=[.!?])\s+/).map((sentence, index) => (
          <span key={index} className="block">
            {sentence}
          </span>
        ))}
      </p>

      {(action || byHand) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          {action?.kind === 'copy' && (
            <CopyButton
              action={action}
              copied={copied === 'yes'}
              variant={variant}
              onCopy={async () => {
                setCopied((await copyText(action.prompt, field.current)) ? 'yes' : 'failed')
              }}
            />
          )}
          {action?.kind === 'link' && (
            <Button asChild variant={variant} wrap>
              <Link href={action.href}>{action.label}</Link>
            </Button>
          )}
          {byHand && (
            <Link
              href={byHand.href}
              className="inline-flex min-h-7 items-center text-sm text-foreground/80 underline decoration-foreground/25 underline-offset-[3px] pointer-coarse:min-h-10 hover:text-strong hover:decoration-foreground/60"
            >
              {byHand.label}
            </Link>
          )}
        </div>
      )}

      {action?.kind === 'copy' && (
        <>
          {/* Where to paste it, once it is copied: said on every row it would be the same line five times. */}
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground empty:hidden" aria-live="polite">
            {copied === 'failed' ? action.failed : copied === 'yes' ? <NoteWithLink note={action.note} link={action.noteLink} /> : null}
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
      )}
    </li>
  )
}

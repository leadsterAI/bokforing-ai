'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { ChevronRightIcon } from '@/components/icons'
import { CopyButton, CopyNote, copyText, type HemNowProps } from './HemNow'

/**
 * Hem's whole list (?vy=allt): everything that waits, in the order Hem and
 * the person's AI take it (lib/next-thing listNextThings). One handover at
 * the top (one prompt for all of it, or Koppla din AI), then each step as one
 * line that opens the page where it is done. The words are written on the
 * server (hem-now-section.tsx HemAllSection).
 */
export interface HemAllRowItem {
  key: string
  title: string
  href: string
  /** The person's own step while an AI is connected (the AI cannot do it): marked, so the one handover is not read as all of it. */
  yours: string | null
}

export interface HemAllTop {
  body: string
  action: HemNowProps['action']
}

export function HemAll({ top, rows }: { top: HemAllTop | null; rows: HemAllRowItem[] }) {
  return (
    <div className="max-w-[38rem] pt-4 md:pt-6">
      {top && <HemAllHandover top={top} />}
      <ul className={top ? 'mt-6' : undefined}>
        {rows.map((row) => (
          <li key={row.key} className="border-b-hairline last:border-b-0">
            <Link
              href={row.href}
              className="group flex min-h-12 items-center gap-3 py-3 text-base leading-snug text-strong text-pretty"
            >
              <span className="min-w-0 flex-1">
                <span className="group-hover:underline group-hover:decoration-foreground/40 group-hover:underline-offset-[3px]">{row.title}</span>
                {/* Right after its words, not out at the edge: on a wide screen it stood far from what it marks. */}
                {row.yours && ' '}
                {row.yours && (
                  <span className="ml-1 inline-block whitespace-nowrap rounded-full border-hairline px-2 align-[1px] text-sm leading-6 text-muted-foreground">
                    {row.yours}
                  </span>
                )}
              </span>
              <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The one handover: a prompt that gives the AI all of it, or the way to connect one. */
function HemAllHandover({ top }: { top: HemAllTop }) {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no')
  const field = useRef<HTMLTextAreaElement>(null)
  const { action } = top

  return (
    <section aria-label={action?.label}>
      <p className="text-base leading-relaxed text-muted-foreground text-pretty">
        {top.body.split(/(?<=[.!?])\s+/).map((sentence, index) => (
          <span key={index} className="block">
            {sentence}
          </span>
        ))}
      </p>
      {action?.kind === 'copy' && (
        <>
          <div className="mt-4">
            <CopyButton
              action={action}
              copied={copied === 'yes'}
              size="lg"
              onCopy={async () => {
                setCopied((await copyText(action.prompt, field.current)) ? 'yes' : 'failed')
              }}
            />
          </div>
          <CopyNote action={action} copied={copied} field={field} />
        </>
      )}
      {action?.kind === 'link' && (
        <div className="mt-4">
          <Button asChild size="lg" wrap>
            <Link href={action.href}>{action.label}</Link>
          </Button>
        </div>
      )}
    </section>
  )
}

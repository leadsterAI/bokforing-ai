import type { ReactNode } from 'react'
import { Link, Painting } from './ui'

// The painted band with one big number, and the three trust columns under it.
// Same measures as theirs on the start page and the agency page.

/** Full-width painted sky with a big number and one line under it. */
export function ProofBand({ number, line }: { number: string; line: string }) {
  return (
    <section className="sky relative mb-[72px] mt-[72px] overflow-hidden min-[900px]:mb-[88px]">
      <Painting position="50% 30%" />
      <div className="site-container relative z-10 flex min-h-[clamp(420px,52vw,640px)] flex-col items-center justify-center py-16 text-center">
        <p className="serif text-[clamp(5.5rem,3rem+11vw,12.5rem)] leading-[0.9] tracking-[-0.035em] [text-shadow:0_0_60px_rgb(255_255_255/0.7)]">{number}</p>
        <p className="serif mt-[18px] max-w-[20ch] text-balance text-[clamp(1.5rem,1rem+1.6vw,2.4rem)] leading-[1.15] tracking-[-0.015em] [text-shadow:0_0_40px_rgb(255_255_255/0.8)]">{line}</p>
      </div>
    </section>
  )
}

export type TrustColumn = { label: string; title: string; text: ReactNode; more?: ReactNode }

/** Three columns: a small label, a title and a muted text, the heading for screen readers only. */
export function Trust({ heading, cols }: { heading: string; cols: TrustColumn[] }) {
  return (
    <section className="site-container pb-20 md:pb-24" aria-labelledby="fortroende">
      <h2 id="fortroende" className="sr-only">{heading}</h2>
      <div className="grid grid-cols-1 gap-12 md:grid-cols-3">
        {cols.map((c) => (
          <div key={c.label}>
            <p className="text-[13px] font-medium text-muted">{c.label}</p>
            <p className="mt-4 text-[16px] leading-[1.4] text-ink">{c.title}</p>
            <p className="mt-3 break-words text-[14.5px] leading-[1.6] text-muted">{c.text}</p>
            {c.more}
          </div>
        ))}
      </div>
    </section>
  )
}

/** The link under the first column. */
export function TrustLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="tap mt-3 inline-block text-[14px] text-ink underline underline-offset-4 transition-colors hover:text-muted">
      {children}
    </Link>
  )
}

// The "build on top" picture shared by the home page and /byraer, as theirs: your own boxes,
// a blue bus and stem with API · MCP · webhooks on it, and the system's parts below. It builds
// itself once when it comes into view (the bygg-* rules in index.css).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BRAND } from './ui'
import { inViewAsLeft } from './keepPlace'

// Small line icons for the picture.
const ICON: Record<string, React.ReactNode> = {
  system: <path d="M3.5 5.5h17v13h-17zM3.5 9.5h17M8.5 9.5v9" />,
  agent: <><rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="2.6" fill="#fff" stroke="none" /></>,
  rapport: <path d="M5 19.5h14M7.5 16.5v-5M12 16.5v-9M16.5 16.5v-7" />,
  oversikt: <path d="M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z" />,
  bok: <path d="M6.5 3.5h11v17h-11zM9.5 8h5M9.5 11.5h5M9.5 15h3" />,
  faktura: <path d="M6.5 3.5h11v17l-2-1.4-1.8 1.4-1.7-1.4-1.7 1.4-1.8-1.4-2 1.4zM9.5 8.5h5M9.5 12h5" />,
  betal: <path d="M3.5 6.5h17v11h-17zM3.5 10h17M7 14h3" />,
  sign: <path d="M4 17c2-4 3.5-4 4.5-1.5s2.5 2.5 4-1 3-2.5 4 0 2 1.5 3.5 1M4 20h16" />,
  dok: <path d="M8.5 3.5h9v14h-9zM6 6.5v14h9M11 8h4M11 11h4M11 14h2" />,
  moms: <path d="M6 18 18 6M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM16 17.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />,
  bokslut: <path d="M12 6.5C10.5 5.2 8.2 4.5 4.5 4.5v13c3.7 0 6 .7 7.5 2 1.5-1.3 3.8-2 7.5-2v-13c-3.7 0-6 .7-7.5 2Zm0 0v13" />,
}

export type BuildIcon = keyof typeof ICON | 'kontroll' | 'minne' | 'kunskap'

function Icon({ name, size = 16 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {ICON[name]}
    </svg>
  )
}

/** A part's mark: a line icon, or the coloured marks for controls, memory and knowledge. */
function CoreIcon({ name }: { name: BuildIcon }) {
  if (name === 'kontroll')
    return (
      <span className="grid h-4 w-4 place-items-center rounded-full bg-[#1f8a4c] text-white">
        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </span>
    )
  if (name === 'minne') return <svg width="14" height="16" viewBox="0 0 24 24" className="text-[#2563eb]"><path d="M6 3h12v18l-6-4-6 4z" fill="currentColor" /></svg>
  if (name === 'kunskap')
    return (
      <svg width="20" height="16" viewBox="0 0 24 20">
        <path d="M1 3a2 2 0 0 1 2-2h6l2 2.5h10a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z" fill="#c98a3a" />
        <path d="M1 7.5h22V17a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2z" fill="#e0a253" />
      </svg>
    )
  return <Icon name={name} size={20} />
}

export type BuildItem = [BuildIcon, string, string]

export function BuildDiagram({ ownLabel, own, core, points = [] }: { ownLabel: string; own: BuildItem[]; core: BuildItem[]; points?: [string, string][] }) {
  // When the picture comes into view it builds itself as theirs: your own boxes rise one by one,
  // their lines drop to the bus, the bus spreads, the stem runs down, the label shows, then the core boxes rise.
  const pic = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  // In the window when a reload draws the page again: built at once, as it was left.
  const [asLeft, setAsLeft] = useState(false)
  const builtAtOnce = useRef(false)
  useLayoutEffect(() => {
    if (!pic.current || !inViewAsLeft(pic.current)) return
    builtAtOnce.current = true
    setAsLeft(true)
    setSeen(true)
  }, [])
  useEffect(() => {
    const el = pic.current
    if (!el || builtAtOnce.current) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true)
        io.disconnect()
      }
    }, { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div className="mt-10 rounded-[18px] border border-line bg-[#fbfaf8] p-2">
      <div ref={pic} data-syns={seen ? '1' : undefined} data-as-left={asLeft ? '' : undefined} className="bygg rounded-xl bg-bg-soft px-5 pb-9 pt-10 min-[900px]:px-12 min-[900px]:pb-12 min-[900px]:pt-[52px]">
        <p className="mb-2.5 text-[12px] font-medium text-muted">{ownLabel}</p>
        <ul className="grid grid-cols-3 gap-3.5 max-[719px]:grid-cols-1 max-[719px]:gap-2">
          {own.map(([icon, a, b], i) => (
            <li
              key={a}
              className="bygg-egen relative flex items-start gap-[11px] rounded-xl border border-line bg-white px-4 py-3.5 shadow-[0_1px_2px_rgb(26_20_16/0.04)] max-[719px]:px-3.5 max-[719px]:py-3"
              style={{ '--i': i } as React.CSSProperties}
            >
              <span className="grid h-5 w-5 shrink-0 place-items-center text-ink"><CoreIcon name={icon} /></span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[15px] font-medium leading-[1.3]">{a}</span>
                <span className="text-[13px] leading-[1.4] text-muted">{b}</span>
              </span>
            </li>
          ))}
        </ul>
        {/* The one way in: a bus under your own boxes, a stem down into the system, the label on it */}
        <div aria-hidden className="relative h-[76px] max-[719px]:h-16">
          <span className="bygg-buss absolute left-[calc(16.6667%-4.66667px)] right-[calc(16.6667%-4.66667px)] top-5 h-[1.5px] bg-[#2563eb] max-[719px]:hidden" />
          <span className="bygg-stam absolute bottom-0 left-1/2 top-5 -ml-[0.75px] w-[1.5px] bg-[#2563eb] max-[719px]:top-0" />
          <span className="bygg-text absolute left-1/2 top-[34px] -translate-x-1/2 whitespace-nowrap rounded-[7px] border border-[#2563eb]/25 bg-white px-2.5 py-[3px] font-mono text-[11.5px] leading-[1.4] text-[#2563eb] max-[719px]:top-5">
            API · MCP · webhooks
          </span>
        </div>
        <div className="rounded-2xl border border-line bg-white/45 p-2">
          <p className="mx-1 mb-2 mt-0.5 flex items-center gap-[7px] text-[12px] font-medium leading-[1.2] text-muted">
            <span aria-hidden className="grid h-4 w-4 shrink-0 place-items-center rounded-[4px] bg-ink text-[8px] font-semibold text-white">b</span>
            {BRAND.displayName}
          </p>
          <ul className="grid grid-cols-4 gap-px overflow-hidden rounded-[11px] border border-line bg-ink/[0.07] shadow-[0_1px_2px_rgb(26_20_16/0.04),0_18px_40px_-26px_rgb(26_20_16/0.28)] max-[899px]:grid-cols-2 max-[719px]:grid-cols-1">
            {core.map(([icon, a, b], i) => (
              <li
                key={a}
                className="bygg-kloss flex min-w-0 flex-col gap-[3px] bg-white px-4 pb-[18px] pt-4 max-[719px]:grid max-[719px]:grid-cols-[20px_minmax(0,1fr)] max-[719px]:gap-x-3 max-[719px]:gap-y-px max-[719px]:px-3.5 max-[719px]:py-3"
                style={{ '--i': i } as React.CSSProperties}
              >
                <span className="mb-2 grid h-5 w-5 place-items-center text-ink max-[719px]:row-span-2 max-[719px]:mb-0 max-[719px]:mt-px"><CoreIcon name={icon} /></span>
                <span className="text-[15px] font-medium leading-[1.3]">{a}</span>
                <span className="text-[13px] leading-[1.4] text-muted">{b}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {points.length > 0 && <ul className="grid grid-cols-3 gap-3.5 px-12 pb-6 pt-[26px] max-[899px]:grid-cols-1 max-[899px]:gap-[18px] max-[899px]:px-4 max-[899px]:pb-[18px] max-[899px]:pt-[22px]">
        {points.map(([a, b]) => (
          <li key={a} className="pr-4">
            <h3 className="text-[16px] font-semibold leading-[1.35]">{a}</h3>
            <p className="mt-1 text-[15px] leading-[1.5] text-muted">{b}</p>
          </li>
        ))}
      </ul>}
    </div>
  )
}

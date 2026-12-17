// Pictures shared by the agency pages (/byraer and /byraer/flytt).
import { WindowBar } from '../ui'

/** What the agency runs in one system, each with a 15 px line drawing. */
const MODULES: [string, React.ReactNode][] = [
  ['Klientöversikt', <path d="M4 4.5h6.5V11H4zM13.5 4.5H20V11h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z" />],
  ['Klientinloggning', <path d="M14 4.5h3.5A1.5 1.5 0 0 1 19 6v12a1.5 1.5 0 0 1-1.5 1.5H14M10 8l4 4-4 4M14 12H4.5" />],
  ['Bokföring', <path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H19v13.5H6.5A1.5 1.5 0 0 0 5 19V5.5Zm0 13.5a1.5 1.5 0 0 0 1.5 1.5H19M9 8h6" />],
  ['Underlag', <path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V3.5Zm7 0V8h4M9.5 12.5h5M9.5 16h5" />],
  ['Fakturor', <path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4v-17ZM9 8h6M9 11.5h6M9 15h3" />],
  ['Betalningar', <path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h14A1.5 1.5 0 0 1 20.5 7v10a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17V7Zm0 3h17M7 15h3" />],
  ['Lön och AGI', <path d="M12 11.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6ZM5.5 20c.6-3.3 3.2-5.2 6.5-5.2s5.9 1.9 6.5 5.2" />],
  ['Moms', <path d="M6 18 18 6M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM16 17.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />],
  ['Bokslut', <path d="M4.5 6A1.5 1.5 0 0 1 6 4.5h12A1.5 1.5 0 0 1 19.5 6v12a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6Zm0 3.5h15M9 14l2 2 4-4" />],
  ['Årsredovisning', <path d="M7 3.5h10A1.5 1.5 0 0 1 18.5 5v14a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5ZM9 17v-3M12 17V9.5M15 17v-5" />],
  // Theirs has Signeringar here; BankID signing is not on this installation, so the tile is the group map, which is.
  ['Koncern', <path d="M10 3.5h4v4h-4zM12 7.5v3.5M6.5 13.5V11h11v2.5M4.5 13.5h4v4h-4zM15.5 13.5h4v4h-4z" />],
  ['Aktiebok', <path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.5 19.5c.5-3 2.7-4.8 5.5-4.8s5 1.8 5.5 4.8M15.5 5.3a3 3 0 0 1 0 5.4M17.5 14.9c1.6.6 2.7 2.2 3 4.6" />],
]

export function Overview({ cols = 3, more = 'Det som saknas bygger ni själva via API och MCP' }: { cols?: 2 | 3; more?: string }) {
  return (
    <div className="overflow-hidden rounded-[14px] border border-[rgb(26_20_16/0.08)] bg-white shadow-[0_1px_2px_rgb(26_20_16/0.04),0_24px_48px_-28px_rgb(26_20_16/0.3)]">
      <WindowBar title="Översikt" />
      <ul className={`grid grid-cols-2 gap-1.5 px-4 pb-4 pt-3.5 ${cols === 3 ? 'sm:grid-cols-3' : ''}`} aria-label="I samma system">
        {MODULES.map(([m, icon]) => (
          <li key={m} className="flex min-w-0 items-center gap-[9px] whitespace-nowrap rounded-[10px] border border-[rgb(26_20_16/0.08)] bg-white py-[7px] pl-[7px] pr-2.5 text-[13px] font-medium leading-[1.25]">
            <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[7px] bg-[#f3f1ec] text-ink-2" aria-hidden>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                {icon}
              </svg>
            </span>
            {/* As theirs: a long name runs on under the next tile instead of ending in an ellipsis. */}
            <span>{m}</span>
          </li>
        ))}
        <li className="col-span-full flex items-center justify-center gap-[9px] rounded-[10px] border border-dashed border-[rgb(26_20_16/0.18)] px-3 py-2.5 text-[13px] leading-[1.25] text-muted">
          <span className="mr-[2px] text-ink" aria-hidden>+</span>
          {more}
        </li>
      </ul>
    </div>
  )
}

'use client'

import { createContext, useContext, useLayoutEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ChevronRightIcon } from '@/components/icons'
import { HelpPopover } from '@/components/ui/help-popover'
import { useBranding } from '@/lib/branding/brand-context'
import { PageHeaderParent } from '@/components/ui/page-header'
import { ENABLED_EXTENSION_IDS } from '@/lib/extensions/_generated/enabled-extensions'
import {
  SETTINGS_SECTIONS_IN_AGENTS,
  SETTINGS_SECTION_PARENT,
  settingsMessageKey,
  visibleSettingsSections,
  type SettingsGroupKey,
} from '@/lib/navigation/settings-sections'
import { useCameFrom } from '@/components/dashboard/use-came-from'
import { useCompany } from '@/contexts/CompanyContext'
import { byraGroupLabel, useByraSettingsScope } from './useSettingsNavItems'

/**
 * The top bar of every settings page (V7 shell, design convention 2): it
 * names the section as the sidebar does, with the group it sits in before it
 * ("Bokföring › Räkenskapsår"), the section's help behind the "?" and the
 * section's own action at the right end. The active company is named once,
 * in the sidebar's company row, not again here. The section draws no second title:
 * its SettingsSectionHeader hands its help and action up here through the
 * slots below (SettingsRows.tsx).
 *
 * The title comes from the URL and the sections' own map, so it is on the
 * server render and can never differ from the sidebar's label. A page reached
 * from a hub (the bank under Kopplingar) names its hub as a link before it,
 * and a page opened from another (?fran=kallor) names that page instead. A
 * section the shell files under Agenter (Koppla en agent) carries that
 * area's label, without a group.
 */

interface TopBarSlots {
  help: HTMLElement | null
  action: HTMLElement | null
  /** bokföring.ai: the bar draws the section's "?" itself (BAR_DRAWN_HELP), so the page's header hands up none. */
  helpDrawn: boolean
}

const SettingsTopBarContext = createContext<TopBarSlots | null>(null)

/** The top bar's slots, or null outside the settings layout (a section embedded elsewhere draws its own header). */
export function useSettingsTopBarSlots(): TopBarSlots | null {
  return useContext(SettingsTopBarContext)
}

/** Renders `children` into a slot of the settings top bar once the bar is mounted. */
export function SettingsTopBarPortal({ slot, children }: { slot: 'help' | 'action'; children: React.ReactNode }) {
  const target = useContext(SettingsTopBarContext)?.[slot]
  return target ? createPortal(children, target) : null
}

/**
 * bokföring.ai: the sections whose page passes settings_intro.<section> as its
 * help (with the product's name as its one argument): the bar draws that "?"
 * itself. Skatteverket, Påminnelser och inkasso, Anpassa and Datadelning pass
 * their own text, so their help still comes through the page's portal.
 */
const BAR_DRAWN_HELP = new Set([
  'account', 'api', 'attest', 'bank-payments', 'banking', 'billing', 'bookkeeping', 'byra-templates', 'company',
  'connections', 'fiscal-years', 'invoicing', 'members', 'payment-feeds', 'peppol', 'pos', 'salary', 'security',
  'sending', 'spend', 'tax', 'templates', 'ways-in', 'whatsapp',
])

/** Settings sections the Agenter area opens (its create button): the nav label they carry there. */
const AGENTS_LABEL: Record<string, string> = { api: 'v3_connect_agent' }

const GROUP_MESSAGE_KEY: Record<SettingsGroupKey, string> = {
  account: 'group_account',
  company: 'group_company',
  accounting: 'group_accounting',
  sales: 'group_sales',
  tools: 'group_tools',
  byra: 'group_byra',
}

/** Every section's group, whatever the scope hides (a hidden section's page still names itself). */
const SECTION_GROUP = new Map(
  [
    ...visibleSettingsSections({ hasCompany: true, byraScope: false, byraRole: 'owner', hasMcpExtension: true }),
    ...visibleSettingsSections({ hasCompany: true, byraScope: true, byraRole: 'owner', hasMcpExtension: true }),
  ].map((section) => [section.id, section.group]),
)

/** From here up the bar sits beside the sidebar; below it the phone rules in globals.css apply. */
const BESIDE_MENUS_QUERY = '(min-width: 768px)'

/**
 * Beside both menus (a 768-1024 px window) the section's name with its group
 * and "?" can need more than the row leaves beside the section's action: the
 * name side may shrink below its text (.page-header-lead), so it ran on under
 * the button (Företagsuppgifter's "?" under "Lägg till företag" at 768). The
 * bar then gives way as the main bars do (page-header-actions.tsx): first the
 * group before the name goes, as their way back gives up its label
 * (data-topbar-short; the sidebar beside it names the group), and a name that
 * still does not fit keeps the first row with the action on the row under it
 * (data-topbar-wrap). Measured by the boxes themselves, not by scrollWidth,
 * which the "?"'s widened tap area would count. A phone keeps its own rules.
 */
function useWrapWhenCrowded(bar: HTMLElement | null) {
  useLayoutEffect(() => {
    if (!bar) return
    const media = window.matchMedia(BESIDE_MENUS_QUERY)
    const run = () => {
      bar.removeAttribute('data-topbar-short')
      bar.removeAttribute('data-topbar-wrap')
      if (!media.matches) return
      const lead = bar.querySelector<HTMLElement>('.page-header-lead')
      const action = bar.querySelector<HTMLElement>('.page-header-action')
      if (!lead || !action || !action.querySelector('button, a[href], [role="button"]')) return
      const crowded = () => {
        const shown = Array.from(lead.querySelectorAll<HTMLElement>('*')).filter((el) => el.getClientRects().length > 0)
        if (shown.length === 0) return false
        return Math.max(...shown.map((el) => el.getBoundingClientRect().right)) > lead.getBoundingClientRect().right + 1
      }
      if (!crowded()) return
      if (lead.querySelector('.page-header-group, .page-header-parent')) bar.setAttribute('data-topbar-short', '')
      if (crowded()) bar.setAttribute('data-topbar-wrap', '')
    }
    run()
    // Only a new width can change the fit; the bar's own height changes with
    // the marks above, and reacting to those would run in a loop.
    let width = bar.getBoundingClientRect().width
    const sizes = new ResizeObserver(() => {
      const now = bar.getBoundingClientRect().width
      if (now === width) return
      width = now
      run()
    })
    sizes.observe(bar)
    // The help and the action arrive through their portals after the bar, and
    // the name changes with the page: the bar's content, not its own marks.
    const changes = new MutationObserver(run)
    changes.observe(bar, { childList: true, subtree: true, characterData: true })
    media.addEventListener('change', run)
    // The text face arriving changes every width without a mutation.
    let mounted = true
    void document.fonts?.ready.then(() => {
      if (mounted) run()
    })
    return () => {
      mounted = false
      sizes.disconnect()
      changes.disconnect()
      media.removeEventListener('change', run)
      bar.removeAttribute('data-topbar-short')
      bar.removeAttribute('data-topbar-wrap')
    }
  }, [bar])
}

export function SettingsTopBarProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const byraScope = useByraSettingsScope()
  // Opened from another page (Källor's tiles): that page is the way back, not the hub the section is filed under.
  const cameFrom = useCameFrom()
  const { byraTeam } = useCompany()
  const t = useTranslations('settings_nav')
  const tNav = useTranslations('nav')
  const [help, setHelp] = useState<HTMLElement | null>(null)
  const [action, setAction] = useState<HTMLElement | null>(null)
  const [bar, setBar] = useState<HTMLDivElement | null>(null)
  const tIntro = useTranslations('settings_intro')
  const { appName } = useBranding()
  useWrapWhenCrowded(bar)

  const id = /^\/settings\/([^/]+)/.exec(pathname)?.[1] ?? null
  // bokföring.ai: the section's help, drawn here with the bar so it is in the
  // server's picture (a settings page is never kept); through the page's
  // portal it came only once the page had run, on every full load.
  const drawnHelpKey = id && BAR_DRAWN_HELP.has(id) && tIntro.has(settingsMessageKey(id) as never) ? settingsMessageKey(id) : null
  // Every key in BAR_DRAWN_HELP takes the product's name or nothing.
  const drawnHelp = drawnHelpKey
    ? (tIntro as unknown as (key: string, values: { appName: string }) => string)(drawnHelpKey, { appName })
    : null
  const helpDrawn = drawnHelp !== null
  const slots = useMemo(() => ({ help, action, helpDrawn }), [help, action, helpDrawn])
  // Inside a company the shell lists these under Agenter; in byrå scope the
  // cockpit has no Agenter area and the section keeps its settings name.
  const inAgents =
    !!id && !byraScope && id in AGENTS_LABEL && ENABLED_EXTENSION_IDS.has('mcp-server') && SETTINGS_SECTIONS_IN_AGENTS.has(id)
  // A segment without a section name (a redirecting route such as /settings/backup) falls back to "Inställningar".
  const sectionKey = id ? settingsMessageKey(id) : null
  const title = inAgents && id
    ? tNav(AGENTS_LABEL[id] as never)
    : sectionKey && t.has(sectionKey as never)
      ? t(sectionKey as never)
      : t('aria_label')
  const hub = id && !inAgents ? SETTINGS_SECTION_PARENT[id] : undefined
  const sectionGroup = id && !inAgents && !hub ? SECTION_GROUP.get(id) : undefined
  // The group as the rail names it: the byrå's own group carries its name.
  const groupLabel = (key: SettingsGroupKey) =>
    key === 'byra' ? byraGroupLabel(byraTeam?.name, t('group_byra')) : t(GROUP_MESSAGE_KEY[key] as never)
  // A section named as its group (Kopplingar in Kopplingar) is not said twice.
  const group = sectionGroup && groupLabel(sectionGroup) !== title ? sectionGroup : undefined

  return (
    <SettingsTopBarContext.Provider value={slots}>
      <div ref={setBar} className="page-header mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="page-header-lead">
          <div className="flex items-center gap-2">
            {cameFrom ? (
              <PageHeaderParent label={cameFrom.label} href={cameFrom.href} />
            ) : hub ? (
              <PageHeaderParent
                label={t(settingsMessageKey(hub) as never)}
                href={`/settings/${hub}${byraScope ? '?ctx=byra' : ''}`}
              />
            ) : group ? (
              <span className="page-header-group hidden shrink-0 items-center gap-1 sm:flex">
                {/* The byrå's group is named by the byrå: user data stays masked in session replays. */}
                <span data-ph-unmask={group === 'byra' ? undefined : ''} className="whitespace-nowrap text-[13px] text-muted-foreground">
                  {groupLabel(group)}
                </span>
                <ChevronRightIcon className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              </span>
            ) : null}
            <h1 data-ph-unmask="" className="page-header-title">
              {title}
            </h1>
            {drawnHelp !== null && <HelpPopover className="shrink-0">{drawnHelp}</HelpPopover>}
            <span ref={setHelp} className="contents" />
          </div>
        </div>
        <div className="page-header-action ml-auto">
          <span ref={setAction} className="contents" />
        </div>
      </div>
      {children}
    </SettingsTopBarContext.Provider>
  )
}

import { Component, type ReactNode } from 'react'
import { isLoadingAnew, loadAnew } from './newVersion'

// The last safety net: a page that fails to draw shows a way on, never a blank window. A page whose
// files are gone (a newer version went live) is loaded anew instead (newVersion.ts); until it comes
// the window keeps an empty page. resetKey: moving to another address tries again.

type Props = { children: ReactNode; resetKey?: string }

export class PageTrouble extends Component<Props, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false })
  }
  render() {
    if (!this.state.failed) return this.props.children
    // Most such faults are a file that did not come: the page is loaded anew, once a minute at most.
    // Until it comes the window keeps an empty page; when that was just tried, the way on shows.
    return isLoadingAnew() || loadAnew() ? <main className="min-h-[70vh]" /> : <Trouble />
  }
}

const inApp = () => /\/app(\/|$)/.test(location.pathname)

/** Start the demo company over: what the visitor did in it is kept in this browser only. */
function startDemoOver() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('bf-portal')) localStorage.removeItem(k)
  } catch {
    // nothing kept, nothing to clear
  }
  location.reload()
}

function Trouble() {
  const base = (import.meta.env.VITE_PAGE_BASE as string).replace(/\/$/, '')
  const btn = 'press ring-ui inline-flex h-11 items-center rounded-md px-[18px] text-[14px] font-medium transition'
  return (
    <main className="site-container pb-32 pt-24 md:pt-32">
      <p className="text-[14px] text-muted">Något gick fel</p>
      <h1 className="h-display-xxl mt-4 max-w-[16ch] text-ink">Sidan gick inte att visa.</h1>
      <p className="mt-6 max-w-[46ch] text-[18px] leading-[1.55] text-muted">
        Ladda om den, så hämtas den på nytt. {inApp() ? 'Hjälper inte det kan du börja om med demoföretaget.' : 'Hjälper inte det, börja på startsidan.'}
      </p>
      <div className="mt-10 flex flex-wrap gap-3">
        <button type="button" onClick={() => location.reload()} className={`${btn} bg-[rgb(28_24_18/0.88)] text-white hover:bg-[rgb(28_24_18/0.8)]`}>
          Ladda om sidan
        </button>
        {inApp() ? (
          <button type="button" onClick={startDemoOver} className={`${btn} bg-white text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]`}>
            Börja om med demoföretaget
          </button>
        ) : (
          <a href={`${base}/`} className={`${btn} bg-white text-ink shadow-[0_0_0_0.5px_rgb(26_20_16/0.12),0_1px_2px_rgb(26_20_16/0.06)] hover:shadow-[0_0_0_0.5px_rgb(26_20_16/0.2),0_1px_3px_rgb(26_20_16/0.1)]`}>
            Till startsidan
          </a>
        )}
      </div>
    </main>
  )
}

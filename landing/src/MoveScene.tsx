import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import './styles/move.css'
import { inViewAsLeft } from './keepPlace'

// "Flytta utan att börja om": an old computer hands the books to the new one, as their move card
// since 17 Dec. The sheets fly over one at a time and tick in on the laptop, then the old screen
// goes dark. It waits until 40 % of it is on screen; a mouse over it plays it again. The scene is
// drawn at 440 px and scaled to its box (never more than 1.35 times).

const MOVED: [string, string][] = [
  ['Verifikat', '4630'],
  ['Kunder', '92'],
  ['Fakturor', '517'],
  ['Underlag', '3208'],
]
const ACCOUNTS = ['1510', '1630', '1930', '2440', '2650', '3001', '6110']
const at = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties
// The last one is a bundle of papers: it leaves 300 ms later and takes longer.
const arrives = (i: number) => 1650 + 560 * i + (i === MOVED.length - 1 ? 300 : 0)

function Tick() {
  return (
    <span className="mv-tick" aria-hidden>
      <svg viewBox="0 0 16 16"><path d="M4 8.4 6.8 11 12 5.2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  )
}

function Scene() {
  return (
    <div className="mv-scene">
      <div className="mv-old mv-in" style={at(0)}>
        <div className="mv-glass">
          <div className="mv-app">
            <p className="mv-app-title">Huvudbok<i /><i /><i /></p>
            <p className="mv-app-menu"><span>Arkiv</span><span>Visa</span><span>Hjälp</span></p>
            <ul className="mv-app-rows">
              {ACCOUNTS.map((a, i) => (
                <li key={a}>
                  {a}
                  <i style={{ width: 38 + ((i * 23) % 31) }} />
                  <i style={{ width: 22 + ((i * 9) % 17) }} />
                </li>
              ))}
            </ul>
            <div className="mv-app-wait">
              Var god dröj...
              <span><i /><i /><i /></span>
            </div>
          </div>
        </div>
        <span className="mv-lamp" />
        <span className="mv-note">Momsen 12 feb!</span>
      </div>
      <div className="mv-new mv-in" style={at(250)}>
        <div className="mv-new-glass">
          <p className="mv-co"><span className="mv-co-mark">DB</span><b>Ditt Bolag AB</b></p>
          <ul className="mv-list">
            {MOVED.map(([name, n], i) => (
              <li key={name} className="mv-in" style={at(arrives(i))}>
                <Tick />
                {name}
                <b>{n}</b>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {MOVED.map(([name], i) => {
        const stack = i === MOVED.length - 1
        // From the old screen to the row on the laptop it ticks in on, each a little lower.
        const path = `path("M84 74C114 ${8 + 11 * i} 186 ${24 + 21 * i} 262 ${63 + 22.5 * i}")`
        return (
          <span key={name} className="mv-sheet" data-stack={stack ? '1' : undefined} style={{ ...at(900 + 560 * i), offsetPath: path }}>
            {stack && (
              <span className="mv-stack">
                {[0, 1, 2].map((k) => <i key={k}><u /><u /><u /><u /></i>)}
              </span>
            )}
            <span>{name}</span>
          </span>
        )
      })}
      <p className="mv-label" style={{ left: 4, width: 161 }}>Gamla systemet</p>
      <svg className="mv-arrow" viewBox="0 0 40 12" style={{ left: 183, width: 34 }}>
        <path d="M1 6H38M33 1.5 38 6 33 10.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="mv-label" style={{ left: 199, width: 222 }}><span className="mv-b">b</span>bokföring.ai</p>
    </div>
  )
}

export default function MoveScene() {
  const frame = useRef<HTMLDivElement>(null)
  const [started, setStarted] = useState(false)
  const [done, setDone] = useState(false)
  const [round, setRound] = useState(0)
  // In the window when a reload draws the page again: shown as it ended, at once.
  useLayoutEffect(() => {
    const el = frame.current
    if (el && inViewAsLeft(el)) {
      setStarted(true)
      setDone(true)
    }
  }, [])
  useEffect(() => {
    const el = frame.current
    if (!el) return
    const fit = () => el.style.setProperty('--scale', Math.min(el.clientWidth / 440, el.clientHeight / 214, 1.35).toFixed(3))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      setStarted(true)
      io.disconnect()
    }, { threshold: 0.4 })
    io.observe(el)
    return () => {
      ro.disconnect()
      io.disconnect()
    }
  }, [])
  return (
    <div
      className="mv-ground"
      aria-hidden
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse' || !started) return
        setDone(false)
        setRound((r) => r + 1)
      }}
    >
      <div ref={frame} className="mv-frame" data-wait={started ? undefined : '1'} data-done={done ? '1' : undefined}>
        <Scene key={round} />
      </div>
    </div>
  )
}

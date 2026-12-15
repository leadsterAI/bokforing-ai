// The app's settings language (components/settings/SettingsRows.tsx, SettingsFormWrapper.tsx), for
// the demo's Inställningar: groups under a 15 px label, hairline rows with the label on the left and
// every control in one 400 px column on the right, each explanation behind a "?", and a form whose
// changes wait for "Spara ändringar" in a bar that sticks to the bottom while something is unsaved.
// A row outside a form saves on its own, as the app's switches do. A form's unsaved changes are kept
// across a reload, as typed text is everywhere in the demo.
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'wouter'
import { Icon } from '../icons'
import { useStore } from '../store'
import { Btn, Help, Switch, useKeptHere, useToast, type HelpContent } from '../ui'
import { cx } from '../format'

type Val = string | boolean

export function SGroup({ label, help, children }: { label?: ReactNode; help?: HelpContent; children: ReactNode }) {
  return (
    <section className="pa-sgroup">
      {label && (
        <p className="pa-sgroup-label">
          <span>{label}</span>
          {help && <Help>{help}</Help>}
        </p>
      )}
      <div>{children}</div>
    </section>
  )
}

export function SRow({
  label,
  help,
  htmlFor,
  align = 'center',
  borderless,
  children,
}: {
  label: ReactNode
  help?: HelpContent
  htmlFor?: string
  align?: 'center' | 'baseline'
  borderless?: boolean
  children: ReactNode
}) {
  return (
    <div className="pa-srow-c">
      <div className={cx('pa-srow', align === 'baseline' && 'is-baseline', borderless && 'is-borderless')}>
        <div className="pa-srow-label">
          {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span>{label}</span>}
          {help && <Help>{help}</Help>}
        </div>
        <div className="pa-srow-ctl">{children}</div>
      </div>
    </div>
  )
}

/** Rows that show only while another control has a given value (the app's SettingsReveal). */
export function SReveal({ open, indent = true, children }: { open: boolean; indent?: boolean; children: ReactNode }) {
  return (
    <div className={cx('pa-sreveal', open && 'is-open', indent && 'is-indent')} inert={!open || undefined}>
      <div>
        <div>{children}</div>
      </div>
    </div>
  )
}

/** A quiet link to the page that manages something (the app's ArrowTopRightOnSquare links). */
export function SLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="pa-srow-link">
      <Icon name="arrowTopRightOnSquare" />
      {children}
    </Link>
  )
}

export function SNote({ children, fill }: { children: ReactNode; fill?: boolean }) {
  return <span className={cx('pa-srow-note', fill && 'is-fill')}>{children}</span>
}

/** The trailing danger block (the app's SettingsDangerZone). */
export function SDanger({ label, help, children }: { label: string; help?: HelpContent; children: ReactNode }) {
  return (
    <section className="pa-sdanger">
      <p className="pa-sdanger-label">
        <span>{label}</span>
        {help && <Help>{help}</Help>}
      </p>
      <div>{children}</div>
    </section>
  )
}

// ---------------------------------------------------------------- values: in a form, or saved at once

type FormApi = { get: (name: string, def: Val) => Val; set: (name: string, value: Val, def: Val) => void }
const FormCtx = createContext<FormApi | null>(null)

/**
 * A setting's value and a way to change it: inside an SForm the change waits for Spara ändringar,
 * outside one it is saved at once (with an optional toast, as the app's own-saving rows say).
 */
export function useSetting(name: string, def: Val, saved?: (v: Val) => string | undefined): [Val, (v: Val) => void] {
  const form = useContext(FormCtx)
  const { books: b, act } = useStore()
  const toast = useToast()
  if (form) return [form.get(name, def), (v) => form.set(name, v, def)]
  return [
    b.settings[name] ?? def,
    (v) => {
      act.setSetting(name, v)
      const said = saved?.(v)
      if (said) toast(said)
    },
  ]
}

/** children may be a function of the form's values (its unsaved draft first), so a reveal or a note in
 *  the form follows an edit at once, as the app's live form state does. */
export function SForm({ id, children }: { id: string; children: ReactNode | ((get: (name: string, def: Val) => Val) => ReactNode) }) {
  const { books: b, act } = useStore()
  const [draft, setDraft] = useKeptHere<Record<string, Val>>(`form:${id}`, {}, (v) => typeof v === 'object' && v !== null && !Array.isArray(v))
  const [saved, setSaved] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const api: FormApi = {
    get: (name, def) => (name in draft ? draft[name] : (b.settings[name] ?? def)),
    set: (name, value, def) => {
      setSaved(false)
      setDraft((d) => {
        const next = { ...d }
        if (value === (b.settings[name] ?? def)) delete next[name]
        else next[name] = value
        return next
      })
    },
  }
  const dirty = Object.keys(draft).length > 0
  return (
    <FormCtx.Provider value={api}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          for (const [k, v] of Object.entries(draft)) act.setSetting(k, v)
          setDraft({})
          setSaved(true)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => setSaved(false), 2000)
        }}
      >
        {typeof children === 'function' ? children(api.get) : children}
        <div className="pa-savebar" hidden={!(dirty || saved)}>
          <Btn kind="primary" type="submit" disabled={!dirty}>
            Spara ändringar
          </Btn>
          {saved && !dirty ? (
            <span className="pa-saved">
              <Icon name="check" />
              Sparat
            </span>
          ) : (
            <span className="pa-srow-note">Osparade ändringar</span>
          )}
        </div>
      </form>
    </FormCtx.Provider>
  )
}

// ---------------------------------------------------------------- controls

export function SInput({ name, def = '', id, placeholder, disabled, type = 'text', label, mono, inputMode }: { name: string; def?: string; id?: string; placeholder?: string; disabled?: boolean; type?: string; label?: string; mono?: boolean; inputMode?: 'numeric' | 'decimal' | 'email' | 'tel' | 'url' }) {
  const [v, set] = useSetting(name, def)
  return (
    <input
      id={id ?? name}
      className="pa-input"
      type={type}
      value={String(v)}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={label}
      inputMode={inputMode}
      style={mono ? { fontFamily: 'var(--font-mono)' } : undefined}
      onChange={(e) => set(e.target.value)}
    />
  )
}

export function STextarea({ name, def = '', id, placeholder, label }: { name: string; def?: string; id?: string; placeholder?: string; label?: string }) {
  const [v, set] = useSetting(name, def)
  return <textarea id={id ?? name} className="pa-textarea" value={String(v)} placeholder={placeholder} aria-label={label} onChange={(e) => set(e.target.value)} />
}

/** options: [value, label] pairs (a plain string is both). */
export function SSelect({ name, def, id, options, label, saved, mono }: { name: string; def: string; id?: string; options: (string | [string, string])[]; label?: string; saved?: (v: Val) => string | undefined; mono?: boolean }) {
  const [v, set] = useSetting(name, def, saved)
  return (
    <select id={id ?? name} className="pa-select" value={String(v)} aria-label={label} style={mono ? { fontFamily: 'var(--font-mono)' } : undefined} onChange={(e) => set(e.target.value)}>
      {options.map((o) => {
        const [value, text] = typeof o === 'string' ? [o, o] : o
        return (
          <option key={value} value={value}>
            {text}
          </option>
        )
      })}
    </select>
  )
}

/** A switch at the column's end; state names the two positions after it ("På" / "Av"), as some app rows do. */
export function SSwitch({ name, def, label, saved, state, open }: { name: string; def: boolean; label: string; saved?: (v: Val) => string | undefined; state?: [string, string]; open?: { href: string; label: string } }) {
  const [v, set] = useSetting(name, def, saved)
  const on = v === true
  return (
    <>
      <Switch on={on} label={label} onChange={(next) => set(next)} />
      {state && (
        <span className="pa-switch-state" aria-hidden onClick={() => set(!on)}>
          {on ? state[0] : state[1]}
        </span>
      )}
      {/* On, the page it turns on is one click away (the app's NavGateToggle). */}
      {open && on && (
        <Link href={open.href} className="pa-setopen">
          <Icon name="arrowTopRightOnSquare" />
          {open.label}
        </Link>
      )}
    </>
  )
}

/** The app's quiet segmented control (SettingsSeg). */
export function SSeg({ name, def, options, label, saved }: { name: string; def: string; options: [string, string][]; label: string; saved?: (v: Val) => string | undefined }) {
  const [v, set] = useSetting(name, def, saved)
  return (
    <div className="pa-seg" role="group" aria-label={label}>
      {options.map(([value, text]) => (
        <button key={value} type="button" aria-pressed={v === value} onClick={() => set(value)}>
          {text}
        </button>
      ))}
    </div>
  )
}

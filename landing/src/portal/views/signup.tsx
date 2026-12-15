// The sign-up stand-in (/app/kom-igang), drawn as the app's front door (app/(auth)/register): the
// wordmark over one panel, BankID first, then Google and e-mail, and the small print under it.
// The demo verifies nobody, so every way in ends in the same short form, which says so for BankID
// and Google. Submitting signs the visitor in to their own new, empty company, whose Hem shows the
// first steps. Signed in already (Lägg till företag in the company menu), the page opens on the form.
import { useEffect, useState } from 'react'
import { useLocation } from 'wouter'
import { useStore } from '../store'
import { Btn, Choice, Field, useKeptHere, useToast } from '../ui'
import { LEAD_URL, sitePath } from '../../brand'

type Way = 'bankid' | 'google' | 'email'

/** BankID's place on its button: an ID card, white on the dark button (not BankID's own logo). */
function BankIdMark() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ width: 20, height: 20, flex: 'none' }}>
      <rect x="2.8" y="5.2" width="18.4" height="13.6" rx="2.4" />
      <circle cx="8.6" cy="10.6" r="2" />
      <path d="M5.6 15.8a3.2 3.2 0 0 1 6 0M14.2 10.2h4.2M14.2 13.8h3" />
    </svg>
  )
}

/** The "G" every Sign in with Google button carries, as Google's own guidelines ask. */
export function GoogleMark({ bare = false }: { bare?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden style={{ width: 16, height: 16, flex: 'none', marginRight: bare ? 0 : 6 }}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

/** What the form says first, for a way the demo cannot take for real. */
const NOTE: Partial<Record<Way, string>> = {
  bankid: 'I demon behövs inget BankID. Fyll i uppgifterna, så öppnas ditt företag direkt.',
  google: 'I demon behövs inget Google-konto. Fyll i uppgifterna, så öppnas ditt företag direkt.',
}

/**
 * A sign-up reaches us when the build has a form address (VITE_LEAD_URL), as the site's other forms do:
 * name, e-mail, company and its form, so someone can follow up. It goes in the background (keepalive),
 * and the visitor's new company opens at once whatever the answer. Without the setting nothing is sent.
 */
function tellUs(f: { name: string; email: string; company: string; form: 'AB' | 'EF' }) {
  if (!LEAD_URL) return
  const message = [`Namn: ${f.name.trim()}`, `E-post: ${f.email.trim()}`, `Företag: ${f.company.trim()}`, `Bolagsform: ${f.form === 'AB' ? 'Aktiebolag' : 'Enskild firma'}`].join('\n')
  fetch(LEAD_URL, {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email: f.email.trim(), message, source: 'kom-igang', page: location.pathname, _subject: `Ny registrering: ${f.company.trim()}` }),
  }).catch(() => {})
}

export function SignupPage() {
  const { state, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const signedIn = Boolean(state.user)
  // null: the door. A way: the form (a signed-in person adding a company goes straight to it). The
  // way and what is typed are kept (a reload stays in the form); a form open again after a reload
  // does not put the focus in the name field, one the visitor opens does. Once the company is made,
  // both start over.
  const fresh = () => ({ name: state.user?.name ?? '', email: state.user?.email ?? '', company: '', form: 'AB' as 'AB' | 'EF' })
  const [way, setWay] = useKeptHere<Way | null>('väg', signedIn ? 'email' : null, (v) => v === null || v === 'bankid' || v === 'google' || v === 'email')
  const [f, setF] = useKeptHere('uppgifter', fresh, (v) => {
    const k = v as Record<string, unknown>
    return typeof k.name === 'string' && typeof k.email === 'string' && typeof k.company === 'string' && (k.form === 'AB' || k.form === 'EF')
  })
  const [chose, setChose] = useState(false)
  const [tried, setTried] = useState(false)
  useEffect(() => {
    document.title = signedIn ? 'Lägg till företag · bokföring.ai' : 'Skapa konto · bokföring.ai'
  }, [signedIn])
  const errors = {
    name: f.name.trim() ? undefined : 'Skriv ditt namn',
    email: /^\S+@\S+\.\S+$/.test(f.email.trim()) ? undefined : 'Skriv en e-postadress',
    company: f.company.trim() ? undefined : 'Skriv företagets namn',
  }
  const ok = !errors.name && !errors.email && !errors.company
  const open = (w: Way) => {
    setTried(false)
    setChose(true)
    setWay(w)
  }
  const legal = (path: string, text: string) => (
    <a href={sitePath(path)} target="_blank" rel="noopener">
      {text}
    </a>
  )

  return (
    <div className="pa-door">
      <p className="pa-door-mark">bokföring.ai</p>
      <main className="pa-door-panel">
        {signedIn ? (
          <header className="pa-door-head">
            <h1 className="pa-h">Lägg till företag</h1>
            <p className="pa-muted">Det får en egen bokföring. Du byter mellan företagen i menyn högst upp.</p>
          </header>
        ) : (
          <h1 className="pa-sr">Skapa konto</h1>
        )}
        {way === null ? (
          <div key="door" className="pa-door-swap">
            <Btn kind="primary" size="lg" onClick={() => open('bankid')}>
              <BankIdMark /> Skapa konto med BankID
            </Btn>
            <div className="pa-door-or">eller</div>
            <div className="pa-door-chips">
              <Btn size="lg" onClick={() => open('google')}>
                <GoogleMark /> Google
              </Btn>
              <Btn size="lg" icon="envelope" onClick={() => open('email')}>
                E-post
              </Btn>
            </div>
          </div>
        ) : (
          <form
            key={way}
            className="pa-form pa-door-swap"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              setTried(true)
              if (!ok) return
              act.signUp({ name: f.name.trim(), email: f.email.trim(), company: f.company.trim(), form: f.form })
              tellUs(f)
              toast(`Välkommen, ${f.name.trim().split(' ')[0]}!`, `${f.company.trim()} är skapat. Börja med att koppla banken.`)
              setF(fresh())
              setWay(null)
              navigate('/')
            }}
          >
            {NOTE[way] && <p className="pa-door-note">{NOTE[way]}</p>}
            {!signedIn && (
              <>
                <Field label="Namn" error={tried ? errors.name : undefined}>
                  <input className={tried && errors.name ? 'pa-input is-invalid' : 'pa-input'} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" autoFocus={chose} />
                </Field>
                <Field label="E-postadress" error={tried ? errors.email : undefined}>
                  <input className={tried && errors.email ? 'pa-input is-invalid' : 'pa-input'} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" placeholder="namn@exempel.se" />
                </Field>
              </>
            )}
            <Field label="Företagets namn" error={tried ? errors.company : undefined}>
              <input className={tried && errors.company ? 'pa-input is-invalid' : 'pa-input'} value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} autoComplete="organization" placeholder="T.ex. Lind Konsult AB" autoFocus={signedIn} />
            </Field>
            <div className="pa-field">
              <span className="pa-label">Bolagsform</span>
              <Choice
                options={[
                  { id: 'AB', label: 'Aktiebolag' },
                  { id: 'EF', label: 'Enskild firma' },
                ]}
                value={f.form}
                onChange={(v) => setF({ ...f, form: v })}
              />
            </div>
            <div className="pa-door-actions">
              <Btn kind="primary" size="lg" type="submit">
                {signedIn ? 'Lägg till företaget' : 'Skapa konto'}
              </Btn>
              <Btn kind="ghost" size="lg" onClick={() => (signedIn ? navigate('/') : setWay(null))}>
                Tillbaka
              </Btn>
            </div>
          </form>
        )}
      </main>
      {!signedIn && (
        <div className="pa-door-below">
          <p>
            Har du redan ett konto?{' '}
            <a
              href={sitePath('/app')}
              onClick={(e) => {
                e.preventDefault()
                act.switchTo('demo')
                navigate('/')
              }}
            >
              Logga in
            </a>
          </p>
          <p>
            Genom att skapa konto godkänner du våra {legal('/villkor', 'villkor')} och {legal('/dpa', 'personuppgiftsbiträdesavtal')}. Läs också vår{' '}
            {legal('/integritetspolicy', 'integritetspolicy')}.
          </p>
        </div>
      )}
    </div>
  )
}

// The company's digital mailboxes and the marks of its ways in, shared by Inställningar › Kopplingar
// and Inkommande's Lägg till brevlåda, as the app shares them (inkorg/AddMailboxDialog.tsx). Kivra and
// Billo have no settings page: they connect in their row, and both places show the same state.
import { useState } from 'react'
import { useStore } from '../store'
import { Btn, Dialog, Field, useToast } from '../ui'
import { NAME as BRAND_NAME } from '../../brand-core'

/** The app's WhatsApp mark (components/extensions/general/WhatsAppMark.tsx), filling its tile. */
export function WhatsAppMark() {
  return (
    <svg viewBox="0 0 48 48" width={28} height={28} aria-hidden>
      <rect width="48" height="48" rx="10" fill="#25D366" />
      <path fill="#fff" d="M32.9 26.8c-.5-.3-3-1.5-3.4-1.6-.5-.2-.8-.3-1.1.2-.3.5-1.3 1.6-1.6 2-.3.3-.6.4-1.1.1-.5-.3-2.1-.8-4-2.5-1.5-1.3-2.5-3-2.8-3.5-.3-.5 0-.8.2-1 .2-.2.5-.6.8-.9.2-.3.3-.5.5-.8.2-.3.1-.6 0-.9-.1-.3-1.1-2.7-1.5-3.7-.4-1-.8-.8-1.1-.9h-1c-.3 0-.9.1-1.3.6-.5.5-1.7 1.7-1.7 4.2 0 2.4 1.8 4.8 2 5.1.2.3 3.5 5.4 8.6 7.6 1.2.5 2.1.8 2.9 1.1 1.2.4 2.3.3 3.2.2 1-.1 3-1.2 3.4-2.4.4-1.2.4-2.2.3-2.4-.1-.2-.5-.3-1-.6z" />
      <path fill="#fff" d="M24.1 8h-.1c-8.8 0-16 7.2-16 16 0 2.8.7 5.6 2.1 8L8 40l8.2-2.1c2.3 1.3 5 1.9 7.8 1.9h.1c8.8 0 16-7.2 16-16s-7.1-15.8-16-15.8zm9.4 25.2c-2.5 2.5-5.9 3.9-9.4 3.9-2.4 0-4.7-.6-6.7-1.9l-.5-.3-5 1.3 1.3-4.9-.3-.5c-1.4-2.2-2.1-4.7-2.1-7.3 0-7.4 6-13.4 13.4-13.4 3.6 0 6.9 1.4 9.4 3.9 2.5 2.5 3.9 5.9 3.9 9.5.1 3.6-1.4 6.9-3.9 9.4z" />
    </svg>
  )
}

/** Kivra's line while the company has not switched us on in Kivra yet. */
export const KIVRA_PENDING = `Nästan klart: aktivera ${BRAND_NAME} i Kivra.`

/** Kivra's button: Anslut, then Kolla igen until Kivra says yes, then Koppla från. */
export function KivraAction() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const kivra = b.settings['conn-kivra']
  if (kivra === true)
    return (
      <Btn
        onClick={() => {
          act.setSetting('conn-kivra', false)
          toast('Kivra är bortkopplad', `Inget mer hämtas från Kivra. Det som redan kommit in ligger kvar. Stäng också av ${BRAND_NAME} i Kivra.`)
        }}
      >
        Koppla från
      </Btn>
    )
  if (kivra === 'pending')
    return (
      <Btn
        onClick={() => {
          act.setSetting('conn-kivra', true)
          toast('Kivra är kopplad', 'Nya fakturor via Kivra hamnar nu i Inkorgen.')
        }}
      >
        Kolla igen
      </Btn>
    )
  return <Btn onClick={() => act.setSetting('conn-kivra', 'pending')}>Anslut</Btn>
}

/** Billo's button: Skapa brevlåda (onCreate opens BilloDialog), then Koppla från. */
export function BilloAction({ onCreate }: { onCreate: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  if (b.settings['conn-billo'] === true)
    return (
      <Btn
        onClick={() => {
          act.setSetting('conn-billo', false)
          toast('Billo är bortkopplad', 'Inget mer hämtas därifrån. Det som redan kommit in ligger kvar.')
        }}
      >
        Koppla från
      </Btn>
    )
  return <Btn onClick={onCreate}>Skapa brevlåda</Btn>
}

/** The app's Billo dialog: what goes to Billo as a short list, the two fields a person fills in, and what Billo is given. */
export function BilloDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [email, setEmail] = useState(b.co.email)
  const [phone, setPhone] = useState('')
  const [tried, setTried] = useState(false)
  const phoneOk = /^(\+46|0)7[\d\s-]{7,12}$/.test(phone.trim())
  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim())
  const close = () => {
    setTried(false)
    onClose()
  }
  return (
    <Dialog
      open={open}
      onClose={close}
      title="Skapa brevlåda hos Billo"
      foot={
        <>
          <Btn onClick={close}>Avbryt</Btn>
          <Btn
            kind="primary"
            onClick={() => {
              setTried(true)
              if (!phoneOk || !emailOk) return
              act.setSetting('conn-billo', true)
              setPhone('')
              close()
              toast('Billo-brevlådan är skapad', 'Fakturor och brev till brevlådan hamnar i Inkorgen.')
            }}
          >
            Skapa brevlåda
          </Btn>
        </>
      }
    >
      <div className="pa-billo">
        <p className="pa-muted">Kontrollera uppgifterna innan de skickas till Billo.</p>
        <dl className="pa-facts">
          <dt>Företag</dt>
          <dd>{b.name}</dd>
          <dt>Organisationsnummer</dt>
          <dd className={b.org ? undefined : 'pa-muted'}>{b.org || 'Saknas'}</dd>
          <dt>Adress</dt>
          <dd className={b.co.address ? undefined : 'pa-muted'}>{b.co.address || 'Saknas'}</dd>
          <dt>Företrädare</dt>
          <dd>{b.demo ? 'Sara Lind' : 'Du'}</dd>
        </dl>
        <div className="pa-billo-fields">
          <Field label="E-post" error={tried && !emailOk ? 'Ange en e-postadress.' : undefined}>
            <input className="pa-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Mobilnummer" error={tried && !phoneOk ? 'Ange ett mobilnummer, till exempel 070-123 45 67.' : undefined}>
            <input className="pa-input" type="tel" autoComplete="tel" placeholder="070-123 45 67" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </div>
        <p className="pa-xs pa-muted">
          Billo får uppgifterna ovan och ditt personnummer från BankID-inloggningen för att skapa företagets brevlåda. Ny post där kommer in i Inkorgen.{' '}
          <a href="https://billo.life/terms" target="_blank" rel="noopener noreferrer" className="pa-link">
            Billos villkor
          </a>
        </p>
      </div>
    </Dialog>
  )
}

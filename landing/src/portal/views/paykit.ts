// The pay-input register (Löneunderlag) as the demo keeps it: its page reads and writes it, and the
// payroll page writes an employee's approved tillägg into it (#5153). Kept in the demo's first file.
import type { Books } from '../store'

export type PayInput = { id: string; emp: string; date: string; code: string; text: string; qty: number | null; price: number | null; source: string }

export const PAY_INPUTS_KEY = 'pay-inputs'

// The demo company's register: last month's time report (a PAXml file) and an agent's mileage
// claim, and this month's report so far.
export const PAY_INPUT_SEED: PayInput[] = [
  { id: 'pi1', emp: 'e2', date: '2026-11-13', code: '310', text: 'Övertid 50 %', qty: 6, price: 405, source: 'paxml' },
  { id: 'pi2', emp: 'e2', date: '2026-11-20', code: '310', text: 'Övertid 50 %', qty: 4, price: 405, source: 'paxml' },
  { id: 'pi3', emp: 'e3', date: '2026-11-24', code: '310', text: 'Övertid 50 %', qty: 3, price: 341, source: 'paxml' },
  { id: 'pi4', emp: 'e1', date: '2026-11-26', code: '540', text: 'Bilersättning, skattefri', qty: 42, price: 25, source: 'api' },
  { id: 'pi5', emp: 'e3', date: '2026-12-04', code: '310', text: 'Övertid 50 %', qty: 2.5, price: 341, source: 'paxml' },
  { id: 'pi6', emp: 'e2', date: '2026-12-08', code: '320', text: 'Övertid 100 %', qty: 5, price: 540, source: 'paxml' },
]

function parsed(text: string): PayInput[] | null {
  try {
    const rows: unknown = JSON.parse(text)
    return Array.isArray(rows) ? (rows as PayInput[]) : null
  } catch {
    return null
  }
}

/** The register: the company's own rows once changed, else the demo's. */
export function payInputsOf(b: Pick<Books, 'settings' | 'demo'>): PayInput[] {
  const stored = b.settings[PAY_INPUTS_KEY]
  return (typeof stored === 'string' && parsed(stored)) || (b.demo ? PAY_INPUT_SEED : [])
}

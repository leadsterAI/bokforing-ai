// A customer's and a supplier's own page, as the app's /customers/[id] and /suppliers/[id] (its
// register-detail grammar): the record's bar (Kunder › name, the type as its facts line, quiet
// actions), then the invoices on the left and the facts in a 380 px column on the right once the page
// is wide enough. On a narrow page the facts come first, as in the app's markup.
import { useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'wouter'
import { STAFF, TODAY, type Article, type Customer, type Employee, type Supplier } from '../model'
import { invNo, sinvStatus, useStore, type DimTags } from '../store'
import { DimFieldsSlot, tagCodes } from './ledger'
import { Badge, Btn, Dialog, Empty, Field, Help, Menu, Page, Switch, useKeptHere, useToast } from '../ui'
import { Icon, type IconName } from '../icons'
import { AccountSelect, accLabel } from '../dialogs'
import { addDays, cx, dateText, kr, num } from '../format'
import { InvoiceStatus } from './sales'
import { CustomerFields, addressLines, custNoOf, customerOf, formOf, validateCustomer, type CustErrors, type CustForm } from './custform'
import { SinvStatus } from './purchases'

/** A group of facts: a 12 px kicker over a hairline, then its rows (the app's DetailSection). */
/** A record's default tags without the emptied ones; nothing at all when none is left. */
const cleanDims = (t?: DimTags) => {
  const out = Object.fromEntries(Object.entries(t ?? {}).filter(([, c]) => !!c)) as DimTags
  return Object.keys(out).length ? out : undefined
}

function DetailSection({ kicker, help, aside, children }: { kicker: string; help?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="pa-dsec">
      <div className="pa-dsec-head">
        <h2>
          {kicker}
          {help && <Help label={`Om ${kicker.toLowerCase()}`}>{help}</Help>}
        </h2>
        {aside}
      </div>
      <div className="pa-dsec-body">{children}</div>
    </section>
  )
}

/** A label and its value on one line (the app's DefRow); an empty value that matters shows a dash. */
function DefRow({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="pa-defrow">
      <div className="pa-defrow-k">{label}</div>
      <div className="pa-defrow-v">{children === undefined || children === '' ? <span className="pa-muted">–</span> : children}</div>
    </div>
  )
}

/** The left column and the right one, laid out by the page's own width. */
function RecordGrid({ facts, main, more }: { facts: ReactNode; main: ReactNode; more?: ReactNode }) {
  return (
    <div className="pa-rec">
      <div className="pa-rec-grid">
        <div className="pa-rec-facts">{facts}</div>
        <div className="pa-rec-main">{main}</div>
        {more && <div className="pa-rec-more">{more}</div>}
      </div>
    </div>
  )
}

type RecordAct = { label: string; icon?: IconName; title?: string; danger?: boolean; kind?: 'outline'; onSelect: () => void }
/**
 * The record's quiet actions (the app's RecordAction): side by side in the bar, and on a phone,
 * where the bar has no room beside the title, folded into its "..." menu, as the app's bar folds.
 */
function RecordActions({ items }: { items: RecordAct[] }) {
  return (
    <>
      {items.map((it) => (
        <Btn key={it.label} kind={it.kind ?? 'ghost'} size="tb" className={cx(it.kind ? 'pa-hide-phone' : 'pa-recact pa-hide-phone', it.danger && 'pa-recact-del')} icon={it.icon} title={it.title} onClick={it.onSelect}>
          {it.label}
        </Btn>
      ))}
      <Menu
        label="Fler alternativ"
        className="pa-btn is-ghost is-icon is-tb pa-only-phone"
        align="end"
        trigger={<Icon name="ellipsisHorizontal" />}
        // Labels alone, one under the other; Ta bort keeps its red.
        items={items.map((it) => ({ label: it.label, danger: it.danger, onSelect: it.onSelect }))}
      />
    </>
  )
}

/** A supplier's facts line: the type every demo supplier has. */
const TYPE = 'Svenskt företag eller organisation'
/** The record's facts line: the customer's type, as the app's customer_detail type_* words. */
const TYPE_WORD = { individual: 'Privatperson', swedish_business: 'Svenskt företag eller organisation', eu_business: 'EU-företag', non_eu_business: 'Utanför EU' } as const

// ---------------------------------------------------------------- Kunder › en kund

export function CustomerPage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  // The open dialog and what is typed in it are kept for the address, so a reload shows them again.
  const [dialog, setDialog] = useKeptHere<'' | 'edit' | 'merge' | 'delete'>('dialog', '', (v) => v === '' || v === 'edit' || v === 'merge' || v === 'delete')
  const c = b.customers.find((x) => x.id === id)
  if (!c)
    return (
      <Page title="Kunder" parent={{ label: 'Kunder', href: '/customers' }}>
        <Empty icon="users" title="Kunden hittades inte" text="Den kan ha tagits bort, eller slagits ihop med en annan kund.">
          <Btn href="/customers">Tillbaka till kunder</Btn>
        </Empty>
      </Page>
    )
  const invoices = b.invoices.filter((i) => i.cust === c.id && i.note !== 'deleted').sort((x, y) => (x.date === y.date ? (y.no ?? 0) - (x.no ?? 0) : x.date < y.date ? 1 : -1))
  const type = TYPE_WORD[c.type ?? 'swedish_business']
  const facts = c.archived ? `${type} · Arkiverad ${dateText(c.archived)}` : type
  const kundnr = custNoOf(c)
  const address = addressLines(c, 'always')
  const archive = (on: boolean) => {
    act.updateCustomer(c.id, { archived: on ? TODAY : undefined })
    if (on) toast('Kunden är arkiverad', 'Den syns inte längre i kundlistan. Fakturorna finns kvar.', { label: 'Ångra', run: () => act.updateCustomer(c.id, { archived: undefined }) })
    else toast('Kunden är återställd', c.name)
  }
  return (
    <Page
      title={c.name}
      parent={{ label: 'Kunder', href: '/customers' }}
      meta={<span className="pa-recfacts" title={facts}>{facts}</span>}
      actions={
        <RecordActions
          items={[
            { label: 'Redigera', onSelect: () => setDialog('edit') },
            { label: 'Slå ihop', title: 'Slå ihop med en dubblett av samma kund', onSelect: () => setDialog('merge') },
            c.archived
              ? { label: 'Återställ', icon: 'arrowUturnLeft', title: 'Kunden kommer tillbaka i kundlistan och valen.', onSelect: () => archive(false) }
              : { label: 'Arkivera', icon: 'archiveBox', title: 'Kunden försvinner från kundlistan och valen. Fakturorna och historiken finns kvar.', onSelect: () => archive(true) },
            { label: 'Ta bort', icon: 'trash', danger: true, onSelect: () => setDialog('delete') },
          ]}
        />
      }
    >
      <RecordGrid
        facts={
          <>
            <DetailSection kicker="Kontaktuppgifter">
              {c.contact && <DefRow label="Kontaktperson">{c.contact}</DefRow>}
              <DefRow label="E-post">{c.email ? <a href={`mailto:${c.email}`} className="pa-reclink">{c.email}</a> : undefined}</DefRow>
              {c.phone && <DefRow label="Telefon">{c.phone}</DefRow>}
              {(c.street || c.city) && (
                <DefRow label="Adress">
                  <span className="pa-recaddr">
                    {address.map((l) => (
                      <span key={l}>{l}</span>
                    ))}
                  </span>
                </DefRow>
              )}
            </DetailSection>
            <DetailSection kicker="Kunduppgifter">
              {kundnr && <DefRow label="Kundnummer">{kundnr}</DefRow>}
              <DefRow label={c.type === 'individual' ? 'Personnummer' : 'Org.nr'}>{c.org ? <span className="pa-num">{c.org}</span> : undefined}</DefRow>
              {c.vat && <DefRow label="VAT-nummer">{c.vat}</DefRow>}
              <DefRow label="Betalningsvillkor">{c.terms} dagar</DefRow>
              {c.ref && <DefRow label="Fakturareferens">{c.ref}</DefRow>}
              {c.marking && <DefRow label="Märkning">{c.marking}</DefRow>}
            </DetailSection>
          </>
        }
        main={
          <DetailSection kicker="Fakturor" aside={invoices.length > 0 ? <span className="pa-xs pa-muted pa-num">{invoices.length === 1 ? '1 faktura' : `${invoices.length} fakturor`}</span> : undefined}>
            {invoices.length > 0 ? (
              <div className="pa-recrows">
                {invoices.map((i) => (
                  <Link key={i.id} href={`/invoices/${i.id}`} className="pa-recrow">
                    <span className={invNo(i) ? 'pa-recrow-main' : 'pa-recrow-main pa-muted is-draft'}>{invNo(i) || '(Utkast)'}</span>
                    <span className="pa-recrow-date">{i.date}</span>
                    <span className="pa-recrow-amt">{num(i.total)}</span>
                    <span className="pa-recrow-st">
                      <InvoiceStatus i={i} />
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="pa-muted">Inga fakturor kopplade till denna kund</p>
            )}
          </DetailSection>
        }
        more={
          <>
            <DetailSection kicker="Påminnelser">
              <label className="pa-recswitch">
                <span>
                  <span className="pa-recswitch-label">Skicka aldrig påminnelser</span>
                  <span className="pa-recswitch-help">Bokföring.ai skickar inga påminnelser för kundens fakturor, varken i den dagliga omgången eller när du väljer en faktura.</span>
                </span>
                <Switch
                  on={!!c.noRemind}
                  label="Skicka aldrig påminnelser"
                  onChange={(v) => {
                    act.updateCustomer(c.id, { noRemind: v })
                    toast(v ? 'Kunden får inga påminnelser' : 'Kunden får påminnelser igen')
                  }}
                />
              </label>
            </DetailSection>
            {c.notes && (
              <DetailSection kicker="Anteckningar">
                <p className="pa-muted" style={{ whiteSpace: 'pre-wrap' }}>{c.notes}</p>
              </DetailSection>
            )}
          </>
        }
      />
      <EditCustomer c={c} open={dialog === 'edit'} onClose={() => setDialog('')} />
      <MergeCustomers c={c} open={dialog === 'merge'} onClose={() => setDialog('')} />
      <Dialog
        open={dialog === 'delete'}
        onClose={() => setDialog('')}
        title={`Ta bort ${c.name}`}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setDialog('')}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                setDialog('')
                const r = act.removeCustomer(c.id)
                if (r === 'issued') toast('Kunde inte ta bort kund', 'Kunden kan inte tas bort eftersom den finns på fakturor som ska sparas i sju år, även makulerade. Fakturorna behöver kundens namn och adress.', { bad: true })
                else if (r === 'drafts') toast('Kunde inte ta bort kund', 'Kunden har fakturautkast. Ta bort utkasten först, sedan kan kunden tas bort.', { bad: true })
                else {
                  toast('Kund borttagen')
                  navigate('/customers')
                }
              }}
            >
              Ta bort
            </Btn>
          </>
        }
      >
        <p>Kunden och tillhörande data tas bort permanent. Denna åtgärd kan inte ångras.</p>
      </Dialog>
    </Page>
  )
}

function EditCustomer({ c, open, onClose }: { c: Customer; open: boolean; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [f, setF] = useKeptHere<CustForm>('redigera-kund', () => formOf(c))
  const [errors, setErrors] = useState<CustErrors>({})
  const [was, setWas] = useState(open)
  // Each opening starts from the card as it is now.
  if (open !== was) {
    setWas(open)
    if (open) {
      setF(formOf(c))
      setErrors({})
    }
  }
  const save = () => {
    const e = validateCustomer(f)
    setErrors(e)
    if (Object.keys(e).length) return
    const card = customerOf(f)
    act.updateCustomer(c.id, card)
    toast('Kund uppdaterad', card.name)
    onClose()
  }
  return (
    <Dialog
      hold="edited"
      open={open}
      onClose={onClose}
      title="Redigera kund"
      wide
      foot={
        <Btn kind="primary" onClick={save}>
          Spara kund
        </Btn>
      }
    >
      <CustomerFields f={f} set={(p) => setF((x) => ({ ...x, ...p }))} errors={errors} />
    </Dialog>
  )
}

/** Slå ihop dubbletter: pick the other card, choose which one stays, see what moves. */
function MergeCustomers({ c, open, onClose }: { c: Customer; open: boolean; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [other, setOther] = useKeptHere('dubblett', '')
  const [keep, setKeep] = useKeptHere('behall', c.id)
  const [was, setWas] = useState(open)
  if (open !== was) {
    setWas(open)
    if (open) {
      setOther('')
      setKeep(c.id)
    }
  }
  const o = b.customers.find((x) => x.id === other)
  const dup = keep === c.id ? other : c.id
  const survivor = keep === c.id ? c : o
  const moving = o ? b.invoices.filter((i) => i.cust === dup && i.note !== 'deleted').length : 0
  const label = (x: Customer) => `${x.name} (${x.no})`
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Slå ihop dubbletter"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!o}
            onClick={() => {
              if (!o || !survivor) return
              const n = act.mergeCustomers(keep, dup)
              onClose()
              toast('Kunderna är ihopslagna', `${n === 1 ? '1 faktura' : `${n} fakturor`} flyttade till ${survivor.name}.`, {
                label: 'Ångra',
                run: () => {
                  act.unmergeCustomers(dup)
                  navigate(`/customers/${c.id}`)
                },
              })
              // This card was folded into the other one: show the one that stays.
              if (keep !== c.id) navigate(`/customers/${keep}`)
            }}
          >
            Slå ihop
          </Btn>
        </>
      }
    >
      <div className="pa-stack-sm">
        <p className="pa-muted">Fakturor, kundorder, återkommande fakturor och deadlines flyttas till kunden du behåller. Den andra kunden arkiveras och sparas för fakturorna den har stått på. Inget bokförs om, och du kan ångra direkt efteråt.</p>
        <Field label="Dubblett">
          <select className="pa-select" value={other} onChange={(e) => { setOther(e.target.value); setKeep(c.id) }}>
            <option value="">Sök kund</option>
            {b.customers
              .filter((x) => x.id !== c.id && !x.archived)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {label(x)}
                </option>
              ))}
          </select>
        </Field>
        {o && (
          <ul className="pa-mergecards">
            {[c, o].map((x) => (
              <li key={x.id}>
                <span className="pa-mergecards-name">{label(x)}</span>
                <label className="pa-mergecards-keep">
                  <input type="radio" name="merge-keep" checked={keep === x.id} onChange={() => setKeep(x.id)} />
                  {keep === x.id ? 'Behålls' : 'Behåll'}
                </label>
              </li>
            ))}
          </ul>
        )}
        {o && survivor && (
          <p className="pa-muted">
            Till {survivor.name} flyttas {moving === 1 ? '1 faktura' : `${moving} fakturor`}, 0 kundorder, 0 återkommande fakturor och 0 deadlines.
          </p>
        )}
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Leverantörer › en leverantör

export function SupplierPage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const dimsOn = b.settings['bk-dimensions'] !== false
  const toast = useToast()
  const [, navigate] = useLocation()
  const [dialog, setDialog] = useKeptHere<'' | 'edit' | 'delete'>('dialog', '', (v) => v === '' || v === 'edit' || v === 'delete')
  const s = b.suppliers.find((x) => x.id === id)
  if (!s)
    return (
      <Page title="Leverantörer" parent={{ label: 'Leverantörer', href: '/suppliers' }}>
        <Empty icon="truck" title="Leverantören hittades inte" text="Den kan ha tagits bort.">
          <Btn href="/suppliers">Tillbaka till leverantörer</Btn>
        </Empty>
      </Page>
    )
  const invoices = b.sinvoices.filter((x) => x.sup === s.id).sort((x, y) => (x.date < y.date ? 1 : -1))
  // Utestående: registered and not yet paid (an agent's proposal is not booked yet); Totalt betalt: paid.
  const outstanding = invoices.filter((x) => !x.paid && sinvStatus(x) !== 'proposed').reduce((t, x) => t + x.total, 0)
  const paid = invoices.filter((x) => x.paid).reduce((t, x) => t + x.total, 0)
  const [giroKind, giro] = s.pay.startsWith('PG') ? ['Plusgiro', s.pay.replace(/^PG\s*/, '')] : s.pay.startsWith('BG') ? ['Bankgiro', s.pay.replace(/^BG\s*/, '')] : ['', '']
  return (
    <Page
      title={s.name}
      parent={{ label: 'Leverantörer', href: '/suppliers' }}
      meta={<span className="pa-recfacts" title={s.org ? `${TYPE} · Org.nr ${s.org}` : TYPE}>{s.org ? `${TYPE} · Org.nr ${s.org}` : TYPE}</span>}
      actions={
        <RecordActions
          items={[
            { label: 'Redigera', onSelect: () => setDialog('edit') },
            { label: 'Ta bort', icon: 'trash', danger: true, onSelect: () => setDialog('delete') },
          ]}
        />
      }
    >
      <div className="pa-figs">
        <div>
          <p className="pa-figs-label">Utestående</p>
          <p className="pa-figs-value pa-display">{kr(outstanding)}</p>
        </div>
        <div>
          <p className="pa-figs-label">Totalt betalt</p>
          <p className="pa-figs-value pa-display">{kr(paid)}</p>
        </div>
        <div>
          <p className="pa-figs-label">Antal fakturor</p>
          <p className="pa-figs-value pa-display">{invoices.length}</p>
        </div>
      </div>
      <RecordGrid
        facts={
          <>
            <DetailSection kicker="Kontaktuppgifter">
              <DefRow label="E-post">{s.email ? <span>{s.email}</span> : undefined}</DefRow>
              <DefRow label="Telefon" />
              <DefRow label="Adress" />
            </DetailSection>
            <DetailSection kicker="Betalningsuppgifter">
              {giroKind && (
                <DefRow label={giroKind}>
                  <span className="pa-num">{giro}</span>
                </DefRow>
              )}
              <DefRow label="Betalningsvillkor">30 dagar</DefRow>
              <DefRow label="Valuta">SEK</DefRow>
              <DefRow label="Kostnadskonto">{s.acc ? <span className="pa-num">{accLabel(s.acc)}</span> : undefined}</DefRow>
              {dimsOn && <DefRow label="Dimensioner">{tagCodes(s.dims) ? <span className="pa-mono">{tagCodes(s.dims)}</span> : '–'}</DefRow>}
            </DetailSection>
            {s.notes && (
              <DetailSection kicker="Anteckningar">
                <p className="pa-muted" style={{ whiteSpace: 'pre-wrap' }}>{s.notes}</p>
              </DetailSection>
            )}
          </>
        }
        main={
          <DetailSection kicker="Fakturor" aside={<Link href={`/supplier-invoices/new?supplier=${s.id}`} className="pa-qlink">Ny faktura</Link>}>
            {invoices.length > 0 ? (
              <div className="pa-recrows">
                {invoices.map((x) => (
                  <Link key={x.id} href={`/supplier-invoices/${x.id}`} className="pa-recrow">
                    <span className="pa-recrow-main">{x.ref}</span>
                    <span className="pa-recrow-date is-wide">{x.due}</span>
                    <span className="pa-recrow-amt">{num(x.total)}</span>
                    <span className="pa-recrow-st">
                      <SinvStatus s={x} />
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="pa-muted">Inga fakturor registrerade för denna leverantör</p>
            )}
          </DetailSection>
        }
      />
      <EditSupplier s={s} open={dialog === 'edit'} onClose={() => setDialog('')} />
      <Dialog
        open={dialog === 'delete'}
        onClose={() => setDialog('')}
        title="Ta bort leverantör"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setDialog('')}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                setDialog('')
                if (act.removeSupplier(s.id) === 'invoices') {
                  toast('Kunde inte ta bort leverantör', 'Leverantören kan inte tas bort eftersom den har leverantörsfakturor. Fakturorna behöver leverantörens namn och adress.', { bad: true })
                } else {
                  toast('Borttagen', 'Leverantören har tagits bort')
                  navigate('/suppliers')
                }
              }}
            >
              Ta bort
            </Btn>
          </>
        }
      >
        <p>"{s.name}" och tillhörande data tas bort permanent. Denna åtgärd kan inte ångras.</p>
      </Dialog>
    </Page>
  )
}

function EditSupplier({ s, open, onClose }: { s: Supplier; open: boolean; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const { books: bk } = useStore()
  const dimsOn = bk.settings['bk-dimensions'] !== false
  const start = () => ({ name: s.name, org: s.org, email: s.email, pay: s.pay.replace(/^(BG|PG)\s*/, ''), acc: s.acc, notes: s.notes ?? '', dims: (s.dims ?? {}) as DimTags })
  const [f, setF] = useKeptHere('redigera', start)
  const [was, setWas] = useState(open)
  if (open !== was) {
    setWas(open)
    if (open) setF(start())
  }
  const kind = s.pay.startsWith('PG') ? 'PG' : 'BG'
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Redigera leverantör"
      drawer
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!f.name.trim()}
            onClick={() => {
              act.updateSupplier(s.id, { name: f.name.trim(), org: f.org, email: f.email, pay: f.pay.trim() ? `${kind} ${f.pay.trim()}` : 'Bankgiro saknas', acc: f.acc, notes: f.notes.trim() || undefined, dims: cleanDims(f.dims) })
              toast('Sparat', 'Leverantören har uppdaterats')
              onClose()
            }}
          >
            Spara
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <Field label="Namn">
          <input className="pa-input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />
        </Field>
        <Field label="Org.nr">
          <input className="pa-input" value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} />
        </Field>
        <Field label={kind === 'PG' ? 'Plusgiro' : 'Bankgiro'}>
          <input className="pa-input" value={f.pay} onChange={(e) => setF({ ...f, pay: e.target.value })} placeholder="0000-0000" />
        </Field>
        <Field label="E-post">
          <input className="pa-input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label="Kostnadskonto">
          <AccountSelect value={f.acc} onChange={(v) => setF({ ...f, acc: v })} />
        </Field>
        {dimsOn && (
          <div className="pa-field">
            <span className="pa-label">Dimensioner (standard)</span>
            <DimFieldsSlot value={f.dims ?? {}} onChange={(t) => setF({ ...f, dims: t })} />
            <span className="pa-hint">Nya leverantörsfakturor från leverantören märks med dessa. Du kan ändra dem på varje faktura.</span>
          </div>
        )}
        <Field label="Anteckningar">
          <textarea className="pa-textarea" rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        </Field>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Löner › Anställda › en anställd


const BENEFIT_TYPES = ['Cykelförmån', 'Bilförmån', 'Kostförmån', 'Bostadsförmån', 'Friskvård (skattepliktig del)', 'Övrig förmån']
const PAYLINE_TYPES = ['Bruttolöneavdrag pension (löneväxling)', 'Bruttolöneavdrag', 'Fackavgift', 'Nettolöneavdrag förmån', 'Nettolöneavdrag', 'Textrad']

export function EmployeePage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const dimsOn = b.settings['bk-dimensions'] !== false
  const toast = useToast()
  const [dialog, setDialog] = useKeptHere<'' | 'edit' | 'off' | 'benefit' | 'line' | 'login'>('dialog', '', (v) => typeof v === 'string' && ['', 'edit', 'off', 'benefit', 'line', 'login'].includes(v))
  const [balances, setBalances] = useKeptHere('saldon', false)
  const e = b.employees.find((x) => x.id === id)
  if (!e)
    return (
      <Page title="Anställda" parent={{ label: 'Anställda', href: '/salary/employees' }}>
        <Empty icon="users" title="Den anställda hittades inte" text="Den kan ha tagits bort.">
          <Btn href="/salary/employees">Tillbaka till listan</Btn>
        </Empty>
      </Page>
    )
  const staff = STAFF[e.id]
  const owner = /VD/.test(e.role)
  const year = Number(TODAY.slice(0, 4))
  const salary = e.salary[year] ?? Object.values(e.salary).slice(-1)[0] ?? 0
  const clearing = e.clearing ?? staff?.clearing ?? ''
  const acct = e.acct ?? staff?.acct ?? ''
  const facts = `${staff?.pnr ?? '–'} · ${owner ? 'Företagsledare' : 'Anställd'}${e.inactive ? ' · Inaktiv' : ''}`
  // The newest booked pay run this employee is on: opening balances are locked once there is one.
  const lastBooked = [...b.runs].reverse().find((r) => r.state === 'paid' && r.rows.some((x) => x.emp === e.id))?.id
  const login = b.ov.logins[e.id] ?? (staff?.login ? { state: 'active' as const, at: staff.login } : { state: 'none' as const, at: '' })
  const benefits = b.ov.benefits.filter((x) => x.emp === e.id)
  const lines = b.ov.payLines.filter((x) => x.emp === e.id)
  return (
    <Page
      title={e.name}
      parent={{ label: 'Anställda', href: '/salary/employees' }}
      meta={<span className="pa-recfacts" title={facts}>{facts}</span>}
      actions={
        <RecordActions
          items={[
            e.inactive
              ? { label: 'Återaktivera', onSelect: () => { act.updateEmployee(e.id, { inactive: undefined }); toast('Anställd återaktiverad', 'Den anställda tas med i nya lönekörningar. En lönekörning som redan är skapad ändras inte: lägg till den anställda i utkastet om lönen ska med där.') } }
              : { label: 'Inaktivera', danger: true, onSelect: () => setDialog('off') },
            { label: 'Redigera', kind: 'outline', onSelect: () => setDialog('edit') },
          ]}
        />
      }
    >
      <div className="pa-rec">
      <div className="pa-recstack">
        <DetailSection kicker="Personuppgifter">
          {staff && <DefRow label="Anställningsnummer"><span className="pa-num">{staff.no}</span></DefRow>}
          <DefRow label="E-post">{e.email ? <span>{e.email}</span> : undefined}</DefRow>
          <DefRow label="Telefon">{e.phone || undefined}</DefRow>
          <DefRow label="Adress" />
          <DefRow label="Tjänsteställe">Ett tjänsteställe</DefRow>
        </DetailSection>
        <DetailSection kicker="Anställning och lön">
          {!owner && <DefRow label="Personalkategori">Tjänsteman</DefRow>}
          <DefRow label="Anställningsdatum"><span className="pa-num">{e.start}</span></DefRow>
          <DefRow label="Slutdatum" />
          <DefRow label="Sysselsättningsgrad (%)"><span className="pa-num">100</span></DefRow>
          <DefRow label="Timmar per vecka"><span className="pa-num">40</span></DefRow>
          <DefRow label="Arbetsdagar per vecka"><span className="pa-num">5</span></DefRow>
          <DefRow label="Löneform">Månadslön</DefRow>
          <DefRow label="Månadslön (brutto, SEK)"><span className="pa-num">{kr(salary)}</span></DefRow>
          <DefRow label="Semesterregel">Sammalöneregeln</DefRow>
          <DefRow label="Semesterdagar per år">
            <span className="pa-num">25</span> <span className="pa-muted">· 25 lediga dagar vid 5 arbetsdagar i veckan</span>
          </DefRow>
          <DefRow label="Semestertillägg, procentsats"><span className="pa-num">0,43 %</span></DefRow>
          {dimsOn && <DefRow label="Dimensioner (standard)">{tagCodes(e.dims) ? <span className="pa-mono">{tagCodes(e.dims)}</span> : '–'}</DefRow>}
        </DetailSection>
        <DetailSection kicker="Skatt">
          <DefRow label="Skatteform">A-skatt</DefRow>
          <DefRow label="Folkbokföringskommun">{e.muni ?? staff?.muni}</DefRow>
          <DefRow label="Skattetabell"><span className="pa-num">{e.table}</span></DefRow>
          <DefRow label="Kolumn"><span className="pa-num">1</span></DefRow>
          <DefRow label="Jämkning (beslut från Skatteverket)" />
          <DefRow label="Extra skatteavdrag (begärt av den anställda)" />
        </DetailSection>
        <DetailSection kicker="Bankkonto">
          <DefRow label="Clearingnummer">{clearing ? <span className="pa-num">{clearing}</span> : undefined}</DefRow>
          <DefRow label="Kontonummer">{acct ? <span className="pa-num">{acct}</span> : undefined}</DefRow>
          {(!clearing || !acct) && (
            <p className="pa-recattn">
              Bankuppgifter saknas: krävs innan en lönekörning kan godkännas.{' '}
              <button type="button" className="pa-qlink" onClick={() => setDialog('edit')}>Redigera</button>
            </p>
          )}
        </DetailSection>
        <DetailSection
          kicker="Tid- och frånvarorapportering"
          help="Den anställda loggar in med BankID (känns igen på personnumret, så kontrollera att det stämmer) eller med e-postadressen inbjudan skickades till, och rapporterar själv sin tid och frånvaro. Du godkänner i lönekalendern innan det kommer med i lönen. Den anställda ser inget annat i företaget."
          aside={
            !e.inactive && e.email && login.state !== 'active' ? (
              <Btn
                size="tb"
                className="pa-recaside"
                onClick={() => {
                  act.setLogin(e.id, 'invited')
                  toast(login.state === 'none' ? 'Inbjudan skickad' : 'Inbjudan skickad igen', `${e.name} får en länk till ${e.email}.`)
                }}
              >
                {login.state === 'none' ? 'Bjud in till tid- och frånvarorapportering' : 'Skicka inbjudan igen'}
              </Btn>
            ) : undefined
          }
        >
          <DefRow label="Inloggning">
            <span>{login.state === 'active' ? `Aktiv sedan ${login.at}` : login.state === 'invited' ? `Inbjuden, länken gäller till ${addDays(login.at, 7)}` : 'Ingen inloggning'}</span>
            {login.state !== 'none' && (
              <button type="button" className="pa-reclinkbtn" onClick={() => setDialog('login')}>
                {login.state === 'active' ? 'Ta bort inloggningen' : 'Dra tillbaka inbjudan'}
              </button>
            )}
          </DefRow>
          <DefRow label="E-post">{e.email || undefined}</DefRow>
          {e.inactive && login.state === 'none' && <p className="pa-recnote">Den anställda är borttagen och kan inte ha någon inloggning.</p>}
          {!e.inactive && !e.email && login.state === 'none' && <p className="pa-recnote">Lägg till en e-postadress på den anställda för att bjuda in.</p>}
        </DetailSection>
        <DetailSection
          kicker="Förmåner"
          help="Aktiva förmåner läggs till automatiskt som rader vid lönekörning."
          aside={<Btn size="tb" className="pa-recaside" onClick={() => setDialog('benefit')}>Lägg till förmån</Btn>}
        >
          {benefits.length ? (
            <ul className="pa-reclist">
              {benefits.map((x) => (
                <li key={x.id}>
                  <span className="pa-reclist-main">{x.type}{x.text ? <span className="pa-muted"> · {x.text}</span> : null}</span>
                  <span className="pa-reclist-when">{x.from} → {x.to ?? 'löpande'}</span>
                  <span className="pa-reclist-amt">{kr(x.monthly)}<span className="pa-muted">/mån</span></span>
                  <button type="button" className="pa-rowact" onClick={() => { act.removeBenefit(x.id); toast('Förmån borttagen') }}>Ta bort</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="pa-recnote">Inga förmåner registrerade.</p>
          )}
        </DetailSection>
        <DetailSection
          kicker="Återkommande lönerader"
          help="Aktiva rader läggs till automatiskt vid varje lönekörning, t.ex. ett bruttolöneavdrag för förmånscykel."
          aside={<Btn size="tb" className="pa-recaside" onClick={() => setDialog('line')}>Lägg till rad</Btn>}
        >
          {lines.length ? (
            <ul className="pa-reclist">
              {lines.map((x) => (
                <li key={x.id}>
                  <span className="pa-reclist-main">{x.type}{x.text ? <span className="pa-muted"> · {x.text}</span> : null}</span>
                  <span className="pa-reclist-when">{x.from} → {x.to ?? 'tills vidare'}</span>
                  {x.type !== 'Textrad' && <span className="pa-reclist-amt">{ore(x.amount)} kr<span className="pa-muted">/mån</span></span>}
                  <button type="button" className="pa-rowact" onClick={() => { act.removePayLine(x.id); toast('Rad borttagen') }}>Ta bort</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="pa-recnote">Inga återkommande lönerader.</p>
          )}
        </DetailSection>
        <OpeningBalances emp={e.id} booked={lastBooked} open={balances} onToggle={() => setBalances(!balances)} />
      </div>
      </div>
      <EditEmployee e={e} clearing={clearing} acct={acct} muni={e.muni ?? staff?.muni ?? ''} open={dialog === 'edit'} onClose={() => setDialog('')} />
      <AddBenefit emp={e.id} open={dialog === 'benefit'} onClose={() => setDialog('')} />
      <AddPayLine emp={e.id} open={dialog === 'line'} onClose={() => setDialog('')} />
      <Dialog
        open={dialog === 'off'}
        onClose={() => setDialog('')}
        title="Inaktivera anställd?"
        foot={
          <>
            <Btn kind="ghost" onClick={() => setDialog('')}>Avbryt</Btn>
            <Btn kind="danger" onClick={() => { setDialog(''); act.updateEmployee(e.id, { inactive: TODAY }); toast('Anställd inaktiverad') }}>Inaktivera</Btn>
          </>
        }
      >
        <p>Den anställda döljs i listan och tas inte med i nya lönekörningar. Lönehistorik, lönebesked och AGI finns kvar. Du kan återaktivera den anställda när du vill: slå på Visa inaktiva på sidan Anställda.</p>
      </Dialog>
      <Dialog
        open={dialog === 'login'}
        onClose={() => setDialog('')}
        title={login.state === 'active' ? 'Ta bort den anställdas inloggning?' : 'Dra tillbaka inbjudan?'}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setDialog('')}>Avbryt</Btn>
            <Btn kind="danger" onClick={() => { setDialog(''); act.setLogin(e.id, 'none'); toast(login.state === 'active' ? 'Inloggningen är borttagen' : 'Inbjudan är tillbakadragen') }}>
              {login.state === 'active' ? 'Ta bort inloggningen' : 'Dra tillbaka inbjudan'}
            </Btn>
          </>
        }
      >
        <p>Den anställda kan inte längre rapportera tid och frånvaro här. Det som redan rapporterats finns kvar.</p>
      </Dialog>
    </Page>
  )
}

/** An amount with öre when it has any (670,17), else as the demo writes whole kronor (44,500). */
const ore = (n: number) => (Number.isInteger(n) ? num(n) : n.toFixed(2).replace('.', ','))

/**
 * Ingående saldon (byte av lönesystem), as the app's panel: once the employee has a booked pay run only
 * the advance can be entered (the rest unlock if the run is corrected); before that, the section is
 * folded until Visa.
 */
function OpeningBalances({ emp, booked, open, onToggle }: { emp: string; booked?: string; open: boolean; onToggle: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const saved = String(b.settings[`ob:${emp}`] ?? '')
  const [f, setF] = useKeptHere('saldon-fält', () => {
    const [days = '', debt = '', cut = '', gross = '', paid = ''] = saved.split('|')
    return { days, debt, cut: cut || `${TODAY.slice(0, 7)}-01`, gross, paid }
  })
  const help = 'Fylls i vid byte till Bokföring.ai mitt under året: ackumulerade värden och semestersaldon från det tidigare lönesystemet.'
  const save = () => {
    act.setSetting(`ob:${emp}`, [f.days, f.debt, f.cut, f.gross, f.paid].join('|'))
    toast('Ingående saldon sparade')
  }
  if (booked)
    return (
      <DetailSection kicker="Ingående saldon (byte av lönesystem)" help={help}>
        <p className="pa-recnote" style={{ marginBottom: 12 }}>
          Den anställda har redan en bokförd lönekörning, så bara förskott kan läggas in. Övriga saldon låses upp om körningen korrigeras: lägg in dem innan korrigeringen bokförs.{' '}
          <Link href={`/salary/${booked}`} className="pa-qlink">Öppna lönekörningen</Link>
        </p>
        <div className="pa-recform">
          <Field label="Beviljade förskottsdagar" hint="Förskottssemester som beviljats för semesteråret då den först lades in.">
            <input className="pa-input" type="number" min={0} max={40} step={0.5} value={f.days} onChange={(x) => setF({ ...f, days: x.target.value })} />
          </Field>
          <Field label="Förskottsskuld (SEK)" hint="Skuld för redan uttagen förskottssemester (semesterlagen 29 a §).">
            <input className="pa-input" inputMode="decimal" value={f.debt} onChange={(x) => setF({ ...f, debt: x.target.value })} />
          </Field>
        </div>
        <div className="pa-recbtns">
          <Btn kind="primary" size="tb" onClick={save}>{saved ? 'Uppdatera ingående saldon' : 'Spara ingående saldon'}</Btn>
        </div>
      </DetailSection>
    )
  return (
    <DetailSection
      kicker="Ingående saldon (byte av lönesystem)"
      help={help}
      aside={<Btn size="tb" className="pa-recaside" onClick={onToggle}>{open ? 'Dölj' : 'Visa'}</Btn>}
    >
      {!open ? (
        <p className="pa-recnote">{saved ? `Angivna, bytesdatum ${saved.split('|')[2]}.` : 'Inga ingående saldon angivna.'}</p>
      ) : (
        <>
          <div className="pa-recform">
            <Field label="Bytesdatum" hint="Första dagen i den första månad som körs i Bokföring.ai (alltid den 1:a).">
              <input className="pa-input" type="date" value={f.cut} onChange={(x) => setF({ ...f, cut: x.target.value })} />
            </Field>
            <Field label="Bruttolön i år (SEK)">
              <input className="pa-input" inputMode="decimal" value={f.gross} onChange={(x) => setF({ ...f, gross: x.target.value })} />
            </Field>
            <Field label="Betalda dagar kvar i år">
              <input className="pa-input" type="number" min={0} step={0.5} value={f.paid} onChange={(x) => setF({ ...f, paid: x.target.value })} />
            </Field>
          </div>
          <div className="pa-recbtns">
            <Btn kind="primary" size="tb" onClick={() => { save(); onToggle() }}>{saved ? 'Uppdatera ingående saldon' : 'Spara ingående saldon'}</Btn>
          </div>
        </>
      )}
    </DetailSection>
  )
}

function EditEmployee({ e, clearing, acct, muni, open, onClose }: { e: Employee; clearing: string; acct: string; muni: string; open: boolean; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const { books: bk } = useStore()
  const dimsOn = bk.settings['bk-dimensions'] !== false
  const start = () => ({ email: e.email, phone: e.phone ?? '', muni, table: String(e.table), clearing, acct, dims: (e.dims ?? {}) as DimTags })
  const [f, setF] = useKeptHere('redigera', start)
  const [was, setWas] = useState(open)
  if (open !== was) {
    setWas(open)
    if (open) setF(start())
  }
  return (
    <Dialog hold="form"
      open={open}
      onClose={onClose}
      title="Redigera anställd"
      drawer
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            onClick={() => {
              act.updateEmployee(e.id, { email: f.email.trim(), phone: f.phone.trim() || undefined, muni: f.muni.trim(), table: Number(f.table) || e.table, clearing: f.clearing.trim(), acct: f.acct.trim(), dims: cleanDims(f.dims) })
              toast('Anställd uppdaterad')
              onClose()
            }}
          >
            Spara ändringar
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <p className="pa-recformhead">Personuppgifter</p>
        <div className="pa-row2">
          <Field label="E-post">
            <input className="pa-input" type="email" value={f.email} onChange={(x) => setF({ ...f, email: x.target.value })} />
          </Field>
          <Field label="Telefon">
            <input className="pa-input" type="tel" value={f.phone} onChange={(x) => setF({ ...f, phone: x.target.value })} />
          </Field>
        </div>
        {dimsOn && (
          <>
            <p className="pa-recformhead">Dimensioner (standard)</p>
            <DimFieldsSlot value={f.dims ?? {}} onChange={(t) => setF({ ...f, dims: t })} />
            <p className="pa-hint" style={{ margin: 0 }}>Föreslås på lönekostnadsrader vid bokföring av lönekörningar.</p>
          </>
        )}
        <p className="pa-recformhead">Skatt</p>
        <div className="pa-row2">
          <Field label="Folkbokföringskommun">
            <input className="pa-input" value={f.muni} onChange={(x) => setF({ ...f, muni: x.target.value })} />
          </Field>
          <Field label="Skattetabell">
            <select className="pa-select" value={f.table} onChange={(x) => setF({ ...f, table: x.target.value })}>
              {Array.from({ length: 13 }, (_, i) => String(29 + i)).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>
        <p className="pa-recformhead">Bankkonto</p>
        <div className="pa-row2">
          <Field label="Clearingnummer">
            <input className="pa-input" inputMode="numeric" value={f.clearing} onChange={(x) => setF({ ...f, clearing: x.target.value })} />
          </Field>
          <Field label="Kontonummer">
            <input className="pa-input" inputMode="numeric" value={f.acct} onChange={(x) => setF({ ...f, acct: x.target.value })} />
          </Field>
        </div>
      </div>
    </Dialog>
  )
}

function AddBenefit({ emp, open, onClose }: { emp: string; open: boolean; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const blank = () => ({ type: BENEFIT_TYPES[0], text: '', monthly: '', from: `${TODAY.slice(0, 7)}-01`, to: '' })
  const [f, setF] = useKeptHere('förmån', blank)
  const value = Math.round(Number(f.monthly.replace(/\s/g, '').replace(',', '.')) || 0)
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Lägg till förmån"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={value <= 0 || !f.from}
            onClick={() => {
              act.addBenefit({ emp, type: f.type, text: f.text.trim(), monthly: value, from: f.from, to: f.to || undefined })
              toast('Förmån tillagd')
              setF(blank())
              onClose()
            }}
          >
            Lägg till förmån
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <Field label="Typ">
          <select className="pa-select" value={f.type} onChange={(x) => setF({ ...f, type: x.target.value })}>
            {BENEFIT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Beskrivning">
          <input className="pa-input" value={f.text} onChange={(x) => setF({ ...f, text: x.target.value })} />
        </Field>
        <Field label="Månatligt förmånsvärde (SEK)">
          <input className="pa-input" inputMode="decimal" value={f.monthly} onChange={(x) => setF({ ...f, monthly: x.target.value })} />
        </Field>
        <div className="pa-row2">
          <Field label="Gäller från">
            <input className="pa-input" type="date" value={f.from} onChange={(x) => setF({ ...f, from: x.target.value })} />
          </Field>
          <Field label="Gäller till (valfritt)">
            <input className="pa-input" type="date" value={f.to} onChange={(x) => setF({ ...f, to: x.target.value })} />
          </Field>
        </div>
        <p className="pa-xs pa-muted">Aktiva förmåner läggs till automatiskt som rader vid lönekörning.</p>
      </div>
    </Dialog>
  )
}

function AddPayLine({ emp, open, onClose }: { emp: string; open: boolean; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const blank = () => ({ type: PAYLINE_TYPES[0], text: '', amount: '', from: `${TODAY.slice(0, 7)}-01`, to: '' })
  const [f, setF] = useKeptHere('lönerad', blank)
  const textOnly = f.type === 'Textrad'
  const amount = Math.round((Number(f.amount.replace(/\s/g, '').replace(',', '.')) || 0) * 100) / 100
  const ok = !!f.from && (textOnly ? !!f.text.trim() : amount > 0)
  const add = () => {
    if (!ok) return
    act.addPayLine({ emp, type: f.type, text: f.text.trim(), amount: textOnly ? 0 : amount, from: f.from, to: f.to || undefined })
    toast('Rad tillagd')
    setF(blank())
    onClose()
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Lägg till rad"
      enter={add}
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!ok}
            onClick={add}
          >
            Lägg till rad
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <Field label="Typ">
          <select className="pa-select" value={f.type} onChange={(x) => setF({ ...f, type: x.target.value })}>
            {PAYLINE_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label={textOnly ? 'Text' : 'Beskrivning'}>
          <input className="pa-input" value={f.text} placeholder={textOnly ? 't.ex. Grundlön 32 000 kr + personligt tillägg 2 000 kr' : undefined} onChange={(x) => setF({ ...f, text: x.target.value })} />
        </Field>
        {!textOnly && (
          <Field label="Avdrag per månad (SEK)">
            <input className="pa-input" inputMode="decimal" value={f.amount} placeholder="t.ex. 670,17" onChange={(x) => setF({ ...f, amount: x.target.value })} />
          </Field>
        )}
        <div className="pa-row2">
          <Field label="Gäller från">
            <input className="pa-input" type="date" value={f.from} onChange={(x) => setF({ ...f, from: x.target.value })} />
          </Field>
          <Field label="Gäller till (valfritt)">
            <input className="pa-input" type="date" value={f.to} onChange={(x) => setF({ ...f, to: x.target.value })} />
          </Field>
        </div>
        <p className="pa-xs pa-muted">
          {textOnly
            ? 'Texten visas utan belopp på varje lönebesked inom perioden och påverkar inte lönen.'
            : 'Anges som positivt belopp och dras från lönen varje månad. Bruttolöneavdrag sänker skatte- och avgiftsunderlaget; nettolöneavdrag dras efter skatt.'}
        </p>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Försäljning › Artiklar › en artikel

export function ArticlePage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [dialog, setDialog] = useKeptHere<'' | 'edit' | 'off' | 'delete'>('dialog', '', (v) => v === '' || v === 'edit' || v === 'off' || v === 'delete')
  const a = b.articles.find((x) => x.id === id)
  if (!a)
    return (
      <Page title="Artiklar" parent={{ label: 'Artiklar', href: '/articles' }}>
        <Empty icon="cube" title="Artikeln hittades inte" text="Den kan ha tagits bort.">
          <Btn href="/articles">Tillbaka till listan</Btn>
        </Empty>
      </Page>
    )
  const facts = `${a.kind} · #${a.no}`
  return (
    <Page
      title={a.name}
      parent={{ label: 'Artiklar', href: '/articles' }}
      meta={
        <span className="pa-recfacts" title={facts}>
          {facts}
          {a.inactive && <> <Badge tone="outline">Inaktiv</Badge></>}
        </span>
      }
      actions={
        <RecordActions
          items={[
            { label: 'Redigera', onSelect: () => setDialog('edit') },
            a.inactive
              ? { label: 'Aktivera', onSelect: () => { act.updateArticle(a.id, { inactive: undefined }); toast('Artikel aktiverad') } }
              : { label: 'Inaktivera', onSelect: () => setDialog('off') },
            { label: 'Ta bort', icon: 'trash', danger: true, onSelect: () => setDialog('delete') },
          ]}
        />
      }
    >
      <div className="pa-rec">
      <div className="pa-reccols">
        <DetailSection kicker="Pris">
          <DefRow label="Pris exkl. moms"><span className="pa-num">{kr(a.price)}</span></DefRow>
          <DefRow label="Moms"><span className="pa-num">25 %</span></DefRow>
          <DefRow label="Enhet">{a.unit}</DefRow>
        </DetailSection>
        <DetailSection kicker="Bokföring">
          <DefRow label="Försäljningskonto"><span className="pa-muted">Härleds automatiskt</span></DefRow>
        </DetailSection>
        {a.notes && (
          <DetailSection kicker="Anteckningar">
            <p className="pa-muted" style={{ whiteSpace: 'pre-wrap' }}>{a.notes}</p>
          </DetailSection>
        )}
      </div>
      </div>
      <EditArticle a={a} open={dialog === 'edit'} onClose={() => setDialog('')} />
      <Dialog
        open={dialog === 'off'}
        onClose={() => setDialog('')}
        title={`Inaktivera ${a.name}`}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setDialog('')}>Avbryt</Btn>
            <Btn kind="danger" onClick={() => { setDialog(''); act.updateArticle(a.id, { inactive: true }); toast('Artikel inaktiverad') }}>Inaktivera</Btn>
          </>
        }
      >
        <p>Artikeln går inte längre att välja på nya fakturor. Befintliga fakturor påverkas inte, och du kan aktivera artikeln igen när du vill.</p>
      </Dialog>
      <Dialog
        open={dialog === 'delete'}
        onClose={() => setDialog('')}
        title={`Ta bort ${a.name}`}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setDialog('')}>Avbryt</Btn>
            <Btn
              kind="danger"
              onClick={() => {
                setDialog('')
                if (act.removeArticle(a.id) === 'used') {
                  toast('Kunde inte ta bort artikel', 'Artikeln har använts på en faktura och kan därför inte tas bort. Inaktivera den i stället om du inte vill kunna välja den på nya fakturor.', { bad: true })
                } else {
                  toast('Artikel borttagen')
                  navigate('/articles')
                }
              }}
            >
              Ta bort
            </Btn>
          </>
        }
      >
        <p>Artikeln och dess artikelnummer tas bort permanent. Det går bara om artikeln aldrig har använts på en faktura.</p>
      </Dialog>
    </Page>
  )
}

function EditArticle({ a, open, onClose }: { a: Article; open: boolean; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const start = () => ({ name: a.name, no: a.no, kind: a.kind, unit: a.unit, price: String(a.price), notes: a.notes ?? '' })
  const [f, setF] = useKeptHere('redigera', start)
  const [was, setWas] = useState(open)
  if (open !== was) {
    setWas(open)
    if (open) setF(start())
  }
  const price = Math.round((Number(f.price.replace(/\s/g, '').replace(',', '.')) || 0) * 100) / 100
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Redigera artikel"
      drawer
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!f.name.trim() || price <= 0}
            onClick={() => {
              act.updateArticle(a.id, { name: f.name.trim(), no: f.no.trim() || a.no, kind: f.kind, unit: f.unit, price, notes: f.notes.trim() || undefined })
              toast('Artikel uppdaterad')
              onClose()
            }}
          >
            Spara
          </Btn>
        </>
      }
    >
      <div className="pa-form">
        <Field label="Benämning">
          <input className="pa-input" value={f.name} onChange={(x) => setF({ ...f, name: x.target.value })} autoFocus />
        </Field>
        <div className="pa-row2">
          <Field label="Artikelnummer">
            <input className="pa-input" value={f.no} onChange={(x) => setF({ ...f, no: x.target.value })} />
          </Field>
          <Field label="Typ">
            <select className="pa-select" value={f.kind} onChange={(x) => setF({ ...f, kind: x.target.value as Article['kind'] })}>
              <option value="Tjänst">Tjänst</option>
              <option value="Vara">Vara</option>
            </select>
          </Field>
        </div>
        <div className="pa-row2">
          <Field label="Enhet">
            <select className="pa-select" value={f.unit} onChange={(x) => setF({ ...f, unit: x.target.value })}>
              {[...new Set(['st', 'tim', 'mån', 'dag', 'km', a.unit])].map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </Field>
          <Field label="Pris exkl. moms">
            <input className="pa-input" inputMode="decimal" value={f.price} onChange={(x) => setF({ ...f, price: x.target.value })} />
          </Field>
        </div>
        <Field label="Anteckningar">
          <textarea className="pa-textarea" rows={3} value={f.notes} onChange={(x) => setF({ ...f, notes: x.target.value })} />
        </Field>
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Bokföring › Tillgångar › Avyttra

/**
 * Avyttra tillgång, as the app's /assets/[id]/dispose: the asset, the event (Försäljning or Utrangering),
 * the date, the price with its VAT, and one verifikat for all of it: the price into the bank, the
 * output VAT, the accumulated depreciation and the cost out of the register, and the gain or loss.
 */
export function AssetDisposePage() {
  const { id } = useParams<{ id: string }>()
  const { books: b, act } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [f, setF] = useKeptHere('avyttra', () => ({ kind: 'sale' as 'sale' | 'scrap', date: TODAY, gross: '', vat: '25' }))
  const a = b.assets.find((x) => x.id === id)
  const parent = { label: 'Tillgångar', href: '/assets' }
  if (!a)
    return (
      <Page title="Avyttra tillgång" parent={parent}>
        <Empty icon="cube" title="Tillgången kunde inte hittas." text="Den kan ha tagits bort.">
          <Btn href="/assets">Tillbaka</Btn>
        </Empty>
      </Page>
    )
  if (a.disposed)
    return (
      <Page title="Avyttra tillgång" parent={parent}>
        <Empty icon="cube" title={`Tillgången är redan avyttrad (${a.disposed}).`}>
          <Btn href="/assets">Tillbaka</Btn>
        </Empty>
      </Page>
    )
  // Depreciation is booked on the last day of each month from the start month, up to the disposal.
  const [sy, sm] = a.start.split('-').map(Number)
  const [dy, dm, dd] = f.date.split('-').map(Number)
  const monthEnded = dd >= new Date(Date.UTC(dy, dm, 0)).getUTCDate()
  const months = Math.max(0, Math.min(a.months, (dy - sy) * 12 + (dm - sm) + (monthEnded ? 1 : 0)))
  const accumulated = Math.round((a.cost / a.months) * months)
  const bookValue = a.cost - accumulated
  const gross = f.kind === 'sale' ? Math.round(Number(f.gross.replace(/\s/g, '').replace(',', '.')) || 0) : 0
  const tax = gross && f.vat === '25' ? Math.round(gross * 0.2) : 0
  const net = gross - tax
  const result = net - bookValue
  const year = Number(TODAY.slice(0, 4))
  const ok = !!f.date && f.date.slice(0, 4) === String(year) && f.date >= a.bought && (f.kind === 'scrap' || gross > 0)
  const submit = () => {
    act.disposeAsset(a.id, { date: f.date, kind: f.kind, gross, vat: f.vat === '25' ? 25 : 0, accumulated })
    toast('Tillgången är avyttrad', 'Avskrivning, avyttring och tillgångsregister har bokförts tillsammans.')
    navigate('/assets')
  }
  return (
    <Page
      title="Avyttra tillgång"
      parent={parent}
      actions={
        <>
          <Btn kind="ghost" size="tb" href="/assets">Avbryt</Btn>
          <Btn kind="primary" size="tb" disabled={!ok} onClick={submit}>Bokför avyttring</Btn>
        </>
      }
    >
      <div className="pa-rec">
        <div className="pa-recstack pa-dispose">
          <DetailSection kicker="Tillgång">
            <DefRow label="Namn">{a.name}</DefRow>
            <DefRow label="Anskaffningsvärde"><span className="pa-num">{kr(a.cost)}</span></DefRow>
            <DefRow label="Anskaffad"><span className="pa-num">{a.bought}</span></DefRow>
            <DefRow label="Konton (BAS)"><span className="pa-num">{a.acc} · 1229</span></DefRow>
            <DefRow label="Bokfört värde"><span className="pa-num">{kr(bookValue)}</span> <span className="pa-muted">· avskrivet {kr(accumulated)}</span></DefRow>
          </DetailSection>
          <DetailSection kicker="Avyttringsuppgifter">
            <div className="pa-recform">
              <Field label="Händelse">
                <select className="pa-select" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as 'sale' | 'scrap' })}>
                  <option value="sale">Försäljning</option>
                  <option value="scrap">Utrangering</option>
                </select>
              </Field>
              <Field label="Avyttringsdatum" hint={f.date.slice(0, 4) !== String(year) ? `Välj ett datum i räkenskapsåret ${year}, det öppna.` : undefined}>
                <input className="pa-input" type="date" value={f.date} min={`${year}-01-01`} max={`${year}-12-31`} onChange={(e) => setF({ ...f, date: e.target.value })} />
              </Field>
              {f.kind === 'sale' && (
                <>
                  <Field label="Erhållet belopp inklusive moms">
                    <input className="pa-input is-num" inputMode="decimal" value={f.gross} onChange={(e) => setF({ ...f, gross: e.target.value })} />
                  </Field>
                  <Field label="Mottagarkonto">
                    <select className="pa-select" value="1930" disabled>
                      <option value="1930">1930 Företagskonto</option>
                    </select>
                  </Field>
                </>
              )}
            </div>
          </DetailSection>
          {f.kind === 'sale' && (
            <DetailSection kicker="Moms vid försäljning">
              <div className="pa-recform">
                <Field label="Momsbehandling">
                  <select className="pa-select" value={f.vat} onChange={(e) => setF({ ...f, vat: e.target.value })}>
                    <option value="25">Svensk moms 25 %</option>
                    <option value="0">Momsfri försäljning</option>
                  </select>
                </Field>
              </div>
              <DefRow label="Brutto"><span className="pa-num">{kr(gross)}</span></DefRow>
              <DefRow label="Utgående moms"><span className="pa-num">{kr(tax)}</span></DefRow>
              <DefRow label="Netto"><span className="pa-num">{kr(net)}</span></DefRow>
            </DetailSection>
          )}
          <DetailSection kicker="Verifikat">
            <table className="pa-vtable is-lines">
              <thead>
                <tr>
                  <th>Konto</th>
                  <th className="is-amt">Debet</th>
                  <th className="is-amt">Kredit</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ['1930', gross, 0],
                  ['2611', 0, tax],
                  ['1229', accumulated, 0],
                  [a.acc, 0, a.cost],
                  result > 0 ? ['3973', 0, result] : ['7973', -result, 0],
                ]
                  .filter(([, d, c]) => d || c)
                  .map(([acc, d, c]) => (
                    <tr key={String(acc)}>
                      <td className="is-text">{accLabel(String(acc))}</td>
                      <td className="is-amt">{d ? num(Number(d)) : ''}</td>
                      <td className="is-amt">{c ? num(Number(c)) : ''}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <p className="pa-recnote">{result > 0 ? `Vinst ${kr(result)}` : result < 0 ? `Förlust ${kr(-result)}` : 'Varken vinst eller förlust'} mot bokfört värde.</p>
          </DetailSection>
        </div>
      </div>
    </Page>
  )
}

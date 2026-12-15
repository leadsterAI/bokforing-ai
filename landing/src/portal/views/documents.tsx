// Dokument: Inkommande (what came in and needs a decision) and Arkiv (every document by folder).
// Ladda upp opens the real file dialog; the file is read by the agent, then proposed for booking.
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'wouter'
import { Icon } from '../icons'
import { type ArchiveDoc, type InboxDoc } from '../model'
import { invNo, lockRefusal, proposalDate, useStore, type Books, type Upload } from '../store'
import { UploadButton, UploadRows } from '../dialogs'
import { Badge, BulkBar, Btn, Dialog, Empty, Page, RowTick, Search, Seg, copyText, useBulkSelection, useQuery, useShell, useTick, useToast, useKeptHere } from '../ui'
import { cx, dateText, kr, MONTHS, num } from '../format'
import { BilloAction, BilloDialog, KIVRA_PENDING, KivraAction, WhatsAppMark } from './mailboxes'
import { GoogleMark } from './signup'

const shortV = (id?: string) => (id ? id.replace(/^V\d{4}-/, 'V') : '')
const INBOX_ADDRESS = 'kvitton.exempelbolaget@inkorg.bokföring.ai'
/** The company's own inbox address (Inkorgsadress): what is mailed there lands in Inkommande. */
export const inboxAddressOf = (b: Books) => (b.demo ? INBOX_ADDRESS : `kvitton.${b.name.toLowerCase().replace(/[^a-z0-9]+/g, '')}@inkorg.bokföring.ai`)

export function InkorgPage() {
  const { books: b, act } = useStore()
  const direct = b.settings['bk-direct'] !== false
  const toast = useToast()
  const shell = useShell()
  const [q, setQ] = useQuery()
  const [mail, setMail] = useState(false)
  const [billo, setBillo] = useState(false)
  const view = q.get('vy') === 'saknas' ? 'saknas' : 'behover'
  const docs = b.inbox
  // What can leave Inkommande, as the app's offersRemoval: not booked, not still being read, and not a
  // receipt the agent matched to its card purchase (Kopplad). Uploads first, as the list shows them.
  const shownUploads = b.uploads.filter((u) => u.state !== 'rejected')
  useTick(shownUploads.some((u) => u.readyAt > Date.now()))
  const canUpload = (u: Upload) => u.state === 'proposal' && !u.bank && u.readyAt <= Date.now()
  const canDoc = (d: InboxDoc) => {
    const st = d.prop ? b.ov.props[d.prop] : undefined
    const prop = b.proposals.find((p) => p.id === d.prop)
    return d.state !== 'booked' && st?.s !== 'ok' && !(prop && !st && 'bank' in prop.apply)
  }
  const removable = view === 'behover' ? [...shownUploads.filter(canUpload).map((u) => u.id), ...docs.filter(canDoc).map((d) => d.id)] : []
  const sel = useBulkSelection('inkorg', removable)
  const [askRemove, setAskRemove] = useState(false)
  const [removedOpen, setRemovedOpen] = useState(false)
  const n = sel.ids.size
  const back = (ids: string[]) => {
    act.restoreToInbox(ids)
    toast(ids.length === 1 ? 'Dokumentet ligger i Inkorgen igen' : `${ids.length} dokument ligger i Inkorgen igen`)
  }
  const remove = () => {
    const ids = [...sel.ids]
    act.removeFromInbox(ids)
    sel.clear()
    setAskRemove(false)
    toast(ids.length === 1 ? '1 dokument togs bort ur Inkorgen' : `${ids.length} dokument togs bort ur Inkorgen`, undefined, { label: 'Ångra', run: () => back(ids) })
  }
  const missing = b.bank.filter((r) => r.missing && !r.v && !r.ignored && !b.uploads.some((u) => u.bank === r.id && u.state !== 'rejected'))
  const needs = docs.filter((d) => d.prop && !b.ov.props[d.prop]).length + b.uploads.filter((u) => u.state === 'proposal').length
  const address = inboxAddressOf(b)
  return (
    <Page
      title="Inkommande"
      help={
        <>
          <p>Inkorgen samlar det som har kommit in och inte är hanterat. Behöver dig är det som väntar på ett beslut, och Brevlådor är vägarna in. Öppna en rad så tar du dem en i taget.</p>
          <p>Under Saknar underlag släpper du kvittot på köpet det hör till, eller öppnar köpet och väljer hur underlaget ska hämtas.</p>
          <p>Under Portaler står leverantörerna som har fakturorna bakom en inloggning. Välj en så ser du bara köpen hos den. Saknas en leverantör, öppna ett av dess köp och välj Fakturan finns i en portal.</p>
          <p>Det som brukar komma av sig självt ligger under På väg, och Väntas senare visar vad dina återkommande leverantörer brukar skicka de närmaste veckorna.</p>
        </>
      }
      actions={<UploadButton where="inkorg" />}
    >
      <div className="pa-toolbar">
        <Seg
          label="Visa"
          items={[
            { id: 'behover', label: 'Behöver dig', count: needs },
            { id: 'saknas', label: 'Saknar underlag', count: missing.length },
          ]}
          value={view}
          onChange={(v) => setQ('vy', v === 'behover' ? null : v)}
        />
        <span className="pa-spacer" />
        <Btn size="tb" icon="envelope" onClick={() => setMail(true)}>
          Lägg till brevlåda
        </Btn>
      </div>
      {view === 'behover' ? (
        <div className={cx('pa-stack-sm', n > 0 && 'is-picking')}>
          <p className="pa-muted">Kolla och godkänn. Allt annat sköts utan dig.</p>
          <UploadRows where="inkorg" select={{ sel, can: canUpload }} />
          {docs.length === 0 && b.uploads.length === 0 ? (
            <Empty icon="inbox" title="Inget väntar på dig" text="Det som kommer in hamnar här när det behöver ett beslut. Ladda upp ett kvitto eller skicka det till brevlådan.">
              <Btn kind="primary" icon="arrowUpTray" onClick={() => shell.pickFiles('inkorg')}>Ladda upp</Btn>
            </Empty>
          ) : (
            <div className="pa-list" style={b.uploads.some((u) => u.state !== 'rejected') ? { borderTop: 0 } : undefined}>
              {docs.map((d) => {
                const st = d.prop ? b.ov.props[d.prop] : undefined
                const prop = b.proposals.find((p) => p.id === d.prop)
                const state =
                  d.state === 'filed' ? (
                    <span className="pa-muted">Arkiverad i Avtal</span>
                  ) : st?.s === 'ok' ? (
                    <Badge tone="ok">Bokförd {st.v ? `· ${shortV(st.v)}` : ''}</Badge>
                  ) : st ? (
                    <Badge>Avvisad</Badge>
                  ) : (
                    <Badge tone="blue">Förslag från agenten</Badge>
                  )
                const ticked = sel.ids.has(d.id)
                return (
                  <div key={d.id} className={cx('pa-li', ticked && 'is-picked')}>
                    {canDoc(d) && (
                      <span className="pa-li-tick">
                        <RowTick on={ticked} label={`Välj ${d.party ?? 'Okänt dokument'}`} onToggle={(x) => sel.toggle(d.id, x)} />
                      </span>
                    )}
                    <span className="pa-li-icon">
                      <Icon name="document" />
                    </span>
                    <div className="pa-li-main">
                      <p className="pa-li-title">{d.party ?? 'Okänt dokument'}</p>
                      <p className="pa-li-sub">
                        {d.name} · {d.source} · {dateText(d.at.slice(0, 10), true)} {d.at.slice(11, 16)}
                      </p>
                    </div>
                    {/* On a phone the state sits with the buttons on the line under the name, so the name has room. */}
                    <span className="pa-xs pa-hide-phone" style={{ flex: 'none' }}>
                      {state}
                    </span>
                    <span className="pa-li-amt">{d.amount !== undefined ? num(d.amount) : ''}</span>
                    <span className="pa-li-acts">
                      <span className="pa-xs pa-only-phone">{state}</span>
                      {prop && !st && (
                        <>
                          <Btn href="/pending">Granska</Btn>
                          {direct && <Btn
                            kind="primary"
                            onClick={() => {
                              const day = proposalDate(b, prop)
                              const why = day ? lockRefusal(b, day) : null
                              if (why) return toast('Perioden är låst', why, { bad: true })
                              const v = act.approve(prop.id)
                              toast(v && v !== 'ok' ? `Bokfört som ${shortV(v)}` : 'Godkänt')
                            }}
                          >
                            Godkänn
                          </Btn>}
                        </>
                      )}
                      {d.state === 'filed' && <Btn href="/arkiv">Öppna</Btn>}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
          {/* The way back for what was taken out by mistake. */}
          <div style={{ marginTop: 16 }}>
            <button type="button" className="pa-qlink" onClick={() => setRemovedOpen(true)}>
              Senast borttagna
            </button>
          </div>
          <BulkBar sel={sel} label={(k) => (k === 1 ? 'vald' : 'valda')} selectAll={`Markera alla (${removable.length})`}>
            <Btn onClick={() => setAskRemove(true)}>Ta bort ur Inkorgen</Btn>
          </BulkBar>
        </div>
      ) : missing.length === 0 ? (
        <Empty title="Inget saknar underlag" text="Alla kortköp har sitt kvitto." />
      ) : (
        <div className="pa-stack-sm">
          <p className="pa-muted">De här kortköpen saknar kvitto. Ladda upp bilden eller PDF:en, så kopplar agenten den till rätt köp.</p>
          <div className="pa-list">
            {missing.map((r) => (
              <div key={r.id} className="pa-li">
                <span className="pa-li-icon">
                  <Icon name="creditCard" />
                </span>
                <div className="pa-li-main">
                  <p className="pa-li-title">{r.text}</p>
                  <p className="pa-li-sub">{r.date}</p>
                </div>
                <span className="pa-li-amt">{num(r.amount)}</span>
                <span className="pa-li-acts">
                  <Btn icon="arrowUpTray" onClick={() => shell.pickFiles('inkorg')}>Ladda upp kvitto</Btn>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      <Dialog open={mail} onClose={() => setMail(false)} title="Lägg till brevlåda" foot={<Btn kind="primary" onClick={() => setMail(false)}>Klar</Btn>}>
        <MailboxDoors onBillo={() => setBillo(true)} />
      </Dialog>
      <BilloDialog open={billo} onClose={() => setBillo(false)} />
      <Dialog
        open={askRemove}
        onClose={() => setAskRemove(false)}
        narrow
        title={`Ta bort ${n} dokument ur Inkorgen?`}
        foot={
          <>
            <Btn kind="ghost" onClick={() => setAskRemove(false)}>Avbryt</Btn>
            <Btn kind="danger" onClick={remove}>Ta bort</Btn>
          </>
        }
      >
        <p>
          {n === 1
            ? 'Dokumentet sparas i arkivet men försvinner ur Inkorgen. Du kan lägga tillbaka det från Senast borttagna.'
            : 'Dokumenten sparas i arkivet men försvinner ur Inkorgen. Du kan lägga tillbaka dem från Senast borttagna.'}
        </p>
      </Dialog>
      <RemovedDialog open={removedOpen} onClose={() => setRemovedOpen(false)} onBack={(id) => back([id])} />
    </Page>
  )
}

/** "15 december 2026", as the app's formatDateLong. */
const dateLong = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`

/**
 * Senast borttagna, as the app's RemovedItemsLink: what was taken out of Inkommande, newest first,
 * each with Lägg tillbaka, which brings it back as it was, with the agent's reading of it.
 */
function RemovedDialog({ open, onClose, onBack }: { open: boolean; onClose: () => void; onBack: (id: string) => void }) {
  const { books: b } = useStore()
  const list = Object.entries(b.ov.inboxGone)
    .map(([id, g]) => {
      const d = b.base.inbox.find((x) => x.id === id)
      const u = b.ov.uploads.find((x) => x.id === id)
      const vendor = d ? d.party : u && u.party && u.party !== 'Kvitto' ? u.party : undefined
      const file = d?.name ?? u?.name
      return { id, ...g, vendor, file, name: vendor ?? file ?? 'Dokument utan namn', amount: d ? d.amount : u?.gross }
    })
    .sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0))
  return (
    <Dialog open={open} onClose={onClose} title="Senast borttagna" foot={<Btn kind="primary" onClick={onClose}>Klart</Btn>}>
      <p className="pa-muted" style={{ marginTop: -4, marginBottom: 12 }}>
        Det som senast togs bort ur Inkorgen. Ett dokument du lägger tillbaka kommer tillbaka som det var, med sin tolkning.
      </p>
      {list.length === 0 ? (
        <p className="pa-muted" style={{ fontSize: 13 }}>Inget att lägga tillbaka.</p>
      ) : (
        <ul className="pa-removed">
          {list.map((x) => (
            <li key={x.id}>
              <div className="pa-removed-main">
                <div className="pa-removed-top">
                  <span className="pa-removed-name">{x.name}</span>
                  {x.amount !== undefined && <span className="pa-num">{kr(x.amount)}</span>}
                </div>
                <p className="pa-removed-sub">{[x.vendor ? x.file : null, `Borttagen ${dateLong(x.at)} av ${x.by}`].filter(Boolean).join(' · ')}</p>
              </div>
              <Btn onClick={() => onBack(x.id)} aria-label={`Lägg tillbaka ${x.name}`}>
                Lägg tillbaka
              </Btn>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}

/**
 * Lägg till brevlåda as the app's (inkorg/AddMailboxDialog.tsx): every way a document can come in, in
 * the app's order, each with its state and how to connect it. Inkorgsadress copies the company's
 * address; WhatsApp, Peppol and Gmail lead to their pages under Kopplingar; Kivra and Billo connect in
 * the row, the same state as on that page.
 */
function MailboxDoors({ onBillo }: { onBillo: () => void }) {
  const { books: b } = useStore()
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle')
  const address = inboxAddressOf(b)
  const s = b.settings
  const kivra = s['conn-kivra']
  const door = (mark: ReactNode, name: string, detail: ReactNode, action: ReactNode, tone?: 'attn') => (
    <li className="pa-mbx">
      <span className="pa-conn-tile">{mark}</span>
      <div>
        <p className="pa-mbx-name">{name}</p>
        <div className={`pa-mbx-detail${tone === 'attn' ? ' is-attn' : ''}`}>{detail}</div>
      </div>
      <div className="pa-mbx-act">{action}</div>
    </li>
  )
  return (
    <div className="pa-stack-sm">
      <p className="pa-muted">Varje brevlåda är en väg in. Allt som kommer in hamnar i Inkorgen.</p>
      <ul className="pa-mbxs">
        {door(
          <Icon name="envelope" />,
          'Inkorgsadress',
          <>
            <code className="pa-mbx-address">{address}</code>
            {copied === 'failed' && <span className="pa-mbx-detail is-attn">Markera adressen och kopiera den.</span>}
          </>,
          <Btn
            icon={copied === 'copied' ? 'check' : 'clipboardDocument'}
            onClick={async () => setCopied((await copyText(address)) ? 'copied' : 'failed')}
          >
            {copied === 'copied' ? 'Kopierad' : 'Kopiera'}
          </Btn>,
        )}
        {door(
          <WhatsAppMark />,
          'WhatsApp',
          s['conn-wa'] === true ? 'Kopplad till ditt nummer.' : 'Skicka foton och PDF:er i chatten.',
          <Btn kind={s['conn-wa'] === true ? 'outline' : 'primary'} href="/settings/whatsapp">{s['conn-wa'] === true ? 'Öppna' : 'Koppla'}</Btn>,
        )}
        {door(<span className="pa-conn-letter">P</span>, 'Peppol', 'E-fakturor till företagets Peppol-ID.', <Btn href="/settings/peppol">Öppna</Btn>)}
        {door(
          <GoogleMark bare />,
          'Gmail',
          s['conn-mail'] === true ? 'En brevlåda kopplad.' : 'Kvitton och fakturor i mejlen hittas när ett köp saknar underlag.',
          <Btn kind={s['conn-mail'] === true ? 'outline' : 'primary'} href="/settings/mail">{s['conn-mail'] === true ? 'Öppna' : 'Koppla'}</Btn>,
        )}
        {door(<Icon name="inbox" />, 'Billo', s['conn-billo'] === true ? 'Ansluten.' : 'Fakturor och brev till Billos brevlåda för företag.', <BilloAction onCreate={onBillo} />)}
        {door(
          <Icon name="inbox" />,
          'Kivra',
          kivra === true ? 'Ansluten.' : kivra === 'pending' ? KIVRA_PENDING : 'Fakturor som företaget får i Kivra.',
          <KivraAction />,
          kivra === 'pending' ? 'attn' : undefined,
        )}
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------- Arkiv

const FOLDERS = ['Avtal', 'Myndigheter', 'Bolagshandlingar', 'Kvitton', 'Leverantörsfakturor', 'Kundfakturor', 'Lön']
const FOLDER_ICON: Record<string, 'documentText' | 'buildingLibrary' | 'buildingOffice' | 'receiptRefund' | 'wallet' | 'document' | 'banknotes'> = {
  Avtal: 'documentText',
  Myndigheter: 'buildingLibrary',
  Bolagshandlingar: 'buildingOffice',
  Kvitton: 'receiptRefund',
  Leverantörsfakturor: 'wallet',
  Kundfakturor: 'document',
  Lön: 'banknotes',
}

export function ArkivPage() {
  const { books: b } = useStore()
  const [search, setSearch] = useKeptHere('sök', '')
  const [toggled, setToggled] = useKeptHere<Record<string, boolean>>('mappar', {})
  const docs = useMemo(() => {
    const out: ArchiveDoc[] = [...b.archive]
    for (const i of b.invoices.filter((x) => x.no && x.v).slice(-10).reverse())
      out.push({ id: `ai-${i.id}`, folder: 'Kundfakturor', date: i.date, title: `Faktura ${invNo(i)}, ${b.custName(i.cust)}`, file: `faktura-${i.no}.pdf`, party: b.custName(i.cust), amount: i.total, v: i.v })
    for (const r of b.runs.filter((x) => x.state === 'paid').slice(-6).reverse())
      out.push({ id: `al-${r.id}`, folder: 'Lön', date: r.payday, title: `Lönebesked ${r.month}`, file: `lonebesked-${r.id.slice(4)}.pdf`, amount: r.rows.reduce((s, x) => s + x.net, 0), v: r.v })
    for (const u of b.uploads.filter((x) => x.state === 'booked'))
      out.push({ id: `au-${u.id}`, folder: 'Kvitton', date: u.at.slice(0, 10), title: u.party === 'Kvitto' ? u.name.replace(/\.[a-z0-9]+$/i, '') : `Kvitto ${u.party}`, file: u.name, party: u.party, amount: u.gross, v: u.v })
    return out
  }, [b])
  const shown = docs.filter((d) => !search || `${d.title} ${d.file} ${d.party ?? ''}`.toLowerCase().includes(search.toLowerCase()))
  const reading = b.uploads.filter((u) => u.where === 'arkiv' && u.state === 'proposal')
  return (
    <Page
      title="Arkiv"
      help={
        <>
          <p>Allt som kommit in om bolaget: uppladdat, mejlat eller skickat via WhatsApp, sparat oförändrat i sju år och läst så att texten går att söka i. Klicka på en rad för att se dokumentet.</p>
          <p>
            Hellre fråga?{' '}
            <Link href="/settings/api" className="pa-link">
              Koppla din assistent
            </Link>
            , så läser den arkivet och svarar där du redan arbetar.
          </p>
        </>
      }
      actions={<UploadButton where="arkiv" />}
    >
      <div className="pa-toolbar">
        <Search value={search} onChange={setSearch} placeholder="Sök i text och fakta" />
        <span className="pa-xs pa-muted">{shown.length} dokument</span>
      </div>
      {reading.length > 0 && (
        <section style={{ marginBottom: 20 }}>
          <h3 className="pa-grouphead" style={{ margin: 0, padding: '4px 0 6px' }}>Uppladdat nu</h3>
          <UploadRows where="arkiv" />
        </section>
      )}
      {shown.length === 0 ? (
        <Empty icon="archiveBox" title={docs.length === 0 ? 'Inga dokument ännu' : 'Inget dokument matchar'} text={docs.length === 0 ? 'Ladda upp ett dokument så hamnar det här samma sekund.' : undefined} />
      ) : (
        FOLDERS.filter((f) => shown.some((d) => d.folder === f)).map((f) => {
          const list = shown.filter((d) => d.folder === f)
          const isOpen = search ? true : (toggled[f] ?? list.length <= 12)
          return (
            <section key={f} style={{ marginBottom: 6 }}>
              <button
                type="button"
                className="pa-li is-link"
                style={{ width: 'calc(100% + 16px)', margin: '0 -8px', textAlign: 'left' }}
                aria-expanded={isOpen}
                onClick={() => setToggled((t) => ({ ...t, [f]: !isOpen }))}
              >
                <span className="pa-li-icon">
                  <Icon name={FOLDER_ICON[f]} />
                </span>
                <span className="pa-li-main pa-li-title">{f}</span>
                <span className="pa-xs pa-muted pa-num">{list.length}</span>
                <Icon name={isOpen ? 'chevronDown' : 'chevronRight'} className="pa-chev" />
              </button>
              {isOpen && (
                <ul className="pa-list" style={{ borderTop: 0, marginLeft: 0 }}>
                  {list.map((d) => {
                    const v = b.voucher(d.v)
                    return (
                      <li key={d.id} className="pa-li" style={{ paddingLeft: 34 }}>
                        {/* On a phone the date moves into the line under the title, so the title has room. */}
                        <span className="pa-xs pa-num pa-muted pa-hide-phone" style={{ width: 80, flex: 'none' }}>{d.date}</span>
                        <div className="pa-li-main">
                          <p className="pa-li-title">{d.title}</p>
                          <p className="pa-li-sub"><span className="pa-only-phone pa-num">{d.date} · </span>{d.file}{d.party ? ` · ${d.party}` : ''}</p>
                        </div>
                        <span className="pa-li-amt">{d.amount !== undefined ? num(d.amount) : ''}</span>
                        <span className="pa-xs" style={{ width: 92, flex: 'none', textAlign: 'right' }}>
                          {v ? <Link href={`/bookkeeping/${v.id}`} className="pa-link">Verifikat V{v.no}</Link> : <span className="pa-muted">Arkiverad</span>}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )
        })
      )}
    </Page>
  )
}

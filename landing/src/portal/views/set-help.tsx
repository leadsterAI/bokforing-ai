// Hjälp och ordlista, as the app's /help page: the glossary (the app's own 22 terms) with a category
// filter and a search, the two templates the law asks for (the app's own files), outside guides and a
// line to support.
import { Icon } from '../icons'
import { Help, useKeptHere } from '../ui'
import { cx } from '../format'
import GLOSSARY from './glossary.json'
import { SupportLink } from './set-company'

type Term = [term: string, simple: string, definition: string, category: string, url: string, related: string[]]
const TERMS = GLOSSARY as unknown as Term[]
const CATEGORIES: [string, string][] = [
  ['all', 'Alla'],
  ['skatt', 'Skatt'],
  ['moms', 'Moms'],
  ['faktura', 'Faktura'],
  ['bokföring', 'Bokföring'],
  ['bank', 'Bank'],
  ['företag', 'Företag'],
]
const file = (name: string) => `${import.meta.env.BASE_URL}mallar/${name}`

export function HelpSection() {
  const [category, setCategory] = useKeptHere('kategori', 'all')
  const [q, setQ] = useKeptHere('sök', '')
  const [open, setOpen] = useKeptHere<string[]>('öppna', [])
  const needle = q.trim().toLowerCase()
  const terms = TERMS.filter(([term, simple, def, cat]) => (category === 'all' || cat === category) && (!needle || `${term} ${simple} ${def}`.toLowerCase().includes(needle)))
  return (
    <div className="pa-helppage">
      <div className="pa-toolbar">
        <div className="pa-seg" role="group" aria-label="Filtrera på kategori">
          {CATEGORIES.map(([v, label]) => (
            <button key={v} type="button" aria-pressed={category === v} onClick={() => setCategory(v)}>
              {label}
            </button>
          ))}
        </div>
        <div className="pa-search pa-toolbar-end">
          <Icon name="magnifyingGlass" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sök efter term..." aria-label="Sök efter term..." />
        </div>
      </div>
      <div>
        {terms.length === 0 ? (
          <p className="pa-helpnone">
            <span>Inga termer hittades för "{q}"</span>
            {q && (
              <button type="button" className="pa-textlink" onClick={() => setQ('')}>
                Rensa sökningen
              </button>
            )}
          </p>
        ) : (
          terms.map(([term, simple, def, , url, related]) => {
            const isOpen = open.includes(term)
            return (
              <div key={term} className="pa-term">
                <button type="button" className="pa-term-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? open.filter((x) => x !== term) : [...open, term])}>
                  <span className="pa-term-name">
                    <span>{term}</span>
                    {simple && <span className="pa-term-simple">{simple}</span>}
                  </span>
                  <Icon name="chevronDown" className={cx('pa-i', isOpen && 'is-open')} />
                </button>
                {isOpen && (
                  <div className="pa-term-body">
                    <p>{def}</p>
                    {related.length > 0 && <p className="pa-xs">Relaterat: {related.join(', ')}</p>}
                    {url && (
                      <a className="pa-term-link" href={url} target="_blank" rel="noreferrer">
                        Läs mer på Skatteverket
                        <Icon name="arrowTopRightOnSquare" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
      <section>
        <h2 className="pa-helph">
          Dokument &amp; Mallar
          <Help>Lagstadgade mallar för din bokföring: ladda ner, fyll i och spara</Help>
        </h2>
        <a className="pa-linkrow" href={file('arkivplan-mall.md')} download>
          <Icon name="arrowDownTray" />
          <span className="pa-linkrow-title">Arkivplan</span>
          <span className="pa-linkrow-text">Mall enligt BFNAR 2013:2: beskriver var räkenskapsinformation förvaras</span>
        </a>
        <a className="pa-linkrow" href={file('systemdokumentation-mall.md')} download>
          <Icon name="arrowDownTray" />
          <span className="pa-linkrow-title">Systemdokumentation</span>
          <span className="pa-linkrow-text">Mall enligt BFL 5 kap. 11 §: beskriver bokföringssystemets uppbyggnad</span>
        </a>
      </section>
      <section>
        <h2 className="pa-helph">Externa resurser</h2>
        <a className="pa-linkrow" href="https://www.skatteverket.se/foretag/foretagarguiden.4.361dc8c15312eff6fd1f87f.html" target="_blank" rel="noreferrer">
          <Icon name="arrowTopRightOnSquare" />
          <span className="pa-linkrow-title">Skatteverkets företagarguide</span>
          <span className="pa-linkrow-text">Omfattande guide för nya företagare</span>
        </a>
        <a className="pa-linkrow" href="https://www.verksamt.se/" target="_blank" rel="noreferrer">
          <Icon name="arrowTopRightOnSquare" />
          <span className="pa-linkrow-title">Verksamt.se</span>
          <span className="pa-linkrow-text">Starta och driva företag i Sverige</span>
        </a>
      </section>
      <p className="pa-helpfoot">
        <span className="pa-muted">Hittar du inte svaret? Kontakta oss så hjälper vi dig.</span>
        <SupportLink subject="Fråga från hjälpsidan">Kontakta support</SupportLink>
      </p>
    </div>
  )
}

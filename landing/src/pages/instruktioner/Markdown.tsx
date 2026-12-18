import { Fragment, type ReactNode } from 'react'
import { Link } from '../../ui'

// Renders the Markdown of a knowledge skill (the app's SKILL.md files) and of a registry entry:
// headings, paragraphs, lists, tables, quotes, code and a rule, with **bold**, *italic*, `code` and
// [links](/path) inside a line. It is only the subset those files use; anything else shows as plain text.

/** A heading's id: lower case, å/ä/ö as a/a/o, anything else between words a dash. */
export const headingId = (t: string) =>
  t
    .toLowerCase()
    .replace(/[åä]/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export function inline(text: string, key = 0): ReactNode[] {
  const out: ReactNode[] = []
  const re = /`([^`]+)`|\*\*([^*]+)\*\*|(?<![\w*])\*([^*\s][^*]*?)\*(?![\w*])|\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<Fragment key={`${key}-${last}`}>{text.slice(last, m.index)}</Fragment>)
    const k = `${key}-${m.index}`
    if (m[1] !== undefined) out.push(<code key={k}>{m[1]}</code>)
    else if (m[2] !== undefined) out.push(<strong key={k}>{inline(m[2], m.index)}</strong>)
    else if (m[3] !== undefined) out.push(<em key={k}>{inline(m[3], m.index)}</em>)
    else if (/^https?:/.test(m[5]))
      out.push(
        <a key={k} href={m[5]} target="_blank" rel="noopener noreferrer">
          {inline(m[4], m.index)}
        </a>,
      )
    else
      out.push(
        <Link key={k} href={m[5]}>
          {inline(m[4], m.index)}
        </Link>,
      )
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(<Fragment key={`${key}-${last}`}>{text.slice(last)}</Fragment>)
  return out
}

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'))

/** anchors: each ## heading gets an id and links to itself, as an article's do. */
export function Markdown({ source, anchors = false }: { source: string; anchors?: boolean }) {
  const lines = source.split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  const is = {
    blank: (l: string) => !l.trim(),
    heading: (l: string) => /^#{1,6} /.test(l),
    fence: (l: string) => /^```/.test(l),
    ul: (l: string) => /^\s*[-*] /.test(l),
    ol: (l: string) => /^\s*\d+\. /.test(l),
    table: (l: string) => /^\s*\|/.test(l),
    quote: (l: string) => /^>/.test(l),
    hr: (l: string) => /^(-{3,}|\*{3,})\s*$/.test(l),
  }
  const special = (l: string) => is.blank(l) || is.heading(l) || is.fence(l) || is.ul(l) || is.ol(l) || is.table(l) || is.quote(l) || is.hr(l)
  while (i < lines.length) {
    const l = lines[i]
    const k = blocks.length
    if (is.blank(l)) {
      i++
    } else if (is.heading(l)) {
      const level = l.match(/^#+/)![0].length
      const Tag = (['h2', 'h2', 'h3', 'h4', 'h4', 'h4'] as const)[level - 1]
      const text = l.replace(/^#+\s*/, '')
      const id = anchors && Tag === 'h2' ? headingId(text.replace(/[`*]/g, '')) : undefined
      blocks.push(
        <Tag key={k} id={id} data-level={level}>
          {id ? <a href={`#${id}`} className="tap">{inline(text)}</a> : inline(text)}
        </Tag>,
      )
      i++
    } else if (is.fence(l)) {
      const code: string[] = []
      i++
      while (i < lines.length && !is.fence(lines[i])) code.push(lines[i++])
      i++
      blocks.push(
        <pre key={k} tabIndex={0}>
          <code>{code.join('\n')}</code>
        </pre>,
      )
    } else if (is.hr(l)) {
      blocks.push(<hr key={k} />)
      i++
    } else if (is.table(l)) {
      const rows: string[] = []
      while (i < lines.length && is.table(lines[i])) rows.push(lines[i++])
      const [head, , ...body] = rows
      const hasRule = rows[1] && /^\s*\|?\s*:?-{2,}/.test(rows[1])
      const bodyRows = hasRule ? body : rows.slice(1)
      blocks.push(
        <div key={k} className="md-table">
          <table>
            <thead>
              <tr>{cells(head).map((c, j) => <th key={j}>{inline(c)}</th>)}</tr>
            </thead>
            <tbody>
              {bodyRows.map((r, j) => (
                <tr key={j}>{cells(r).map((c, n) => <td key={n}>{inline(c)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
    } else if (is.ul(l) || is.ol(l)) {
      const ordered = is.ol(l)
      const items: string[] = []
      while (i < lines.length && (ordered ? is.ol(lines[i]) : is.ul(lines[i]))) {
        let item = lines[i++].replace(ordered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/, '')
        // A wrapped line belongs to the item above it.
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !is.ul(lines[i]) && !is.ol(lines[i])) item += ' ' + lines[i++].trim()
        items.push(item)
      }
      const List = ordered ? 'ol' : 'ul'
      blocks.push(
        <List key={k}>
          {items.map((t, j) => (
            <li key={j}>{inline(t)}</li>
          ))}
        </List>,
      )
    } else if (is.quote(l)) {
      const text: string[] = []
      while (i < lines.length && is.quote(lines[i])) text.push(lines[i++].replace(/^>\s?/, ''))
      blocks.push(
        <blockquote key={k}>
          <p>{inline(text.join(' '))}</p>
        </blockquote>,
      )
    } else {
      const text: string[] = [l]
      i++
      while (i < lines.length && !special(lines[i])) text.push(lines[i++])
      blocks.push(<p key={k}>{inline(text.join(' '))}</p>)
    }
  }
  return <div className="md">{blocks}</div>
}

// Replace the upstream product name with ours in user-visible text of the app.
//
// Only string literals, template text and JSX text are touched; comments,
// identifiers and protocol names stay as they are. Run again after pulling
// upstream changes. Usage:
//   node scripts/rebrand/rebrand.mjs            (dry run: the total)
//   node scripts/rebrand/rebrand.mjs --list     (dry run: the count for each file)
//   node scripts/rebrand/rebrand.mjs --write    (rewrite the files)
//
// Also rewritten: the description and longDescription of each extension's
// manifest.json (npm run setup:extensions copies them into
// src/lib/extensions/_generated), and skills/*/SKILL.md.
//
// Kept on purpose (identifiers, not text a person reads):
//   'Accounted:<key>'      localStorage keys and DOM event names
//   Accounted://...        the MCP resource URI scheme
//   X-Accounted-*, Accounted-Signature, Accounted-Webhook-Key, Accounted-Client
//                          HTTP header names (part of the API contract)
//   accounted_*, accounted-mcp, accounted-cli, gnubok_*   tool and package names
//   KEEP below             values an outside party or the database checks
//
// Not rewritten here: skills/accounted-api is generated from the API registry
// and scripts/api-skill/overlays (npm run apiskill:generate), and .snap files
// are updated by their tests (vitest -u). Regexes in tests are only listed.
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const NAME = 'Bokföring.ai'
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const write = process.argv.includes('--write')

// Literals that keep the upstream name wherever they appear.
const KEEP = [
  // The User-Agent sent to Nominatim and OSRM: a header value is ASCII.
  'Accounted korjournal (https://accounted.se)',
  // OAuth error_description: RFC 6749 5.2 allows printable ASCII only.
  'AGENT_PAUSED: this agent is paused in Accounted.',
  // iXBRL programvara: the product as registered with Bolagsverket (TA 4.3.4).
  'Arcim Technology AB - Accounted',
]
// Literals that keep the upstream name in one file only.
const KEEP_IN_FILE = {
  // #PROGRAM of the SIE file built from WINT: stored as the import's source
  // system, which a later top-up of the same books is matched on.
  'src/lib/providers/wint/sie-builder.ts': ["'Accounted'"],
  // A one-word company name whose initials the test expects to be AC.
  'src/components/dashboard/__tests__/shell-parts.test.ts': ["'Accounted'"],
  // The earlier resource scheme (Accounted://), which must still read the same resource.
  'src/extensions/general/mcp-server/__tests__/resources.test.ts': ["'Accounted'"],
}
// Properties whose value mirrors what the database writes: the SQL functions
// that stage suggestions write actor_label 'Accounted'.
const KEEP_PROPS = new Set(['actor_label'])

function rewrite(text) {
  return text
    // The headers and User-Agent our webhook deliveries are sent with (f86076ce): the
    // original's docs and tests name them X-Gnubok-*. X-Gnubok-Client is a header the MCP
    // server still reads from older bridges, so it is left as it is.
    .replace(/\bX-Gnubok-(Signature|Event|Delivery|Api-Version)\b/g, 'X-Bokforing-$1')
    .replace(/\bgnubok-webhook\//g, 'bokforing-webhook/')
    // A software ID sent in a header ("Accounted/<release>" as Skatteverket's
    // external_client_software): a header value is ASCII, so no ö.
    .replace(/(^|['"`])Accounted\/(?=\$\{|\w)/g, '$1Bokforing.ai/')
    .replace(/Accounted Connect/g, `${NAME} Connect`)
    .replace(/Accounted['’]s\b/g, `${NAME}'s`)
    .replace(/\bAccounteds\b/g, `${NAME}:s`)
    .replace(/\bAccounted(?!:[A-Za-z]|:\/\/|-Signature|-Webhook|-Client|-WooCommerce|LogoFetcher)\b/g, NAME)
    // "an Accounted account" reads "a Bokföring.ai account".
    .replace(/\b(a|A)n Bokföring\.ai/g, `$1 ${NAME}`)
}

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (/\.(ts|tsx)$/.test(e.name) && !e.name.endsWith('.d.ts')) out.push(p)
  }
  return out
}

const isTest = (rel) => /__tests__|\.test\.tsx?$/.test(rel)

let files = 0, hits = 0
const testRegexes = []
for (const file of walk(path.join(ROOT, 'src'), [])) {
  const src = fs.readFileSync(file, 'utf8')
  if (!src.includes('Accounted') && !/X-Gnubok-(Signature|Event|Delivery|Api-Version)|gnubok-webhook\//.test(src)) continue
  const rel = path.relative(ROOT, file)
  const keepHere = KEEP_IN_FILE[rel] ?? []
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const edits = []
  const visit = (node) => {
    const k = node.kind
    if (k === ts.SyntaxKind.RegularExpressionLiteral && isTest(rel)) {
      const text = node.getText(sf)
      if (/\bAccounted\b(?!:\\\/)/.test(text)) {
        testRegexes.push(`${rel}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1} ${text.slice(0, 100)}`)
      }
    }
    if (k === ts.SyntaxKind.StringLiteral || k === ts.SyntaxKind.NoSubstitutionTemplateLiteral || k === ts.SyntaxKind.JsxText ||
        k === ts.SyntaxKind.TemplateHead || k === ts.SyntaxKind.TemplateMiddle || k === ts.SyntaxKind.TemplateTail) {
      const start = node.getStart(sf), end = node.getEnd()
      const raw = src.slice(start, end)
      // Skip import paths and header-name literals.
      if (k === ts.SyntaxKind.StringLiteral && ts.isImportDeclaration(node.parent)) return
      if (KEEP.some((kept) => raw.includes(kept)) || keepHere.includes(raw)) return
      const parent = node.parent
      if (ts.isPropertyAssignment(parent) && parent.initializer === node && KEEP_PROPS.has(parent.name.getText(sf))) return
      const next = rewrite(raw)
      if (next !== raw) edits.push([start, end, next])
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  if (!edits.length) continue
  files++; hits += edits.length
  if (write) {
    let out = src
    for (const [s, e, t] of edits.sort((a, b) => b[0] - a[0])) out = out.slice(0, s) + t + out.slice(e)
    fs.writeFileSync(file, out)
  } else if (process.argv.includes('--list')) {
    console.log(rel, edits.length)
  }
}

// Extension manifests: only the two texts a person reads.
const extensionsDir = path.join(ROOT, 'src', 'extensions')
for (const sector of fs.readdirSync(extensionsDir, { withFileTypes: true })) {
  if (!sector.isDirectory()) continue
  for (const ext of fs.readdirSync(path.join(extensionsDir, sector.name), { withFileTypes: true })) {
    const manifest = path.join(extensionsDir, sector.name, ext.name, 'manifest.json')
    if (!ext.isDirectory() || !fs.existsSync(manifest)) continue
    const src = fs.readFileSync(manifest, 'utf8')
    let count = 0
    const next = src.replace(/("(?:description|longDescription)":\s*")((?:[^"\\]|\\.)*)(")/g, (whole, open, text, close) => {
      const out = rewrite(text)
      if (out !== text) count++
      return open + out + close
    })
    if (!count) continue
    files++; hits += count
    if (write) fs.writeFileSync(manifest, next)
    else if (process.argv.includes('--list')) console.log(path.relative(ROOT, manifest), count)
  }
}

// The app's UI texts (src/messages/sv.json and en.json): every string value a person reads. Keys stay
// as they are. Rewritten as text, since a JSON round trip would reformat the whole file.
for (const lang of ['sv', 'en']) {
  const file = path.join(ROOT, 'src', 'messages', `${lang}.json`)
  if (!fs.existsSync(file)) continue
  const src = fs.readFileSync(file, 'utf8')
  let count = 0
  const next = src.replace(/"((?:[^"\\]|\\.)*)"(\s*:)?/g, (whole, text, colon) => {
    if (colon) return whole
    const out = rewrite(text)
    if (out !== text) count++
    return `"${out}"`
  })
  if (!count) continue
  files++; hits += count
  if (write) fs.writeFileSync(file, next)
  else if (process.argv.includes('--list')) console.log(path.relative(ROOT, file), count)
}

for (const dir of fs.readdirSync(path.join(ROOT, 'skills'))) {
  const md = path.join(ROOT, 'skills', dir, 'SKILL.md')
  if (!fs.existsSync(md)) continue
  const src = fs.readFileSync(md, 'utf8')
  // A generated skill follows its generator; rewriting it here makes it stale.
  if (src.includes('GENERATED FILE')) continue
  const next = rewrite(src)
  if (next === src) continue
  files++; hits++
  if (write) fs.writeFileSync(md, next)
  else if (process.argv.includes('--list')) console.log(path.relative(ROOT, md), 1)
}
console.log(`${write ? 'rewrote' : 'would rewrite'} ${hits} strings in ${files} files`)
if (testRegexes.length) {
  console.log(`\n${testRegexes.length} regexes in tests still name Accounted; update those whose text was rewritten:`)
  for (const line of testRegexes) console.log(`  ${line}`)
}

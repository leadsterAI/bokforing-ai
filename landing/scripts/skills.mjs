// Copies the app's knowledge skills (.claude/skills/<slug>/SKILL.md, the same files the app's agent
// reads) into src/pages/instruktioner/bodies/<slug>.ts, one small file per skill so each page loads
// only its own. Run it again when a skill changes: node scripts/skills.mjs
//
// The front matter is dropped (the page shows its own title and line), and the old product's tool
// names become the ones a connected AI sees here (bokforing_*).
import fs from 'node:fs'
import path from 'node:path'

const here = path.dirname(new URL(import.meta.url).pathname)
const SKILLS = path.resolve(here, '../../.claude/skills')
const OUT = path.resolve(here, '../src/pages/instruktioner/bodies')
const { KNOWLEDGE } = await import('../src/pages/instruktioner/slugs.mjs')

fs.mkdirSync(OUT, { recursive: true })
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.ts')) fs.unlinkSync(path.join(OUT, f))
let total = 0
for (const slug of KNOWLEDGE) {
  const file = path.join(SKILLS, slug, 'SKILL.md')
  let md = fs.readFileSync(file, 'utf8')
  md = md.replace(/^---\n[\s\S]*?\n---\n/, '')
  md = md.replace(/<!--[\s\S]*?-->\n?/g, '')
  // Where the file was imported from is a note for the app's maintainers, not for a reader here.
  md = md.replace(/^> Provenance:.*\n?/gm, '')
  md = md
    .replace(/\b(?:gnubok|accounted)_([a-z0-9_]+)\b/g, 'bokforing_$1')
    .replace(/\bAccounted\b/g, 'bokföring.ai')
    .trim()
  if (/gnubok|accounted|arcim|erp-mafia/i.test(md)) throw new Error(`${slug}: an old name is left in the text`)
  fs.writeFileSync(path.join(OUT, `${slug}.ts`), `// Made by scripts/skills.mjs from .claude/skills/${slug}/SKILL.md. Do not edit by hand.\nexport default ${JSON.stringify(md)}\n`)
  total += md.length
}
console.log(`wrote ${KNOWLEDGE.length} skills, ${Math.round(total / 1024)} KB`)

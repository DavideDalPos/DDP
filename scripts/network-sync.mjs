// Part of `npm run cv`: keeps the Network map in step with the Publications page.
//
// Collects every co-author of the papers in content/publications/ into
// components/Network/Collaborators/coauthors.json, with the institution from the
// most recent paper. Co-authors who are not in people.js are placed on the map
// by looking up their institution on OpenStreetMap (Nominatim); the position is
// kept, so each person is looked up only once. To correct a position, add the
// person to people.js.
//
//   node scripts/network-sync.mjs            update
//   node scripts/network-sync.mjs --dry-run  only report

import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { ROOT, frontMatter, getJson } from './cv-lib.mjs'

const DIR = path.join(ROOT, 'components', 'Network', 'Collaborators')
const OUT = path.join(DIR, 'coauthors.json')
const PUBS = path.join(ROOT, 'content', 'publications')
const dryRun = process.argv.includes('--dry-run')
const ME = /^dal pos$/i

const { people } = await import(pathToFileURL(path.join(DIR, 'people.js')).href)
const { authorKey, nameKeys, shortInstitution, normalizeCountry } = await import(pathToFileURL(path.join(DIR, 'match.js')).href)

// Co-authors from the papers, newest paper first
const papers = []
for (const y of fs.readdirSync(PUBS)) {
  const d = path.join(PUBS, y)
  if (!fs.statSync(d).isDirectory()) continue
  for (const f of fs.readdirSync(d).filter((f) => f.endsWith('.md'))) papers.push(frontMatter(fs.readFileSync(path.join(d, f), 'utf8')))
}
papers.sort((a, b) => String(b.date).localeCompare(String(a.date)))

const found = new Map()
for (const p of papers) {
  for (const a of p.authors) {
    if (ME.test(a.last_name.trim()) || !a.last_name) continue
    const key = authorKey(a.first_name, a.last_name)
    const c = found.get(key) || { key, name: `${a.first_name} ${a.last_name}`.trim(), affiliation: '', papers: 0 }
    c.papers++
    if (!c.affiliation && a.affiliation) c.affiliation = a.affiliation
    found.set(key, c)
  }
}

const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : []
const oldBy = new Map(old.map((c) => [c.key, c]))
const inPeople = new Set(people.flatMap((p) => nameKeys(p.name)))

// Nominatim: institution + country, then the last two parts of the address
async function locate(affiliation) {
  const parts = affiliation.split(/\s*;\s*/)[0].split(/\s*,\s*/).filter(Boolean)
  const inst = shortInstitution(affiliation)
  const country = parts.at(-1) || ''
  const tries = [[inst, country].filter(Boolean).join(', '), parts.slice(-2).join(', '), country].filter(Boolean)
  for (const t of [...new Set(tries)]) {
    await new Promise((r) => setTimeout(r, 1100)) // Nominatim asks for 1 request per second
    try {
      const hit = (await getJson(`https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&accept-language=en&q=${encodeURIComponent(t)}`))[0]
      if (hit) return { lat: +Number(hit.lat).toFixed(4), lng: +Number(hit.lon).toFixed(4), country: normalizeCountry(hit.address?.country), locatedBy: t }
    } catch {
      /* try the next */
    }
  }
  return null
}

const out = []
const added = []
const missing = []
for (const c of found.values()) {
  const prev = oldBy.get(c.key)
  const entry = {
    key: c.key,
    name: prev?.name || c.name,
    institution: shortInstitution(c.affiliation) || prev?.institution || '',
    affiliation: c.affiliation,
    country: prev?.country || '', // from OpenStreetMap when the person is placed on the map
    papers: c.papers,
    lat: prev?.lat ?? null,
    lng: prev?.lng ?? null,
    ...(prev?.locatedBy ? { locatedBy: prev.locatedBy } : {})
  }
  const listed = inPeople.has(c.key)
  if (!listed && (entry.lat === null || entry.lng === null)) {
    if (!c.affiliation) missing.push(entry.name)
    else if (!dryRun) {
      const hit = await locate(c.affiliation)
      if (hit) {
        Object.assign(entry, hit, { country: hit.country || entry.country })
        added.push(`${entry.name} — ${entry.institution} (${hit.locatedBy})`)
      } else missing.push(`${entry.name} (${entry.institution})`)
    } else added.push(`${entry.name} — ${entry.institution} (would look up)`)
  }
  out.push(entry)
}
out.sort((a, b) => a.key.localeCompare(b.key))

console.log(`Network: ${out.length} co-authors in ${papers.length} papers; ${out.filter((c) => inPeople.has(c.key)).length} also in people.js.`)
for (const a of added) console.log(`  + on the map: ${a}`)
for (const m of missing) console.log(`  ! not on the map yet: ${m} — will be retried next time (no internet, or institution not found); or add them to people.js`)
if (!dryRun) fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n')

// Part of `npm run cv`: adds new papers from the CV to the Publications page.
//
// Reads papers.bib (peer-reviewed papers) from the newest Overleaf zip in cv-source/.
// Every paper that is not on the site yet (matched by DOI, or by title) gets a file in
// content/publications/<year>/, filled from Crossref: authors with ORCID and
// affiliation, date, journal, volume, pages and abstract.
// Check the new file afterwards: add the topic tags under `category:` and,
// if you have it, the PDF in public/PDFs/<year>/ (same name as the .md file).
//
//   node scripts/pubs-sync.mjs            add new papers
//   node scripts/pubs-sync.mjs --dry-run  only list them

import fs from 'node:fs'
import path from 'node:path'
import { ROOT, SRC, newestIn, readZip, fold, cleanDoi, q, frontMatter, getJson } from './cv-lib.mjs'

const PUBS = path.join(ROOT, 'content', 'publications')
const dryRun = process.argv.includes('--dry-run')

// ── BibTeX ──────────────────────────────────────────────────────────────
function parseBib(text) {
  const out = []
  const re = /@(\w+)\s*\{\s*([^,\s]+)\s*,/g
  let m
  while ((m = re.exec(text))) {
    if (/^(comment|string|preamble)$/i.test(m[1])) continue
    let i = re.lastIndex
    let depth = 1
    const start = i
    for (; i < text.length && depth; i++) {
      if (text[i] === '{') depth++
      else if (text[i] === '}') depth--
    }
    const body = text.slice(start, i - 1)
    const fields = {}
    const fre = /(\w[\w+-]*)\s*=\s*/g
    let f
    while ((f = fre.exec(body))) {
      let j = fre.lastIndex
      let val = ''
      if (body[j] === '{') {
        let d = 0
        const s = j
        for (; j < body.length; j++) {
          if (body[j] === '{') d++
          else if (body[j] === '}' && --d === 0) break
        }
        val = body.slice(s + 1, j)
      } else if (body[j] === '"') {
        const e = body.indexOf('"', j + 1)
        val = body.slice(j + 1, e)
        j = e
      } else {
        const e = body.slice(j).search(/[,\n]/)
        val = body.slice(j, e < 0 ? undefined : j + e)
      }
      fields[f[1].toLowerCase()] = val.trim()
      fre.lastIndex = j + 1
    }
    out.push({ type: m[1].toLowerCase(), key: m[2], ...fields })
    re.lastIndex = i
  }
  return out
}

const tex = (s = '') =>
  String(s)
    .replace(/\\textit\{([^}]*)\}|\\emph\{([^}]*)\}/g, (_, a, b) => `<i>${a ?? b}</i>`)
    .replace(/\\&/g, '&')
    .replace(/--/g, '–')
    .replace(/\\[a-zA-Z]+\s*/g, '')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

// "Ghafouri Moghaddam, M. and Dal Pos, D." → [{ first_name, last_name }]
const bibAuthors = (s = '') =>
  s
    .split(/\s+and\s+/)
    .map((a) => {
      const [last, first = ''] = tex(a).split(/\s*,\s*/)
      return { first_name: first, last_name: last, affiliation: '', orcid: '' }
    })
    .filter((a) => a.last_name)

// ── Crossref ────────────────────────────────────────────────────────────
function jatsToHtml(s = '') {
  return String(s)
    .replace(/<jats:title>[\s\S]*?<\/jats:title>/g, '')
    .replace(/<(\/?)jats:italic>/g, '<$1i>')
    .replace(/<(\/?)jats:bold>/g, '<$1b>')
    .replace(/<(\/?)jats:sup>/g, '<$1sup>')
    .replace(/<(\/?)jats:sub>/g, '<$1sub>')
    .replace(/<\/?jats:[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
const pad = (n) => String(n).padStart(2, '0')
function crossrefDate(w) {
  const parts = (w['published-print'] || w['published-online'] || w.issued || {})['date-parts']?.[0]
  if (!parts?.[0]) return ''
  return `${parts[0]}-${pad(parts[1] || 1)}-${pad(parts[2] || 1)}`
}

// ── Existing site ───────────────────────────────────────────────────────
function sitePubs() {
  const list = []
  for (const y of fs.existsSync(PUBS) ? fs.readdirSync(PUBS) : []) {
    const dir = path.join(PUBS, y)
    if (!fs.statSync(dir).isDirectory()) continue
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.md'))) {
      const fm = frontMatter(fs.readFileSync(path.join(dir, f), 'utf8'))
      list.push({ file: path.join(y, f), year: String(fm.date).slice(0, 4), doi: cleanDoi(fm.doi), title: fold(fm.title) })
    }
  }
  return list
}

function fileName(authors, year, dir) {
  const last = (a) => fold(a?.last_name || 'paper').replace(/ /g, '')
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
  const fixed = (a) => (a?.last_name || '').replace(/[^A-Za-z]/g, '') || cap(last(a))
  let base =
    authors.length === 1 ? `${fixed(authors[0])}_${year}` : authors.length === 2 ? `${fixed(authors[0])}_${fixed(authors[1])}_${year}` : `${fixed(authors[0])}_etal_${year}`
  let name = base
  for (let k = 2; fs.existsSync(path.join(dir, `${name}.md`)); k++) name = `${base}_${k}`
  return name
}

function toMarkdown(p) {
  const authors = p.authors
    .map((a) =>
      [
        `  - first_name: ${q(a.first_name)}`,
        `    last_name: ${q(a.last_name)}`,
        `    affiliation: ${q(a.affiliation)}`,
        `    orcid: ${q(a.orcid)}`,
        ''
      ].join('\n')
    )
    .join('\n')
  return `---
title: ${q(p.title)}
date: ${q(p.date)}
journal: ${q(p.journal)}
volume: ${q(p.volume)}
issue: ${q(p.issue)}
pagination: ${q(p.pages)}
doi: ${q(p.doi ? `https://doi.org/${p.doi}` : '')}
pdf: ${q(p.pdf)}
researchgate: ''
altmetric: ''
authors:
${authors}
# Topics for the filters: Taxonomy, Phylogeny, Morphology, Evolution, Ontology,
# Collection, Checklist, Ecology, Opinion — plus the group (e.g. Ichneumonidae)
category:
${(p.category.length ? p.category : ['Taxonomy']).map((c) => `  - ${c}`).join('\n')}

abstract: ${q(p.abstract)}

---
`
}

// ── Run ─────────────────────────────────────────────────────────────────
const zip = newestIn(SRC, '.zip')
if (!zip) {
  console.log('Publications: no Overleaf zip in cv-source/ — skipped.')
  process.exit(0)
}
const files = readZip(zip.f, /papers\.bib$/i)
const bibName = Object.keys(files).sort((a, b) => (files[b].match(/@/g) || []).length - (files[a].match(/@/g) || []).length)[0]
if (!bibName) {
  console.log('Publications: no papers.bib in the zip — skipped.')
  process.exit(0)
}
const bib = parseBib(files[bibName])
const site = sitePubs()
// Same paper: same DOI, or (same year and) a title with mostly the same words —
// titles in the CV and on the site are often worded slightly differently
const words = (t) => new Set(t.split(' ').filter((w) => w.length > 2))
function similar(a, b) {
  const A = words(a)
  const B = words(b)
  if (!A.size || !B.size) return 0
  let n = 0
  for (const w of A) if (B.has(w)) n++
  return (2 * n) / (A.size + B.size)
}
const known = (e) => {
  const d = cleanDoi(e.doi)
  const t = fold(tex(e.title))
  return site.some((s) => (d && s.doi === d) || (t && (s.title === t || (s.year === String(e.year) && similar(s.title, t) >= 0.6))))
}
const fresh = bib.filter((e) => !known(e))
console.log(`Publications: ${bib.length} papers in ${bibName}, ${site.length} on the site, ${fresh.length} new.`)

for (const e of fresh) {
  const doi = cleanDoi(e.doi)
  let w = null
  if (doi) {
    try {
      w = (await getJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}`)).message
    } catch (err) {
      console.warn(`  ! Crossref did not answer for ${doi} (${err.message}); using the BibTeX only.`)
    }
  }
  const authors = w?.author?.length
    ? w.author
        .filter((a) => a.family)
        .map((a) => ({
          first_name: a.given || '',
          last_name: a.family,
          affiliation: (a.affiliation || []).map((x) => x.name).join('; '),
          orcid: a.ORCID ? a.ORCID.replace(/^http:/, 'https:') : ''
        }))
    : bibAuthors(e.author)
  const year = String(e.year || crossrefDate(w || {}).slice(0, 4) || new Date().getFullYear())
  const date = (w && crossrefDate(w)) || `${year}-${pad(e.month && /^\d+$/.test(e.month) ? e.month : 1)}-01`
  const dir = path.join(PUBS, year)
  const name = fileName(authors, year, dir)
  const pdfRel = `/PDFs/${year}/${name}.pdf`
  const p = {
    title: tex(e.title) || jatsToHtml(w?.title?.[0]),
    date,
    journal: tex(e.journal) || w?.['container-title']?.[0] || '',
    volume: e.volume || w?.volume || '',
    issue: e.number || w?.issue || '',
    pages: (tex(e.pages || e.eid || '') || w?.page || w?.['article-number'] || '').replace(/–/g, '-'),
    doi,
    pdf: fs.existsSync(path.join(ROOT, 'public', pdfRel)) ? pdfRel : '',
    authors,
    category: (e.keywords || '').split(/\s*[,;]\s*/).filter(Boolean),
    abstract: jatsToHtml(w?.abstract || '')
  }
  console.log(`  + ${year}/${name}.md  ${p.title.slice(0, 70)}${p.title.length > 70 ? '…' : ''}`)
  if (!p.abstract) console.log('      (no abstract from Crossref — add it by hand if you want one)')
  if (dryRun) continue
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, `${name}.md`), toMarkdown(p))
}
if (fresh.length && !dryRun) console.log('  Check the new files: topic tags under `category:`, and the PDF if you have one.')

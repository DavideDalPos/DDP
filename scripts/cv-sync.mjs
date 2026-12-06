// npm run cv
//
// Updates the CV page and the CV PDF from Overleaf, so the CV is written once.
//
//  1. In Overleaf: File → Download as source (.zip), and Download PDF.
//  2. Put both files in cv-source/ (any names; the newest .zip and .pdf are used).
//  3. npm run cv   →  writes components/cv/cvData.json and public/PDFs/Davide_Dal_Pos_CV.pdf
//  4. Check the CV page (npm run dev), then commit and push.
//
// Read from the LaTeX: Academic Education, Professional Experience,
// Awards & Honors, Funding – Awarded (the \entry / \entryline lines).
// Web-only text (job descriptions) is in components/cv/cvExtras.js.
// cv-source/ is not committed.

import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(ROOT, 'cv-source')
const OUT_JSON = path.join(ROOT, 'components', 'cv', 'cvData.json')
const OUT_PDF = path.join(ROOT, 'public', 'PDFs', 'Davide_Dal_Pos_CV.pdf')
const dryRun = process.argv.includes('--dry-run')

const die = (msg) => {
  console.error(`\n✗ ${msg}\n`)
  process.exit(1)
}
const newest = (ext) =>
  fs.existsSync(SRC)
    ? fs
        .readdirSync(SRC)
        .filter((f) => f.toLowerCase().endsWith(ext))
        .map((f) => ({ f: path.join(SRC, f), t: fs.statSync(path.join(SRC, f)).mtimeMs }))
        .sort((a, b) => b.t - a.t)[0]
    : null

// ── Minimal .zip reader (Overleaf zips use "stored" or "deflate") ──────────
function readZip(file) {
  const buf = fs.readFileSync(file)
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) die(`${path.basename(file)} is not a zip file`)
  const count = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const files = {}
  for (let n = 0; n < count; n++) {
    const method = buf.readUInt16LE(p + 10)
    const size = buf.readUInt32LE(p + 20)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const local = buf.readUInt32LE(p + 42)
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen)
    p += 46 + nameLen + extraLen + commentLen
    if (name.endsWith('/') || !/\.(tex|sty)$/i.test(name)) continue
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
    const raw = buf.subarray(start, start + size)
    files[name.replace(/\\/g, '/')] = (method === 8 ? zlib.inflateRawSync(raw) : raw).toString('utf8')
  }
  return files
}

// ── LaTeX helpers ────────────────────────────────────────────────────────
const stripComments = (s) => s.replace(/(^|[^\\])%.*$/gm, '$1')

// Main file: the one that loads cvstyle; otherwise any \documentclass file
function mainFile(files) {
  const names = Object.keys(files).filter((n) => n.endsWith('.tex'))
  const docs = names.filter((n) => /\\documentclass/.test(stripComments(files[n])))
  // the one that \input's the most section files (the full CV, not a one-off document)
  const inputs = (n) => (stripComments(files[n]).match(/\\(input|include)\{/g) || []).length
  const cv = docs.filter((n) => /\\usepackage\{cvstyle\}/.test(files[n]))
  return (cv.length ? cv : docs).sort((a, b) => inputs(b) - inputs(a))[0]
}

// Follow \input{...} from the main file
function expand(files, name, seen = new Set()) {
  if (seen.has(name)) return ''
  seen.add(name)
  const dir = name.includes('/') ? name.slice(0, name.lastIndexOf('/') + 1) : ''
  return stripComments(files[name] || '').replace(/\\(?:input|include)\{([^}]+)\}/g, (_, f) => {
    const target = [dir + f, dir + f + '.tex', f, f + '.tex'].find((c) => files[c] !== undefined)
    return target ? expand(files, target, seen) : ''
  })
}

// Read a {...} group starting at s[i] === '{'
function group(s, i) {
  let depth = 0
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') {
      j++
      continue
    }
    if (s[j] === '{') depth++
    else if (s[j] === '}' && --depth === 0) return [s.slice(i + 1, j), j + 1]
  }
  return [s.slice(i + 1), s.length]
}

// All \cmd{a}{b}... occurrences with n arguments
function calls(s, cmd, n) {
  const out = []
  const re = new RegExp(`\\\\${cmd}(?![a-zA-Z])`, 'g')
  let m
  while ((m = re.exec(s))) {
    let i = m.index + m[0].length
    const args = []
    for (let k = 0; k < n; k++) {
      while (/\s/.test(s[i] || '')) i++
      if (s[i] !== '{') break
      const [a, j] = group(s, i)
      args.push(a)
      i = j
    }
    if (args.length === n) out.push(args)
  }
  return out
}

// The text of one \cvsubsection{Title...} up to the next section
function subsection(s, title) {
  const re = /\\cv(sub)?section\{/g
  const heads = []
  let m
  while ((m = re.exec(s))) {
    const [t, end] = group(s, m.index + m[0].length - 1)
    heads.push({ t: clean(t.replace(/\\note\{[^}]*\}/g, '')), start: m.index, end })
  }
  const k = heads.findIndex((h) => title.test(h.t))
  if (k < 0) return ''
  return s.slice(heads[k].end, heads[k + 1]?.start ?? s.length)
}

function clean(t = '') {
  let s = t
  s = s.replace(/\\href\{[^}]*\}\{([^}]*)\}/g, '$1')
  s = s.replace(/\$\\cdot\$/g, '·')
  for (let k = 0; k < 3; k++) s = s.replace(/\\(?:textit|textbf|emph|underline|textsc|mbox|text)\{([^{}]*)\}/g, '$1')
  s = s
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/\\&/g, '&')
    .replace(/\\\$/g, '$')
    .replace(/\\%/g, '%')
    .replace(/\\_/g, '_')
    .replace(/~/g, ' ')
    .replace(/``|''/g, '"')
    .replace(/\\[a-zA-Z]+\*?(\[[^\]]*\])?/g, '')
    .replace(/[{}]/g, '')
  return s.replace(/\s+/g, ' ').trim()
}

// "Program: X \\ Title: Y" → { program: X, title: Y }
function fields(body) {
  const out = {}
  for (const part of body.split(/\\\\/)) {
    const m = part.match(/^\s*([A-Za-z ]+):\s*([\s\S]*)$/)
    if (m) out[m[1].trim().toLowerCase()] = clean(m[2])
    else if (clean(part)) out.text = [out.text, clean(part)].filter(Boolean).join(' ')
  }
  return out
}

// "Fall 2026" → { year: 2026, term: 'Fall' };  "August 2025" → { year: 2025 }
function when(s) {
  const c = clean(s)
  const year = Number((c.match(/(19|20)\d\d/) || [])[0]) || null
  const term = (c.match(/\b(Spring|Summer|Fall|Winter)\b/) || [])[1] || ''
  return { year, term }
}
const dropCountry = (s) => s.replace(/,\s*USA$/, '')

// ── Sections ────────────────────────────────────────────────────────────
function readEducation(s) {
  return calls(subsection(s, /^Academic Education/i), 'entry', 4).map(([d, degree, inst, body]) => {
    const f = fields(body)
    const deg = clean(degree.replace(/\(\\textit\{[^}]*\}\)|\([^)]*Cum Laude[^)]*\)/gi, ''))
    const honours = (degree.match(/Cum Laude/i) && 'Summa Cum Laude') || ''
    return {
      degree: f.program ? `${deg} in ${f.program}` : deg,
      institution: dropCountry(clean(inst)),
      year: String(when(d).year || clean(d)),
      date: clean(d),
      title: f.title || '',
      advisor: f.supervisor || f.advisor || '',
      honours
    }
  })
}

function readJobs(s) {
  return calls(subsection(s, /^Professional Experience/i), 'entryline', 3).map(([d, title, inst]) => {
    const [a, b] = clean(d).split(/\s*[–-]\s*/)
    const start = String(when(a).year || a)
    const end = !b ? start : /present/i.test(b) ? 'Present' : String(when(b).year || b)
    return { title: clean(title), institution: dropCountry(clean(inst)), start, end }
  })
}

function readMoney(s, re) {
  return calls(subsection(s, re), 'entry', 4).map(([d, name, org, body]) => {
    const f = fields(body)
    const amount = f.amount || ''
    const m = amount.match(/\$\s*([\d,]+(?:\.\d+)?)/)
    const value = m ? Number(m[1].replace(/,/g, '')) : null
    const rest = m ? amount.replace(m[0], '').replace(/^\s*(&|and|\+)\s*/i, '').trim() : ''
    return {
      name: clean(name),
      org: dropCountry(clean(org)),
      ...when(d),
      value,
      ...(value ? {} : { type: amount.replace(/^N\/A\s*[–-]\s*/i, '') }),
      ...(rest ? { additional: rest } : {}),
      reason: f.reason || f.text || ''
    }
  })
}

// ── Run ─────────────────────────────────────────────────────────────────
const zip = newest('.zip')
if (!zip) die('No .zip in cv-source/. In Overleaf: File → Download as source (.zip), and save it there.')
const files = readZip(zip.f)
const main = mainFile(files)
if (!main) die('No main .tex file found in the zip')
const tex = expand(files, main)

const data = {
  source: path.basename(zip.f),
  updated: new Date().toISOString().slice(0, 10),
  education: readEducation(tex),
  jobs: readJobs(tex),
  awards: readMoney(tex, /^Awards/i),
  funding: readMoney(tex, /^Funding\s*[–-]\s*Awarded/i)
}

const counts = Object.entries(data)
  .filter(([, v]) => Array.isArray(v))
  .map(([k, v]) => `${v.length} ${k}`)
console.log(`Read ${main} from ${path.basename(zip.f)}: ${counts.join(', ')}`)
for (const k of ['education', 'jobs', 'awards', 'funding']) {
  if (!data[k].length) die(`Found no ${k} — has the section title changed in the LaTeX?`)
}

const pdf = newest('.pdf')
if (!pdf) console.warn('! No PDF in cv-source/ — the PDF on the site was not changed. (Overleaf: Download PDF)')
else if (pdf.t < zip.t - 10 * 60 * 1000) console.warn('! The PDF in cv-source/ is older than the zip — download the PDF again if you changed the CV.')

if (dryRun) {
  console.log(JSON.stringify(data, null, 2))
  process.exit(0)
}
fs.writeFileSync(OUT_JSON, JSON.stringify(data, null, 2) + '\n')
console.log(`✓ ${path.relative(ROOT, OUT_JSON)}`)
if (pdf) {
  fs.copyFileSync(pdf.f, OUT_PDF)
  console.log(`✓ ${path.relative(ROOT, OUT_PDF)}  (from ${path.basename(pdf.f)})`)
}
console.log('\nCheck the CV page (npm run dev → /cv), then commit and push.')

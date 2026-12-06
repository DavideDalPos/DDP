// Shared helpers for the scripts run by `npm run cv`.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const SRC = path.join(ROOT, 'cv-source')

// Newest file with this extension in a folder
export function newestIn(dir, ext) {
  if (!fs.existsSync(dir)) return null
  return (
    fs
      .readdirSync(dir)
      .filter((f) => f.toLowerCase().endsWith(ext))
      .map((f) => ({ f: path.join(dir, f), t: fs.statSync(path.join(dir, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0] || null
  )
}

// Minimal .zip reader (Overleaf zips use "stored" or "deflate"): { name: text }
export function readZip(file, keep = /./) {
  const buf = fs.readFileSync(file)
  let eocd = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error(`${path.basename(file)} is not a zip file`)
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
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen).replace(/\\/g, '/')
    p += 46 + nameLen + extraLen + commentLen
    if (name.endsWith('/') || !keep.test(name)) continue
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
    const raw = buf.subarray(start, start + size)
    files[name] = (method === 8 ? zlib.inflateRawSync(raw) : raw).toString('utf8')
  }
  return files
}

// Accents off, lower case, single spaces: for matching names and titles
export const fold = (s = '') =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export const cleanDoi = (d = '') =>
  String(d)
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .toLowerCase()

// YAML single-quoted string
export const q = (v) => `'${String(v ?? '').replace(/'/g, "''")}'`

// Very small front-matter reader for our own publication files (values we need only)
export function frontMatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!m) return {}
  const fm = m[1]
  const get = (k) => {
    const r = fm.match(new RegExp(`^${k}:\\s*(.*)$`, 'm'))
    return r ? r[1].trim().replace(/^'(.*)'$/s, '$1').replace(/^"(.*)"$/s, '$1').replace(/''/g, "'") : ''
  }
  const authors = []
  const re = /-\s*first_name:\s*(.*)\r?\n\s*last_name:\s*(.*)(?:\r?\n\s*affiliation:\s*(.*))?/g
  let a
  const un = (v = '') => v.trim().replace(/^'(.*)'$/s, '$1').replace(/^"(.*)"$/s, '$1').replace(/''/g, "'")
  while ((a = re.exec(fm))) authors.push({ first_name: un(a[1]), last_name: un(a[2]), affiliation: un(a[3]) })
  return { title: get('title'), doi: get('doi'), date: get('date'), authors }
}

export async function getJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'davidedalpos.com site scripts (mailto:davide.dalpos@missouri.edu)' } })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r.json()
}

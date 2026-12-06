// Matching people by name across the collaborators list and paper author lists.
// "István Mikó", "Istvan Miko" and { first_name: 'István', last_name: 'Mikó' }
// are the same person: last name + first initial, accents and case ignored.

export const fold = (s = '') =>
  String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .trim()

export const authorKey = (first, last) => `${fold(last)}|${fold(first).charAt(0)}`

// All keys a full name could have: "Rodrigo de Oliveira Araujo" →
// araujo|r, oliveira araujo|r, de oliveira araujo|r
export function nameKeys(name = '') {
  const parts = String(name).trim().split(/\s+/)
  const first = parts[0] || ''
  const keys = []
  for (let i = 1; i < parts.length; i++) keys.push(authorKey(first, parts.slice(i).join(' ')))
  return keys
}

// A short institution from a long affiliation:
// "Department of X, University of Bologna, Bologna, Italy" → "University of Bologna"
const INSTITUTION = /universit|museum|museo|institut|college|academy|academi|cent(er|re)|council|agency|survey|garden|natural history|research|laborator|ministry|department of agriculture|csiro|usda|smithsonian|foundation|fundação|fundacion|sammlung/i
export function shortInstitution(aff = '') {
  const parts = String(aff).split(/\s*[;]\s*/)[0].split(/\s*,\s*/).filter(Boolean)
  const MAIN = /universit|museum|museo|college|academy|smithsonian|csiro|usda/i
  const sub = (p) => /^(department|dept|division|faculty|school|laboratory|lab|center|centre|unit|group|section)\b/i.test(p)
  return (
    parts.find((p) => MAIN.test(p) && !sub(p)) ||
    parts.find((p) => MAIN.test(p)) ||
    parts.find((p) => INSTITUTION.test(p) && !sub(p)) ||
    parts.find((p) => INSTITUTION.test(p)) ||
    parts[0] ||
    ''
  ).trim()
}

// One English name per country, so the country list does not split
// "USA" and "United States of America"
const COUNTRY_ALIASES = {
  usa: 'United States',
  us: 'United States',
  'u s a': 'United States',
  'united states of america': 'United States',
  uk: 'United Kingdom',
  england: 'United Kingdom',
  scotland: 'United Kingdom',
  wales: 'United Kingdom',
  'great britain': 'United Kingdom',
  'u k': 'United Kingdom',
  brasil: 'Brazil',
  peru: 'Peru',
  mexico: 'Mexico',
  'czech republic': 'Czechia',
  'people s republic of china': 'China',
  'pr china': 'China',
  'p r china': 'China',
  'republic of korea': 'South Korea',
  'korea': 'South Korea',
  'russian federation': 'Russia',
  turkiye: 'Turkey',
  'the netherlands': 'Netherlands',
  'iran islamic republic of': 'Iran'
}
export function normalizeCountry(c = '') {
  const t = String(c).replace(/\d+/g, '').trim()
  if (!t) return ''
  return COUNTRY_ALIASES[fold(t)] || t
}

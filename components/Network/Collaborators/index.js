// Collaborators shown on the Network and People pages:
//  - everyone in people.js (written by hand), and
//  - every co-author of a paper on the Publications page (coauthors.json,
//    written by `npm run cv`), placed at the institution given in the paper.
// A co-author who is also in people.js uses the people.js entry (institution,
// position, projects) and is marked as a co-author.
import { people } from './people.js'
import coauthors from './coauthors.json'
import { nameKeys } from './match.js'

const byKey = new Map()
for (const c of coauthors) byKey.set(c.key, c)

const listed = new Set()
const fromPeople = people.map((p) => {
  const hit = nameKeys(p.name).map((k) => byKey.get(k)).find(Boolean)
  if (hit) listed.add(hit.key)
  return { ...p, institution: (p.institution || '').trim(), published: Boolean(p.published || hit) }
})

const fromPapers = coauthors
  .filter((c) => !listed.has(c.key) && Number.isFinite(c.lat) && Number.isFinite(c.lng))
  .map((c) => ({ name: c.name, institution: c.institution, country: c.country || '', lat: c.lat, lng: c.lng, active: false, published: true }))

export const collaborators = [...fromPeople, ...fromPapers]

export const PUBLICATION_PAGE_URL = '/publications'

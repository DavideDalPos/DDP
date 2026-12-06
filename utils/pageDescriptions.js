// One short description per page, for search results and link previews
// (email, Slack, social media). Used by app.vue. Publication and news pages
// use their own abstract or summary instead.

export const SITE = 'https://davidedalpos.com'

export const DEFAULT_DESCRIPTION =
  'The EPIC Lab (Species Exploration, Phenomics, Informatics & Conservation) at the University of Missouri, led by Davide Dal Pos: insect systematics, phenomics, biodiversity informatics and collections-based conservation.'

export const PAGE_DESCRIPTIONS = {
  '/': DEFAULT_DESCRIPTION,
  '/research':
    'Four areas of research in the EPIC Lab: discovering and describing insect species, measuring their anatomy, turning collections into open data, and documenting how insect diversity changes.',
  '/research/exploration':
    'Species exploration in the EPIC Lab: systematics, taxonomy and phylogeny of parasitoid wasps, above all the Darwin wasps (Ichneumonidae), and new species from around the world.',
  '/research/phenomics':
    'Phenomics in the EPIC Lab: comparative and skeleto-muscular anatomy, anatomy ontologies and imaging to study how insect morphology evolves.',
  '/research/informatics':
    'Biodiversity informatics in the EPIC Lab: specimen digitization, open databases such as the World Ichneumonidae Database and Syrphidae of Italy, and data standards.',
  '/research/conservation':
    'Collections-based conservation in the EPIC Lab: using historical specimens of the Enns Entomology Museum to document how Missouri’s insects are changing.',
  '/publications':
    'Publications of Davide Dal Pos and the EPIC Lab in insect taxonomy, systematics, morphology and biodiversity informatics, with citations, BibTeX and PDFs.',
  '/species':
    'New species and subspecies of parasitoid wasps described by Davide Dal Pos and co-authors, with type localities on a map and links to the original descriptions.',
  '/people':
    'The people of the EPIC Lab at the Enns Entomology Museum, University of Missouri, led by Davide Dal Pos.',
  '/join':
    'How to join the EPIC Lab at the University of Missouri as a graduate student, undergraduate researcher, postdoc or visiting researcher.',
  '/network':
    'The EPIC Lab’s research network: collaborators and institutions around the world, on a map.',
  '/news':
    'News from the EPIC Lab and the Enns Entomology Museum: new papers, new species, data releases, awards and events.',
  '/teaching':
    'Entomology courses taught by Davide Dal Pos at the University of Missouri, built around specimens from the Enns Entomology Museum.',
  '/cv':
    'Curriculum vitae of Davide Dal Pos, Assistant Professor at the University of Missouri and Director of the Enns Entomology Museum: appointments, education, awards and funding.',
  '/contact':
    'Contact Davide Dal Pos and the EPIC Lab at the Enns Entomology Museum, University of Missouri, Columbia.'
}

export function describePath(path = '/') {
  const p = path.replace(/\/+$/, '') || '/'
  if (PAGE_DESCRIPTIONS[p]) return PAGE_DESCRIPTIONS[p]
  const year = p.match(/^\/(publications|news)\/(\d{4})$/)
  if (year) return year[1] === 'news' ? `News from the EPIC Lab in ${year[2]}.` : `Publications of Davide Dal Pos from ${year[2]}.`
  return DEFAULT_DESCRIPTION
}

// Plain text, cut at a word, for a meta description
export function shortText(s = '', max = 160) {
  const t = String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return t.slice(0, t.lastIndexOf(' ', max - 1)).replace(/[,;:.\s]+$/, '') + '…'
}

# EPIC Lab — davidedalpos.com

Website of the EPIC Lab (Species Exploration, Phenomics, Informatics & Conservation),
led by Davide Dal Pos at the University of Missouri. Built with Nuxt 4, Nuxt Content and Tailwind CSS 4,
published on GitHub Pages.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
```

## Publish

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the site with
`nuxt build --preset github_pages`. Every page is rendered to real HTML at build time,
so search engines and link previews (email, Slack, social media) see the full content.

To check the published version locally: `npx nuxt build --preset github_pages && npx serve .output/public`.

## Where to edit things

| What | File |
| --- | --- |
| Page descriptions for search results and link previews | `utils/pageDescriptions.js` |
| Lab name, email, division, museum link, the four pillars, resources | `components/Lab/labData.js` |
| Lab members (People page) | `components/Lab/people.js` |
| Research pages | `pages/research/exploration.vue`, `phenomics.vue`, `informatics.vue`, `conservation.vue` |
| Positions and how to apply | `pages/join.vue` |
| Home page sections | `components/Home/` |
| News | `content/news/<year>/*.md` |
| Publications | `content/publications/<year>/*.md` |
| CV jobs, education, awards, funding, CV PDF | From Overleaf with `npm run cv` (see below); job descriptions in `components/cv/cvExtras.js` |
| Species described | `components/Species/SpeciesData.js` |
| Collaborators | Co-authors: automatic (`npm run cv`); others, projects, fixes: `components/Network/Collaborators/people.js` |
| Colours and fonts | `assets/css/vars.css` |

The old addresses `/research/systematics`, `/research/evolution` and `/research/collection`
redirect to the new pillar pages.

## Updating the CV

The CV is written once, in Overleaf. To update the website:

1. In Overleaf: **File → Download as source (.zip)** and **Download PDF**.
2. Save both in `cv-source/` (not committed; the newest .zip and .pdf are used).
3. `npm run cv` reads Academic Education, Professional Experience, Awards & Honors and
   Funding – Awarded from the LaTeX into `components/cv/cvData.json`, and copies the PDF to
   `public/PDFs/Davide_Dal_Pos_CV.pdf`. `npm run cv -- --dry-run` only shows what it read.
   It then also:
   - adds every paper in the CV's `papers.bib` that is not on the site yet to
     `content/publications/<year>/`, filled from Crossref (authors, ORCID, affiliations,
     abstract). Check the new file: topic tags under `category:`, and the PDF in
     `public/PDFs/<year>/` with the same name as the .md file. A new paper also
     appears in News by itself (`utils/newsFeed.js`).
   - updates the Network map: every co-author of a paper on the site is added
     (`components/Network/Collaborators/coauthors.json`), placed at their institution
     via OpenStreetMap. People who are not co-authors, active projects and corrected
     positions go in `components/Network/Collaborators/people.js`.
4. Check `/cv` with `npm run dev`, then commit and push.

The Expertise list on the CV page is web-only (in `CvPage.vue`).

## Design

- Colours: ink `#1b1726`, paper `#faf7f2`, and one colour per pillar —
  Exploration amber `#e3893b`, Phenomics lavender `#8a6fd8`,
  Informatics teal `#2f909e`, Conservation sage `#5d9259`.
- Fonts: Fraunces (headings) and Inter (text), from Google Fonts.
- Animations respect the visitor's "reduce motion" setting.
- `v-reveal` (see `plugins/reveal.ts`) fades elements in as they scroll into view.

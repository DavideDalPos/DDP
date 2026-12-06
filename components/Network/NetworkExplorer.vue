<template>
  <section class="mx-auto max-w-[92rem] px-5 pb-24 lg:px-8">
    <!-- Summary -->
    <dl class="grid grid-cols-2 gap-x-6 gap-y-8 border-b border-line py-12 sm:grid-cols-3 lg:grid-cols-5">
      <div v-for="s in summary" :key="s.label" class="border-l border-ink/20 pl-4">
        <dt class="text-xs font-semibold uppercase tracking-[0.12em] text-muted">{{ s.label }}</dt>
        <dd class="mt-1 font-display text-4xl font-semibold">{{ s.value }}</dd>
      </div>
    </dl>

    <!-- Map -->
    <div class="mt-10 flex flex-wrap items-center justify-between gap-4">
      <div class="flex flex-wrap gap-2" role="group" aria-label="Layers">
        <button
          v-for="l in layerButtons"
          :key="l.key"
          type="button"
          class="flex items-center gap-2 rounded border px-3 py-2 text-sm transition-colors"
          :class="layers[l.key] ? 'border-ink bg-white' : 'border-line bg-paper-2 text-muted'"
          :aria-pressed="layers[l.key]"
          @click="toggle(l.key)"
        >
          <span v-if="l.key === 'links'" class="inline-block h-0.5 w-4 bg-accent" />
          <span v-else class="inline-block h-3 w-3 border-2" :class="l.swatch" />
          {{ l.label }} <span class="text-muted">({{ l.count }})</span>
        </button>
      </div>
      <p class="text-sm text-muted"><span class="font-semibold text-accent-deep">Copper lines</span>: active collaborations · click a marker for details</p>
    </div>
    <div class="mt-4 grid gap-4 lg:grid-cols-12">
      <div class="relative z-0 overflow-hidden rounded-md border border-line lg:col-span-9">
        <div ref="mapEl" class="h-[58vh] min-h-[420px] w-full bg-paper-2" />
      </div>

      <!-- Countries -->
      <div class="flex flex-col rounded-md border border-line bg-white lg:col-span-3 lg:h-[58vh] lg:min-h-[420px]">
        <div class="flex items-baseline justify-between border-b border-line px-4 py-3">
          <h2 class="text-sm font-semibold uppercase tracking-[0.12em]">Countries</h2>
          <button
            v-if="country"
            type="button"
            class="text-xs font-semibold text-accent-deep underline underline-offset-4"
            @click="selectCountry('')"
          >Show all</button>
          <span v-else class="text-xs text-muted">{{ countries.length }}</span>
        </div>
        <ul class="max-h-72 flex-1 overflow-y-auto py-1 lg:max-h-none" aria-label="Collaborators by country">
          <li v-for="c in countries" :key="c.name">
            <button
              type="button"
              class="country group flex w-full items-center gap-3 px-4 py-1.5 text-left text-sm"
              :class="country === c.name ? 'is-on' : country ? 'opacity-45 hover:opacity-100' : ''"
              :aria-pressed="country === c.name"
              @click="selectCountry(country === c.name ? '' : c.name)"
            >
              <span class="min-w-0 flex-1 truncate group-hover:text-accent-deep">{{ c.name }}</span>
              <span class="bar" :style="{ width: `${Math.max(6, (c.n / countries[0].n) * 56)}px` }" aria-hidden="true" />
              <span class="w-5 shrink-0 text-right tabular-nums text-xs text-muted">{{ c.n }}</span>
            </button>
          </li>
        </ul>
      </div>
    </div>

    <!-- Lists -->
    <div class="mt-16 grid gap-14 lg:grid-cols-12">
      <div class="lg:col-span-7">
        <div class="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
          <h2 class="text-3xl font-semibold">Collaborators</h2>
          <label class="relative w-full sm:w-64">
            <span class="sr-only">Search collaborators</span>
            <input v-model="query" type="search" placeholder="Search name or institution" class="w-full rounded border border-line bg-white px-3 py-2 text-sm outline-none focus:border-ink" />
          </label>
        </div>
        <ul class="mt-2 grid gap-x-8 sm:grid-cols-2">
          <li v-for="c in shownCollaborators" :key="c.name" class="border-b border-line/70 py-3">
            <button type="button" class="group w-full text-left" @click="focus(c)">
              <span class="block text-sm font-semibold group-hover:text-accent-deep">{{ c.name }}</span>
              <span class="block text-xs text-muted">{{ c.institution?.trim() }}</span>
            </button>
          </li>
        </ul>
        <p v-if="!shownCollaborators.length" class="py-6 text-sm text-muted">No collaborators match “{{ query }}”.</p>
      </div>

      <div class="lg:col-span-5">
        <h2 class="border-b border-line pb-4 text-3xl font-semibold">Institutional affiliations</h2>
        <ul>
          <li v-for="i in sortedInstitutions" :key="i.name" class="border-b border-line/70 py-4">
            <button type="button" class="group w-full text-left" @click="focus(i)">
              <span class="flex items-baseline justify-between gap-3">
                <span class="text-sm font-semibold group-hover:text-accent-deep">{{ i.name }}<span v-if="i.acronym" class="font-normal text-muted"> ({{ i.acronym }})</span></span>
                <span class="shrink-0 text-xs text-muted">{{ i.yearsActive }}</span>
              </span>
              <span class="mt-0.5 block text-xs text-muted">
                {{ [i.city, i.country].filter(Boolean).join(', ') }}<span v-if="i.researchAssociate"> · Research Associate</span>
              </span>
            </button>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup>
import 'leaflet/dist/leaflet.css'
import 'leaflet.markercluster/dist/MarkerCluster.css'
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { collaborators } from './Collaborators/index.js'
import { institutions } from './Institutions/index.js'

const INK = '#15171c'
const ACCENT = '#8c5e2a'

const summary = computed(() => [
  { label: 'Collaborators', value: collaborators.length },
  { label: 'Their institutions', value: new Set(collaborators.map((c) => c.institution?.trim()).filter(Boolean)).size },
  { label: 'Countries', value: countries.value.length },
  { label: 'Active projects', value: collaborators.filter((c) => c.active).length },
  { label: 'Affiliations', value: institutions.length }
])

const layers = reactive({ links: true, people: true, places: true })
const layerButtons = computed(() => [
  { key: 'links', label: 'Connections', count: collaborators.length, swatch: '' },
  { key: 'people', label: 'Collaborators', count: collaborators.length, swatch: 'rounded-full border-ink bg-ink/80' },
  { key: 'places', label: 'Institutional affiliations', count: institutions.length, swatch: 'border-accent bg-white' }
])

// Countries, most collaborators first
const countries = computed(() => {
  const n = new Map()
  for (const c of collaborators) if (c.country) n.set(c.country, (n.get(c.country) || 0) + 1)
  return [...n].map(([name, k]) => ({ name, n: k })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
})
const country = ref('')

const query = ref('')
const shownCollaborators = computed(() => {
  const q = query.value.toLowerCase().trim()
  const list = [...collaborators]
    .filter((c) => !country.value || c.country === country.value)
    .sort((a, b) => lastName(a.name).localeCompare(lastName(b.name)))
  return q ? list.filter((c) => `${c.name} ${c.institution} ${c.country || ''}`.toLowerCase().includes(q)) : list
})
const sortedInstitutions = computed(() => [...institutions].sort((a, b) => a.name.localeCompare(b.name)))
function lastName(n) {
  const parts = n.trim().split(/\s+/)
  return parts[parts.length - 1]
}

const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

function personPopup(c) {
  const tags = [c.active ? 'Active collaboration' : '', c.published ? 'Co-author' : ''].filter(Boolean).join(' · ')
  const projects = (c.projects || [])
    .map((p) => (p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name)}</a>` : esc(p.name)))
    .join(', ')
  return `<div class="pop"><b>${esc(c.name)}</b><span>${esc(c.institution?.trim())}</span>${tags ? `<em>${tags}</em>` : ''}${projects ? `<span>Projects: ${projects}</span>` : ''}</div>`
}
function placePopup(i) {
  return `<div class="pop"><b>${esc(i.name)}${i.acronym ? ` (${esc(i.acronym)})` : ''}</b><span>${esc([i.city, i.country].filter(Boolean).join(', '))}${i.yearsActive ? ` · ${esc(i.yearsActive)}` : ''}</span>${i.researchAssociate ? '<em>Research Associate</em>' : ''}${(i.roles || []).length ? `<span>${i.roles.map(esc).join('; ')}</span>` : ''}</div>`
}

const mapEl = ref(null)
let L, map, peopleLayer, placesLayer, linksLayer
const arcs = []

// Line style; with a country selected, its lines stand out and the rest fade
function arcStyle(p, sel) {
  if (sel && !p.countries.has(sel)) return { color: INK, weight: 1, opacity: 0.05 }
  if (sel) return { color: p.active ? ACCENT : INK, weight: 2.2, opacity: 0.85 }
  return { color: p.active ? ACCENT : INK, weight: p.active ? 1.8 : 1, opacity: p.active ? 0.75 : 0.22 }
}

function selectCountry(name) {
  country.value = name
  if (!map) return
  for (const a of arcs) a.line.setStyle(arcStyle(a.place, name))
  peopleLayer.clearLayers()
  const shown = collaborators.filter((c) => !name || c.country === name)
  for (const c of shown) {
    const m = markerFor.get(c)
    if (m) peopleLayer.addLayer(m)
  }
  if (!layers.people) toggle('people')
  const pts = (name ? shown : [...collaborators, ...institutions]).map((p) => [p.lat, p.lng])
  if (pts.length) map.flyToBounds(pts, { padding: [40, 40], maxZoom: name ? 6 : 4, duration: 0.8 })
}

// The lab, where the connections start
const HOME = { name: 'EPIC Lab · Enns Entomology Museum', lat: 38.9404, lng: -92.3277 }

// A gentle curve from HOME to a point: a quadratic Bézier in lat/lng, bowed to one side
function arc(to, steps = 40) {
  const [y0, x0] = [HOME.lat, HOME.lng]
  const [y1, x1] = [to.lat, to.lng]
  const dx = x1 - x0
  const dy = y1 - y0
  const d = Math.hypot(dx, dy)
  if (d < 0.5) return null // same city: no line
  const k = Math.min(0.22, 6 / Math.sqrt(d)) * d // bow: smaller for long lines
  const cx = (x0 + x1) / 2 - (dy / d) * k
  const cy = (y0 + y1) / 2 + (dx / d) * k
  const pts = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const u = 1 - t
    pts.push([u * u * y0 + 2 * u * t * cy + t * t * y1, u * u * x0 + 2 * u * t * cx + t * t * x1])
  }
  return pts
}
const markerFor = new Map()

onMounted(async () => {
  L = (await import('leaflet')).default
  window.L = L
  await import('leaflet.markercluster')

  // fadeAnimation off: with "reduce motion" switched on, faded tiles can stay invisible
  map = L.map(mapEl.value, { fadeAnimation: false, scrollWheelZoom: false, worldCopyJump: true, minZoom: 2 }).setView([30, 10], 2)
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Tiles &copy; Esri — Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
    maxZoom: 16
  }).addTo(map)
  map.on('focus', () => map.scrollWheelZoom.enable())
  map.on('blur', () => map.scrollWheelZoom.disable())

  peopleLayer = L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 40,
    iconCreateFunction: (cl) =>
      L.divIcon({
        className: '',
        html: `<div class="cl">${cl.getChildCount()}</div>`,
        iconSize: [30, 30]
      })
  })
  for (const c of collaborators) {
    const m = L.marker([c.lat, c.lng], {
      icon: L.divIcon({ className: '', html: '<div class="dot"></div>', iconSize: [12, 12], iconAnchor: [6, 6] }),
      title: c.name
    }).bindPopup(personPopup(c))
    markerFor.set(c, m)
    peopleLayer.addLayer(m)
  }

  placesLayer = L.layerGroup()
  for (const i of institutions) {
    const m = L.marker([i.lat, i.lng], {
      icon: L.divIcon({ className: '', html: '<div class="sq"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }),
      title: i.name,
      zIndexOffset: 500
    }).bindPopup(placePopup(i))
    markerFor.set(i, m)
    placesLayer.addLayer(m)
  }

  // Connections: one line per place (several people in one city share it);
  // copper for places with an active collaboration
  linksLayer = L.layerGroup()
  const places = new Map()
  for (const c of collaborators) {
    const key = `${c.lat.toFixed(2)},${c.lng.toFixed(2)}`
    const p = places.get(key) || { lat: c.lat, lng: c.lng, active: false, countries: new Set() }
    p.active ||= Boolean(c.active)
    if (c.country) p.countries.add(c.country)
    places.set(key, p)
  }
  const sorted = [...places.values()].sort((a, b) => a.active - b.active) // active lines on top
  for (const p of sorted) {
    const pts = arc(p)
    if (!pts) continue
    const line = L.polyline(pts, { ...arcStyle(p, ''), interactive: false, smoothFactor: 1 }).addTo(linksLayer)
    arcs.push({ line, place: p })
  }
  L.marker([HOME.lat, HOME.lng], {
    icon: L.divIcon({ className: '', html: '<div class="home"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
    title: HOME.name,
    zIndexOffset: 1000
  })
    .bindPopup(`<div class="pop"><b>EPIC Lab</b><span>Enns Entomology Museum, University of Missouri, Columbia</span></div>`)
    .addTo(linksLayer)

  map.addLayer(linksLayer)
  map.addLayer(peopleLayer)
  map.addLayer(placesLayer)
  const pts = [...collaborators, ...institutions].map((p) => [p.lat, p.lng])
  map.fitBounds(pts, { padding: [30, 30], maxZoom: 4 })
  setTimeout(() => map.invalidateSize(), 200)
})

onBeforeUnmount(() => map?.remove())

function toggle(key) {
  layers[key] = !layers[key]
  const layer = { people: peopleLayer, places: placesLayer, links: linksLayer }[key]
  if (!map || !layer) return
  layers[key] ? map.addLayer(layer) : map.removeLayer(layer)
}

function focus(item) {
  const m = markerFor.get(item)
  if (!m || !map) return
  const isPerson = collaborators.includes(item)
  if (isPerson && !layers.people) toggle('people')
  if (!isPerson && !layers.places) toggle('places')
  mapEl.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  if (isPerson) peopleLayer.zoomToShowLayer(m, () => m.openPopup())
  else {
    map.setView(m.getLatLng(), Math.max(map.getZoom(), 6))
    m.openPopup()
  }
}
</script>

<style scoped>
:deep(.dot) {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: rgb(21 23 28 / 0.85);
  border: 2px solid #fff;
  box-shadow: 0 0 0 1px rgb(21 23 28 / 0.4);
}
.country.is-on {
  background: var(--color-paper-2);
  font-weight: 600;
}
.country .bar {
  height: 4px;
  border-radius: 2px;
  background: rgb(21 23 28 / 0.25);
}
.country.is-on .bar,
.country:hover .bar {
  background: #8c5e2a;
}
:deep(.home) {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #8c5e2a;
  border: 3px solid #fff;
  box-shadow:
    0 0 0 1px rgb(110 74 34 / 0.6),
    0 0 0 6px rgb(140 94 42 / 0.18);
}
:deep(.sq) {
  width: 14px;
  height: 14px;
  background: #fff;
  border: 3px solid #8c5e2a;
}
:deep(.cl) {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: #15171c;
  color: #fff;
  font: 600 12px/30px Inter, system-ui, sans-serif;
  text-align: center;
  border: 2px solid #fff;
  box-shadow: 0 0 0 1px rgb(21 23 28 / 0.35);
}
:deep(.leaflet-popup-content-wrapper) {
  border-radius: 4px;
  box-shadow: 0 6px 20px rgb(21 23 28 / 0.18);
}
:deep(.pop) {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font: 13px/1.4 Inter, system-ui, sans-serif;
  color: #15171c;
  min-width: 180px;
}
:deep(.pop span) {
  color: #5f636b;
  font-size: 12px;
}
:deep(.pop em) {
  font-style: normal;
  font-size: 11px;
  font-weight: 600;
  color: #6e4a22;
}
:deep(.pop a) {
  color: #6e4a22;
  text-decoration: underline;
}
</style>

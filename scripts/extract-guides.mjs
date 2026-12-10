/**
 * Extraction des guides (missions, personnages, régions) depuis les pages
 * publiques de gta6map.io.
 *
 * USAGE PRIVÉ : sortie dans data/private/, jamais committée.
 *
 *   node scripts/extract-guides.mjs
 */
import { writeFile, mkdir } from 'node:fs/promises'

// Le site est en français : on extrait les textes depuis /fr.
const BASE = 'https://gta6map.io/fr'
const OUT = 'data/private/guides.json'

const strip = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, '<svg/>')
const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x2F;/g, '/')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

async function page(path) {
  const res = await fetch(`${BASE}${path}`, { headers: { 'user-agent': 'Mozilla/5.0' } })
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status}`)
  return strip(await res.text())
}

// ---------------------------------------------------------------- missions
function parseMissions(html) {
  // Chapitres : titre + nombre de missions, puis la liste qui suit.
  const chapters = []
  const markers = [...html.matchAll(/<span class="block text-sm[^"]*">([\s\S]*?)<\/span>([^<]*)<\/h3>/g)]
  for (const m of markers) {
    const label = decode(m[1])
    const title = decode(m[2])
    chapters.push({ label, title, missions: [], start: m.index })
  }

  const missionBlocks = [...html.matchAll(/<div id="([a-z0-9-]+)" class="flex scroll-mt-20[\s\S]*?(?=<div id="|<div class="mt-16|$)/g)]
  for (const block of missionBlocks) {
    const body = block[0]
    const mission = {
      slug: block[1],
      number: body.match(/tabular-nums">(\d+)<\/span>/)?.[1],
      name: body.match(/<h3 class="font-semibold text-lg">([^<]+)<\/h3>/)?.[1],
      teaser: body.match(/text-\[var\(--sunset-hover\)\]">([^<]+)<\/p>/)?.[1],
      description: body.match(/line-clamp-2[^"]*">([^<]+)<\/p>/)?.[1],
      location: body.match(/<dd[^>]*>([^<]+)<a/)?.[1],
      pin: body.match(/href="\/#pin=(-?\d+),(-?\d+)"/)?.slice(1).map(Number),
      person: body.match(/images%2Fmission%2Fpeople%2F([a-z0-9-]+)\.webp/)?.[1],
    }
    if (!mission.name) continue
    mission.name = decode(mission.name)
    mission.teaser = mission.teaser ? decode(mission.teaser) : undefined
    mission.description = mission.description ? decode(mission.description) : undefined
    mission.location = mission.location ? decode(mission.location) : undefined

    // Rattachement au chapitre le plus proche qui précède.
    let owner = chapters[0]
    for (const c of chapters) if (c.start < block.index) owner = c
    if (owner) owner.missions.push(mission)
  }

  return chapters
    .filter((c) => c.missions.length > 0)
    .map(({ label, title, missions }) => ({ label, title, missions }))
}

// ---------------------------------------------------------------- personnages
function parseCharacters(html) {
  const out = []
  for (const chunk of html.split('data-slot="card"').slice(1)) {
    const name = chunk.match(/data-slot="card-title"[^>]*>([^<]+)<\/div>/)?.[1]
    if (!name) continue
    out.push({
      slug: name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, ''),
      name: decode(name),
      image: chunk.match(/images%2Fcharacter%2F([a-z0-9-]+)\.webp/)?.[1],
      role: chunk.match(/data-slot="badge"[^>]*>([\s\S]*?)<\/span>/)?.[1],
      // Les protagonistes utilisent card-content, le reste card-description.
      description: chunk.match(/data-slot="card-(?:description|content)"[^>]*>([\s\S]*?)<\/div>/)?.[1],
    })
  }
  return out
    .map((c) => ({
      ...c,
      role: c.role ? decode(c.role) : undefined,
      description: c.description ? decode(c.description) : undefined,
    }))
    .filter((c) => c.description)
}

// ---------------------------------------------------------------- régions
function parseRegions(html) {
  const out = []
  for (const chunk of html.split('<article>').slice(1)) {
    const body = chunk.split('</article>')[0]
    const name = body.match(/<h2[^>]*>([^<]+)<\/h2>/)?.[1]
    if (!name) continue
    const inspirationDiv = body.match(/<div class="mt-5 flex items-center gap-2[^"]*">([\s\S]*?)<\/div>/)?.[1]
    out.push({
      slug: body.match(/images%2Fregion%2F([a-z0-9-]+)\.webp/)?.[1] ?? '',
      name: decode(name),
      inspiration: inspirationDiv ? decode(inspirationDiv).replace(/^[^:]*:\s*/, '') : undefined,
      description: body.match(/<p class="mt-3 leading-relaxed text-muted-foreground">([^<]+)<\/p>/)?.[1],
      image: body.match(/images%2Fregion%2F([a-z0-9-]+)\.webp/)?.[1],
      screenshot: body.match(/images%2Fregion%2F2026%2F([a-z0-9-]+)\.webp/)?.[1],
      caption: body.match(/<figcaption[^>]*>([^<]+)<\/figcaption>/)?.[1],
    })
  }
  return out.map((r) => ({
    ...r,
    description: r.description ? decode(r.description) : undefined,
    caption: r.caption ? decode(r.caption) : undefined,
  }))
}

// ---------------------------------------------------------------- actus
function parseNews(html) {
  const out = []
  for (const chunk of html.split('<li class="relative">').slice(1)) {
    const body = chunk.split('</li>')[0]
    const date = body.match(/<time[^>]*>([^<]+)<\/time>/)?.[1]
    const title = body.match(/<h2[^>]*>([^<]+)<\/h2>/)?.[1]
    if (!title) continue
    out.push({
      date: date ? decode(date) : undefined,
      title: decode(title),
      body: body.match(/<p[^>]*>([^<]+)<\/p>/)?.[1],
      source: body.match(/href="(https?:\/\/[^"]+)"[^>]*class="[^"]*underline-offset-4/)?.[1],
      sourceLabel: body.match(/<a[^>]*class="[^"]*underline-offset-4[^"]*">([\s\S]*?)<\/a>/)?.[1],
    })
  }
  return out.map((n) => ({
    ...n,
    body: n.body ? decode(n.body) : undefined,
    sourceLabel: n.sourceLabel
      ? decode(n.sourceLabel).replace(/^Source\s*:\s*/i, '')
      : undefined,
  }))
}

// ---------------------------------------------------------------- faq
function parseFaq(html) {
  const section = html.split('id="faq"')[1]
  if (!section) return []
  const body = section.split('</section>')[0]
  const out = []
  for (const m of body.matchAll(/<dt[^>]*>([^<]+)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)) {
    out.push({ q: decode(m[1]), a: decode(m[2]) })
  }
  return out
}

// ---------------------------------------------------------------- exécution
const [missionsHtml, charactersHtml, regionsHtml, newsHtml, homeHtml] = await Promise.all([
  page('/mission'),
  page('/character'),
  page('/region'),
  page('/news'),
  page(''),
])

const guides = {
  chapters: parseMissions(missionsHtml),
  characters: parseCharacters(charactersHtml),
  regions: parseRegions(regionsHtml),
  news: parseNews(newsHtml),
  faq: parseFaq(homeHtml),
  extractedAt: new Date().toISOString(),
}

await mkdir('data/private', { recursive: true })
await writeFile(OUT, JSON.stringify(guides, null, 1))

const missionCount = guides.chapters.reduce((n, c) => n + c.missions.length, 0)
console.log(
  `chapitres ${guides.chapters.length} · missions ${missionCount} · personnages ${guides.characters.length} · régions ${guides.regions.length} · actus ${guides.news.length} · faq ${guides.faq.length}`,
)
console.log(`→ ${OUT}`)

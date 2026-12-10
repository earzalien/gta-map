/**
 * Extraction du catalogue (véhicules, armes, radio) depuis les pages publiques
 * de gta6map.io.
 *
 * USAGE PRIVÉ UNIQUEMENT : ces contenus ne sont pas sous licence. La sortie vit
 * dans data/private/ (gitignoré) et n'est jamais committée.
 *
 *   node scripts/extract-catalog.mjs [vehicles|weapons|radio|all]
 */
import { writeFile, mkdir, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'

const BASE = 'https://gta6map.io'
const OUT = 'data/private/catalog.json'

// ---------------------------------------------------------------- utilitaires
const strip = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, '<svg/>')
const decode = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x2F;/g, '/')
    .trim()

async function fetchPage(path) {
  const res = await fetch(`${BASE}${path}`, { headers: { 'user-agent': 'Mozilla/5.0' } })
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status}`)
  return strip(await res.text())
}

// ---------------------------------------------------------------- véhicules
function parseVehicles(html) {
  const chunks = html.split('group relative flex flex-col overflow-hidden rounded-xl border bg-card')
  const out = []
  for (const chunk of chunks.slice(1)) {
    const link = chunk.match(/href="\/vehicle\/([a-z0-9-]+)">([^<]+)<\/a>/)
    if (!link) continue
    const brand = chunk.match(/uppercase">([^<]+)<\/p>/)?.[1]
    const klass = chunk.match(/text-\[0\.7rem\] text-muted-foreground">([^<]+)<\/span>/)?.[1]
    const real = chunk.match(/text-xs text-muted-foreground" title="([^"]*)"/)?.[1]
    const ratings = {}
    for (const m of chunk.matchAll(
      /truncate text-muted-foreground">([^<]+)<\/span>\s*<span class="ml-auto font-semibold tabular-nums">(\d+)<\/span>/g,
    )) {
      ratings[m[1].toLowerCase().replace(/[^a-z]+/g, '')] = Number(m[2])
    }
    out.push({
      slug: link[1],
      name: decode(link[2]),
      brand: brand ? decode(brand) : '',
      class: klass ? decode(klass) : '',
      real: real ? decode(real) : undefined,
      image: chunk.match(/url=%2Fimages%2Fvehicle%2F([a-z0-9-]+)\.webp/)?.[1],
      ratings,
    })
  }
  return out
}

// ---------------------------------------------------------------- armes
function parseWeapons(html) {
  const chunks = html.split('card-hover group relative flex flex-col overflow-hidden rounded-xl border bg-card')
  const out = []
  for (const chunk of chunks.slice(1)) {
    const link = chunk.match(/href="\/weapon\/([a-z0-9-]+)">([^<]+)<\/a>/)
    if (!link) continue
    const brand = chunk.match(/tracking-wide text-muted-foreground uppercase">([^<]+)<\/span>/)?.[1]
    const klass = chunk.match(/rounded-full border px-2 py-px[^"]*">([^<]+)<\/span>/)?.[1]
    const damage = chunk.match(/text-sm font-semibold text-foreground">([\d.]+)<\/span>\/10/)?.[1]
    out.push({
      slug: link[1],
      name: decode(link[2]),
      brand: brand ? decode(brand) : '',
      class: klass ? decode(klass) : '',
      damage: damage ? Number(damage) : undefined,
      image: chunk.match(/url=%2Fimages%2Fweapon%2F([a-z0-9-]+)\.webp/)?.[1],
    })
  }
  return out
}

// ---------------------------------------------------------------- radio
function parseRadio(html) {
  const stations = []
  // Sommaire : <li><a href="#slug">… <span class="truncate">Nom</span>
  for (const chunk of html.split('<li><a href="#').slice(1)) {
    const slug = chunk.match(/^([a-z0-9-]+)"/)?.[1]
    const name = chunk.match(/<span class="truncate">([^<]+)<\/span>/)?.[1]
    if (slug && name) stations.push({ slug, name: decode(name), tracks: [] })
  }

  for (const station of stations) {
    const after = html.split(`id="${station.slug}"`)[1]
    if (!after) continue
    const body = after.split('</section>')[0]

    station.image = body.match(/url=%2Fimages%2Fradio%2F([a-z0-9-]+)\.webp/)?.[1]
    station.host = body.match(/Hosted by<\/dt>\s*<dd>([^<]+)<\/dd>/)?.[1]
    station.host = station.host ? decode(station.host) : undefined
    station.spotify = body.match(/href="(https:\/\/open\.spotify\.com\/playlist\/[^"]+)"/)?.[1]

    // Un <li class="group/song"> par morceau ; artiste, titre, année et lien
    // YouTube sont optionnels indépendamment.
    for (const li of body.split('<li class="group/song').slice(1)) {
      const block = li.split('</li>')[0]
      const artist = block.match(/block leading-snug break-words">([^<]+)<\/span>/)?.[1]
      if (!artist) continue
      const title = block.match(/block text-sm[^"]*">([^<]+)<\/span>/)?.[1]
      const year = block.match(/tabular-nums">(\d{4})<\/span>/)?.[1]
      const yt = block.match(/href="(https:\/\/www\.youtube\.com\/watch\?v=[^"]+)"/)?.[1]
      // gtadb affiche le titre en premier, l'artiste en second (plus petit).
      station.tracks.push({
        title: decode(artist),
        artist: title ? decode(title) : '',
        year: year ? Number(year) : undefined,
        youtube: yt,
      })
    }
  }
  return stations
}

// ---------------------------------------------------------------- exécution
const what = process.argv[2] ?? 'all'
const catalog = existsSync(OUT)
  ? JSON.parse(await readFile(OUT, 'utf8'))
  : { vehicles: [], weapons: [], stations: [] }

await mkdir('data/private', { recursive: true })

if (what === 'vehicles' || what === 'all') {
  const html = await fetchPage('/vehicle')
  catalog.vehicles = parseVehicles(html)
  console.log(`véhicules : ${catalog.vehicles.length}`)
}

if (what === 'weapons' || what === 'all') {
  const html = await fetchPage('/weapon')
  catalog.weapons = parseWeapons(html)
  console.log(`armes : ${catalog.weapons.length}`)
}

if (what === 'radio' || what === 'all') {
  const html = await fetchPage('/radio')
  catalog.stations = parseRadio(html)
  const total = catalog.stations.reduce((n, s) => n + s.tracks.length, 0)
  console.log(`stations : ${catalog.stations.length} · morceaux : ${total}`)
}

catalog.extractedAt = new Date().toISOString()
await writeFile(OUT, JSON.stringify(catalog, null, 1))
console.log(`→ ${OUT}`)

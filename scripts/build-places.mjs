/**
 * Convertit les landmarks gtadb.org (CC BY 4.0) en jeu de données compact
 * pour la carte.
 *
 *   node scripts/build-places.mjs
 *
 * Source : https://github.com/rolux/gtadb.org — map/data/6/landmarks.json
 * Licence : CC BY 4.0 — "GTA VI Landmarks Data (CC BY 4.0) — https://map.gtadb.org"
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'

const SOURCE_URL =
  'https://raw.githubusercontent.com/rolux/gtadb.org/main/map/data/6/landmarks.json'
const CACHE = '.cache/landmarks.json'
const OUT = 'public/data/places.json'

// Tags qui décrivent un état ou une méta-donnée, pas un type de lieu.
const META = new Set([
  'unconfirmed',
  'demolished',
  'closed',
  'reused',
  'enterable',
  'landmark',
  'construction',
  'public',
])

const isMeta = (t) => META.has(t) || /^(l\d+|@\w+|\/\/)/.test(t)

async function load() {
  if (existsSync(CACHE)) return JSON.parse(await readFile(CACHE, 'utf8'))
  const res = await fetch(SOURCE_URL)
  if (!res.ok) throw new Error(`gtadb: HTTP ${res.status}`)
  const text = await res.text()
  await mkdir('.cache', { recursive: true })
  await writeFile(CACHE, text)
  return JSON.parse(text)
}

const raw = await load()
const places = []
const counts = new Map()

for (const [key, v] of Object.entries(raw)) {
  if (!Array.isArray(v)) continue
  const [name, pos, , realWorld, , , tags] = v
  if (!Array.isArray(pos) || !Number.isFinite(pos[0]) || !Number.isFinite(pos[1])) continue
  if (!name) continue

  const list = Array.isArray(tags) ? tags : []
  const poi = list.find((t) => t.startsWith('#') && !isMeta(t))
  const category = poi ? poi.slice(1) : list.find((t) => !isMeta(t)) || 'building'

  counts.set(category, (counts.get(category) ?? 0) + 1)
  places.push({
    i: key, // identifiant stable ("L1", "L2", …)
    n: name,
    c: category,
    x: Math.round(pos[0] * 100) / 100,
    y: Math.round(pos[1] * 100) / 100,
    r: typeof realWorld === 'string' ? realWorld.slice(0, 140) : undefined,
  })
}

places.sort((a, b) => a.n.localeCompare(b.n))
await mkdir('public/data', { recursive: true })
await writeFile(OUT, JSON.stringify({ source: 'gtadb.org', license: 'CC BY 4.0', places }))

const top = [...counts.entries()].sort((a, b) => b[1] - a[1])
console.log(`${places.length} lieux → ${OUT}`)
console.log(`catégories : ${top.length}`)
console.log(top.slice(0, 25).map(([c, n]) => `${c} ${n}`).join(' · '))

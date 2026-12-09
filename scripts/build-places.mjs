/**
 * Convertit les landmarks gtadb.org (CC BY 4.0) en jeu de données compact
 * pour la carte.
 *
 *   node scripts/build-places.mjs
 *
 * Source : https://github.com/rolux/gtadb.org — map/data/6/landmarks.json
 * Licence : CC BY 4.0 — "GTA VI Landmarks Data (CC BY 4.0) — https://map.gtadb.org"
 *
 * Deux passes de normalisation :
 *  1. catégorie issue des tags gtadb (`#hotel`, `#bank`…) ;
 *  2. sous-typage des bâtiments sans tag, par motif sur le nom.
 * Une catégorie inconnue du référentiel data/categories.json retombe sur `building`.
 */
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'

const SOURCE_URL =
  'https://raw.githubusercontent.com/rolux/gtadb.org/main/map/data/6/landmarks.json'
const CACHE = '.cache/landmarks.json'
const OUT = 'public/data/places.json'

const ref = JSON.parse(await readFile('data/categories.json', 'utf8'))
const KNOWN = new Set(Object.keys(ref.categories))

// Tags qui décrivent un état ou une méta-donnée, pas un type de lieu.
const META = new Set(['unconfirmed', 'demolished', 'closed', 'reused', 'enterable', 'construction'])
const isMeta = (t) => META.has(t) || /^(l\d+|@\w+|\/\/)/.test(t)

/**
 * Sous-typage des bâtiments par leur nom. L'ordre compte : la première règle
 * qui matche gagne. Volontairement conservateur — mieux vaut `building` qu'un
 * faux positif.
 */
const NAME_RULES = [
  [/\b(hotel|motel|inn|suites|lodge|resort|hostel)\b/i, 'hotel'],
  [/\b(bank|credit union|savings|trust)\b/i, 'bank'],
  [/\b(church|chapel|cathedral|temple|synagogue|mosque|parish)\b/i, 'church'],
  [/\b(school|academy|college|university|campus|elementary|high school)\b/i, 'school'],
  [/\b(hospital|medical|clinic|health cent|surgery)\b/i, 'hospital'],
  [/\b(police|sheriff|fire station|courthouse|city hall|town hall)\b/i, 'police'],
  [/\b(stadium|arena|ballpark|amphitheat|speedway)\b/i, 'stadium'],
  [/\b(marina|harbou?r|dock|pier|yacht club)\b/i, 'marina'],
  [/\b(golf|country club)\b/i, 'golf'],
  [/\b(gas|fuel|petrol|service station)\b/i, 'gas'],
  [/\b(restaurant|diner|cafe|coffee|grill|pizza|taqueria|bistro)\b/i, 'restaurant'],
  [/\b(bar|pub|lounge|tavern|cantina)\b/i, 'bar'],
  [/\b(condo|condominium|apartments?|residences?|townhomes?|villas?)\b/i, 'residential'],
  [/\b(warehouse|distribution|depot|factory|plant|refinery|mill)\b/i, 'industrial'],
  [/\b(plaza|mall|shopping cent|strip mall|galleria|marketplace)\b/i, 'retail'],
  [/\b(garage|parking)\b/i, 'garage'],
  [/\b(office|headquarters|hq)\b/i, 'office'],
]

function subType(name) {
  for (const [re, category] of NAME_RULES) if (re.test(name)) return category
  return null
}

// Tags gtadb synonymes ou hors sujet → catégorie canonique.
const ALIASES = {
  clothing: 'clothes',
  jewels: 'jewelry',
  diamonds: 'jewelry',
  curiosities: 'curiosity',
  gtav: 'landmark',
  'point-of-interest': 'landmark',
  cancelled: 'construction',
  dexter: 'landmark',
  badboys: 'retail',
  blimp: 'airbase',
  public: 'government',
  service: 'utilities',
}

function normalise(category) {
  if (!category) return 'building'
  const id = ALIASES[category] ?? category
  return KNOWN.has(id) ? id : 'building'
}

async function load() {
  if (existsSync(CACHE)) return JSON.parse(await readFile(CACHE, 'utf8'))
  const res = await fetch(SOURCE_URL)
  if (!res.ok) throw new Error(`gtadb: HTTP ${res.status}`)
  const text = await res.text()
  await mkdir('.cache', { recursive: true })
  await writeFile(CACHE, text)
  return JSON.parse(text)
}

/**
 * Corrections manuelles, appliquées après la normalisation. Format :
 *   { "L2367": { "c": "bar", "n": "Nom corrigé" }, "perso-1": { "n": "...", "c": "hotel", "x": 0, "y": 0 } }
 * Les entrées dont l'id n'existe pas dans gtadb sont ajoutées (repères maison).
 */
let overrides = {}
if (existsSync('data/overrides.json')) {
  overrides = JSON.parse(await readFile('data/overrides.json', 'utf8'))
}

const raw = await load()
const places = []
const counts = new Map()
const unknown = new Map()
let dropped = 0
let subtyped = 0

for (const [key, v] of Object.entries(raw)) {
  if (!Array.isArray(v)) continue
  const [name, pos, , realWorld, , , tags] = v
  if (!Array.isArray(pos) || !Number.isFinite(pos[0]) || !Number.isFinite(pos[1])) continue
  // « ? » = bâtiment sans nom connu côté gtadb (2 742 entrées) : aucune
  // information à afficher, on les écarte plutôt que d'en faire des points
  // « non typés » qui polluent la recherche et les compteurs.
  if (!name || name.trim().startsWith('?')) {
    dropped++
    continue
  }

  const list = Array.isArray(tags) ? tags : []
  const poi = list.find((t) => t.startsWith('#') && !isMeta(t))
  let category = poi ? poi.slice(1) : list.find((t) => !isMeta(t))

  if (category && !KNOWN.has(category) && !ALIASES[category]) {
    unknown.set(category, (unknown.get(category) ?? 0) + 1)
  }

  if (!category || (!KNOWN.has(category) && !ALIASES[category])) {
    const guess = subType(name)
    if (guess) {
      category = guess
      subtyped++
    }
  }

  category = normalise(category)
  counts.set(category, (counts.get(category) ?? 0) + 1)

  places.push({
    i: key,
    n: name,
    c: category,
    x: Math.round(pos[0] * 100) / 100,
    y: Math.round(pos[1] * 100) / 100,
    r: typeof realWorld === 'string' ? realWorld.slice(0, 140) : undefined,
  })
}

// Application des corrections manuelles.
const known = new Set(places.map((p) => p.i))
let applied = 0
for (const [id, patch] of Object.entries(overrides)) {
  if (id.startsWith('$')) continue
  const target = places.find((p) => p.i === id)
  if (target) {
    Object.assign(target, patch)
    target.c = normalise(target.c)
    applied++
    continue
  }
  if (patch.n && Number.isFinite(patch.x) && Number.isFinite(patch.y)) {
    places.push({
      i: id,
      n: patch.n,
      c: normalise(patch.c),
      x: patch.x,
      y: patch.y,
      r: patch.r,
    })
    applied++
    known.add(id)
  }
}

/**
 * Compléments maison : un fichier JSON par collection dans data/extra/.
 * Format libre (tableau d'objets { i?, n, c, x, y, r? }) — voir
 * scripts/import-extra.mjs qui les produit depuis un export de l'application.
 */
let extraCount = 0
let privateCount = 0

/** data/private/ : jeu externe non licencié, non versionné (voir .gitignore). */
if (existsSync('data/private')) {
  const files = (await readdir('data/private')).filter((f) => f.endsWith('.json'))
  for (const file of files) {
    const parsed = JSON.parse(await readFile(`data/private/${file}`, 'utf8'))
    const list = Array.isArray(parsed) ? parsed : (parsed.places ?? [])
    for (const entry of list) {
      if (!entry || !Number.isFinite(entry.x) || !Number.isFinite(entry.y) || !entry.n) continue
      places.push({
        i: `p-${places.length}`,
        n: entry.n,
        c: normalise(entry.c),
        x: Math.round(entry.x * 100) / 100,
        y: Math.round(entry.y * 100) / 100,
      })
      privateCount++
    }
  }
}

if (existsSync('data/extra')) {
  const files = (await readdir('data/extra')).filter((f) => f.endsWith('.json'))
  for (const file of files) {
    const list = JSON.parse(await readFile(`data/extra/${file}`, 'utf8'))
    if (!Array.isArray(list)) continue
    for (const entry of list) {
      if (!entry || !Number.isFinite(entry.x) || !Number.isFinite(entry.y) || !entry.n) continue
      if (places.some((p) => p.i === entry.i)) continue
      places.push({
        i: entry.i || `x-${file.replace(/\.json$/, '')}-${places.length}`,
        n: entry.n,
        c: normalise(entry.c),
        x: Math.round(entry.x * 100) / 100,
        y: Math.round(entry.y * 100) / 100,
        r: entry.r,
      })
      extraCount++
    }
  }
}

places.sort((a, b) => a.n.localeCompare(b.n))
await mkdir('public/data', { recursive: true })
await writeFile(
  OUT,
  JSON.stringify({
    source: 'gtadb.org',
    license: 'CC BY 4.0',
    generatedAt: new Date().toISOString(),
    places,
  }),
)

const top = [...counts.entries()].sort((a, b) => b[1] - a[1])
const share = ((top.find(([c]) => c === 'building')?.[1] ?? 0) / places.length) * 100

console.log(`${places.length} lieux → ${OUT}`)
console.log(`catégories : ${top.length} · repli building : ${share.toFixed(1)} %`)
console.log(`sous-typés par le nom : ${subtyped} · sans nom (ignorés) : ${dropped}`)
console.log(`corrections manuelles appliquées : ${applied}/${Object.keys(overrides).filter((k) => !k.startsWith('$')).length}`)
console.log(`compléments data/extra : ${extraCount} · data/private : ${privateCount}`)
if (unknown.size > 0) {
  console.log(
    'tags gtadb non référencés (→ building) :',
    [...unknown.entries()].map(([c, n]) => `${c}×${n}`).join(' '),
  )
}
console.log(top.slice(0, 18).map(([c, n]) => `${c} ${n}`).join(' · '))

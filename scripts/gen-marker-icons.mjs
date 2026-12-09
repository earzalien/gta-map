/**
 * Génère un marqueur par catégorie : pastille de la couleur de sa famille +
 * glyphe Phosphor, en WebP 96×96 (48 px CSS en @2x).
 *
 *   node scripts/gen-marker-icons.mjs
 *
 * Source des glyphes : @phosphor-icons/core (MIT). Attribution affichée sur le site.
 * Sortie versionnée dans public/icons/markers/ → aucun réseau au build.
 */
import { readFile, mkdir } from 'node:fs/promises'
import { readFileSync, readdirSync } from 'node:fs'
import sharp from 'sharp'

const ref = JSON.parse(await readFile('data/categories.json', 'utf8'))
const GLYPH_DIR = 'node_modules/@phosphor-icons/core/assets/regular'
const OUT = 'public/icons/markers'
const SIZE = 96
const GLYPH = 42
const FALLBACK = 'map-pin'

const available = new Set(readdirSync(GLYPH_DIR).map((f) => f.replace(/\.svg$/, '')))

function glyphPaths(name) {
  const used = available.has(name) ? name : FALLBACK
  const svg = readFileSync(`${GLYPH_DIR}/${used}.svg`, 'utf8')
  const ds = [...svg.matchAll(/\sd="([^"]+)"/g)].map((m) => m[1])
  if (ds.length === 0) throw new Error(`aucun path dans ${used}.svg`)
  return { used, ds }
}

const scale = GLYPH / 256
const offset = (SIZE - GLYPH) / 2

await mkdir(OUT, { recursive: true })

const missing = new Set()
for (const [id, meta] of Object.entries(ref.categories)) {
  const rail = ref.rails[meta.rail]
  if (!rail) throw new Error(`rail inconnu pour ${id}: ${meta.rail}`)
  // Couleur = section quand elle existe (cartes par ville…), sinon rail.
  const color = meta.section ? (ref.sections[meta.section]?.color ?? rail.color) : rail.color

  const { used, ds } = glyphPaths(meta.icon)
  if (used !== meta.icon) missing.add(meta.icon)

  const glyph = ds
    .map((d) => `<path d="${d}" fill="#ffffff" fill-rule="evenodd"/>`)
    .join('')

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
    <circle cx="48" cy="51" r="39" fill="#000000" fill-opacity="0.28"/>
    <circle cx="48" cy="48" r="38" fill="${color}" stroke="#0b1220" stroke-width="4"/>
    <circle cx="48" cy="48" r="36.5" fill="none" stroke="#ffffff" stroke-opacity="0.75" stroke-width="1.5"/>
    <g transform="translate(${offset},${offset}) scale(${scale})">${glyph}</g>
  </svg>`

  await sharp(Buffer.from(svg)).webp({ quality: 92, alphaQuality: 100 }).toFile(`${OUT}/${id}.webp`)
}

// Icônes de rail : glyphe blanc sur fond transparent (le panneau applique la couleur).
await mkdir(`${OUT}/../rails`, { recursive: true })
for (const [id, rail] of Object.entries(ref.rails ?? {})) {
  const { ds } = glyphPaths(rail.icon)
  const glyph = ds.map((d) => `<path d="${d}" fill="#ffffff" fill-rule="evenodd"/>`).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <g transform="translate(8,8) scale(${48 / 256})">${glyph}</g>
  </svg>`
  await sharp(Buffer.from(svg)).webp({ quality: 92, alphaQuality: 100 }).toFile(`${OUT}/../rails/${id}.webp`)
}

const count = Object.keys(ref.categories).length
console.log(`${count} marqueurs → ${OUT}`)
if (missing.size > 0) console.log(`glyphes introuvables (repli map-pin) : ${[...missing].join(', ')}`)

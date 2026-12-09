/**
 * Convertit un export de l'application (repères personnels) en collection
 * versionnée dans data/extra/.
 *
 *   node scripts/import-extra.mjs ~/Downloads/gta-map-2026-12-09.json
 *   node scripts/import-extra.mjs export.json --file cartes --category collectible-card
 *
 * Entrée : export complet ({ custom: [...] }) ou tableau brut de repères.
 * Déduplication : même nom normalisé à moins de 30 unités.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const input = args.find((a) => !a.startsWith('--'))
if (!input) {
  console.error('usage : node scripts/import-extra.mjs <export.json> [--file nom] [--category id]')
  process.exit(1)
}
const getFlag = (name) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : undefined
}

const targetFile = getFlag('file') ?? path.basename(input).replace(/\.json$/, '')
const forcedCategory = getFlag('category')
const OUT = `data/extra/${targetFile}.json`

const raw = JSON.parse(await readFile(input, 'utf8'))
const incoming = Array.isArray(raw) ? raw : (raw.custom ?? [])

if (!Array.isArray(incoming) || incoming.length === 0) {
  console.error('aucun repère personnel trouvé dans ce fichier')
  process.exit(1)
}

await mkdir('data/extra', { recursive: true })
const existing = existsSync(OUT) ? JSON.parse(await readFile(OUT, 'utf8')) : []

const normalise = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const isDuplicate = (place) =>
  existing.some(
    (e) =>
      normalise(e.n) === normalise(place.n) &&
      Math.hypot(e.x - place.x, e.y - place.y) < 30,
  )

let added = 0
let skipped = 0

for (const entry of incoming) {
  if (!Number.isFinite(entry.x) || !Number.isFinite(entry.y) || !entry.n) {
    skipped++
    continue
  }
  const place = {
    n: entry.n.trim(),
    c: forcedCategory ?? (entry.c === 'custom' ? 'hidden-package' : entry.c) ?? 'hidden-package',
    x: Math.round(entry.x * 100) / 100,
    y: Math.round(entry.y * 100) / 100,
    ...(entry.r ? { r: entry.r } : {}),
  }
  if (isDuplicate(place)) {
    skipped++
    continue
  }
  existing.push(place)
  added++
}

await writeFile(OUT, JSON.stringify(existing, null, 2))

console.log(`${added} repère(s) ajouté(s) → ${OUT}`)
if (skipped > 0) console.log(`${skipped} ignoré(s) (doublon ou incomplet)`)
console.log(`total de la collection : ${existing.length}`)

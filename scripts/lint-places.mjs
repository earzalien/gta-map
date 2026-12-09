/**
 * Contrôle qualité du jeu de données : sort en erreur si le fichier ne peut pas
 * être publié tel quel, et liste les points à revoir.
 *
 *   node scripts/lint-places.mjs
 *
 * Codes de sortie : 0 = OK (avec avertissements éventuels), 1 = erreurs bloquantes.
 */
import { readFile } from 'node:fs/promises'

const HALF = 16384
const ref = JSON.parse(await readFile('data/categories.json', 'utf8'))
const KNOWN = new Set(Object.keys(ref.categories))
const { places } = JSON.parse(await readFile('public/data/places.json', 'utf8'))

const errors = []
const warnings = []

// 1. Identifiants
const seen = new Set()
for (const p of places) {
  if (seen.has(p.i)) errors.push(`identifiant dupliqué : ${p.i}`)
  seen.add(p.i)
}

// 2. Coordonnées
const outOfBounds = places.filter(
  (p) => !Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.x) > HALF || Math.abs(p.y) > HALF,
)
if (outOfBounds.length > 0) {
  errors.push(`${outOfBounds.length} lieu(x) hors du monde (ex. ${outOfBounds[0].i})`)
}

// 3. Catégories inconnues
const unknown = new Set(places.filter((p) => !KNOWN.has(p.c)).map((p) => p.c))
for (const c of unknown) errors.push(`catégorie hors référentiel : ${c}`)

// 4. Noms
const nameless = places.filter((p) => !p.n || p.n.trim().length < 2)
if (nameless.length > 0) warnings.push(`${nameless.length} lieu(x) sans nom exploitable`)

// 5. Doublons proches (même nom normalisé, à moins de 8 unités)
const normalise = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const buckets = new Map()
for (const p of places) {
  const key = normalise(p.n)
  const list = buckets.get(key) ?? []
  list.push(p)
  buckets.set(key, list)
}

let duplicatePairs = 0
for (const [name, list] of buckets) {
  if (list.length < 2) continue
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]
      const b = list[j]
      if (Math.hypot(a.x - b.x, a.y - b.y) < 8) {
        duplicatePairs++
        if (duplicatePairs <= 8) {
          warnings.push(`doublon probable « ${name} » : ${a.i} / ${b.i} (${a.c})`)
        }
      }
    }
  }
}
if (duplicatePairs > 8) warnings.push(`… et ${duplicatePairs - 8} autres paires très proches`)

// 6. Répartition
const counts = new Map()
for (const p of places) counts.set(p.c, (counts.get(p.c) ?? 0) + 1)
const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1])
const buildingShare = ((counts.get('building') ?? 0) / places.length) * 100

console.log(`\n${places.length} lieux · ${counts.size} catégories`)
console.log(`repli « Non typés » : ${buildingShare.toFixed(1)} %`)
console.log(
  `top 10 : ${sorted.slice(0, 10).map(([c, n]) => `${c} ${n}`).join(' · ')}`,
)
console.log(`doublons probables : ${duplicatePairs}`)

if (warnings.length > 0) {
  console.log(`\n${warnings.length} avertissement(s) :`)
  for (const w of warnings) console.log(`  · ${w}`)
}
if (errors.length > 0) {
  console.log(`\n${errors.length} erreur(s) :`)
  for (const e of errors) console.log(`  ✗ ${e}`)
  process.exit(1)
}
console.log('\nOK')

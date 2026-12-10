/**
 * Prépare le catalogue pour l'application : images redimensionnées et JSON
 * public.
 *
 *   node scripts/build-catalog.mjs
 *
 * Entrée  : data/private/catalog.json (extrait par extract-catalog.mjs)
 * Sorties : public/photos/{vehicles,weapons,radio}/*.webp  (gitignoré)
 *           public/data/catalog.json                        (gitignoré)
 */
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import sharp from 'sharp'

const SRC = 'data/private/catalog.json'
const OUT_JSON = 'public/data/catalog.json'
const PHOTOS = 'public/photos'

const KINDS = {
  vehicles: { dir: 'vehicle', out: 'vehicles', width: 520, quality: 78 },
  weapons: { dir: 'weapon', out: 'weapons', width: 360, quality: 78 },
  stations: { dir: 'radio', out: 'radio', width: 160, quality: 80 },
}

// En CI, l'extraction n'existe pas (non versionnée) : on publie un catalogue vide
// plutôt que de casser le build. Sur le VPS et en local, le fichier est présent.
if (!existsSync(SRC)) {
  await mkdir('public/data', { recursive: true })
  await writeFile(
    OUT_JSON,
    JSON.stringify({ generatedAt: new Date().toISOString(), vehicles: [], weapons: [], stations: [] }),
  )
  console.log('data/private/catalog.json absent : catalogue vide publié (normal en CI)')
  process.exit(0)
}

const catalog = JSON.parse(await readFile(SRC, 'utf8'))

async function ensureImage(kind, slug) {
  const conf = KINDS[kind]
  const target = `${PHOTOS}/${conf.out}/${slug}.webp`
  if (existsSync(target)) return true
  const url = `https://gta6map.io/images/${conf.dir}/${slug}.webp`
  try {
    const res = await fetch(url)
    if (!res.ok) return false
    const buf = Buffer.from(await res.arrayBuffer())
    await sharp(buf)
      .resize({ width: conf.width, withoutEnlargement: true })
      .webp({ quality: conf.quality })
      .toFile(target)
    return true
  } catch {
    return false
  }
}

for (const conf of Object.values(KINDS)) await mkdir(`${PHOTOS}/${conf.out}`, { recursive: true })

const jobs = []
for (const list of [catalog.vehicles, catalog.weapons, catalog.stations]) {
  const kind = list === catalog.vehicles ? 'vehicles' : list === catalog.weapons ? 'weapons' : 'stations'
  for (const item of list) jobs.push({ kind, slug: item.image ?? item.slug })
}

// En image Docker, les vignettes sont servies par nginx depuis l'hôte : inutile
// de les retélécharger (CATALOG_SKIP_IMAGES=1).
const skipImages = process.env.CATALOG_SKIP_IMAGES === '1'
let done = 0
let failed = 0
const queue = skipImages ? [] : [...jobs]
const worker = async () => {
  for (;;) {
    const job = queue.shift()
    if (!job) return
    const ok = await ensureImage(job.kind, job.slug)
    if (ok) done++
    else failed++
  }
}
await Promise.all(Array.from({ length: 6 }, worker))

await writeFile(
  OUT_JSON,
  JSON.stringify({
    generatedAt: new Date().toISOString(),
    vehicles: catalog.vehicles,
    weapons: catalog.weapons,
    stations: catalog.stations,
  }),
)

const size = (await stat(OUT_JSON)).size
console.log(
  skipImages
    ? `images : ignorées (CATALOG_SKIP_IMAGES=1, ${jobs.length} attendues côté nginx)`
    : `images : ${done} prêtes, ${failed} manquantes`,
)
console.log(`→ ${OUT_JSON} (${(size / 1024).toFixed(0)} Ko)`)

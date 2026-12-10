/**
 * Prépare les guides pour l'application : vignettes + JSON public.
 *
 *   node scripts/build-guides.mjs
 *
 * Entrée  : data/private/guides.json (extract-guides.mjs)
 * Sorties : public/photos/{characters,regions}/*.webp
 *           public/data/guides.json
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import sharp from 'sharp'

const SRC = 'data/private/guides.json'
const OUT_JSON = 'public/data/guides.json'
const PHOTOS = 'public/photos'

if (!existsSync(SRC)) {
  await mkdir('public/data', { recursive: true })
  await writeFile(
    OUT_JSON,
    JSON.stringify({ generatedAt: new Date().toISOString(), chapters: [], characters: [], regions: [] }),
  )
  console.log('data/private/guides.json absent : guides vides publiés (normal en CI)')
  process.exit(0)
}

const guides = JSON.parse(await readFile(SRC, 'utf8'))
const skipImages = process.env.CATALOG_SKIP_IMAGES === '1'

const JOBS = [
  { out: 'characters', dir: 'character', field: 'image', width: 480 },
  { out: 'regions', dir: 'region', field: 'image', width: 1200 },
  { out: 'regions', dir: 'region/2026', field: 'screenshot', width: 1200 },
]
const JOBS2 = { out: 'characters', dir: 'mission/people', field: 'person', width: 320 }
const CHAPTERS = { out: 'missions', dir: 'mission', width: 1200 }

for (const job of [...JOBS, JOBS2, CHAPTERS]) await mkdir(`${PHOTOS}/${job.out}`, { recursive: true })

async function fetchImage(out, dir, slug, width) {
  const target = `${PHOTOS}/${out}/${slug}.webp`
  if (existsSync(target)) return true
  try {
    const res = await fetch(`https://gta6map.io/images/${dir}/${slug}.webp`)
    if (!res.ok) return false
    await sharp(Buffer.from(await res.arrayBuffer()))
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(target)
    return true
  } catch {
    return false
  }
}

let ok = 0
let ko = 0

if (!skipImages) {
  for (const job of JOBS) {
    for (const item of guides[job.out === 'characters' ? 'characters' : 'regions']) {
      const slug = item[job.field]
      if (!slug) continue
      const done = await fetchImage(job.out, job.dir, slug, job.width)
      if (done) ok++
      else ko++
    }
  }
  // Bandeaux de chapitre
  for (let i = 1; i <= guides.chapters.length; i++) {
    const done = await fetchImage(CHAPTERS.out, CHAPTERS.dir, `chapter-${i}`, CHAPTERS.width)
    if (done) ok++
    else ko++
  }

  // Portraits des missions (réutilisés entre plusieurs missions)
  const people = new Set(
    guides.chapters.flatMap((c) => c.missions.map((m) => m.person).filter(Boolean)),
  )
  for (const slug of people) {
    const done2 = await fetchImage(JOBS2.out, JOBS2.dir, slug, JOBS2.width)
    if (done2) ok++
    else ko++
  }
}

await writeFile(
  OUT_JSON,
  JSON.stringify({
    generatedAt: new Date().toISOString(),
    chapters: guides.chapters,
    characters: guides.characters,
    regions: guides.regions,
    news: guides.news ?? [],
    faq: guides.faq ?? [],
  }),
)

console.log(
  skipImages
    ? 'images : ignorées (CATALOG_SKIP_IMAGES=1)'
    : `images : ${ok} prêtes, ${ko} manquantes`,
)
console.log(`→ ${OUT_JSON}`)

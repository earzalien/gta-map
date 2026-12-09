/**
 * Génère deux tailles de vignettes depuis le dépôt gtadb.org (CC BY 4.0) :
 *
 *   public/photos/thumb/<id>,ig.webp   480 px  → grille de la fiche
 *   public/photos/full/<id>,ig.webp   1280 px  → lightbox
 *
 *   node scripts/build-photos.mjs [dossier-source]
 *
 * Les sources vont de 81 px à 4 508 px de large : on ne fait jamais d'agrandissement
 * (withoutEnlargement), et la version « full » est ignorée si la source est plus petite
 * que la vignette — dans ce cas la lightbox retombe sur la vignette.
 */
import { readdir, mkdir, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const SOURCE = process.argv[2] ?? '../gtadb-photos/map/photos/6'
const OUT = 'public/photos'

const SIZES = [
  { dir: 'thumb', width: 480, quality: 78 },
  { dir: 'full', width: 1280, quality: 80 },
]

if (!existsSync(SOURCE)) {
  console.error(`source introuvable : ${SOURCE}`)
  console.error('git clone --filter=blob:none --no-checkout https://github.com/rolux/gtadb.org ../gtadb-photos')
  console.error('cd ../gtadb-photos && git sparse-checkout set --no-cone "/map/photos/6/*" && git checkout')
  process.exit(1)
}

for (const size of SIZES) await mkdir(`${OUT}/${size.dir}`, { recursive: true })

const files = (await readdir(SOURCE)).filter((f) => f.endsWith('.jpg'))
const queue = [...files]
const totals = Object.fromEntries(SIZES.map((s) => [s.dir, 0]))

const worker = async () => {
  for (;;) {
    const file = queue.shift()
    if (!file) return
    const src = path.join(SOURCE, file)
    const srcStat = await stat(src)
    const base = file.replace(/\.jpg$/, '.webp')

    for (const size of SIZES) {
      const target = path.join(OUT, size.dir, base)
      if (existsSync(target) && (await stat(target)).mtimeMs >= srcStat.mtimeMs) continue
      try {
        const info = await sharp(src)
          .rotate()
          .resize({ width: size.width, withoutEnlargement: true })
          .webp({ quality: size.quality })
          .toFile(target)
        totals[size.dir] += info.size
      } catch {
        /* image illisible : la fiche masquera la photo */
      }
    }
  }
}

await Promise.all(Array.from({ length: 6 }, worker))

console.log(`${files.length} sources traitées`)
for (const size of SIZES) {
  console.log(
    `  ${size.dir.padEnd(6)} ${size.width}px → ${(totals[size.dir] / 1e6).toFixed(1)} Mo`,
  )
}

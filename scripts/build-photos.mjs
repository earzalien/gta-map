/**
 * Génère les vignettes de comparaison « en jeu / réalité » depuis le dépôt
 * gtadb.org (CC BY 4.0).
 *
 *   node scripts/build-photos.mjs [dossier-source] [largeur]
 *
 * Source attendue : <source>/L<id>,ig.jpg et L<id>,rl.jpg (photos/6 du dépôt).
 * Sortie : public/photos/<id>,ig.webp — non versionnée, exclue de l'image Docker,
 * servie par nginx en production (voir deploy/tiles.conf).
 */
import { readdir, mkdir, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const SOURCE = process.argv[2] ?? '../gtadb-photos/map/photos/6'
const WIDTH = Number(process.argv[3] ?? 480)
const OUT = 'public/photos'
const QUALITY = 78

if (!existsSync(SOURCE)) {
  console.error(`source introuvable : ${SOURCE}`)
  console.error('git clone --filter=blob:none --no-checkout https://github.com/rolux/gtadb.org')
  console.error('cd gtadb.org && git sparse-checkout set --no-cone "/map/photos/6/*" && git checkout')
  process.exit(1)
}

await mkdir(OUT, { recursive: true })

const files = (await readdir(SOURCE)).filter((f) => f.endsWith('.jpg'))
let done = 0
let skipped = 0
let bytes = 0

const queue = [...files]
const worker = async () => {
  for (;;) {
    const file = queue.shift()
    if (!file) return
    const target = path.join(OUT, file.replace(/\.jpg$/, '.webp'))
    try {
      const src = path.join(SOURCE, file)
      const srcStat = await stat(src)
      // Rien à faire si la vignette est plus récente que la source.
      if (existsSync(target) && (await stat(target)).mtimeMs >= srcStat.mtimeMs) {
        skipped++
        continue
      }
      const info = await sharp(src)
        .rotate()
        .resize({ width: WIDTH, withoutEnlargement: true })
        .webp({ quality: QUALITY })
        .toFile(target)
      bytes += info.size
      done++
      if (done % 250 === 0) console.log(`  ${done}/${files.length}…`)
    } catch {
      skipped++
    }
  }
}

await Promise.all(Array.from({ length: 6 }, worker))

console.log(`${done} vignettes générées, ${skipped} ignorées → ${OUT}`)
console.log(`poids ajouté : ${(bytes / 1e6).toFixed(1)} Mo (${WIDTH} px, WebP q${QUALITY})`)

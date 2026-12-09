/**
 * Vérifie le calage des lieux sur les tuiles, sans navigateur :
 * assemble un niveau de zoom, dessine un point rouge à la position calculée
 * de chaque lieu, et écrit le résultat dans .cache/calibration.png.
 *
 *   node scripts/verify-calibration.mjs [zoom]
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import jpeg from 'jpeg-js'
import { PNG } from 'pngjs'

const Z = Number(process.argv[2] ?? 1)
const HALF = 16384
const TILE = 256
const PER_SIDE = 4 * 2 ** Z
const TILE_UNITS = (HALF * 2) / PER_SIDE
const RES = TILE_UNITS / TILE
const WATER = [47, 144, 176]

const { places } = JSON.parse(await readFile('public/data/places.json', 'utf8'))
const size = PER_SIDE * TILE
const png = new PNG({ width: size, height: size })

// Fond = couleur de la mer.
for (let i = 0; i < png.data.length; i += 4) {
  png.data[i] = WATER[0]
  png.data[i + 1] = WATER[1]
  png.data[i + 2] = WATER[2]
  png.data[i + 3] = 255
}

let drawn = 0
for (let y = 0; y < PER_SIDE; y++) {
  for (let x = 0; x < PER_SIDE; x++) {
    const file = `public/tiles/${Z}/${Z},${y},${x}.jpg`
    if (!existsSync(file)) continue
    const img = jpeg.decode(await readFile(file), { useTArray: true })
    if (img.width !== TILE || img.height !== TILE) continue
    for (let py = 0; py < TILE; py++) {
      for (let px = 0; px < TILE; px++) {
        const src = (py * TILE + px) * 4
        const dst = ((y * TILE + py) * size + (x * TILE + px)) * 4
        png.data[dst] = img.data[src]
        png.data[dst + 1] = img.data[src + 1]
        png.data[dst + 2] = img.data[src + 2]
        png.data[dst + 3] = 255
      }
    }
    drawn++
  }
}

const dot = (cx, cy, color) => {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const x = Math.round(cx) + dx
      const y = Math.round(cy) + dy
      if (x < 0 || y < 0 || x >= size || y >= size) continue
      const i = (y * size + x) * 4
      png.data[i] = color[0]
      png.data[i + 1] = color[1]
      png.data[i + 2] = color[2]
    }
  }
}

for (const p of places) {
  const px = (p.x + HALF) / RES
  const py = (HALF - p.y) / RES
  dot(px, py, [255, 40, 40])
}

await mkdir('.cache', { recursive: true })
await writeFile('.cache/calibration.png', PNG.sync.write(png))
console.log(
  `z${Z} — ${drawn} tuiles assemblées, ${places.length} points, ${RES} u/px → .cache/calibration.png (${size}×${size})`,
)

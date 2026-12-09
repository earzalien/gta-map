/**
 * Génère les icônes PWA (aucune dépendance graphique, rendu supersamplé).
 *
 *   node scripts/gen-icons.mjs
 */
import { writeFile, mkdir } from 'node:fs/promises'
import { PNG } from 'pngjs'

const BG = [11, 18, 32]
const ORANGE = [249, 115, 22]

/** Rendu à 4× puis réduction : anti-aliasing correct. */
const SS = 4

function inCircle(x, y, cx, cy, r) {
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r
}

function inTriangle(x, y, ax, ay, bx, by, cx, cy) {
  const d1 = (x - bx) * (ay - by) - (ax - bx) * (y - by)
  const d2 = (x - cx) * (by - cy) - (bx - cx) * (y - cy)
  const d3 = (x - ax) * (cy - ay) - (cx - ax) * (y - ay)
  const neg = d1 < 0 || d2 < 0 || d3 < 0
  const pos = d1 > 0 || d2 > 0 || d3 > 0
  return !(neg && pos)
}

function draw(size, { padding = 0 } = {}) {
  const big = size * SS
  const png = new PNG({ width: big, height: big })

  const s = (v) => v * big
  const cx = s(0.5)
  const cy = s(0.44)
  const r = s(0.21 - padding * 0.5)
  const hole = s(0.082)
  const tailW = s(0.125 - padding * 0.3)
  const tailY = s(0.80 - padding * 0.6)
  const headY = s(0.55)

  for (let y = 0; y < big; y++) {
    for (let x = 0; x < big; x++) {
      const i = (y * big + x) * 4
      let color = BG

      const head = inCircle(x, y, cx, cy, r) && !inCircle(x, y, cx, cy, hole)
      const tail =
        inTriangle(x, y, cx - tailW, headY, cx + tailW, headY, cx, tailY) &&
        !inCircle(x, y, cx, cy, hole)
      if (head || tail) color = ORANGE

      png.data[i] = color[0]
      png.data[i + 1] = color[1]
      png.data[i + 2] = color[2]
      png.data[i + 3] = 255
    }
  }

  // Réduction SS× (moyenne de blocs).
  const out = new PNG({ width: size, height: size })
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r0 = 0
      let g0 = 0
      let b0 = 0
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          const i = ((y * SS + dy) * big + (x * SS + dx)) * 4
          r0 += png.data[i]
          g0 += png.data[i + 1]
          b0 += png.data[i + 2]
        }
      }
      const n = SS * SS
      const o = (y * size + x) * 4
      out.data[o] = r0 / n
      out.data[o + 1] = g0 / n
      out.data[o + 2] = b0 / n
      out.data[o + 3] = 255
    }
  }
  return PNG.sync.write(out)
}

await mkdir('public/icons', { recursive: true })
await mkdir('src/app', { recursive: true })

const targets = [
  // PWA (manifeste)
  ['public/icons/icon-192.png', 192, {}],
  ['public/icons/icon-512.png', 512, {}],
  // Maskable : l'icône doit tenir dans un cercle de sécurité (~80 %).
  ['public/icons/icon-maskable-512.png', 512, { padding: 0.55 }],
  // Favicon d'onglet et icône iOS, servies par les conventions de l'App Router.
  ['src/app/icon.png', 256, {}],
  ['src/app/apple-icon.png', 180, {}],
]

for (const [path, size, opts] of targets) {
  await writeFile(path, draw(size, opts))
  console.log(`${path} — ${size}×${size}`)
}

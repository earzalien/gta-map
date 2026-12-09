/**
 * Extraction des marqueurs publiés dans le bundle JavaScript de gta6map.io.
 *
 * USAGE PRIVÉ UNIQUEMENT. Ces données ne sont pas sous licence : elles sont
 * extraites pour un usage personnel et ne doivent pas être redistribuées ni
 * committées. La sortie vit dans data/private/ (gitignoré + exclu de Docker).
 *
 *   node scripts/extract-external.mjs [url-du-chunk]
 *
 * Sans argument, le script détecte le chunk contenant les marqueurs.
 */
import { writeFile, mkdir } from 'node:fs/promises'

const SITE = 'https://gta6map.io/fr'
const OUT = 'data/private/gta6map-external.json'

/** Extrait les objets JSON `{"id":…,"name":…,"category":…,"x":…,"y":…}`. */
function extractObjects(src) {
  const out = []
  let i = 0
  while ((i = src.indexOf('{"id":"', i)) !== -1) {
    let depth = 0
    let inString = false
    let escaped = false
    let end = -1
    for (let j = i; j < src.length; j++) {
      const ch = src[j]
      if (inString) {
        if (escaped) escaped = false
        else if (ch === '\\') escaped = true
        else if (ch === '"') inString = false
        continue
      }
      if (ch === '"') inString = true
      else if (ch === '{') depth++
      else if (ch === '}') {
        depth--
        if (depth === 0) {
          end = j + 1
          break
        }
      }
    }
    if (end === -1) break
    const slice = src.slice(i, end)
    try {
      const obj = JSON.parse(slice)
      if (obj.id && obj.name && obj.category && Number.isFinite(obj.x) && Number.isFinite(obj.y)) {
        out.push(obj)
      }
    } catch {
      /* objet incomplet : on ignore */
    }
    i = end
  }
  return out
}

async function findChunk(url) {
  if (url) return url
  const html = await fetch(SITE).then((r) => r.text())
  const chunks = [...new Set(html.match(/\/_next\/static\/chunks\/[a-z0-9_-]+\.js/g) ?? [])]
  for (const chunk of chunks) {
    const body = await fetch(`https://gta6map.io${chunk}`).then((r) => r.text())
    if (body.includes('"category":"')) return `https://gta6map.io${chunk}`
  }
  throw new Error('aucun chunk contenant des marqueurs trouvé')
}

const chunkUrl = await findChunk(process.argv[2])
const source = await fetch(chunkUrl).then((r) => r.text())
const markers = extractObjects(source)

const places = markers.map((m) => ({
  n: m.name,
  c: m.category,
  x: m.x,
  y: m.y,
}))

await mkdir('data/private', { recursive: true })
await writeFile(
  OUT,
  JSON.stringify(
    {
      provenance: 'gta6map.io — extraction du bundle public, usage personnel',
      extractedAt: new Date().toISOString(),
      chunk: chunkUrl,
      count: places.length,
      places,
    },
    null,
    1,
  ),
)

const counts = new Map()
for (const p of places) counts.set(p.c, (counts.get(p.c) ?? 0) + 1)

console.log(`${places.length} marqueurs → ${OUT}`)
console.log(`${counts.size} catégories :`)
console.log(
  [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([c, n]) => `  ${c} ${n}`)
    .join('\n'),
)

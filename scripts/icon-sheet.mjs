import sharp from 'sharp'
import { readdirSync } from 'node:fs'

const dir = 'public/icons/markers'
const files = readdirSync(dir).sort()
const COLS = 13
const CELL = 72
const PAD = 6
const rows = Math.ceil(files.length / COLS)
const W = COLS * (CELL + PAD)
const H = rows * (CELL + PAD)

const tiles = await Promise.all(
  files.map(async (f, i) => ({
    input: await sharp(`${dir}/${f}`).resize(CELL, CELL).png().toBuffer(),
    left: PAD + (i % COLS) * (CELL + PAD),
    top: PAD + Math.floor(i / COLS) * (CELL + PAD),
  })),
)

await sharp({ create: { width: W, height: H, channels: 4, background: '#0b1220' } })
  .composite(tiles)
  .png()
  .toFile('.cache/iconsheet.png')

console.log('ok', W, H, files.length)

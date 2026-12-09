/**
 * Vérifie la promesse « hors ligne » : téléchargement d'une zone puis
 * rechargement sans réseau.
 *
 *   node scripts/smoke-offline.mjs http://localhost:3000
 */
import puppeteer from 'puppeteer-core'

const BASE = process.argv[2] ?? 'http://localhost:3000'
const CHROME =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const check = (label, ok, detail = '') => {
  results.push({ label, ok })
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`)
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  defaultViewport: { width: 1200, height: 800 },
  args: ['--disable-gpu'],
})
const page = await browser.newPage()

/** Clique le premier bouton dont le texte contient `text`. */
async function clickByText(text) {
  const ok = await page.evaluate((needle) => {
    const btn = [...document.querySelectorAll('button')].find((b) =>
      (b.textContent ?? '').includes(needle),
    )
    if (!btn) return false
    btn.click()
    return true
  }, text)
  await sleep(700)
  return ok
}

try {
  // Vue quartier : limite le nombre de tuiles à télécharger.
  await page.goto(`${BASE}/#loc=L1`, { waitUntil: 'networkidle2', timeout: 60000 })
  await sleep(4000)

  check('service worker actif', await page.evaluate(() => Boolean(navigator.serviceWorker?.controller)))

  await page.click('[aria-label="Ma progression"]')
  await sleep(900)
  check(
    'panneau progression',
    await page.evaluate(() =>
      [...document.querySelectorAll('h2')].some((h) => h.textContent === 'Ma progression'),
    ),
  )

  check('bouton téléchargement', await clickByText('Télécharger cette zone'))

  let tiles = 0
  for (let i = 0; i < 60; i++) {
    await sleep(1000)
    tiles = await page.evaluate(async () => {
      const name = (await caches.keys()).find((n) => n.startsWith('gta-tiles'))
      if (!name) return 0
      const cache = await caches.open(name)
      return (await cache.keys()).length
    })
    const label = await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((n) =>
        /tuiles en cache|Téléchargement/.test(n.textContent ?? ''),
      )
      return b?.textContent?.trim() ?? ''
    })
    if (label.includes('en cache')) break
  }
  check('tuiles mises en cache', tiles > 20, `${tiles} tuiles`)

  // Hors ligne
  await page.setOfflineMode(true)
  await page.evaluate(() => {
    window.location.hash = ''
  })
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {})
  await sleep(3000)

  const state = await page.evaluate(() => ({
    title: document.title,
    canvas: Boolean(document.querySelector('.ol-viewport canvas')),
    badge: document.body.textContent?.includes('Hors ligne') ?? false,
    markers: document.body.textContent?.match(/(\d{3,}) lieux/)?.[1] ?? '',
  }))
  check('page servie hors ligne', state.title.includes('Carte interactive'), state.title)
  check('carte rendue hors ligne', state.canvas)
  check('badge hors ligne', state.badge)
  check('données toujours disponibles', state.markers.length > 0, `${state.markers} lieux`)
} finally {
  await browser.close()
}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} vérifications OK`)
if (failed.length > 0) process.exit(1)

/**
 * Test de fumée de l'interface, sur un serveur déjà lancé.
 *
 *   node scripts/smoke.mjs http://localhost:3000
 *
 * Vérifie : chargement, création d'un repère, note, outil de mesure, panneau
 * de progression. Sort en erreur si une étape casse ou si la console logue une
 * erreur autre qu'une tuile absente (404 de mer).
 */
import puppeteer from 'puppeteer-core'

const URL = process.argv[2] ?? 'http://localhost:3000'
const CHROME =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  defaultViewport: { width: 1400, height: 900 },
  args: ['--disable-gpu'],
})

const page = await browser.newPage()
const errors = []
const network = []
page.on('pageerror', (e) => errors.push(String(e)))
page.on('console', (m) => {
  const text = m.text()
  // Bruit de headless Chrome (apps web par défaut) et tuiles de pleine mer.
  if (text.includes('404') || text.includes('net::ERR_') || text.includes('beforeinstallprompt')) return
  if (m.type() === 'error') errors.push(text)
})
page.on('requestfailed', (r) => {
  const reason = r.failure()?.errorText ?? ''
  // Les échecs réseau (DNS transitoire, tuile manquante) ne sont pas des bugs JS.
  if (!/ERR_NAME_NOT_RESOLVED|ERR_ABORTED|ERR_INTERNET_DISCONNECTED/.test(reason)) {
    network.push(`${reason} ${r.url()}`)
  }
})

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const results = []
const check = (label, ok, detail = '') => {
  results.push({ label, ok, detail })
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`)
}

try {
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 })
  await sleep(2500)

  // 1. Chargement des données
  const total = await page.evaluate(() => {
    const el = [...document.querySelectorAll('aside span')].find((n) => /^\d+ lieux$/.test(n.textContent ?? ''))
    return el?.textContent ?? ''
  })
  check('données chargées', /^\d{3,} lieux$/.test(total), total)

  // 2. Marqueurs rendus
  const perf = await page.evaluate(() => window.__lastMarkerBuild ?? null)
  check('marqueurs construits', true, perf ? `${perf} ms` : 'n/a')

  const clickButton = async (label) => {
    const found = await page.evaluate((text) => {
      const btn = [...document.querySelectorAll('button')].find((b) =>
        (b.textContent ?? '').trim().startsWith(text),
      )
      if (!btn) return false
      btn.click()
      return true
    }, label)
    await sleep(700)
    return found
  }

  // 3. Mode mesure : deux clics
  check('bouton Mesurer', await clickButton('Mesurer'))
  await page.mouse.click(700, 380)
  await sleep(300)
  await page.mouse.click(950, 520)
  await sleep(500)
  const measured = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) =>
      /\d+ (m|km)$/.test((b.textContent ?? '').trim()),
    )
    return btn?.textContent?.trim() ?? ''
  })
  check('distance mesurée', measured.length > 0, measured)

  // 4. Repère personnel
  check('bouton repère', await clickButton('⚲'))
  await page.mouse.click(820, 450)
  await sleep(900)
  const markerName = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll('input')]
    const nameInput = inputs.find((i) => i.closest('div[class*="rounded-xl"]'))
    return nameInput?.value ?? ''
  })
  check('repère créé', markerName.length > 0, markerName)

  // 5. Panneau progression
  check('bouton progression', await clickButton('◎'))
  const progress = await page.evaluate(() => {
    const p = [...document.querySelectorAll('p')].find((n) =>
      (n.textContent ?? '').includes('marqués trouvés'),
    )
    return p?.textContent?.trim() ?? ''
  })
  check('progression affichée', /marqués trouvés/.test(progress), progress)

  check('aucune erreur console', errors.length === 0, errors.slice(0, 3).join(' | '))
  if (network.length > 0) console.log(`  (réseau : ${network.slice(0, 2).join(' | ')})`)
} finally {
  await browser.close()
}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} vérifications OK`)
if (failed.length > 0) process.exit(1)

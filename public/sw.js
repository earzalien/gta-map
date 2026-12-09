/**
 * Service worker de la carte GTA.
 *
 * Stratégies :
 *  - navigation  : réseau d'abord, puis cache, puis page hors ligne
 *  - /data/*.json: stale-while-revalidate
 *  - /_next/static : cache d'abord (fichiers hachés, immuables)
 *  - tuiles        : cache d'abord, avec plafond (borne l'espace disque)
 *  - reste         : réseau, repli sur le cache
 */

const VERSION = 'v1'
const SHELL = `gta-shell-${VERSION}`
const DATA = `gta-data-${VERSION}`
const ASSETS = `gta-assets-${VERSION}`
const TILES = `gta-tiles-${VERSION}`

/** Nombre de tuiles conservées (~256 px JPEG, ~40 Ko chacune). */
const MAX_TILES = 2500

const SHELL_URLS = ['/', '/offline.html', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL)
      await Promise.all(
        SHELL_URLS.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => {})),
      )
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL, DATA, ASSETS, TILES])
      const names = await caches.keys()
      await Promise.all(names.map((name) => (keep.has(name) ? null : caches.delete(name))))
      await self.clients.claim()
    })(),
  )
})

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName)
  const keys = await cache.keys()
  if (keys.length <= max) return
  await Promise.all(keys.slice(0, keys.length - max).map((key) => cache.delete(key)))
}

function isTile(url) {
  return (
    /\.(jpe?g|png|webp)$/i.test(url.pathname) &&
    (url.pathname.startsWith('/tiles/') || /(^|\.)tile\./.test(url.hostname))
  )
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  const sameOrigin = url.origin === self.location.origin

  // Navigation : réseau d'abord, cache ensuite, page hors ligne en dernier.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request)
          const cache = await caches.open(SHELL)
          cache.put('/', fresh.clone())
          return fresh
        } catch {
          const cache = await caches.open(SHELL)
          return (
            (await cache.match('/')) ||
            (await cache.match('/offline.html')) ||
            new Response('Hors ligne', { status: 503, headers: { 'Content-Type': 'text/plain' } })
          )
        }
      })(),
    )
    return
  }

  // Tuiles : cache d'abord.
  if (isTile(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(TILES)
        const hit = await cache.match(request)
        if (hit) return hit
        try {
          const fresh = await fetch(request)
          if (fresh.ok || fresh.type === 'opaque') {
            await cache.put(request, fresh.clone())
            await trim(TILES, MAX_TILES)
          }
          return fresh
        } catch {
          return new Response('', { status: 504 })
        }
      })(),
    )
    return
  }

  // Données : stale-while-revalidate.
  if (sameOrigin && url.pathname.startsWith('/data/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(DATA)
        const hit = await cache.match(request)
        const network = fetch(request)
          .then((response) => {
            if (response.ok) cache.put(request, response.clone())
            return response
          })
          .catch(() => null)
        return hit || (await network) || new Response('', { status: 504 })
      })(),
    )
    return
  }

  // Assets Next (hachés) : cache d'abord.
  if (sameOrigin && url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(ASSETS)
        const hit = await cache.match(request)
        if (hit) return hit
        const fresh = await fetch(request)
        if (fresh.ok) await cache.put(request, fresh.clone())
        return fresh
      })(),
    )
    return
  }

  // Reste : réseau, repli sur le cache.
  if (sameOrigin) {
    event.respondWith(
      (async () => {
        try {
          return await fetch(request)
        } catch {
          const cache = await caches.open(ASSETS)
          return (await cache.match(request)) || new Response('', { status: 504 })
        }
      })(),
    )
  }
})

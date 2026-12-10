'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import CategoryPanel, { type Order, type StatusFilter } from './CategoryPanel'
import InfoPanel from './InfoPanel'
import PhotoPair from './PhotoPair'
import {
  buildCategories,
  categoryLabel,
  defaultOrder,
  loadPlaces,
  markerIconSrc,
  rails,
  type Category,
  type Place,
} from '@/lib/places'
import {
  STORAGE_KEYS,
  readRaw,
  usePersistentArray,
  usePersistentRecord,
  usePersistentSet,
  usePersistentValue,
  writeRaw,
} from '@/lib/store'

const MapCanvas = dynamic(() => import('./MapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-white/50">Chargement de la carte…</div>
  ),
})

type MapApi = {
  zoomBy: (delta: number) => void
  fit: () => void
  resetNorth: () => void
  centerOn: (x: number, y: number) => void
  tileUrlsForView: (maxZoom: number) => string[]
}

const DEFAULT_CATEGORY = 'building'

function formatDistance(units: number) {
  return units < 1000 ? `${Math.round(units)} m` : `${(units / 1000).toFixed(1)} km`
}

export default function MapShell() {
  const [serverPlaces, setServerPlaces] = useState<Place[]>([])
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Place | null>(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [measureMode, setMeasureMode] = useState(false)
  const [measure, setMeasure] = useState<number | null>(null)
  const [pickMode, setPickMode] = useState(false)
  const [copied, setCopied] = useState(false)
  const [download, setDownload] = useState<{ total: number; done: number } | null>(null)
  const [offline, setOffline] = useState(false)
  const [rotation, setRotation] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const [visible, setVisible] = useState<Set<string>>(new Set())
  const [visibleHydrated, setVisibleHydrated] = useState(false)

  const found = usePersistentSet(STORAGE_KEYS.found)
  const favorites = usePersistentSet(STORAGE_KEYS.favorites)
  const [status, setStatus] = usePersistentValue<StatusFilter>(STORAGE_KEYS.status, 'all')
  const [order, setOrder] = usePersistentValue<Order>(STORAGE_KEYS.order, {
    rails: [],
    categories: [],
  })

  const notes = usePersistentRecord<string>(STORAGE_KEYS.notes)
  const custom = usePersistentArray<Place>(STORAGE_KEYS.custom)

  const apiRef = useRef<MapApi | null>(null)
  // La carte est chargée en dynamique : un lien #pin peut arriver avant qu'elle
  // soit prête. On garde le point et on l'applique au montage.
  const pendingPin = useRef<[number, number] | null>(null)

  const allPlaces = useMemo(() => [...custom.value, ...serverPlaces], [custom.value, serverPlaces])
  const categories: Category[] = useMemo(() => buildCategories(allPlaces), [allPlaces])

  // Ordre initial : celui du référentiel, une seule fois.
  useEffect(() => {
    if (categories.length === 0) return
    if (order.rails.length > 0 && order.categories.length > 0) return
    setOrder({
      rails: order.rails.length > 0 ? order.rails : (defaultOrder?.rails ?? rails.map((r) => r.id)),
      categories:
        order.categories.length > 0
          ? order.categories
          : (defaultOrder?.categories ?? categories.map((c) => c.id)),
    })
  }, [categories, order, setOrder])

  const isCustom = selected?.c === 'custom'
  const note = selected ? (notes.value[selected.i] ?? '') : ''

  // Chargement des données une seule fois.
  useEffect(() => {
    let cancelled = false
    loadPlaces()
      .then(({ places }) => {
        if (cancelled) return
        setServerPlaces(places)

        const list = buildCategories(places)
        const saved = readRaw(STORAGE_KEYS.visible)
        if (saved) {
          try {
            const ids = JSON.parse(saved) as string[]
            const known = new Set(list.map((c) => c.id))
            const restored = ids.filter((id) => known.has(id) || id === 'custom')
            const added = list.filter((c) => c.id !== DEFAULT_CATEGORY && !restored.includes(c.id))
            setVisible(new Set([...restored, ...added.map((c) => c.id), 'custom']))
          } catch {
            setVisible(new Set(list.filter((c) => c.id !== DEFAULT_CATEGORY).map((c) => c.id)))
          }
        } else {
          // Les bâtiments non typés (70 % des points) sont masqués par défaut.
          setVisible(new Set(list.filter((c) => c.id !== DEFAULT_CATEGORY).map((c) => c.id)))
        }
        setVisibleHydrated(true)

        const match = window.location.hash.match(/#loc=([^&]+)/)
        if (match) {
          const id = decodeURIComponent(match[1])
          const place = places.find((p) => p.i === id)
          if (place) setSelected(place)
        }
        // Lien « voir sur la carte » depuis les guides : #pin=x,y
        const pin = window.location.hash.match(/#pin=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
        if (pin) {
          const point: [number, number] = [Number(pin[1]), Number(pin[2])]
          pendingPin.current = point
          apiRef.current?.centerOn(point[0], point[1])
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Erreur inconnue')
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Lien profond : suivre les changements de hash.
  useEffect(() => {
    const onHash = () => {
      const match = window.location.hash.match(/#loc=([^&]+)/)
      if (!match) {
        setSelected(null)
        return
      }
      const id = decodeURIComponent(match[1])
      setSelected(allPlaces.find((p) => p.i === id) ?? null)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [allPlaces])

  const toggleCategory = useCallback((id: string) => {
    setVisible((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const onlyCategory = useCallback((id: string) => setVisible(new Set([id])), [])

  const toggleMany = useCallback((ids: string[], on: boolean) => {
    setVisible((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }, [])

  const select = useCallback((place: Place | null) => {
    setSelected(place)
    setPickMode(false)
    const url = place
      ? `${window.location.pathname}#loc=${encodeURIComponent(place.i)}`
      : window.location.pathname
    window.history.replaceState(null, '', url)
  }, [])

  const nearby = useMemo(() => {
    if (!selected) return []
    return allPlaces
      .filter(
        (p) =>
          p.i !== selected.i &&
          p.c !== 'building' &&
          p.c !== 'custom' &&
          p.n.trim().length > 1 &&
          !p.n.trim().startsWith('?'),
      )
      .map((p) => ({ place: p, d: Math.hypot(p.x - selected.x, p.y - selected.y) }))
      .filter((entry) => entry.d < 220)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
  }, [allPlaces, selected])

  const copyCoords = useCallback(() => {
    if (!selected) return
    navigator.clipboard?.writeText(`${selected.x.toFixed(0)}, ${selected.y.toFixed(0)}`)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }, [selected])

  const share = useCallback(() => {
    if (!selected) return
    const url = `${window.location.origin}${window.location.pathname}#loc=${encodeURIComponent(selected.i)}`
    navigator.clipboard?.writeText(url)
  }, [selected])

  // --- Repères personnels -------------------------------------------------
  const pickMarker = useCallback(
    (coordinate: [number, number]) => {
      const id = `perso-${Date.now().toString(36)}`
      const place: Place = {
        i: id,
        n: 'Nouveau repère',
        c: 'custom',
        x: Math.round(coordinate[0]),
        y: Math.round(coordinate[1]),
      }
      custom.replace([...custom.value, place])
      setVisible((prev) => new Set(prev).add('custom'))
      select(place)
    },
    [custom, select],
  )

  const updateCustom = useCallback(
    (patch: Partial<Place>) => {
      if (!selected) return
      const next = custom.value.map((p) => (p.i === selected.i ? { ...p, ...patch } : p))
      custom.replace(next)
      setSelected({ ...selected, ...patch })
    },
    [custom, selected],
  )

  const deleteCustom = useCallback(() => {
    if (!selected) return
    custom.replace(custom.value.filter((p) => p.i !== selected.i))
    notes.set(selected.i, null)
    select(null)
  }, [custom, notes, select, selected])

  // --- Import / export ----------------------------------------------------
  const exportState = useCallback(() => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      found: [...found.value],
      favorites: [...favorites.value],
      notes: notes.value,
      custom: custom.value,
      visible: [...visible],
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `gta-map-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [found.value, favorites.value, notes.value, custom.value, visible])

  const importState = useCallback(
    async (file: File) => {
      try {
        const data = JSON.parse(await file.text()) as {
          found?: string[]
          favorites?: string[]
          notes?: Record<string, string>
          custom?: Place[]
        }
        if (Array.isArray(data.found)) found.replace(data.found)
        if (Array.isArray(data.favorites)) favorites.replace(data.favorites)
        if (data.notes) notes.replace(data.notes)
        if (Array.isArray(data.custom)) custom.replace(data.custom)
        setInfoOpen(false)
      } catch {
        setError("Fichier illisible : ce n'est pas un export de gta-map.")
      }
    },
    [found, favorites, notes, custom],
  )

  // --- Hors ligne ---------------------------------------------------------
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine)
    update()
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  const downloadArea = useCallback(
    async (maxZoom: number) => {
      const api = apiRef.current
      if (!api) return
      // Plafond : ~3 000 tuiles (~30 Mo). Les zooms sont ordonnés du plus large
      // au plus fin, donc seuls les niveaux les plus détaillés sont tronqués.
      const urls = api.tileUrlsForView(maxZoom).slice(0, 3000)
      if (urls.length === 0) return
      setDownload({ total: urls.length, done: 0 })

      let done = 0
      const queue = [...urls]
      const worker = async () => {
        for (;;) {
          const url = queue.shift()
          if (!url) return
          try {
            // Passe par le service worker : la réponse est mise en cache.
            await fetch(url, { cache: 'force-cache' })
          } catch {
            /* tuile absente (pleine mer) */
          }
          done++
          if (done % 25 === 0) setDownload({ total: urls.length, done })
        }
      }
      await Promise.all(Array.from({ length: 6 }, worker))
      setDownload({ total: urls.length, done: urls.length })
      window.setTimeout(() => setDownload(null), 2500)
    },
    [],
  )

  // --- Persistance des filtres et raccourcis ------------------------------
  useEffect(() => {
    if (!visibleHydrated) return
    writeRaw(STORAGE_KEYS.visible, JSON.stringify([...visible]))
  }, [visible, visibleHydrated])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const typing =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable

      if (e.key === 'Escape') {
        if (typing) (target as HTMLInputElement).blur()
        else if (infoOpen) setInfoOpen(false)
        else select(null)
        return
      }
      if (typing) return
      if (e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) {
        e.preventDefault()
        document.getElementById('map-search')?.focus()
        return
      }
      if (e.key === '+' || e.key === '=') {
        apiRef.current?.zoomBy(1)
        return
      }
      if (e.key === '-' || e.key === '_') apiRef.current?.zoomBy(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [select, infoOpen])

  const mapPlaces = useMemo(() => {
    if (status === 'all') return allPlaces
    if (status === 'todo') return allPlaces.filter((p) => !found.value.has(p.i))
    if (status === 'done') return allPlaces.filter((p) => found.value.has(p.i))
    return allPlaces.filter((p) => favorites.value.has(p.i))
  }, [allPlaces, status, found.value, favorites.value])

  const isFound = selected ? found.value.has(selected.i) : false
  const isFavorite = selected ? favorites.value.has(selected.i) : false

  const panel = (
    <CategoryPanel
      categories={categories}
      visible={visible}
      places={mapPlaces}
      onToggle={toggleCategory}
      onOnly={onlyCategory}
      onToggleMany={toggleMany}
      status={status}
      onStatus={setStatus}
      order={order}
      onOrder={setOrder}
      onPick={(p) => {
        select(p)
        setPanelOpen(false)
      }}
      query={query}
      onQuery={setQuery}
    />
  )

  return (
    <div className="relative flex h-[calc(100dvh-3.5rem)] w-full overflow-hidden bg-[#0b1220] text-white">
      <div className="hidden w-80 shrink-0 md:block">{panel}</div>

      {panelOpen && (
        <div className="absolute inset-0 z-30 flex md:hidden">
          <div className="w-[85%] max-w-sm">{panel}</div>
          <button
            aria-label="Fermer le panneau"
            className="flex-1 bg-black/60"
            onClick={() => setPanelOpen(false)}
          />
        </div>
      )}

      <div className="relative min-w-0 flex-1">
        {error ? (
          <div className="grid h-full place-items-center px-6 text-center">
            <div>
              <p className="text-sm text-red-300">{error}</p>
              <p className="mt-2 text-xs text-white/50">
                Vérifie que <code>public/data/places.json</code> existe
                (<code>node scripts/build-places.mjs</code>).
              </p>
            </div>
          </div>
        ) : (
          <MapCanvas
            places={mapPlaces}
            visible={visible}
            found={found.value}
            selectedId={selected?.i ?? null}
            measureMode={measureMode}
            pickMode={pickMode}
            onMeasure={setMeasure}
            onPick={pickMarker}
            onSelect={select}
            onRotation={(rad) => setRotation(Math.abs(rad) < 0.001 ? 0 : rad)}
            onReady={(api) => {
              apiRef.current = api
              if (pendingPin.current) {
                api.centerOn(pendingPin.current[0], pendingPin.current[1])
                pendingPin.current = null
              }
            }}
          />
        )}

        {offline && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-xs text-amber-200 backdrop-blur">
            Hors ligne — carte partielle
          </div>
        )}

        {/* Barre d'outils */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <button
            onClick={() => setPanelOpen(true)}
            className="pointer-events-auto rounded-md border border-white/15 bg-[#0b1220]/90 px-3 py-2 text-sm backdrop-blur hover:bg-white/10 md:hidden"
          >
            ☰ Catégories
          </button>
          <div className="pointer-events-auto ml-auto flex items-center gap-2">
            <button
              onClick={() => {
                setPickMode((v) => !v)
                setMeasureMode(false)
                setSelected(null)
              }}
              aria-pressed={pickMode}
              title="Placer un repère personnel (un clic sur la carte)"
              className={`rounded-md border px-3 py-2 text-xs backdrop-blur transition-colors ${
                pickMode
                  ? 'border-orange-400/50 bg-orange-400/20 text-orange-200'
                  : 'border-white/15 bg-[#0b1220]/90 hover:bg-white/10'
              }`}
            >
              ⚲ {custom.value.length}
            </button>
            <button
              onClick={() => setStatus(status === 'fav' ? 'all' : 'fav')}
              aria-pressed={status === 'fav'}
              title="Afficher uniquement les favoris"
              className={`rounded-md border px-3 py-2 text-xs backdrop-blur transition-colors ${
                status === 'fav'
                  ? 'border-orange-400/50 bg-orange-400/20 text-orange-200'
                  : 'border-white/15 bg-[#0b1220]/90 hover:bg-white/10'
              }`}
            >
              ★ {favorites.value.size}
            </button>
            <button
              onClick={() => {
                setMeasureMode((v) => !v)
                setPickMode(false)
                setSelected(null)
              }}
              aria-pressed={measureMode}
              title="Mesurer une distance (deux clics)"
              className={`rounded-md border px-3 py-2 text-xs backdrop-blur transition-colors ${
                measureMode
                  ? 'border-orange-400/50 bg-orange-400/20 text-orange-200'
                  : 'border-white/15 bg-[#0b1220]/90 hover:bg-white/10'
              }`}
            >
              {measure !== null ? formatDistance(measure) : 'Mesurer'}
            </button>
            <button
              onClick={() => setInfoOpen(true)}
              aria-label="Ma progression"
              title="Ma progression, import / export"
              className="rounded-md border border-white/15 bg-[#0b1220]/90 px-3 py-2 text-xs backdrop-blur hover:bg-white/10"
            >
              ◎
            </button>
          </div>
        </div>

        {/* Zoom */}
        <div className="absolute right-3 top-16 flex flex-col overflow-hidden rounded-md border border-white/15 bg-[#0b1220]/90 backdrop-blur">
          <button
            aria-label="Zoomer"
            onClick={() => apiRef.current?.zoomBy(1)}
            className="px-3 py-2 text-lg leading-none hover:bg-white/10"
          >
            +
          </button>
          <button
            aria-label="Dézoomer"
            onClick={() => apiRef.current?.zoomBy(-1)}
            className="border-t border-white/10 px-3 py-2 text-lg leading-none hover:bg-white/10"
          >
            −
          </button>
          <button
            aria-label="Recentrer"
            onClick={() => apiRef.current?.fit()}
            className="border-t border-white/10 px-3 py-2 text-xs hover:bg-white/10"
          >
            ⤢
          </button>
        </div>

        {/* Boussole : n'apparaît que si la carte est tournée */}
        {Math.abs(rotation) > 0.001 && (
          <button
            onClick={() => apiRef.current?.resetNorth()}
            title="Remettre le nord en haut"
            aria-label="Remettre le nord en haut"
            className="absolute right-3 top-40 grid size-11 place-items-center rounded-md border border-orange-400/40 bg-[#0b1220]/90 text-orange-300 backdrop-blur transition-colors hover:bg-orange-400/15"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-6"
              style={{ transform: `rotate(${-rotation}rad)` }}
              aria-hidden="true"
            >
              <path d="M12 2.5 18 19l-6-3.5L6 19z" fill="currentColor" opacity="0.9" />
              <path d="M12 2.5 12 15.5 6 19z" fill="currentColor" opacity="0.45" />
            </svg>
            <span className="absolute -bottom-4 text-[9px] font-semibold text-orange-300/80">N</span>
          </button>
        )}

        {/* Attribution (obligatoire, CC BY 4.0) */}
        <a
          href="https://map.gtadb.org"
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-2 left-2 z-10 hidden rounded bg-black/55 px-2 py-1 text-[10px] text-white/75 backdrop-blur hover:text-white sm:block"
        >
          Tuiles &amp; données : gtadb.org · CC BY 4.0
        </a>

        {/* Fiche du lieu */}
        {selected && (
          <div className="absolute inset-x-3 bottom-3 z-20 max-h-[60dvh] overflow-y-auto rounded-xl border border-white/10 bg-[#0b1220]/95 p-4 shadow-2xl backdrop-blur sm:inset-x-auto sm:right-3 sm:w-80">
            <div className="flex items-start justify-between gap-3">
              {isCustom ? (
                <input
                  value={selected.n}
                  onChange={(e) => updateCustom({ n: e.target.value })}
                  className="min-w-0 flex-1 rounded border border-white/15 bg-black/30 px-2 py-1 text-sm font-semibold focus:border-orange-400/60 focus:outline-none"
                />
              ) : (
                <h2 className="text-base font-semibold leading-snug">{selected.n}</h2>
              )}
              <div className="flex shrink-0 items-center gap-2">
                <button
                  onClick={() => favorites.toggle(selected.i)}
                  aria-pressed={isFavorite}
                  aria-label="Ajouter aux favoris"
                  title="Ajouter aux favoris"
                  className={`grid size-9 place-items-center rounded-md text-lg leading-none transition-colors ${
                    isFavorite
                      ? 'text-orange-300 hover:bg-white/10'
                      : 'text-white/30 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  ★
                </button>
                <button
                  onClick={() => select(null)}
                  aria-label="Fermer"
                  title="Fermer"
                  className="grid size-11 place-items-center rounded-md border border-white/10 text-2xl leading-none text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                >
                  ✕
                </button>
              </div>
            </div>

            {isCustom ? (
              <div className="mt-3 space-y-2">
                <label className="block text-[11px] uppercase tracking-wider text-white/35">
                  Catégorie
                  <select
                    value={selected.c === 'custom' ? 'custom' : selected.c}
                    onChange={(e) => updateCustom({ c: e.target.value })}
                    className="mt-1 w-full rounded border border-white/15 bg-black/30 px-2 py-1 text-sm normal-case tracking-normal text-white focus:border-orange-400/60 focus:outline-none"
                  >
                    <option value="custom">Mes repères</option>
                    {categories
                      .filter((c) => c.id !== 'custom' && c.id !== 'building')
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                  </select>
                </label>
              </div>
            ) : (
              <p className="mt-2 flex items-center gap-2 text-xs">
                <Image src={markerIconSrc(selected.c)} alt="" width={18} height={18} />
                <span className="text-white/60">{categoryLabel(selected.c)}</span>
              </p>
            )}

            {selected.r && (
              <p className="mt-2 text-xs leading-relaxed text-white/50">
                <span className="text-white/40">Dans la réalité : </span>
                {selected.r}
              </p>
            )}

            <PhotoPair key={selected.i} id={selected.i} name={selected.n} />

            <textarea
              value={note}
              onChange={(e) => notes.set(selected.i, e.target.value || null)}
              placeholder="Ma note (visible sur cet appareil uniquement)"
              rows={2}
              className="mt-3 w-full resize-y rounded border border-white/15 bg-black/30 px-2 py-1 text-xs placeholder:text-white/30 focus:border-orange-400/60 focus:outline-none"
            />

            <button
              onClick={copyCoords}
              title="Copier les coordonnées"
              className="mt-2 font-mono text-[11px] text-white/30 hover:text-white/70"
            >
              x {selected.x.toFixed(0)} · y {selected.y.toFixed(0)} {copied ? '· copié' : ''}
            </button>

            {nearby.length > 0 && (
              <div className="mt-3 border-t border-white/10 pt-2">
                <p className="text-[11px] uppercase tracking-wider text-white/35">À proximité</p>
                <ul className="mt-1 space-y-0.5">
                  {nearby.map(({ place, d }) => (
                    <li key={place.i}>
                      <button
                        onClick={() => select(place)}
                        className="flex w-full items-center gap-2 rounded px-1 py-0.5 text-left text-xs text-white/60 hover:bg-white/10 hover:text-white"
                      >
                        <Image src={markerIconSrc(place.c)} alt="" width={14} height={14} />
                        <span className="min-w-0 flex-1 truncate">{place.n}</span>
                        <span className="shrink-0 tabular-nums text-white/30">
                          {formatDistance(d)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-3 flex gap-2">
              {!isCustom && (
                <button
                  onClick={() => found.toggle(selected.i)}
                  className={`flex-1 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                    isFound
                      ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200'
                      : 'border-white/15 text-white/70 hover:bg-white/10'
                  }`}
                >
                  {isFound ? '✓ Trouvé' : 'Marquer trouvé'}
                </button>
              )}
              {isCustom ? (
                <button
                  onClick={deleteCustom}
                  className="flex-1 rounded-md border border-red-400/40 px-3 py-1.5 text-xs text-red-200 hover:bg-red-400/15"
                >
                  Supprimer
                </button>
              ) : (
                <button
                  onClick={share}
                  className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-white/70 hover:bg-white/10"
                >
                  Partager
                </button>
              )}
            </div>
          </div>
        )}

        {infoOpen && (
          <InfoPanel
            places={allPlaces}
            found={found.value}
            favorites={favorites.value}
            customCount={custom.value.length}
            download={download}
            onDownloadArea={downloadArea}
            onExport={exportState}
            onImport={importState}
            onClose={() => setInfoOpen(false)}
          />
        )}
      </div>
    </div>
  )
}

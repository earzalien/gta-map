'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import CategoryPanel from './CategoryPanel'
import {
  categoryLabel,
  loadPlaces,
  markerIconSrc,
  type Category,
  type Place,
} from '@/lib/places'
import { STORAGE_KEYS, readRaw, usePersistentSet, usePersistentValue, writeRaw } from '@/lib/store'

const MapCanvas = dynamic(() => import('./MapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-white/50">Chargement de la carte…</div>
  ),
})

type MapApi = {
  zoomBy: (delta: number) => void
  fit: () => void
}

export default function MapShell() {
  const [places, setPlaces] = useState<Place[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [visible, setVisible] = useState<Set<string>>(new Set())
  const [visibleHydrated, setVisibleHydrated] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Place | null>(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [measureMode, setMeasureMode] = useState(false)
  const [measure, setMeasure] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const found = usePersistentSet(STORAGE_KEYS.found)
  const favorites = usePersistentSet(STORAGE_KEYS.favorites)
  const [favoritesOnly, setFavoritesOnly] = usePersistentValue<boolean>(
    STORAGE_KEYS.favoritesOnly,
    false,
  )

  const apiRef = useRef<MapApi | null>(null)

  // Chargement des données une seule fois.
  useEffect(() => {
    let cancelled = false
    loadPlaces()
      .then(({ places, categories }) => {
        if (cancelled) return
        setPlaces(places)
        setCategories(categories)
        // Filtres mémorisés d'une session à l'autre.
        const saved = readRaw(STORAGE_KEYS.visible)
        if (saved) {
          try {
            const ids = JSON.parse(saved) as string[]
            const known = new Set(categories.map((c) => c.id))
            // On récupère aussi les catégories apparues depuis le dernier passage.
            const restored = ids.filter((id) => known.has(id))
            const added = categories.filter((c) => c.id !== 'building' && !restored.includes(c.id))
            setVisible(new Set([...restored, ...added.map((c) => c.id)]))
          } catch {
            setVisible(new Set(categories.filter((c) => c.id !== 'building').map((c) => c.id)))
          }
        } else {
          // Les bâtiments non typés (70 % des points) sont masqués par défaut :
          // ils noient la carte aux zooms faibles. Un clic les révèle.
          setVisible(new Set(categories.filter((c) => c.id !== 'building').map((c) => c.id)))
        }
        setVisibleHydrated(true)

        // Lien profond : #loc=<id>
        const match = window.location.hash.match(/#loc=([^&]+)/)
        if (match) {
          const id = decodeURIComponent(match[1])
          const place = places.find((p) => p.i === id)
          if (place) setSelected(place)
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Erreur inconnue')
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Lien profond : suivre les changements de hash (retour arrière, partage).
  useEffect(() => {
    const onHash = () => {
      const match = window.location.hash.match(/#loc=([^&]+)/)
      if (!match) {
        setSelected(null)
        return
      }
      const place = places.find((p) => p.i === decodeURIComponent(match[1]))
      setSelected(place ?? null)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [places])

  const toggleCategory = useCallback((id: string) => {
    setVisible((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const onlyCategory = useCallback((id: string) => {
    setVisible(new Set([id]))
  }, [])

  const toggleFamily = useCallback((ids: string[], on: boolean) => {
    setVisible((prev) => {
      const next = new Set(prev)
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }, [])

  const toggleFound = useCallback(() => {
    if (selected) found.toggle(selected.i)
  }, [selected, found])

  const toggleFavorite = useCallback(() => {
    if (selected) favorites.toggle(selected.i)
  }, [selected, favorites])

  const nearby = useMemo(() => {
    if (!selected) return []
    return places
      .filter((p) => p.i !== selected.i && p.c !== 'building')
      .map((p) => ({ place: p, d: Math.hypot(p.x - selected.x, p.y - selected.y) }))
      .filter((entry) => entry.d < 220)
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
  }, [places, selected])

  const copyCoords = useCallback(() => {
    if (!selected) return
    navigator.clipboard?.writeText(`${selected.x.toFixed(0)}, ${selected.y.toFixed(0)}`)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }, [selected])

  const select = useCallback((place: Place | null) => {
    setSelected(place)
    const url = place
      ? `${window.location.pathname}#loc=${encodeURIComponent(place.i)}`
      : window.location.pathname
    window.history.replaceState(null, '', url)
  }, [])

  const share = useCallback(() => {
    if (!selected) return
    const url = `${window.location.origin}${window.location.pathname}#loc=${encodeURIComponent(selected.i)}`
    navigator.clipboard?.writeText(url)
  }, [selected])

  useEffect(() => {
    if (!visibleHydrated) return
    writeRaw(STORAGE_KEYS.visible, JSON.stringify([...visible]))
  }, [visible, visibleHydrated])

  // Raccourcis clavier
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const typing =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable

      if (e.key === 'Escape') {
        if (typing) (target as HTMLInputElement).blur()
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
      if (e.key === '-' || e.key === '_') {
        apiRef.current?.zoomBy(-1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [select])

  const mapPlaces = useMemo(
    () => (favoritesOnly ? places.filter((p) => favorites.value.has(p.i)) : places),
    [places, favoritesOnly, favorites.value],
  )

  const isFound = selected ? found.value.has(selected.i) : false
  const isFavorite = selected ? favorites.value.has(selected.i) : false

  const panel = (
    <CategoryPanel
      categories={categories}
      visible={visible}
      places={mapPlaces}
      onToggle={toggleCategory}
      onOnly={onlyCategory}
      onToggleFamily={toggleFamily}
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
      {/* Panneau latéral (desktop) */}
      <div className="hidden w-80 shrink-0 md:block">{panel}</div>

      {/* Panneau latéral (mobile) */}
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
            onMeasure={setMeasure}
            onSelect={select}
            onReady={(api) => {
              apiRef.current = api
            }}
          />
        )}

        {/* Barre d'outils de la carte */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <button
            onClick={() => setPanelOpen(true)}
            className="pointer-events-auto rounded-md border border-white/15 bg-[#0b1220]/90 px-3 py-2 text-sm backdrop-blur hover:bg-white/10 md:hidden"
          >
            ☰ Catégories
          </button>
          <div className="pointer-events-auto ml-auto flex items-center gap-2">
            <button
              onClick={() => setFavoritesOnly(!favoritesOnly)}
              aria-pressed={favoritesOnly}
              title="Afficher uniquement les favoris"
              className={`rounded-md border px-3 py-2 text-xs backdrop-blur transition-colors ${
                favoritesOnly
                  ? 'border-orange-400/50 bg-orange-400/20 text-orange-200'
                  : 'border-white/15 bg-[#0b1220]/90 hover:bg-white/10'
              }`}
            >
              ★ {favorites.value.size}
            </button>
            <button
              onClick={() => {
                setMeasureMode((v) => !v)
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
              {measure !== null
                ? measure < 1000
                  ? `${Math.round(measure)} m`
                  : `${(measure / 1000).toFixed(1)} km`
                : 'Mesurer'}
            </button>
            <span className="rounded-md border border-white/15 bg-[#0b1220]/90 px-3 py-2 text-xs backdrop-blur">
              {found.value.size} trouvés
            </span>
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
          <div className="absolute inset-x-3 bottom-3 z-20 rounded-xl border border-white/10 bg-[#0b1220]/95 p-4 shadow-2xl backdrop-blur sm:inset-x-auto sm:right-3 sm:w-80">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-semibold leading-snug">{selected.n}</h2>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={toggleFavorite}
                  aria-pressed={isFavorite}
                  aria-label="Ajouter aux favoris"
                  className={`rounded px-1 text-lg leading-none transition-colors ${
                    isFavorite ? 'text-orange-300' : 'text-white/30 hover:text-white'
                  }`}
                >
                  ★
                </button>
                <button
                  onClick={() => select(null)}
                  aria-label="Fermer"
                  className="rounded px-1 text-white/40 hover:text-white"
                >
                  ✕
                </button>
              </div>
            </div>
            <p className="mt-2 flex items-center gap-2 text-xs">
              <Image src={markerIconSrc(selected.c)} alt="" width={18} height={18} />
              <span className="text-white/60">{categoryLabel(selected.c)}</span>
            </p>
            {selected.r && (
              <p className="mt-2 text-xs leading-relaxed text-white/50">
                <span className="text-white/40">Dans la réalité : </span>
                {selected.r}
              </p>
            )}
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
                          {d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1)} km`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-3 flex gap-2">
              <button
                onClick={toggleFound}
                className={`flex-1 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isFound
                    ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200'
                    : 'border-white/15 text-white/70 hover:bg-white/10'
                }`}
              >
                {isFound ? '✓ Trouvé' : 'Marquer trouvé'}
              </button>
              <button
                onClick={share}
                className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-white/70 hover:bg-white/10"
              >
                Partager
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

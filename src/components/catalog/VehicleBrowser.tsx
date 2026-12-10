'use client'

import { useEffect, useMemo, useState } from 'react'
import { loadCatalog, matches, mediaUrl, type Vehicle } from '@/lib/catalog'

const RATINGS = [
  { key: 'offroad', label: 'Tout-terrain' },
  { key: 'street', label: 'Route' },
  { key: 'speed', label: 'Vitesse' },
]

export default function VehicleBrowser() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<string>('all')

  useEffect(() => {
    loadCatalog()
      .then((c) => setVehicles(c.vehicles))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Erreur'))
  }, [])

  const classes = useMemo(() => {
    const counts = new Map<string, number>()
    for (const v of vehicles) counts.set(v.class, (counts.get(v.class) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [vehicles])

  const results = useMemo(() => {
    return vehicles
      .filter((v) => filter === 'all' || v.class === filter)
      .filter((v) => !query || matches(`${v.name} ${v.brand} ${v.real ?? ''}`, query))
      .sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name))
  }, [vehicles, filter, query])

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>

  return (
    <div className="px-4 pb-16">
      <div className="sticky top-14 z-30 -mx-4 mb-4 border-b border-white/10 bg-[#0b1220]/95 px-4 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un véhicule, une marque, une inspiration…"
            className="min-w-0 flex-1 rounded-md border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-orange-400/60 focus:outline-none"
          />
          <span className="text-xs tabular-nums text-white/40">{results.length} véhicules</span>
        </div>
        {classes.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button
              onClick={() => setFilter('all')}
              className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                filter === 'all'
                  ? 'border-orange-400/50 bg-orange-400/15 text-orange-200'
                  : 'border-white/15 text-white/60 hover:bg-white/10'
              }`}
            >
              Toutes
            </button>
            {classes.map(([klass, count]) => (
              <button
                key={klass}
                onClick={() => setFilter(klass)}
                className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                  filter === klass
                    ? 'border-orange-400/50 bg-orange-400/15 text-orange-200'
                    : 'border-white/15 text-white/60 hover:bg-white/10'
                }`}
              >
                {klass} <span className="text-white/35">{count}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {results.map((v) => {
          const src = mediaUrl('vehicles', v.image)
          return (
            <li
              key={v.slug}
              className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]"
            >
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={src}
                  alt={`${v.brand} ${v.name}`}
                  loading="lazy"
                  decoding="async"
                  className="aspect-video w-full object-cover"
                />
              ) : (
                <div className="grid aspect-video w-full place-items-center bg-white/[0.04] text-[11px] text-white/25">
                  pas d&apos;image
                </div>
              )}
              <div className="p-3">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-white/40">
                  {v.brand}
                </p>
                <div className="mt-0.5 flex items-start justify-between gap-2">
                  <h2 className="text-sm font-semibold leading-tight text-white">{v.name}</h2>
                  <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-[10px] text-white/50">
                    {v.class}
                  </span>
                </div>
                {v.real && (
                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-white/35">
                    {v.real}
                  </p>
                )}
                <div className="mt-2 space-y-1">
                  {RATINGS.map(({ key, label }) => {
                    const value = v.ratings[key]
                    if (value === undefined) return null
                    return (
                      <div key={key} className="flex items-center gap-2 text-[10px]">
                        <span className="w-20 shrink-0 truncate text-white/35">{label}</span>
                        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-300"
                            style={{ width: `${Math.min(100, value / 10)}%` }}
                          />
                        </div>
                        <span className="w-8 shrink-0 text-right tabular-nums text-white/50">
                          {value}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {results.length === 0 && (
        <p className="py-16 text-center text-sm text-white/40">Aucun véhicule ne correspond.</p>
      )}
    </div>
  )
}

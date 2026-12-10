'use client'

import { useEffect, useMemo, useState } from 'react'
import { loadCatalog, matches, mediaUrl, type Weapon } from '@/lib/catalog'

export default function WeaponBrowser() {
  const [weapons, setWeapons] = useState<Weapon[]>([])
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    loadCatalog()
      .then((c) => setWeapons(c.weapons))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Erreur'))
  }, [])

  const classes = useMemo(() => {
    const counts = new Map<string, number>()
    for (const w of weapons) counts.set(w.class, (counts.get(w.class) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [weapons])

  const results = useMemo(
    () =>
      weapons
        .filter((w) => filter === 'all' || w.class === filter)
        .filter((w) => !query || matches(`${w.name} ${w.brand}`, query))
        .sort((a, b) => (b.damage ?? 0) - (a.damage ?? 0)),
    [weapons, filter, query],
  )

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>

  return (
    <div className="px-4 pb-16">
      <div className="sticky top-14 z-30 -mx-4 mb-4 border-b border-white/10 bg-[#0b1220]/95 px-4 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une arme ou une marque…"
            className="min-w-0 flex-1 rounded-md border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-orange-400/60 focus:outline-none"
          />
          <span className="text-xs tabular-nums text-white/40">{results.length} armes</span>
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

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {results.map((w) => {
          const src = mediaUrl('weapons', w.image)
          return (
            <li
              key={w.slug}
              className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]"
            >
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={src}
                  alt={w.name}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[2/1] w-full object-contain p-2"
                />
              ) : (
                <div className="grid aspect-[2/1] place-items-center bg-white/[0.04] text-[10px] text-white/25">
                  pas d&apos;image
                </div>
              )}
              <div className="flex flex-1 flex-col p-2.5">
                <div className="flex items-start justify-between gap-1">
                  <p className="text-[9px] font-semibold uppercase tracking-widest text-white/35">
                    {w.brand}
                  </p>
                  <span className="shrink-0 rounded-full border border-white/15 px-1.5 py-0.5 text-[9px] text-white/45">
                    {w.class}
                  </span>
                </div>
                <h2 className="mt-0.5 text-xs font-semibold leading-tight text-white">{w.name}</h2>
                {w.damage !== undefined && (
                  <div className="mt-auto pt-2">
                    <div className="flex items-baseline justify-between text-[9px] text-white/35">
                      <span className="uppercase tracking-wider">Dégâts</span>
                      <span className="tabular-nums text-white/60">{w.damage}/10</span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-300"
                        style={{ width: `${Math.min(100, w.damage * 10)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      {results.length === 0 && (
        <p className="py-16 text-center text-sm text-white/40">Aucune arme ne correspond.</p>
      )}
    </div>
  )
}

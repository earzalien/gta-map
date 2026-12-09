'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import { families, markerIconSrc, type Category, type Place } from '@/lib/places'
import { matchesQuery } from '@/lib/store'

type Props = {
  categories: Category[]
  visible: Set<string>
  places: Place[]
  onToggle: (id: string) => void
  onOnly: (id: string) => void
  onToggleFamily: (ids: string[], on: boolean) => void
  onPick: (place: Place) => void
  query: string
  onQuery: (value: string) => void
}

export default function CategoryPanel({
  categories,
  visible,
  places,
  onToggle,
  onOnly,
  onToggleFamily,
  onPick,
  query,
  onQuery,
}: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const q = query.trim().toLowerCase()

  const matchingCategories = useMemo(() => {
    if (!q) return categories
    return categories.filter((c) => matchesQuery(c.label, q) || c.id.includes(q))
  }, [categories, q])

  const matchingPlaces = useMemo(() => {
    if (q.length < 2) return []
    return places
      .filter((p) => visible.has(p.c) && p.n.trim().length > 1 && matchesQuery(p.n, q))
      .slice(0, 40)
  }, [places, q, visible])

  const groups = useMemo(() => {
    const map = new Map<string, Category[]>()
    for (const c of matchingCategories) {
      const list = map.get(c.family) ?? []
      list.push(c)
      map.set(c.family, list)
    }
    // Ordre des familles : celui du référentiel.
    return families
      .filter((f) => map.has(f.id))
      .map((f) => ({ family: f, items: map.get(f.id) ?? [] }))
  }, [matchingCategories])

  const shown = categories.filter((c) => visible.has(c.id)).length
  const allShown = shown === categories.length && categories.length > 0
  const allIds = useMemo(() => categories.map((c) => c.id), [categories])

  return (
    <aside className="pointer-events-auto flex h-full w-full flex-col overflow-hidden border-r border-white/10 bg-[#0b1220]/95 backdrop-blur">
      <div className="border-b border-white/10 px-3 py-3">
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Rechercher un lieu ou une catégorie"
          id="map-search"
          className="w-full rounded-md border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-orange-400/60 focus:outline-none"
        />
        <div className="mt-2 flex items-center justify-between text-xs text-white/50">
          <span>
            {shown} / {categories.length} catégories
          </span>
          <span>{places.length} lieux</span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            onClick={() => onToggleFamily(allIds, true)}
            disabled={allShown}
            className="rounded-md border border-white/15 px-2 py-1.5 text-xs text-white/70 transition-colors hover:bg-white/10 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent"
          >
            Tout afficher
          </button>
          <button
            onClick={() => onToggleFamily(allIds, false)}
            disabled={shown === 0}
            className="rounded-md border border-white/15 px-2 py-1.5 text-xs text-white/70 transition-colors hover:bg-white/10 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent"
          >
            Tout masquer
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {matchingPlaces.length > 0 && (
          <div className="border-b border-white/10 px-2 py-2">
            <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/40">
              Lieux ({matchingPlaces.length})
            </p>
            {matchingPlaces.map((p) => (
              <button
                key={p.i}
                onClick={() => onPick(p)}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-white/80 hover:bg-white/10"
              >
                <Image src={markerIconSrc(p.c)} alt="" width={16} height={16} className="shrink-0" />
                <span className="min-w-0 flex-1 truncate">{p.n}</span>
              </button>
            ))}
          </div>
        )}

        {groups.map(({ family, items }) => {
          const isCollapsed = collapsed.has(family.id) && !q
          const ids = items.map((c) => c.id)
          const allOn = ids.every((id) => visible.has(id))
          return (
            <section key={family.id} className="border-b border-white/5 last:border-0">
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button
                  onClick={() =>
                    setCollapsed((prev) => {
                      const next = new Set(prev)
                      if (next.has(family.id)) next.delete(family.id)
                      else next.add(family.id)
                      return next
                    })
                  }
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span className="text-[10px] text-white/40">{isCollapsed ? '▸' : '▾'}</span>
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: family.color }}
                  />
                  <span className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase tracking-wider text-white/55">
                    {family.label}
                  </span>
                </button>
                <button
                  onClick={() => onToggleFamily(ids, !allOn)}
                  className="shrink-0 rounded px-1.5 py-0.5 text-[10px] text-white/40 hover:bg-white/10 hover:text-white"
                >
                  {allOn ? 'aucun' : 'tous'}
                </button>
              </div>

              {!isCollapsed && (
                <div className="px-2 pb-2">
                  {items.map((c) => {
                    const isOn = visible.has(c.id)
                    return (
                      <div key={c.id} className="group flex items-stretch gap-1">
                        <button
                          onClick={() => onToggle(c.id)}
                          aria-pressed={isOn}
                          className={`flex min-w-0 flex-1 items-center gap-2 rounded px-2 py-1.5 text-left text-sm transition-colors ${
                            isOn ? 'bg-white/10 text-white' : 'text-white/40 hover:bg-white/5'
                          }`}
                        >
                          <Image
                            src={markerIconSrc(c.id)}
                            alt=""
                            width={18}
                            height={18}
                            className={`shrink-0 transition-opacity ${isOn ? 'opacity-100' : 'opacity-35'}`}
                          />
                          <span className="min-w-0 flex-1 truncate">{c.label}</span>
                          <span className="text-xs tabular-nums text-white/40">{c.count}</span>
                        </button>
                        <button
                          onClick={() => onOnly(c.id)}
                          title="Afficher uniquement cette catégorie"
                          className="shrink-0 rounded px-1.5 text-[11px] font-semibold text-white/40 opacity-0 transition-opacity hover:bg-white/10 hover:text-white group-hover:opacity-100 focus:opacity-100"
                        >
                          Seule
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })}

        {groups.length === 0 && (
          <p className="px-2 py-6 text-center text-sm text-white/40">Aucune catégorie.</p>
        )}
      </div>
    </aside>
  )
}

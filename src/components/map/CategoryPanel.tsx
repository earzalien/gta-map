'use client'

import { useMemo, useState } from 'react'
import { categoryLabel, type Category, type Place } from '@/lib/places'

type Props = {
  categories: Category[]
  visible: Set<string>
  places: Place[]
  onToggle: (id: string) => void
  onOnly: (id: string) => void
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
  onPick,
  query,
  onQuery,
}: Props) {
  const [open, setOpen] = useState(true)

  const q = query.trim().toLowerCase()

  const matchingCategories = useMemo(() => {
    if (!q) return categories
    return categories.filter((c) => c.label.toLowerCase().includes(q) || c.id.includes(q))
  }, [categories, q])

  const matchingPlaces = useMemo(() => {
    if (q.length < 2) return []
    return places
      .filter((p) => visible.has(p.c) && p.n.toLowerCase().includes(q))
      .slice(0, 40)
  }, [places, q, visible])

  const shown = categories.filter((c) => visible.has(c.id)).length

  return (
    <aside className="pointer-events-auto flex h-full w-full flex-col overflow-hidden border-r border-white/10 bg-[#0b1220]/95 backdrop-blur">
      <div className="border-b border-white/10 px-3 py-3">
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Rechercher un lieu ou une catégorie"
          className="w-full rounded-md border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-orange-400/60 focus:outline-none"
        />
        <div className="mt-2 flex items-center justify-between text-xs text-white/50">
          <span>
            {shown} / {categories.length} catégories
          </span>
          <span>{places.length} lieux</span>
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
                <span className="min-w-0 flex-1 truncate">{p.n}</span>
                <span className="shrink-0 text-[11px] text-white/40">{categoryLabel(p.c)}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between px-3 py-2">
          <button
            onClick={() => setOpen((v) => !v)}
            className="text-[11px] font-semibold uppercase tracking-wider text-white/50 hover:text-white"
          >
            {open ? '▾' : '▸'} Catégories
          </button>
          <div className="flex gap-2 text-xs">
            <button
              onClick={() => categories.forEach((c) => !visible.has(c.id) && onToggle(c.id))}
              className="rounded border border-white/15 px-2 py-0.5 text-white/70 hover:bg-white/10"
            >
              Tout
            </button>
            <button
              onClick={() => categories.forEach((c) => visible.has(c.id) && onToggle(c.id))}
              className="rounded border border-white/15 px-2 py-0.5 text-white/70 hover:bg-white/10"
            >
              Rien
            </button>
          </div>
        </div>

        {open && (
          <div className="px-2 pb-4">
            {matchingCategories.map((c) => {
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
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: isOn ? c.color : 'transparent',
                        boxShadow: `inset 0 0 0 1.5px ${c.color}`,
                      }}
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
            {matchingCategories.length === 0 && (
              <p className="px-2 py-6 text-center text-sm text-white/40">Aucune catégorie.</p>
            )}
          </div>
        )}
      </div>
    </aside>
  )
}

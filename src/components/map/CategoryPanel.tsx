'use client'

import { useMemo, useState } from 'react'
import Image from 'next/image'
import {
  markerIconSrc,
  rails,
  sections as SECTION_DEFS,
  type Category,
  type Place,
} from '@/lib/places'

type Props = {
  categories: Category[]
  visible: Set<string>
  places: Place[]
  onToggle: (id: string) => void
  onOnly: (id: string) => void
  onToggleMany: (ids: string[], on: boolean) => void
  onPick: (place: Place) => void
  query: string
  onQuery: (value: string) => void
  status: StatusFilter
  onStatus: (status: StatusFilter) => void
}

export type StatusFilter = 'all' | 'todo' | 'done' | 'fav'

const STATUS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'todo', label: 'À faire' },
  { id: 'done', label: 'Faits' },
  { id: 'fav', label: '★' },
]

export default function CategoryPanel({
  categories,
  visible,
  places,
  onToggle,
  onOnly,
  onToggleMany,
  onPick,
  query,
  onQuery,
  status,
  onStatus,
}: Props) {
  const [railId, setRailId] = useState<string>('lieux')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const q = query.trim().toLowerCase()

  const matchingCategories = useMemo(() => {
    if (!q) return categories
    return categories.filter((c) => c.label.toLowerCase().includes(q) || c.id.includes(q))
  }, [categories, q])

  const matchingPlaces = useMemo(() => {
    if (q.length < 2) return []
    return places
      .filter((p) => visible.has(p.c) && p.n.trim().length > 1 && matchesQuery(p.n, q))
      .slice(0, 40)
  }, [places, q, visible])

  // Nombre de catégories actives par rail, pour les pastilles du rail.
  const activeByRail = useMemo(() => {
    const map = new Map<string, { on: number; total: number }>()
    for (const c of categories) {
      const entry = map.get(c.rail) ?? { on: 0, total: 0 }
      entry.total++
      if (visible.has(c.id)) entry.on++
      map.set(c.rail, entry)
    }
    return map
  }, [categories, visible])

  const currentRail = rails.find((r) => r.id === railId) ?? rails[0]
  const railCategories = matchingCategories.filter((c) => q || c.rail === currentRail.id)

  // Regroupement par section dans le rail courant.
  const groups = useMemo(() => {
    const bySection = new Map<string | undefined, Category[]>()
    for (const c of railCategories) {
      const key = c.section
      const list = bySection.get(key) ?? []
      list.push(c)
      bySection.set(key, list)
    }
    // Sections dans l'ordre du référentiel, puis les catégories sans section.
    const ordered: { id: string; label: string; color: string; items: Category[] }[] = []
    for (const [id, s] of Object.entries(SECTION_DEFS)) {
      const items = bySection.get(id)
      if (items) ordered.push({ id, label: s.label, color: s.color, items })
    }
    const loose = bySection.get(undefined)
    if (loose) ordered.push({ id: '__none', label: '', color: currentRail.color, items: loose })
    return ordered
  }, [railCategories, currentRail])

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
        <div className="mt-2 grid grid-cols-4 gap-1">
          {STATUS.map((s) => (
            <button
              key={s.id}
              onClick={() => onStatus(s.id)}
              aria-pressed={status === s.id}
              className={`rounded-md border px-1 py-1 text-[11px] transition-colors ${
                status === s.id
                  ? 'border-orange-400/50 bg-orange-400/15 text-orange-200'
                  : 'border-white/15 text-white/60 hover:bg-white/10'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            onClick={() => onToggleMany(allIds, true)}
            disabled={allShown}
            className="rounded-md border border-white/15 px-2 py-1.5 text-xs text-white/70 transition-colors hover:bg-white/10 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent"
          >
            Tout afficher
          </button>
          <button
            onClick={() => onToggleMany(allIds, false)}
            disabled={shown === 0}
            className="rounded-md border border-white/15 px-2 py-1.5 text-xs text-white/70 transition-colors hover:bg-white/10 disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent"
          >
            Tout masquer
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Rail des grands ensembles */}
        <nav
          aria-label="Grands ensembles"
          className="flex w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-white/10 py-2 [scrollbar-width:none]"
        >
          {rails.map((rail) => {
            const stats = activeByRail.get(rail.id)
            const isActive = rail.id === currentRail.id
            return (
              <button
                key={rail.id}
                onClick={() => setRailId(rail.id)}
                title={`${rail.label}${stats ? ` · ${stats.total} catégories` : ''}`}
                aria-current={isActive}
                className={`relative flex size-9 shrink-0 items-center justify-center rounded-md transition-colors ${
                  isActive ? 'text-white' : 'text-white/40 hover:bg-white/5 hover:text-white/70'
                }`}
                style={isActive ? { backgroundColor: `${rail.color}33` } : undefined}
              >
                <Image
                  src={`/icons/rails/${rail.id}.webp`}
                  alt=""
                  width={20}
                  height={20}
                  className="opacity-90"
                />
                {isActive && (
                  <span
                    className="absolute -left-1 top-1/2 h-6 w-0.5 -translate-y-1/2 rounded-full"
                    style={{ backgroundColor: rail.color }}
                  />
                )}
                {stats && stats.on < stats.total && stats.on > 0 && (
                  <span className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-white/50" />
                )}
              </button>
            )
          })}
        </nav>

        <div className="min-h-0 flex-1 snap-y snap-proximity overflow-y-auto scroll-smooth">
          <div className="flex items-center justify-between px-3 py-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
              {q ? 'Résultats' : currentRail.label}
            </h2>
            <button
              onClick={() =>
                onToggleMany(
                  railCategories.map((c) => c.id),
                  railCategories.some((c) => !visible.has(c.id)),
                )
              }
              className="rounded border border-white/15 px-2 py-0.5 text-[10px] text-white/60 hover:bg-white/10"
            >
              {railCategories.every((c) => visible.has(c.id)) ? 'aucune' : 'toutes'}
            </button>
          </div>

          {matchingPlaces.length > 0 && (
            <div className="border-y border-white/10 px-2 py-2">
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

          {groups.map((group) => {
            const isCollapsed = collapsed.has(group.id) && !q
            const ids = group.items.map((c) => c.id)
            const allOn = ids.every((id) => visible.has(id))
            return (
              <section
                key={group.id}
                className="snap-start scroll-mt-0 border-b border-white/5 last:border-0"
              >
                {group.label && (
                  <div className="sticky top-0 z-10 flex items-center gap-1 bg-[#0b1220]/95 px-2 pt-2 pb-1 backdrop-blur">
                    <button
                      onClick={() =>
                        setCollapsed((prev) => {
                          const next = new Set(prev)
                          if (next.has(group.id)) next.delete(group.id)
                          else next.add(group.id)
                          return next
                        })
                      }
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="text-[10px] text-white/40">{isCollapsed ? '▸' : '▾'}</span>
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: group.color }}
                      />
                      <span className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase tracking-wider text-white/55">
                        {group.label}
                      </span>
                    </button>
                    <button
                      onClick={() => onToggleMany(ids, !allOn)}
                      className="shrink-0 rounded px-1.5 py-0.5 text-[10px] text-white/40 hover:bg-white/10 hover:text-white"
                    >
                      {allOn ? 'aucune' : 'toutes'}
                    </button>
                  </div>
                )}

                {!isCollapsed && (
                  <div className="px-2 pb-2 pt-1">
                    {group.items.map((c) => {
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
      </div>
    </aside>
  )
}

function matchesQuery(haystack: string, query: string): boolean {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
  const target = norm(haystack)
  return norm(query)
    .split(' ')
    .filter(Boolean)
    .every((token) => target.includes(token))
}

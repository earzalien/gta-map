'use client'

import { useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import {
  markerIconSrc,
  rails,
  sections as SECTION_DEFS,
  type Category,
  type Place,
} from '@/lib/places'

export type Order = { rails: string[]; categories: string[] }
export type StatusFilter = 'all' | 'todo' | 'done' | 'fav'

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
  order: Order
  onOrder: (order: Order) => void
}

const STATUS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'Tout' },
  { id: 'todo', label: 'À faire' },
  { id: 'done', label: 'Faits' },
  { id: 'fav', label: '★' },
]

/** Trie selon un ordre explicite ; les identifiants absents passent à la fin. */
function byOrder<T extends { id: string }>(items: T[], order: string[]): T[] {
  const rank = new Map(order.map((id, i) => [id, i]))
  return [...items].sort((a, b) => {
    const ra = rank.get(a.id)
    const rb = rank.get(b.id)
    if (ra === undefined && rb === undefined) return 0
    if (ra === undefined) return 1
    if (rb === undefined) return -1
    return ra - rb
  })
}

/** Échange un identifiant avec son voisin dans la liste d'ordre. */
function move(order: string[], all: string[], id: string, delta: -1 | 1): string[] {
  const list = [...order]
  for (const other of all) if (!list.includes(other)) list.push(other)
  const i = list.indexOf(id)
  const j = i + delta
  if (i < 0 || j < 0 || j >= list.length) return list
  ;[list[i], list[j]] = [list[j], list[i]]
  return list
}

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
  order,
  onOrder,
}: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [editing, setEditing] = useState(false)
  const [activeRail, setActiveRail] = useState<string | null>(null)

  const listRef = useRef<HTMLDivElement>(null)

  const q = query.trim().toLowerCase()

  const orderedRails = useMemo(() => byOrder(rails, order.rails), [order.rails])

  const matchingCategories = useMemo(() => {
    const base = q
      ? categories.filter((c) => c.label.toLowerCase().includes(q) || c.id.includes(q))
      : categories
    return byOrder(base, order.categories)
  }, [categories, q, order.categories])

  const matchingPlaces = useMemo(() => {
    if (q.length < 2) return []
    return places
      .filter((p) => visible.has(p.c) && p.n.trim().length > 1 && matchesQuery(p.n, q))
      .slice(0, 40)
  }, [places, q, visible])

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

  const railCategories = (railId: string) =>
    matchingCategories.filter((c) => c.rail === railId)

  const currentRail =
    orderedRails.find((r) => r.id === activeRail) ?? orderedRails[0] ?? rails[0]

  const railOffset = (id: string) => {
    const list = listRef.current
    const el = list?.querySelector<HTMLElement>(`[data-rail="${id}"]`)
    if (!el || !list) return Number.POSITIVE_INFINITY
    return el.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop
  }

  const scrollToRail = (id: string) => {
    const list = listRef.current
    if (!list) return
    list.scrollTo({ top: Math.max(0, railOffset(id) - 4), behavior: 'smooth' })
    setActiveRail(id)
  }

  const onScroll = () => {
    const list = listRef.current
    if (!list) return
    const threshold = list.scrollTop + 24
    let current = orderedRails[0]?.id ?? null
    for (const rail of orderedRails) {
      if (railOffset(rail.id) <= threshold) current = rail.id
    }
    if (current !== activeRail) setActiveRail(current)
  }

  const shown = categories.filter((c) => visible.has(c.id)).length
  const allShown = shown === categories.length && categories.length > 0
  const allIds = useMemo(() => categories.map((c) => c.id), [categories])
  const allRailIds = useMemo(() => orderedRails.map((r) => r.id), [orderedRails])

  const copyOrder = () => {
    navigator.clipboard?.writeText(
      JSON.stringify({ order: { rails: allRailIds, categories: order.categories } }, null, 2),
    )
  }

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

        <button
          onClick={() => {
            setEditing(!editing)
            // En entrant en édition, on remonte pour voir l'ordre des rails.
            if (!editing) listRef.current?.scrollTo({ top: 0 })
          }}
          className={`mt-2 w-full rounded-md border px-2 py-1.5 text-xs transition-colors ${
            editing
              ? 'border-orange-400/50 bg-orange-400/15 text-orange-200'
              : 'border-white/15 text-white/55 hover:bg-white/10'
          }`}
        >
          {editing ? '✓ Terminer la réorganisation' : '↕ Réorganiser'}
        </button>
      </div>

      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Grands ensembles"
          className="flex w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-white/10 py-2 [scrollbar-width:none]"
        >
          {orderedRails.map((rail) => {
            const stats = activeByRail.get(rail.id)
            const isActive = rail.id === currentRail?.id
            return (
              <button
                key={rail.id}
                onClick={() => scrollToRail(rail.id)}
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
                {stats && stats.on > 0 && stats.on < stats.total && (
                  <span className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-white/50" />
                )}
              </button>
            )
          })}
        </nav>

        <div
          ref={listRef}
          onScroll={onScroll}
          className="min-h-0 flex-1 snap-y snap-proximity overflow-y-auto scroll-smooth"
        >
          {editing ? (
            <div className="p-2">
              <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                Ordre des rails
              </p>
              <ul className="space-y-0.5">
                {orderedRails.map((rail) => (
                  <li key={rail.id} className="flex items-center gap-1">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: rail.color }}
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-white/70">
                      {rail.label}
                    </span>
                    <button
                      onClick={() =>
                        onOrder({ ...order, rails: move(order.rails, allRailIds, rail.id, -1) })
                      }
                      aria-label={`Monter ${rail.label}`}
                      className="rounded px-1.5 py-0.5 text-[11px] text-white/40 hover:bg-white/10 hover:text-white"
                    >
                      ↑
                    </button>
                    <button
                      onClick={() =>
                        onOrder({ ...order, rails: move(order.rails, allRailIds, rail.id, 1) })
                      }
                      aria-label={`Descendre ${rail.label}`}
                      className="rounded px-1.5 py-0.5 text-[11px] text-white/40 hover:bg-white/10 hover:text-white"
                    >
                      ↓
                    </button>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex items-center justify-between px-1">
                <button
                  onClick={() => setActiveRail(orderedRails[0]?.id ?? null)}
                  className="text-[11px] font-semibold uppercase tracking-wider text-white/40 hover:text-white/70"
                >
                  {currentRail?.label} · catégories
                </button>
                <button
                  onClick={copyOrder}
                  className="rounded border border-white/15 px-2 py-0.5 text-[10px] text-white/60 hover:bg-white/10"
                  title="Copier l'ordre pour l'inscrire dans data/categories.json"
                >
                  Copier l&apos;ordre
                </button>
              </div>

              <div className="mb-2 flex flex-wrap gap-1">
                {orderedRails.map((rail) => (
                  <button
                    key={rail.id}
                    onClick={() => setActiveRail(rail.id)}
                    className={`rounded-full border px-2 py-0.5 text-[10px] ${
                      rail.id === currentRail?.id
                        ? 'border-orange-400/50 bg-orange-400/15 text-orange-200'
                        : 'border-white/15 text-white/50 hover:bg-white/10'
                    }`}
                  >
                    {rail.label}
                  </button>
                ))}
              </div>

              <ul className="space-y-0.5">
                {currentRail &&
                  railCategories(currentRail.id).map((c) => (
                    <li key={c.id} className="flex items-center gap-1">
                      <Image src={markerIconSrc(c.id)} alt="" width={16} height={16} />
                      <span className="min-w-0 flex-1 truncate text-sm text-white/70">
                        {c.label}
                      </span>
                      <span className="text-[10px] tabular-nums text-white/25">{c.count}</span>
                      <button
                        onClick={() =>
                          onOrder({ ...order, categories: move(order.categories, allIds, c.id, -1) })
                        }
                        aria-label={`Monter ${c.label}`}
                        className="rounded px-1.5 py-0.5 text-[11px] text-white/40 hover:bg-white/10 hover:text-white"
                      >
                        ↑
                      </button>
                      <button
                        onClick={() =>
                          onOrder({ ...order, categories: move(order.categories, allIds, c.id, 1) })
                        }
                        aria-label={`Descendre ${c.label}`}
                        className="rounded px-1.5 py-0.5 text-[11px] text-white/40 hover:bg-white/10 hover:text-white"
                      >
                        ↓
                      </button>
                    </li>
                  ))}
              </ul>
              <p className="mt-3 px-1 text-[10px] leading-relaxed text-white/25">
                L&apos;ordre est enregistré dans ce navigateur. « Copier l&apos;ordre » donne le
                JSON à coller dans <code>data/categories.json</code> pour le rendre définitif.
              </p>
            </div>
          ) : (
            <>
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
                      <Image
                        src={markerIconSrc(p.c)}
                        alt=""
                        width={16}
                        height={16}
                        className="shrink-0"
                      />
                      <span className="min-w-0 flex-1 truncate">{p.n}</span>
                    </button>
                  ))}
                </div>
              )}

              {orderedRails.map((rail) => {
                const items = railCategories(rail.id)
                if (items.length === 0) return null
                const ids = items.map((c) => c.id)
                const allOn = ids.every((id) => visible.has(id))

                // Regroupement par section à l'intérieur du rail.
                const bySection = new Map<string | undefined, Category[]>()
                for (const c of items) {
                  const list = bySection.get(c.section) ?? []
                  list.push(c)
                  bySection.set(c.section, list)
                }
                const groups: { id: string; label: string; color: string; items: Category[] }[] = []
                for (const [id, s] of Object.entries(SECTION_DEFS)) {
                  const list = bySection.get(id)
                  if (list) groups.push({ id, label: s.label, color: s.color, items: list })
                }
                const loose = bySection.get(undefined)
                if (loose) groups.push({ id: '__none', label: '', color: rail.color, items: loose })

                return (
                  <section
                    key={rail.id}
                    data-rail={rail.id}
                    className="snap-start border-b border-white/10 last:border-0"
                  >
                    <div className="sticky top-0 z-10 flex items-center gap-2 bg-[#0b1220]/95 px-3 py-2 backdrop-blur">
                      <Image
                        src={`/icons/rails/${rail.id}.webp`}
                        alt=""
                        width={16}
                        height={16}
                        className="opacity-80"
                      />
                      <h2 className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase tracking-wider text-white/60">
                        {rail.label}
                      </h2>
                      <span className="text-[10px] tabular-nums text-white/30">{ids.length}</span>
                      <button
                        onClick={() => onToggleMany(ids, !allOn)}
                        className="rounded border border-white/15 px-2 py-0.5 text-[10px] text-white/60 hover:bg-white/10"
                      >
                        {allOn ? 'aucune' : 'toutes'}
                      </button>
                    </div>

                    {groups.map((group) => {
                      const isCollapsed = collapsed.has(group.id) && !q
                      const groupIds = group.items.map((c) => c.id)
                      const groupOn = groupIds.every((id) => visible.has(id))
                      return (
                        <div key={group.id}>
                          {group.label && (
                            <div className="flex items-center gap-1 px-2 pt-2 pb-1">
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
                                <span className="text-[10px] text-white/40">
                                  {isCollapsed ? '▸' : '▾'}
                                </span>
                                <span
                                  className="size-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: group.color }}
                                />
                                <span className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase tracking-wider text-white/50">
                                  {group.label}
                                </span>
                              </button>
                              <button
                                onClick={() => onToggleMany(groupIds, !groupOn)}
                                className="shrink-0 rounded px-1.5 py-0.5 text-[10px] text-white/40 hover:bg-white/10 hover:text-white"
                              >
                                {groupOn ? 'aucune' : 'toutes'}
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
                                        isOn
                                          ? 'bg-white/10 text-white'
                                          : 'text-white/40 hover:bg-white/5'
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
                                      <span className="text-xs tabular-nums text-white/40">
                                        {c.count}
                                      </span>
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
                        </div>
                      )
                    })}
                  </section>
                )
              })}

              {matchingCategories.length === 0 && (
                <p className="px-2 py-6 text-center text-sm text-white/40">Aucune catégorie.</p>
              )}
            </>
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

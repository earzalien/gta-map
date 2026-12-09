import ref from '../../data/categories.json'

export type Place = {
  /** Identifiant stable. */
  i: string
  /** Nom du lieu (en jeu). */
  n: string
  /** Catégorie. */
  c: string
  /** Coordonnées en unités de jeu. */
  x: number
  y: number
  /** Équivalent réel, quand il est connu. */
  r?: string
}

export type PlacesFile = {
  source: string
  license: string
  places: Place[]
  /** Date de génération du fichier (ISO). */
  generatedAt?: string
}

export type Family = {
  id: string
  label: string
  color: string
}

export type Category = {
  id: string
  label: string
  icon: string
  family: string
  color: string
  count: number
}

type CategoryDef = { label: string; icon: string; family: string }

const FAMILIES = ref.families as Record<string, { label: string; color: string }>
const CATEGORIES = ref.categories as Record<string, CategoryDef>

const FALLBACK_FAMILY = 'divers'

export const families: Family[] = Object.entries(FAMILIES).map(([id, f]) => ({
  id,
  label: f.label,
  color: f.color,
}))

function def(id: string): CategoryDef {
  return CATEGORIES[id] ?? { label: id, icon: 'map-pin', family: FALLBACK_FAMILY }
}

export function categoryFamily(id: string): string {
  return def(id).family
}

export function categoryLabel(id: string): string {
  return def(id).label
}

export function categoryIcon(id: string): string {
  return def(id).icon
}

export function categoryColor(id: string): string {
  const family = def(id).family
  return (FAMILIES[family] ?? FAMILIES[FALLBACK_FAMILY]).color
}

/** Une icône existe-t-elle pour cette catégorie ? */
export function hasMarkerIcon(id: string): boolean {
  return id in CATEGORIES
}

/** Chemin du marqueur WebP (repli sur `building`). */
export function markerIconSrc(id: string): string {
  return `/icons/markers/${hasMarkerIcon(id) ? id : 'building'}.webp`
}

export function buildCategories(places: Place[]): Category[] {
  const counts = new Map<string, number>()
  for (const p of places) counts.set(p.c, (counts.get(p.c) ?? 0) + 1)

  return [...counts.entries()]
    .map(([id, count]) => {
      const d = def(id)
      return {
        id,
        count,
        label: d.label,
        icon: d.icon,
        family: d.family,
        color: (FAMILIES[d.family] ?? FAMILIES[FALLBACK_FAMILY]).color,
      }
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

export type LoadResult = {
  places: Place[]
  categories: Category[]
  attribution: { source: string; license: string }
}

export async function loadPlaces(): Promise<LoadResult> {
  const res = await fetch('/data/places.json')
  if (!res.ok) throw new Error(`Chargement des lieux impossible (${res.status})`)
  const data = (await res.json()) as PlacesFile
  return {
    places: data.places,
    categories: buildCategories(data.places),
    attribution: { source: data.source, license: data.license },
  }
}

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

export type Rail = {
  id: string
  label: string
  icon: string
  color: string
}

export type Section = {
  id: string
  label: string
  color: string
}

export type Category = {
  id: string
  label: string
  icon: string
  rail: string
  section?: string
  color: string
  count: number
}

type CategoryDef = { label: string; icon: string; rail: string; section?: string }

export type PanelOrder = { rails: string[]; categories: string[] }

/** Ordre figé dans le référentiel (facultatif), sinon l'ordre calculé s'applique. */
export const defaultOrder: PanelOrder | null =
  (ref as { order?: PanelOrder }).order ?? null

const RAILS = ref.rails as Record<string, { label: string; icon: string; color: string }>
const SECTIONS = ref.sections as Record<string, { label: string; color: string }>
const CATEGORIES = ref.categories as Record<string, CategoryDef>

const FALLBACK_RAIL = 'lieux'

export const rails: Rail[] = Object.entries(RAILS).map(([id, r]) => ({
  id,
  label: r.label,
  icon: r.icon,
  color: r.color,
}))

export const sections: Record<string, Section> = Object.fromEntries(
  Object.entries(SECTIONS).map(([id, s]) => [id, { id, label: s.label, color: s.color }]),
)

function def(id: string): CategoryDef {
  return CATEGORIES[id] ?? { label: id, icon: 'map-pin', rail: FALLBACK_RAIL }
}

export function categoryRail(id: string): string {
  return def(id).rail
}

export function categorySection(id: string): string | undefined {
  return def(id).section
}

export function railColor(railId: string): string {
  return (RAILS[railId] ?? RAILS[FALLBACK_RAIL]).color
}

export function categoryLabel(id: string): string {
  return def(id).label
}

export function categoryIcon(id: string): string {
  return def(id).icon
}

export function categoryColor(id: string): string {
  const d = def(id)
  if (d.section && SECTIONS[d.section]) return SECTIONS[d.section].color
  return railColor(d.rail)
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
        rail: d.rail,
        section: d.section,
        color: categoryColor(id),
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

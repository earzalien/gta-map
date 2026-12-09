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
}

export type Category = {
  id: string
  label: string
  count: number
  color: string
}

const LABELS: Record<string, string> = {
  building: 'Bâtiments',
  residential: 'Résidentiel',
  transportation: 'Transports',
  retail: 'Commerces',
  natural: 'Sites naturels',
  industrial: 'Industriel',
  hotel: 'Hôtels',
  government: 'Bâtiments publics',
  leisure: 'Loisirs',
  utilities: 'Réseaux',
  bus: 'Arrêts de bus',
  restaurant: 'Restaurants',
  gas: 'Stations-service',
  food: 'Restauration',
  clothes: 'Vêtements',
  supermarket: 'Supermarchés',
  events: 'Lieux d’événements',
  hair: 'Coiffure',
  garage: 'Garages',
  bar: 'Bars',
  train: 'Gares',
  marina: 'Marinas',
  airport: 'Aéroports',
  office: 'Bureaux',
  mirrored: 'Répliques',
  safehouse: 'Planques',
  hospital: 'Hôpitaux',
  police: 'Commissariats',
  school: 'Écoles',
  church: 'Lieux de culte',
  park: 'Parcs',
  beach: 'Plages',
  museum: 'Musées',
  stadium: 'Stades',
  bank: 'Banques',
  nightclub: 'Boîtes de nuit',
  stripclub: 'Clubs',
  drinks: 'Débits de boissons',
  tattoos: 'Tatouages',
  pawn: 'Prêteurs',
}

const PALETTE = [
  '#f97316',
  '#38bdf8',
  '#a78bfa',
  '#34d399',
  '#f472b6',
  '#fbbf24',
  '#60a5fa',
  '#4ade80',
  '#fb7185',
  '#22d3ee',
  '#c084fc',
  '#facc15',
  '#2dd4bf',
  '#f87171',
  '#818cf8',
  '#a3e635',
]

/** Couleur stable pour une catégorie donnée. */
export function categoryColor(id: string): string {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0
  return PALETTE[Math.abs(h) % PALETTE.length]
}

export function categoryLabel(id: string): string {
  return LABELS[id] ?? id.charAt(0).toUpperCase() + id.slice(1)
}

export function buildCategories(places: Place[]): Category[] {
  const counts = new Map<string, number>()
  for (const p of places) counts.set(p.c, (counts.get(p.c) ?? 0) + 1)
  return [...counts.entries()]
    .map(([id, count]) => ({
      id,
      count,
      label: categoryLabel(id),
      color: categoryColor(id),
    }))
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

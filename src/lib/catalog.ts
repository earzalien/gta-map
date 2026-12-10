'use client'

const PHOTOS = process.env.NEXT_PUBLIC_PHOTO_URL ?? '/photos/'

export type Vehicle = {
  slug: string
  name: string
  brand: string
  class: string
  real?: string
  image?: string
  ratings: Record<string, number>
}

export type Weapon = {
  slug: string
  name: string
  brand: string
  class: string
  damage?: number
  image?: string
}

export type Track = {
  artist: string
  title: string
  year?: number
  youtube?: string
}

export type Station = {
  slug: string
  name: string
  host?: string
  spotify?: string
  image?: string
  tracks: Track[]
}

export type Catalog = {
  generatedAt: string
  vehicles: Vehicle[]
  weapons: Weapon[]
  stations: Station[]
}

export function mediaUrl(kind: 'vehicles' | 'weapons' | 'radio', file?: string): string | null {
  return file ? `${PHOTOS}${kind}/${file}.webp` : null
}

let cache: Catalog | null = null

export async function loadCatalog(): Promise<Catalog> {
  if (cache) return cache
  const res = await fetch('/data/catalog.json')
  if (!res.ok) throw new Error(`Catalogue indisponible (${res.status})`)
  cache = (await res.json()) as Catalog
  return cache
}

/** Recherche sans accents ni casse, tous les mots doivent matcher. */
export function matches(haystack: string, query: string): boolean {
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

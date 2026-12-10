'use client'

export type Mission = {
  slug: string
  number?: string
  name: string
  teaser?: string
  description?: string
  location?: string
  pin?: number[]
  person?: string
}

export type Chapter = {
  label: string
  title: string
  missions: Mission[]
}

export type Character = {
  slug: string
  name: string
  role?: string
  description?: string
  image?: string
}

export type Region = {
  slug: string
  name: string
  inspiration?: string
  description?: string
  image?: string
  screenshot?: string
  caption?: string
}

export type NewsItem = {
  date?: string
  title: string
  body?: string
  source?: string
  sourceLabel?: string
}

export type FaqItem = { q: string; a: string }

export type Guides = {
  generatedAt: string
  chapters: Chapter[]
  characters: Character[]
  regions: Region[]
  news: NewsItem[]
  faq: FaqItem[]
}

let cache: Guides | null = null

export async function loadGuides(): Promise<Guides> {
  if (cache) return cache
  const res = await fetch('/data/guides.json')
  if (!res.ok) throw new Error(`Guides indisponibles (${res.status})`)
  cache = (await res.json()) as Guides
  return cache
}

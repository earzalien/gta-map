'use client'

import { useEffect, useState } from 'react'
import { loadGuides, type Character, type Region } from '@/lib/guides'
import { mediaUrl } from '@/lib/catalog'

export function CharacterGrid() {
  const [characters, setCharacters] = useState<Character[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadGuides()
      .then((g) => setCharacters(g.characters))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Erreur'))
  }, [])

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {characters.map((c) => {
        const src = mediaUrl('characters', c.image)
        return (
          <li
            key={c.slug}
            className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]"
          >
            {src && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={src}
                alt={c.name}
                loading="lazy"
                className="aspect-square w-full object-cover"
              />
            )}
            <div className="p-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">{c.name}</h2>
                {c.role && (
                  <span className="shrink-0 rounded-full border border-orange-400/40 px-2 py-0.5 text-[10px] text-orange-200">
                    {c.role}
                  </span>
                )}
              </div>
              {c.description && (
                <p className="mt-1.5 text-xs leading-relaxed text-white/45">{c.description}</p>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function RegionList() {
  const [regions, setRegions] = useState<Region[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadGuides()
      .then((g) => setRegions(g.regions))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Erreur'))
  }, [])

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>

  return (
    <div className="space-y-10">
      {regions.map((r) => {
        const src = mediaUrl('regions', r.image)
        const shot = mediaUrl('regions', r.screenshot)
        return (
          <article key={r.slug} className="overflow-hidden">
            {src && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={src}
                alt={r.name}
                loading="lazy"
                className="aspect-[3/2] w-full rounded-xl object-cover ring-1 ring-white/10"
              />
            )}
            {r.inspiration && (
              <p className="mt-4 text-[10px] uppercase tracking-widest text-white/35">
                Inspiration : {r.inspiration}
              </p>
            )}
            <h2 className="mt-1 text-2xl font-semibold text-white">{r.name}</h2>
            {r.description && (
              <p className="mt-2 text-sm leading-relaxed text-white/50">{r.description}</p>
            )}
            {shot && (
              <figure className="mt-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={shot}
                  alt={r.caption ?? r.name}
                  loading="lazy"
                  className="aspect-video w-full rounded-xl object-cover ring-1 ring-white/10"
                />
                {r.caption && (
                  <figcaption className="mt-1.5 text-[10px] text-white/30">{r.caption}</figcaption>
                )}
              </figure>
            )}
          </article>
        )
      })}
    </div>
  )
}

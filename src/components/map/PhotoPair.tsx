'use client'

import { useState } from 'react'

const BASE = process.env.NEXT_PUBLIC_PHOTO_URL ?? '/photos/'

/**
 * Comparatif « en jeu / réalité » d'un bâtiment, à partir des photos gtadb
 * (CC BY 4.0). Les fichiers manquants sont simplement masqués.
 */
export default function PhotoPair({ id, name }: { id: string; name: string }) {
  const [broken, setBroken] = useState<Record<'ig' | 'rl', boolean>>({ ig: false, rl: false })

  // Les photos n'existent que pour les landmarks gtadb (identifiants « L… »).
  if (!/^L\d+$/.test(id)) return null

  const shots: { key: 'ig' | 'rl'; label: string }[] = [
    { key: 'ig', label: 'En jeu' },
    { key: 'rl', label: 'Réalité' },
  ]

  const visible = shots.filter((s) => !broken[s.key])
  if (visible.length === 0) return null

  return (
    <div className="mt-3">
      <p className="text-[11px] uppercase tracking-wider text-white/35">Comparatif</p>
      <div className="mt-1 grid grid-cols-2 gap-2">
        {shots.map(({ key, label }) => (
          <figure key={key} className={broken[key] ? 'hidden' : ''}>
            <a href={`${BASE}${id},${key}.webp`} target="_blank" rel="noopener noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`${BASE}${id},${key}.webp`}
                alt={`${name} — ${label}`}
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full rounded-md border border-white/10 object-cover"
                onError={() => setBroken((prev) => ({ ...prev, [key]: true }))}
              />
            </a>
            <figcaption className="mt-1 text-[10px] text-white/35">{label}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}

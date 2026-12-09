'use client'

import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

const BASE = process.env.NEXT_PUBLIC_PHOTO_URL ?? '/photos/'
const SHOTS = [
  { key: 'ig', label: 'En jeu' },
  { key: 'rl', label: 'Réalité' },
] as const

type ShotKey = (typeof SHOTS)[number]['key']

/**
 * Comparatif « en jeu / réalité » d'un bâtiment, à partir des photos gtadb
 * (CC BY 4.0). Vignette dans la fiche, image pleine taille dans une lightbox.
 */
export default function PhotoPair({ id, name }: { id: string; name: string }) {
  const [broken, setBroken] = useState<Record<ShotKey, boolean>>({ ig: false, rl: false })
  // Une reprise par image : une requête annulée (navigation rapide, réseau) ne
  // doit pas condamner la vignette.
  const [retried, setRetried] = useState<Record<ShotKey, boolean>>({ ig: false, rl: false })
  const [lightbox, setLightbox] = useState<ShotKey | null>(null)
  const [fullBroken, setFullBroken] = useState<Record<ShotKey, boolean>>({ ig: false, rl: false })

  const close = useCallback(() => setLightbox(null), [])

  useEffect(() => {
    if (!lightbox) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      if (e.key === 'ArrowRight') setLightbox((k) => (k === 'ig' ? 'rl' : 'ig'))
      if (e.key === 'ArrowLeft') setLightbox((k) => (k === 'ig' ? 'rl' : 'ig'))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightbox, close])

  // Les photos n'existent que pour les landmarks gtadb (identifiants « L… »).
  if (!/^L\d+$/.test(id)) return null

  // Beaucoup de bâtiments n'ont qu'une des deux photos (1 234 « en jeu » seules,
  // 175 « réalité » seules). On garde les deux emplacements pour que les
  // libellés ne glissent jamais sur la mauvaise image.
  const nothing = SHOTS.every((s) => broken[s.key])
  if (nothing) return null

  const fullSrc = (key: ShotKey) =>
    fullBroken[key] ? `${BASE}thumb/${id},${key}.webp` : `${BASE}full/${id},${key}.webp`

  return (
    <>
      <div className="mt-3">
        <p className="text-[11px] uppercase tracking-wider text-white/35">Comparatif</p>
        <div className="mt-1 grid grid-cols-2 gap-2">
          {SHOTS.map(({ key, label }) => (
            <figure key={key} className="min-w-0">
              {broken[key] ? (
                <div className="grid aspect-[4/3] w-full place-items-center rounded-md border border-dashed border-white/10 text-[10px] text-white/25">
                  indisponible
                </div>
              ) : (
                <button
                  onClick={() => setLightbox(key)}
                  className="block w-full overflow-hidden rounded-md border border-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60"
                  aria-label={`Agrandir : ${name} — ${label}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`${BASE}thumb/${id},${key}.webp${retried[key] ? '?r=1' : ''}`}
                    alt={`${name} — ${label}`}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/3] w-full object-cover transition-transform hover:scale-[1.02]"
                    onError={() => {
                      if (!retried[key]) {
                        setRetried((prev) => ({ ...prev, [key]: true }))
                        return
                      }
                      setBroken((prev) => ({ ...prev, [key]: true }))
                    }}
                  />
                </button>
              )}
              <figcaption className="mt-1 text-[10px] text-white/35">{label}</figcaption>
            </figure>
          ))}
        </div>
      </div>

      {lightbox &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex flex-col bg-black/92 p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Comparatif : ${name}`}
          onClick={close}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{name}</p>
              <p className="text-[11px] text-white/50">
                {SHOTS.find((s) => s.key === lightbox)?.label}
                <span className="mx-2 text-white/25">·</span>
                <span className="text-white/30">flèches pour changer, Échap pour fermer</span>
              </p>
            </div>
            <button
              onClick={close}
              aria-label="Fermer"
              className="shrink-0 rounded-md border border-white/15 px-2.5 py-1 text-sm text-white/70 hover:bg-white/10"
            >
              ✕
            </button>
          </div>

          <div
            className="relative flex min-h-0 flex-1 items-center justify-center py-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setLightbox((k) => (k === 'ig' ? 'rl' : 'ig'))}
              aria-label="Image précédente"
              className="absolute left-0 top-1/2 z-10 hidden -translate-y-1/2 rounded-full border border-white/15 bg-black/60 px-3 py-3 text-lg leading-none text-white/70 backdrop-blur hover:bg-black/80 sm:block"
            >
              ‹
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fullSrc(lightbox)}
              alt={`${name} — ${SHOTS.find((s) => s.key === lightbox)?.label}`}
              className="max-h-[75dvh] max-w-full rounded-lg object-contain shadow-2xl"
              onError={() =>
                setFullBroken((prev) => (prev[lightbox] ? prev : { ...prev, [lightbox]: true }))
              }
            />
            <button
              onClick={() => setLightbox((k) => (k === 'ig' ? 'rl' : 'ig'))}
              aria-label="Image suivante"
              className="absolute right-0 top-1/2 z-10 hidden -translate-y-1/2 rounded-full border border-white/15 bg-black/60 px-3 py-3 text-lg leading-none text-white/70 backdrop-blur hover:bg-black/80 sm:block"
            >
              ›
            </button>
          </div>

          <div className="flex justify-center gap-2" onClick={(e) => e.stopPropagation()}>
            {SHOTS.map((s) => (
              <button
                key={s.key}
                onClick={() => setLightbox(s.key)}
                disabled={broken[s.key]}
                className={`rounded-md border px-3 py-1.5 text-xs transition-colors disabled:opacity-30 ${
                  lightbox === s.key
                    ? 'border-orange-400/50 bg-orange-400/15 text-orange-200'
                    : 'border-white/15 text-white/60 hover:bg-white/10'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          </div>,
          document.body,
        )}
    </>
  )
}

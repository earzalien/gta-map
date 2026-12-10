'use client'

import { useEffect, useMemo, useState } from 'react'
import { loadGuides, type Chapter } from '@/lib/guides'
import { mediaUrl } from '@/lib/catalog'

export default function MissionList() {
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    loadGuides()
      .then((g) => setChapters(g.chapters))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Erreur'))
  }, [])

  const total = useMemo(() => chapters.reduce((n, c) => n + c.missions.length, 0), [chapters])

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-16">
      <p className="mb-6 text-xs text-white/35">
        {chapters.length} chapitres · {total} missions, dans l’ordre de l’histoire
      </p>

      <div className="space-y-10">
        {chapters.map((chapter, ci) => (
          <section key={chapter.title}>
            <div className="relative overflow-hidden rounded-xl border border-white/10">
              {mediaUrl('missions', `chapter-${ci + 1}`) && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={`/photos/missions/chapter-${ci + 1}.webp`}
                  alt=""
                  className="h-28 w-full object-cover opacity-60"
                  onError={(e) => {
                    ;(e.currentTarget as HTMLImageElement).style.display = 'none'
                  }}
                />
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-3">
                <p className="text-[11px] uppercase tracking-widest text-white/60">
                  {chapter.label}
                </p>
                <h2 className="text-lg font-semibold text-white">{chapter.title}</h2>
              </div>
            </div>

            <ul className="mt-3 space-y-1.5">
              {chapter.missions.map((m) => {
                const isOpen = open === m.slug
                const avatar = mediaUrl('characters', m.person)
                return (
                  <li
                    key={m.slug}
                    className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.03]"
                  >
                    <button
                      onClick={() => setOpen(isOpen ? null : m.slug)}
                      className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-white/5"
                    >
                      <span className="w-6 shrink-0 text-right font-mono text-[11px] tabular-nums text-white/25">
                        {m.number}
                      </span>
                      {avatar ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={avatar}
                          alt=""
                          width={28}
                          height={36}
                          className="h-9 w-7 shrink-0 rounded object-cover"
                        />
                      ) : (
                        <span className="h-9 w-7 shrink-0 rounded bg-white/5" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-white">
                          {m.name}
                        </span>
                        {m.teaser && (
                          <span className="block truncate text-[11px] text-white/40">
                            {m.teaser}
                          </span>
                        )}
                      </span>
                      {m.location && (
                        <span className="hidden shrink-0 text-[10px] text-white/30 sm:block">
                          {m.location}
                        </span>
                      )}
                      <span className="shrink-0 text-white/25">{isOpen ? '▾' : '▸'}</span>
                    </button>

                    {isOpen && (
                      <div className="border-t border-white/10 px-3 py-2 text-xs leading-relaxed text-white/60">
                        {m.description && <p>{m.description}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-white/35">
                          {m.location && <span>Départ : {m.location}</span>}
                          {m.pin && (
                            <a
                              href={`/#pin=${m.pin[0]},${m.pin[1]}`}
                              className="underline underline-offset-2 hover:text-white"
                            >
                              Voir sur la carte
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

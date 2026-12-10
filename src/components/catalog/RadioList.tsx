'use client'

import { useEffect, useMemo, useState } from 'react'
import { loadCatalog, matches, mediaUrl, type Station } from '@/lib/catalog'

export default function RadioList() {
  const [stations, setStations] = useState<Station[]>([])
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    loadCatalog()
      .then((c) => setStations(c.stations))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Erreur'))
  }, [])

  const visible = useMemo(() => {
    if (!query) return stations
    return stations.filter(
      (s) =>
        matches(s.name, query) ||
        matches(s.host ?? '', query) ||
        s.tracks.some((t) => matches(`${t.artist} ${t.title}`, query)),
    )
  }, [stations, query])

  const total = stations.reduce((n, s) => n + s.tracks.length, 0)

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>

  return (
    <div className="px-4 pb-16">
      <div className="sticky top-14 z-30 -mx-4 mb-4 border-b border-white/10 bg-[#0b1220]/95 px-4 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher une station, un animateur, un morceau…"
            className="min-w-0 flex-1 rounded-md border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/40 focus:border-orange-400/60 focus:outline-none"
          />
          <span className="text-xs tabular-nums text-white/40">
            {stations.length} stations · {total} morceaux
          </span>
        </div>
      </div>

      <ul className="mx-auto max-w-3xl space-y-2">
        {visible.map((station) => {
          const src = mediaUrl('radio', station.image)
          const isOpen = open === station.slug
          const tracks = query
            ? station.tracks.filter((t) => matches(`${t.artist} ${t.title}`, query))
            : station.tracks
          return (
            <li key={station.slug} className="overflow-hidden rounded-xl border border-white/10">
              <button
                onClick={() => setOpen(isOpen ? null : station.slug)}
                aria-expanded={isOpen}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-white/5"
              >
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={src}
                    alt=""
                    width={40}
                    height={40}
                    loading="lazy"
                    className="size-10 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <span className="size-10 shrink-0 rounded-md bg-white/5" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-white">
                    {station.name}
                  </span>
                  <span className="block truncate text-[11px] text-white/40">
                    {station.host ? <>Animateurs : {station.host} · </> : null}
                    {station.tracks.length} morceaux
                  </span>
                </span>
                <span className="shrink-0 text-white/30">{isOpen ? '▾' : '▸'}</span>
              </button>

              {isOpen && (
                <div className="border-t border-white/10 px-3 py-2">
                  <ol className="space-y-1">
                    {tracks.map((track, i) => (
                      <li key={`${track.artist}-${track.title}-${i}`} className="flex items-baseline gap-2 text-xs">
                        <span className="w-6 shrink-0 text-right tabular-nums text-white/25">
                          {i + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="text-white/85">{track.artist}</span>
                          {track.title && <span className="text-white/45"> — {track.title}</span>}
                        </span>
                        {track.year && (
                          <span className="shrink-0 rounded-full border border-white/10 px-1.5 py-0.5 text-[10px] tabular-nums text-white/35">
                            {track.year}
                          </span>
                        )}
                        {track.youtube && (
                          <a
                            href={track.youtube}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 text-[10px] text-white/30 hover:text-white"
                            title="Écouter sur YouTube"
                          >
                            ▶
                          </a>
                        )}
                      </li>
                    ))}
                  </ol>
                  {station.spotify && (
                    <a
                      href={station.spotify}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-block rounded-full border border-white/15 px-3 py-1 text-[11px] text-white/60 hover:bg-white/10"
                    >
                      Playlist Spotify
                    </a>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {visible.length === 0 && (
        <p className="py-16 text-center text-sm text-white/40">Aucune station ne correspond.</p>
      )}
    </div>
  )
}

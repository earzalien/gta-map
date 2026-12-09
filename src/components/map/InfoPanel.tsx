'use client'

import { useMemo, useRef } from 'react'
import { categoryFamily, families, type Place } from '@/lib/places'

type Props = {
  places: Place[]
  found: Set<string>
  favorites: Set<string>
  customCount: number
  download: { total: number; done: number } | null
  onDownloadArea: (maxZoom: number) => void
  onExport: () => void
  onImport: (file: File) => void
  onClose: () => void
}

export default function InfoPanel({
  places,
  found,
  favorites,
  customCount,
  download,
  onDownloadArea,
  onExport,
  onImport,
  onClose,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null)

  const stats = useMemo(() => {
    const byFamily = new Map<string, { total: number; done: number }>()
    for (const p of places) {
      if (p.c === 'custom') continue
      const family = families.find((f) => f.id === categoryFamily(p.c))?.id ?? 'divers'
      const entry = byFamily.get(family) ?? { total: 0, done: 0 }
      entry.total++
      if (found.has(p.i)) entry.done++
      byFamily.set(family, entry)
    }
    const total = [...byFamily.values()].reduce((n, e) => n + e.total, 0)
    const done = [...byFamily.values()].reduce((n, e) => n + e.done, 0)
    return { total, done, byFamily }
  }, [places, found])

  const percent = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-3">
      <div className="max-h-full w-full max-w-sm overflow-y-auto rounded-xl border border-white/10 bg-[#0b1220] p-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-semibold">Ma progression</h2>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="rounded px-1 text-white/40 hover:text-white"
          >
            ✕
          </button>
        </div>

        <p className="mt-2 text-sm text-white/60">
          {stats.done} / {stats.total} lieux marqués trouvés ·{" "}
          <span className="text-white">{percent} %</span>
        </p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-orange-400 transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>

        <div className="mt-4 space-y-1.5">
          {families.map((family) => {
            const entry = stats.byFamily.get(family.id)
            if (!entry || entry.total === 0) return null
            const p = Math.round((entry.done / entry.total) * 100)
            return (
              <div key={family.id} className="flex items-center gap-2 text-xs">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: family.color }}
                />
                <span className="w-28 shrink-0 truncate text-white/60">{family.label}</span>
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${p}%`, backgroundColor: family.color }}
                  />
                </div>
                <span className="w-14 shrink-0 text-right tabular-nums text-white/35">
                  {entry.done}/{entry.total}
                </span>
              </div>
            )
          })}
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-white/10 p-2">
            <dt className="text-white/40">Favoris</dt>
            <dd className="text-lg tabular-nums">{favorites.size}</dd>
          </div>
          <div className="rounded-lg border border-white/10 p-2">
            <dt className="text-white/40">Mes repères</dt>
            <dd className="text-lg tabular-nums">{customCount}</dd>
          </div>
        </dl>

        <div className="mt-5 rounded-lg border border-white/10 p-3">
          <p className="text-xs font-medium text-white/70">Disponibilité hors ligne</p>
          <p className="mt-1 text-[11px] leading-relaxed text-white/35">
            Télécharge les tuiles de la vue courante jusqu'au zoom quartier. Compte environ
            1 500 tuiles pour l'île entière depuis le niveau de l'État.
          </p>
          <button
            onClick={() => onDownloadArea(4)}
            disabled={download !== null && download.done < download.total}
            className="mt-2 w-full rounded-md border border-white/15 px-3 py-1.5 text-xs hover:bg-white/10 disabled:opacity-50"
          >
            {download
              ? download.done < download.total
                ? `Téléchargement… ${download.done}/${download.total}`
                : `✓ ${download.total} tuiles en cache`
              : 'Télécharger cette zone'}
          </button>
          {download && download.done < download.total && (
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-orange-400 transition-all"
                style={{ width: `${(download.done / Math.max(1, download.total)) * 100}%` }}
              />
            </div>
          )}
        </div>

        <div className="mt-4 flex gap-2">
          <button
            onClick={onExport}
            className="flex-1 rounded-md border border-white/15 px-3 py-2 text-xs hover:bg-white/10"
          >
            Exporter mes données
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="flex-1 rounded-md border border-white/15 px-3 py-2 text-xs hover:bg-white/10"
          >
            Importer
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) onImport(file)
              e.target.value = ''
            }}
          />
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-white/30">
          Tout est stocké dans ce navigateur. Exporte régulièrement : vider les données de
          navigation efface aussi ta progression.
        </p>
      </div>
    </div>
  )
}

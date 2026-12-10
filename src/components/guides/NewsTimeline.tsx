'use client'

import { useEffect, useState } from 'react'
import { loadGuides, type NewsItem } from '@/lib/guides'

export default function NewsTimeline() {
  const [news, setNews] = useState<NewsItem[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadGuides()
      .then((g) => setNews(g.news))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Erreur'))
  }, [])

  if (error) return <p className="text-sm text-red-300">{error}</p>

  return (
    <ol className="relative space-y-8 border-l border-white/10 pl-6">
      {news.map((item) => (
        <li key={item.title} className="relative">
          <span className="absolute -left-[calc(1.5rem+5px)] top-1.5 size-2.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-300" />
          {item.date && (
            <time className="text-[10px] uppercase tracking-widest text-white/35">{item.date}</time>
          )}
          <h2 className="mt-1 text-base font-semibold leading-snug text-white">{item.title}</h2>
          {item.body && <p className="mt-1.5 text-sm leading-relaxed text-white/50">{item.body}</p>}
          {item.source && (
            <a
              href={item.source}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-[11px] text-white/35 underline underline-offset-2 hover:text-white"
            >
              Source : {item.sourceLabel ?? new URL(item.source).hostname}
            </a>
          )}
        </li>
      ))}
    </ol>
  )
}

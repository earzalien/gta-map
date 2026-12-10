'use client'

import { useEffect, useState } from 'react'
import { loadGuides, type FaqItem } from '@/lib/guides'

export default function FaqList() {
  const [faq, setFaq] = useState<FaqItem[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadGuides()
      .then((g) => setFaq(g.faq))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Erreur'))
  }, [])

  if (error) return <p className="text-sm text-red-300">{error}</p>

  return (
    <dl className="space-y-6">
      {faq.map((item) => (
        <div key={item.q}>
          <dt className="text-base font-semibold text-white">{item.q}</dt>
          <dd className="mt-1.5 text-sm leading-relaxed text-white/50">{item.a}</dd>
        </div>
      ))}
    </dl>
  )
}
